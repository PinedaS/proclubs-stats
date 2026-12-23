// Se ejecuta con test/integration/run.sh (levanta Postgres + PostgREST).
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildRestoreSql, exportConsistentTables } from '../../src/backup.ts';
import { describe, test } from 'node:test';
import type { ClubMatch } from 'proclubs-sdk';
import { collect } from '../../src/collect.ts';
import type { MatchType } from '../../src/domain.ts';
import type { MatchSource } from '../../src/ea-source.ts';
import { SupabaseStatsRepository, createServiceClient } from '../../src/repository.ts';

const API_URL = process.env.INT_API_URL;
const JWT_SECRET = process.env.INT_JWT_SECRET;
if (!API_URL || !JWT_SECRET) throw new Error('Corre esta prueba con test/integration/run.sh');

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/matches-leagueMatch.json', import.meta.url), 'utf8'),
) as ClubMatch[];

/** JWT HS256 mínimo, como los que emite Supabase para anon/service_role. */
function jwt(role: string): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role, exp: Math.floor(Date.now() / 1000) + 3600 })}`;
  return `${body}.${createHmac('sha256', JWT_SECRET!).update(body).digest('base64url')}`;
}

// supabase-js llama a <url>/rest/v1/...; PostgREST suelto sirve en la raíz.
const stripPrefix: typeof fetch = (input, init) =>
  fetch(String(input instanceof Request ? input.url : input).replace('/rest/v1', ''), init);

const service = createServiceClient(API_URL, jwt('service_role'), stripPrefix);
const anon = createServiceClient(API_URL, jwt('anon'), stripPrefix);

const source: MatchSource = {
  findClubByName: async () => ({ clubId: '1330384', name: 'Aston Huila' }),
  listMatches: async (_id: string, type: MatchType) => (type === 'leagueMatch' ? structuredClone(fixture) : []),
  getMemberStats: async () => ({
    members: [{ name: 'Jugador_01', proOverall: '78', gamesPlayed: '102', goals: '130', ratingAve: '6.9', proNationality: '56' }],
  }),
  // Nuestro club y los rivales (los rivales con nivel derivado de su id: > 1500).
  getClubOverview: async (clubId: string) => (clubId === '1330384'
    ? {
        overall: { skillRating: '1595', bestDivision: '4', gamesPlayed: '104', wins: '48', ties: '10', losses: '46' },
        season: { clubId: '1330384', points: '47', currentDivision: '3', gamesPlayed: '63' },
      }
    : { overall: { skillRating: String(1500 + Number(clubId.slice(-2))) }, season: { clubId, currentDivision: '5' } }),
  getClubSeason: async (id, name) => (await source.getClubOverview(id, name)).season,
  getExtra: async (_clubId: string, endpoint: string) => (endpoint === 'club/playoffAchievements' ? [] : { endpoint }),
};

const config = {
  clubName: 'Aston Huila',
  platform: 'common-gen5' as const,
  season: 'FC27',
  runner: 'integration-test',
  matchTypes: ['leagueMatch', 'playoffMatch', 'friendlyMatch'] as MatchType[],
};

async function count(table: string): Promise<number> {
  const { count: n, error } = await service.from(table).select('*', { count: 'exact', head: true });
  assert.equal(error, null);
  return n ?? -1;
}

const ourPlayers = new Set(
  fixture.flatMap((m) => Object.keys((m.players as Record<string, object>)['1330384'] ?? {})),
);
const statRows = fixture.reduce(
  (n, m) => n + Object.keys((m.players as Record<string, object>)['1330384'] ?? {}).length,
  0,
);

describe('SupabaseStatsRepository contra Postgres + PostgREST', () => {
  const repo = new SupabaseStatsRepository(service);
  const log = { info() {}, error() {} };
  const firstCapture = () => new Date('2026-11-10T12:00:00Z');

  test('primera ejecución: guarda los 10 partidos', async () => {
    const r = await collect({ config, source, repo, log, now: firstCapture, schemaFeatures: await repo.getSchemaFeatures() });
    assert.equal(r.status, 'success', r.errorMessage ?? '');
    assert.equal(r.matchesNew, 10);
    assert.equal(await count('matches'), 10);
    assert.equal(await count('match_raw'), 10);
    assert.equal(await count('player_match_stats'), statRows);
    assert.equal(await count('accounts'), ourPlayers.size);
    assert.equal(await count('persons'), ourPlayers.size);
  });

  test('segunda ejecución: idempotente, sin personas huérfanas ni fechas pisadas', async () => {
    const saved = await service.from('match_raw').select('match_id, fetched_at, capture_hash').order('match_id');
    assert.ok(saved.data?.every((r) => /^[0-9a-f]{64}$/.test(r.capture_hash)), 'cada captura completa deja su huella');
    // Si una captura quedó a medias (sin huella), se repite; las demás no se vuelven a escribir.
    const [pending, ...rest] = saved.data!;
    assert.equal((await service.from('match_raw').update({ capture_hash: null, fetched_at: '2026-01-01T00:00:00Z' }).eq('match_id', pending!.match_id)).error, null);
    assert.equal((await service.from('match_raw').update({ fetched_at: '2026-01-01T00:00:00Z' }).neq('match_id', pending!.match_id)).error, null);
    const before = await service.from('accounts').select('player_id, first_seen_at, person_id').order('player_id');
    const r = await collect({ config, source, repo, log, now: firstCapture, schemaFeatures: await repo.getSchemaFeatures() });
    const after = await service.from('accounts').select('player_id, first_seen_at, person_id').order('player_id');

    assert.equal(r.status, 'success', r.errorMessage ?? '');
    assert.equal(r.matchesNew, 0);
    assert.equal(await count('matches'), 10);
    assert.equal(await count('player_match_stats'), statRows);
    assert.equal(await count('persons'), ourPlayers.size, 'el trigger no debe crear personas en un upsert');
    assert.deepEqual(after.data, before.data, 'first_seen_at y person_id se conservan');
    const raw = await service.from('match_raw').select('match_id, fetched_at, capture_hash').order('match_id');
    assert.deepEqual(raw.data?.map((r) => r.capture_hash), saved.data!.map((r) => r.capture_hash));
    const rewritten = raw.data!.filter((r) => !r.fetched_at.startsWith('2026-01-01')).map((r) => r.match_id);
    assert.deepEqual(rewritten, [pending!.match_id]);
    assert.equal(rest.length, 9);
  });

  test('collector_runs registra ambas ejecuciones como exitosas', async () => {
    const { data, error } = await service.from('collector_runs').select('status, matches_new, club_id').order('run_id');
    assert.equal(error, null);
    assert.deepEqual(data, [
      { status: 'success', matches_new: 10, club_id: 1330384 },
      { status: 'success', matches_new: 0, club_id: 1330384 },
    ]);
  });

  test('el dashboard (anon) lee estadísticas pero no escribe ni ve el JSON crudo', async () => {
    const stats = await anon.rpc('person_stats', { p_match_types: ['leagueMatch'] });
    assert.equal(stats.error, null);
    assert.equal(stats.data?.length, ourPlayers.size);
    const total = (stats.data as { matches: number }[]).reduce((n, p) => n + p.matches, 0);
    assert.equal(total, statRows);

    // Experimentales: los regates (código 174) totales deben coincidir con el fixture.
    const expectedDribbles = fixture.reduce((n, m) => n + Object.values(
      (m.players as Record<string, Record<string, Record<string, string>>>)['1330384'] ?? {},
    ).reduce((k, p) => k + (p.match_event_aggregate_0 + ',' + (p.match_event_aggregate_1 ?? ''))
      .split(',').filter((x) => x.startsWith('174:')).reduce((s, x) => s + Number(x.split(':')[1]), 0), 0), 0);
    const dribbles = (stats.data as { dribbles_exp: number }[]).reduce((n, p) => n + Number(p.dribbles_exp ?? 0), 0);
    assert.ok(expectedDribbles > 0);
    assert.equal(dribbles, expectedDribbles);

    const status = await anon.from('v_collector_status').select('*').single();
    assert.equal(status.error, null);
    assert.equal((status.data as { consecutive_failures: number }).consecutive_failures, 0);

    const raw = await anon.from('match_raw').select('match_id').limit(1);
    assert.ok(raw.error, 'anon no debe leer match_raw');

    // Métricas calculadas: G+A por 90 y presencia, coherentes con los totales.
    const one = (stats.data as Record<string, number>[]).find((p) => Number(p.matches) === 10)!;
    assert.equal(Number(one.club_matches), 10);
    assert.equal(Number(one.attendance_pct), 100);
    assert.equal(
      Number(one.ga_per90),
      Math.round(((Number(one.goals) + Number(one.assists)) * 5400 / Number(one.seconds_played)) * 100) / 100,
    );
    assert.ok(Number(one.avg_opponent_skill) > 1500, 'la fuerza del rival llega a person_stats');

    // Foto de miembros: anon lee la vista, pero no la columna raw.
    const members = await anon.from('v_member_latest').select('member_name, pro_overall, games_played, ea_games_since_first');
    assert.equal(members.error, null);
    assert.deepEqual(members.data, [{ member_name: 'Jugador_01', pro_overall: 78, games_played: 102, ea_games_since_first: 0 }]);
    const raw2 = await anon.from('member_snapshots').select('raw').limit(1);
    assert.ok(raw2.error, 'anon no debe leer member_snapshots.raw');

    const ins = await anon.from('matches').insert({
      match_id: '1', club_id: 1330384, match_type: 'leagueMatch', played_at: new Date().toISOString(),
      goals_for: 0, goals_against: 0,
    });
    assert.ok(ins.error, 'anon no debe insertar');
  });

  test('análisis (anon): foto del club, plataforma, récords y comparativas', async () => {
    const club = await anon.from('club_snapshots').select('skill_rating, current_division, season_points');
    assert.equal(club.error, null);
    assert.deepEqual(club.data, [{ skill_rating: 1595, current_division: 3, season_points: 47 }]);
    assert.ok((await anon.from('club_snapshots').select('raw').limit(1)).error, 'anon no lee club_snapshots.raw');

    const ps = await anon.rpc('person_stats', {});
    assert.equal(ps.error, null);
    assert.ok((ps.data as { platforms: string }[]).every((p) => p.platforms === 'ps5'));

    const rec = await anon.rpc('person_records', {});
    assert.equal(rec.error, null);
    for (const split of ['rival', 'type', 'team_size']) {
      const r = await anon.rpc('person_split_stats', { p_split: split });
      assert.equal(r.error, null, `${split}: ${r.error?.message}`);
      assert.ok((r.data as unknown[]).length > 0, split);
    }
    for (const group of ['position', 'archetype']) {
      const rel = await anon.rpc('relative_stats', { p_group: group });
      assert.equal(rel.error, null, `${group}: ${rel.error?.message}`);
      assert.ok((rel.data as unknown[]).length > 0, group);
      const det = await anon.rpc('relative_stats_detail', { p_group: group });
      assert.equal(det.error, null);
    }
    // Excluir incompletos: el partido abandonado (165126453510292) deja de contar.
    const all = await anon.rpc('person_stats', { p_exclude_incomplete: false });
    const complete = await anon.rpc('person_stats', { p_exclude_incomplete: true });
    const total = (d: unknown) => (d as { matches: number }[]).reduce((n, p) => n + Number(p.matches), 0);
    assert.ok(total(complete.data) < total(all.data));
  });

  test('051: anon suma una vista abierta, pero no lee ni escribe la tabla', async () => {
    const counted = await anon.rpc('count_view', { p_club_id: 1330384, p_view: 'ranking' });
    assert.equal(counted.error, null);
    assert.ok((await anon.from('view_counts').select('views')).error, 'anon no lee view_counts');
    assert.ok((await anon.from('view_counts').insert({ day: '2026-12-24', club_id: 1330384, view: 'ranking' })).error, 'anon no escribe view_counts');
  });

  test('fuerza del rival: se guarda en cada partido y no la pisa el upsert siguiente', async () => {
    const { data, error } = await service.from('matches').select('match_id, opponent_skill_rating');
    assert.equal(error, null);
    assert.ok((data as { opponent_skill_rating: number | null }[]).every((m) => m.opponent_skill_rating! > 1500));
  });

  test('019: fotos crudas de EA (propias y de rivales) guardadas; anon no las lee', async () => {
    const { data, error } = await service.from('ea_snapshots').select('endpoint, is_opponent');
    assert.equal(error, null);
    const rows = data as { endpoint: string; is_opponent: boolean }[];
    assert.deepEqual([...new Set(rows.filter((r) => !r.is_opponent).map((r) => r.endpoint))].sort(), ['club/playoffAchievements', 'clubs/info', 'members/career/stats']);
    assert.ok(rows.some((r) => r.is_opponent && r.endpoint === 'clubs/overallStats'));
    const asAnon = await anon.from('ea_snapshots').select('endpoint');
    assert.ok(asAnon.error || (asAnon.data ?? []).length === 0, 'anon no ve ea_snapshots');
  });

  test('seguimiento: conserva la última captura válida del día y abre una sola temporada 3', async () => {
    const clubId = 1330384;
    const seeded = await service.from('club_seasons').update({ season_no: 2 }).eq('club_id', clubId).eq('season_no', 1);
    assert.equal(seeded.error, null);
    const leagueMatch: ClubMatch = { ...fixture[0]!, matchId: '700000002', timestamp: Date.parse('2026-11-10T12:30:00Z') / 1000 };
    const simulated: MatchSource = {
      ...source,
      listMatches: async () => [],
      getClubOverview: async () => ({ overall: { gamesPlayed: '104' }, season: null }),
    };
    const runAt = async (time: string) => {
      const schemaFeatures = await repo.getSchemaFeatures();
      assert.deepEqual(schemaFeatures, { seasonWatch: true, clubSkill: true, captureHash: true });
      const result = await collect({ config, source: simulated, repo, log, schemaFeatures, now: () => new Date(`2026-11-10T${time}:00Z`) });
      assert.equal(result.status, 'success', result.errorMessage ?? '');
      return result;
    };

    for (const time of ['12:15', '12:45', '13:15']) await runAt(time);
    const waiting = await repo.getSeasonWatch(clubId);
    assert.equal(waiting?.status, 'posible_transicion');
    assert.equal(waiting.missing_count, 3);
    assert.equal(waiting.last_valid_games, 63);
    assert.equal(await count('club_seasons'), 1);
    assert.equal(await count('club_snapshots'), 1, 'las capturas vacías sobrescribieron la foto diaria');
    const publicStatus = await anon.from('v_club_season_status').select('*').eq('club_id', clubId).single();
    assert.equal(publicStatus.error, null);
    assert.deepEqual(Object.keys(publicStatus.data).sort(), ['club_id', 'since', 'status']);
    assert.equal(publicStatus.data.status, 'posible_transicion');
    assert.equal(Date.parse(publicStatus.data.since), Date.parse('2026-11-10T12:15:00Z'));
    assert.ok((await anon.from('club_season_watch').select('*')).error);

    simulated.listMatches = async (id, type) => id === String(clubId) && type === 'leagueMatch' ? [leagueMatch] : [];
    simulated.getClubOverview = async (id, name) => id !== String(clubId) ? source.getClubOverview(id, name) : {
      overall: { gamesPlayed: '105' },
      season: { gamesPlayed: '1', points: '3' },
    };
    assert.equal((await runAt('13:30')).matchesNew, 1);
    const confirmed = await repo.getSeasonWatch(clubId);
    assert.equal(confirmed?.status, 'reinicio_confirmado');
    assert.equal(confirmed.last_valid_games, 1);
    assert.equal(confirmed.missing_count, 0);
    assert.equal((await runAt('13:45')).matchesNew, 0);

    const seasons = await service.from('club_seasons')
      .select('season_no,started_at,ended_at,prev_games,prev_points,evidence,started_at_estimated').eq('club_id', clubId).order('season_no');
    assert.equal(seasons.error, null);
    assert.deepEqual(seasons.data?.map((row) => row.season_no), [2, 3]);
    const [previous, current] = seasons.data!;
    assert.equal(previous!.ended_at, current!.started_at);
    assert.equal(Date.parse(current!.started_at), Date.parse('2026-11-10T12:15:00Z'));
    assert.equal(current!.ended_at, null);
    assert.equal(current!.prev_games, 63);
    assert.equal(current!.prev_points, 47);
    assert.equal(current!.evidence.partidos_liga_propios, 1);
    assert.equal(current!.started_at_estimated, true);
    assert.equal((await repo.getSeasonWatch(clubId))?.status, 'activa');
  });

  test('respaldo: exporta todas las tablas y genera el SQL de restauración', async () => {
    const dir = process.env.INT_BACKUP_DIR ?? (await mkdtemp(join(tmpdir(), 'pc-backup-')));
    const counts = await exportConsistentTables(service, dir, { attempts: 1 });
    assert.equal(counts.matches, 11);
    assert.equal(counts.member_snapshots, 1);
    assert.equal(counts.collector_runs, 7);
    const sql = await buildRestoreSql(dir);
    // run.sh lo aplica a una base vacía y compara contra la original.
    if (process.env.INT_RESTORE_SQL) await writeFile(process.env.INT_RESTORE_SQL, sql);
  });
});
