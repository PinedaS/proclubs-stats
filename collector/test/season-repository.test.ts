import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServiceClient, RepositoryError, SupabaseStatsRepository } from '../src/repository.ts';
import { initialWatch, nextWatch, type SeasonCapture } from '../src/seasons.ts';

const clubId = 1;
const since = '2026-12-03T06:30:00.000Z';
const at = '2026-12-03T07:30:00.000Z';

type MockResponse = { status?: number; data: unknown };
function mockRest(...responses: MockResponse[]) {
  const warnings: string[] = [];
  const requests: { url: URL; method: string; body: unknown; headers: Headers }[] = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    requests.push({
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
      headers: new Headers(init?.headers),
    });
    const response = responses.shift();
    assert.ok(response, `Petición inesperada a ${url.pathname}`);
    return Response.json(response.data, { status: response.status ?? 200 });
  };
  return {
    repo: new SupabaseStatsRepository(createServiceClient('https://test.invalid', 'test', fetchMock), (msg) => warnings.push(msg)),
    requests,
    warnings,
  };
}

const prior = { captured_at: since, season_games: 32, season_points: 33, games_played: 104 };
const watch = initialWatch(since, prior);
const captureAt = (captured_at: string): SeasonCapture => ({ captured_at, hasOverall: true, hasSeasonRow: true, season_games: 1, season_points: 3, games_played: 105 });
const context = { expectedEndAt: null, ownLeagueMatches: ['2026-12-03T07:45:00.000Z'], witnesses: [] };
let decision = nextWatch(watch, captureAt(at), context);
for (const time of ['2026-12-03T08:00:00.000Z', '2026-12-03T08:30:00.000Z']) decision = nextWatch(decision.watch, captureAt(time), context);
const advance = decision.advance!;

test('guarda el seguimiento y envía un avance idempotente con la evidencia completa', async () => {
  const { repo, requests } = mockRest({ data: [] }, { data: [] }, { data: [watch] }, { data: [] }, { data: 'ya_avanzada' });
  assert.equal(await repo.getSeasonWatch(clubId), null);
  await repo.saveSeasonWatch(clubId, watch, null);
  assert.deepEqual(await repo.getSeasonWatch(clubId), watch);
  const updated = { ...watch, updated_at: at };
  await repo.saveSeasonWatch(clubId, updated, watch);
  assert.equal(await repo.advanceSeason(clubId, 2, advance), 'ya_avanzada');

  const [, insert, , update, rpc] = requests;
  assert.equal(insert?.method, 'POST');
  assert.deepEqual(insert?.body, { club_id: clubId, ...watch });
  assert.match(insert?.headers.get('prefer') ?? '', /resolution=ignore-duplicates/);
  assert.equal(update?.method, 'PATCH');
  assert.equal(update?.url.searchParams.get('updated_at'), `eq.${since}`);
  assert.deepEqual(update?.body, updated);
  assert.equal(rpc?.url.pathname, '/rest/v1/rpc/advance_club_season');
  assert.deepEqual(rpc?.body, {
    p_club_id: clubId, p_from_season: 2, p_started_at: at, p_estimated: true,
    p_prev_games: 32, p_prev_points: 33, p_evidence: advance.evidence,
  });
});

test('propaga los errores de seguimiento como errores del repositorio', async () => {
  const { repo } = mockRest(
    { status: 404, data: { message: 'no existe la tabla' } },
    { status: 400, data: { code: '42P01', message: 'no existe la relación' } },
    { status: 400, data: { code: 'PGRST202', message: 'no existe la función' } },
    { status: 403, data: { code: '42501', message: 'permiso denegado' } },
  );
  await assert.rejects(repo.getSeasonWatch(clubId), RepositoryError);
  await assert.rejects(repo.saveSeasonWatch(clubId, watch, null), RepositoryError);
  await assert.rejects(repo.advanceSeason(clubId, 2, advance), RepositoryError);
  await assert.rejects(repo.getSeasonWatch(clubId), /42501/);
});

test('lee schema_features y apaga el seguimiento si la respuesta falta o es inválida', async () => {
  const { repo, requests, warnings } = mockRest(
    { data: { season_watch: true, otra_funcion: false } },
    { status: 400, data: { code: '42883', message: 'función indefinida' } },
    { status: 404, data: { message: 'no encontrado' } },
    { data: null },
    { data: ['season_watch'] },
    { data: {} },
    { data: { season_watch: 'true' } },
    { data: { season_watch: true, otra_funcion: null } },
  );
  assert.deepEqual(await repo.getSchemaFeatures(), { seasonWatch: true, clubSkill: false, captureHash: false });
  // assert.deepEqual(warnings, []) estrecharía el tipo a never[] para TypeScript.
  assert.equal(warnings.length, 0);
  for (let i = 0; i < 7; i++) assert.deepEqual(await repo.getSchemaFeatures(), { seasonWatch: false, clubSkill: false, captureHash: false });
  assert.equal(requests.length, 8);
  assert.ok(requests.every(({ url }) => url.pathname === '/rest/v1/rpc/schema_features'));
  assert.match(warnings[0]!, /función no disponible.*42883/);
  assert.match(warnings[1]!, /función no disponible.*404/);
  assert.equal(warnings.filter((msg) => msg.includes('respuesta inválida')).length, 5);
});

test('apaga el seguimiento si se cumple el tiempo de espera de schema_features', async (t) => {
  const timeout = t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  const { repo, warnings } = mockRest({ data: { season_watch: true } });
  assert.deepEqual(await repo.getSchemaFeatures(), { seasonWatch: false, clubSkill: false, captureHash: false });
  assert.equal(timeout.mock.callCount(), 1);
  assert.match(warnings[0]!, /tiempo de espera agotado/);
});

test('lee solo partidos de liga del intervalo y limita los rivales a diez distintos', async () => {
  const opponent = (id: number) => ({ opponent_club_id: id, opponent_name: `Rival ${id}` });
  const { repo, requests } = mockRest(
    { data: Array.from({ length: 100 }, () => opponent(1)) },
    { data: Array.from({ length: 11 }, (_, n) => opponent(n + 1)) },
    { data: Array.from({ length: 100 }, () => ({ played_at: since })) },
    { data: [{ played_at: at }] },
  );
  const rivals = await repo.listRecentSeasonOpponents(clubId, since, at);
  assert.deepEqual(rivals, Array.from({ length: 10 }, (_, n) => opponent(n + 1)));
  const times = await repo.listLeagueMatchTimes(clubId, since, at);
  assert.equal(times.length, 101);
  assert.equal(times.at(-1), at);
  for (const { url } of requests) {
    assert.equal(url.pathname, '/rest/v1/matches');
    assert.equal(url.searchParams.get('match_type'), 'eq.leagueMatch');
    assert.deepEqual(url.searchParams.getAll('played_at'), [`gt.${since}`, `lte.${at}`]);
  }
  assert.equal(requests[1]?.url.searchParams.get('offset'), '100');
  assert.equal(requests[3]?.url.searchParams.get('offset'), '100');
});

test('distingue una temporada cerrada de un club nuevo y lee la última foto válida', async () => {
  const first = { club_id: clubId, season_no: 2, started_at: since, detected_by: 'inicio del registro' } as const;
  const { repo, requests } = mockRest({ data: [] }, { data: [{ season_no: 1 }] }, { data: [prior] }, { data: [{ season_no: 2 }] }, { data: [] });
  assert.equal(await repo.getOpenSeason(clubId), null);
  assert.equal(await repo.hasSeasons(clubId), true);
  assert.deepEqual(await repo.getLatestValidSeasonSnapshot(clubId, since), prior);
  assert.equal(await repo.getGameSeasonNo('FC27'), 2);
  await repo.initializeSeason(first);
  assert.equal(requests[2]?.url.searchParams.get('captured_at'), `gte.${since}`);
  assert.equal(requests[2]?.url.searchParams.get('season_games'), 'not.is.null');
  assert.match(requests[4]?.headers.get('prefer') ?? '', /resolution=ignore-duplicates/);
  assert.deepEqual(requests[4]?.body, first);
});
