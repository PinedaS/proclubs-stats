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

const divisionSnapshots = [
  { snapshot_date: '2026-11-29', captured_at: '2026-11-29T12:00:00Z', current_division: 10, promotions: 2, relegations: 1, season_promotions: 2, season_relegations: 1 },
  { snapshot_date: '2026-12-03', captured_at: '2026-12-03T06:54:00Z', current_division: 6, promotions: 4, relegations: 1, season_promotions: 4, season_relegations: 1 },
  { snapshot_date: '2026-12-04', captured_at: '2026-12-04T12:00:00Z', current_division: 5, promotions: 5, relegations: 1, season_promotions: 1, season_relegations: 0 },
  { snapshot_date: '2026-12-05', captured_at: '2026-12-05T12:00:00Z', current_division: 4, promotions: 5, relegations: 1, season_promotions: null, season_relegations: null },
];
const divisionMatches = [
  { match_id: 't2-x2', played_at: '2026-11-29T11:00:00Z', club_division: 10 },
  { match_id: 'antes', played_at: '2026-12-03T01:54:59-05:00', club_division: 6 },
  { match_id: 'reinicio', played_at: '2026-12-03T01:55:00-05:00', club_division: 6 },
  { match_id: 't3', played_at: '2026-12-04T11:00:00Z', club_division: 5 },
  { match_id: 'sin-contadores', played_at: '2026-12-05T11:00:00Z', club_division: 4 },
];

function mockDivisions(t, missingCode) {
  return mockFetch(t, (url) => {
    if (url.pathname.endsWith('/club_snapshots')) {
      const columns = url.searchParams.get('select').split(',');
      if (missingCode && columns.includes('season_promotions')) return Response.json({ code: missingCode }, { status: 400 });
      return Response.json(divisionSnapshots.map((row) => Object.fromEntries(columns.map((key) => [key, { club_id: filters.clubId, ...row }[key]]))));
    }
    if (url.pathname.endsWith('/v_player_match_stats')) return Response.json(divisionMatches);
    return Response.json([]);
  });
}

test('la cabecera y los partidos usan los ascensos y descensos de la temporada', async (t) => {
  const fetch = mockDivisions(t);
  await api.loadDivisionContext(filters.clubId);
  const snapshots = await api.getClubSnapshots(filters.clubId);
  assert.deepEqual(
    snapshots.map((row) => row.current_division),
    [5, 3, 5, 4],
  );
  assert.deepEqual(
    snapshots.map((row) => row.current_division_ea),
    [10, 6, 5, 4],
  );
  const flags = new Map((await api.getMatchAppearances(filters)).map((row) => [row.match_id, row]));
  assert.deepEqual(
    [...flags.values()].map((row) => row.club_division),
    [5, 3, 6, 5, 4],
  );
  assert.equal(flags.get('t3').club_division_ea, 5);
  assert.equal(fetch.mock.callCount(), 5);
});

test('cada partido recibe el último nivel conocido antes de jugarlo', async (t) => {
  for (const migrated of [true, false]) {
    const fetch = mockFetch(t, (url) => {
      const columns = url.searchParams.get('select').split(',');
      if (url.pathname.endsWith('/club_snapshots'))
        return Response.json([
          { club_id: 101, snapshot_date: '2026-12-10', captured_at: '2026-12-10T23:47:00Z', skill_rating: 1600 },
          { club_id: 101, snapshot_date: '2026-12-11', captured_at: '2026-12-11T23:47:00Z', skill_rating: 1700 },
        ]);
      if (url.pathname.endsWith('/matches') && columns.includes('club_skill_rating'))
        return migrated
          ? Response.json([
              { match_id: 'b', first_collected_at: '2026-12-11T21:02:00Z', club_skill_rating: 1655 },
              { match_id: 'c', first_collected_at: '2026-12-11T21:32:00Z', club_skill_rating: 1680 },
            ])
          : Response.json({ code: '42703' }, { status: 400 });
      if (url.pathname.endsWith('/matches'))
        return Response.json([
          { match_id: 'a', played_at: '2026-12-11T20:00:00Z', opponent_skill_rating: 1650 },
          { match_id: 'b', played_at: '2026-12-11T21:00:00Z', opponent_skill_rating: 1650 },
          { match_id: 'c', played_at: '2026-12-11T21:20:00Z', opponent_skill_rating: 1650 },
          { match_id: 'z', played_at: '2026-12-10T20:00:00Z', opponent_skill_rating: 1650 },
        ]);
      return Response.json([]);
    });
    await api.loadDivisionContext(filters.clubId);
    const rows = await api.getMatches(filters);
    assert.deepEqual(
      rows.map((m) => [m.club_skill_rating, m.club_skill_approx]),
      [[1600, true], [1600, true], migrated ? [1655, false] : [1600, true], [null, false]],
    );
    fetch.mock.restore();
  }
});

test('sin la migración 038, usa el acumulado antes del corte y la escala vieja desde el reinicio', async (t) => {
  for (const code of ['PGRST204', '42703']) {
    const fetch = mockDivisions(t, code);
    await api.loadDivisionContext(filters.clubId);
    const snapshots = await api.getClubSnapshots(filters.clubId);
    assert.deepEqual(
      snapshots.map((row) => row.current_division),
      [5, 3, 5, 4],
    );
    const flags = new Map((await api.getMatchAppearances(filters)).map((row) => [row.match_id, row]));
    assert.deepEqual(
      [...flags.values()].map((row) => row.club_division),
      [5, 3, 6, 5, 4],
    );
    assert.equal(fetch.mock.callCount(), 7);
    fetch.mock.restore();
  }
});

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
  assert.equal(state.lastFailed, false);
  assert.equal(state.filters.from, state.lastFrom);
  for (const key of ['ranking', 'timeline', 'oppPlayers', 'members', 'relative', 'records']) assert.equal(state[key][0].club, 102);
  assert.match(state.photos.get(1), /actual$/);
});

test('una recarga desplazada no continúa tras cargar divisiones o calcular el corte', async (t) => {
  const fetch = mockFetch(t, (url) => Response.json(url.pathname.endsWith('/matches') ? [{ played_at: '2026-12-02' }] : []));
  assert.equal(await loadRefreshData(api, { ...previous, lastN: 1 }, () => false), undefined);
  assert.equal(fetch.mock.callCount(), 3);
  let checks = 0;
  assert.equal(await loadRefreshData(api, { ...previous, lastN: 1 }, () => ++checks === 1), undefined);
  assert.equal(fetch.mock.callCount(), 4);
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
  assert.equal(fetch.mock.callCount(), 4);
  const failed = await loadRefreshData(api, { ...previous, lastN: 1 }, () => true);
  assert.equal(failed.lastFrom, null);
  assert.equal(failed.lastFailed, true, 'el corte de "Últimos N" no se aplicó');
  assert.deepEqual(failed.timeline, []);
  assert.equal(failed.timelineFailed, true);
  assert.equal(failed.photos.size, 0);
  assert.equal(failed.oppPlayers, null);
  assert.deepEqual(failed.members, []);
});

test('la recarga solo lee a los jugadores rivales si se piden', async (t) => {
  const fetch = mockFetch(t, () => Response.json([]));
  const read = () => fetch.mock.calls.filter(({ arguments: [url] }) => new URL(url).pathname.endsWith('/v_opponent_player_stats')).length;
  const without = await loadRefreshData(api, previous, () => true, { rivals: false });
  assert.equal(without.oppPlayers, undefined, 'undefined = sin pedir; null = la lectura falló');
  assert.equal(read(), 0);
  assert.deepEqual((await loadRefreshData(api, previous, () => true)).oppPlayers, []);
  assert.equal(read(), 1);
});

test('las lecturas adelantadas del club se reutilizan y no cambian el contexto en uso', async (t) => {
  const fetch = mockFetch(t, (url) => Response.json(url.pathname.endsWith('/club_seasons') ? [{ season_no: 3 }] : []));
  api.preloadClub(101);
  await api.loadDivisionContext(101);
  assert.deepEqual(await api.getSeasons(101), [{ season_no: 3 }]);
  assert.equal(fetch.mock.callCount(), 4);
  // Otro club candidato, que resulta no ser el elegido, tiene sus propias lecturas.
  api.preloadClub(999);
  await api.loadDivisionContext(101);
  assert.equal(fetch.mock.callCount(), 8);
});

test('la carga normal entrega los datos del ajuste por el pase de sus compañeros', async (t) => {
  const passing = {
    match_id: 'inventado',
    person_id: 1,
    seconds_played: 5400,
    position: 'forward',
    incomplete: false,
    rating: 8,
    pass_attempts: 20,
    passes_made: 16,
  };
  const fetch = mockFetch(t, (url) => {
    if (!url.pathname.endsWith('/v_player_match_stats')) return Response.json([]);
    const columns = url.searchParams.get('select').split(',');
    for (const key of Object.keys(passing)) assert.equal(columns.filter((column) => column === key).length, 1, key);
    return Response.json([Object.fromEntries(columns.filter((key) => Object.hasOwn(passing, key)).map((key) => [key, passing[key]]))]);
  });
  const result = await loadRefreshData(api, previous, () => true);
  assert.equal(result.timelineFailed, false);
  assert.deepEqual(result.timeline, [passing]);
  assert.equal(fetch.mock.calls.filter(({ arguments: [url] }) => new URL(url).pathname.endsWith('/v_player_match_stats')).length, 1);
});

/** Servidor de prueba con el tope de 1000 filas; aplica el orden, las fechas y la página pedidos. */
function mockPagedTable(t, table) {
  return mockFetch(t, (url) => {
    const q = url.searchParams;
    const order =
      q
        .get('order')
        ?.split(',')
        .map((key) => key.split('.')[0]) ?? [];
    const from = q
      .getAll('played_at')
      .find((value) => value.startsWith('gte.'))
      ?.slice(4);
    const rows = table.filter((row) => !from || row.played_at >= from).sort((a, b) => order.map((key) => String(a[key]).localeCompare(String(b[key]))).find(Boolean) ?? 0);
    const start = Number(q.get('offset') ?? 0);
    return Response.json(rows.slice(start, start + Math.min(Number(q.get('limit') ?? 1000), 1000)));
  });
}

const matchDate = (i) => new Date(Date.UTC(2026, 9, 1, 0, i)).toISOString();

test('las consultas de jugadores leen más de 1000 filas sin repetir ni perder ninguna', async (t) => {
  // Desordenadas y con la misma fecha en cada partido: solo el orden completo evita repetidas.
  const table = Array.from({ length: 2300 }, (_, i) => {
    const n = (i * 7) % 2300;
    const match = Math.floor(n / 4);
    const date = matchDate(match);
    return { match_id: `m${match}`, player_id: `p${n % 4}`, played_at: date, club_id: 101, opponent_club_id: n, snapshot_date: date, member_name: `n${n % 4}` };
  });
  const key = (row) => `${row.match_id}/${row.player_id}`;
  const reads = {
    getRatingsTimeline: () => api.getRatingsTimeline(filters),
    getPersonMatches: () => api.getPersonMatches(1, filters),
    getMatchAppearances: () => api.getMatchAppearances(filters),
    getPlayerTimes: () => api.getPlayerTimes(['m1']),
    getOpponentSnapshots: () => api.getOpponentSnapshots(101),
    getMemberLevels: () => api.getMemberLevels(101),
    getMemberHistory: () => api.getMemberHistory(['n1'], 101),
  };
  for (const [name, read] of Object.entries(reads)) {
    const fetch = mockPagedTable(t, table);
    const rows = await read();
    assert.equal(rows.length, 2300, name);
    assert.equal(new Set(rows.map(key)).size, 2300, name);
    assert.equal(fetch.mock.callCount(), 3, name);
    fetch.mock.restore();
  }
});

test('los rivales se leen completos aunque un partido quede cortado entre dos páginas', async (t) => {
  // 7 rivales por partido: 1000 no es múltiplo de 7.
  const table = Array.from({ length: 2100 }, (_, i) => ({ played_at: matchDate(Math.floor(i / 7)), rating: i }));
  const fetch = mockPagedTable(t, table);
  const rows = await api.getOpponentPlayers(filters);
  assert.deepEqual(
    rows.map((row) => row.rating).sort((a, b) => a - b),
    table.map((row) => row.rating),
  );
  assert.equal(fetch.mock.callCount(), 3);
});

test('una página llena de una sola fecha de rivales falla en vez de repetirse sin fin', async (t) => {
  mockPagedTable(
    t,
    Array.from({ length: 1000 }, () => ({ played_at: matchDate(0) })),
  );
  await assert.rejects(api.getOpponentPlayers(filters), /toda la página/);
});
