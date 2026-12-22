// Orquestación de una ejecución del colector. Recibe sus dependencias
// (inyección de dependencias), así que se prueba sin red ni base de datos.
import { ProClubsError } from 'proclubs-sdk';
import type { Config } from './config.ts';
import { EXTRA_ENDPOINTS, type AccountRow, type EaSnapshotRow, type MemberSnapshotRow, type NormalizedMatch, type RunResult } from './domain.ts';
import { divisionOf, skillRatingOf, type FoundClub, type MatchSource } from './ea-source.ts';
import {
  initialWatch, isSeasonOverdue, needsOwnMatches, nextWatch,
  SEASON_MAX_WITNESS_QUERIES, SEASON_UNAVAILABLE_WARNING_MS,
  type SeasonCapture, type SeasonContext,
} from './seasons.ts';
import type { SchemaFeatures, StatsRepository } from './repository.ts';
import { crestOf, toClubSnapshotRow } from './club.ts';
import { toMemberSnapshotRows } from './members.ts';
import { TransformError, captureHashOf, matchIdOf, matchPlayedAt, normalizeMatch, toRawRow } from './transform.ts';

export interface Logger {
  info(msg: string): void;
  error(msg: string): void;
}

export interface CollectDeps {
  /** Una captura por club. */
  config: Pick<Config, 'platform' | 'season' | 'runner' | 'matchTypes'> & { clubName: string };
  schemaFeatures: SchemaFeatures;
  source: MatchSource;
  repo: StatsRepository;
  log: Logger;
  now?: () => Date;
  onWindowGap?: () => void;
}

/** Fallas que no detienen la ejecución pero la marcan como 'error'. */
interface SoftFailure {
  code: string;
  message: string;
}

const MAX_ERROR_LENGTH = 2000;

/**
 * La división se guarda solo en partidos NUEVOS jugados hace menos de esto.
 * Uno más viejo (p. ej., los 10 que se capturan la primera vez) pudo jugarse
 * en otra división; para esos, la vista usa la foto diaria del club.
 */
export const DIVISION_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/** Partidos que EA entrega como máximo por tipo. Los más viejos dejan de estar disponibles. */
export const EA_MATCH_WINDOW = 10;

export function errorCodeOf(err: unknown): string {
  if (err instanceof ProClubsError) return `EA_${err.code}`;
  if (err instanceof TransformError) return 'TRANSFORM';
  if (err instanceof Error) return err.name;
  return 'UNKNOWN';
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export async function collectClubs(deps: Omit<CollectDeps, 'config' | 'schemaFeatures'> & {
  config: Omit<CollectDeps['config'], 'clubName'> & Pick<Config, 'clubNames'>;
}): Promise<boolean> {
  const { config, repo, log } = deps;
  const schemaFeatures = await repo.getSchemaFeatures();
  let success = true;
  let windowGap = false;
  for (const clubName of config.clubNames) {
    const prefix = `[${clubName}]`;
    const clubLog: Logger = { info: (m) => log.info(`${prefix} ${m}`), error: (m) => log.error(`${prefix} ${m}`) };
    try {
      const result = await collect({
        ...deps, config: { ...config, clubName }, log: clubLog, schemaFeatures,
        onWindowGap: () => { windowGap = true; },
      });
      clubLog.info(`Fin: ${result.status}, ${result.matchesSeen} vistos, ${result.matchesNew} nuevos`);
      if (result.status !== 'success') {
        clubLog.error(result.errorMessage ?? 'falla sin detalle');
        success = false;
      }
    } catch (err) {
      // collect() ya registró la falla en collector_runs.
      clubLog.error(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      success = false;
    }
  }
  if (windowGap) deps.onWindowGap?.();
  return success;
}

/**
 * Una ejecución completa. Reglas:
 *  - Falla de EA en un tipo de partido: se registra y se siguen los demás.
 *  - Partido igual al que ya se guardó completo: no se vuelve a escribir.
 *  - Partido que no se puede normalizar: su JSON crudo ya quedó guardado; se registra y se sigue.
 *  - Ventana llena que no enlaza con lo guardado: se guarda todo y se registra, porque pudo perderse algún partido.
 *  - Falla al comprobar la ventana: se registra y se siguen los demás tipos.
 *  - Falla al guardar en la base de datos: se aborta la ejecución.
 * Devuelve status 'error' si hubo cualquier falla, para que el proceso salga con código != 0.
 */
export async function collect(deps: CollectDeps): Promise<RunResult> {
  const { config, source, repo, log } = deps;
  const now = deps.now ?? (() => new Date());

  const runId = await repo.startRun(config.runner);
  const failures: SoftFailure[] = [];
  let clubId: number | null = null;
  let matchesSeen = 0;
  let matchesNew = 0;
  const opponents: Opponent[] = [];
  let firstPlayedAt: string | null = null;
  const latestByPlayer = new Map<string, { matchId: string; playedAt: string; playername: string }>(); // partido más viejo visto (inicio de la 1.ª temporada de un club nuevo)
  const recentNew: string[] = [];
  // Cada cuenta según su partido más reciente: uno viejo que se vuelva a guardar no le devuelve un nombre anterior.
  const latestAccounts = new Map<string, { playedAt: string; account: AccountRow }>();

  const finish = async (fatal?: unknown): Promise<RunResult> => {
    const all = fatal === undefined ? failures : [...failures, { code: errorCodeOf(fatal), message: messageOf(fatal) }];
    const result: RunResult = {
      status: all.length === 0 ? 'success' : 'error',
      clubId,
      matchesSeen,
      matchesNew,
      errorCode: all[0]?.code ?? null,
      errorMessage: all.length ? all.map((f) => `[${f.code}] ${f.message}`).join('\n').slice(0, MAX_ERROR_LENGTH) : null,
    };
    await repo.finishRun(runId, result);
    return result;
  };

  try {
    const club = await source.findClubByName(config.clubName);
    clubId = Number(club.clubId);
    log.info(`Club "${club.name}" -> clubId ${club.clubId}`);
    await repo.upsertClub({ club_id: clubId, name: club.name, platform: config.platform, season: config.season });

    for (const matchType of config.matchTypes) {
      let matches;
      try {
        matches = await source.listMatches(club.clubId, matchType);
      } catch (err) {
        if (!(err instanceof ProClubsError)) throw err;
        failures.push({ code: errorCodeOf(err), message: `${matchType}: ${messageOf(err)}` });
        log.error(`EA falló en ${matchType}: ${messageOf(err)}`);
        continue;
      }

      const ctx = { clubId: club.clubId, matchType, collectedAt: now() };
      const raws = [];
      for (const m of matches) {
        try {
          raws.push({ source: m, row: toRawRow(m, ctx) });
        } catch (err) {
          if (!(err instanceof TransformError)) throw err;
          failures.push({ code: 'TRANSFORM', message: err.message });
        }
      }

      const ids = raws.map((r) => r.row.match_id);
      const existing = await repo.findExistingMatchIds(ids);
      const { captureHash } = deps.schemaFeatures;
      const savedHashes = captureHash ? await repo.findCaptureHashes(ids) : new Map<string, string>();
      let unchanged = 0;
      let newHere = 0;
      let oldest = Infinity;

      for (const { source: m, row } of raws) {
        matchesSeen++;
        let normalized: NormalizedMatch | null = null;
        let problem: unknown;
        try {
          oldest = Math.min(oldest, matchPlayedAt(m).getTime());
          normalized = normalizeMatch(m, ctx);
        } catch (err) {
          problem = err;
        }
        const hash = normalized && captureHashOf(row, normalized);
        if (normalized && existing.has(row.match_id) && savedHashes.get(row.match_id) === hash) {
          unchanged++;
        } else {
          // El crudo va primero y al escribirlo la base borra su huella: si algo falla después, la próxima captura repite el partido.
          await repo.saveRawMatch(row);
          if (!normalized || !hash) {
            if (!(problem instanceof TransformError)) throw problem;
            const message = problem.matchId == null ? new TransformError(problem.message, row.match_id).message : problem.message;
            failures.push({ code: 'TRANSFORM', message });
            log.error(message);
            continue;
          }
          await repo.saveNormalizedMatch(normalized);
          if (captureHash) await repo.setCaptureHash(row.match_id, hash);
        }
        for (const account of normalized.accounts) {
          const prev = latestAccounts.get(account.player_id);
          if (!prev || normalized.match.played_at > prev.playedAt) latestAccounts.set(account.player_id, { playedAt: normalized.match.played_at, account });
        }
        if (firstPlayedAt == null || normalized.match.played_at < firstPlayedAt) firstPlayedAt = normalized.match.played_at;
        const recent = !existing.has(row.match_id) && now().getTime() - Date.parse(normalized.match.played_at) <= DIVISION_MAX_AGE_MS;
        if (!existing.has(row.match_id)) {
          newHere++;
          if (recent) {
            recentNew.push(row.match_id);
            // Media del Pro (022): se anota solo en el partido nuevo más reciente de cada jugador.
            for (const s of normalized.stats) {
              const prev = latestByPlayer.get(s.player_id);
              if (!prev || normalized.match.played_at > prev.playedAt) {
                latestByPlayer.set(s.player_id, { matchId: row.match_id, playedAt: normalized.match.played_at, playername: s.playername });
              }
            }
          }
        }
        if (normalized.match.opponent_club_id !== null) {
          opponents.push({ matchId: row.match_id, opponentId: String(normalized.match.opponent_club_id), opponentName: normalized.match.opponent_name ?? '', recent });
        }
      }

      matchesNew += newHere;
      log.info(`${matchType}: ${matches.length} recibidos, ${newHere} nuevos, ${unchanged} sin cambios`);

      // El solapamiento se lee antes de escribir y la búsqueda excluye el empate en fecha.
      if (raws.length >= EA_MATCH_WINDOW && existing.size === 0 && Number.isFinite(oldest)) {
        let hasEarlier = false;
        try {
          hasEarlier = await repo.hasMatchesBefore(clubId, matchType, new Date(oldest).toISOString());
        } catch (err) {
          const message = `${matchType}: no se pudo comprobar la ventana de EA: ${messageOf(err)}`;
          failures.push({ code: errorCodeOf(err), message });
          log.error(message);
          // Los partidos ya están guardados: la próxima ejecución no podría detectar el hueco.
          deps.onWindowGap?.();
        }
        if (hasEarlier) {
          const message = `${matchType}: los ${raws.length} partidos que dio EA son nuevos y ninguno enlaza con los guardados. Pudo perderse alguno anterior.`;
          failures.push({ code: 'WINDOW_GAP', message });
          log.error(message);
          deps.onWindowGap?.();
        }
      }
    }

    await repo.saveAccounts([...latestAccounts.values()].map(({ account }) => account));
    await fillOpponentInfo(deps, clubId, opponents, now());
    const members = await captureMembers(deps, club.clubId, now(), failures);
    await notePlayerOverall(deps, members, latestByPlayer);
    const { division, skillRating } = await captureClub(deps, club, now(), failures, firstPlayedAt);
    await captureExtras(deps, clubId, now());
    if (division != null && recentNew.length) {
      await deps.repo.setClubDivision(recentNew, division);
      log.info(`División ${division} guardada en ${recentNew.length} partidos nuevos`);
    }
    if (deps.schemaFeatures.clubSkill && skillRating != null && recentNew.length) {
      await deps.repo.setClubSkill(recentNew, skillRating);
      log.info(`Nivel del club ${skillRating} guardado en ${recentNew.length} partidos nuevos`);
    }
  } catch (err) {
    log.error(`Ejecución abortada: ${messageOf(err)}`);
    try {
      await finish(err);
    } catch (finishErr) {
      log.error(`Además no se pudo registrar la falla: ${messageOf(finishErr)}`);
    }
    throw err;
  }

  return finish();
}

interface Opponent {
  matchId: string;
  opponentId: string;
  opponentName: string;
  /** Partido nuevo de menos de 6 h: su división actual sirve para ese partido. */
  recent: boolean;
}

const dayOf = (at: Date) => at.toISOString().slice(0, 10);

/**
 * Rival de cada partido: su foto completa (clubs/overallStats y su fila del ranking
 * de la temporada) se guarda cruda en ea_snapshots; de ahí salen su nivel
 * (skillRating, si el partido aún no lo tiene) y su división (solo en partidos
 * recientes, como la nuestra). Es un dato complementario: si EA falla aquí NO se
 * marca la ejecución como error (se reintenta en la próxima, mientras el partido
 * siga entre los últimos 10). Cada rival se consulta una vez por ejecución.
 */
async function fillOpponentInfo(deps: CollectDeps, forClubId: number, opponents: Opponent[], at: Date): Promise<void> {
  if (opponents.length === 0) return;
  const missingSkill = await deps.repo.findMatchesMissingOpponentSkill(opponents.map((o) => o.matchId));
  const todo = opponents.filter((o) => missingSkill.has(o.matchId) || o.recent);
  const cache = new Map<string, { overall: unknown; season: unknown } | null>();
  const snapshots: EaSnapshotRow[] = [];
  let skills = 0, divisions = 0;
  for (const o of todo) {
    if (!cache.has(o.opponentId)) {
      try {
        const view = await deps.source.getClubOverview(o.opponentId, o.opponentName);
        cache.set(o.opponentId, view);
        const base = { for_club_id: forClubId, club_id: Number(o.opponentId), snapshot_date: dayOf(at), captured_at: at.toISOString(), is_opponent: true };
        if (view.overall != null) snapshots.push({ ...base, endpoint: 'clubs/overallStats', payload: view.overall });
        if (view.season != null) snapshots.push({ ...base, endpoint: 'currentSeasonLeaderboard', payload: view.season });
      } catch (err) {
        if (!(err instanceof ProClubsError)) throw err;
        deps.log.error(`No se pudo leer al rival ${o.opponentId}: ${messageOf(err)}`);
        cache.set(o.opponentId, null);
      }
    }
    const view = cache.get(o.opponentId);
    if (!view) continue;
    const skill = skillRatingOf(view.overall);
    if (skill != null && missingSkill.has(o.matchId)) { await deps.repo.setOpponentSkill(o.matchId, skill); skills++; }
    const division = divisionOf(view.season);
    if (division != null && o.recent) { await deps.repo.setOpponentDivision(o.matchId, division); divisions++; }
  }
  await deps.repo.saveEaSnapshots(snapshots);
  if (skills || divisions) deps.log.info(`Rivales: nivel en ${skills} partidos, división en ${divisions}`);
}

/**
 * Endpoints de EA que no se procesan todavía: clubs/info, club/playoffAchievements
 * y members/career/stats. Se guardan crudos (ea_snapshots), una foto por día, para
 * que no se pierda ningún dato. Complementarios: una falla de EA solo se registra.
 */
async function captureExtras(deps: CollectDeps, clubId: number, at: Date): Promise<void> {
  const rows: EaSnapshotRow[] = [];
  for (const endpoint of EXTRA_ENDPOINTS) {
    try {
      const payload = await deps.source.getExtra(String(clubId), endpoint);
      if (payload != null) rows.push({ for_club_id: clubId, club_id: clubId, endpoint, snapshot_date: dayOf(at), captured_at: at.toISOString(), is_opponent: false, payload });
    } catch (err) {
      if (!(err instanceof ProClubsError)) throw err;
      deps.log.error(`EA falló en ${endpoint}: ${messageOf(err)}`);
    }
  }
  await deps.repo.saveEaSnapshots(rows);
  if (rows.length) deps.log.info(`Guardados crudos: ${rows.map((r) => r.endpoint).join(', ')}`);
}

/**
 * Foto del club (nivel, división, temporada). Si EA falla, se registra como falla.
 * Devuelve la división y el nivel actuales (o null) para anotarlos en los partidos nuevos.
 */
async function captureClub(deps: CollectDeps, club: FoundClub, at: Date, failures: SoftFailure[], firstPlayedAt: string | null): Promise<{ division: number | null; skillRating: number | null }> {
  let overview: { overall: unknown; season: unknown } = { overall: null, season: null };
  try {
    overview = await deps.source.getClubOverview(club.clubId, club.name);
  } catch (err) {
    if (!(err instanceof ProClubsError)) throw err;
    failures.push({ code: errorCodeOf(err), message: `club overview: ${messageOf(err)}` });
    deps.log.error(`EA falló al leer el resumen del club: ${messageOf(err)}`);
  }
  const row = toClubSnapshotRow(overview.overall, overview.season, club.clubId, at);
  await trackSeason(deps, Number(club.clubId), {
    captured_at: at.toISOString(),
    hasOverall: overview.overall != null,
    hasSeasonRow: overview.season != null,
    season_games: row?.season_games ?? null,
    season_points: row?.season_points ?? null,
    games_played: row?.games_played ?? null,
  }, firstPlayedAt);
  if (!row) return { division: null, skillRating: null };
  await deps.repo.saveClubSnapshot(row);
  const crest = crestOf(overview.season);
  if (crest.teamId != null || crest.crestAssetId != null) await deps.repo.setClubCrest(row.club_id, crest.teamId, crest.crestAssetId);
  deps.log.info(`Club: nivel ${row.skill_rating ?? '—'}, división ${row.current_division ?? '—'}, ${row.season_points ?? '—'} pts`);
  return { division: row.current_division, skillRating: row.skill_rating };
}

/**
 * El seguimiento de temporada es complementario a la captura de partidos. Si el esquema no lo
 * ofrece en esta ejecución, no se evalúa el reinicio: lo hará la siguiente que lo tenga.
 */
async function trackSeason(deps: CollectDeps, clubId: number, capture: SeasonCapture, firstPlayedAt: string | null): Promise<void> {
  const { repo, log } = deps;
  const at = capture.captured_at;
  try {
    const open = await repo.getOpenSeason(clubId);
    const startedAt = open?.started_at ?? firstPlayedAt ?? at;
    if (!open) {
      if (await repo.hasSeasons(clubId)) {
        log.error('El club tiene temporadas cerradas y ninguna abierta. Revisar el historial.');
        return;
      }
      if (capture.hasOverall || capture.hasSeasonRow) {
        const seasonNo = (await repo.getGameSeasonNo(deps.config.season)) ?? 1;
        await repo.initializeSeason({ club_id: clubId, season_no: seasonNo, started_at: startedAt, detected_by: 'inicio del registro' });
        log.info(`Temporada ${seasonNo} abierta (inicio del registro)`);
      }
    }

    if (deps.schemaFeatures.seasonWatch) {
      const saved = await repo.getSeasonWatch(clubId);
      // Un avance puede haberse aplicado sin guardar todavía su seguimiento.
      // En ese caso no se arrastra la referencia de la temporada cerrada.
      const watch = saved && !(saved.last_valid_at && Date.parse(saved.last_valid_at) < Date.parse(startedAt))
        ? saved
        : initialWatch(at, open ? await repo.getLatestValidSeasonSnapshot(clubId, startedAt) : null);
      const context: SeasonContext = { expectedEndAt: open?.expected_end_at ?? null, ownLeagueMatches: [], witnesses: [] };
      if (watch.last_valid_at && needsOwnMatches(watch, capture)) {
        context.ownLeagueMatches = await repo.listLeagueMatchTimes(clubId, watch.last_valid_at, at);
      }

      let decision = nextWatch(watch, capture, context);
      if (decision.needsWitnesses && watch.last_valid_at) {
        context.witnesses = await readSeasonWitnesses(deps, clubId, watch.last_valid_at, at);
        decision = nextWatch(watch, capture, context);
      }
      if (decision.ambiguous) log.error('Reinicio de temporada pendiente: los partidos propios no permiten ubicar el inicio.');
      if (open && decision.advance) {
        const result = await repo.advanceSeason(clubId, open.season_no, decision.advance);
        if (result !== 'avanzada' && result !== 'ya_avanzada') {
          log.error(`Temporada ${open.season_no}: ${result}`);
          return;
        }
        log.info(`Temporada ${open.season_no + 1}: reinicio de EA desde ${decision.advance.startedAt} (${result})`);
      }
      if (decision.watch.unavailable_since && Date.parse(at) - Date.parse(decision.watch.unavailable_since) > SEASON_UNAVAILABLE_WARNING_MS) {
        log.error(`EA no responde desde ${decision.watch.unavailable_since} (más de 6 h).`);
      }
      await repo.saveSeasonWatch(clubId, decision.watch, saved);
      if (decision.advance) return;
    }
    if (open && isSeasonOverdue(open.expected_end_at, new Date(at))) {
      log.error(`La temporada ${open.season_no} debía terminar el ${open.expected_end_at} y EA no reinició sus contadores: revisar.`);
    }
  } catch (err) {
    log.error(`No se pudo revisar la temporada del club: ${messageOf(err)}`);
  }
}

async function readSeasonWitnesses(deps: CollectDeps, clubId: number, lastValidAt: string, at: string): Promise<SeasonContext['witnesses']> {
  const from = Date.parse(lastValidAt);
  const until = Date.parse(at);
  const lastWeek = new Date(until - 7 * 24 * 60 * 60 * 1000).toISOString();
  const since = new Date(Math.max(from, Date.parse(lastWeek))).toISOString();
  const opponents = await deps.repo.listRecentSeasonOpponents(clubId, since, at).catch((err: unknown) => {
    deps.log.error(`No se pudo leer la lista de rivales para comprobar la temporada: ${messageOf(err)}`);
    return [];
  });
  const witnesses: SeasonContext['witnesses'] = [];
  let remaining = SEASON_MAX_WITNESS_QUERIES;
  for (const { opponent_club_id, opponent_name } of opponents) {
    if (remaining < 2) break;
    const id = String(opponent_club_id);
    try {
      remaining--;
      const season = await deps.source.getClubSeason(id, opponent_name);
      const games = toClubSnapshotRow(null, season, id, new Date(at))?.season_games;
      if (games == null) continue;
      remaining--;
      const matches = await deps.source.listMatches(id, 'leagueMatch');
      const league = new Set(matches.filter((m) => {
        const playedAt = Number(m.timestamp) * 1000;
        return playedAt > from && playedAt <= until;
      }).map(matchIdOf));
      witnesses.push({ clubId: id, seasonGames: games, leagueGames: league.size });
    } catch (err) {
      deps.log.error(`No se pudo comprobar al rival ${id}: ${messageOf(err)}`);
    }
  }
  return witnesses;
}

/** Foto de members/stats. Si EA falla, se registra como falla (dato oficial). Devuelve las filas (o null). */
async function captureMembers(deps: CollectDeps, clubId: string, at: Date, failures: SoftFailure[]): Promise<MemberSnapshotRow[] | null> {
  let response: unknown;
  try {
    response = await deps.source.getMemberStats(clubId);
  } catch (err) {
    if (!(err instanceof ProClubsError)) throw err;
    failures.push({ code: errorCodeOf(err), message: `members/stats: ${messageOf(err)}` });
    deps.log.error(`EA falló en members/stats: ${messageOf(err)}`);
    return null;
  }
  const rows = toMemberSnapshotRows(response, clubId, at);
  await deps.repo.saveMemberSnapshots(rows);
  deps.log.info(`Miembros: ${rows.length} guardados en la foto del ${rows[0]?.snapshot_date ?? '—'}`);
  return rows;
}

/**
 * Media del Pro por partido (022). EA da una sola media por miembro y no dice de
 * qué arquetipo es; hipótesis: es la del arquetipo de su último partido. Se anota
 * en el partido nuevo y reciente más nuevo de cada jugador (por nombre de cuenta),
 * justo después de capturarlo. Nunca pisa un valor ya guardado.
 */
async function notePlayerOverall(deps: CollectDeps, members: MemberSnapshotRow[] | null, latest: Map<string, { matchId: string; playername: string }>): Promise<void> {
  if (!members?.length || latest.size === 0) return;
  const byName = new Map(members.filter((m) => m.pro_overall != null).map((m) => [m.member_name, m.pro_overall as number]));
  const rows = [...latest].flatMap(([playerId, l]) => {
    const ovr = byName.get(l.playername);
    return ovr == null ? [] : [{ match_id: l.matchId, player_id: playerId, pro_overall: ovr }];
  });
  if (!rows.length) return;
  await deps.repo.setPlayerOverall(rows);
  deps.log.info(`Media del Pro anotada en ${rows.length} jugador(es) de partidos nuevos`);
}
