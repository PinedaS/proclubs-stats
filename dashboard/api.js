// Acceso de solo lectura a Supabase vía su API REST (PostgREST), con fetch.
// Sin supabase-js: no hay dependencias de terceros que cargar desde un CDN.
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { MATCH_LIST_LIMIT, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { createReadCache } from './cache.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { clubSkillAt, clubSkillReadings } from './club-skill.js?v=__V__';

const REST = `${SUPABASE_URL}/rest/v1`;
const reads = createReadCache();
let cacheGeneration = 0;
let requestLimitMs = 0;

/** Corta las lecturas que pasen de ese tiempo. Lo usa el bot, que atiende de a una; el dashboard no pone límite. */
export function limitRequests(ms) {
  requestLimitMs = ms;
}

export function invalidateReadCache() {
  reads.clear();
  cacheGeneration++;
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: any, fresh?: boolean }} [opts]
 */
async function request(path, { method = 'GET', body, fresh = false } = {}) {
  const url = `${REST}/${path}`;
  const payload = body ? JSON.stringify(body) : undefined;
  const load = async () => {
    const res = await fetch(url, {
      method,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Accept: 'application/json',
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
      },
      body: payload,
      cache: fresh ? 'no-store' : undefined,
      signal: requestLimitMs ? AbortSignal.timeout(requestLimitMs) : undefined,
    });
    if (!res.ok) {
      const detail = await res.text();
      const code = /"code"\s*:\s*"([A-Z0-9]+)"/.exec(detail)?.[1];
      throw Object.assign(new Error(`Supabase respondió ${res.status}: ${detail.slice(0, 300)}`), { code });
    }
    return res.json();
  };
  // Las divisiones se traducen al entregar los datos, según el contexto actual.
  const data = fresh ? await load() : structuredClone(await reads.read(JSON.stringify([method, url, payload]), load));
  if (Array.isArray(data)) {
    data.forEach(normalizeDivisions);
    data.forEach(addClubSkill);
  }
  return data;
}

/** Máximo de filas que la API entrega por petición. */
const PAGE_SIZE = 1000;

/**
 * Todas las filas de una consulta, página por página.
 * @param {string} table
 * @param {URLSearchParams | string} params El orden debe distinguir cada fila: con empates, una fila puede repetirse o faltar entre páginas.
 */
async function requestAll(table, params) {
  const p = new URLSearchParams(params);
  p.set('limit', String(PAGE_SIZE));
  const rows = [];
  for (;;) {
    p.set('offset', String(rows.length));
    const page = await request(`${table}?${p}`);
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/**
 * Divisiones. Desde el 26-nov-2026 EA mezcla dos
 * escalas en la división ACTUAL: la de siempre (1 = Élite … 6 = 5ª) y una nueva con DOS números
 * por división (1–2 = Élite, 3–4 = 1ª … 9–10 = 4ª, 11–12 = 5ª; verificado con el juego en
 * nuestros clubes: 10 = 4ª y 6 = 2ª). Unos clubes van en una y otros en la otra (109 clubes:
 * 81 en la nueva, 25 en la vieja). La mejor división y las etiquetas de EA siguen en la vieja.
 *
 * Verificado el 2026-11-30 con 109 clubes: al empezar cada temporada TODOS vuelven a la 5ª
 * (número viejo 6). Así que la división real es 6 − ascensos + descensos DE LA TEMPORADA, y
 * con eso se elige la escala de cada número:
 *   - número ≥ 7: solo puede ser de la escala nueva → ⌈n ÷ 2⌉;
 *   - número ≤ 6: la escala que coincide con los contadores de ese día (los nuestros, de
 *     club_snapshots; los del rival, de v_opponent_snapshots, migración 029);
 *   - número ≤ 6 sin contadores: null ("sin dato"), salvo para nuestro club desde la temporada 3.
 * En la base todo queda tal cual EA; el original queda en `<campo>_ea` para el tooltip.
 */
export const DIVISION_X2_FROM = '2026-11-26T17:47:00Z';
const SEASON_3_FROM = Date.parse('2026-12-03T06:55:00Z');
const DIVISION_KEYS = ['current_division', 'club_division', 'opponent_division'];
const fromCounters = (p, r) => (p == null || r == null ? null : Math.min(6, Math.max(1, 6 - Number(p) + Number(r))));
const fromSeason3 = (at) => Date.parse(at) >= SEASON_3_FROM;
const snapshotAt = (row) => row.captured_at ?? `${row.snapshot_date}T23:59:59Z`;

function ownExpected(row) {
  if ('season_promotions' in row) return fromCounters(row.season_promotions, row.season_relegations);
  return fromSeason3(snapshotAt(row)) ? null : fromCounters(row.promotions, row.relegations);
}

async function requestClubSnapshots(select, params) {
  const path = `club_snapshots?select=${select}`;
  try {
    return await request(`${path},season_promotions,season_relegations${params}`);
  } catch (err) {
    if (!['PGRST204', '42703'].includes(err?.code)) throw err;
    return request(`${path}${params}`);
  }
}

// Contadores de la temporada por club y día (loadDivisionContext).
const divCtx = { clubId: null, ownBefore: new Map(), ownAfter: new Map(), opp: new Map() };
// Lecturas del nivel del club y fecha de la primera anotada en un partido (migración 040).
const skillCtx = { readings: [], notedSince: Infinity };
/**
 * Nuestro nivel en las filas de partidos que traen el del rival: el último conocido antes de
 * jugarlo. No es la columna de `matches`, que ya incluye el resultado. Es aproximado
 * (club_skill_approx) si la lectura es de cuando solo había una foto diaria.
 */
function addClubSkill(row) {
  if (!row || typeof row !== 'object' || !('opponent_skill_rating' in row) || !row.played_at) return;
  const reading = clubSkillAt(skillCtx.readings, row.played_at);
  row.club_skill_rating = reading?.value ?? null;
  row.club_skill_approx = reading != null && reading.at < skillCtx.notedSince;
}
/** Último valor de `map` (club → [[día, división]] ordenado) en o antes de `day`. */
function lookup(map, id, day, allowLater = true) {
  const list = map.get(String(id));
  if (!list?.length) return null;
  let best = allowLater ? list[0][1] : null;
  for (const [d, v] of list) {
    if (d > day) break;
    best = v;
  }
  return best;
}
/** Lecturas del contexto de división y nivel de un club. No cambia el contexto en uso. */
function readDivisionContext(clubId) {
  return Promise.all([
    requestClubSnapshots('club_id,snapshot_date,captured_at,skill_rating,promotions,relegations', `&order=snapshot_date.asc${clubParam(clubId)}`).catch(() => []),
    requestAll(
      'v_opponent_snapshots',
      `select=opponent_club_id,snapshot_date,season_promotions,season_relegations&for_club_id=eq.${Number(clubId)}&order=snapshot_date.asc,opponent_club_id.asc`,
    ).catch(() => []),
    // Sin la migración 040 la columna no existe (400): quedan las fotos diarias.
    requestAll('matches', `select=match_id,first_collected_at,club_skill_rating&club_skill_rating=not.is.null&order=played_at.asc,match_id.asc${clubParam(clubId)}`).catch(() => []),
  ]);
}

/** Adelanta a la caché las lecturas del arranque que solo dependen del club. Quien las necesite después las reutiliza. */
export function preloadClub(clubId) {
  getSeasons(clubId).catch(() => {});
  readDivisionContext(clubId).catch(() => {});
}

export async function loadDivisionContext(clubId) {
  if (!clubId) return;
  const generation = cacheGeneration;
  const [own, opp, noted] = await readDivisionContext(clubId);
  if (generation !== cacheGeneration) return;
  skillCtx.readings = clubSkillReadings(own, noted);
  skillCtx.notedSince = clubSkillReadings([], noted)[0]?.at ?? Infinity;
  const group = (rows, idKey, expected, keepMissing = false) => {
    const m = new Map();
    for (const x of rows) {
      const v = expected(x);
      if (v == null && !keepMissing) continue;
      const k = String(x[idKey]);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push([x.snapshot_date, v]);
    }
    return m;
  };
  // Una foto de antes del reinicio no da contexto para partidos de la nueva temporada ni al revés.
  divCtx.ownBefore = group(
    own.filter((row) => !fromSeason3(snapshotAt(row))),
    'club_id',
    ownExpected,
  );
  divCtx.ownAfter = group(
    own.filter((row) => fromSeason3(snapshotAt(row))),
    'club_id',
    ownExpected,
    true,
  );
  divCtx.opp = group(opp, 'opponent_club_id', (row) => fromCounters(row.season_promotions, row.season_relegations));
  divCtx.clubId = clubId;
}

/** Número de EA → división en la escala de siempre, usando los contadores si hace falta. */
function resolveDivision(v, expected, useOldScale) {
  if (v >= 7) return Math.ceil(v / 2);
  if (expected == null) return useOldScale ? v : null;
  const asNew = Math.ceil(v / 2);
  if (asNew === expected && v !== expected) return asNew;
  if (v === expected) return v;
  // Ninguna coincide (p. ej. a mitad de play-off): la más cercana a los contadores.
  return Math.abs(asNew - expected) < Math.abs(v - expected) ? asNew : v;
}

function normalizeDivisions(row) {
  if (!row || typeof row !== 'object') return;
  const at = row.played_at ?? (row.snapshot_date ? `${row.snapshot_date}T23:59:59Z` : null);
  if (!at || new Date(at) < new Date(DIVISION_X2_FROM)) return;
  const day = at.slice(0, 10);
  for (const k of DIVISION_KEYS) {
    const v = row[k];
    if (v == null || !Number.isInteger(Number(v))) continue;
    let expected = null;
    let useOldScale = false;
    if (k === 'current_division') {
      if ('opponent_club_id' in row) expected = fromCounters(row.season_promotions, row.season_relegations);
      else {
        expected = ownExpected(row);
        useOldScale = fromSeason3(snapshotAt(row));
      }
    } else if (k === 'club_division') {
      useOldScale = fromSeason3(at);
      expected = lookup(useOldScale ? divCtx.ownAfter : divCtx.ownBefore, row.club_id ?? divCtx.clubId, day, !useOldScale);
    } else if (k === 'opponent_division') {
      expected = row.opponent_club_id != null ? lookup(divCtx.opp, row.opponent_club_id, day) : null;
    }
    row[`${k}_ea`] = Number(v); // número tal cual EA, para el tooltip
    // Desde el reinicio, las fotos del club traen 4, 5 y 6 en la escala de siempre.
    row[k] = resolveDivision(Number(v), expected, useOldScale);
  }
}

/** Parámetros comunes de las funciones de análisis (RPC). */
function rpcFilters(f) {
  return { p_match_types: f.types, p_from: f.from, p_to: f.to, p_exclude_incomplete: f.excludeIncomplete, p_club_id: f.clubId ?? null };
}

/** Filtro por club para consultas directas (null = todos). */
const clubParam = (clubId) => (clubId ? `&club_id=eq.${Number(clubId)}` : '');

/** Filtros comunes como parámetros de PostgREST (consultas directas a tablas/vistas). */
function filterParams(f) {
  const p = new URLSearchParams();
  p.append('match_type', `in.(${f.types.join(',')})`);
  if (f.clubId) p.append('club_id', `eq.${Number(f.clubId)}`);
  if (f.from) p.append('played_at', `gte.${f.from}`);
  if (f.to) p.append('played_at', `lt.${f.to}`);
  return p;
}

const rpc = (name, body) => request(`rpc/${name}`, { method: 'POST', body });

export const getPersonStats = (f) => rpc('person_stats', rpcFilters(f));
export const getSplitStats = (split, f) => rpc('person_split_stats', { p_split: split, ...rpcFilters(f) });
export const getPositionStats = (f) => rpc('position_stats', rpcFilters(f));
export const getPersonRecords = (f) => rpc('person_records', rpcFilters(f));
export const getRelativeStats = (group, f) => rpc('relative_stats', { p_group: group, ...rpcFilters(f) });
export const getRelativeDetail = (group, f) => rpc('relative_stats_detail', { p_group: group, ...rpcFilters(f) });
export const getPositionFit = (f) => rpc('position_fit', rpcFilters(f));

// ---------------------------------------------------------------------------
// Fotos de los jugadores (Supabase Storage, bucket público "player-photos").
// Una foto por persona: "<person_id>.webp". Abierto: cualquiera puede cambiarla
//.
// ---------------------------------------------------------------------------
const STORAGE = `${SUPABASE_URL}/storage/v1`;
const PHOTO_BUCKET = 'player-photos';
const storageHeaders = { apikey: SUPABASE_PUBLISHABLE_KEY };

/** Map person_id -> URL pública de su foto (con la fecha de cambio para no usar la vieja de la caché). */
export async function getPlayerPhotos() {
  const url = `${STORAGE}/object/list/${PHOTO_BUCKET}`;
  const body = JSON.stringify({ prefix: '', limit: 1000, offset: 0 });
  const files = await reads.read(JSON.stringify(['POST', url, body]), async () => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { ...storageHeaders, 'Content-Type': 'application/json' },
      body,
    });
    return res.ok ? res.json() : undefined;
  });
  if (!files) return new Map();
  return new Map(
    files
      .filter((f) => /^\d+\.webp$/.test(f.name))
      .map((f) => [Number(f.name.split('.')[0]), `${STORAGE}/object/public/${PHOTO_BUCKET}/${f.name}?t=${encodeURIComponent(f.updated_at ?? f.created_at ?? '')}`]),
  );
}

async function storageCall(method, personId, body) {
  const res = await fetch(`${STORAGE}/object/${PHOTO_BUCKET}/${Number(personId)}.webp`, {
    method,
    headers: { ...storageHeaders, ...(body ? { 'Content-Type': 'image/webp', 'x-upsert': 'true', 'cache-control': '3600' } : {}) },
    body,
  });
  if (!res.ok) throw new Error(`No se pudo ${method === 'DELETE' ? 'quitar' : 'guardar'} la foto (${res.status}): ${(await res.text()).slice(0, 160)}`);
  invalidateReadCache();
}

/** Sube o reemplaza la foto de una persona (blob webp ya achicado). */
export const uploadPlayerPhoto = (personId, blob) => storageCall('POST', personId, blob);
/** Quita la foto: vuelven las iniciales. */
export const deletePlayerPhoto = (personId) => storageCall('DELETE', personId);

/** Todos los clubes seguidos, el más reciente primero (selector de club). */
export function getClubs() {
  return request('clubs?select=club_id,name,season,team_id,crest_asset_id&order=first_seen_at.desc');
}

export function getClubSnapshots(clubId) {
  return requestClubSnapshots(
    'snapshot_date,captured_at,skill_rating,current_division,best_division,season_games,season_wins,season_draws,season_losses,season_goals,season_goals_against,games_played,wins,draws,losses,promotions,relegations,win_streak,unbeaten_streak',
    `&order=snapshot_date.asc${clubParam(clubId)}`,
  );
}

/** Estado del disparo desde Supabase (token presente, última respuesta de GitHub). */
export function getDispatchStatus() {
  return rpc('dispatch_status', {}).then((r) => r[0] ?? null);
}

export function getCollectorStatus() {
  return request('v_collector_status?select=*').then((r) => r[0] ?? null);
}

/** Últimos partidos del club (todos los tipos, sin filtros): forma y racha de la cabecera. */
export function getRecentMatches(clubId, limit = 30) {
  const p = new URLSearchParams({ select: 'match_id,played_at,outcome,goals_for,goals_against,opponent_name,match_type', order: 'played_at.desc', limit: String(limit) });
  if (clubId) p.set('club_id', `eq.${Number(clubId)}`);
  return request(`matches?${p}`);
}

/**
 * Último partido GUARDADO del club (por first_collected_at, no por fecha de juego) que ya tiene
 * estadísticas de jugadores, sin caché: lo usa el refresco automático cada minuto.
 * Un partido a medias se omite, así no tapa a otro anterior que ya está listo. `recent` trae los
 * últimos ya listos (30: EA da 10 por cada uno de los tres tipos), para notar el que se completa después de otro más reciente.
 * @returns {Promise<{match_id: string, first_collected_at: string, recent: string[]} | null>}
 */
export async function getLatestMatch(clubId) {
  const p = new URLSearchParams({
    select: 'match_id,first_collected_at,player_match_stats!inner(match_id)',
    order: 'first_collected_at.desc,match_id.desc',
    limit: '30',
    'player_match_stats.limit': '1',
  });
  if (clubId) p.set('club_id', `eq.${Number(clubId)}`);
  const rows = await request(`matches?${p}`, { fresh: true });
  const row = rows[0];
  return row ? { match_id: row.match_id, first_collected_at: row.first_collected_at, recent: rows.map((r) => r.match_id) } : null;
}

/**
 * Contadores que se suman por persona en el navegador para el menú "Datos"
 * (columnas de v_player_match_stats, migración 020). _exp = experimental.
 */
export const EXTRA_COUNTERS = [
  'short_passes_ok_exp',
  'short_passes_failed_exp',
  'medium_passes_ok_exp',
  'medium_passes_failed_exp',
  'long_passes_ok_exp',
  'long_passes_failed_exp',
  'first_time_passes_exp',
  'switches_exp',
  'flair_passes_exp',
  'offside_passes_exp',
  'through_ball_assists_exp',
  'box_shots_on_exp',
  'box_shots_off_exp',
  'outside_shots_on_exp',
  'outside_shots_off_exp',
  'weak_foot_goals_exp',
  'post_goals_exp',
  'carries_exp',
  'beats_exp',
  'skill_beats_exp',
  'standing_tackles_exp',
  'sliding_tackles_exp',
  'dispossessed_exp',
  'crosses_blocked_exp',
  'corners_conceded_exp',
  'corners_taken_exp',
  'out_of_position_severe_exp',
  'out_of_position_sev3_exp',
  'parry_saves',
  'punch_saves',
  'reflex_saves',
  'cross_saves',
  'ball_dive_saves',
  'good_direction_saves',
  // 024 (verificados contra los datos oficiales el 2026-11-22; ver docs/ea-data.md)
  'outside_goals_exp',
  'first_time_goals_exp',
  'corner_assists_exp',
  'aerial_won_att_exp',
  'aerial_won_def_exp',
  'backward_passes_ok_exp',
  'sideways_passes_ok_exp',
  // 025: pases fallidos por dirección (verificado) y datos SIN CONFIRMAR
  // que el usuario quiere ver igual: malos pases, penales y goles de cabeza.
  'backward_passes_failed_exp',
  'sideways_passes_failed_exp',
  'bad_passes_exp',
  'penalties_taken_exp',
  'penalty_goals_exp',
  'headed_goals_exp',
  // Centros (36/37), para el perfil de extremo de la alineación sugerida.
  'crosses_ok_exp',
  'crosses_failed_exp',
  // Código 212, aviso "Use the ball" según la comunidad. SIN CONFIRMAR.
  'fb_use_the_ball_exp',
];

/** Perfil del Pro de cada miembro (nombre, altura, posición favorita, nacionalidad), 025. */
export const getProfiles = (clubId) => request(`v_member_profile?select=member_name,pro_name,pro_height,favorite_position,nationality,snapshot_date${clubParam(clubId)}`);
/** Foto de cada rival el día que lo enfrentamos, 025. */
export function getOpponentSnapshots(clubId) {
  // 029: season_promotions/season_relegations para traducir current_division (ver normalizeDivisions).
  const p = new URLSearchParams({
    select:
      'opponent_club_id,snapshot_date,name,skill_rating,current_division,season_points,games_played,wins,ties,losses,goals,goals_against,promotions,relegations,season_promotions,season_relegations',
    order: 'snapshot_date.asc,opponent_club_id.asc',
  });
  if (clubId != null) p.set('for_club_id', `eq.${clubId}`);
  return requestAll('v_opponent_snapshots', p);
}

/** Datos por partido que usa la fórmula del mejor jugador (dificultad, criterios ampliados y juego limpio). */
const BEST_FIELDS = [
  'playername',
  'archetype_id',
  'pro_overall',
  'clean_sheets_gk',
  'club_division',
  'shots',
  'pass_attempts',
  'passes_made',
  'tackle_attempts',
  'tackles_made',
  'saves',
  'goals_conceded',
  'red_cards',
  'dribbles_exp',
  'interceptions_exp',
  'possession_won_exp',
  'possession_lost_exp',
  'aerial_duels_won_exp',
  'fouls_exp',
  'yellow_cards_exp',
  'second_assists_exp',
  'shots_on_target_exp',
  'shots_off_target_exp',
  'through_passes_exp',
  'forward_passes_ok_exp',
  'forward_passes_failed_exp',
  'best_option_exp',
  'should_have_passed_exp',
  'penalties_conceded_exp',
  'in_position_exp',
  'out_of_position_exp',
  'fouls_won_exp',
  'match_type',
  'is_mom',
  'team_size',
  'opponent_humans',
  // Ranking por posición o arquetipo se calcula en el navegador (personStats en calc.js).
  'platform',
  'clean_sheets_def',
  'offsides_exp',
];

/** Temporadas del club (migración 020), de la más reciente a la más vieja. */
export function getSeasons(clubId) {
  return request(`club_seasons?select=season_no,started_at,ended_at,detected_by,expected_end_at&order=season_no.desc${clubParam(clubId)}`);
}

/** Primer partido de play-off de la temporada con estadísticas ya capturadas. */
export async function hasSeasonPlayoffMatch(clubId, startedAt) {
  const params = new URLSearchParams({
    select: 'match_id,player_match_stats!inner(match_id)',
    club_id: `eq.${Number(clubId)}`,
    match_type: 'eq.playoffMatch',
    played_at: `gte.${startedAt}`,
    order: 'played_at.asc,match_id.asc',
    limit: '1',
    'player_match_stats.limit': '1',
  });
  return (await request(`matches?${params}`)).length > 0;
}

/** Seguimiento de temporada, disponible desde la migración 035. */
// La vista llega con la migración 035. Si todavía no existe (404), no se vuelve
// a pedir en esta sesión; al recargar la página se prueba de nuevo.
let seasonStatusMissing = false;
export async function getSeasonStatus(clubId) {
  if (!clubId) return [];
  if (seasonStatusMissing) return null;
  try {
    return await request(`v_club_season_status?select=status${clubParam(clubId)}`);
  } catch (err) {
    if (/respondió 404/.test(String(err?.message))) {
      seasonStatusMissing = true;
      return null;
    }
    throw err;
  }
}

// Recuperaciones por zona: llegan con la migración 044. Si faltan, el resto se lee igual y no se
// vuelven a pedir hasta recargar la página.
const ZONE_FIELDS = ['possession_won_def_exp', 'possession_won_mid_exp', 'possession_won_att_exp'];
let zonesMissing = false;

/**
 * Cada jugador en cada partido, con el resultado del equipo: tendencias, evolución
 * semanal, posiciones por minutos, "con y sin" y duplas se calculan con esto.
 */
export async function getRatingsTimeline(f) {
  const p = filterParams(f);
  const select = (extra) =>
    [
      'match_id,played_at,person_id,person_name,rating,incomplete,goals,assists,goals_for,goals_against,outcome,position,seconds_played,opponent_skill_rating',
      ...BEST_FIELDS,
      ...EXTRA_COUNTERS,
      ...extra,
    ].join(',');
  p.set('order', 'played_at.asc,match_id.asc,player_id.asc');
  if (f.excludeIncomplete) p.set('incomplete', 'is.false');
  if (!zonesMissing) {
    p.set('select', select(ZONE_FIELDS));
    try {
      return await requestAll('v_player_match_stats', p);
    } catch (err) {
      if (!['PGRST204', '42703'].includes(err?.code)) throw err;
      zonesMissing = true;
    }
  }
  p.set('select', select([]));
  return requestAll('v_player_match_stats', p);
}

const inList = (ids) => `in.(${ids.map((id) => `"${String(id).replaceAll('"', '')}"`).join(',')})`;

/** Jugadores de una lista de partidos: goleadores, MVP y goles humanos. */
export function getMatchHighlights(matchIds) {
  if (!matchIds.length) return Promise.resolve([]);
  const p = new URLSearchParams({ select: 'match_id,player_id,person_name,goals,is_mom', match_id: inList(matchIds), order: 'match_id.asc,player_id.asc' });
  return requestAll('v_player_match_stats', p);
}

/**
 * Tiempos tal cual EA de cada jugador en esos partidos: secondsPlayed (tiempo
 * jugado) y gameTime (reloj del partido al terminar su participación).
 */
export function getPlayerTimes(matchIds) {
  if (!matchIds.length) return Promise.resolve([]);
  const p = new URLSearchParams({ select: 'match_id,player_id,seconds_played,game_time', match_id: inList(matchIds), order: 'match_id.asc,player_id.asc' });
  return requestAll('player_match_stats', p);
}

/**
 * Fecha del N-ésimo partido más reciente con los filtros (tipos, club, fechas), para
 * "Últimos N partidos". Null si hay menos de N. El corte es inclusivo, así
 * que si dos partidos tienen la misma fecha y hora en el corte, entran ambos.
 */
export async function getNthLatestMatchDate(f, n) {
  const p = filterParams(f);
  if (f.excludeIncomplete) {
    p.set('select', 'match_id,played_at');
    p.set('incomplete', 'is.false');
    p.set('order', 'played_at.desc,match_id.asc,player_id.asc');
    p.set('limit', '100');
    // Una fila por jugador. Pagina hasta encontrar N partidos distintos o agotar la vista.
    const seen = new Set();
    for (let offset = 0; ;) {
      p.set('offset', String(offset));
      const rows = await request(`v_player_match_stats?${p}`);
      if (!rows.length) return null;
      for (const row of rows) {
        seen.add(row.match_id);
        if (seen.size === n) return row.played_at;
      }
      offset += rows.length;
    }
  }
  p.set('select', 'played_at');
  p.set('order', 'played_at.desc');
  p.set('limit', String(n));
  const rows = await request(`matches?${p}`);
  return rows.length === n ? rows[n - 1].played_at : null;
}

/** @param {string | null} [matchId] Solo ese partido, aunque sea más viejo que los de la lista. */
export function getMatches(f, matchId = null) {
  const p = filterParams(f);
  if (matchId) p.set('match_id', `eq.${matchId}`);
  p.set('select', 'match_id,match_type,played_at,goals_for,goals_against,outcome,winner_by_dnf,opponent_name,opponent_skill_rating,opponent_division,opponent_club_id,opponent_humans');
  p.set('order', 'played_at.desc');
  p.set('limit', String(MATCH_LIST_LIMIT));
  return request(`matches?${p}`);
}

/** Tamaño del equipo e "incompleto" por partido (salen de la vista por jugador). */
export async function getMatchFlags(f) {
  const p = filterParams(f);
  p.set('select', 'match_id,played_at,team_size,incomplete,club_division'); // played_at: para traducir la división
  p.set('order', 'played_at.asc,match_id.asc,player_id.asc');
  const rows = await requestAll('v_player_match_stats', p);
  return new Map(rows.map((r) => [r.match_id, r]));
}

export function getPersonMatches(personId, f) {
  const p = filterParams(f);
  p.set(
    'select',
    'match_id,player_id,played_at,match_type,opponent_name,opponent_skill_rating,goals_for,goals_against,outcome,playername,position,platform,rating,goals,assists,is_mom,shots,passes_made,pass_attempts,tackles_made,saves,team_size,incomplete,club_division,seconds_played,dribbles_exp,interceptions_exp,possession_won_exp,possession_lost_exp',
  );
  p.set('person_id', `eq.${Number(personId)}`);
  p.set('order', 'played_at.asc,match_id.asc,player_id.asc');
  if (f.excludeIncomplete) p.set('incomplete', 'is.false');
  return requestAll('v_player_match_stats', p);
}

/**
 * v2.45 (migración 026): estadísticas de los humanos rivales, SIN identificarlos (sin nombre,
 * cuenta ni club rival), con los mismos filtros de tipo, fechas y club. Referencia de
 * "jugador de nuestro nivel" para "Con el balón".
 */
export async function getOpponentPlayers(f) {
  const rows = [];
  // La vista no identifica a nadie, así que ninguna columna distingue cada fila. Se avanza por
  // fecha: el último partido de una página llena puede venir cortado y se vuelve a pedir entero.
  for (let from = f.from; ;) {
    const page = await requestOpponentPlayers({ ...f, from });
    if (page.length < PAGE_SIZE) return rows.concat(page);
    const last = page[page.length - 1].played_at;
    const complete = page.filter((row) => row.played_at !== last);
    if (!complete.length) throw new Error('Una sola fecha ocupa toda la página de rivales');
    rows.push(...complete);
    from = last;
  }
}

function requestOpponentPlayers(f) {
  const p = filterParams(f);
  // Todas las columnas: la vista solo tiene números, posición, fecha y tipo (027), nada que identifique.
  p.set('select', '*');
  p.set('order', 'played_at.asc');
  p.set('limit', String(PAGE_SIZE));
  return request(`v_opponent_player_stats?${p}`);
}

/** Todos los datos de un jugador en un partido (para el detalle dentro de Partidos). */
export function getMatchPlayerDetail(matchId, playerId) {
  const p = new URLSearchParams({ select: '*', match_id: `eq.${matchId}`, player_id: `eq.${playerId}` });
  return request(`v_player_match_stats?${p}`).then((rows) => rows[0] ?? null);
}

export function getMatchPlayers(matchId) {
  const p = new URLSearchParams({
    select: 'person_id,player_id,person_name,playername,position,platform,rating,goals,assists,is_mom,shots,passes_made,pass_attempts,tackles_made,saves,dribbles_exp,interceptions_exp',
    match_id: `eq.${matchId}`,
    order: 'rating.desc.nullslast',
  });
  return request(`v_player_match_stats?${p}`);
}

/** Conciliación EA vs. capturado desde la primera foto (vista v_reconciliation). */
export function getReconciliation(clubId) {
  return request(`v_reconciliation?select=*&order=status.asc,member_name.asc${clubParam(clubId)}`);
}

/** 030: cada dato guardado frente al JSON crudo de EA (lo puede correr cualquiera). */
export function getIntegrityReport(clubId, recheck = false) {
  if (recheck) invalidateReadCache();
  return request('rpc/integrity_report', { method: 'POST', body: { p_club_id: clubId ? Number(clubId) : null }, fresh: true });
}

/** Último estado de cada miembro según members/stats (página "Members" de EA). */
export function getMembers(clubId) {
  return request(`v_member_latest?select=*&order=pro_overall.desc.nullslast,member_name.asc${clubParam(clubId)}`);
}

/** Media del Pro de todos los miembros del club, día a día (factor de nivel del mejor jugador). */
export function getMemberLevels(clubId) {
  const p = new URLSearchParams({ select: 'member_name,snapshot_date,pro_overall', pro_overall: 'not.is.null', order: 'snapshot_date.asc,club_id.asc,member_name.asc' });
  if (clubId) p.set('club_id', `eq.${Number(clubId)}`);
  return requestAll('member_snapshots', p);
}

/** Evolución de la media del Pro de uno o varios gamertags. */
export function getMemberHistory(names, clubId) {
  if (!names.length) return Promise.resolve([]);
  const list = names.map((n) => `"${String(n).replaceAll('"', '')}"`).join(',');
  const p = new URLSearchParams({
    select: 'member_name,snapshot_date,pro_overall,games_played',
    member_name: `in.(${list})`,
    order: 'snapshot_date.asc,club_id.asc,member_name.asc',
  });
  if (clubId) p.set('club_id', `eq.${Number(clubId)}`);
  return requestAll('member_snapshots', p);
}
