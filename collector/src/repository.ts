// Patrón Repository: el colector solo conoce esta interfaz. Cambiar de
// proveedor (o usar un doble en los tests) no toca la lógica.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AccountRow, ClubRow, ClubSeasonRow, ClubSnapshotRow, EaSnapshotRow, MatchType, MemberSnapshotRow, NormalizedMatch, RawMatchRow, RunResult } from './domain.ts';
import { SEASON_MAX_WITNESS_QUERIES, type SeasonAdvance, type SeasonCounters, type SeasonWatch } from './seasons.ts';

type ValidSeasonSnapshot = SeasonCounters & { games_played: number | null };
type SeasonOpponent = { opponent_club_id: number; opponent_name: string };

export interface SchemaFeatures {
  seasonWatch: boolean;
  /** Nivel del club en cada partido (migración 040). */
  clubSkill: boolean;
  /** Huella de cada captura (migración 048). */
  captureHash: boolean;
}

export interface StatsRepository {
  getSchemaFeatures(): Promise<SchemaFeatures>;
  /** Foto diaria del club (upsert por club y día). */
  saveClubSnapshot(row: ClubSnapshotRow): Promise<void>;
  /** Foto diaria de members/stats (upsert por club, miembro y día). */
  saveMemberSnapshots(rows: MemberSnapshotRow[]): Promise<void>;
  /** De estos partidos, cuáles aún no tienen la fuerza del rival. */
  findMatchesMissingOpponentSkill(matchIds: string[]): Promise<Set<string>>;
  setOpponentSkill(matchId: string, skillRating: number): Promise<void>;
  /** División del rival al capturar. Solo llena si aún no la tiene (nunca la pisa). */
  setOpponentDivision(matchId: string, division: number): Promise<void>;
  /** JSON completo de endpoints de EA (upsert por club de captura, club consultado, endpoint y día). */
  saveEaSnapshots(rows: EaSnapshotRow[]): Promise<void>;
  getLatestValidSeasonSnapshot(clubId: number, since: string): Promise<ValidSeasonSnapshot | null>;
  getSeasonWatch(clubId: number): Promise<SeasonWatch | null>;
  saveSeasonWatch(clubId: number, watch: SeasonWatch, previous: SeasonWatch | null): Promise<void>;
  advanceSeason(clubId: number, fromSeason: number, advance: SeasonAdvance): Promise<string>;
  listRecentSeasonOpponents(clubId: number, since: string, at: string): Promise<SeasonOpponent[]>;
  listLeagueMatchTimes(clubId: number, since: string, at: string): Promise<string[]>;
  hasSeasons(clubId: number): Promise<boolean>;
  initializeSeason(row: ClubSeasonRow): Promise<void>;
  /** Temporada en curso del club, o null si todavía no tiene ninguna. */
  getOpenSeason(clubId: number): Promise<{ season_no: number; started_at: string; expected_end_at: string | null } | null>;
  /** Temporada en curso del juego según los otros clubes del mismo juego (las temporadas son globales), o null. */
  getGameSeasonNo(game: string): Promise<number | null>;
  /** Media del Pro observada después de cada partido (022). Solo llena donde está vacía. */
  setPlayerOverall(rows: { match_id: string; player_id: string; pro_overall: number }[]): Promise<void>;
  /** Escudo del club según EA (teamId y crestAssetId). */
  setClubCrest(clubId: number, teamId: number | null, crestAssetId: number | null): Promise<void>;
  /** División del club al capturar. Solo llena partidos que aún no la tienen (nunca la pisa). */
  setClubDivision(matchIds: string[], division: number): Promise<void>;
  /** Nivel del club al capturar (040). Solo llena partidos que aún no lo tienen (nunca lo pisa). */
  setClubSkill(matchIds: string[], skillRating: number): Promise<void>;
  startRun(runner: string): Promise<number>;
  finishRun(runId: number, result: RunResult): Promise<void>;
  upsertClub(club: ClubRow): Promise<void>;
  findExistingMatchIds(matchIds: string[]): Promise<Set<string>>;
  /** Huella de la última captura completa de cada partido (048). Sin entrada si no la tiene. */
  findCaptureHashes(matchIds: string[]): Promise<Map<string, string>>;
  /** Se llama DESPUÉS de guardar todo el partido: marca la captura como completa. */
  setCaptureHash(matchId: string, hash: string): Promise<void>;
  /** Nombre, plataforma y última vez que se vio cada cuenta. */
  saveAccounts(rows: AccountRow[]): Promise<void>;
  /** Si el club ya tiene guardado algún partido de ese tipo anterior a la fecha. */
  hasMatchesBefore(clubId: number, matchType: MatchType, before: string): Promise<boolean>;
  /** Se llama ANTES de normalizar: el partido queda a salvo aunque falle lo demás. */
  saveRawMatch(row: RawMatchRow): Promise<void>;
  /** Orden obligatorio por las FK: matches -> accounts -> player_match_stats. */
  saveNormalizedMatch(match: NormalizedMatch): Promise<void>;
}

export class RepositoryError extends Error {
  override name = 'RepositoryError';
}

interface PgError {
  message: string;
  code?: string;
}

function check(op: string, error: PgError | null): void {
  if (error) throw new RepositoryError(`${op}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
}

export async function readSchemaFeatures(db: SupabaseClient): Promise<Record<string, boolean> & { season_watch: boolean }> {
  const signal = AbortSignal.timeout(5_000);
  let response;
  try {
    response = await db.rpc('schema_features').abortSignal(signal);
  } finally {
    if (signal.aborted) throw new RepositoryError('schema_features: tiempo de espera agotado (5 s)');
  }
  const { data, error, status } = response;
  if (status === 404 || error?.code === 'PGRST202' || error?.code === '42883') {
    throw new RepositoryError(`schema_features: función no disponible (${error?.code || status})`);
  }
  check('schema_features', error);
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.season_watch !== 'boolean'
      || Object.values(data).some((value) => typeof value !== 'boolean')) {
    throw new RepositoryError('schema_features: respuesta inválida (se esperaba un objeto con indicadores booleanos)');
  }
  return data;
}

export function createServiceClient(url: string, serviceRoleKey: string, fetchImpl?: typeof fetch): SupabaseClient {
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(fetchImpl ? { global: { fetch: fetchImpl } } : {}),
  });
}

export class SupabaseStatsRepository implements StatsRepository {
  readonly #db: SupabaseClient;
  readonly #warn: (message: string) => void;

  constructor(db: SupabaseClient, warn: (message: string) => void = console.warn) {
    this.#db = db;
    this.#warn = warn;
  }

  async getSchemaFeatures(): Promise<SchemaFeatures> {
    try {
      const features = await readSchemaFeatures(this.#db);
      return { seasonWatch: features.season_watch, clubSkill: features.club_skill === true, captureHash: features.capture_hash === true };
    } catch (error) {
      this.#warn(`Funciones opcionales del colector desactivadas: ${error instanceof Error ? error.message : String(error)}`);
      return { seasonWatch: false, clubSkill: false, captureHash: false };
    }
  }

  async startRun(runner: string): Promise<number> {
    const { data, error } = await this.#db
      .from('collector_runs')
      .insert({ runner, status: 'running' })
      .select('run_id')
      .single();
    check('startRun', error);
    return (data as { run_id: number }).run_id;
  }

  async finishRun(runId: number, r: RunResult): Promise<void> {
    const { error } = await this.#db
      .from('collector_runs')
      .update({
        status: r.status,
        finished_at: new Date().toISOString(),
        club_id: r.clubId,
        matches_seen: r.matchesSeen,
        matches_new: r.matchesNew,
        error_code: r.errorCode,
        error_message: r.errorMessage,
      })
      .eq('run_id', runId);
    check('finishRun', error);
  }

  async upsertClub(club: ClubRow): Promise<void> {
    // first_seen_at no se envía: el upsert solo pisa las columnas enviadas.
    const { error } = await this.#db.from('clubs').upsert(club, { onConflict: 'club_id' });
    check('upsertClub', error);
  }

  async findExistingMatchIds(matchIds: string[]): Promise<Set<string>> {
    if (matchIds.length === 0) return new Set();
    const { data, error } = await this.#db.from('matches').select('match_id').in('match_id', matchIds);
    check('findExistingMatchIds', error);
    return new Set((data as { match_id: string }[]).map((r) => r.match_id));
  }

  async findCaptureHashes(matchIds: string[]): Promise<Map<string, string>> {
    if (matchIds.length === 0) return new Map();
    const { data, error } = await this.#db.from('match_raw').select('match_id, capture_hash').in('match_id', matchIds).not('capture_hash', 'is', null);
    check('findCaptureHashes', error);
    return new Map((data as { match_id: string; capture_hash: string }[]).map((r) => [r.match_id, r.capture_hash]));
  }

  async setCaptureHash(matchId: string, hash: string): Promise<void> {
    const { error } = await this.#db.from('match_raw').update({ capture_hash: hash }).eq('match_id', matchId);
    check('setCaptureHash', error);
  }

  async saveAccounts(rows: AccountRow[]): Promise<void> {
    if (rows.length === 0) return;
    const { error } = await this.#db.from('accounts').upsert(rows, { onConflict: 'player_id' });
    check('upsert accounts', error);
  }

  async hasMatchesBefore(clubId: number, matchType: MatchType, before: string): Promise<boolean> {
    const { data, error } = await this.#db.from('matches').select('match_id')
      .eq('club_id', clubId).eq('match_type', matchType).lt('played_at', before).limit(1);
    check('hasMatchesBefore', error);
    return Boolean(data?.length);
  }

  async saveRawMatch(row: RawMatchRow): Promise<void> {
    const { error } = await this.#db.from('match_raw').upsert(row, { onConflict: 'match_id' });
    check('saveRawMatch', error);
  }

  async saveClubSnapshot(row: ClubSnapshotRow): Promise<void> {
    const options = { onConflict: 'club_id,snapshot_date' };
    const { error } = await this.#db.from('club_snapshots').upsert(row, options);
    if (error && ['PGRST204', '42703'].includes(error.code) && /\bseason_(promotions|relegations)\b/.test(error.message)) {
      console.warn('Fotos del club: faltan las columnas de ascensos y descensos de temporada (migración 038). Se guarda la foto sin ellas.');
      const { season_promotions, season_relegations, ...legacyRow } = row;
      const retry = await this.#db.from('club_snapshots').upsert(legacyRow, options);
      check('saveClubSnapshot', retry.error);
      return;
    }
    check('saveClubSnapshot', error);
  }

  async saveMemberSnapshots(rows: MemberSnapshotRow[]): Promise<void> {
    if (rows.length === 0) return;
    const { error } = await this.#db
      .from('member_snapshots')
      .upsert(rows, { onConflict: 'club_id,member_name,snapshot_date' });
    check('saveMemberSnapshots', error);
  }

  async findMatchesMissingOpponentSkill(matchIds: string[]): Promise<Set<string>> {
    if (matchIds.length === 0) return new Set();
    const { data, error } = await this.#db
      .from('matches')
      .select('match_id')
      .in('match_id', matchIds)
      .is('opponent_skill_rating', null);
    check('findMatchesMissingOpponentSkill', error);
    return new Set((data as { match_id: string }[]).map((r) => r.match_id));
  }

  async setOpponentSkill(matchId: string, skillRating: number): Promise<void> {
    // Update aparte: el upsert de matches nunca envía esta columna, así no la pisa con null.
    const { error } = await this.#db
      .from('matches')
      .update({ opponent_skill_rating: skillRating })
      .eq('match_id', matchId);
    check('setOpponentSkill', error);
  }

  async setOpponentDivision(matchId: string, division: number): Promise<void> {
    const { error } = await this.#db
      .from('matches')
      .update({ opponent_division: division })
      .eq('match_id', matchId)
      .is('opponent_division', null);
    check('setOpponentDivision', error);
  }

  async saveEaSnapshots(rows: EaSnapshotRow[]): Promise<void> {
    if (rows.length === 0) return;
    const { error } = await this.#db
      .from('ea_snapshots')
      .upsert(rows, { onConflict: 'for_club_id,club_id,endpoint,snapshot_date' });
    check('saveEaSnapshots', error);
  }

  async setPlayerOverall(rows: { match_id: string; player_id: string; pro_overall: number }[]): Promise<void> {
    for (const r of rows) {
      const { error } = await this.#db
        .from('player_match_stats')
        .update({ pro_overall: r.pro_overall })
        .eq('match_id', r.match_id)
        .eq('player_id', r.player_id)
        .is('pro_overall', null);
      check('setPlayerOverall', error);
    }
  }

  async setClubCrest(clubId: number, teamId: number | null, crestAssetId: number | null): Promise<void> {
    const { error } = await this.#db.from('clubs').update({ team_id: teamId, crest_asset_id: crestAssetId }).eq('club_id', clubId);
    check('setClubCrest', error);
  }

  async getLatestValidSeasonSnapshot(clubId: number, since: string): Promise<ValidSeasonSnapshot | null> {
    const { data, error } = await this.#db.from('club_snapshots')
      .select('captured_at, season_games, season_points, games_played')
      .eq('club_id', clubId)
      .gte('captured_at', since)
      .not('season_games', 'is', null)
      .not('games_played', 'is', null)
      .order('captured_at', { ascending: false })
      .limit(1);
    check('getLatestValidSeasonSnapshot', error);
    return data?.[0] ?? null;
  }

  async getSeasonWatch(clubId: number): Promise<SeasonWatch | null> {
    const { data, error } = await this.#db.from('club_season_watch')
      .select('status,last_valid_at,last_valid_games,last_valid_points,last_valid_total_games,missing_since,missing_count,unavailable_since,updated_at')
      .eq('club_id', clubId)
      .maybeSingle();
    check('getSeasonWatch', error);
    return data as SeasonWatch | null;
  }

  async saveSeasonWatch(clubId: number, watch: SeasonWatch, previous: SeasonWatch | null): Promise<void> {
    // Una ejecución solapada no debe sobrescribir la captura que ya guardó otra.
    const { error } = await (previous
      ? this.#db.from('club_season_watch').update(watch).eq('club_id', clubId).eq('updated_at', previous.updated_at)
      : this.#db.from('club_season_watch').upsert({ club_id: clubId, ...watch }, { onConflict: 'club_id', ignoreDuplicates: true }));
    check('saveSeasonWatch', error);
  }

  async advanceSeason(clubId: number, fromSeason: number, advance: SeasonAdvance): Promise<string> {
    const { data, error } = await this.#db.rpc('advance_club_season', {
      p_club_id: clubId,
      p_from_season: fromSeason,
      p_started_at: advance.startedAt,
      p_estimated: advance.estimated,
      p_prev_games: advance.prevGames,
      p_prev_points: advance.prevPoints,
      p_evidence: advance.evidence,
    });
    check('advanceSeason', error);
    return data as string;
  }

  async listRecentSeasonOpponents(clubId: number, since: string, at: string): Promise<SeasonOpponent[]> {
    const opponents = new Map<number, SeasonOpponent>();
    const pageSize = 100;
    for (let offset = 0; opponents.size < SEASON_MAX_WITNESS_QUERIES; offset += pageSize) {
      const { data, error } = await this.#db.from('matches')
        .select('opponent_club_id, opponent_name')
        .eq('club_id', clubId).eq('match_type', 'leagueMatch').gt('played_at', since).lte('played_at', at)
        .not('opponent_club_id', 'is', null).not('opponent_name', 'is', null).neq('opponent_name', '')
        .order('played_at', { ascending: false }).order('match_id').range(offset, offset + pageSize - 1);
      check('listRecentSeasonOpponents', error);
      const rows = (data ?? []) as SeasonOpponent[];
      for (const row of rows) {
        if (!opponents.has(row.opponent_club_id)) opponents.set(row.opponent_club_id, row);
        if (opponents.size === SEASON_MAX_WITNESS_QUERIES) break;
      }
      if (rows.length < pageSize) break;
    }
    return [...opponents.values()];
  }

  async listLeagueMatchTimes(clubId: number, since: string, at: string): Promise<string[]> {
    const times: string[] = [];
    const pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await this.#db.from('matches').select('played_at')
        .eq('club_id', clubId).eq('match_type', 'leagueMatch').gt('played_at', since).lte('played_at', at)
        .order('played_at').order('match_id').range(offset, offset + pageSize - 1);
      check('listLeagueMatchTimes', error);
      const rows = (data ?? []) as { played_at: string }[];
      times.push(...rows.map((row) => row.played_at));
      if (rows.length < pageSize) return times;
    }
  }

  async hasSeasons(clubId: number): Promise<boolean> {
    const { data, error } = await this.#db.from('club_seasons').select('season_no').eq('club_id', clubId).limit(1);
    check('hasSeasons', error);
    return Boolean(data?.length);
  }

  async initializeSeason(row: ClubSeasonRow): Promise<void> {
    const { error } = await this.#db.from('club_seasons').upsert(row, { onConflict: 'club_id,season_no', ignoreDuplicates: true });
    check('initializeSeason', error);
  }

  async getOpenSeason(clubId: number): Promise<{ season_no: number; started_at: string; expected_end_at: string | null } | null> {
    const { data, error } = await this.#db
      .from('club_seasons')
      .select('season_no, started_at, expected_end_at')
      .eq('club_id', clubId)
      .is('ended_at', null)
      .limit(1);
    check('getOpenSeason', error);
    return ((data ?? []) as { season_no: number; started_at: string; expected_end_at: string | null }[])[0] ?? null;
  }

  async getGameSeasonNo(game: string): Promise<number | null> {
    const { data, error } = await this.#db
      .from('club_seasons')
      .select('season_no, clubs!inner(season)')
      .eq('clubs.season', game)
      .is('ended_at', null)
      .order('season_no', { ascending: false })
      .limit(1);
    check('getGameSeasonNo', error);
    return ((data ?? []) as { season_no: number }[])[0]?.season_no ?? null;
  }

  async setClubDivision(matchIds: string[], division: number): Promise<void> {
    if (matchIds.length === 0) return;
    // Igual que el nivel del rival: update aparte, y solo donde sigue vacío.
    const { error } = await this.#db
      .from('matches')
      .update({ club_division: division })
      .in('match_id', matchIds)
      .is('club_division', null);
    check('setClubDivision', error);
  }

  async setClubSkill(matchIds: string[], skillRating: number): Promise<void> {
    if (matchIds.length === 0) return;
    const { error } = await this.#db
      .from('matches')
      .update({ club_skill_rating: skillRating })
      .in('match_id', matchIds)
      .is('club_skill_rating', null);
    check('setClubSkill', error);
  }

  async saveNormalizedMatch(n: NormalizedMatch): Promise<void> {
    // No es una transacción (PostgREST hace una por petición). Si falla a la
    // mitad, la próxima ejecución repite el upsert completo y lo corrige.
    let res = await this.#db.from('matches').upsert(n.match, { onConflict: 'match_id' });
    check('upsert matches', res.error);

    await this.saveAccounts(n.accounts);
    if (n.stats.length > 0) {
      res = await this.#db.from('player_match_stats').upsert(n.stats, { onConflict: 'match_id,player_id' });
      check('upsert player_match_stats', res.error);
    }
  }
}
