// Operaciones del repositorio contra una API REST simulada (sin red ni base de datos).
// La integración real con PostgREST y Postgres está en test/integration (Docker).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServiceClient, RepositoryError, SupabaseStatsRepository } from '../src/repository.ts';
import { toClubSnapshotRow } from '../src/club.ts';

type MockResponse = { status?: number; data: unknown };
function mockRest(...responses: MockResponse[]) {
  const requests: { url: URL; method: string; body: unknown }[] = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    requests.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? JSON.parse(init.body) : null });
    const response = responses.shift();
    assert.ok(response, `Petición inesperada a ${url.pathname}`);
    return Response.json(response.data, { status: response.status ?? 200 });
  };
  return { repo: new SupabaseStatsRepository(createServiceClient('https://test.invalid', 'test', fetchMock)), requests };
}
const ok = (data: unknown = []): MockResponse => ({ data });
const path = (r: { url: URL }) => r.url.pathname.replace('/rest/v1/', '');

test('registro de ejecuciones y club', async () => {
  const { repo, requests } = mockRest(ok({ run_id: 7 }), ok(), ok());
  assert.equal(await repo.startRun('github'), 7);
  await repo.finishRun(7, { status: 'success', clubId: 1, matchesSeen: 10, matchesNew: 2, errorCode: null, errorMessage: null });
  await repo.upsertClub({ club_id: 1, name: 'Club', platform: 'common-gen5', season: 'FC27' } as never);
  assert.deepEqual(requests.map((r) => `${r.method} ${path(r)}`), ['POST collector_runs', 'PATCH collector_runs', 'POST clubs']);
  assert.equal(requests[1]?.url.searchParams.get('run_id'), 'eq.7');
  assert.equal((requests[1]?.body as { status: string }).status, 'success');
});

test('huella de captura: lee las guardadas, marca la captura y guarda las cuentas vistas', async () => {
  const { repo, requests } = mockRest(ok([{ match_id: 'a', capture_hash: 'h' }]), ok(), ok());
  assert.deepEqual([...(await repo.findCaptureHashes(['a', 'b']))], [['a', 'h']]);
  assert.equal((await repo.findCaptureHashes([])).size, 0);
  await repo.setCaptureHash('a', 'h2');
  await repo.saveAccounts([{ player_id: '1', last_known_name: 'x', last_seen_at: '2026-12-22T12:00:00Z', platform: null }]);
  await repo.saveAccounts([]);
  assert.deepEqual(requests.map((r) => `${r.method} ${path(r)}`), ['GET match_raw', 'PATCH match_raw', 'POST accounts']);
  // El JSON completo no se lee: solo la huella.
  assert.equal(requests[0]?.url.searchParams.get('select'), 'match_id,capture_hash');
  assert.deepEqual(requests[1]?.body, { capture_hash: 'h2' });
  assert.equal(requests[2]?.url.searchParams.get('on_conflict'), 'player_id');
});

test('partidos: existentes, crudos, normalizados y datos que solo se llenan si faltan', async () => {
  const { repo, requests } = mockRest(
    ok([{ match_id: 'a' }]), // findExistingMatchIds
    ok(), // saveRawMatch
    ok(), ok(), ok(), // saveNormalizedMatch: matches, accounts, stats
    ok(), // saveNormalizedMatch sin cuentas ni stats
    ok([{ match_id: 'b' }]), // findMatchesMissingOpponentSkill
    ok(), ok(), // setOpponentSkill, setOpponentDivision
    ok(), ok(), // setPlayerOverall (dos filas)
    ok(), // setClubDivision
    ok(), // setClubSkill
    ok(), // setClubCrest
  );
  assert.deepEqual([...(await repo.findExistingMatchIds(['a', 'b']))], ['a']);
  assert.deepEqual([...(await repo.findExistingMatchIds([]))], []);
  await repo.saveRawMatch({ match_id: 'a', payload: {} } as never);
  await repo.saveNormalizedMatch({ match: { match_id: 'a' }, accounts: [{ player_id: 'p' }], stats: [{ match_id: 'a', player_id: 'p' }] } as never);
  await repo.saveNormalizedMatch({ match: { match_id: 'c' }, accounts: [], stats: [] } as never);
  assert.deepEqual([...(await repo.findMatchesMissingOpponentSkill(['a', 'b']))], ['b']);
  assert.deepEqual([...(await repo.findMatchesMissingOpponentSkill([]))], []);
  await repo.setOpponentSkill('b', 1500);
  await repo.setOpponentDivision('b', 6);
  await repo.setPlayerOverall([
    { match_id: 'a', player_id: 'p', pro_overall: 80 },
    { match_id: 'a', player_id: 'q', pro_overall: 81 },
  ]);
  await repo.setClubDivision(['a'], 6);
  await repo.setClubDivision([], 6);
  await repo.setClubSkill(['a'], 1650);
  await repo.setClubSkill([], 1650);
  await repo.setClubCrest(1, 243, null);
  const paths = requests.map((r) => `${r.method} ${path(r)}`);
  assert.deepEqual(paths, [
    'GET matches', 'POST match_raw', 'POST matches', 'POST accounts', 'POST player_match_stats', 'POST matches',
    'GET matches', 'PATCH matches', 'PATCH matches', 'PATCH player_match_stats', 'PATCH player_match_stats', 'PATCH matches', 'PATCH matches', 'PATCH clubs',
  ]);
  // Nunca pisa un dato ya guardado: solo actualiza donde está vacío.
  assert.equal(requests[8]?.url.searchParams.get('opponent_division'), 'is.null');
  assert.equal(requests[9]?.url.searchParams.get('pro_overall'), 'is.null');
  assert.equal(requests[11]?.url.searchParams.get('club_division'), 'is.null');
  assert.equal(requests[12]?.url.searchParams.get('club_skill_rating'), 'is.null');
  assert.deepEqual(requests[12]?.body, { club_skill_rating: 1650 });
});

test('la búsqueda de partidos anteriores excluye la fecha del borde y filtra por club y tipo', async () => {
  const { repo, requests } = mockRest(ok(), ok([{ match_id: '1' }]));
  const before = '2026-12-21T12:00:00.000Z';
  assert.equal(await repo.hasMatchesBefore(1, 'leagueMatch', before), false);
  assert.equal(await repo.hasMatchesBefore(1, 'leagueMatch', before), true);
  const query = requests[0]?.url.searchParams;
  assert.equal(query?.get('played_at'), `lt.${before}`);
  assert.equal(query?.get('club_id'), 'eq.1');
  assert.equal(query?.get('match_type'), 'eq.leagueMatch');
});

test('fotos del club, de los miembros y crudos de EA (y listas vacías sin petición)', async () => {
  const { repo, requests } = mockRest(ok(), ok(), ok());
  await repo.saveClubSnapshot({ club_id: 1, snapshot_date: '2026-12-03' } as never);
  await repo.saveMemberSnapshots([]);
  await repo.saveMemberSnapshots([{ club_id: 1, member_name: 'x', snapshot_date: '2026-12-03' } as never]);
  await repo.saveEaSnapshots([]);
  await repo.saveEaSnapshots([{ for_club_id: 1, club_id: 1, endpoint: 'clubs/info', snapshot_date: '2026-12-03' } as never]);
  assert.deepEqual(requests.map((r) => `${r.method} ${path(r)}`), ['POST club_snapshots', 'POST member_snapshots', 'POST ea_snapshots']);
  assert.equal(requests[0]?.url.searchParams.get('on_conflict'), 'club_id,snapshot_date');
});

test('reintenta la foto sin los contadores de temporada si falta una columna de la 038', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const row = toClubSnapshotRow({}, { promotions: 1, relegations: 0 }, '1', new Date('2026-12-08T12:00:00Z'))!;
  const { season_promotions, season_relegations, ...legacyRow } = row;
  assert.deepEqual([season_promotions, season_relegations], [1, 0]);
  for (const code of ['PGRST204', '42703']) {
    const { repo, requests } = mockRest({ status: 400, data: { code, message: 'Falta season_promotions' } }, ok());
    await repo.saveClubSnapshot(row);
    assert.deepEqual(requests.map((r) => r.body), [row, legacyRow]);
    assert.ok(requests.every((r) => r.url.searchParams.get('on_conflict') === 'club_id,snapshot_date'));
  }
  assert.equal(warn.mock.callCount(), 2);

  const unrelated = mockRest({ status: 400, data: { code: '42703', message: 'Falta season_games' } });
  await assert.rejects(unrelated.repo.saveClubSnapshot(row), RepositoryError);
  assert.equal(unrelated.requests.length, 1);
});

test('temporadas: la abierta y la del juego', async () => {
  const open = { season_no: 2, started_at: '2026-10-22T07:00:00Z', expected_end_at: null };
  const { repo } = mockRest(
    ok([open]), ok([]), // getOpenSeason con y sin temporada
    ok([{ season_no: 2 }]), ok([]), // getGameSeasonNo
  );
  assert.deepEqual(await repo.getOpenSeason(1), open);
  assert.equal(await repo.getOpenSeason(1), null);
  assert.equal(await repo.getGameSeasonNo('FC27'), 2);
  assert.equal(await repo.getGameSeasonNo('FC27'), null);
});

test('un error de la base se informa con la operación y el código', async () => {
  const { repo } = mockRest({ status: 409, data: { code: '23505', message: 'clave duplicada' } });
  await assert.rejects(repo.saveRawMatch({ match_id: 'a', payload: {} } as never), (err: unknown) =>
    err instanceof RepositoryError && err.message.includes('saveRawMatch') && err.message.includes('23505'));
});
