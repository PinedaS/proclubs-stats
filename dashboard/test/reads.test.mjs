import assert from 'node:assert/strict';
import test from 'node:test';
import * as api from '../api.js';
import { createReadCache } from '../cache.js?v=__V__';
import { loadRefreshData } from '../refresh-data.js';

const filters = { clubId: 101, types: ['leagueMatch'], from: null, to: null, excludeIncomplete: false };
const previous = { base: filters, lastN: null, photos: new Map(), members: null };

function mockFetch(t, handler) {
  api.invalidateReadCache();
  return t.mock.method(globalThis, 'fetch', (url, init) => handler(new URL(url), init));
}

test('las lecturas iguales comparten la petición y caducan cinco minutos después de recibirla', async (t) => {
  const { promise, resolve } = Promise.withResolvers();
  const fetch = mockFetch(t, () => promise);
  let now = 0;
  const reads = createReadCache(() => now);
  const load = () => fetch('https://example.invalid/stats').then((res) => res.json());
  const first = reads.read('stats', load);
  now = 300_000;
  const pending = reads.read('stats', load);
  assert.equal(first, pending);
  resolve(Response.json(['primera lectura']));
  assert.deepEqual(await first, ['primera lectura']);
  now = 599_999;
  assert.equal(reads.read('stats', load), first);
  assert.equal(fetch.mock.callCount(), 1);
  now = 600_000;
  const next = await reads.read('stats', () => fetch('https://example.invalid/stats').then(() => ['segunda lectura']));
  assert.deepEqual(next, ['segunda lectura']);
  assert.equal(fetch.mock.callCount(), 2);
});

test('la API comparte lecturas por ruta y cuerpo e invalida incluso al volver al mismo club', async (t) => {
  const fetch = mockFetch(t, (url, { body }) => Response.json([{ route: url.pathname, club: JSON.parse(body).p_club_id }]));
  const [first, second] = await Promise.all([api.getPersonStats(filters), api.getPersonStats({ ...filters })]);
  assert.deepEqual(second, first);
  first[0].club = 0;
  assert.deepEqual(await api.getPersonStats(filters), second);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal((await api.getPersonStats({ ...filters, clubId: 102 }))[0].club, 102);
  assert.match((await api.getPersonRecords(filters))[0].route, /person_records$/);
  assert.equal(fetch.mock.callCount(), 3);

  // El selector invalida las lecturas al cambiar de club.
  api.invalidateReadCache();
  await api.getPersonStats(filters);
  assert.equal(fetch.mock.callCount(), 4);
});

test('la línea de tiempo pagina en orden estable y permite reintentar si falla una página posterior', async (t) => {
  const rows = Array.from({ length: 1001 }, (_, player_id) => ({ match_id: 'm', player_id }));
  let failed = false;
  const fetch = mockFetch(t, (url) => {
    const p = url.searchParams;
    assert.equal(p.get('order'), 'played_at.asc,match_id.asc,player_id.asc');
    assert.equal(p.get('incomplete'), 'is.false');
    const offset = Number(p.get('offset'));
    if (offset === 1000 && !failed) {
      failed = true;
      return new Response('Sin servicio', { status: 503 });
    }
    return Response.json(rows.slice(offset, offset + Number(p.get('limit'))));
  });
  const query = { ...filters, excludeIncomplete: true };
  await assert.rejects(api.getRatingsTimeline(query), /503/);
  assert.deepEqual(await api.getRatingsTimeline(query), rows);
  assert.equal(fetch.mock.callCount(), 3);
});

test('subir y quitar una foto invalidan las lecturas, y cada escritura llega a Storage', async (t) => {
  let file = null;
  const fetch = mockFetch(t, (url, { method }) => {
    if (url.pathname.includes('/object/list/')) return Response.json(file ? [file] : []);
    file = method === 'POST' ? { name: '1.webp', updated_at: 'nuevo' } : null;
    return Response.json({});
  });
  assert.equal((await api.getPlayerPhotos()).size, 0);
  assert.equal((await api.getPlayerPhotos()).size, 0);
  assert.equal(fetch.mock.callCount(), 1);

  const photo = new Blob(['foto'], { type: 'image/webp' });
  await api.uploadPlayerPhoto(1, photo);
  assert.match((await api.getPlayerPhotos()).get(1), /1\.webp\?t=nuevo$/);
  await api.uploadPlayerPhoto(1, photo);
  assert.match((await api.getPlayerPhotos()).get(1), /1\.webp\?t=nuevo$/);
  await api.deletePlayerPhoto(1);
  assert.equal((await api.getPlayerPhotos()).size, 0);
  assert.equal(fetch.mock.callCount(), 7);
});

test('integridad va siempre a la red y verificar de nuevo también invalida las otras lecturas', async (t) => {
  const fetch = mockFetch(t, () => Response.json([]));
  await api.getPersonStats(filters);
  await api.getIntegrityReport(filters.clubId);
  await api.getIntegrityReport(filters.clubId);
  await api.getPersonStats(filters);
  assert.equal(fetch.mock.callCount(), 3);
  await api.getIntegrityReport(filters.clubId, true);
  assert.equal(fetch.mock.calls[3].arguments[1].cache, 'no-store');
  await api.getPersonStats(filters);
  assert.equal(fetch.mock.callCount(), 5);
});

test('los errores de Supabase y de la lista de fotos permiten volver a consultar', async (t) => {
  let fail = true;
  const fetch = mockFetch(t, () => (fail ? new Response('sin servicio', { status: 503 }) : Response.json([])));
  await assert.rejects(api.getPersonStats(filters), /503/);
  assert.equal((await api.getPlayerPhotos()).size, 0);
  fail = false;
  assert.deepEqual(await api.getPersonStats(filters), []);
  assert.equal((await api.getPlayerPhotos()).size, 0);
  assert.equal(fetch.mock.callCount(), 4);
});

test('una respuesta anterior a la invalidación no reemplaza ni borra la lectura nueva', async () => {
  const reads = createReadCache();
  const { promise, resolve } = Promise.withResolvers();
  const { promise: failing, reject } = Promise.withResolvers();
  const old = reads.read('stats', () => promise);
  const oldFailure = reads.read('photos', () => failing);
  reads.clear();
  const newStats = reads.read('stats', async () => ['nuevas']);
  const newPhotos = reads.read('photos', async () => ['nuevas']);
  resolve(['viejas']);
  reject(new Error('sin servicio'));
  assert.deepEqual(await old, ['viejas']);
  await assert.rejects(oldFailure, /sin servicio/);
  assert.equal(reads.read('stats', assert.fail), newStats);
  assert.equal(reads.read('photos', assert.fail), newPhotos);
});

test('Últimos N salta el abandono en el corte y cuenta cada partido una sola vez entre páginas', async (t) => {
  const matches = [
    { match_id: 'm3', played_at: '2026-12-03', incomplete: false },
    { match_id: 'm2', played_at: '2026-12-02', incomplete: true },
    { match_id: 'm1', played_at: '2026-12-01', incomplete: false },
  ];
  mockFetch(t, (url) => {
    const p = url.searchParams;
    assert.equal(p.get('club_id'), 'eq.101');
    assert.equal(p.get('match_type'), 'in.(leagueMatch)');
    if (url.pathname.endsWith('/matches')) return Response.json(matches.slice(0, Number(p.get('limit'))));
    assert.match(url.pathname, /v_player_match_stats$/);
    assert.equal(p.get('incomplete'), 'is.false');
    assert.equal(p.get('select'), 'match_id,played_at');
    assert.equal(p.get('order'), 'played_at.desc,match_id.asc,player_id.asc');
    const offset = Number(p.get('offset'));
    const rows = matches.filter((m) => !m.incomplete).flatMap((m) => [m, m]);
    return Response.json(rows.slice(offset, offset + 1));
  });
  const excluding = { ...filters, excludeIncomplete: true };
  assert.equal(await api.getNthLatestMatchDate(filters, 2), '2026-12-02');
  assert.equal(await api.getNthLatestMatchDate(excluding, 2), '2026-12-01');
  assert.equal(await api.getNthLatestMatchDate(excluding, 3), null);
});

test('respuestas en orden invertido no mezclan ranking, línea de tiempo, fotos, rivales ni corte', async (t) => {
  const { promise: oldReads, resolve: allowOldReads } = Promise.withResolvers();
  const { promise: requested, resolve: oldRequested } = Promise.withResolvers();
  mockFetch(t, async (url, { body }) => {
    const table = url.pathname.split('/').at(-1);
    const p = url.searchParams;
    const args = body ? JSON.parse(body) : {};
    const club = args.p_club_id ?? Number(p.get('club_id')?.slice(3));
    if (table === 'matches') return Response.json([{ played_at: club === 101 ? '2026-12-01' : '2026-12-02' }]);
    if (table === 'player-photos') return Response.json([{ name: '1.webp', updated_at: 'actual' }]);
    if (table === 'person_stats' && club === 101) {
      oldRequested();
      await oldReads;
    }
    return Response.json([{ table, club }]);
  });
  let id = 0;
  let state;
  async function refresh(base) {
    const requestId = ++id;
    const data = await loadRefreshData(api, { ...previous, base, lastN: 1 }, () => requestId === id);
    if (data) state = data;
  }

  const older = refresh(filters);
  await requested;
  api.invalidateReadCache();
  await refresh({ ...filters, clubId: 102 });
  const current = state;
  allowOldReads();
  await older;
  assert.equal(state, current);
  assert.equal(state.lastFrom, '2026-12-02');
  assert.equal(state.filters.from, state.lastFrom);
  for (const key of ['ranking', 'timeline', 'oppPlayers', 'members', 'relative', 'records']) assert.equal(state[key][0].club, 102);
  assert.match(state.photos.get(1), /actual$/);
});

test('una recarga desplazada no continúa tras cargar divisiones o calcular el corte', async (t) => {
  const fetch = mockFetch(t, (url) => Response.json(url.pathname.endsWith('/matches') ? [{ played_at: '2026-12-02' }] : []));
  assert.equal(await loadRefreshData(api, { ...previous, lastN: 1 }, () => false), undefined);
  assert.equal(fetch.mock.callCount(), 2);
  let checks = 0;
  assert.equal(await loadRefreshData(api, { ...previous, lastN: 1 }, () => ++checks === 1), undefined);
  assert.equal(fetch.mock.callCount(), 3);
});

test('la recarga conserva las salidas previstas para filtros vacíos y lecturas opcionales fallidas', async (t) => {
  const fetch = mockFetch(t, (url) => {
    if (/\/(person_stats|person_records|relative_stats)$/.test(url.pathname)) return Response.json([]);
    throw new Error('sin conexión');
  });
  const members = [{ person_id: 1 }];
  const photos = new Map([[1, 'foto']]);
  const empty = await loadRefreshData(api, { base: { ...filters, types: [] }, lastN: 1, members, photos }, () => true);
  assert.equal(empty.photos, photos);
  assert.equal(empty.members, members);
  assert.deepEqual(empty.ranking, []);
  assert.equal(empty.timelineFailed, false);
  assert.equal(fetch.mock.callCount(), 3);
  const failed = await loadRefreshData(api, { ...previous, lastN: 1 }, () => true);
  assert.equal(failed.lastFrom, null);
  assert.deepEqual(failed.timeline, []);
  assert.equal(failed.timelineFailed, true);
  assert.equal(failed.photos.size, 0);
  assert.equal(failed.oppPlayers, null);
  assert.deepEqual(failed.members, []);
});
