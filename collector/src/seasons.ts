// Temporadas de liga dentro de cada juego. EA no da el número ni las fechas.

export interface SeasonCounters {
  captured_at: string;
  season_games: number | null;
  season_points: number | null;
}

/** Partidos máximos de la temporada nueva para aceptar un reinicio (un partido dura ~20 min). */
export const SEASON_RESET_MAX_GAMES = 5;

/**
 * Detección anterior, usada durante el despliegue si falta el esquema nuevo.
 * Da true si bajaron los partidos
 * de la temporada y los puntos no subieron. Exigir las dos cosas evita tomar
 * por reinicio un dato raro de un solo campo.
 */
export function isSeasonReset(prev: SeasonCounters | null, curr: SeasonCounters): boolean {
  if (!prev || prev.season_games == null || curr.season_games == null) return false;
  if (curr.season_games >= prev.season_games) return false;
  // 2026-11-29: el 26-nov EA devolvió una vez datos VIEJOS (FC Aston Huila 32 → 23 partidos,
  // los del 24-nov) y se abrieron temporadas falsas. Un reinicio real deja los contadores en
  // ~0 y se captura cada 15 min: la temporada nueva no puede traer más que unos pocos partidos.
  if (curr.season_games > SEASON_RESET_MAX_GAMES) return false;
  if (prev.season_points != null && curr.season_points != null && curr.season_points > prev.season_points) return false;
  return true;
}

/** Un día de gracia después del fin esperado antes de avisar que EA no reinició. */
export const SEASON_END_GRACE_MS = 24 * 60 * 60 * 1000;

export function isSeasonOverdue(expectedEndAt: string | null, now: Date): boolean {
  return expectedEndAt != null && now.getTime() > Date.parse(expectedEndAt) + SEASON_END_GRACE_MS;
}

export const SEASON_MIN_CAPTURES = 3;
export const SEASON_PERSISTENCE_MS = 60 * 60 * 1000;
export const SEASON_CALENDAR_WINDOW_MS = 48 * 60 * 60 * 1000;
export const SEASON_MAX_WITNESS_QUERIES = 10;
export const SEASON_UNAVAILABLE_WARNING_MS = 6 * 60 * 60 * 1000;

export interface SeasonCapture extends SeasonCounters {
  hasOverall: boolean;
  hasSeasonRow: boolean;
  games_played: number | null;
}

type CaptureStatus = 'activa' | 'posible_transicion' | 'ea_no_disponible';

export interface SeasonWatch {
  status: CaptureStatus | 'reinicio_confirmado';
  last_valid_at: string | null;
  last_valid_games: number | null;
  last_valid_points: number | null;
  last_valid_total_games: number | null;
  missing_since: string | null;
  missing_count: number;
  unavailable_since: string | null;
  updated_at: string;
}

export function initialWatch(at: string, previous: (SeasonCounters & { games_played: number | null }) | null): SeasonWatch {
  return {
    status: 'activa',
    last_valid_at: previous?.captured_at ?? null,
    last_valid_games: previous?.season_games ?? null,
    last_valid_points: previous?.season_points ?? null,
    last_valid_total_games: previous?.games_played ?? null,
    missing_since: null,
    missing_count: 0,
    unavailable_since: null,
    updated_at: previous?.captured_at ?? at,
  };
}

export function classifyCapture(watch: SeasonWatch, capture: SeasonCapture): CaptureStatus {
  if (!capture.hasOverall) return 'ea_no_disponible';
  if (!capture.hasSeasonRow || isLower(watch.last_valid_games, capture.season_games)) return 'posible_transicion';
  return 'activa';
}

function isLower(previous: number | null, current: number | null): boolean {
  return previous != null && current != null && current < previous;
}

export interface SeasonWitness {
  clubId: string;
  seasonGames: number;
  leagueGames: number;
}

export interface SeasonContext {
  expectedEndAt: string | null;
  ownLeagueMatches: string[];
  witnesses: SeasonWitness[];
}

export interface SeasonAdvance {
  startedAt: string;
  estimated: boolean;
  prevGames: number | null;
  prevPoints: number | null;
  evidence: {
    intervalo: { desde: string; hasta: string };
    inicio_estimado: boolean;
    capturas_en_transicion: number;
    partidos_liga_propios: number;
    partidos_temporada_nueva: number | null;
    clubes_testigo: number;
    dentro_del_calendario: boolean;
  };
}

interface WatchDecision {
  watch: SeasonWatch;
  advance?: SeasonAdvance;
  ambiguous?: boolean;
}

function rememberValid(watch: SeasonWatch, capture: SeasonCapture): SeasonWatch {
  if (capture.season_games == null || capture.games_played == null || isLower(watch.last_valid_total_games, capture.games_played)) return watch;
  return {
    ...watch,
    last_valid_at: capture.captured_at,
    last_valid_games: capture.season_games,
    last_valid_points: capture.season_points,
    last_valid_total_games: capture.games_played,
  };
}

/** Las fechas de partidos se atribuyen al período [started_at, ended_at). */
export function nextWatch(previous: SeasonWatch, capture: SeasonCapture, context: SeasonContext): WatchDecision {
  const at = capture.captured_at;
  if (Date.parse(at) < Date.parse(previous.updated_at)) return { watch: previous };
  const status = classifyCapture(previous, capture);
  const watch: SeasonWatch = { ...previous, status, updated_at: at, unavailable_since: null };
  if (status === 'ea_no_disponible') {
    return { watch: { ...watch, missing_since: null, missing_count: 0, unavailable_since: previous.unavailable_since ?? at } };
  }
  if (status === 'activa') {
    return { watch: rememberValid({ ...watch, missing_since: null, missing_count: 0 }, capture) };
  }

  const lastValidAt = previous.last_valid_at;
  if (lastValidAt == null) {
    // Sin una captura válida de esta temporada, una fila ausente no prueba que terminó.
    return { watch: { ...watch, status: previous.status === 'reinicio_confirmado' ? 'reinicio_confirmado' : 'activa' } };
  }
  const since = previous.missing_since ?? at;
  watch.missing_since = since;
  watch.missing_count = previous.missing_count + Number(previous.missing_count === 0 || Date.parse(at) > Date.parse(previous.updated_at));

  const lower = isLower(previous.last_valid_games, capture.season_games);
  const total = capture.games_played;
  const previousTotal = previous.last_valid_total_games;
  if (total == null || previousTotal == null || total < previousTotal) return { watch };

  const time = Date.parse(at);
  const from = Date.parse(lastValidAt);
  const until = Date.parse(since);
  if (until <= from) return { watch };

  const own = context.ownLeagueMatches.map(Date.parse).filter((t) => t > from && t <= time).sort((a, b) => a - b);
  const games = capture.season_games;
  const coherent = lower && games != null && games <= own.length;
  const persistent = watch.missing_count >= SEASON_MIN_CAPTURES && time - until >= SEASON_PERSISTENCE_MS;
  const inWindow = context.expectedEndAt != null && Math.abs(until - Date.parse(context.expectedEndAt)) <= SEASON_CALENDAR_WINDOW_MS;
  const witnesses = new Set(context.witnesses.filter((w) => w.seasonGames >= 0 && w.leagueGames > 0 && w.seasonGames <= w.leagueGames).map((w) => w.clubId)).size;
  const inside = own.filter((t) => t <= until);
  if (!coherent && !(persistent && witnesses >= (inWindow ? 1 : 3))) {
    return lower && inside.length ? { watch, ambiguous: true } : { watch };
  }

  let boundary = until;
  if (inside.length) {
    if (games == null) return { watch, ambiguous: true };
    const after = own.length - inside.length;
    if (after > games || games > own.length) return { watch, ambiguous: true };
    if (after < games) boundary = inside[inside.length - (games - after)]!;
    if (own.filter((t) => t >= boundary).length !== games) return { watch, ambiguous: true };
  }
  const estimated = boundary === until && !inside.includes(until);
  const advance: SeasonAdvance = {
    startedAt: new Date(boundary).toISOString(),
    estimated,
    prevGames: previous.last_valid_games,
    prevPoints: previous.last_valid_points,
    evidence: {
      intervalo: { desde: lastValidAt, hasta: since },
      inicio_estimado: estimated,
      capturas_en_transicion: watch.missing_count,
      partidos_liga_propios: own.length,
      partidos_temporada_nueva: games,
      clubes_testigo: witnesses,
      dentro_del_calendario: inWindow,
    },
  };
  const confirmed = initialWatch(at, null);
  confirmed.status = 'reinicio_confirmado';
  return { watch: rememberValid(confirmed, capture), advance };
}
