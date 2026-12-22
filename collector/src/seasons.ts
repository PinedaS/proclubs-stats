// Temporadas de liga dentro de cada juego. EA no da el número ni las fechas.

export interface SeasonCounters {
  captured_at: string;
  season_games: number | null;
  season_points: number | null;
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

/** Si para decidir hacen falta los partidos propios: hay una transición en curso o empieza una. */
export function needsOwnMatches(watch: SeasonWatch, capture: SeasonCapture): boolean {
  return capture.hasOverall && capture.games_played != null && watch.last_valid_at != null
    && (watch.missing_since != null || classifyCapture(watch, capture) === 'posible_transicion');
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
  needsWitnesses?: boolean;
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

/**
 * Inicio de la temporada nueva que cuadra con su contador: tantos partidos propios desde esa
 * fecha como `games`. `until` es la primera captura en transición. Da null si los partidos
 * ya jugados contradicen el contador o si no hay un único corte posible.
 */
function locateStart(games: number | null, own: number[], until: number): number | null {
  const inside = own.filter((t) => t <= until);
  const after = own.length - inside.length;
  if (games == null) return inside.length ? null : until;
  if (after > games) return null;
  if (!inside.length) return until;
  if (games > own.length) return null;
  const start = after < games ? inside[inside.length - (games - after)]! : until;
  return own.filter((t) => t >= start).length === games ? start : null;
}

/**
 * Un reinicio exige siempre persistencia (SEASON_MIN_CAPTURES capturas en SEASON_PERSISTENCE_MS)
 * y un respaldo. Si el contador alcanzó el anterior, hacen falta clubes testigo.
 * Las fechas de partidos se atribuyen al período [started_at, ended_at).
 */
export function nextWatch(previous: SeasonWatch, capture: SeasonCapture, context: SeasonContext): WatchDecision {
  const at = capture.captured_at;
  if (Date.parse(at) < Date.parse(previous.updated_at)) return { watch: previous };
  const status = classifyCapture(previous, capture);
  const watch: SeasonWatch = { ...previous, status, updated_at: at, unavailable_since: null };
  if (status === 'ea_no_disponible') {
    return { watch: { ...watch, unavailable_since: previous.unavailable_since ?? at } };
  }
  const total = capture.games_played;
  const previousTotal = previous.last_valid_total_games;
  if (previous.missing_since != null && (total == null || isLower(previousTotal, total)
      || (capture.hasSeasonRow && capture.season_games == null))) {
    // Datos viejos o incompletos de EA: no suman ni interrumpen la persistencia.
    return { watch: { ...watch, status: 'posible_transicion' } };
  }

  const lastValidAt = previous.last_valid_at;
  const time = Date.parse(at);
  const from = lastValidAt == null ? time : Date.parse(lastValidAt);
  const own = context.ownLeagueMatches.map(Date.parse).filter((t) => t > from && t <= time).sort((a, b) => a - b);
  const games = capture.season_games;
  // Un contador en 0 cuadra con cualquier lista de partidos: no cuenta como respaldo.
  const matchesOwn = games != null && games > 0 && games <= own.length;
  const previousGames = previous.last_valid_games;
  const recovering = status === 'activa' && previous.missing_since != null && previousGames != null && previousGames > 0;
  const caughtUp = recovering && matchesOwn;
  // Sigue la temporada si el contador suma los partidos anteriores y los observados, o si tiene más de los que
  // cabrían en una nueva. El margen de uno cubre un partido propio que todavía no llega.
  const continued = recovering && games != null && (games >= previousGames + own.length || games > own.length + 1);
  if (status === 'activa' && (!recovering || continued)) {
    return { watch: rememberValid({ ...watch, missing_since: null, missing_count: 0 }, capture) };
  }
  if (recovering && !caughtUp) return { watch: { ...watch, status: 'posible_transicion' }, ambiguous: true };

  if (lastValidAt == null) {
    // Sin una captura válida de esta temporada, una fila ausente no prueba que terminó.
    return { watch: { ...watch, status: previous.status === 'reinicio_confirmado' ? 'reinicio_confirmado' : 'activa' } };
  }
  // Sin totales comparables no empieza una transición.
  if (total == null || previousTotal == null || total < previousTotal) return { watch: { ...watch, status: 'activa' } };
  watch.status = 'posible_transicion';
  const since = previous.missing_since ?? at;
  watch.missing_since = since;
  watch.missing_count = previous.missing_count + Number(previous.missing_count === 0 || Date.parse(at) > Date.parse(previous.updated_at));

  const lowered = isLower(previousGames, games);
  const until = Date.parse(since);
  if (until <= from) return { watch };

  const coherent = lowered && matchesOwn;
  const persistent = watch.missing_count >= SEASON_MIN_CAPTURES && time - until >= SEASON_PERSISTENCE_MS;
  const inWindow = context.expectedEndAt != null && Math.abs(until - Date.parse(context.expectedEndAt)) <= SEASON_CALENDAR_WINDOW_MS;
  const witnesses = new Set(context.witnesses.filter((w) => w.seasonGames >= 0 && w.leagueGames > 0 && w.seasonGames <= w.leagueGames).map((w) => w.clubId)).size;
  const boundary = locateStart(games, own, until);
  if (boundary == null) return caughtUp || lowered || persistent ? { watch, ambiguous: true } : { watch };
  if (!persistent) return { watch };
  if (!(coherent || witnesses >= (inWindow ? 1 : 3))) return { watch, needsWitnesses: true };

  const estimated = boundary === until && !own.includes(until);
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
