import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { ProClubsError, type ClubMatch } from 'proclubs-sdk';
import { collect, collectClubs, type CollectDeps } from '../src/collect.ts';
import type { AccountRow, ClubRow, ClubSeasonRow, ClubSnapshotRow, EaSnapshotRow, MatchType, MemberSnapshotRow, NormalizedMatch, RawMatchRow, RunResult } from '../src/domain.ts';
import { ClubNotFoundError, type FoundClub, type MatchSource } from '../src/ea-source.ts';
import { createServiceClient, RepositoryError, SupabaseStatsRepository, type StatsRepository } from '../src/repository.ts';

import type { SeasonAdvance, SeasonWatch } from '../src/seasons.ts';

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/matches-leagueMatch.json', import.meta.url), 'utf8'),
) as ClubMatch[];

// ---------------------------------------------------------------------------
// Dobles de prueba (fakes) en memoria
// ---------------------------------------------------------------------------

class FakeRepo implements StatsRepository {
  runs = new Map<number, RunResult | 'running'>();
  clubs = new Map<number, ClubRow>();
  raw = new Map<string, RawMatchRow>();
  matches = new Map<string, NormalizedMatch>();
  failOnNormalized = false;

  async getSchemaFeatures() {
    return { seasonWatch: true, clubSkill: true, captureHash: true };
  }

  async startRun(): Promise<number> {
    const id = this.runs.size + 1;
    this.runs.set(id, 'running');
    return id;
  }
  async finishRun(id: number, r: RunResult): Promise<void> {
    this.runs.set(id, r);
  }
  async upsertClub(c: ClubRow): Promise<void> {
    this.clubs.set(c.club_id, c);
  }
  async findExistingMatchIds(ids: string[]): Promise<Set<string>> {
    return new Set(ids.filter((id) => this.matches.has(id)));
  }
  async hasMatchesBefore(clubId: number, matchType: MatchType, before: string): Promise<boolean> {
    return [...this.matches.values()].some(({ match: m }) => m.club_id === clubId && m.match_type === matchType && m.played_at < before);
  }
  writes: string[] = [];
  hashes = new Map<string, string>();
  accounts = new Map<string, AccountRow>();
  async findCaptureHashes(ids: string[]): Promise<Map<string, string>> {
    return new Map([...this.hashes].filter(([id]) => ids.includes(id)));
  }
  async setCaptureHash(id: string, hash: string): Promise<void> {
    this.hashes.set(id, hash);
  }
  async saveAccounts(rows: AccountRow[]): Promise<void> {
    for (const row of rows) this.accounts.set(row.player_id, row);
  }
  async saveRawMatch(row: RawMatchRow): Promise<void> {
    this.writes.push(row.match_id);
    this.hashes.delete(row.match_id); // lo hace el trigger de la 048
    this.raw.set(row.match_id, row);
  }
  async saveNormalizedMatch(n: NormalizedMatch): Promise<void> {
    if (this.failOnNormalized) throw new RepositoryError('upsert matches: conexión rechazada');
    this.matches.set(n.match.match_id, n);
    await this.saveAccounts(n.accounts);
  }
  members = new Map<string, MemberSnapshotRow>();
  opponentSkill = new Map<string, number>();
  async saveMemberSnapshots(rows: MemberSnapshotRow[]): Promise<void> {
    for (const r of rows) this.members.set(`${r.member_name}|${r.snapshot_date}`, r);
  }
  async findMatchesMissingOpponentSkill(ids: string[]): Promise<Set<string>> {
    return new Set(ids.filter((id) => this.matches.has(id) && !this.opponentSkill.has(id)));
  }
  async setOpponentSkill(id: string, skill: number): Promise<void> {
    this.opponentSkill.set(id, skill);
  }
  opponentDivision = new Map<string, number>();
  async setOpponentDivision(id: string, division: number): Promise<void> {
    if (!this.opponentDivision.has(id)) this.opponentDivision.set(id, division);
  }
  eaSnapshots = new Map<string, EaSnapshotRow>();
  async saveEaSnapshots(rows: EaSnapshotRow[]): Promise<void> {
    for (const r of rows) this.eaSnapshots.set(`${r.for_club_id}|${r.club_id}|${r.endpoint}|${r.snapshot_date}`, r);
  }
  division = new Map<string, number>();
  async setClubDivision(ids: string[], division: number): Promise<void> {
    for (const id of ids) if (!this.division.has(id)) this.division.set(id, division);
  }
  clubSkill = new Map<string, number>();
  async setClubSkill(ids: string[], skill: number): Promise<void> {
    for (const id of ids) if (!this.clubSkill.has(id)) this.clubSkill.set(id, skill);
  }
  clubSnapshots: ClubSnapshotRow[] = [];
  async saveClubSnapshot(row: ClubSnapshotRow): Promise<void> {
    this.clubSnapshots.push(row);
  }
  overall = new Map<string, number>();
  async setPlayerOverall(rows: { match_id: string; player_id: string; pro_overall: number }[]): Promise<void> {
    for (const r of rows) { const k = `${r.match_id}|${r.player_id}`; if (!this.overall.has(k)) this.overall.set(k, r.pro_overall); }
  }
  crest: { teamId: number | null; crestAssetId: number | null } | null = null;
  async setClubCrest(_clubId: number, teamId: number | null, crestAssetId: number | null): Promise<void> {
    this.crest = { teamId, crestAssetId };
  }
  seasons: (ClubSeasonRow & { ended_at: string | null })[] = [];
  async getOpenSeason(clubId: number) {
    const s = this.seasons.find((x) => x.club_id === clubId && x.ended_at === null);
    return s ? { season_no: s.season_no, started_at: s.started_at, expected_end_at: s.expected_end_at ?? null } : null;
  }
  gameSeasonNo: number | null = null;
  async getGameSeasonNo(): Promise<number | null> {
    return this.gameSeasonNo;
  }
  watch: SeasonWatch | null = null;
  advanceResult: string | null = null;
  async getSeasonWatch() {
    return this.watch;
  }
  async saveSeasonWatch(_clubId: number, watch: SeasonWatch) {
    this.watch = watch;
  }
  async getLatestValidSeasonSnapshot(_clubId: number, since: string) {
    return this.clubSnapshots.findLast((s) => s.captured_at >= since && s.season_games != null && s.games_played != null) ?? null;
  }
  async listRecentSeasonOpponents(_clubId: number, _since: string, _at: string) {
    return this.seasonOpponents;
  }
  seasonOpponents: { opponent_club_id: number; opponent_name: string }[] = [];
  async listLeagueMatchTimes(clubId: number, since: string, at: string) {
    return [...this.matches.values()].map(({ match }) => match)
      .filter((m) => m.club_id === clubId && m.match_type === 'leagueMatch' && m.played_at > since && m.played_at <= at)
      .map((m) => m.played_at);
  }
  async hasSeasons(clubId: number) {
    return this.seasons.some((s) => s.club_id === clubId);
  }
  async initializeSeason(row: ClubSeasonRow) {
    this.seasons.push({ ...row, ended_at: null });
  }
  async advanceSeason(clubId: number, from: number, advance: SeasonAdvance) {
    if (this.advanceResult) return this.advanceResult;
    for (const s of this.seasons) if (s.club_id === clubId && s.ended_at === null) s.ended_at = advance.startedAt;
    await this.initializeSeason({
      club_id: clubId, season_no: from + 1, started_at: advance.startedAt, detected_by: 'reinicio de EA',
      prev_games: advance.prevGames, prev_points: advance.prevPoints,
    });
    return 'avanzada';
  }
}

class FakeSource implements MatchSource {
  data: Partial<Record<MatchType, ClubMatch[] | Error>>;
  club: FoundClub | Error = { clubId: '1330384', name: 'Aston Huila' };

  constructor(data: Partial<Record<MatchType, ClubMatch[] | Error>>) {
    this.data = data;
  }
  async findClubByName(_name: string): Promise<FoundClub> {
    if (this.club instanceof Error) throw this.club;
    return this.club;
  }
  async listMatches(_clubId: string, type: MatchType): Promise<ClubMatch[]> {
    const d = this.data[type] ?? [];
    if (d instanceof Error) throw d;
    return structuredClone(d);
  }
  members: unknown = { members: [{ name: 'Jugador_01', proOverall: '78', gamesPlayed: '102', ratingAve: '6.9' }] };
  skillCalls = 0;
  skillError: Error | null = null;
  async getMemberStats(): Promise<unknown> {
    if (this.members instanceof Error) throw this.members;
    return this.members;
  }
  overview: { overall: unknown; season: unknown } | Error = {
    overall: { skillRating: '1595', bestDivision: '4', gamesPlayed: '104', wins: '48', ties: '10', losses: '46', wstreak: '0', unbeatenstreak: '2' },
    season: { clubId: '1330384', points: '47', currentDivision: '3', gamesPlayed: '63', wins: '30', ties: '7', losses: '26', goals: '157', goalsAgainst: '127',
      clubInfo: { teamId: 243, customKit: { crestAssetId: '99020510' } } },
  };
  async getClubOverview(clubId: string): Promise<{ overall: unknown; season: unknown }> {
    if (clubId !== '1330384') {
      // Rival: nivel y división derivados de su id, para poder comprobarlos.
      this.skillCalls++;
      if (this.skillError) throw this.skillError;
      return { overall: { skillRating: String(1000 + Number(clubId.slice(-3))) }, season: { clubId, currentDivision: '5' } };
    }
    if (this.overview instanceof Error) throw this.overview;
    return this.overview;
  }
  async getClubSeason(clubId: string): Promise<unknown> {
    return (await this.getClubOverview(clubId)).season;
  }
  extras: Partial<Record<string, unknown>> = { 'clubs/info': { name: 'Aston Huila' }, 'club/playoffAchievements': [], 'members/career/stats': { members: [] } };
  async getExtra(_clubId: string, endpoint: string): Promise<unknown> {
    const v = this.extras[endpoint];
    if (v instanceof Error) throw v;
    return v;
  }
}

const silent = { info() {}, error() {} };

function deps(source: MatchSource, repo: StatsRepository): CollectDeps {
  return {
    config: {
      clubName: 'Aston Huila',
      platform: 'common-gen5',
      season: 'FC27',
      runner: 'test',
      matchTypes: ['leagueMatch', 'playoffMatch', 'friendlyMatch'],
    },
    source,
    repo,
    schemaFeatures: { seasonWatch: true, clubSkill: true, captureHash: true },
    log: silent,
    now: () => new Date('2026-11-10T12:00:00Z'),
  };
}

// ---------------------------------------------------------------------------

describe('collect: partidos sin cambios', () => {
  const id = String(fixture[0]!.matchId);
  const later = (d: CollectDeps) => ({ ...d, now: () => new Date('2026-11-10T12:05:00Z') });
  async function captured() {
    const repo = new FakeRepo();
    await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));
    repo.writes = [];
    return repo;
  }

  test('no los reescribe aunque cambien los campos de la consulta, y actualiza cuándo se vieron sus cuentas', async () => {
    const repo = await captured();
    const again = structuredClone(fixture).map((m) => ({ ...m, timeAgo: { number: 9, unit: 'days' } })) as ClubMatch[];
    const r = await collect(later(deps(new FakeSource({ leagueMatch: again }), repo)));
    assert.equal(r.status, 'success');
    assert.equal(r.matchesSeen, 10);
    assert.equal(r.matchesNew, 0);
    assert.deepEqual(repo.writes, []);
    assert.ok(repo.accounts.size > 0);
    for (const a of repo.accounts.values()) assert.equal(a.last_seen_at, '2026-11-10T12:05:00.000Z');
  });

  test('guarda la corrección de EA y solo ese partido', async () => {
    const repo = await captured();
    const fixed = structuredClone(fixture) as unknown as { players: Record<string, Record<string, { goals: string }>> }[];
    const player = Object.values(fixed[0]!.players['1330384']!)[0]!;
    player.goals = String(Number(player.goals) + 1);
    await collect(later(deps(new FakeSource({ leagueMatch: fixed as unknown as ClubMatch[] }), repo)));
    assert.deepEqual(repo.writes, [id]);
    assert.equal(repo.matches.get(id)!.stats[0]!.goals, Number(player.goals));
  });

  test('repite un partido que quedó a medias o cuya fila falta', async () => {
    const repo = new FakeRepo();
    repo.failOnNormalized = true;
    await assert.rejects(collect(deps(new FakeSource({ leagueMatch: fixture }), repo)));
    assert.equal(repo.hashes.size, 0);
    repo.failOnNormalized = false;
    await collect(later(deps(new FakeSource({ leagueMatch: fixture }), repo)));
    assert.equal(repo.matches.size, 10);
    repo.matches.delete(id);
    repo.writes = [];
    await collect(later(deps(new FakeSource({ leagueMatch: fixture }), repo)));
    assert.deepEqual(repo.writes, [id]);
  });

  test('corregir un partido viejo no devuelve el nombre anterior de una cuenta', async () => {
    type Raw = { timestamp: number; players: Record<string, Record<string, { goals: string; playername: string }>> };
    const games = (structuredClone(fixture) as unknown as Raw[]).sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
    const player = Object.keys(games[0]!.players['1330384']!).find((p) => games.at(-1)!.players['1330384']![p])!;
    assert.ok(player, 'hace falta alguien que esté en el primer partido y en el último');
    const old = games.at(-1)!.players['1330384']![player]!;
    old.playername = 'Nombre_viejo';
    const repo = new FakeRepo();
    const run = () => collect(deps(new FakeSource({ leagueMatch: games as unknown as ClubMatch[] }), repo));
    await run();
    const current = games[0]!.players['1330384']![player]!.playername;
    assert.equal(repo.accounts.get(player)!.last_known_name, current);
    old.goals = String(Number(old.goals) + 1);
    repo.writes = [];
    await run();
    assert.equal(repo.writes.length, 1);
    assert.equal(repo.accounts.get(player)!.last_known_name, current);
  });

  test('sin la 048 los guarda siempre y no envía la columna', async () => {
    const repo = await captured();
    await collect({ ...later(deps(new FakeSource({ leagueMatch: fixture }), repo)), schemaFeatures: { seasonWatch: true, clubSkill: true, captureHash: false } });
    assert.equal(repo.writes.length, 10);
    assert.equal('capture_hash' in repo.raw.get(id)!, false);
  });
});

describe('collect: miembros y fuerza del rival', () => {
  test('guarda la foto de members/stats y el nivel de cada rival una sola vez', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    const r = await collect(deps(source, repo));
    assert.equal(r.status, 'success');

    const snap = repo.members.get('Jugador_01|2026-11-10');
    assert.equal(snap?.pro_overall, 78);
    assert.equal(snap?.games_played, 102);
    assert.equal(snap?.rating_avg, 6.9);

    assert.equal(repo.opponentSkill.size, 10, 'cada partido recibe el nivel de su rival');
    const callsFirstRun = source.skillCalls;
    assert.ok(callsFirstRun <= 10, 'un mismo rival se consulta una sola vez por ejecución');

    await collect(deps(source, repo));
    assert.equal(source.skillCalls, callsFirstRun, 'la segunda ejecución no vuelve a consultar rivales');

    // La foto completa de cada rival queda cruda en ea_snapshots.
    const rivals = [...repo.eaSnapshots.values()].filter((s) => s.is_opponent);
    assert.equal(rivals.length, callsFirstRun * 2, 'overallStats y fila del ranking de cada rival');
    // Partidos viejos (más de 6 h): la división actual del rival no se les asigna.
    assert.equal(repo.opponentDivision.size, 0);
  });

  test('la división del rival se guarda solo en partidos nuevos y recientes', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    const last = Math.max(...fixture.map((m) => Number(m.timestamp) * 1000));
    const d = deps(source, repo);
    d.now = () => new Date(last + 60 * 60 * 1000); // 1 h después del último partido
    await collect(d);
    assert.ok(repo.opponentDivision.size >= 1);
    assert.ok(repo.opponentDivision.size < 10, 'los partidos de más de 6 h quedan sin división');
    for (const v of repo.opponentDivision.values()) assert.equal(v, 5);
  });

  test('guarda crudos clubs/info, play-off y carrera; si EA falla en uno, no es error', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    source.extras['members/career/stats'] = new ProClubsError('HTTP 503', 'HTTP');
    const r = await collect(deps(source, repo));
    assert.equal(r.status, 'success');
    const own = [...repo.eaSnapshots.values()].filter((s) => !s.is_opponent).map((s) => s.endpoint).sort();
    assert.deepEqual(own, ['club/playoffAchievements', 'clubs/info']);
  });

  test('si EA falla con el nivel del rival, NO marca la ejecución como error', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    source.skillError = new ProClubsError('timeout', 'TIMEOUT');
    const r = await collect(deps(source, repo));
    assert.equal(r.status, 'success');
    assert.equal(repo.opponentSkill.size, 0);
  });

  test('si EA falla con members/stats, la ejecución queda en error pero los partidos se guardan', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    source.members = new ProClubsError('HTTP 503', 'HTTP');
    const r = await collect(deps(source, repo));
    assert.equal(r.status, 'error');
    assert.match(r.errorMessage ?? '', /members\/stats/);
    assert.equal(repo.matches.size, 10);
  });
});

describe('collect: media del Pro por partido (022)', () => {
  test('se anota solo en el partido nuevo y reciente más nuevo de cada jugador', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    // Un miembro por cada cuenta del fixture, con media 80.
    const names = new Set<string>();
    for (const m of fixture) for (const p of Object.values((m.players as Record<string, Record<string, { playername: string }>>)['1330384'] ?? {})) names.add(p.playername);
    source.members = { members: [...names].map((name) => ({ name, proOverall: '80', gamesPlayed: '10' })) };
    const last = Math.max(...fixture.map((m) => Number(m.timestamp) * 1000));
    const d = deps(source, repo);
    d.now = () => new Date(last + 30 * 60 * 1000);
    await collect(d);
    assert.ok(repo.overall.size >= 1, 'hay medias anotadas');
    // Cada jugador tiene a lo sumo una media anotada (la de su partido más nuevo).
    const players = [...repo.overall.keys()].map((k) => k.split('|')[1]);
    assert.equal(new Set(players).size, players.length);
    for (const v of repo.overall.values()) assert.equal(v, 80);
  });

  test('partidos viejos (más de 6 h): no se anota nada', async () => {
    const repo = new FakeRepo();
    await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));
    assert.equal(repo.overall.size, 0);
  });
});

function leagueMatchAt(iso: string): ClubMatch {
  return { ...fixture[0]!, matchId: '700000001', timestamp: Date.parse(iso) / 1000 };
}

describe('collect: temporadas', () => {
  test('un club nuevo entra en la temporada en curso del juego', async () => {
    const repo = new FakeRepo();
    repo.gameSeasonNo = 2; // otro club del mismo juego ya va en la 2
    await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));
    assert.equal(repo.seasons[0]?.season_no, 2);
  });

  test('abre la temporada 1 con el primer partido y la siguiente cuando EA reinicia', async (t) => {
    const repo = new FakeRepo();
    const advance = t.mock.method(repo, 'advanceSeason');
    const source = new FakeSource({ leagueMatch: fixture });
    const d = deps(source, repo);
    await collect(d);
    assert.equal(repo.seasons.length, 1);
    const first = repo.seasons[0]!;
    assert.equal(first.season_no, 1);
    assert.equal(first.detected_by, 'inicio del registro');
    const oldest = new Date(Math.min(...fixture.map((m) => Number(m.timestamp) * 1000))).toISOString();
    assert.equal(Date.parse(first.started_at), Date.parse(oldest), 'empieza con el partido más viejo visto');

    // Misma temporada: nada cambia.
    await collect(d);
    assert.equal(repo.seasons.length, 1);

    const ov = source.overview as { overall: unknown; season: Record<string, unknown> };
    source.overview = { ...ov, season: null };
    for (const time of ['12:15', '12:45']) {
      d.now = () => new Date(`2026-11-10T${time}:00Z`);
      await collect(d);
      assert.equal(repo.watch?.status, 'posible_transicion');
    }

    source.data.leagueMatch = [leagueMatchAt('2026-11-10T12:30:00Z')];
    source.overview = { ...ov, season: { ...ov.season, gamesPlayed: '1', points: '3' } };
    d.now = () => new Date('2026-11-10T13:15:00Z');
    await collect(d);
    assert.equal(repo.seasons.length, 2);
    const [s1, s2] = repo.seasons;
    assert.equal(s2!.season_no, 2);
    assert.equal(s2!.detected_by, 'reinicio de EA');
    assert.equal(s2!.started_at, '2026-11-10T12:15:00.000Z');
    assert.equal(s2!.prev_games, 63);
    assert.equal(s1!.ended_at, s2!.started_at);
    assert.equal(repo.watch?.status, 'reinicio_confirmado');
    assert.equal(advance.mock.callCount(), 1);
  });

  test('avisa y no hereda el número de otro club si solo hay temporadas cerradas', async () => {
    const repo = new FakeRepo();
    const d = deps(new FakeSource({}), repo);
    const messages: string[] = [];
    d.log = { ...silent, error: (msg) => messages.push(msg) };
    repo.seasons.push({ club_id: 1330384, season_no: 1, started_at: '2026-11-01T00:00:00Z', ended_at: '2026-11-09T00:00:00Z', detected_by: 'inicio del registro' });
    repo.gameSeasonNo = 2;
    assert.equal((await collect(d)).status, 'success');
    assert.equal(repo.seasons.length, 1);
    assert.match(messages.join('\n'), /ninguna abierta/);
  });

  for (const { status, body, warning } of [
    { status: 200, body: { season_watch: false }, warning: null },
    { status: 404, body: { code: 'PGRST202', message: 'función ausente' }, warning: /función no disponible.*PGRST202/ },
    { status: 403, body: { code: '42501', message: 'permiso denegado' }, warning: /permiso denegado.*42501/ },
  ]) {
    test('esquema apagado (HTTP ' + status + '): guarda el partido y no evalúa la temporada', async (t) => {
      const repo = new FakeRepo();
      const source = new FakeSource({});
      const d = deps(source, repo);
      const messages: string[] = [];
      d.schemaFeatures = { seasonWatch: false, clubSkill: false, captureHash: false };
      await collect(d);

      const db = createServiceClient('https://test.invalid', 'test', async (input) => {
        const url = new URL(input instanceof Request ? input.url : input);
        assert.equal(url.pathname, '/rest/v1/rpc/schema_features');
        return Response.json(body, { status });
      });
      const schemaRepo = new SupabaseStatsRepository(db, (msg) => messages.push(msg));
      t.mock.method(repo, 'getSchemaFeatures', () => schemaRepo.getSchemaFeatures());
      const readWatch = t.mock.method(repo, 'getSeasonWatch');
      const saveWatch = t.mock.method(repo, 'saveSeasonWatch');
      const advance = t.mock.method(repo, 'advanceSeason');
      const ov = source.overview as { overall: unknown; season: Record<string, unknown> };
      source.overview = { ...ov, season: { ...ov.season, gamesPlayed: '1', points: '3' } };
      source.data.leagueMatch = [leagueMatchAt('2026-11-10T12:30:00Z')];
      d.now = () => new Date('2026-11-10T13:00:00Z');
      assert.equal(await collectClubs({ ...d, config: { ...d.config, clubNames: [d.config.clubName] } }), true);
      assert.equal(repo.matches.size, 1);
      assert.equal(repo.raw.size, 1);
      assert.equal(repo.clubSnapshots.length, 2);
      assert.equal(readWatch.mock.callCount(), 0);
      assert.equal(saveWatch.mock.callCount(), 0);
      assert.equal(advance.mock.callCount(), 0);
      assert.equal(repo.seasons.length, 1);
      assert.equal(repo.seasons[0]?.ended_at, null);
      if (warning) assert.match(messages.join('\n'), warning);
      else assert.deepEqual(messages, []);
    });
  }

  test('esquema apagado en una ejecución: la siguiente conserva la referencia del seguimiento', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({});
    const d = deps(source, repo);
    await collect(d);
    const saved = repo.watch;
    const ov = source.overview as { overall: unknown; season: Record<string, unknown> };
    source.overview = { ...ov, season: { ...ov.season, gamesPlayed: '0', points: '0' } };
    d.now = () => new Date('2026-11-10T12:15:00Z');
    await collect({ ...d, schemaFeatures: { seasonWatch: false, clubSkill: false, captureHash: false } });
    assert.deepEqual(repo.watch, saved);
    source.overview = ov;
    d.now = () => new Date('2026-11-10T12:30:00Z');
    await collect(d);
    assert.equal(repo.watch?.status, 'activa');
    assert.equal(repo.watch?.last_valid_games, 63);
    assert.equal(repo.seasons.length, 1);
  });

  test('consulta las funciones del esquema una vez antes de capturar dos clubes', async (t) => {
    const repo = new FakeRepo();
    const source = new FakeSource({});
    const checkSchema = t.mock.method(repo, 'getSchemaFeatures', async () => {
      assert.equal(repo.runs.size, 0);
      return { seasonWatch: true, clubSkill: true, captureHash: true };
    });
    const saveWatch = t.mock.method(repo, 'saveSeasonWatch');
    const clubNames = ['Club uno', 'Club dos'];
    const clubIds = ['1330384', '700000002'];
    t.mock.method(source, 'findClubByName', async (name: string) => ({ name, clubId: clubIds[clubNames.indexOf(name)]! }));
    const d = deps(source, repo);
    assert.equal(await collectClubs({ ...d, config: { ...d.config, clubNames } }), true);
    assert.equal(checkSchema.mock.callCount(), 1);
    assert.deepEqual([...repo.clubs.keys()], clubIds.map(Number));
    assert.equal(saveWatch.mock.callCount(), 2);
  });

  test('la orden rechazada avisa y la ya avanzada acepta el seguimiento', async () => {
    for (const result of ['rechazada: temporada distinta', 'ya_avanzada']) {
      const repo = new FakeRepo();
      const source = new FakeSource({});
      const d = deps(source, repo);
      const messages: string[] = [];
      d.log = { ...silent, error: (msg) => messages.push(msg) };
      await collect(d);
      repo.advanceResult = result;
      const ov = source.overview as { overall: unknown; season: Record<string, unknown> };
      source.overview = { ...ov, season: { ...ov.season, gamesPlayed: '1' } };
      source.data.leagueMatch = [leagueMatchAt('2026-11-10T12:30:00Z')];
      for (const time of ['12:45', '13:15', '13:45']) {
        d.now = () => new Date(`2026-11-10T${time}:00Z`);
        assert.equal((await collect(d)).status, 'success');
      }
      assert.equal(repo.seasons.length, 1);
      assert.equal(repo.watch?.status, result === 'ya_avanzada' ? 'reinicio_confirmado' : 'posible_transicion');
      assert.equal(messages.some((msg) => msg.includes(result)), result !== 'ya_avanzada');
    }
  });

  test('limita las comprobaciones de testigos y tolera errores de EA', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({});
    const d = deps(source, repo);
    await collect(d);
    repo.seasonOpponents = Array.from({ length: 11 }, (_, n) => ({ opponent_club_id: n + 1, opponent_name: 'Rival' }));
    const ov = source.overview as { overall: unknown; season: unknown };
    source.overview = { ...ov, season: null };
    let calls = 0;
    source.getClubSeason = async (id) => {
      calls++;
      if (id === '1') throw new Error('EA no respondió');
      if (id === '2') return {};
      return { gamesPlayed: '1' };
    };
    source.data.leagueMatch = [leagueMatchAt('2026-11-10T12:30:00Z')];
    const list = source.listMatches.bind(source);
    source.listMatches = async (id, type) => {
      if (id === '1330384') return [];
      calls++;
      return list(id, type);
    };
    for (const time of ['12:15', '12:45', '13:15']) {
      d.now = () => new Date(`2026-11-10T${time}:00Z`);
      assert.equal((await collect(d)).status, 'success');
      if (time !== '13:15') assert.equal(calls, 0);
    }
    assert.equal(calls, 10);
    assert.equal(repo.watch?.status, 'reinicio_confirmado');
  });

  test('avisa después de seis horas sin respuesta y conserva el historial anterior', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({});
    const d = deps(source, repo);
    const messages: string[] = [];
    d.log = { ...silent, error: (msg) => messages.push(msg) };
    await collect(d);
    source.overview = { overall: null, season: null };
    d.now = () => new Date('2026-11-10T13:00:00Z');
    assert.equal((await collect(d)).status, 'success');
    assert.equal(repo.watch?.status, 'ea_no_disponible');
    assert.equal(repo.watch?.last_valid_games, 63);
    d.now = () => new Date('2026-11-10T19:01:00Z');
    await collect(d);
    assert.match(messages.join('\n'), /más de 6 h/);
  });
});

describe('collect: foto del club', () => {
  test('guarda nivel, división y puntos de la temporada', async () => {
    const repo = new FakeRepo();
    const r = await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));
    assert.equal(r.status, 'success');
    const s = repo.clubSnapshots[0]!;
    assert.equal(s.skill_rating, 1595);
    assert.equal(s.current_division, 3);
    // EA dice "mejor: 4" en overallStats estando en 3ª: la mejor nunca es peor que la actual.
    assert.equal(s.best_division, 3);
    assert.equal(s.season_points, 47);
    assert.equal(s.season_draws, 7);
    assert.equal(s.unbeaten_streak, 2);
    assert.equal(s.snapshot_date, '2026-11-10');
    assert.deepEqual(repo.crest, { teamId: 243, crestAssetId: 99020510 }, 'escudo del club');
  });

  test('escudo: con dCustomKit "0" no se usa el propio, sino el del equipo real (teamId)', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    const ov = source.overview as { overall: unknown; season: Record<string, unknown> };
    source.overview = { overall: ov.overall, season: { ...ov.season, clubInfo: { teamId: 101100, customKit: { crestAssetId: '99160313', dCustomKit: '0' } } } };
    await collect(deps(source, repo));
    assert.deepEqual(repo.crest, { teamId: 101100, crestAssetId: null });
  });

  test('si EA falla con el resumen del club, marca error pero conserva los partidos', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    source.overview = new ProClubsError('HTTP 500', 'HTTP');
    const r = await collect(deps(source, repo));
    assert.equal(r.status, 'error');
    assert.match(r.errorMessage ?? '', /club overview/);
    assert.equal(repo.matches.size, 10);
  });

  test('anota el nivel del club solo en partidos nuevos recientes, sin pisarlo, y si la base ya tiene la columna', async () => {
    const times = fixture.map((m) => Number(m.timestamp) * 1000).sort((a, b) => b - a);
    const now = times[0]! + 60 * 60 * 1000;
    const expected = times.filter((t) => now - t <= 6 * 60 * 60 * 1000).length;
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    const d = { ...deps(source, repo), now: () => new Date(now) };
    await collect(d);
    assert.equal(repo.clubSkill.size, expected);
    assert.ok([...repo.clubSkill.values()].every((v) => v === 1595));
    (source.overview as { overall: { skillRating: string } }).overall.skillRating = '1700';
    await collect(d);
    assert.ok([...repo.clubSkill.values()].every((v) => v === 1595));

    const old = new FakeRepo();
    await collect({ ...deps(new FakeSource({ leagueMatch: fixture }), old), now: () => new Date(now), schemaFeatures: { seasonWatch: true, clubSkill: false, captureHash: false } });
    assert.equal(old.clubSkill.size, 0, 'sin la 040 no intenta escribir la columna');
    assert.equal(old.division.size, expected, 'lo demás sigue igual');
  });

  test('anota la división solo en partidos nuevos de las últimas 6 h', async () => {
    const times = fixture.map((m) => Number(m.timestamp) * 1000).sort((a, b) => b - a);
    const now = times[0]! + 60 * 60 * 1000; // 1 h después del más reciente
    const expected = times.filter((t) => now - t <= 6 * 60 * 60 * 1000).length;
    assert.ok(expected > 0 && expected < 10, 'el fixture tiene partidos dentro y fuera de la ventana');

    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    const d = { ...deps(source, repo), now: () => new Date(now) };
    await collect(d);
    assert.equal(repo.division.size, expected);
    assert.ok([...repo.division.values()].every((v) => v === 3));

    // Segunda ejecución con otra división: no pisa nada (los partidos ya no son nuevos).
    (source.overview as { season: { currentDivision: string } }).season.currentDivision = '2';
    await collect(d);
    assert.ok([...repo.division.values()].every((v) => v === 3));
  });

  test('sin la foto del club no anota división, y no es un error extra', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    source.overview = new ProClubsError('HTTP 500', 'HTTP');
    const latest = Math.max(...fixture.map((m) => Number(m.timestamp) * 1000));
    await collect({ ...deps(source, repo), now: () => new Date(latest + 1000) });
    assert.equal(repo.division.size, 0);
  });

  test('la plataforma de cada jugador llega a cuentas y stats', async () => {
    const repo = new FakeRepo();
    await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));
    const n = [...repo.matches.values()][0]!;
    assert.ok(n.accounts.every((a) => a.platform === 'ps5'));
    assert.ok(n.stats.every((s) => s.platform === 'ps5'));
  });
});

describe('collect', () => {
  test('primera ejecución guarda todo y registra éxito', async () => {
    const repo = new FakeRepo();
    const r = await collect(deps(new FakeSource({ leagueMatch: fixture }), repo));

    assert.equal(r.status, 'success');
    assert.equal(r.clubId, 1330384);
    assert.equal(r.matchesSeen, 10);
    assert.equal(r.matchesNew, 10);
    assert.equal(repo.raw.size, 10);
    assert.equal(repo.matches.size, 10);
    assert.deepEqual(repo.clubs.get(1330384), {
      club_id: 1330384, name: 'Aston Huila', platform: 'common-gen5', season: 'FC27',
    });
    assert.deepEqual(repo.runs.get(1), r);
  });

  test('es idempotente: la segunda ejecución no tiene partidos nuevos', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({ leagueMatch: fixture });
    await collect(deps(source, repo));
    const second = await collect(deps(source, repo));

    assert.equal(second.status, 'success');
    assert.equal(second.matchesSeen, 10);
    assert.equal(second.matchesNew, 0);
    assert.equal(repo.matches.size, 10);
  });

  test('un partido inválido no bloquea a los demás y su JSON crudo se guarda', async () => {
    const broken = structuredClone(fixture);
    const players = broken[0]!.players as Record<string, Record<string, Record<string, unknown>>>;
    Object.values(players['1330384']!)[0]!.goals = 'x';

    const repo = new FakeRepo();
    const r = await collect(deps(new FakeSource({ leagueMatch: broken }), repo));

    assert.equal(r.status, 'error');
    assert.equal(r.errorCode, 'TRANSFORM');
    assert.match(r.errorMessage ?? '', new RegExp(String(broken[0]!.matchId)));
    assert.equal(repo.raw.size, 10, 'el crudo de los 10 se guarda');
    assert.equal(repo.matches.size, 9, 'se normalizan los 9 válidos');
    assert.equal(r.matchesNew, 9);
  });

  test('si EA falla en un tipo, sigue con los otros y marca error', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({
      leagueMatch: fixture,
      friendlyMatch: new ProClubsError('socket hang up', 'NETWORK'),
    });
    const r = await collect(deps(source, repo));

    assert.equal(r.status, 'error');
    assert.equal(r.errorCode, 'EA_NETWORK');
    assert.match(r.errorMessage ?? '', /friendlyMatch/);
    assert.equal(repo.matches.size, 10);
  });

  test('club no encontrado: lanza y deja registrada la ejecución fallida', async () => {
    const repo = new FakeRepo();
    const source = new FakeSource({});
    source.club = new ClubNotFoundError('no hay club');

    await assert.rejects(collect(deps(source, repo)), ClubNotFoundError);
    const run = repo.runs.get(1) as RunResult;
    assert.equal(run.status, 'error');
    assert.equal(run.errorCode, 'ClubNotFoundError');
  });

  test('falla de la base de datos: aborta y registra la falla', async () => {
    const repo = new FakeRepo();
    repo.failOnNormalized = true;

    await assert.rejects(collect(deps(new FakeSource({ leagueMatch: fixture }), repo)), RepositoryError);
    const run = repo.runs.get(1) as RunResult;
    assert.equal(run.status, 'error');
    assert.equal(run.errorCode, 'RepositoryError');
    assert.equal(repo.raw.size, 1, 'el crudo del primer partido alcanzó a guardarse');
  });
});

describe('ventana de partidos de EA', () => {
  const base = Number(fixture[0]!.timestamp);
  /** `count` partidos seguidos, uno cada 20 minutos, desde el número `from`. */
  const windowOf = (from: number, count: number) => Array.from({ length: count }, (_, i) => ({
    ...structuredClone(fixture[0]!), matchId: String(900000000000000 + from + i), timestamp: base + (from + i) * 1200,
  })) as ClubMatch[];
  const run = async (repo: FakeRepo, data: Partial<Record<MatchType, ClubMatch[]>>) => collect(deps(new FakeSource(data), repo));

  test('avisa una sola vez si la ventana llena no enlaza con lo guardado, y guarda todo', async () => {
    const repo = new FakeRepo();
    assert.equal((await run(repo, { leagueMatch: windowOf(0, 10) })).status, 'success', 'la primera captura no tiene con qué enlazar');
    const gap = await run(repo, { leagueMatch: windowOf(12, 10) });
    assert.equal(gap.status, 'error');
    assert.equal(gap.errorCode, 'WINDOW_GAP');
    assert.match(gap.errorMessage!, /leagueMatch.*Pudo perderse/);
    assert.equal(gap.matchesNew, 10);
    assert.equal(repo.matches.size, 20);
    assert.equal((await run(repo, { leagueMatch: windowOf(12, 10) })).status, 'success');
  });

  test('no avisa si enlaza, si la ventana no está llena, si es más vieja o si es de otro tipo', async () => {
    for (const data of [
      { leagueMatch: windowOf(9, 10) },
      { leagueMatch: windowOf(12, 9) },
      { leagueMatch: windowOf(-20, 10) },
      { friendlyMatch: windowOf(12, 10) },
    ]) {
      const repo = new FakeRepo();
      await run(repo, { leagueMatch: windowOf(0, 10) });
      assert.equal((await run(repo, data)).status, 'success');
    }
  });

  test('guarda el tipo antes de consultar la ventana y sigue si falla la consulta', async (t) => {
    const repo = new FakeRepo();
    await run(repo, { leagueMatch: windowOf(0, 10) });
    const check = t.mock.method(repo, 'hasMatchesBefore', async () => {
      assert.equal(repo.matches.size, 20);
      throw new RepositoryError('consulta fallida');
    });
    const result = await run(repo, { leagueMatch: windowOf(12, 10), friendlyMatch: windowOf(32, 1) });
    assert.equal(check.mock.callCount(), 1);
    assert.equal(result.errorCode, 'RepositoryError');
    assert.match(result.errorMessage!, /consulta fallida/);
    assert.equal(result.matchesNew, 11);
    assert.equal(repo.matches.size, 21);
  });

  test('una fecha inválida conserva su crudo y no bloquea la ventana ni los otros tipos', async () => {
    for (const timestamp of [Number.NaN, Number.MAX_SAFE_INTEGER]) {
      const repo = new FakeRepo();
      await run(repo, { leagueMatch: windowOf(0, 10) });
      const league = windowOf(12, 10);
      league[0]!.timestamp = timestamp;
      const result = await run(repo, { leagueMatch: league, friendlyMatch: windowOf(32, 1) });
      assert.equal(result.errorCode, 'TRANSFORM');
      assert.match(result.errorMessage!, new RegExp(String(league[0]!.matchId)));
      assert.match(result.errorMessage!, /\[WINDOW_GAP\]/);
      assert.equal(repo.raw.size, 21);
      assert.equal(result.matchesNew, 10);
    }
  });

  test('si no se puede comprobar la ventana, también avisa de un posible hueco', async (t) => {
    const repo = new FakeRepo();
    await run(repo, { leagueMatch: windowOf(0, 10) });
    t.mock.method(repo, 'hasMatchesBefore', async () => { throw new RepositoryError('consulta fallida'); });
    const d = deps(new FakeSource({ leagueMatch: windowOf(12, 10) }), repo);
    const onWindowGap = t.mock.fn();
    assert.equal(await collectClubs({ ...d, config: { ...d.config, clubNames: [d.config.clubName] }, onWindowGap }), false);
    assert.equal(onWindowGap.mock.callCount(), 1);
  });

  test('varios huecos disparan un solo aviso inmediato y el siguiente recorrido no lo repite', async (t) => {
    const repo = new FakeRepo();
    await run(repo, { leagueMatch: windowOf(0, 10), friendlyMatch: windowOf(40, 10) });
    const d = deps(new FakeSource({ leagueMatch: windowOf(12, 10), friendlyMatch: windowOf(52, 10) }), repo);
    const onWindowGap = t.mock.fn();
    const all = { ...d, config: { ...d.config, clubNames: [d.config.clubName] }, onWindowGap };
    assert.equal(await collectClubs(all), false);
    assert.equal(onWindowGap.mock.callCount(), 1);
    const result = repo.runs.get(2) as RunResult;
    assert.equal(result.errorMessage?.match(/\[WINDOW_GAP\]/g)?.length, 2);
    assert.equal(await collectClubs(all), true);
    assert.equal(onWindowGap.mock.callCount(), 1);
  });
});
