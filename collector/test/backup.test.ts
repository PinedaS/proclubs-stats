// Respaldo con una tabla opcional (migración que puede no estar aplicada todavía).
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BACKUP_TABLES, buildRestoreSql, exportTables, isMissingTable } from '../src/backup.ts';
import { createServiceClient } from '../src/repository.ts';

function mockDb(handler: (table: string) => { status?: number; data: unknown }) {
  const fetchMock: typeof fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const { status = 200, data } = handler(url.pathname.replace('/rest/v1/', ''));
    return Response.json(data, { status });
  };
  return createServiceClient('https://test.invalid', 'test', fetchMock);
}
async function withDir<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'respaldo-'));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const tables = [
  { name: 'clubs', orderBy: ['club_id'] },
  { name: 'club_season_watch', orderBy: ['club_id'], optional: true },
];

test('club_season_watch está en el respaldo como opcional y después de club_seasons', () => {
  const names = BACKUP_TABLES.map((t) => t.name);
  assert.ok(names.indexOf('club_season_watch') > names.indexOf('club_seasons'));
  assert.equal(BACKUP_TABLES.find((t) => t.name === 'club_season_watch')?.optional, true);
  assert.equal(BACKUP_TABLES.filter((t) => t.optional).length, 1, 'solo la tabla nueva es opcional');
});

test('si la tabla opcional todavía no existe, el respaldo sigue y lo anota', async () => {
  for (const missing of [{ status: 404, data: { code: 'PGRST205', message: 'no existe' } }, { status: 400, data: { code: '42P01', message: 'no existe la relación' } }]) {
    await withDir(async (dir) => {
      const db = mockDb((t) => (t === 'clubs' ? { data: [{ club_id: 1 }] } : missing));
      const counts = await exportTables(db, dir, tables);
      assert.deepEqual(counts, { clubs: 1, club_season_watch: null });
      assert.deepEqual(await readdir(dir), ['clubs.jsonl']);
      const sql = await buildRestoreSql(dir);
      assert.match(sql, /club_season_watch: sin archivo en el respaldo/);
    });
  }
});

test('si la tabla opcional existe, se respalda como las demás', async () => {
  await withDir(async (dir) => {
    const db = mockDb((t) => ({ data: t === 'clubs' ? [{ club_id: 1 }] : [{ club_id: 1, status: 'activa' }] }));
    assert.deepEqual(await exportTables(db, dir, tables), { clubs: 1, club_season_watch: 1 });
    assert.match(await readFile(join(dir, 'club_season_watch.jsonl'), 'utf8'), /"status":"activa"/);
  });
});

test('una tabla obligatoria que falla, o la opcional con otro error, detienen el respaldo', async () => {
  await withDir(async (dir) => {
    const db = mockDb(() => ({ status: 404, data: { code: 'PGRST205', message: 'no existe' } }));
    await assert.rejects(exportTables(db, dir, tables), /Respaldo de clubs/);
  });
  await withDir(async (dir) => {
    const db = mockDb((t) => (t === 'clubs' ? { data: [] } : { status: 403, data: { code: '42501', message: 'permiso denegado' } }));
    await assert.rejects(exportTables(db, dir, tables), /Respaldo de club_season_watch: permiso denegado/);
  });
});

test('isMissingTable solo reconoce "no existe"', () => {
  assert.equal(isMissingTable(null, 404), false);
  assert.equal(isMissingTable({ code: '42P01' }), true);
  assert.equal(isMissingTable({ code: 'PGRST205' }), true);
  assert.equal(isMissingTable({ code: 'XX000' }, 404), true);
  assert.equal(isMissingTable({ code: '42501' }, 403), false);
});
