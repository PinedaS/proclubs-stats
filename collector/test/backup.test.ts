// Respaldo con una tabla opcional (migración que puede no estar aplicada todavía).
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { BACKUP_TABLES, type BackupTable, buildRestoreSql, exportConsistentTables, exportTables, findBackupProblems, isMissingTable } from '../src/backup.ts';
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

const linked: BackupTable[] = [
  { name: 'matches', orderBy: ['match_id'] },
  { name: 'player_match_stats', orderBy: ['match_id', 'player_id'], references: { match_id: 'matches' } },
];

test('las llaves del respaldo son las mismas de las migraciones', async () => {
  const dir = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));
  const declared: string[] = [];
  let total = 0;
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql'))) {
    const sql = (await readFile(join(dir, file), 'utf8')).replace(/--.*$/gm, '');
    total += sql.match(/\breferences\s+public\./gi)?.length ?? 0;
    for (const [, table, body] of sql.matchAll(/create table (?:if not exists )?public\.(\w+) \(([\s\S]*?)\n\);/gi)) {
      let column = '';
      for (const line of body!.split('\n')) {
        column = /^ {2}(\w+)\s/.exec(line)?.[1] ?? column;
        const target = /references public\.(\w+) \((\w+)\)/i.exec(line);
        if (target) declared.push(`${table}.${column} -> ${target[1]}.${target[2]}`);
      }
    }
  }
  assert.equal(declared.length, total, 'hay una llave foránea que esta prueba no sabe leer');
  // La llave de destino es la primera columna de orderBy: así se confirma que apunta a la primaria.
  const known = BACKUP_TABLES.flatMap(({ name, references = {} }) =>
    Object.entries(references).map(([column, target]) => `${name}.${column} -> ${target}.${BACKUP_TABLES.find((x) => x.name === target)!.orderBy.join()}`),
  );
  assert.deepEqual(known.sort(), declared.sort());
});

test('encuentra llaves repetidas y filas huérfanas sin mostrar sus valores', async () => {
  await withDir(async (dir) => {
    await writeFile(join(dir, 'matches.jsonl'), '{"match_id":"secreto-1"}\n{"match_id":"secreto-1"}\n');
    await writeFile(join(dir, 'player_match_stats.jsonl'), ['secreto-1', 'secreto-2', null].map((id, i) => JSON.stringify({ match_id: id, player_id: String(i) })).join('\n'));
    assert.deepEqual(await findBackupProblems(dir, linked), ['matches: 1 filas con la llave repetida', 'player_match_stats.match_id: 1 filas sin su fila en matches']);
  });
});

/** El colector guarda el partido 2 después de exportar `matches`, en las primeras `late` exportaciones. */
function racingDb(late: number) {
  let exports = 0;
  return mockDb((table) => {
    if (table === 'matches') exports++;
    const ids = table === 'matches' && exports <= late ? [1] : [1, 2];
    return { data: ids.map((id) => ({ match_id: String(id), player_id: 'a' })) };
  });
}

test('si el colector guarda un partido a mitad, repite la exportación', async () => {
  await withDir(async (dir) => {
    const retries: string[][] = [];
    const counts = await exportConsistentTables(racingDb(1), dir, { tables: linked, onRetry: (problems) => retries.push(problems) });
    assert.deepEqual(counts, { matches: 2, player_match_stats: 2 });
    assert.deepEqual(retries, [['player_match_stats.match_id: 1 filas sin su fila en matches']]);
    assert.deepEqual(await findBackupProblems(dir, linked), []);
  });
});

test('si las tablas siguen sin coincidir, el respaldo falla', async () => {
  await withDir(async (dir) => {
    await assert.rejects(exportConsistentTables(racingDb(9), dir, { tables: linked }), /tras 3 intentos: player_match_stats\.match_id: 1 filas/);
  });
});

test('un partido sin crudo hace reintentar el respaldo; un crudo aún sin normalizar es válido', async () => {
  await withDir(async (dir) => {
    let reads = 0;
    const retries: string[][] = [];
    const db = mockDb((table) => {
      if (table === 'clubs') return { data: [{ club_id: 1 }] };
      if (table === 'matches') return { data: [{ club_id: 1, match_id: '1' }] };
      if (table !== 'match_raw') return { data: [] };
      const ids = ++reads === 1 ? ['2', '3'] : ['1', '2'];
      return { data: ids.map((match_id) => ({ club_id: 1, match_id })) };
    });
    const counts = await exportConsistentTables(db, dir, { onRetry: (problems) => retries.push(problems) });
    assert.equal(counts.match_raw, 2);
    assert.deepEqual(retries, [['matches.match_id: 1 filas sin su fila en match_raw']]);
    assert.deepEqual(await findBackupProblems(dir), []);
  });
});

test('si el crudo sigue faltando, el control previo falla tras tres intentos', async () => {
  await withDir(async (dir) => {
    const db = mockDb((table) => {
      if (table === 'clubs') return { data: [{ club_id: 1 }] };
      return { data: table === 'matches' ? [{ club_id: 1, match_id: '1' }] : [] };
    });
    await assert.rejects(exportConsistentTables(db, dir), /tras 3 intentos: matches\.match_id: 1 filas sin su fila en match_raw/);
  });
});
