// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { renderClubSummary, resetClubSummary, showCoverage, recentForm } from './views/summary.js?v=__V__';
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { isView, revealSection, setupNavigation, showView } from './navigation.js?v=__V__';
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { teamPlanSection } from './views/team-plan.js?v=__V__';
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { closePanels, plain, setupTopbar } from './topbar.js?v=__V__';
// Dashboard de solo lectura. Todo el texto que viene de EA (nombres, rivales)
// se inserta como TEXTO, nunca como HTML: evita inyección de código (XSS).
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import * as api from './api.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { loadRefreshData, withMatchCutoff } from './refresh-data.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { NEW_MATCHES_CHECK_MS, decideNewMatches, nextKnown } from './new-matches.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { STALE_CRITICAL_MINUTES, STALE_WARNING_MINUTES } from './config.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { CHANGELOG } from './changelog.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages.
import { REVIEW_EVERY_MATCHES, REVIEW_TOPICS } from './review-topics.js?v=__V__';
import {
  $,
  TYPE_LABEL,
  OUTCOME,
  el,
  SVG_NS,
  svg,
  posBadge,
  divisionIcon,
  resultBadge,
  emptyRow,
  onActivate,
  timeBadges,
  tile,
  svgText,
  svgTitle,
  widthOf,
  fmtDate,
  fmtNum,
  fmtPct,
  createPlayerCells,
  // @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
} from './ui.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { initMatchesView } from './views/matches.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages.
import { hasMatchingMatch, missingMatchIncidents } from './missing-matches.js?v=__V__';
// Cálculos sin DOM: ver calc.js y sus pruebas en dashboard/test/.
import {
  setState,
  datesFilterLabel,
  shareFilterChips,
  POS_SHORT,
  archetypeName,
  ARCHETYPES,
  ROTATION_KINDS,
  mainPositionAndArchetype,
  isArchRotated,
  rotationEffectsLive,
  PROFILE_MIN,
  DEFENSE_MIN_TACKLES,
  RECOVERY_ZONES,
  recoveryZonesData,
  defenseProfileData,
  ballTouches,
  ballDanger,
  ballUseData,
  ballOutcome,
  FORMATIONS,
  DEFAULT_FORMATION,
  LINEUP_MIN,
  lineupData,
  lineupResults,
  lineupProfile,
  lineupSlotAlternative,
  lineupArchetypeAllows,
  canPlayLineupSlot,
  LINEUP_SLOT_MARGIN,
  lineupFormationFits,
  lineupWithChoices,
  matchRoster,
  teammateResults,
  POINTS_OF,
  BEST_SHRINK_K,
  BEST_MIN_SHARE,
  BEST_MIN_MATCHES,
  BEST_PEER_SHARE,
  BEST_PEER_MIN,
  BEST_PEER_FULL,
  BEST_NOTE_PER_SD,
  BEST_NOTE_STRETCH,
  BEST_SUPPLY_MIN_MINUTES,
  BEST_SUPPLY_MIN_ROWS,
  BEST_SUPPLY_MIN_MATCHES,
  BEST_SUPPLY_MIN_PEOPLE,
  BEST_SUPPLY_MIN_ROWS_PER_PERSON,
  BEST_MIN_SPREAD,
  BEST_REFERENCE_SPREAD,
  BEST_SCALE_A_SPREAD,
  compareBestScales,
  scaleReviewMatches,
  scoreReviewMatches,
  scaleEvidence,
  SCALE_MIN_HALF_MATCHES,
  SCALE_MIN_SHARED_PLAYERS,
  SCALE_MIN_DAYS,
  RIVAL_ELASTICITY,
  RIVAL_CAP,
  RIVAL_EVEN_GAP,
  RIVAL_GROUPS,
  levelWithGap,
  rivalGroup,
  skillGap,
  BEST_IMPACT_FULL,
  BEST_IMPACT_WINDOW,
  LEVEL_FACTOR_ON,
  BEST_CRITERIA,
  BEST_SURE_RUNS,
  BEST_SURE_SHARE,
  BEST_TIE_SWAP,
  BEST_TITLE_MIN_SHARE,
  bestUncertainty,
  bestLeaderStatus,
  missingGamesByPerson,
  bestTieGroups,
  SUB,
  ARCH_SPLIT,
  archFamily,
  knownArchFamily,
  computeBest,
  matchesInPosition,
  findGames,
  SEASON_MIN_PJ,
  seasonBreakdown,
  seasonHeaderText,
  headerMatchCount,
  POS_LABEL,
  shortDay,
  fmtSigned,
  fmtAgo,
  initials,
  platformLabel,
  TOP_DIVISION_NAME,
  gameDivision,
  CREST_URL,
  divisionTitle,
  seasonLabel,
  archLevelsByPerson,
  archLevelText,
  archLevelTitle,
  addExtraCounters,
  deriveRow,
  filterByRole,
  archetypeOptions,
  personStats,
  playerRadarData,
  isAdded,
  metricLabel,
  metricOptionLabel,
  passesKinds,
  cellClass,
  positionsByPerson,
  betterOf,
  PODIUM_MIN_MATCHES,
  bestFirst,
  placesOf,
  playerTimeFlags,
  trendByPerson,
  weeklyAverages,
  archetypeTitle,
  roleLabel,
  roleReference,
  ballRel,
  fmtSigned2,
  per90,
  perMatch,
  h2hWinner,
  TEAM,
  teamAverageRow,
  teamRelative,
  pickerValue,
  METRIC,
  clientSplitRows,
  splitExtra,
  teamResults,
  vedText,
  lowNote,
  rivalGames,
  usVsThemData,
  weekKey,
  colDay,
  addDays,
  dayStart,
  IMPROVE_MIN,
  improveValue,
  perMatchRows,
  photoNames,
  personColor,
  SHARED_COLOR,
  median,
  niceRange,
  bestHistory,
  FIND_MIN_PJ,
  FIND_FDR,
  FIND_COMBO_MIN,
  OUTCOME_MIN,
  CONTRIBUTION_METRICS,
  playerContributionData,
  findDecideData,
  findWhenMoreData,
  findCombosData,
  findTrendsData,
  findFormulaData,
  EVAL_MIN_MATCHES,
  evalSign,
  evalWeight,
  evalTotal,
  evalSubWeights,
  evalItems,
  // @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
} from './calc.js?v=__V__';

const state = {
  view: 'ranking',
  sort: { key: 'avg_rating', dir: -1 },
  rankRole: { position: '', archetype: '' }, // filtros propios de Ranking ('' = todos)
  minMatches: 1,
  // Experimentales activas por defecto; cada navegador
  // recuerda lo que elija (prefs).
  showExp: true,
  // Qué datos importantes muestra el ranking: totales, proporciones y oficiales
  // (los experimentales siguen a showExp). addedCols: datos que el usuario agregó a mano.
  colKinds: { abs: true, rate: true, official: true },
  addedCols: [],
  positions: new Map(), // person_id -> [{ pos, pct, sec }] de más a menos minutos
  pairsPerson: null, // Compañeros: jugador elegido
  scatter: { x: 'avg_rating', y: 'ga_per90' }, // ejes de "Dos datos a la vez"
  seasons: [], // temporadas del club (club_seasons), de la más reciente a la más vieja
  seasonNo: null, // temporada elegida en el filtro (null = todas)
  lastN: null, // Últimos N partidos (null = todos)
  lastFailed: null, // «Últimos N» que no se pudo aplicar a los datos cargados
  lastFrom: null, // fecha del N-ésimo partido más reciente con los filtros actuales
  baseFilters: null, // filtros de los datos que ya se dibujaron
  shareFilters: null, // los mismos filtros, para el pie de las imágenes de Compartir
  ranking: [],
  records: new Map(),
  members: null,
  clubSnaps: null,
  personId: null,
  split: 'rival',
  splitMetric: 'avg_rating',
  position: 'forward',
  roleGroup: 'position',
  roleMode: 'relative', // 'relative' (índices vs. la posición) | 'real' (valores por posición)
  h2h: { a: null, b: null }, // Cara a cara: person_id de cada lado
  trend: new Map(), // person_id -> calificaciones por partido (de más vieja a más nueva)
  personTab: 'resumen', // pestaña abierta en el detalle del jugador
  photos: new Map(), // person_id -> URL de su foto
  photoByName: new Map(), // nombre mostrado -> URL (los avatares se dibujan por nombre)
  timeline: [], // filas {match_id, played_at, person_id, rating} con los filtros actuales
  roleSort: { key: 'rating_idx', dir: -1 },
  relative: new Map(),
  clubs: [],
  clubId: null, // club seleccionado (todas las consultas se filtran por él)
  career: [],
  oppSnaps: [],
  matchById: new Map(), // Fotos de los rivales
  requestId: 0,
  dataRequestId: 0, // recarga que publicó los datos visibles
};
setState(state);
const { avatar, playerCell } = createPlayerCells(state);
const renderMatches = initMatchesView({ state, openPerson, playerCell, pieceShareButton });

/**
 * Preferencias de vista guardadas en este navegador (localStorage). Solo son
 * comodidades: si el navegador no deja guardar (modo privado), se usa lo de por defecto.
 */
const PREFS_KEY = 'proclubs-stats:prefs';
const prefs = {
  load() {
    try {
      return JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') ?? {};
    } catch {
      return {};
    }
  },
  save(patch) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs.load(), ...patch }));
    } catch {
      /* sin almacenamiento */
    }
  },
};

// Ancho en px de un texto con la fuente dada, medido antes de dibujarlo (el SVG aún no está en la página).
let measureCtx;
function textWidth(font) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  return (text) => {
    measureCtx.font = font;
    return measureCtx.measureText(text).width;
  };
}

/**
 * Ficha grande de división: ícono + texto. Cuando el ícono carga, el texto del
 * número se oculta a la vista (el ícono ya lo muestra) pero sigue para lectores
 * de pantalla. La División Élite no tiene número en el ícono: su nombre se ve siempre.
 */
function divisionBadge(apiDiv) {
  const text = gameDivision(apiDiv);
  if (text == null) return '—';
  const box = el('span', { class: `div-value${Number(apiDiv) === 1 ? ' elite' : ''}` });
  const icon = divisionIcon(apiDiv, 'lg');
  if (icon) icon.addEventListener('load', () => box.classList.add('icon-ok'));
  box.append(...[icon, el('span', { class: 'div-text' }, Number(apiDiv) === 1 ? 'Élite' : `${text} división`)].filter(Boolean));
  return box;
}

function renderCrest(box, club) {
  box.querySelector('span').textContent = initials(club.name);
  box.querySelector('img')?.remove();
  box.classList.remove('has-img');
  const ids = [club.crest_asset_id, club.team_id].filter((v) => v != null);
  if (!ids.length) return;
  const img = el('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('load', () => {
    if (img.parentElement === box) box.classList.add('has-img');
  });
  img.addEventListener('error', () => {
    if (img.parentElement !== box) return;
    ids.shift();
    if (ids.length) img.src = CREST_URL(ids[0]);
    else {
      img.remove();
      box.classList.remove('has-img');
    }
  });
  box.append(img);
  img.src = CREST_URL(ids[0]);
}

// Desde el 26-nov-2026 EA envía la división actual ×2; api.js ya la trae en la escala de siempre.

/** @param {unknown} err @param {'stale' | 'partial' | null} [left] lo que sigue en pantalla: datos anteriores, datos nuevos incompletos o nada */
function showError(err, left = null) {
  const box = $('#error');
  if (!err) {
    box.hidden = true;
    return;
  }
  // Qué queda en pantalla depende de hasta dónde llegó la recarga.
  const text = {
    stale: 'No pudimos actualizar los datos. Ves los de la carga anterior, que pueden no coincidir con los filtros elegidos. ',
    partial: 'Una parte de esta sección no cargó. ',
  }[left];
  box.replaceChildren(text ?? 'No pudimos cargar los datos del club. ', el('button', { type: 'button', class: 'link-btn', onclick: () => refresh() }, 'Reintentar'));
  box.hidden = false;
}

// ---------------------------------------------------------------------------
// Filtros
// ---------------------------------------------------------------------------

/**
 * Filtros de todas las pestañas. "Últimos N partidos" se suma a
 * la temporada o las fechas: es la fecha del N-ésimo partido más reciente (de los tipos
 * elegidos), calculada una vez por recarga (`state.lastFrom`) para que cualquier lectura
 * de los filtros la use.
 */
function readFilters() {
  return withMatchCutoff(state.baseFilters ?? readBaseFilters(), state.lastFrom);
}

/** Fecha de un campo del filtro; '' si no es válida (p. ej., un año de cinco cifras). */
const dateValue = (id) => (dayStart($(id).value) ? $(id).value : '');

function readBaseFilters() {
  const types = [.../** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('input[name="type"]:checked'))].map((i) => i.value);
  const season = state.seasons.find((s) => s.season_no === state.seasonNo);
  // Una temporada es un rango de fechas: se filtra con los mismos p_from/p_to (fin exclusivo).
  if (season) return { types, from: season.started_at, to: season.ended_at ?? null, excludeIncomplete: $('#exclude-incomplete').checked, clubId: state.clubId };
  // "Hasta" es inclusivo para el usuario; en la API p_to es exclusivo (+1 día).
  return { types, from: dayStart(dateValue('#from')), to: dayStart(dateValue('#to'), 1), excludeIncomplete: $('#exclude-incomplete').checked, clubId: state.clubId };
}

let seasonsRequestId = 0;
/** Temporadas del club (dentro del juego): llena el selector de los filtros. */
async function loadSeasons() {
  const requestId = ++seasonsRequestId;
  const seasons = await api.getSeasons(state.clubId).catch(() => []);
  if (requestId !== seasonsRequestId) return;
  state.seasons = seasons;
  if (!state.seasons.some((s) => s.season_no === state.seasonNo)) state.seasonNo = null;
  const sel = $('#season-select');
  sel.replaceChildren(el('option', { value: '' }, 'Todas'), ...state.seasons.map((s) => el('option', { value: s.season_no }, seasonLabel(s))));
  sel.value = state.seasonNo == null ? '' : String(state.seasonNo);
  for (const id of ['#from', '#to']) $(id).disabled = state.seasonNo != null;
}

// ---------------------------------------------------------------------------
// Cabecera: estado del colector y tarjetas del club
// ---------------------------------------------------------------------------

/**
 * Aviso del disparo desde Supabase (cada 15 min). Solo aparece si hay un problema:
 * sin token, GitHub lo rechazó (p. ej. token vencido) o lleva rato sin responder.
 */
async function renderDispatchAlert() {
  const box = $('#dispatch-alert');
  let s;
  try {
    s = await api.getDispatchStatus();
  } catch {
    box.hidden = true;
    return;
  }
  let level = null,
    text = null;
  if (!s || !s.available) {
    box.hidden = true;
    return;
  }
  const minutes = s.last_response_at ? (Date.now() - new Date(s.last_response_at).getTime()) / 60000 : Infinity;
  if (!s.token_configured) {
    level = 'warning';
    text = 'La actualización automática necesita configuración.';
  } else if (s.last_problem) {
    level = 'critical';
    text = 'Falló el inicio de la actualización automática.';
  } else if (minutes > 45) {
    level = 'warning';
    text = 'La actualización automática lleva un tiempo sin responder.';
  }
  if (!level) {
    box.hidden = true;
    return;
  }
  box.className = `status ${level}`;
  box.title = 'El sistema intenta traer partidos nuevos cada 15 minutos.';
  box.replaceChildren(el('span', { class: 'icon', 'aria-hidden': 'true' }, level === 'critical' ? '✕' : '⚠'), el('span', {}, text));
  box.hidden = false;
}

async function renderStatus() {
  renderDispatchAlert().catch(() => {});
  const box = $('#collector-status');
  try {
    const s = await api.getCollectorStatus();
    const last = s?.last_success_at ? new Date(s.last_success_at) : null;
    const minutes = last ? (Date.now() - last.getTime()) / 60000 : Infinity;
    let level = 'good',
      icon = '●',
      text;
    if (!last) {
      level = 'critical';
      icon = '✕';
      text = 'Todavía no hay una actualización registrada.';
    } else {
      if (minutes > STALE_CRITICAL_MINUTES) {
        level = 'critical';
        icon = '✕';
      } else if (minutes > STALE_WARNING_MINUTES) {
        level = 'warning';
        icon = '⚠';
      }
      text = `Última actualización de partidos · ${fmtAgo(minutes)}`;
    }
    const failures = Number(s?.consecutive_failures ?? 0);
    if (failures > 0 && level === 'good') {
      level = 'warning';
      icon = '⚠';
    }
    box.className = `status ${level}`;
    box.replaceChildren(
      el('span', { class: 'icon', 'aria-hidden': 'true' }, icon),
      el('span', {}, text + (failures > 0 ? ` · ${failures} falla${failures === 1 ? '' : 's'} seguida${failures === 1 ? '' : 's'}` : '')),
    );
    box.title = last ? `Última captura exitosa: ${fmtDate(last.toISOString())}` : '';
  } catch {
    box.className = 'status critical';
    box.replaceChildren(el('span', { class: 'icon', 'aria-hidden': 'true' }, '✕'), el('span', {}, 'No se pudo consultar la última actualización.'));
  }
}

// clubs.season es el juego. La temporada va aparte, en club_seasons.
const clubGame = (club) => String(club?.season ?? '').replace(/^FC\s*(\d+)$/i, 'FC $1') || 'FC';

function renderClubIdentity(club) {
  $('#club-name').textContent = club.name;
  const game = clubGame(club);
  $('#club-season').textContent = game;
  $('#club-season').title = game;
  renderCrest($('#open-club .crest'), club);
  document.title = `${club.name} · Estadísticas de ${game}`;
}

async function renderHeader(requestId) {
  const clubId = state.clubId;
  const club = state.clubs.find((c) => c.club_id === clubId);
  const [snaps, recent, seasonStatus] = await Promise.all([
    api.getClubSnapshots(clubId).catch(() => []),
    api.getRecentMatches(clubId).catch(() => null),
    api.getSeasonStatus(clubId).catch(() => null),
  ]);
  if (requestId !== state.requestId) return;

  state.clubSnaps = snaps;
  const openSeason = state.seasons.find((s) => s.ended_at == null);
  const current = openSeason ?? state.seasons[0];
  const last = snaps.at(-1);
  const started = Date.parse(openSeason?.started_at ?? '');
  const snapshot = Date.parse(last?.captured_at ?? '') >= started ? last : null;
  const seasonEmpty = snapshot?.season_games === 0 && recent != null && !recent.some((m) => m.match_type === 'leagueMatch' && Date.parse(m.played_at) >= started);
  const seasonText = seasonHeaderText(state.seasonNo, current?.season_no ?? null, openSeason != null, seasonStatus == null ? null : (seasonStatus[0]?.status ?? 'activa'), seasonEmpty);
  if (club) {
    const filters = activeFilters();
    const seasonOnly = filters.length === 1 && state.seasonNo != null && filters.some((filter) => filter && filter.clear === clearPeriod);
    // Si falló la carga, el ranking en memoria es de otro club: se omite el recuento.
    const count = state.dataClubId === clubId ? headerMatchCount(state.ranking[0]?.club_matches ?? 0, filters.length, seasonOnly) : null;
    const subtitle = [clubGame(club), seasonText, count].filter(Boolean).join(' · ');
    $('#club-season').textContent = subtitle;
    $('#club-season').title = subtitle;
  }

  const division = last?.current_division;
  const divisionLabel = divisionTitle(division) ?? '';
  const glance = $('#club-glance');
  glance.hidden = division == null && !recent?.length;
  glance.replaceChildren(
    ...[division != null ? el('span', { class: 'glance-division', title: divisionLabel }, divisionBadge(division)) : null, recent?.length ? recentForm(recent) : null].filter(Boolean),
  );
  renderClubSummary(openSeason, snapshot, snaps, recent, division != null ? el('div', { title: divisionLabel }, divisionBadge(division)) : null);
}

// ---------------------------------------------------------------------------
// Ranking
// ---------------------------------------------------------------------------

/**
 * Columnas del ranking. Cada dato dice qué es, para los filtros de "Datos":
 *   kind: 'base' (siempre), 'abs' (total) o 'rate' (proporción: por partido, por 90 min, %);
 *   exp: experimental (EA no lo documenta; lleva * y fondo teñido);
 *   important: se muestra por defecto. Los demás se agregan a mano desde el menú "Datos".
 *   better: 'high' (por defecto), 'low' (menos es mejor) o null (no es mérito: sin podio).
 * Van agrupadas por tema; los experimentales, junto a los oficiales de su tema.
 * Los títulos están en lenguaje simple: sin códigos de EA.
 */
const EXP_NOTE = 'Experimental: dato que EA no documenta; es una aproximación';
/** @type {Array<Record<string, any>>} */
const RANKING_COLUMNS = [
  { key: 'person_name', label: 'Jugador', text: true, kind: 'base', render: (r) => playerCell(r.person_name, r.platforms ? r.platforms.split(', ').map(platformLabel).join(' · ') : null) },
  {
    key: 'main_position',
    label: 'Posiciones',
    text: true,
    kind: 'base',
    title: 'Posiciones que jugó, con el % de sus minutos en cada una',
    render: (r) => positionShares(r.person_id, r.main_position),
  },
  {
    key: 'pro_overall',
    label: 'Media del Pro',
    pick: 'Media del Pro',
    kind: 'base',
    title: 'Última media del Pro registrada junto a un partido de cada arquetipo, del más usado al menos usado. Si no hay ninguna media por partido, se muestra la del club según EA.',
    render: (r) => archLevelsCell(r),
  },
  { key: 'matches', label: 'PJ', kind: 'base', title: 'Partidos jugados (capturados)' },
  { key: 'wins', label: 'V-E-D', kind: 'base', title: 'Victorias, empates y derrotas (ordena por victorias)', render: (r) => `${r.wins}-${r.draws}-${r.losses}` },
  // --- Rendimiento
  { theme: 'Rendimiento', key: 'avg_rating', label: 'Calif.', kind: 'rate', important: true, title: 'Calificación media de EA', digits: 2 },
  {
    theme: 'Rendimiento',
    key: 'mom_pct',
    label: '% MVP en sus partidos',
    pick: '% MVP en sus partidos',
    kind: 'rate',
    important: true,
    title: 'Veces que fue MVP divididas por los partidos que jugó',
    digits: 1,
  },
  { theme: 'Rendimiento', key: 'mom_count', label: 'Partidos como MVP', kind: 'abs', title: 'Partidos como mejor jugador' },
  // El mismo MVP sobre todos los partidos del club, con nombre distinto para no confundirlos.
  {
    theme: 'Rendimiento',
    key: 'mom_club_pct',
    label: '% MVP en partidos del club',
    pick: '% MVP en partidos del club',
    kind: 'rate',
    title: 'Veces que fue MVP divididas por todos los partidos del club con estos filtros.',
    digits: 1,
  },
  { theme: 'Rendimiento', key: 'win_pct', label: '% Vic.', kind: 'rate', important: true, title: 'Porcentaje de partidos ganados', digits: 1 },
  // --- Ataque
  { theme: 'Ataque', key: 'goals', label: 'G', kind: 'abs', important: true, title: 'Goles' },
  { theme: 'Ataque', key: 'goals_per90', label: 'G por 90 min', kind: 'rate', important: true, title: 'Goles por 90 min', digits: 2 },
  { theme: 'Ataque', key: 'assists', label: 'A', kind: 'abs', important: true, title: 'Asistencias' },
  { theme: 'Ataque', key: 'assists_per90', label: 'A por 90 min', kind: 'rate', important: true, title: 'Asistencias por 90 min', digits: 2 },
  { theme: 'Ataque', key: 'goal_contributions', label: 'G+A', kind: 'abs', important: true, title: 'Goles + asistencias' },
  { theme: 'Ataque', key: 'ga_per90', label: 'G+A por 90 min', kind: 'rate', important: true, title: 'Goles + asistencias por 90 min', digits: 2 },
  { theme: 'Ataque', key: 'ga_per_match', label: 'G+A/PJ', kind: 'rate', title: 'Goles + asistencias por partido', digits: 2 },
  { theme: 'Ataque', key: 'shots', label: 'Tiros', kind: 'abs', title: 'Tiros' },
  { theme: 'Ataque', key: 'shots_p90', label: 'Tiros por 90 min', kind: 'rate', title: 'Tiros por 90 min', digits: 2 },
  { theme: 'Ataque', key: 'shot_conversion_pct', label: 'Conversión de tiros', pick: 'Conversión de tiros', kind: 'rate', important: true, title: 'Goles / tiros', digits: 1 },
  {
    theme: 'Ataque',
    key: 'shot_accuracy_exp_pct',
    label: '% de tiros a puerta*',
    kind: 'rate',
    important: true,
    title: 'Tiros a puerta divididos por la suma de tiros a puerta y tiros fuera registrados en el dato experimental.',
    digits: 1,
    exp: true,
  },
  { theme: 'Ataque', key: 'second_assists_exp', label: '2ª asist.*', kind: 'abs', important: true, title: 'Segundas asistencias (el pase previo a la asistencia)', exp: true },
  { theme: 'Ataque', key: 'second_assists_exp_p90', label: '2ª asist. por 90 min*', kind: 'rate', title: 'Segundas asistencias por 90 min', digits: 2, exp: true },
  { theme: 'Ataque', key: 'dribbles_exp', label: 'Regates*', kind: 'abs', important: true, title: 'Regates completados', exp: true },
  { theme: 'Ataque', key: 'dribbles_exp_p90', label: 'Regates por 90 min*', kind: 'rate', important: true, title: 'Regates completados por 90 min', digits: 2, exp: true },
  { theme: 'Ataque', key: 'goal_participation_pct', label: 'Part. goles %', kind: 'rate', title: '(Goles + asistencias) / goles del equipo en sus partidos', digits: 1 },
  // --- Pase
  { theme: 'Pase', key: 'pass_accuracy_pct', label: 'Precisión de pase', pick: 'Precisión de pase', kind: 'rate', important: true, title: 'Pases completados / intentados', digits: 1 },
  { theme: 'Pase', key: 'passes_made', label: 'Pases completados', kind: 'abs', title: 'Pases completados' },
  { theme: 'Pase', key: 'passes_made_p90', label: 'Pases completados por 90 min', kind: 'rate', title: 'Pases completados por 90 min', digits: 1 },
  {
    theme: 'Pase',
    key: 'forward_pass_pct_exp',
    label: '% de acierto en pases hacia adelante*',
    pick: '% de acierto en pases hacia adelante*',
    kind: 'rate',
    title: 'Porcentaje de pases hacia adelante intentados que completó.',
    digits: 1,
    exp: true,
  },
  { theme: 'Pase', key: 'through_passes_exp', label: 'Filtrados*', kind: 'abs', important: true, title: 'Pases filtrados completados', exp: true },
  { theme: 'Pase', key: 'through_passes_exp_p90', label: 'Pases filtrados por 90 min*', kind: 'rate', title: 'Pases filtrados por 90 min', digits: 2, exp: true },
  {
    theme: 'Pase',
    key: 'cross_pct_exp',
    label: '% de centros completados*',
    kind: 'rate',
    title: 'Centros completados divididos por la suma de completados y fallidos registrados. EA incluye los centros a balón parado solo entre los completados.',
    digits: 1,
    exp: true,
  },
  {
    theme: 'Pase',
    key: 'best_option_pct_exp',
    label: '% de mejores decisiones de pase*',
    kind: 'rate',
    title: 'Porcentaje de avisos «mejor opción» entre los avisos «mejor opción» y «debió pasar a otro».',
    digits: 1,
    exp: true,
  },
  { theme: 'Pase', key: 'possession_lost_exp', label: 'Balones perdidos*', kind: 'abs', title: 'Balones perdidos', exp: true, better: 'low' },
  { theme: 'Pase', key: 'possession_lost_exp_p90', label: 'Balones perdidos por 90 min*', kind: 'rate', important: true, title: 'Balones perdidos por 90 min', digits: 2, exp: true, better: 'low' },
  // --- Defensa
  { theme: 'Defensa', key: 'tackle_success_pct', label: '% de entradas ganadas', pick: '% de entradas ganadas', kind: 'rate', important: true, title: 'Entradas ganadas / intentadas', digits: 1 },
  { theme: 'Defensa', key: 'tackles_made', label: 'Entradas ganadas', kind: 'abs', important: true, title: 'Entradas ganadas' },
  { theme: 'Defensa', key: 'tackles_made_p90', label: 'Entradas ganadas por 90 min', kind: 'rate', important: true, title: 'Entradas ganadas por 90 min', digits: 2 },
  { theme: 'Defensa', key: 'interceptions_exp', label: 'Intercep.*', kind: 'abs', important: true, title: 'Intercepciones', exp: true },
  { theme: 'Defensa', key: 'interceptions_exp_p90', label: 'Intercep. por 90 min*', kind: 'rate', important: true, title: 'Intercepciones por 90 min', digits: 2, exp: true },
  { theme: 'Defensa', key: 'possession_won_exp', label: 'Recup.*', kind: 'abs', title: 'Posesiones recuperadas', exp: true },
  { theme: 'Defensa', key: 'possession_won_exp_p90', label: 'Recup. por 90 min*', kind: 'rate', important: true, title: 'Posesiones recuperadas por 90 min', digits: 2, exp: true },
  { theme: 'Defensa', key: 'aerial_duels_won_exp', label: 'Duelos aéreos ganados*', kind: 'abs', title: 'Duelos aéreos ganados', exp: true },
  { theme: 'Defensa', key: 'aerial_duels_won_exp_p90', label: 'Duelos aéreos ganados por 90 min*', kind: 'rate', title: 'Duelos aéreos ganados por 90 min', digits: 2, exp: true },
  // Cuánto sale de su posición y cuánto lo hace en el nivel más alejado.
  {
    theme: 'Defensa',
    key: 'out_of_position_pct_exp',
    label: 'Fuera de posición %*',
    kind: 'rate',
    important: true,
    title: 'Porcentaje de avisos «fuera de posición» sobre todos los avisos de ubicación.',
    digits: 1,
    exp: true,
    better: 'low',
  },
  {
    theme: 'Defensa',
    key: 'oop_sev3_p90_exp',
    label: 'Avisos del nivel más grave por 90 min*',
    kind: 'rate',
    important: true,
    title: 'Avisos del nivel más grave por estar fuera de su posición, por 90 min',
    digits: 2,
    exp: true,
    better: 'low',
  },
  { theme: 'Defensa', key: 'clean_sheets', label: 'Vallas invictas', pick: 'Vallas invictas', kind: 'abs', title: 'Vallas invictas (defensa + arquero)' },
  { theme: 'Defensa', key: 'saves', label: 'Atajadas', kind: 'abs', important: true, title: 'Atajadas' },
  { theme: 'Defensa', key: 'save_pct', label: '% Atajadas', kind: 'rate', important: true, title: 'Arqueros: atajadas / (atajadas + goles recibidos)', digits: 1 },
  // --- Disciplina
  { theme: 'Disciplina', key: 'red_cards', label: 'Rojas', kind: 'abs', important: true, title: 'Tarjetas rojas', better: 'low' },
  { theme: 'Disciplina', key: 'yellow_cards_exp', label: 'Amarillas*', kind: 'abs', important: true, title: 'Tarjetas amarillas', exp: true, better: 'low' },
  { theme: 'Disciplina', key: 'fouls_exp', label: 'Faltas*', kind: 'abs', title: 'Faltas cometidas', exp: true, better: 'low' },
  { theme: 'Disciplina', key: 'fouls_exp_p90', label: 'Faltas por 90 min*', kind: 'rate', important: true, title: 'Faltas cometidas por 90 min', digits: 2, exp: true, better: 'low' },
  {
    theme: 'Disciplina',
    key: 'penalties_conceded_exp',
    label: 'Penales cometidos*',
    kind: 'abs',
    title: 'Estimación de penales cometidos según avisos del juego. Dato sin confirmar.',
    exp: true,
    better: 'low',
  },
  { theme: 'Disciplina', key: 'fouls_won_exp', label: 'Faltas recibidas*', kind: 'abs', title: 'Faltas que le hicieron', exp: true },
  { theme: 'Disciplina', key: 'offsides_exp', label: 'Fuera de juego*', kind: 'abs', title: 'Veces en fuera de juego (tiende a contar de menos)', exp: true, better: 'low' },
  // --- Más contadores (020): solo desde el menú "Datos". Se suman en el navegador (addExtraCounters).
  { theme: 'Ataque', key: 'box_shots_exp', label: 'Tiros en área*', kind: 'abs', title: 'Tiros desde dentro del área', exp: true },
  { theme: 'Ataque', key: 'outside_shots_exp', label: 'Tiros de afuera*', kind: 'abs', title: 'Tiros desde fuera del área', exp: true },
  { theme: 'Ataque', key: 'weak_foot_goals_exp', label: 'Goles pierna mala*', kind: 'abs', title: 'Goles con la pierna mala', exp: true },
  { theme: 'Ataque', key: 'post_goals_exp', label: 'Goles tras palo*', kind: 'abs', title: 'Goles que entraron después de pegar en el palo', exp: true },
  { theme: 'Ataque', key: 'carries_exp', label: 'Conducciones*', kind: 'abs', title: 'Conducciones con el balón', exp: true },
  { theme: 'Ataque', key: 'beats_exp', label: 'Rivales superados*', pick: 'Rivales superados*', kind: 'abs', title: 'Veces que superó a un rival, con o sin filigrana', exp: true },
  { theme: 'Ataque', key: 'beats_exp_p90', label: 'Rivales superados por 90 min*', kind: 'rate', title: 'Rivales superados por 90 min', digits: 2, exp: true },
  { theme: 'Ataque', key: 'skill_beats_exp', label: 'Filigranas*', kind: 'abs', title: 'Veces que superó a un rival con una filigrana.', exp: true },
  { theme: 'Ataque', key: 'corners_taken_exp', label: 'Córners*', kind: 'abs', title: 'Córners lanzados', exp: true },
  // 024: verificados contra los datos oficiales el 2026-11-22 (docs/datos-ea.md).
  { theme: 'Ataque', key: 'outside_goals_exp', label: 'Goles de afuera*', kind: 'abs', title: 'Goles desde fuera del área', exp: true },
  { theme: 'Ataque', key: 'inside_goals_exp', label: 'Goles en el área*', kind: 'abs', title: 'Goles desde dentro del área (goles − goles de afuera)', exp: true },
  { theme: 'Ataque', key: 'first_time_goals_exp', label: 'Goles al primer toque*', kind: 'abs', title: 'Goles con remate al primer toque', exp: true },
  { theme: 'Pase', key: 'corner_assists_exp', label: 'Asist. de córner*', kind: 'abs', title: 'Asistencias desde un córner', exp: true },
  {
    theme: 'Pase',
    key: 'forward_share_pct_exp',
    label: '% de pases completados hacia adelante*',
    pick: '% de pases completados hacia adelante*',
    kind: 'rate',
    title: 'De los pases completados, qué parte fue hacia adelante (el resto, hacia atrás o a los lados)',
    digits: 1,
    exp: true,
  },
  // 025: pases por dirección (verificado: adelante + atrás + lados = pases completados)
  { theme: 'Pase', key: 'backward_passes_ok_exp', label: 'Pases hacia atrás*', kind: 'abs', title: 'Pases hacia atrás completados', exp: true },
  { theme: 'Pase', key: 'backward_pass_pct_exp', label: 'Pase hacia atrás %*', kind: 'rate', title: 'Pases hacia atrás completados ÷ intentados', digits: 1, exp: true },
  { theme: 'Pase', key: 'sideways_passes_ok_exp', label: 'Pases a los lados*', kind: 'abs', title: 'Pases hacia los lados completados', exp: true },
  { theme: 'Pase', key: 'sideways_pass_pct_exp', label: 'Pase a los lados %*', kind: 'rate', title: 'Pases hacia los lados completados ÷ intentados', digits: 1, exp: true },
  { theme: 'Ataque', key: 'carries_exp_p90', label: 'Conducciones por 90 min*', kind: 'rate', title: 'Conducciones con el balón por 90 min', digits: 2, exp: true },
  // 025: SIN CONFIRMAR con nuestros datos; el usuario los quiere ver igual. El título lo dice.
  {
    theme: 'Pase',
    key: 'bad_passes_exp',
    label: 'Malos pases* (sin confirmar)',
    kind: 'abs',
    title: 'Pases malos o arriesgados según la comunidad. SIN CONFIRMAR: no hay un dato oficial con qué comprobarlo.',
    exp: true,
    better: 'low',
  },
  {
    theme: 'Ataque',
    key: 'penalties_taken_exp',
    label: 'Penales tirados* (sin confirmar)',
    kind: 'abs',
    title: 'Estimación de penales tirados. Dato sin confirmar.',
    exp: true,
  },
  {
    theme: 'Ataque',
    key: 'penalty_goals_exp',
    label: 'Goles de penal* (sin confirmar)',
    kind: 'abs',
    title: 'Estimación de goles de penal. Dato sin confirmar.',
    exp: true,
  },
  {
    theme: 'Ataque',
    key: 'headed_goals_exp',
    label: 'Goles de cabeza* (sin confirmar)',
    kind: 'abs',
    title: 'Estimación de goles de cabeza. Dato sin confirmar.',
    exp: true,
  },
  { theme: 'Pase', key: 'short_pass_pct_exp', label: 'Pase corto %*', kind: 'rate', title: 'Porcentaje de pases cortos intentados que completó.', digits: 1, exp: true },
  { theme: 'Pase', key: 'medium_pass_pct_exp', label: 'Pase medio %*', kind: 'rate', title: 'Porcentaje de pases de media distancia intentados que completó.', digits: 1, exp: true },
  { theme: 'Pase', key: 'long_pass_pct_exp', label: 'Pase largo %*', kind: 'rate', title: 'Porcentaje de pases largos intentados que completó.', digits: 1, exp: true },
  { theme: 'Pase', key: 'first_time_passes_exp', label: 'Primer toque*', kind: 'abs', title: 'Pases al primer toque', exp: true },
  { theme: 'Pase', key: 'switches_exp', label: 'Cambios de frente*', kind: 'abs', title: 'Cambios de frente', exp: true },
  { theme: 'Pase', key: 'flair_passes_exp', label: 'Pases de lujo*', kind: 'abs', title: 'Pases de lujo (taco, rabona…)', exp: true },
  { theme: 'Pase', key: 'through_ball_assists_exp', label: 'Asist. filtradas*', kind: 'abs', title: 'Asistencias con pase filtrado', exp: true },
  { theme: 'Pase', key: 'offside_passes_exp', label: 'Pases a fuera de juego*', kind: 'abs', title: 'Pases a un compañero en fuera de juego', exp: true, better: 'low' },
  // Los datos de "Con el balón" que faltaban en el ranking.
  { theme: 'Pase', key: 'pass_attempts', label: 'Pases intentados', kind: 'abs', title: 'Pases intentados (completados + fallados)' },
  {
    theme: 'Pase',
    key: 'should_have_passed_exp',
    label: 'Avisos «debió pasar a otro»*',
    pick: 'Avisos «debió pasar a otro»*',
    kind: 'abs',
    title: 'Avisos del juego de "debió pasar a otro": después de un pase, había un compañero en mejor posición. No mide quedarse con el balón.',
    exp: true,
    better: 'low',
  },
  {
    theme: 'Pase',
    key: 'should_have_passed_pct_exp',
    label: '% de pases con aviso «debió pasar a otro»*',
    pick: '% de pases con aviso «debió pasar a otro»*',
    kind: 'rate',
    title: 'Avisos de "debió pasar a otro" por cada 100 pases intentados (solo partidos con este dato)',
    digits: 1,
    exp: true,
    better: 'low',
  },
  ...[
    ['fb_use_the_ball_exp', 'abs', '', 'en total'],
    ['use_the_ball_p90_exp', 'rate', ' por 90 min', 'por 90 min'],
    ['use_the_ball_touch_exp', 'rate', ' /100 toques', 'por cada 100 veces que tiene el balón (pases completados + conducciones)'],
  ].map(([key, kind, suf, how]) => ({
    theme: 'Pase',
    key,
    kind,
    exp: true,
    better: 'low',
    digits: kind === 'rate' ? 2 : undefined,
    label: `Amarra y la pierde${suf}*`,
    title: `Avisos de EA, ${how}, que parecen indicar pérdidas al retener el balón. Falta comprobar en el juego qué jugadas los activan. Este dato cuenta en «Cuida el balón*».`,
  })),
  { theme: 'Defensa', key: 'standing_tackles_exp', label: 'Entradas de pie*', kind: 'abs', title: 'Entradas de pie ganadas', exp: true },
  { theme: 'Defensa', key: 'sliding_tackles_exp', label: 'Barridas*', kind: 'abs', title: 'Entradas con barrida ganadas', exp: true },
  // Sin "Entradas limpias*" (164 = entradas ganadas) ni "Entradas peligrosas*" (163 =
  // parte de las entradas perdidas, sin significado confirmado). Siguen en la base.
  { theme: 'Defensa', key: 'aerial_won_att_exp', label: 'Aéreos en ataque*', kind: 'abs', title: 'Duelos aéreos ganados atacando', exp: true },
  { theme: 'Defensa', key: 'aerial_won_def_exp', label: 'Aéreos en defensa*', kind: 'abs', title: 'Duelos aéreos ganados defendiendo', exp: true },
  { theme: 'Defensa', key: 'dispossessed_exp', label: 'Balones quitados*', kind: 'abs', title: 'Veces que le quitó el balón al rival', exp: true },
  { theme: 'Defensa', key: 'dispossessed_exp_p90', label: 'Balones quitados por 90 min*', kind: 'rate', title: 'Balones quitados al rival por 90 min', digits: 2, exp: true },
  { theme: 'Defensa', key: 'crosses_blocked_exp', label: 'Centros bloqueados*', kind: 'abs', title: 'Centros bloqueados', exp: true },
  { theme: 'Defensa', key: 'corners_conceded_exp', label: 'Córners concedidos*', kind: 'abs', title: 'Córners concedidos', exp: true, better: 'low' },
  {
    theme: 'Defensa',
    key: 'out_of_position_severe_exp',
    label: 'Muy fuera de posición*',
    kind: 'abs',
    title: 'Avisos del juego de "fuera de posición" en los dos niveles más graves',
    exp: true,
    better: 'low',
  },
  // --- Arquero: tipos de atajada (oficiales de EA)
  { theme: 'Arquero', key: 'reflex_saves', label: 'At. reflejo', kind: 'abs', title: 'Atajadas de reflejo' },
  { theme: 'Arquero', key: 'ball_dive_saves', label: 'At. estirada', kind: 'abs', title: 'Atajadas en estirada' },
  { theme: 'Arquero', key: 'parry_saves', label: 'At. desviadas', kind: 'abs', title: 'Atajadas desviando el balón' },
  { theme: 'Arquero', key: 'punch_saves', label: 'At. puños', kind: 'abs', title: 'Atajadas con los puños' },
  { theme: 'Arquero', key: 'cross_saves', label: 'At. centros', kind: 'abs', title: 'Centros atajados' },
  { theme: 'Arquero', key: 'good_direction_saves', label: 'At. buena dirección', kind: 'abs', title: 'Atajadas que dejan el balón en buena dirección' },
  // --- Equipo y contexto
  { theme: 'Equipo y contexto', key: 'minutes_played', label: 'Min.', kind: 'abs', title: 'Minutos jugados (tiempo de juego)' },
  { theme: 'Equipo y contexto', key: 'goal_diff', label: 'Dif. goles', kind: 'abs', title: 'Goles a favor menos en contra en los partidos que jugó', render: (r) => fmtSigned(r.goal_diff) },
  { theme: 'Equipo y contexto', key: 'attendance_pct', label: 'Presencia %', kind: 'rate', title: 'Partidos jugados / partidos del club en el rango filtrado', digits: 1 },
  { theme: 'Equipo y contexto', key: 'form_rating', label: 'Calificación media de los últimos 5 partidos', kind: 'rate', title: 'Calificación media de sus últimos 5 partidos', digits: 2 },
  { theme: 'Equipo y contexto', key: 'rating_stddev', label: 'Variación de la calificación', kind: 'rate', title: 'Un valor bajo indica calificaciones más parecidas.', digits: 2, better: 'low' },
  {
    theme: 'Equipo y contexto',
    key: 'avg_opponent_skill',
    label: 'Nivel medio del rival',
    pick: 'Nivel medio del rival',
    kind: 'rate',
    title: 'Promedio de los puntos de nivel de los rivales que enfrentó',
    better: null,
  },
  {
    theme: 'Equipo y contexto',
    key: 'avg_skill_gap',
    label: 'Diferencia media de nivel con el rival',
    pick: 'Diferencia media de nivel con el rival',
    kind: 'rate',
    title: 'Nivel del rival menos el de nuestro club en cada partido que jugó, en promedio. Positivo: rivales superiores.',
    better: null,
    render: (r) => fmtSigned(r.avg_skill_gap),
  },
  { theme: 'Equipo y contexto', key: 'avg_team_size', label: 'Jugadores del club por partido', kind: 'rate', title: 'Jugadores del club en cancha, en promedio', digits: 1, better: null },
  { theme: 'Equipo y contexto', key: 'incomplete_matches', label: 'Abandonos', kind: 'abs', title: 'Partidos abandonados o cortados antes de tiempo', better: null },
];

/** Celda "Media (EA)": por arquetipo si hay datos por partido; si no, la única media de EA. */
function archLevelsCell(r) {
  const list = r.arch_levels ?? state.archLevels?.get(r.person_id);
  if (!list?.some((a) => a.ovr != null)) return fmtNum(r.pro_overall);
  return el(
    'span',
    { class: 'arch-levels' },
    list.map((a, i) => el('span', { class: i ? 'muted' : null, title: archLevelTitle(a) }, archLevelText(a))),
  );
}

/**
 * Lo que se muestra: lo básico, y los datos importantes y los agregados a mano que pasan
 * los filtros de "Datos". Los filtros también se aplican a lo
 * agregado; lo que ocultan sigue agregado y vuelve al activar el filtro.
 */
function visibleColumns() {
  return RANKING_COLUMNS.filter((c) => c.kind === 'base' || ((c.important || isAdded(c)) && passesKinds(c)));
}

function setAddedCols(keys) {
  state.addedCols = [...new Set(keys)].filter((k) => RANKING_COLUMNS.some((c) => c.key === k));
  prefs.save({ addedCols: state.addedCols });
  if (!visibleColumns().some((c) => c.key === state.sort.key)) state.sort = { key: 'avg_rating', dir: -1 };
  renderRanking();
}

/**
 * Menú "Datos": los que no están en la tabla, plegados por tema o filtrados por la búsqueda.
 * Lo agregado se recuerda en este navegador.
 */
const openThemes = new Set();
function renderColumnPicker() {
  const shown = new Set(visibleColumns().map((c) => c.key));
  // Lo agregado no se ofrece de nuevo aunque un filtro lo oculte.
  const rest = RANKING_COLUMNS.filter((c) => c.kind !== 'base' && !shown.has(c.key) && !isAdded(c) && passesKinds(c));
  const query = plain($('#col-picker-search').value.trim());
  const found = query ? rest.filter((c) => plain(`${metricOptionLabel(c)} ${c.theme}`).includes(query)) : rest;
  const themes = [...new Set(found.map((c) => c.theme))];
  const hiddenAdded = RANKING_COLUMNS.filter((c) => isAdded(c) && !passesKinds(c));
  const added = RANKING_COLUMNS.filter((c) => isAdded(c) && passesKinds(c));
  const filtered = !state.showExp || Object.values(state.colKinds).includes(false);
  $('#col-picker-count').textContent = [state.addedCols.length ? `+${state.addedCols.length}` : '', filtered ? 'filtrados' : ''].filter(Boolean).join(' · ');
  const body = $('#col-picker-body');
  const active = document.activeElement;
  const visibleItems = () => [...body.querySelectorAll('.picker-item')].filter((item) => item.checkVisibility());
  const previousItems = visibleItems();
  const activeIndex = previousItems.findIndex((item) => item === active);
  body.replaceChildren(
    ...[
      hiddenAdded.length
        ? el(
            'details',
            { class: 'picker-hidden small' },
            el('summary', {}, `${hiddenAdded.length} ${hiddenAdded.length === 1 ? 'dato oculto' : 'datos ocultos'} por los filtros`),
            el('p', {}, `${hiddenAdded.map((c) => c.label).join(', ')}. Vuelven al activar los botones de arriba.`),
          )
        : null,
      added.length && !query
        ? el(
            'div',
            { class: 'picker-group' },
            el('p', { class: 'picker-title' }, 'Añadidos'),
            added.map((c) =>
              el(
                'button',
                { type: 'button', class: 'picker-item picker-added', 'aria-label': `Quitar ${metricOptionLabel(c)}`, onclick: () => setAddedCols(state.addedCols.filter((k) => k !== c.key)) },
                el('span', { class: 'picker-add', 'aria-hidden': 'true' }, '×'),
                el('span', { class: 'picker-name' }, metricOptionLabel(c)),
              ),
            ),
          )
        : null,
      found.length ? null : el('p', { class: 'muted small' }, query && rest.length ? 'Ningún dato coincide con la búsqueda.' : 'No hay más datos para agregar con los filtros actuales.'),
      ...themes.map((theme) =>
        el(
          'details',
          {
            class: 'picker-group picker-theme',
            open: query || openThemes.has(theme) ? true : null,
            ontoggle: (event) => {
              if (query) return;
              if (event.target.open) openThemes.add(theme);
              else openThemes.delete(theme);
            },
          },
          el('summary', { class: 'picker-title' }, theme, el('span', { class: 'picker-count' }, fmtNum(found.filter((c) => c.theme === theme).length))),
          found
            .filter((c) => c.theme === theme)
            .map((c) => {
              const name = metricOptionLabel(c);
              return el(
                'div',
                { class: `picker-option${c.exp ? ' exp' : ''}` },
                el(
                  'button',
                  { type: 'button', class: 'picker-item', onclick: () => setAddedCols([...state.addedCols, c.key]) },
                  el('span', { class: 'picker-add', 'aria-hidden': 'true' }, '+'),
                  el('span', { class: 'picker-name' }, name),
                ),
                el(
                  'details',
                  { class: 'picker-help' },
                  el('summary', { 'aria-label': `Explicación de ${name}` }, el('span', { 'aria-hidden': 'true' }, 'i')),
                  el('p', {}, c.title, c.exp ? ` ${EXP_NOTE}.` : ' Dato oficial.'),
                ),
              );
            }),
        ),
      ),
      state.addedCols.length ? el('button', { type: 'button', class: 'link-btn', onclick: () => setAddedCols([]) }, 'Quitar todos los datos añadidos') : null,
    ].filter(Boolean),
  );
  if (active && !active.isConnected && $('#col-picker').open) {
    const items = visibleItems();
    const next = items[Math.min(Math.max(activeIndex, 0), items.length - 1)] ?? $('#col-picker > summary');
    /** @type {HTMLElement} */ (next).focus();
  }
}

function positionShares(personId, fallback, compact = false) {
  const list = state.positions.get(personId);
  if (!list?.length) return posBadge(fallback) ?? '—';
  // En escritorio, todas las posiciones jugadas, aunque sean pocos
  // minutos. En la tarjeta del celular (compact), solo las 2 principales con 10 %+ y un "+N"
  // que avisa de las demás (todas se ven al abrir el detalle del jugador).
  const pct = (p) => (p.pct > 0 && p.pct < 1 ? '<1' : String(Math.round(p.pct)));
  const title = list.map((p) => `${POS_LABEL[p.pos] ?? 'Posición sin identificar'} ${pct(p)} %`).join(' · ');
  const shown = compact ? list.filter((p, i) => i === 0 || p.pct >= 10).slice(0, 2) : list;
  const hidden = list.length - shown.length;
  return el(
    'span',
    { class: 'pos-shares', title: `Minutos por posición: ${title}` },
    shown.map((p) =>
      el(
        'span',
        { class: `badge pos-${p.pos}` },
        el('span', { class: list.length > 1 || compact ? 'pos-short-always' : 'pos-long' }, list.length > 1 || compact ? POS_SHORT[p.pos] : POS_LABEL[p.pos]),
        list.length > 1 ? el('span', { class: 'pos-pct' }, ` ${pct(p)}%`) : null,
        list.length > 1 || compact ? null : el('span', { class: 'pos-short' }, POS_SHORT[p.pos]),
      ),
    ),
    hidden > 0
      ? el(
          'span',
          {
            class: 'badge',
            title: `También: ${list
              .slice(shown.length)
              .map((p) => `${POS_LABEL[p.pos] ?? 'Posición sin identificar'} ${pct(p)} %`)
              .join(' · ')}`,
          },
          `+${hidden}`,
        )
      : null,
  );
}

/** Botones "Datos": totales, proporciones, oficiales y experimentales. */
function bindDataKinds() {
  $('#col-picker-search').addEventListener('input', renderColumnPicker);
  const sync = () => {
    for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#data-kinds [data-kind]'))) {
      const k = b.dataset.kind;
      b.setAttribute('aria-pressed', String(k === 'exp' ? state.showExp : state.colKinds[k]));
    }
  };
  for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#data-kinds [data-kind]'))) {
    b.addEventListener('click', () => {
      const k = b.dataset.kind;
      if (k === 'exp') {
        $('#show-exp').checked = !state.showExp;
        $('#show-exp').dispatchEvent(new Event('change'));
      } else {
        state.colKinds = { ...state.colKinds, [k]: !state.colKinds[k] };
        prefs.save({ colKinds: state.colKinds });
        if (!visibleColumns().some((c) => c.key === state.sort.key)) state.sort = { key: 'avg_rating', dir: -1 };
        renderRanking();
      }
      sync();
    });
  }
  sync();
  return sync;
}

function sortRows(rows) {
  const { key, dir } = state.sort;
  const col = RANKING_COLUMNS.find((c) => c.key === key);
  return [...rows].sort((a, b) => {
    const va = a[key],
      vb = b[key];
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // nulos siempre al final
    if (vb == null) return -1;
    const cmp = col?.text ? String(va).localeCompare(String(vb), 'es') : Number(va) - Number(vb);
    return cmp * dir;
  });
}

function renderPodium(rows) {
  const col = RANKING_COLUMNS.find((c) => c.key === state.sort.key);
  const box = $('#podium');
  const ordered = col
    ? bestFirst(
        rows.filter((r) => r.matches >= Math.max(state.minMatches, PODIUM_MIN_MATCHES)),
        col,
      )
    : null;
  if (!ordered) {
    box.replaceChildren();
    return;
  }
  if (ordered.length < 3) {
    // Mensaje claro en vez de un hueco: dice cuándo aparece el podio.
    box.replaceChildren(
      el(
        'div',
        { class: 'podium-empty' },
        el('strong', {}, 'El podio aparece cuando haya 3 jugadores con al menos 3 partidos.'),
        el('span', { class: 'muted' }, ` Ahora ${ordered.length === 1 ? 'hay 1' : `hay ${ordered.length}`}.`),
      ),
    );
    return;
  }
  const places = placesOf(ordered, col);
  // Si más de 3 comparten el primer puesto, el podio no distingue a nadie: no se muestra.
  if (ordered.filter((r) => places.get(r.person_id) === 1).length > 3) {
    box.replaceChildren();
    return;
  }
  const top = ordered.slice(0, 3);
  // p1/p2/p3 = lugar en el podio (diseño); m1/m2/m3 = medalla según el puesto (con empates).
  box.replaceChildren(
    ...top.map((r, i) =>
      el(
        'div',
        { class: `podium-card p${i + 1} m${places.get(r.person_id)}`, ...onActivate(() => openPerson(r.person_id)), 'aria-label': `${places.get(r.person_id)}º ${r.person_name}` },
        el('div', { class: 'medal' }, String(places.get(r.person_id))),
        el('div', { class: 'name' }, r.person_name),
        el('div', { class: 'metric' }, col.render ? col.render(r) : fmtNum(r[col.key], col.digits ?? 0)),
        el('div', { class: 'metric-label' }, col.title ?? col.label),
        el('div', { class: 'muted small' }, `${r.matches} PJ`),
      ),
    ),
  );
}

/** Posición y arquetipo elegidos en Ranking; null si no hay filtro o no llegaron los datos por partido. */
function activeRankRole() {
  const { position, archetype } = state.rankRole;
  return (position || archetype) && !state.timelineFailed ? state.rankRole : null;
}

/**
 * Jugadores de Ranking, ya ordenados y con el mínimo de partidos. Con posición o arquetipo,
 * los datos se recalculan solo con los partidos jugados así (la base no los separa).
 */
function rankingRows() {
  const role = activeRankRole();
  let rows = state.ranking;
  if (role) {
    const timeline = filterByRole(state.timeline, role);
    const all = new Map(state.ranking.map((r) => [r.person_id, r]));
    const levels = archLevelsByPerson(timeline);
    const trend = trendByPerson(timeline);
    rows = addExtraCounters(personStats(timeline, state.ranking[0]?.club_matches ?? 0), timeline, api.EXTRA_COUNTERS).map((r) =>
      deriveRow({ ...r, pro_overall: all.get(r.person_id)?.pro_overall ?? null, arch_levels: levels.get(r.person_id), trend: trend.get(r.person_id) }),
    );
  }
  return sortRows(rows.filter((r) => r.matches >= state.minMatches));
}

/** Botones de posición y arquetipo. Solo se ofrecen los arquetipos jugados en la posición elegida. */
function renderRankRole() {
  const role = activeRankRole();
  const { position, archetype } = state.rankRole;
  const ids = archetypeOptions(state.timeline, position);
  // Si otro filtro (fechas, tipo, club) deja sin partidos el arquetipo elegido, sigue a la vista.
  if (archetype && !ids.includes(archetype)) ids.push(archetype);
  function buttons(group, key, selected, options) {
    const focused = group.contains(document.activeElement);
    group.replaceChildren(
      ...options.map(([value, label]) =>
        el(
          'button',
          {
            type: 'button',
            'aria-label': label,
            'aria-pressed': String((state.timelineFailed ? '' : selected) === value),
            disabled: state.timelineFailed,
            onclick: () => setRankRole({ [key]: value }),
          },
          label,
        ),
      ),
    );
    if (focused) group.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  buttons($('#rank-position'), 'position', position, [['', 'Todas'], ...Object.entries(POS_LABEL)]);
  buttons($('#rank-archetype'), 'archetype', archetype, [['', 'Todos'], ...ids.map((id) => [id, archetypeName(id)])]);
  const games = role ? new Set(filterByRole(state.timeline, role).map((t) => t.match_id)).size : 0;
  $('#rank-role-note').textContent = state.timelineFailed
    ? 'No se pudieron cargar los datos por partido para filtrar.'
    : role && !games
      ? 'Nadie jugó así con los filtros actuales.'
      : role
        ? `Solo cuentan los partidos jugados así: ${games}. El detalle de cada jugador incluye todos.`
        : '';
}

function setRankRole(patch) {
  const next = { ...state.rankRole, ...patch };
  // Al cambiar de posición, un arquetipo que nadie usó en ella dejaría la tabla vacía.
  if ('position' in patch && next.archetype && !archetypeOptions(state.timeline, next.position).includes(next.archetype)) next.archetype = '';
  state.rankRole = next;
  renderRanking();
}

/** Por qué el ranking está vacío y, si hay filtros en uso, el botón para quitarlos. */
function rankingEmpty() {
  const noType = !document.querySelector('input[name="type"]:checked');
  const reason = noType
    ? 'Elige al menos un tipo de partido.'
    : state.ranking.length && state.minMatches > 1
      ? `Nadie llega a ${state.minMatches} partidos con estos filtros.`
      : 'No hay partidos con estos filtros.';
  return [reason, activeFilters().length || activeRankRole() ? [' ', el('button', { type: 'button', class: 'link-btn', onclick: resetFilters }, 'Restablecer filtros')] : null];
}

function renderRanking() {
  renderRankRole();
  updateFiltersSummary();
  const table = $('#ranking-table');
  const columns = visibleColumns();
  // Si un filtro ocultó la columna por la que se ordenaba, vuelve al orden por defecto.
  if (!columns.some((c) => c.key === state.sort.key)) state.sort = { key: 'avg_rating', dir: -1 };
  const head = el(
    'tr',
    {},
    el('th', { scope: 'col', class: 'rank' }, '#'),
    columns.map((c) => {
      const active = state.sort.key === c.key;
      return el(
        'th',
        {
          class: cellClass(c),
          scope: 'col',
          title: c.title,
          'aria-sort': active ? (state.sort.dir === 1 ? 'ascending' : 'descending') : null,
        },
        el(
          'button',
          {
            type: 'button',
            onclick: () => {
              state.sort = active ? { key: c.key, dir: -state.sort.dir } : { key: c.key, dir: c.text ? 1 : -1 };
              renderRanking();
            },
          },
          c.label + (active ? (state.sort.dir === 1 ? ' ▲' : ' ▼') : ''),
        ),
        // Los datos agregados a mano se pueden quitar desde su encabezado.
        isAdded(c)
          ? el(
              'button',
              {
                type: 'button',
                class: 'col-remove',
                title: `Quitar "${c.label}" de la tabla`,
                'aria-label': `Quitar ${c.label}`,
                onclick: () => setAddedCols(state.addedCols.filter((k) => k !== c.key)),
              },
              '×',
            )
          : null,
      );
    }),
  );
  renderColumnPicker();

  const rows = rankingRows();
  renderPodium(rows);
  // El puesto (#) es siempre de mejor a peor en ese dato, aunque la tabla esté
  // ordenada al revés: así el peor nunca aparece como "1". Sin mérito, sin puesto.
  const sortCol = RANKING_COLUMNS.find((c) => c.key === state.sort.key);
  const best = sortCol ? bestFirst(rows, sortCol) : null;
  const place = best ? placesOf(best, sortCol) : new Map();
  const low = (r) => (r.matches < PODIUM_MIN_MATCHES ? 'low-sample' : '');
  const lowTitle = (r) => (r.matches < PODIUM_MIN_MATCHES ? `Solo ${r.matches} PJ: sus números todavía pueden ser casualidad` : null);
  const body = rows.length
    ? rows.map((r) =>
        el(
          'tr',
          { class: `clickable ${low(r)}`.trim(), title: lowTitle(r), ...onActivate(() => openPerson(r.person_id)) },
          el('td', { class: 'rank' }, place.has(r.person_id) ? String(place.get(r.person_id)) : '—'),
          columns.map((c) =>
            el(
              'td',
              { class: cellClass(c, c.key === state.sort.key && !c.text ? 'sorted' : '') },
              c.render ? c.render(r) : fmtNum(r[c.key], c.digits ?? 0),
              c.key === 'avg_rating' ? sparkline(r.trend ?? state.trend.get(r.person_id)) : null,
            ),
          ),
        ),
      )
    : [el('tr', {}, el('td', { class: 'empty', colspan: columns.length + 1 }, el('span', { class: 'empty-msg' }, rankingEmpty())))];
  // La columna "#" va primero y es la fija; el nombre queda justo después.
  table.replaceChildren(el('thead', {}, head), el('tbody', {}, body));

  // Gráficas del ranking (se dibujan al ancho real; ocultas no tienen ancho).
  if (state.view === 'ranking') {
    renderScatter(rows);
    renderHeatmap(rows);
  }

  // Selector "Ordenar por" (solo celular): mismas columnas que la tabla, sin las de texto.
  const sel = $('#sort-select');
  sel.replaceChildren(
    ...groupedOptions(
      columns.filter((c) => !c.text),
      metricOptionLabel,
    ),
  );
  sel.value = state.sort.key;
  sel.onchange = () => {
    const c = RANKING_COLUMNS.find((x) => x.key === sel.value);
    state.sort = { key: c.key, dir: betterOf(c) === 'low' ? 1 : -1 };
    renderRanking();
  };

  // En el celular, tarjetas en vez de la tabla ancha (el CSS muestra una u otra).
  const cardKeys = [
    ['avg_rating', 'Calif.', 2],
    ['goal_contributions', 'G+A', 0],
    ['mom_pct', '% MVP en sus partidos', 0],
    ['matches', 'PJ', 0],
  ];
  // Además de los fijos, el dato por el que se ordena y los añadidos a mano.
  const extras = columns.filter((c) => !c.text && (c === sortCol || isAdded(c)) && !cardKeys.some(([k]) => k === c.key));
  $('#ranking-cards').replaceChildren(
    ...(rows.length
      ? rows.map((r) =>
          el(
            'button',
            { type: 'button', class: `rank-card ${low(r)}`.trim(), title: lowTitle(r), onclick: () => openPerson(r.person_id) },
            el(
              'div',
              { class: 'rank-card-head' },
              el('span', { class: 'place' }, place.has(r.person_id) ? String(place.get(r.person_id)) : '—'),
              avatar(r.person_name),
              el('span', { class: 'person' }, r.person_name),
              positionShares(r.person_id, r.main_position, true),
              sparkline(r.trend ?? state.trend.get(r.person_id)),
            ),
            el(
              'div',
              { class: 'rank-card-stats' },
              cardKeys.map(([k, label, d]) => el('div', { class: k === state.sort.key ? 'sorted' : null }, el('div', { class: 'v' }, fmtNum(r[k], Number(d))), el('div', { class: 'l' }, label))),
              extras.map((c) =>
                el('div', { class: c === sortCol ? 'sorted' : null }, el('div', { class: 'v' }, c.render ? c.render(r) : fmtNum(r[c.key], c.digits ?? 0)), el('div', { class: 'l' }, c.label)),
              ),
            ),
          ),
        )
      : [el('p', { class: 'muted', style: 'padding: 12px' }, rankingEmpty())]),
  );
}

/**
 * Goles de jugadores humanos vs. goles de la IA en los partidos capturados (con los
 * filtros actuales). Los abandonos no cuentan: su marcador lo asigna EA.
 */
function goalSplitTile() {
  // #141: va en "Temporada actual", así que cuenta solo los partidos de la temporada en curso
  // (los capturados con los tipos de partido elegidos). Si el período elegido recorta la
  // temporada (por "Desde", "Hasta" o "Últimos N"), lo dice en vez de mostrar una cifra parcial
  // como si fuera toda. Sin temporada en curso conocida no hay cifra.
  const label = 'Goles: jugadores / IA';
  const current = (state.seasons ?? []).find((s) => s.ended_at == null);
  if (!current) {
    const t = tile(label, '—');
    t.title = 'No se pudo identificar la temporada en curso';
    return t;
  }
  const start = Date.parse(current.started_at);
  const { from, to } = readFilters();
  const partial = (from != null && Date.parse(from) > start) || to != null;
  const by = new Map();
  for (const r of state.timeline) {
    if (r.incomplete) continue;
    if (Date.parse(r.played_at) < start) continue;
    if (!by.has(r.match_id)) by.set(r.match_id, { team: r.goals_for ?? 0, human: 0 });
    by.get(r.match_id).human += r.goals ?? 0;
  }
  let human = 0,
    ai = 0;
  for (const m of by.values()) {
    human += m.human;
    ai += Math.max(0, m.team - m.human);
  }
  const t = tile(partial ? `${label} (período elegido)` : label, by.size ? `${human} / ${ai}` : '—');
  t.title = `Goles de jugadores humanos y estimación de goles de la IA por diferencia. Usa partidos completos de la temporada ${current.season_no} con los filtros actuales.`;
  return t;
}

/** Mini línea con las últimas 5 calificaciones (más vieja a la izquierda). */
function sparkline(values) {
  const v = (values ?? []).slice(-5);
  if (v.length < 2) return null;
  const W = 52,
    H = 16,
    min = Math.min(...v, 5),
    max = Math.max(...v, 8);
  const x = (i) => (i * (W - 4)) / (v.length - 1) + 2;
  const y = (n) => H - 2 - ((n - min) / (max - min || 1)) * (H - 4);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'spark', role: 'img', 'aria-label': `Últimas calificaciones: ${v.map((n) => fmtNum(n, 1)).join(', ')}` });
  s.append(svg('polyline', { points: v.map((n, i) => `${x(i)},${y(n)}`).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  s.append(svg('circle', { cx: x(v.length - 1), cy: y(v.at(-1)), r: 2.5, fill: 'currentColor' }));
  const t = document.createElementNS(SVG_NS, 'title');
  t.textContent = `Últimas calificaciones: ${v.map((n) => fmtNum(n, 1)).join(' → ')}`;
  s.prepend(t);
  return s;
}

/** Índice relativo: valor + flecha y color. 100 = promedio del grupo. */
function idxCell(v, extraClass = '', group = 'position') {
  if (v == null) return el('td', { class: `muted ${extraClass}`.trim() }, '—');
  const n = Number(v);
  const dir = n >= 105 ? 'up' : n <= 95 ? 'down' : '';
  return el(
    'td',
    { class: extraClass || null, title: `${fmtNum(n, 1)} (100 = promedio ${roleReference(group)})` },
    el('span', { class: `idx ${dir}` }, fmtNum(n, 0), dir ? el('span', { class: 'arrow', 'aria-hidden': 'true' }, dir === 'up' ? '▲' : '▼') : null),
  );
}

const ROLE_COLUMNS = [
  { key: 'rating_idx', label: 'Calificación', title: 'Calificación media' },
  { key: 'ga90_idx', label: 'G+A por 90 min', title: 'Goles + asistencias por 90 min' },
  { key: 'pass_idx', label: 'Precisión de pase', title: 'Precisión de pase' },
  { key: 'tackles90_idx', label: 'Entradas ganadas por 90 min', title: 'Entradas ganadas por 90 min' },
  { key: 'save_idx', label: '% Atajadas', title: 'Solo arqueros: porcentaje de atajadas' },
  { key: 'interceptions90_idx_exp', label: 'Intercep. por 90 min*', title: 'Experimental: intercepciones por 90 min', exp: true },
];

async function renderRoles(filters, requestId) {
  const group = state.roleGroup;
  const [rows, detail] = filters.types.length ? await Promise.all([api.getRelativeStats(group, filters), api.getRelativeDetail(group, filters)]) : [[], []];
  if (requestId !== state.requestId) return;
  const cols = ROLE_COLUMNS.filter((c) => state.showExp || !c.exp);
  const { key, dir } = state.roleSort;
  const list = rows.filter((r) => r.matches >= state.minMatches).sort((a, b) => Number(a[key] == null) - Number(b[key] == null) || (Number(a[key]) - Number(b[key])) * dir);
  const byPerson = new Map();
  for (const d of detail) {
    if (!byPerson.has(d.person_id)) byPerson.set(d.person_id, []);
    byPerson.get(d.person_id).push(d);
  }

  const head = el(
    'tr',
    {},
    el('th', { scope: 'col', class: 'rank' }, '#'),
    el('th', { scope: 'col', class: 'left' }, 'Jugador'),
    el('th', { scope: 'col', class: 'left' }, group === 'archetype' ? 'Arquetipos jugados' : 'Posiciones jugadas'),
    el('th', { scope: 'col' }, 'PJ'),
    el('th', { scope: 'col' }, 'Min.'),
    cols.map((c) => {
      const active = key === c.key;
      return el(
        'th',
        { scope: 'col', title: `${c.title} frente al promedio ${roleReference(group)}`, class: c.exp ? 'exp' : null, 'aria-sort': active ? (dir === 1 ? 'ascending' : 'descending') : null },
        el(
          'button',
          {
            type: 'button',
            onclick: () => {
              state.roleSort = active ? { key: c.key, dir: -dir } : { key: c.key, dir: -1 };
              renderRoles(readFilters(), state.dataRequestId);
            },
          },
          c.label + (active ? (dir === 1 ? ' ▲' : ' ▼') : ''),
        ),
      );
    }),
  );
  const colspan = cols.length + 5;
  const body = el('tbody');
  if (!list.length) body.append(emptyRow(colspan));
  list.forEach((r, i) => {
    const roles = (r.roles ?? '').split(', ').filter(Boolean);
    const row = el(
      'tr',
      { class: 'clickable', 'aria-expanded': 'false' },
      el('td', { class: 'rank' }, String(i + 1)),
      el('td', { class: 'left' }, playerCell(r.person_name)),
      el('td', { class: 'left' }, group === 'position' ? roles.map((p) => [posBadge(p), ' ']) : roles.map((a) => [el('span', { class: 'badge', title: archetypeTitle(a) }, roleLabel(group, a)), ' '])),
      el('td', {}, fmtNum(r.matches)),
      el('td', {}, fmtNum(r.minutes)),
      cols.map((c) => idxCell(r[c.key], [c.exp ? 'exp' : '', c.key === key ? 'sorted' : ''].join(' ').trim(), group)),
    );
    const toggle = () => {
      const next = row.nextElementSibling;
      if (next?.classList.contains('role-detail')) {
        next.remove();
        row.setAttribute('aria-expanded', 'false');
        return;
      }
      row.setAttribute('aria-expanded', 'true');
      const parts = (byPerson.get(r.person_id) ?? []).sort((a, b) => b.seconds - a.seconds);
      row.after(
        el(
          'tr',
          { class: 'role-detail' },
          el(
            'td',
            { colspan },
            el(
              'table',
              { class: 'data' },
              el(
                'thead',
                {},
                el(
                  'tr',
                  {},
                  [
                    group === 'archetype' ? 'Arquetipo' : 'Posición',
                    'PJ',
                    'Calificación · jugador / promedio',
                    'G+A por 90 min · jugador / promedio',
                    'Precisión de pase · jugador / promedio',
                    'Entradas ganadas por 90 min · jugador / promedio',
                    'Actuaciones de referencia',
                  ].map((h, k) => el('th', { scope: 'col', class: k === 0 ? 'left' : null }, h)),
                ),
              ),
              el(
                'tbody',
                {},
                parts.map((d) =>
                  el(
                    'tr',
                    {},
                    el('td', { class: 'left' }, group === 'position' ? posBadge(d.group_key) : roleLabel(group, d.group_key)),
                    el('td', {}, fmtNum(d.matches)),
                    el('td', {}, `${fmtNum(d.rating, 2)} / ${fmtNum(d.group_rating, 2)}`),
                    el('td', {}, `${fmtNum(d.ga90, 2)} / ${fmtNum(d.group_ga90, 2)}`),
                    el('td', {}, `${fmtNum(d.pass_pct, 1)} / ${fmtNum(d.group_pass_pct, 1)}`),
                    el('td', {}, `${fmtNum(d.tackles90, 2)} / ${fmtNum(d.group_tackles90, 2)}`),
                    el('td', { title: 'Registros del club en el grupo de comparación. Con pocos, el promedio es menos confiable.' }, fmtNum(d.group_rows)),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    };
    Object.entries(onActivate(toggle)).forEach(([k, v]) => (k.startsWith('on') ? row.addEventListener(k.slice(2), v) : row.setAttribute(k, v)));
    body.append(row);
  });
  $('#roles-table').replaceChildren(el('thead', {}, head), body);
  renderRoleDots(list, group);
}

/**
 * Quién rota de posición y quién se queda fijo. "Con un compañero
 * en la suya" = en ese partido otro del club jugó su posición principal (se movió para acomodar).
 */
const ROTATION_MIN_PJ = 5;

const ROTATION_EFFECT_LABEL = { good: 'Mejora', bad: 'Empeora' };
const ROTATION_LEAN_LABEL = { good: 'Parece que mejora', bad: 'Parece que empeora' };

/** Selector "Cambiar de posición / Cambiar de arquetipo" (compartido por las dos tablas). */
function rotationKindSwitch(onChange) {
  const kind = state.rotFxKind ?? 'position';
  return el(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': 'Qué tipo de rotación' },
    Object.entries(ROTATION_KINDS).map(([k, v]) =>
      el(
        'button',
        {
          type: 'button',
          'aria-pressed': String(k === kind),
          onclick: () => {
            state.rotFxKind = k;
            onChange();
          },
        },
        v.tab,
      ),
    ),
  );
}

const rotationUnitsNote =
  'Los cambios son puntos de índice (por ejemplo, en tiros no son cantidades de disparos), donde 100 es el promedio de los demás en esa posición. La calificación usa puntos de la nota de EA. ± indica el margen de error. La señal se considera clara si alcanza dos veces su margen. * = dato experimental.';

/** Tabla de efectos (fija o en vivo) con su explicación. */
function rotationEffectsTable(list, intro, kind = 'position') {
  const parts = [...new Set(list.map((r) => r.part))];
  return el(
    'div',
    { class: 'rotation-effects' },
    intro ? el('p', { class: 'muted small' }, intro) : null,
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            [['Parte', 'left'], ['Dato', 'left'], [ROTATION_KINDS[kind].offShort], ['Efecto']].map(([h, c]) => el('th', { scope: 'col', class: c ?? null }, h)),
          ),
        ),
        el(
          'tbody',
          {},
          parts.flatMap((p) => {
            const list2 = list.filter((r) => r.part === p);
            return list2.map((r, i) =>
              el(
                'tr',
                {},
                i === 0 ? el('th', { scope: 'row', class: 'left', rowspan: String(list2.length) }, p) : null,
                el('td', { class: 'left wrap' }, r.item),
                el('td', {}, r.value),
                r.effect
                  ? el('td', { class: `rot-${r.effect}` }, ROTATION_EFFECT_LABEL[r.effect])
                  : r.lean
                    ? el('td', { class: `rot-lean-${r.lean}` }, ROTATION_LEAN_LABEL[r.lean], el('br'), el('span', { class: 'small muted' }, 'faltan partidos para confirmarlo'))
                    : el('td', { class: 'muted' }, `Sin cambio claro con estos partidos${r.note ? ` (${r.note})` : ''}`),
              ),
            );
          }),
        ),
      ),
    ),
  );
}

/** "Qué cambia al rotar" en vivo, con el selector equipo / jugador. */
function renderRotationEffects(box, people) {
  if (!box) return;
  const kind = state.rotFxKind ?? 'position',
    K = ROTATION_KINDS[kind];
  const offOf = (p) => (kind === 'archetype' ? p.archOff : p.off);
  const opts = [[null, 'Todo el equipo'], ...people.filter((p) => offOf(p).length > 0).map((p) => [p.id, p.name])];
  if (state.rotFxPerson != null && !opts.some(([id]) => id === state.rotFxPerson)) state.rotFxPerson = null;
  const sel = state.rotFxPerson ?? null;
  const res = rotationEffectsLive(sel, state.timeline, false, kind);
  const who = sel == null ? 'el equipo' : opts.find(([id]) => id === sel)[1];
  box.replaceChildren(
    rotationKindSwitch(() => renderRotationEffects(box, people)),
    el(
      'div',
      { class: 'segmented', role: 'group', 'aria-label': 'Ver los efectos de' },
      opts.map(([id, label]) =>
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(id === sel),
            onclick: () => {
              state.rotFxPerson = id;
              renderRotationEffects(box, people);
            },
          },
          label,
        ),
      ),
    ),
    res.rows
      ? rotationEffectsTable(
          res.rows,
          `${sel == null ? 'Todo el equipo' : who} · ${res.n} actuaciones de al menos 30 min en partidos completos, ${res.off} ${K.off}. Cada jugador se compara consigo mismo ${K.home} y ${K.off}. Se tiene en cuenta la diferencia de nivel con el rival y el número de jugadores del club. ${rotationUnitsNote}`,
          kind,
        )
      : el(
          'p',
          { class: 'muted small' },
          `Con estos filtros, ${who} tiene ${res.off} partido${res.off === 1 ? '' : 's'} de 30+ minutos ${K.off} y ${res.n - res.off} ${K.home}; hacen falta al menos ${res.minOff} de cada uno para medirlo.`,
        ),
  );
}

function renderRotation(table) {
  if (!table) return;
  const tl = (state.timeline ?? []).filter((t) => !t.incomplete && Number(t.seconds_played ?? 0) >= 1800 && t.position);
  const byMatch = new Map();
  for (const t of tl) {
    if (!byMatch.has(t.match_id)) byMatch.set(t.match_id, []);
    byMatch.get(t.match_id).push(t);
  }
  const byPerson = new Map();
  for (const t of tl) {
    if (!byPerson.has(t.person_id)) byPerson.set(t.person_id, []);
    byPerson.get(t.person_id).push(t);
  }
  const avgRating = (list) => {
    const v = list.filter((t) => t.rating != null).map((t) => Number(t.rating));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const { mainPos, mainArch } = mainPositionAndArchetype(tl);
  const rows = [...byPerson]
    .filter(([, list]) => list.length >= ROTATION_MIN_PJ)
    .map(([id, list]) => {
      const cnt = {},
        acnt = {};
      for (const t of list) {
        cnt[t.position] = (cnt[t.position] ?? 0) + 1;
        if (t.archetype_id != null) acnt[t.archetype_id] = (acnt[t.archetype_id] ?? 0) + 1;
      }
      const main = mainPos.get(id);
      const off = list.filter((t) => t.position !== main);
      // En su posición principal, con otro arquetipo que el habitual ahí.
      const archOff = list.filter((t) => isArchRotated(t, mainPos, mainArch));
      const archHome = list.filter((t) => t.position === main && !isArchRotated(t, mainPos, mainArch));
      // Arquetipos usados alguna vez en su posición principal (los demás se marcan "(fuera)").
      const archInMain = new Set(list.filter((t) => t.position === main && t.archetype_id != null).map((t) => String(t.archetype_id)));
      const forTeam = off.filter((t) => byMatch.get(t.match_id).some((o) => o.person_id !== id && o.position === main)).length;
      return {
        id,
        name: list[0].person_name,
        n: list.length,
        cnt,
        acnt,
        main,
        mainArch: mainArch.get(id),
        archInMain,
        off,
        archOff,
        forTeam,
        inMain: avgRating(archHome),
        outMain: avgRating(off),
        archRating: avgRating(archOff),
      };
    })
    .sort((a, b) => (b.off.length + b.archOff.length) / b.n - (a.off.length + a.archOff.length) / a.n || b.n - a.n);
  const showArch = rows.some((r) => r.archOff.length >= ROTATION_MIN_PJ);
  const head = el(
    'tr',
    {},
    [
      ['Jugador', 'left'],
      ['Posiciones', 'left'],
      [
        'Arquetipos',
        'left',
        'Partidos con cada arquetipo en cualquier posición, del más usado al menos usado. En negrita, el habitual en su posición principal; «(fuera)», uno que solo usó fuera de su posición principal. Como toda la tabla, cuenta los partidos completos en los que jugó al menos 30 minutos.',
      ],
      ['PJ'],
      ['Fuera de su posición', null, 'Partidos jugados fuera de su posición principal (la de más minutos)'],
      showArch && [
        'Otro arquetipo en su posición principal',
        null,
        'Partidos en su posición principal con un arquetipo distinto del habitual ahí (el de más minutos). Lo que usó en otras posiciones no cuenta aquí: está en «Fuera de su posición».',
      ],
      ['Calif. habitual', null, 'Calificación media de EA en su posición principal y con su arquetipo habitual'],
      ['Calif. fuera', null, 'Calificación media de EA cuando jugó fuera de su posición principal'],
      showArch && ['Calif. otro arquetipo', null, 'Calificación media de EA en su posición principal con otro arquetipo'],
    ]
      .filter(Boolean)
      .map(([h, cls, tip]) => el('th', { scope: 'col', class: cls ? `${cls}${tip ? ' has-tip' : ''}` : tip ? 'has-tip' : null, title: tip ?? null }, h)),
  );
  const body = rows.length
    ? rows.map((r) =>
        el(
          'tr',
          { class: r.off.length || r.archOff.length ? null : 'muted' },
          el('td', { class: 'left' }, playerCell(r.name)),
          el(
            'td',
            { class: 'left wrap' },
            Object.entries(r.cnt)
              .sort((a, b) => b[1] - a[1])
              .map(([p, k]) => [el('span', { title: `${k} PJ`, class: 'nowrap' }, posBadge(p), ` ${fmtNum((100 * k) / r.n, 0)} %`), ' ']),
          ),
          el(
            'td',
            { class: 'left small wrap' },
            Object.entries(r.acnt)
              .sort((a, b) => b[1] - a[1])
              .map(([a, k], i) => {
                const habitual = String(a) === String(r.mainArch);
                const onlyOut = !r.archInMain.has(String(a));
                const text = `${archetypeName(a)} ${fmtNum((100 * k) / r.n, 0)} %`;
                return [
                  i ? ' · ' : '',
                  el(
                    'span',
                    {
                      title: `${archetypeTitle(a)} · ${k} PJ${habitual ? ' · habitual en su posición principal' : ''}${onlyOut ? ' · solo lo usó fuera de su posición principal' : ''}`,
                    },
                    habitual ? el('strong', {}, text) : text,
                    onlyOut ? el('span', { class: 'muted' }, ' (fuera)') : null,
                  ),
                ];
              }),
          ),
          el('td', {}, fmtNum(r.n)),
          el(
            'td',
            { title: r.off.length ? `En ${r.forTeam} de esos partidos, otro compañero ocupó su posición.` : null },
            r.off.length ? `${fmtNum(r.off.length)} (${fmtNum((100 * r.off.length) / r.n, 0)} %)` : 'Nunca',
          ),
          showArch && el('td', {}, r.archOff.length ? `${fmtNum(r.archOff.length)} (${fmtNum((100 * r.archOff.length) / r.n, 0)} %)` : 'Nunca'),
          el('td', {}, fmtNum(r.inMain, 2)),
          el('td', {}, r.off.length ? fmtNum(r.outMain, 2) : '—'),
          showArch && el('td', {}, r.archOff.length ? fmtNum(r.archRating, 2) : '—'),
        ),
      )
    : [emptyRow(showArch ? 9 : 7)];
  table.replaceChildren(el('thead', {}, head), el('tbody', {}, body));
  renderRotationEffects($('#rotation-effects'), rows);
}

// El eje vertical se elige. En los datos donde menos
// es mejor (pase peor, pérdidas) el eje va invertido para que arriba siga siendo "bien".
// Botones como preguntas,
// una explicación por eje (qué mide, cómo se calcula, ejemplo con un jugador del gráfico) y
// el título del eje con la dirección. Los cálculos no cambian.
const BALL_Y = {
  danger: {
    label: 'Peligro por toque*',
    axis: '↑ más peligro por toque*',
    key: 'danger',
    unit: 'por 100 toques',
    outcome: 'genera más peligro por toque',
    invert: false,
    quads: ['Más de ambos*', 'Más peligro*', 'Más conducciones*', 'Menos de ambos*'],
    up: 'Arriba = crea más peligro que un jugador típico de su posición.',
    example: (v, t = 'un jugador típico de su posición') =>
      ballRel(
        v,
        `crea casi el mismo peligro por toque que ${t}`,
        (x) => `crea ${x} el peligro por toque de ${t}`,
        (p) => `crea ${p} menos de peligro por toque que ${t}`,
      ),
  },
  creation: {
    label: 'Creación por toque*',
    axis: '↑ más creación por toque*',
    key: 'creation',
    unit: 'por 100 toques',
    outcome: 'crea más jugadas por toque',
    invert: false,
    quads: ['Más de ambos*', 'Más creación*', 'Más conducciones*', 'Menos de ambos*'],
    up: 'Arriba = genera más acciones de creación por toque que un jugador típico de su posición.',
    example: (v, t = 'un jugador típico de su posición') =>
      ballRel(
        v,
        `genera casi las mismas acciones de creación por toque que ${t}`,
        (x) => `genera ${x} las acciones de creación por toque de ${t}`,
        (p) => `genera ${p} menos acciones de creación por toque que ${t}`,
      ),
  },
  worse: {
    label: '% de pases con aviso «debió pasar a otro»*',
    axis: '↑ menos avisos de pase*',
    key: 'worseIdx',
    unit: 'por 100 pases intentados',
    outcome: 'recibe más avisos «debió pasar a otro» por pase',
    invert: true,
    quads: ['↑ Cond. · ↓ Avisos*', '↓ Cond. · ↓ Avisos*', '↑ Cond. · ↑ Avisos*', '↓ Cond. · ↑ Avisos*'],
    up: 'Arriba = recibe menos avisos por pase que un jugador típico de su posición.',
    example: (v, t = 'un jugador típico de su posición') =>
      ballRel(
        v,
        `recibe casi la misma proporción de avisos por pase que ${t}`,
        (x) => `recibe ${x} la proporción de avisos por pase de ${t}`,
        (p) => `recibe ${p} menos avisos por pase que ${t}`,
      ),
  },
  loss: {
    label: 'Pérdidas por toque*',
    axis: '↑ menos pérdidas por toque*',
    key: 'lossIdx',
    unit: 'por 100 toques',
    outcome: 'pierde más balones por toque',
    invert: true,
    quads: ['↑ Cond. · ↓ Pérdidas*', '↓ Cond. · ↓ Pérdidas*', '↑ Cond. · ↑ Pérdidas*', '↓ Cond. · ↑ Pérdidas*'],
    up: 'Arriba = pierde menos balones que un jugador típico de su posición.',
    example: (v, t = 'un jugador típico de su posición') =>
      ballRel(
        v,
        `pierde casi los mismos balones que ${t}`,
        (x) => `pierde ${x} los balones de ${t}`,
        (p) => `pierde ${p} menos balones que ${t}`,
      ),
  },
};

const BALL_X = { label: 'Conducciones por pase completado*', unit: 'por 100 pases completados' };

const formatProfileRate = (value, axis) => (value == null ? '—' : `${fmtNum((axis.scale ?? 100) * value, 2)} ${axis.unit}`);

/** @param {{size?: (d: any) => number, extra?: (d: any) => string}} options */
function renderProfileScatter(box, data, X, Y, options = {}) {
  const { size, extra } = options;
  const yOf = (d) => d.rates[Y.key].index;
  const W = Math.max(280, widthOf(box, 300) - 36),
    mobile = W < 520; // − el relleno de .chart
  // En el celular, más alto para que los nombres tengan dónde apartarse.
  const H = Math.round(Math.min(420, Math.max(mobile ? 340 : 300, W * 0.62))),
    L = 40,
    R = mobile ? 12 : 24,
    T = 26,
    B = 40;
  // Escala logarítmica centrada en 100: el doble y la mitad quedan a la misma distancia.
  const lg = (v) => Math.log2(Math.min(3, Math.max(1 / 3, v / 100)));
  const span = Math.max(1, ...data.flatMap((d) => [Math.abs(lg(d.horizontal.index)), Math.abs(lg(yOf(d)))])) * 1.08;
  const sx = (v) => L + ((lg(v) + span) / (2 * span)) * (W - L - R);
  const sy = (v) => {
    const f = (lg(v) + span) / (2 * span);
    return T + (Y.invert ? f : 1 - f) * (H - T - B);
  };
  const s = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    class: 'pchart-svg ball-svg',
    role: 'group',
    'aria-label': `Eje horizontal, ${X.label}. Eje vertical, ${Y.label}. Ambas escalas tienen 100 como referencia.`,
  });
  // Cuadrantes y su nombre.
  s.append(svg('line', { x1: sx(100), x2: sx(100), y1: T, y2: H - B, class: 'grid-line strong' }), svg('line', { x1: L, x2: W - R, y1: sy(100), y2: sy(100), class: 'grid-line strong' }));
  // Cajas aproximadas de los textos ya puestos, para que los nombres no se monten encima en el celular.
  const placed = [];
  const reserve = (x, y, text, anchor, cw) => {
    const w = text.length * cw;
    const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    placed.push({ x0, x1: x0 + w, y0: y - 12, y1: y + 4 });
  };
  const hits = (b) => placed.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  const q = (x, y, text, anchor) => {
    reserve(x, y, text, anchor, 6);
    s.append(svgText(x, y, text, { class: 'quad-label', 'text-anchor': anchor }));
  };
  if (!mobile) {
    if (Y.quads) {
      q(W - R - 4, T + 12, Y.quads[0], 'end');
      q(L + 4, T + 12, Y.quads[1], 'start');
      q(W - R - 4, H - B - 6, Y.quads[2], 'end');
      q(L + 4, H - B - 6, Y.quads[3], 'start');
    }
    q(W - R - 4, sy(100) - 5, 'jugador típico (100)', 'end');
  }
  // Ejes.
  const ticks = [50, 100, 200].filter((v) => Math.abs(lg(v)) <= span);
  for (const v of ticks) {
    s.append(svgText(sx(v), H - B + 16, String(v), { class: 'axis', 'text-anchor': 'middle' }));
    s.append(svgText(L - 6, sy(v) + 4, String(v), { class: 'axis', 'text-anchor': 'end' }));
  }
  s.append(svgText((L + W - R) / 2, H - 6, `${X.label} →`, { class: 'axis', 'text-anchor': 'middle' }));
  s.append(svgText(12, (T + H - B) / 2, Y.axis, { class: 'axis axis-strong', 'text-anchor': 'middle', transform: `rotate(-90 12 ${(T + H - B) / 2})` }));
  // Puntos con color por jugador. Cuando hay un tercer dato, los puntos grandes se dibujan primero.
  const ordered = size ? [...data].sort((a, b) => size(b) - size(a)) : data;
  const maxSize = size ? size(ordered[0]) : 0;
  const dots = ordered.map((d) => ({ d, x: sx(d.horizontal.index), y: sy(yOf(d)), r: maxSize > 0 ? 5 + 8 * Math.sqrt(size(d) / maxSize) : 8 }));
  // Los círculos también ocupan lugar: ningún nombre se dibuja encima de otro punto.
  for (const o of dots) placed.push({ x0: o.x - o.r, x1: o.x + o.r, y0: o.y - o.r, y1: o.y + o.r });
  // El nombre prueba su lado, el otro, encima y debajo del punto, y luego se aparta
  // hacia arriba o abajo, sin salir de la gráfica. Si nada queda libre, toma el lugar con menos choques.
  const measure = textWidth('600 12px ' + getComputedStyle(document.body).fontFamily);
  const labelPos = (x, y, r, text) => {
    const w = measure(text);
    const pref = x < W - R - 90;
    const make = (x0, ly) => {
      // Dentro del área de la gráfica: a la izquierda están los números y el nombre del eje.
      x0 = Math.max(L + 2, Math.min(W - 2 - w, x0));
      return { x0, ly, x1: x0 + w, y0: ly - 12, y1: ly + 4 };
    };
    const side = (right, dy) => make(right ? x + r + 4 : x - r - 4 - w, y + 4 + dy);
    const tries = [side(pref, 0), side(!pref, 0), make(x - w / 2, y - r - 6), make(x - w / 2, y + r + 14)];
    for (const dy of [-16, 16, -32, 32, -48, 48]) tries.push(side(pref, dy), side(!pref, dy));
    const inside = tries.filter((b) => b.y0 >= 2 && b.y1 <= H - B);
    const free = inside.find((b) => !hits(b));
    if (free) return free;
    const clash = (b) => placed.filter((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0).length;
    return (inside.length ? inside : tries).reduce((a, b) => (clash(b) < clash(a) ? b : a));
  };
  const detailId = `${box.id}-point-detail`;
  const detail = el('section', { id: detailId, class: 'ball-point small', 'aria-label': 'Detalle del punto', tabindex: '-1', hidden: '' });
  const pointRate = (axis, rate) =>
    el(
      'li',
      {},
      el('strong', {}, `${axis.label}. `),
      `Jugador: ${formatProfileRate(rate.actual, axis)} (${fmtNum(rate.n)} PJ). Referencia: ${formatProfileRate(rate.reference, axis)} (${fmtNum(rate.refN)} actuaciones).`,
    );
  let selectedDot;
  for (const { d, x, y, r } of dots) {
    const rate = d.rates[Y.key];
    const tip = `${d.label}. ${X.label}: ${fmtNum(d.horizontal.index)}. ${Y.label}: ${fmtNum(rate.index)}.`;
    const g = svg('g', { class: 'sc-dot', tabindex: '0', role: 'button', 'aria-label': tip, 'aria-controls': detailId, 'aria-expanded': 'false' });
    g.append(svgTitle(svg('circle', { cx: x, cy: y, r, style: `fill: ${personColor(d.id)}` }), tip));
    const lb = labelPos(x, y, r, d.label);
    placed.push(lb);
    g.append(svgText(lb.x0, lb.ly, d.label, { class: 'sc-label' }));
    const showPoint = () => {
      selectedDot?.setAttribute('aria-expanded', 'false');
      if (selectedDot === g) {
        selectedDot = null;
        detail.hidden = true;
        return;
      }
      g.setAttribute('aria-expanded', 'true');
      selectedDot = g;
      detail.replaceChildren(
        el('strong', {}, d.label),
        el('ul', {}, pointRate(X, d.horizontal), pointRate(Y, rate), extra ? el('li', {}, extra(d)) : null),
        el('button', { type: 'button', class: 'link-btn', onclick: () => openPerson(d.id) }, 'Ver perfil del jugador →'),
      );
      detail.hidden = false;
      detail.focus();
    };
    g.addEventListener('click', showPoint);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showPoint();
      }
    });
    s.append(g);
  }
  return { graph: s, detail };
}

// Guardar únicamente el último dibujo de cada contenedor fijo. Una sección
// oculta espera a tener ancho real. Los cambios de altura no disparan el dibujo.
const chartDrawings = new WeakMap();
const sectionResize = new ResizeObserver((entries) => {
  const redraw = new Set();
  for (const { target } of entries) {
    const entry = chartDrawings.get(target);
    if (!entry || !target.clientWidth || target.clientWidth === entry.width) continue;
    entry.width = target.clientWidth;
    redraw.add(entry.draw);
  }
  for (const draw of redraw) draw();
});

function measureSection(box, draw) {
  if (!chartDrawings.has(box)) sectionResize.observe(box);
  chartDrawings.set(box, { width: box.clientWidth, draw });
  return box.clientWidth > 0;
}

/** Lista compacta de una gráfica: `select` la redibuja y el foco vuelve a la lista. */
function chartChoice(id, label, value, options, select) {
  const node = /** @type {HTMLSelectElement} */ (
    el(
      'select',
      {
        id,
        onchange: () => {
          select(node.value);
          document.getElementById(id)?.focus();
        },
      },
      options.map(([v, text, off]) => el('option', { value: v, disabled: off ? '' : null }, text)),
    )
  );
  node.value = value;
  return el('label', { class: 'field', for: id }, label, node);
}

function renderBallUse(box) {
  if (!box) return;
  if (!measureSection(box, () => renderBallUse(box))) return;
  const ref = state.ballRef === 'team' || !state.oppPlayers?.length ? 'team' : 'all';
  const by = state.ballBy === 'archetype' ? 'archetype' : 'position';
  const all = ballUseData(state.timeline, state.oppPlayers ?? [], ref, by);
  const grp = by === 'archetype' ? 'su arquetipo' : 'su posición';
  const yKey = state.ballY ?? 'danger';
  const Y = BALL_Y[yKey];
  const yOf = (d) => d.rates[Y.key].index;
  const data = all.filter((d) => yOf(d) != null);
  const missing = all.filter((d) => yOf(d) == null).map((d) => d.label);
  const compact = el(
    'div',
    { class: 'ball-controls ball-compact' },
    chartChoice(
      'ball-y',
      'Dato',
      yKey,
      Object.entries(BALL_Y).map(([k, y]) => [k, y.label]),
      (v) => {
        state.ballY = v;
        renderBallUse(box);
      },
    ),
    chartChoice(
      'ball-by',
      'Frente a',
      by,
      [
        ['position', 'Su posición'],
        ['archetype', 'Su arquetipo'],
      ],
      (v) => {
        state.ballBy = v;
        renderBallUse(box);
      },
    ),
    chartChoice(
      'ball-ref',
      'Comparar con',
      ref,
      [
        ['team', 'Compañeros'],
        ['all', 'Todos los humanos', !state.oppPlayers?.length],
      ],
      (v) => {
        state.ballRef = v;
        renderBallUse(box);
      },
    ),
  );
  // Qué significa el eje elegido, con un ejemplo real (el que está más arriba).
  const top = [...data].sort((a, b) => (Y.invert ? yOf(a) - yOf(b) : yOf(b) - yOf(a)))[0];
  const explain = el(
    'p',
    { class: 'muted small' },
    Y.up.replace('su posición', grp),
    top ? ` Por ejemplo, ${top.label} está en ${fmtNum(yOf(top), 0)}: ${Y.example(yOf(top), `un jugador típico de ${grp}`)}.` : '',
  );
  const outY = ballOutcome(state.timeline, yKey);
  const outR = ballOutcome(state.timeline, 'retention');
  const ppm = (points, n) => `${fmtNum(points, 2)} puntos por partido (${fmtNum(n)} actuaciones)`;
  const evidence = el(
    'div',
    { class: 'ball-evidence small' },
    el('strong', {}, 'Resultados de esos partidos'),
    el(
      'p',
      {},
      outY
        ? `Cuando un jugador ${Y.outcome} que de costumbre, su equipo promedia ${ppm(outY.hi, outY.nHi)}. Cuando la tasa es baja, promedia ${ppm(outY.lo, outY.nLo)}.`
        : 'Hay pocas actuaciones para comparar los puntos del equipo en los grupos alto y bajo.',
    ),
    outR ? el('p', {}, `Conducciones por pase completado*. Grupo alto: ${ppm(outR.hi, outR.nHi)}. Grupo bajo: ${ppm(outR.lo, outR.nLo)}.`) : null,
    el(
      'p',
      { class: 'muted' },
      'Se comparan los tercios alto y bajo de cada jugador en la misma posición. Un partido puede aportar varias actuaciones. Los datos describen los resultados de esos partidos.',
      yKey === 'danger' ? ' El peligro ya incluye goles y asistencias.' : '',
    ),
  );
  if (!data.length) {
    box.replaceChildren(
      compact,
      explain,
      el('p', { class: 'muted small chart-empty' }, `Se requieren al menos ${PROFILE_MIN} actuaciones propias y ${PROFILE_MIN} de referencia con datos, y una referencia mayor que cero.`),
    );
    return;
  }
  const { graph, detail } = renderProfileScatter(box, data, BALL_X, Y, {
    size: (d) => d.touches90,
    extra: (d) => `${fmtNum(d.touches90)} toques aproximados por 90 min*.`,
  });
  // Tabla compacta debajo (accesible y con lo que no cabe en la gráfica).
  const table = el(
    'details',
    { class: 'ball-table' },
    el('summary', {}, 'Ver los números'),
    evidence,
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            [
              ['Jugador'],
              ['PJ'],
              ['Toques aproximados por 90 min*'],
              ['Conducciones por pase completado*'],
              ['Peligro por toque*'],
              ['Creación por toque*'],
              ['Pérdidas por toque*'],
              [
                '% de pases con aviso «debió pasar a otro»*',
                'Porcentaje de pases intentados con aviso «debió pasar a otro». Entre paréntesis, el índice frente a la referencia de esa posición o arquetipo. 100 es igual a la referencia y menos indica menos avisos por pase.',
              ],
              ['Puntos del equipo · más / menos conducciones por pase*'],
            ].map(([h, tip], i) => el('th', { scope: 'col', class: i === 0 ? 'left' : null, title: tip ?? null }, h)),
          ),
        ),
        el(
          'tbody',
          {},
          [...all]
            .sort((a, b) => (b.rates.danger.index ?? -1) - (a.rates.danger.index ?? -1))
            .map((d) =>
              el(
                'tr',
                { class: 'clickable', ...onActivate(() => openPerson(d.id)) },
                el('td', { class: 'left' }, playerCell(d.label)),
                el('td', {}, fmtNum(d.n)),
                el('td', {}, fmtNum(d.touches90, 0)),
                el('td', {}, fmtNum(d.retention, 0)),
                el('td', {}, fmtNum(d.rates.danger.index)),
                el('td', {}, fmtNum(d.rates.creation.index)),
                el('td', {}, fmtNum(d.rates.lossIdx.index)),
                el('td', {}, d.rates.worseIdx.actual == null ? '—' : `${fmtPct(100 * d.rates.worseIdx.actual, 0)}${d.rates.worseIdx.index == null ? '' : ` (${fmtNum(d.rates.worseIdx.index)})`}`),
                el(
                  'td',
                  { title: 'Puntos por partido del equipo con más conducciones por pase* que la mediana del jugador y con tantas como la mediana o menos.' },
                  `${d.hiPts == null ? '—' : fmtNum(d.hiPts, 2)} / ${d.loPts == null ? '—' : fmtNum(d.loPts, 2)}`,
                ),
              ),
            ),
        ),
      ),
    ),
  );
  const reference = ref === 'all' ? 'compañeros y rivales' : 'los demás compañeros';
  box.replaceChildren(
    compact,
    explain,
    graph,
    el(
      'p',
      { class: 'ball-legend muted small' },
      `100 = referencia de ${reference} en ${grp}. Punto más grande = más toques aproximados por 90 min*.`,
      el('span', { 'data-share-skip': '' }, ' Toca un punto para ver sus tasas.'),
      missing.length ? ` Sin índice para este dato: ${missing.join(', ')}.` : '',
    ),
    detail,
    table,
  );
}
const DEFENSE_X = { label: 'Entradas intentadas por 90 min', unit: 'por 90 min', scale: 1 };
const DEFENSE_Y = {
  interceptions: { key: 'interceptions', label: 'Intercepciones por 90 min*', axis: '↑ más intercepciones por 90 min*', unit: 'por 90 min', scale: 1 },
  success: { key: 'success', label: '% de entradas ganadas', axis: '↑ mayor % de entradas ganadas', unit: '%' },
  ...Object.fromEntries(
    RECOVERY_ZONES.map(({ key, label }) => {
      const zone = label.toLowerCase();
      return [key, { key, zone: true, label: `Recuperaciones en ${zone}*`, axis: `↑ más recuperaciones en ${zone}*`, unit: 'por 90 min', scale: 1 }];
    }),
  ),
};

function renderDefenseProfile(box) {
  if (!box) return;
  if (!measureSection(box, () => renderDefenseProfile(box))) return;
  const hasRivals = Boolean(state.oppPlayers?.length);
  const ref = state.defenseProfileRef === 'team' || !hasRivals ? 'team' : 'all';
  const all = defenseProfileData(state.timeline, state.oppPlayers ?? [], ref);
  // Las zonas aparecen cuando la base ya las trae (migración 044).
  const axes = Object.values(DEFENSE_Y).filter((axis) => !axis.zone || all.some((d) => d.rates[axis.key].n));
  const Y = axes.find((axis) => axis.key === state.defenseProfileY) ?? DEFENSE_Y.interceptions;
  const data = all.filter((d) => d.rates[Y.key].index != null);
  const controls = el(
    'div',
    { class: 'ball-controls ball-compact' },
    chartChoice(
      'defense-y',
      'Dato',
      Y.key,
      axes.map((axis) => [axis.key, axis.label]),
      (v) => {
        state.defenseProfileY = v;
        renderDefenseProfile(box);
      },
    ),
    chartChoice(
      'defense-ref',
      'Comparar con',
      ref,
      [
        ['team', 'Compañeros'],
        ['all', 'Todos los humanos', !hasRivals],
      ],
      (v) => {
        state.defenseProfileRef = v;
        renderDefenseProfile(box);
      },
    ),
  );
  if (!data.length) {
    box.replaceChildren(
      controls,
      el(
        'p',
        { class: 'muted small chart-empty' },
        `Se requieren ${PROFILE_MIN} actuaciones propias y ${PROFILE_MIN} de referencia con datos y una referencia mayor que cero.`,
        Y.key === 'success' ? ` El porcentaje requiere también ${DEFENSE_MIN_TACKLES} intentos en cada grupo.` : '',
        Y.zone ? ' Por zona hacen falta más partidos, porque hay pocas recuperaciones.' : '',
      ),
    );
    return;
  }
  const { graph, detail } = renderProfileScatter(box, data, DEFENSE_X, Y, {
    extra: Y.key === 'success' ? (d) => `Entradas intentadas: ${fmtNum(d.attempts)} del jugador y ${fmtNum(d.refAttempts)} de la referencia.` : null,
  });
  const headers = ['Jugador', 'PJ', DEFENSE_X.label, 'Referencia', Y.label, 'Referencia'];
  const table = el(
    'details',
    { class: 'ball-table' },
    el('summary', {}, 'Ver los números'),
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            headers.map((label) => el('th', { scope: 'col' }, label)),
          ),
        ),
        el(
          'tbody',
          {},
          data.map((d) =>
            el(
              'tr',
              {},
              el('th', { scope: 'row', class: 'left' }, d.label),
              el('td', {}, fmtNum(d.rates[Y.key].n)),
              el('td', {}, formatProfileRate(d.horizontal.actual, DEFENSE_X)),
              el('td', {}, formatProfileRate(d.horizontal.reference, DEFENSE_X)),
              el('td', {}, formatProfileRate(d.rates[Y.key].actual, Y)),
              el('td', {}, formatProfileRate(d.rates[Y.key].reference, Y)),
            ),
          ),
        ),
      ),
    ),
  );
  const reference = ref === 'all' ? 'compañeros y rivales' : 'los demás compañeros';
  box.replaceChildren(
    controls,
    graph,
    el(
      'p',
      { class: 'ball-legend muted small' },
      `100 = referencia de ${reference} en la misma posición.`,
      el('span', { 'data-share-skip': '' }, ' Toca un punto para ver las tasas y su muestra.'),
      data.length < all.length ? ` Con este eje aparecen ${fmtNum(data.length)} de ${fmtNum(all.length)} perfiles.` : '',
    ),
    detail,
    table,
  );
}

const LINEUP_MIN_HUMANS = 2;
const lineupCache = new WeakMap();
const lineupExplanationByClub = new Map();
const lineupFormationByClub = new Map();
/** @type {Map<string, Map<number, string>>} */
const lineupSlotChoices = new Map();
/** @type {Map<number, Map<string, string>>} */
const lineupArchetypeChoices = new Map();
const lineupArchetypeGroup = (arch) => (['1', '2'].includes(String(arch)) ? 'goalkeeper' : 'field');
const formationLabel = ({ name, alt }) => (alt ? `${alt} · ${name.slice(name.indexOf(' ') + 1)}` : name);
const outcomePosition = (position) => (position === 'goalkeeper' ? 'POR' : (POS_SHORT[position] ?? '—'));
const outcomeMargin = ({ over, se }) => `${fmtSigned2(over)}${se == null ? '' : ` ± ${fmtNum(se, 2)}`}`;
const outcomeSample = ({ n }) => `${fmtNum(n)} PJ`;
const outcomeRecord = ({ w, d, l }) => `${fmtNum(w)}-${fmtNum(d)}-${fmtNum(l)}`;
const OUTCOME_READING =
  '«Frente a lo esperado» resta a los puntos por partido los que el club suele sacar contra rivales de ese nivel, con los filtros actuales: 0 es rendir lo esperado, +0,50 es medio punto más por partido y −0,50, medio punto menos. Así un grupo que enfrentó rivales difíciles no queda castigado. ± indica el margen (error típico). Es una asociación: no prueba una causa.';

function lineupAnalysis(timeline) {
  // Las tres vistas comparten la expectativa calculada sobre todo el filtro.
  if (!lineupCache.has(timeline)) lineupCache.set(timeline, lineupData(timeline));
  return lineupCache.get(timeline);
}

// Mostrar el plan de equipo. Vale para los dos clubes y se recuerda en este navegador.
let teamPlanOn = null;

function renderLineup(box) {
  if (!box) return;
  const clubId = state.clubId;
  const prefKey = `lineupFormation:${clubId}`;
  const selectedId = lineupFormationByClub.get(clubId) ?? prefs.load()[prefKey];
  const formation = FORMATIONS.find((f) => f.id === selectedId) ?? DEFAULT_FORMATION;
  $('#lineup-formation-title').textContent = ` · ${formationLabel(formation)}`;
  const method = $('#lineup-method');
  method.replaceChildren();
  const formationSelect = /** @type {HTMLSelectElement} */ (
    el('select', {
      id: 'lineup-formation',
      onchange: () => {
        lineupFormationByClub.set(clubId, formationSelect.value);
        prefs.save({ [prefKey]: formationSelect.value });
        renderLineup(box);
        $('#lineup-formation')?.focus();
      },
    })
  );
  const fillFormations = (best = []) => {
    const group = (label, list, mark = '') =>
      list.length
        ? el(
            'optgroup',
            { label },
            list.map((f) => el('option', { value: f.id }, mark + formationLabel(f))),
          )
        : null;
    const rest = FORMATIONS.filter((f) => !best.includes(f.id));
    const groups = [
      group(
        '⭐ Encajan mejor con quienes juegan',
        FORMATIONS.filter((f) => best.includes(f.id)),
        '⭐ ',
      ),
      ...[3, 4, 5].map((count) =>
        group(
          `${count} defensas`,
          rest.filter((f) => f.defenders === count),
        ),
      ),
    ];
    formationSelect.replaceChildren(...groups.filter((item) => item != null));
    formationSelect.value = formation.id;
  };
  fillFormations();
  const controls = el('div', { class: 'lineup-controls' }, el('label', { class: 'muted small', for: 'lineup-formation' }, 'Formación', formationSelect));
  const formationNote = el('p', { class: 'lineup-formation-note muted small' });
  const analysis = lineupAnalysis(state.timeline);
  if (!analysis.archetypeHistory) {
    const rowsByLine = new Map();
    for (const row of state.timeline) {
      if (!row.position || !(Number(row.seconds_played) > 0)) continue;
      const rows = rowsByLine.get(row.position) ?? [];
      rows.push(row);
      rowsByLine.set(row.position, rows);
    }
    analysis.archetypeHistory = new Map([...rowsByLine].map(([line, rows]) => [line, archLevelsByPerson(rows)]));
  }
  const { per, peersIn, ctx, evidence, archetypeHistory } = analysis;
  const clubMatches = new Set(state.timeline.map((t) => t.match_id)).size;
  const eligible = [...per].filter(([, p]) => [...p.lines.values()].some((a) => a.n >= LINEUP_MIN)).sort((a, b) => b[1].ids.size - a[1].ids.size);
  if (!eligible.length) {
    box.replaceChildren(controls, el('p', { class: 'muted small lineup-empty' }, `Hace falta que alguien tenga ${LINEUP_MIN}+ partidos en una posición con estos filtros.`));
    return;
  }
  // Recalcula los habituales según el filtro y conserva las elecciones explícitas del club.
  if (state.lineupClub !== state.clubId || !state.lineupChoices) {
    state.lineupChoices = new Map();
    state.lineupClub = state.clubId;
  }
  const plays = (id) => state.lineupChoices.get(id) ?? per.get(id).ids.size >= BEST_PEER_SHARE * clubMatches;
  const selected = eligible.filter(([id]) => plays(id)).map(([id]) => id);
  const tooFew = selected.length < LINEUP_MIN_HUMANS;
  const chosen = tooFew ? [] : selected;
  const plannedArchetypes = lineupArchetypeChoices.get(clubId) ?? new Map();
  const archetypeKey = (id, group) => `${id}:${group}`;
  const archetypeGroupForLine = (line) => (line === 'goalkeeper' ? 'goalkeeper' : 'field');
  const lineupArchetypesPlayed = (id, line) => archetypeHistory.get(line)?.get(id) ?? [];
  const usualArchetype = (id, line) => lineupArchetypesPlayed(id, line).find(({ arch }) => ARCHETYPES[arch] && lineupArchetypeGroup(arch) === archetypeGroupForLine(line))?.arch;
  const archetypes = {
    get(id, line) {
      // Los partidos deciden la línea. El arquetipo solo desempata dentro de ella.
      const usual = usualArchetype(id, line);
      return plannedArchetypes.get(archetypeKey(id, archetypeGroupForLine(line))) ?? (ARCHETYPES[usual]?.sure ? usual : null);
    },
  };
  const manualArchetypes = new Map();
  for (const id of chosen) {
    const arch = plannedArchetypes.get(archetypeKey(id, 'field'));
    if (ARCHETYPES[arch]) manualArchetypes.set(id, arch);
  }
  const profilesFor = (id) => formation.profiles.filter((slot) => slot.line === 'goalkeeper' || lineupArchetypeAllows(manualArchetypes.get(id), slot.id));
  if (chosen.length) {
    const fits = lineupFormationFits(chosen, per, archetypes, manualArchetypes);
    fillFormations(fits.ids);
    const text = {
      best: '⭐ Formaciones que mejor encajan con quienes juegan, según cómo ha rendido cada uno en su posición. No predice el resultado.',
      similar: 'Muchas formaciones encajan parecido con quienes juegan, así que no se señala ninguna.',
      none: 'Ninguna formación ubica a todos donde tienen suficientes partidos.',
    };
    formationNote.textContent = text[fits.status];
  }
  const choiceKey = String(clubId) + ':' + formation.id;
  const storedChoices = lineupSlotChoices.get(choiceKey) ?? new Map();
  const slotOptions = new Map();
  const requested = new Map();
  const hasLineHistory = (id, line) => (per.get(id).lines.get(line)?.n ?? 0) >= LINEUP_MIN;
  for (const id of chosen) {
    const options = profilesFor(id).filter((slot) => slot.line !== 'goalkeeper' || hasLineHistory(id, slot.line));
    slotOptions.set(id, options);
  }
  // En el orden en que se eligieron.
  for (const [id, slotId] of storedChoices) {
    const selected = slotOptions.get(id)?.find((slot) => slot.id === slotId);
    if (selected && hasLineHistory(id, selected.line)) requested.set(id, slotId);
  }
  const { automatic: automaticPicks, picks, applied: choices } = lineupWithChoices(chosen, per, formation, requested, archetypes, manualArchetypes);
  // Una elección rechazada se avisa una vez y deja de ocupar el puesto.
  const rejected = new Map([...requested].filter(([id]) => !choices.has(id)));
  for (const id of rejected.keys()) storedChoices.delete(id);
  const bySlot = new Map(formation.profiles.map((s) => [s.id, []]));
  for (const p of picks) if (p.slot) bySlot.get(p.slot.id).push(p.id);
  const shortName = (id) => per.get(id).name;
  const archetypeChoice = (id, line) => {
    const choiceId = 'lineup-archetype-' + id;
    const group = archetypeGroupForLine(line);
    const key = archetypeKey(id, group);
    const usual = usualArchetype(id, line);
    const playedHere = new Set(lineupArchetypesPlayed(id, line).map(({ arch }) => String(arch)));
    const played = new Map();
    for (const history of archetypeHistory.values()) {
      for (const { arch, n } of history.get(id) ?? []) {
        if (ARCHETYPES[arch] && lineupArchetypeGroup(arch) === group) {
          const archId = String(arch);
          played.set(archId, (played.get(archId) ?? 0) + n);
        }
      }
    }
    const mostPlayed = Math.max(0, ...played.values());
    const isMostPlayed = (arch) => played.get(String(arch)) === mostPlayed;
    const historyMark = (arch) => (isMostPlayed(arch) ? '⭐' : '🟢');
    const selected = plannedArchetypes.get(key) ?? '';
    const otherLines =
      ARCHETYPES[selected]?.sure && played.has(selected) && !playedHere.has(selected)
        ? [...archetypeHistory.keys()].filter((other) => lineupArchetypesPlayed(id, other).some(({ arch }) => String(arch) === selected))
        : [];
    const historyLabel = otherLines.length
      ? `${archetypeName(selected)} · Historial como ${otherLines.map((other) => POS_LABEL[other].toLowerCase()).join(' y ')}`
      : '⭐ Más usado · 🟢 Ya usado con estos filtros';
    const available = Object.entries(ARCHETYPES).filter(([arch]) => lineupArchetypeGroup(arch) === group);
    const select = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        {
          id: choiceId,
          'aria-label': 'Arquetipo de ' + shortName(id),
          title: historyLabel,
          onchange: (event) => {
            const value = /** @type {HTMLSelectElement} */ (event.currentTarget).value;
            if (value) plannedArchetypes.set(key, value);
            else plannedArchetypes.delete(key);
            lineupArchetypeChoices.set(clubId, plannedArchetypes);
            renderLineup(box);
            document.getElementById(choiceId)?.focus();
          },
        },
        el('option', { value: '' }, usual == null ? 'Automático · sin historial' : `${ARCHETYPES[usual].sure ? historyMark(usual) + ' ' : ''}Automático · ${archetypeName(usual)}`),
        el('option', { value: 'none' }, 'Sin arquetipo'),
        available.map(([key, item]) => {
          if (!played.has(key)) return el('option', { value: key }, item.name);
          if (!item.sure) return el('option', { value: key, title: 'Identificación del historial sin confirmar' }, archetypeName(key));
          const history = isMostPlayed(key) ? 'de los más usados con estos filtros' : 'ya usado';
          const where = playedHere.has(key) ? 'en esta línea' : 'en otra línea';
          return el('option', { value: key, 'aria-label': `${item.name}, ${history}, ${where}` }, `${historyMark(key)} ${item.name}`);
        }),
      )
    );
    select.value = selected;
    return el('label', { class: 'lineup-slot-choice muted small', for: choiceId }, 'Arquetipo', select);
  };
  const automaticSlot = (id) => automaticPicks.find((pick) => pick.id === id)?.slot;
  const slotChoiceFor = (id, assigned, { lvl = null, close = [], note = null } = {}) => {
    const options = slotOptions.get(id);
    if (!options) return null;
    const wanted = options.find((slot) => slot.id === rejected.get(id));
    if (wanted) {
      lvl = 'Media';
      note = { title: 'No se aplicó:', text: `con ${shortName(id)} de ${wanted.label.toLowerCase()}, otro jugador se quedaría sin puesto.` };
    }
    const choiceId = 'lineup-slot-' + id;
    const noteId = choiceId + '-note';
    // Si otra elección lo movió, Automático muestra dónde quedó.
    const automatic = choices.has(id) ? automaticSlot(id) : assigned;
    const select = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        {
          id: choiceId,
          'aria-label': 'Puesto de ' + shortName(id),
          'aria-describedby': note ? noteId : null,
          title: '🔹 Historial en la línea. El puesto exacto se infiere.',
          onchange: (event) => {
            const value = /** @type {HTMLSelectElement} */ (event.currentTarget).value;
            storedChoices.delete(id);
            if (value) storedChoices.set(id, value);
            lineupSlotChoices.set(choiceKey, storedChoices);
            renderLineup(box);
            document.getElementById(choiceId)?.focus();
          },
        },
        el('option', { value: '' }, automatic ? `${hasLineHistory(id, automatic.line) ? '🔹 ' : ''}Automático · ${automatic.label}` : 'Automático'),
        options.map((slot) => {
          const reserved = [...choices].filter(([otherId, value]) => otherId !== id && value === slot.id).length;
          const hasHistory = hasLineHistory(id, slot.line);
          const similar = close.includes(slot) ? 'encaje parecido' : '';
          return el(
            'option',
            {
              value: slot.id,
              'aria-label': hasHistory ? `${slot.label}, historial como ${lineName(slot.line)}${similar && `, ${similar}`}` : `${slot.label}, con historial insuficiente`,
              disabled: !hasHistory || reserved >= slot.cap ? true : null,
            },
            hasHistory ? `🔹 ${slot.label}${similar && ` · ${similar}`}` : slot.label,
          );
        }),
      )
    );
    select.value = choices.get(id) === assigned?.id ? (assigned?.id ?? '') : '';
    return el(
      'div',
      {},
      el('label', { class: 'lineup-slot-choice muted small', for: choiceId }, 'Puesto', select),
      note ? el('p', { id: noteId, class: `lineup-fit-note conf-${lvl.toLowerCase()}` }, el('strong', {}, note.title), ' ', note.text) : null,
    );
  };
  const lineRating = (id, slot) => per.get(id).lines.get(slot.line)?.rating;
  const spot = ({ profile, x, y }) => {
    const s = formation.profiles.find((slot) => slot.id === profile);
    const id = bySlot.get(profile).shift();
    const style = `left:${x}%;top:${y}%`;
    if (id == null) return el('div', { class: 'pitch-spot ai', style, title: `${s.label}: lo cubre la IA` }, el('span', { class: 'pitch-ai' }, s.short), el('span', { class: 'pitch-name' }, 'IA'));
    const r = lineRating(id, s);
    return el(
      'button',
      {
        type: 'button',
        class: 'pitch-spot human',
        style,
        'data-person': id,
        title: `${shortName(id)}: ${s.label}. Toca para ver por qué.`,
        onclick: () => {
          if (pick.value !== 'all') {
            showExplanation(id);
            lineupExplanationByClub.set(clubId, String(id));
          }
          const card = box.querySelector(`.lineup-why[data-person="${id}"]`);
          card?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
          card?.classList.add('flash');
          setTimeout(() => card?.classList.remove('flash'), 1200);
        },
      },
      el(
        'span',
        { class: 'pitch-avatar' },
        avatar(shortName(id), true),
        r != null ? el('span', { class: 'pitch-rating', title: `Calificación media de ${POS_LABEL[s.line]?.toLowerCase()}` }, fmtNum(r, 1)) : null,
      ),
      el('span', { class: 'pitch-name' }, shortName(id)),
      el('span', { class: 'pitch-pos' }, s.short),
    );
  };
  const pitch = el(
    'div',
    {
      class: 'pitch',
      'data-share-part': 'Cancha',
      'data-share-width': '480',
      role: 'group',
      'aria-label': `Alineación sugerida: ${
        picks
          .filter((p) => p.slot)
          .map((p) => `${shortName(p.id)} ${p.slot.label}`)
          .join(', ') || 'sin humanos'
      }`,
    },
    el(
      'div',
      { class: 'pitch-lines', 'aria-hidden': 'true' },
      el('span', { class: 'pl-half' }),
      el('span', { class: 'pl-circle' }),
      el('span', { class: 'pl-box top' }),
      el('span', { class: 'pl-box bottom' }),
    ),
    formation.slots.map(spot),
  );
  // Elegir quiénes juegan.
  const chips = el(
    'div',
    { class: 'lineup-chips', role: 'group', 'aria-label': 'Quiénes juegan' },
    el('span', { class: 'muted small' }, 'Juegan:'),
    eligible.map(([id, p]) =>
      el(
        'button',
        {
          type: 'button',
          class: 'lineup-chip',
          'aria-pressed': String(plays(id)),
          onclick: () => {
            state.lineupChoices.set(id, !plays(id));
            renderLineup(box);
          },
        },
        p.name,
      ),
    ),
  );
  controls.append(chips, formationNote);
  // Por qué y confianza.
  const why = (id, slot, tied) => {
    const a = per.get(id).lines.get(slot.line);
    const parts = [`${a.n} PJ en ${POS_LABEL[slot.line]?.toLowerCase()}`, a.alone ? 'sin referencia de calificación' : `índice ${fmtNum(a.idx, 0)} ±${fmtNum(a.se, 0)} frente a los demás ahí`];
    // Las otras líneas donde tiene datos, para ver con qué se comparó.
    const alt = [...per.get(id).lines]
      .filter(([l, b]) => l !== slot.line && b.n >= LINEUP_MIN)
      .map(([l, b]) => `${POS_LABEL[l]?.toLowerCase()}: ${b.alone ? 'sin con quién comparar' : `índice ${fmtNum(b.idx, 0)} ±${fmtNum(b.se, 0)}`} en ${b.n} PJ`);
    if (alt.length) parts.push(`(${alt.join('; ')})`);
    const lines = [parts.join(' · ')];
    const profiles = profilesFor(id).filter((s) => s.line === slot.line);
    lines.push(`El mejor encaje en un puesto de esta línea aporta ${fmtSigned2(lineupProfile(a, profiles, choices.get(id)))} puntos a la elección entre líneas.`);
    const det = a.detail?.[slot.id]?.filter((d) => d.v != null);
    if (det && peersIn(slot.line) >= 2) {
      const show = (d, positive) => {
        const label = positive ? (d.mt.goodLabel ?? d.mt.label) : d.mt.label;
        return d.mt.p90 ? `${label} ${fmtNum(d.v, 1)} por 90 min` : `${label} ${fmtPct((100 * d.raw.num) / d.raw.den, 0)} de ${d.raw.den} ${d.mt.unit}`;
      };
      const ranked = det.slice().sort((x, y) => y.mt.w * y.z - x.mt.w * x.z);
      const good = ranked.filter((d) => d.z > 0.2 && !(d.mt.p90 && !d.mt.low && d.v < 0.05)).slice(0, 3),
        bad = ranked
          .filter((d) => d.z < -0.2)
          .reverse()
          .slice(0, 2);
      if (good.length) lines.push(`Fuerte en: ${good.map((d) => show(d, true)).join(' · ')}`);
      if (bad.length) lines.push(`Flojo en: ${bad.map((d) => show(d, false)).join(' · ')}`);
      lines.push(`Encaje en cada puesto. 0 es la referencia de los compañeros de esa línea. ${profiles.map((s) => `${s.label.toLowerCase()} ${fmtSigned2(a.fit?.[s.id])}`).join(' · ')}`);
    }
    if (tied) lines.push('Entre puestos de encaje parecido, tiene prioridad el mejor si está libre y hay cupo para quienes lo prefieren.');
    return lines.map((t) => el('div', {}, t));
  };
  const confidence = (id, slot) => {
    const a = per.get(id).lines.get(slot.line);
    if (!canPlayLineupSlot(a, slot)) return { lvl: 'Baja', close: [], note: { title: 'Poco respaldo en la banda:', text: 'sus centros y su desborde están por debajo de la referencia.' } };
    const profiles = profilesFor(id);
    const other = lineupSlotAlternative(a, slot, profiles);
    const few = peersIn(slot.line) < 2;
    const fitGap = (candidate) => (a.fit?.[candidate.id] ?? 0) - (a.fit?.[slot.id] ?? 0);
    const tied = other && !few && Math.abs(fitGap(other)) < LINEUP_SLOT_MARGIN;
    const close = tied
      ? profiles.filter((candidate) => candidate.line === slot.line && candidate.id !== slot.id && canPlayLineupSlot(a, candidate) && Math.abs(fitGap(candidate)) < LINEUP_SLOT_MARGIN)
      : [];
    const automatic = automaticSlot(id);
    const byHand = choices.get(id) === slot.id && automatic?.id !== slot.id;
    const worse = byHand && other && !few && fitGap(other) >= LINEUP_SLOT_MARGIN;
    const subSure = !other || (!few && !tied);
    const lvl = worse ? 'Baja' : a.n >= 10 && !a.alone && !few ? (subSure ? 'Alta' : 'Media') : a.n >= 5 ? 'Media' : 'Baja';
    const lower = ({ label }) => label.toLowerCase();
    let note = null;
    if (worse) note = { title: 'Encaje más bajo:', text: `sus datos respaldan más el puesto de ${lower(other)}.` };
    else if (tied)
      note = {
        title: 'Encaje parecido:',
        text: `${[slot, ...close]
          .map(lower)
          .join(', ')
          .replace(/, ([^,]*)$/, ' o $1')}. Puedes cambiarlo aquí.`,
      };
    else if (other && few) note = { title: 'Puesto sin confirmar:', text: 'nadie más juega en esa línea para comparar.' };
    else if (byHand && automatic && automatic.line !== slot.line) note = { title: 'Elegido a mano:', text: `Automático sugiere ${lower(automatic)}.` };
    return { lvl, close, note };
  };
  // Explicación corta por jugador (lo esencial); el detalle completo va plegado.
  const lineName = (l) => POS_LABEL[l]?.toLowerCase() ?? l;
  const short = (d, positive = false) => {
    const label = (positive ? (d.mt.goodLabel ?? d.mt.label) : d.mt.label).toLowerCase();
    return d.mt.p90 ? `${label} (${fmtNum(d.v, 1)} por 90 min)` : `${label} (${fmtPct((100 * d.raw.num) / d.raw.den, 0)} de ${d.raw.den} ${d.mt.unit})`;
  };
  const cardHeader = (id, slot, level, title) =>
    el(
      'header',
      {},
      avatar(shortName(id)),
      el('div', {}, el('strong', {}, shortName(id)), el('span', { class: 'muted small' }, ` · ${slot.label}`)),
      el('span', { class: `badge conf-${level.toLowerCase()}`, title }, level),
    );
  const order = [...new Set(formation.slots.toSorted((a, b) => a.y - b.y).map((slot) => slot.profile))];
  const resultLine = (label, outcome) =>
    el(
      'li',
      { class: (outcome?.n ?? 0) < OUTCOME_MIN ? 'muted' : null },
      `${label} · ${outcomeSample(outcome ?? { n: 0 })}`,
      outcome?.n ? ` · ${outcomeRecord(outcome)} (V-E-D) · ${outcomeMargin(outcome)} pts/partido frente a lo esperado.` : '',
    );
  const cards = picks
    .filter((p) => p.slot)
    .sort((x, y) => order.indexOf(x.slot.id) - order.indexOf(y.slot.id))
    .map((p) => {
      if (p.fromAttack) {
        const lines = per.get(p.id).lines;
        const attack = lines.get('forward');
        const midfield = lines.get(p.slot.line);
        return el(
          'article',
          { class: 'lineup-why', 'data-person': p.id },
          cardHeader(p.id, p.slot, 'Baja', 'Puesto alternativo al llenarse el ataque.'),
          el(
            'ul',
            {},
            el(
              'li',
              {},
              p.swappedWith == null
                ? 'Los puestos de ataque están ocupados. Entra en un puesto libre del mediocampo.'
                : `Los puestos de ataque están ocupados. ${shortName(p.swappedWith)} puede cubrir otro puesto del mediocampo con un encaje parecido y le deja el puesto de ${p.slot.label.toLowerCase()}.`,
            ),
            el('li', {}, `Tiene ${attack.n} PJ de delantero y ${midfield?.n ?? 0} PJ en el mediocampo con estos filtros.`),
            resultLine('Con él ahí', midfield?.outcome),
            resultLine('De delantero', attack.outcome),
          ),
          archetypeChoice(p.id, p.slot.line),
          slotChoiceFor(p.id, p.slot),
        );
      }
      const a = per.get(p.id).lines.get(p.slot.line);
      const c = confidence(p.id, p.slot);
      // Por qué esta línea.
      const alt = [...per.get(p.id).lines].filter(([l, b]) => l !== p.slot.line && b.n >= LINEUP_MIN && b.rating != null).sort((x, y) => y[1].n - x[1].n)[0];
      const lineWhy = a.alone
        ? `Jugó ${a.n} PJ de ${lineName(p.slot.line)} en este rango. La referencia de calificación es insuficiente.`
        : `De ${lineName(p.slot.line)} promedia ${fmtNum(a.rating, 2)} en ${a.n} PJ: índice ${fmtNum(a.idx, 0)} frente a los demás ahí.` +
          (alt && !alt[1].alone ? ` De ${lineName(alt[0])}, ${fmtNum(alt[1].idx, 0)} en ${alt[1].n} PJ.` : '');
      // Por qué este puesto dentro de la línea: lo más fuerte y lo más flojo.
      const det = (a.detail?.[p.slot.id] ?? []).filter((d) => (d.mt.p90 ? d.v != null : d.raw.den > 0));
      const ranked = det.slice().sort((x, y) => y.mt.w * y.z - x.mt.w * x.z);
      const good = peersIn(p.slot.line) >= 2 ? ranked.filter((d) => d.z > 0.2 && !(d.mt.p90 && !d.mt.low && d.v < 0.05)).slice(0, 2) : [];
      const bad =
        peersIn(p.slot.line) >= 2
          ? ranked
              .filter((d) => d.z < -0.2)
              .reverse()
              .slice(0, 1)
          : [];
      return el(
        'article',
        { class: 'lineup-why', 'data-person': p.id },
        cardHeader(p.id, p.slot, c.lvl, 'La confianza depende de los partidos en esa línea, de cuántos compañeros sirven de referencia y de la diferencia entre puestos.'),
        el(
          'ul',
          {},
          el('li', {}, a.alone ? lineWhy : `${fmtNum(a.rating, 2)} de calificación en ${a.n} PJ de ${lineName(p.slot.line)}: índice ${fmtNum(a.idx, 0)} frente a los demás ahí.`),
          good.length || bad.length
            ? el(
                'li',
                {},
                good.length ? [el('span', { class: 'why-good' }, 'Destaca en '), short(good[0], true), '. '] : null,
                bad.length ? [el('span', { class: 'why-bad' }, 'A mejorar: '), short(bad[0]), '.'] : null,
              )
            : null,
        ),
        archetypeChoice(p.id, p.slot.line),
        slotChoiceFor(p.id, p.slot, c),
        el(
          'details',
          { class: 'why-more' },
          el('summary', {}, 'Todos los datos'),
          el('ul', {}, resultLine('Con él ahí', a.outcome), alt ? resultLine(`De ${lineName(alt[0])}`, alt[1].outcome) : null),
          el('div', { class: 'muted small' }, why(p.id, p.slot, c.close.length > 0)),
          el('button', { type: 'button', class: 'link-btn', onclick: () => openPerson(p.id) }, 'Ver su detalle →'),
        ),
      );
    });
  const evTxt = (v) => `${v.mt.label.toLowerCase()} (${lineName(v.line)})`;
  const adjusted = [...evidence.values()].filter((v) => v.factor !== 1);
  const contra = adjusted.filter((v) => v.contra);
  const evNote = contra.length
    ? el(
        'p',
        { class: 'lineup-warn' },
        `Estos datos se relacionan con el marcador en la dirección inesperada: ${contra.map(evTxt).join(', ')}. Se les da menos peso y se conserva el sentido del criterio.`,
      )
    : null;
  const left = picks.filter((p) => !p.slot);
  const side = el(
    'div',
    { class: 'lineup-side', 'data-share-part': 'Motivos' },
    tooFew
      ? el('p', { class: 'lineup-warn' }, `El juego solo deja jugar con ${LINEUP_MIN_HUMANS} humanos o más: elige al menos ${LINEUP_MIN_HUMANS} en "Juegan".`)
      : cards.length
        ? cards
        : el('p', { class: 'muted small' }, `Elige al menos ${LINEUP_MIN_HUMANS} jugadores.`),
    left.map(({ id }) => {
      const lines = per.get(id).lines;
      const line = [...lines].filter(([, acc]) => acc.n >= LINEUP_MIN).sort((a, b) => b[1].n - a[1].n)[0]?.[0];
      return el(
        'article',
        { class: 'lineup-why' },
        el('strong', {}, shortName(id)),
        el(
          'p',
          { class: 'muted small' },
          manualArchetypes.has(id) ? `Sin puesto automático con ${ARCHETYPES[manualArchetypes.get(id)].name}.` : 'Sin cupo en las líneas donde tiene suficientes partidos.',
        ),
        archetypeChoice(id, line),
        slotChoiceFor(id, null),
      );
    }),
    evNote,
  );
  const explanations = [...side.querySelectorAll('.lineup-why[data-person]')];
  const pick = el(
    'select',
    { 'aria-label': 'Motivos por jugador' },
    explanations.map((card) => {
      const id = card.getAttribute('data-person');
      const name = shortName(picks.find((p) => String(p.id) === id).id);
      // El aviso se anuncia también aquí, porque su ficha puede estar oculta.
      const note = card.querySelector('.lineup-fit-note strong')?.textContent.replace(':', '').toLowerCase();
      return el('option', { value: id }, note ? `${name} · ${note}` : name);
    }),
    el('option', { value: 'all' }, 'Ver todos'),
  );
  function showExplanation(id) {
    pick.value = String(id);
    // En una columna, las fichas juntas alargan mucho la página: se abre una.
    if (pick.selectedIndex < 0) pick.value = matchMedia('(max-width: 760px)').matches ? explanations[0].getAttribute('data-person') : 'all';
    for (const card of explanations) card.toggleAttribute('hidden', pick.value !== 'all' && card.getAttribute('data-person') !== pick.value);
  }
  if (explanations.length > 1) {
    const explanationKey = `lineupExplanation:${clubId}`;
    pick.onchange = () => {
      showExplanation(pick.value);
      lineupExplanationByClub.set(clubId, pick.value);
      prefs.save({ [explanationKey]: pick.value });
    };
    side.prepend(el('label', { class: 'field' }, 'Motivos por jugador', pick));
    const wanted = lineupExplanationByClub.get(clubId) ?? prefs.load()[explanationKey];
    showExplanation(wanted);
    // La ficha inicial se conserva al reordenar. Si falta la elegida, su elección queda guardada.
    if (wanted == null && pick.value !== 'all') lineupExplanationByClub.set(clubId, pick.value);
  }
  const { bTs, bSk, slope } = ctx;
  const corr = [bTs ? `${fmtSigned2(bTs)} por humano propio` : null, bSk ? `${fmtSigned2(bSk)} por cada 100 de diferencia de nivel con el rival` : null].filter(Boolean);
  const placed = picks.filter(({ slot }) => slot).map(({ id, slot }) => ({ personId: id, position: slot.line, profile: slot.id }));
  const results = placed.length ? lineupOutcomeSection(placed, ctx.expected, shortName) : null;
  if (placed.length) {
    const planKey = `teamPlan:${clubId}`;
    teamPlanOn ??= prefs.load().teamPlanOn ?? false;
    const toggle = /** @type {HTMLInputElement} */ (
      el('input', {
        type: 'checkbox',
        id: 'show-team-plan',
        onchange: () => {
          teamPlanOn = toggle.checked;
          prefs.save({ teamPlanOn });
          renderLineup(box);
          document.getElementById('show-team-plan')?.focus();
        },
      })
    );
    toggle.checked = teamPlanOn;
    chips.after(
      el(
        'label',
        { class: 'switch', 'data-share-skip': '', title: 'Muestra la línea defensiva en la cancha y las instalaciones sugeridas.' },
        toggle,
        el('span', { class: 'track', 'aria-hidden': 'true' }),
        'Plan de equipo*',
      ),
    );
    if (teamPlanOn) {
      // Al compartir, el plan y los motivos se eligen por separado: una parte no puede ir dentro de otra.
      side.removeAttribute('data-share-part');
      const reasons = el('div', { class: 'lineup-side', 'data-share-part': 'Motivos' }, [...side.childNodes]);
      side.replaceChildren(
        teamPlanSection({
          formation,
          title: formationLabel(formation),
          pitch,
          placed,
          timeline: state.timeline,
          rivals: state.oppPlayers ?? [],
          settings: { reputation: 1, ...prefs.load()[planKey] },
          onChange: (patch, focusId) => {
            prefs.save({ [planKey]: { ...prefs.load()[planKey], ...patch } });
            renderLineup(box);
            document.getElementById(focusId)?.focus();
          },
        }),
        reasons,
      );
    }
  }
  box.replaceChildren(controls, el('div', { class: 'lineup-grid' }, pitch, side, results));
  method.append(
    el(
      'p',
      {},
      `La línea se evalúa desde ${LINEUP_MIN} partidos. Se combinan el encaje, la calificación y los resultados. Si el jugador tiene mucho menos historial en una línea que en otra, esa opción pierde peso y se tiene en cuenta su nivel en la otra. `,
      corr.length ? `Ajustes de calificación del filtro: ${corr.join(' y ')}. ` : '',
      slope ? `Expectativa de margen: ${fmtSigned2(slope)} por cada 100 de nivel rival.` : '',
    ),
    el(
      'p',
      {},
      adjusted.length
        ? `Pesos ajustados: ${adjusted.map((v) => `${evTxt(v)} ×${fmtNum(v.factor, 2)}`).join(', ')}. Se exige que las dos mitades del periodo coincidan en el sentido de la asociación.`
        : 'Con estos filtros se usan los pesos de partida.',
    ),
  );
}

/** Color solo si la diferencia supera dos veces su margen; el signo siempre va escrito. */
const outcomeTone = ({ over, se }) => (over == null || se == null || Math.abs(over) < 2 * se ? '' : over > 0 ? ' up' : over < 0 ? ' down' : '');

/**
 * Parejas de la alineación: una fila por pareja, con su diferencia (punto) y su margen (línea)
 * sobre una escala común centrada en lo esperado. El ancho de la escala sale de los datos.
 */
function lineupPairList(pairs, nameOf) {
  const limit = Math.max(...pairs.map(({ summary: { over, se } }) => Math.abs(over) + (se ?? 0))) || 1;
  const at = (v) => 50 + (50 * v) / limit;
  return el(
    'div',
    { class: 'pair-results' },
    el(
      'div',
      { class: 'pair-result pair-results-head', 'aria-hidden': 'true' },
      el('span', {}, 'Pareja'),
      el('span', { class: 'pair-scale' }, el('span', {}, 'Peor'), el('span', {}, 'Mejor')),
      el('span', {}, 'Pts/partido'),
    ),
    el(
      'ul',
      { role: 'list', 'aria-label': 'Parejas en esas posiciones' },
      pairs.map(({ picks, summary }) => {
        const { over, se } = summary;
        const tone = outcomeTone(summary);
        return el(
          'li',
          { class: 'pair-result' },
          el(
            'div',
            { class: 'pair-people' },
            picks.map(({ personId, position }) =>
              el('div', {}, avatar(nameOf(personId)), el('strong', { title: nameOf(personId) }, nameOf(personId)), ' ', el('span', { class: `badge pos-${position}` }, outcomePosition(position))),
            ),
          ),
          el(
            'div',
            { class: `pair-track${tone}`, 'aria-hidden': 'true' },
            se ? el('i', { class: 'pair-margin', style: `left:${at(over - se)}%;width:${(100 * se) / limit}%` }) : null,
            el('i', { class: 'pair-dot', style: `left:${at(over)}%` }),
          ),
          el(
            'div',
            { class: 'pair-value' },
            el('strong', { class: `idx${tone}` }, fmtSigned2(over)),
            ' ',
            el('span', { class: 'muted' }, `${outcomeSample(summary)}${se == null ? '' : ` · ± ${fmtNum(se, 2)}`}`),
          ),
        );
      }),
    ),
  );
}

function lineupOutcomeSection(placed, expected, nameOf) {
  const { exact, pairs } = lineupResults(state.timeline, placed, expected);
  const few = exact.n < OUTCOME_MIN;
  return el(
    'section',
    { class: 'lineup-outcomes', 'data-share-part': 'Cómo nos fue', 'data-share-width': '480', 'aria-labelledby': 'lineup-outcomes-title' },
    el('h3', { id: 'lineup-outcomes-title' }, 'Cómo nos fue con esta alineación'),
    el('p', { class: 'small muted' }, exact.n ? 'Partidos con los mismos humanos en las posiciones de la cancha.' : 'Con estos filtros, los mismos humanos aún no han jugado en esas posiciones.'),
    exact.n
      ? el(
          'dl',
          { class: `lineup-outcomes-stats${few ? ' muted' : ''}` },
          [
            ['PJ', fmtNum(exact.n)],
            ['V-E-D', outcomeRecord(exact)],
            ['Pts/partido frente a lo esperado', outcomeMargin(exact)],
            ['GF–GC por partido', `${fmtNum(exact.gf, 1)} – ${fmtNum(exact.ga, 1)}`],
          ].map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value))),
        )
      : null,
    few && exact.n ? el('p', { class: 'small muted' }, `Hay menos de ${OUTCOME_MIN} PJ con esta alineación exacta: toma estas cifras con cuidado.`) : null,
    few && pairs.length
      ? el(
          'div',
          { class: 'lineup-pairs' },
          el('h4', {}, 'Parejas en esas posiciones'),
          el('p', { class: 'small muted' }, pairs.length > 3 ? 'Las tres con más partidos juntos.' : 'Con sus partidos juntos.'),
          lineupPairList(pairs.slice(0, 3), nameOf),
          el('button', { type: 'button', class: 'link-btn', onclick: () => openView('pairs') }, 'Ver todas en Compañeros →'),
        )
      : few
        ? el('p', { class: 'small muted' }, `Ninguna pareja en esas posiciones llega a ${OUTCOME_MIN} PJ.`)
        : null,
    el(
      'details',
      { class: 'small muted lineup-reading' },
      el('summary', {}, '¿Cómo se lee?'),
      el('p', {}, OUTCOME_READING),
      few && pairs.length
        ? el(
            'p',
            {},
            'En cada pareja, la línea vertical es lo esperado, el punto es la diferencia y la barra es su margen. Verde o rojo: la diferencia supera dos veces el margen. Gris: todavía no se distingue de lo esperado.',
          )
        : null,
    ),
  );
}

// ---------------------------------------------------------------------------
// Cara a cara: dos jugadores, dato por dato, con quién es mejor en cada uno.
// Solo se juzgan tasas (por partido, por 90 min, %), nunca totales: así no gana
// quien jugó más. Los índices relativos a la posición van primero (justos si rotan).
// ---------------------------------------------------------------------------

/**
 * better: 'high' (más es mejor), 'low' (menos es mejor) o null (solo contexto).
 * Orden por importancia: rendimiento primero,
 * luego relativo a su posición, experimentales y contexto.
 */
const H2H_RELATIVE = {
  title: 'Comparado con su posición · 100 es el promedio',
  source: 'relative',
  rows: [
    { label: 'Calificación vs. su posición', key: 'rating_idx', better: 'high' },
    { label: 'G+A por 90 min vs. su posición', key: 'ga90_idx', better: 'high' },
    { label: 'Precisión de pase frente a su posición', key: 'pass_idx', better: 'high' },
    { label: 'Entradas por 90 min vs. su posición', key: 'tackles90_idx', better: 'high' },
    { label: '% Atajadas vs. arqueros', key: 'save_idx', better: 'high' },
    { label: 'Intercepciones por 90 min vs. su posición*', key: 'interceptions90_idx_exp', better: 'high', exp: true },
  ],
};
const H2H_GROUPS = [
  {
    title: 'Rendimiento',
    rows: [
      { label: 'Calificación media', key: 'avg_rating', better: 'high', digits: 2 },
      { label: '% MVP en sus partidos', key: 'mom_pct', better: 'high', digits: 1, pct: true },
      { label: '% Victorias', value: (r) => (r.matches ? (100 * r.wins) / r.matches : null), better: 'high', digits: 0, pct: true },
      // Experimentales (*) junto a los datos seguros de su mismo tema.
    ],
  },
  {
    title: 'Ataque',
    rows: [
      { label: 'Goles por 90 min', key: 'goals_per90', better: 'high', digits: 2 },
      { label: 'Asistencias por 90 min', key: 'assists_per90', better: 'high', digits: 2 },
      { label: 'Goles + asistencias por 90 min', key: 'ga_per90', better: 'high', digits: 2 },
      { label: 'Conversión de tiros', key: 'shot_conversion_pct', better: 'high', digits: 1, pct: true },
      { label: '% de tiros a puerta*', key: 'shot_accuracy_exp_pct', better: 'high', digits: 1, pct: true, exp: true },
      { label: 'Regates por 90 min*', value: (r) => per90(r, 'dribbles_exp'), better: 'high', digits: 2, exp: true },
      { label: 'Participación en goles', key: 'goal_participation_pct', better: 'high', digits: 1, pct: true },
    ],
  },
  {
    title: 'Pase',
    rows: [
      { label: 'Precisión de pase', key: 'pass_accuracy_pct', better: 'high', digits: 1, pct: true },
      { label: '% de acierto en pases hacia adelante*', key: 'forward_pass_pct_exp', better: 'high', digits: 1, pct: true, exp: true },
      { label: 'Pases filtrados por 90 min*', value: (r) => per90(r, 'through_passes_exp'), better: 'high', digits: 2, exp: true },
      { label: 'Centros completados %*', key: 'cross_pct_exp', better: 'high', digits: 1, pct: true, exp: true },
      { label: '% de mejores decisiones de pase*', key: 'best_option_pct_exp', better: 'high', digits: 1, pct: true, exp: true },
      { label: 'Balones perdidos por 90 min*', value: (r) => per90(r, 'possession_lost_exp'), better: 'low', digits: 2, exp: true },
    ],
  },
  {
    title: 'Defensa',
    rows: [
      { label: '% de entradas ganadas', key: 'tackle_success_pct', better: 'high', digits: 1, pct: true },
      { label: 'Entradas ganadas por 90 min', value: (r) => per90(r, 'tackles_made'), better: 'high', digits: 2 },
      { label: 'Intercepciones por 90 min*', value: (r) => per90(r, 'interceptions_exp'), better: 'high', digits: 2, exp: true },
      { label: 'Recuperaciones por 90 min*', value: (r) => per90(r, 'possession_won_exp'), better: 'high', digits: 2, exp: true },
      { label: 'Duelos aéreos ganados por 90 min*', value: (r) => per90(r, 'aerial_duels_won_exp'), better: 'high', digits: 2, exp: true },
      { label: '% de avisos fuera de posición*', key: 'out_of_position_pct_exp', better: 'low', digits: 1, pct: true, exp: true, winLabel: 'Sale menos' },
      { label: 'Avisos del nivel más grave por 90 min*', key: 'oop_sev3_p90_exp', better: 'low', digits: 2, exp: true, winLabel: 'Sale menos' },
      { label: 'Atajadas %', key: 'save_pct', better: 'high', digits: 1, pct: true },
    ],
  },
  {
    title: 'Equipo y disciplina',
    rows: [
      { label: 'Dif. de goles por partido', value: (r) => perMatch(r, 'goal_diff'), better: 'high', digits: 2, signed: true },
      { label: 'Calificación media de los últimos 5 partidos', key: 'form_rating', better: 'high', digits: 2 },
      { label: 'Variación de la calificación', key: 'rating_stddev', better: 'low', digits: 2, hint: 'Más bajo = más regular', winLabel: 'Más regular' },
      { label: 'Rojas por partido', value: (r) => perMatch(r, 'red_cards'), better: 'low', digits: 2, winLabel: 'Menos rojas' },
      { label: 'Faltas cometidas por 90 min*', value: (r) => per90(r, 'fouls_exp'), better: 'low', digits: 2, exp: true },
    ],
  },
  H2H_RELATIVE,
  {
    title: 'Contexto · fuera del marcador',
    rows: [
      // Para el promedio del equipo no tienen sentido (serían sumas de todos): sin dato.
      { label: 'Partidos', value: (r) => (r._team ? null : r.matches), better: null },
      { label: 'Minutos', value: (r) => (r._team ? null : r.minutes_played), better: null },
      { label: 'Presencia', value: (r) => (r._team ? null : r.attendance_pct), better: null, digits: 1, pct: true },
      { label: 'Nivel medio del rival', key: 'avg_opponent_skill', better: null },
      { label: 'Diferencia media de nivel con el rival', key: 'avg_skill_gap', better: null },
      { label: 'Media del Pro', key: 'pro_overall', better: null },
    ],
  },
];

function fillH2hPickers() {
  const people = state.ranking.filter((r) => r.matches >= state.minMatches).sort((x, y) => x.person_name.localeCompare(y.person_name, 'es'));
  const ids = people.map((p) => p.person_id);
  const byMatches = [...people].sort((x, y) => y.matches - x.matches);
  if (!ids.includes(state.h2h.a)) state.h2h.a = byMatches[0]?.person_id ?? null;
  if (state.h2h.b !== TEAM && (!ids.includes(state.h2h.b) || state.h2h.b === state.h2h.a)) state.h2h.b = byMatches.find((p) => p.person_id !== state.h2h.a)?.person_id ?? null;
  for (const [sel, key] of [
    ['#h2h-a', 'a'],
    ['#h2h-b', 'b'],
  ]) {
    $(sel).replaceChildren(
      ...(key === 'b' && people.length ? [el('option', { value: TEAM }, `Promedio del equipo (${people.length} jugadores)`)] : []),
      ...people.map((p) => el('option', { value: p.person_id }, `${p.person_name} (${p.matches} PJ)`)),
    );
    $(sel).value = String(state.h2h[key] ?? '');
  }
}

function renderH2h() {
  fillH2hPickers();
  const swap = /** @type {HTMLButtonElement} */ ($('#h2h-swap'));
  swap.disabled = state.h2h.b === TEAM;
  swap.title = swap.disabled ? 'El promedio del equipo siempre va en segundo lugar' : 'Intercambiar';
  const box = $('#h2h-body');
  const people = state.ranking.filter((r) => r.matches >= state.minMatches);
  const A = state.ranking.find((r) => r.person_id === state.h2h.a);
  const B = state.h2h.b === TEAM ? (people.length ? teamAverageRow(people) : null) : state.ranking.find((r) => r.person_id === state.h2h.b);
  if (!A || !B || A === B) {
    box.replaceChildren(el('p', { class: 'muted', style: 'padding: 0 18px 18px' }, 'Elige dos jugadores distintos o usa «Promedio del equipo» como segundo. Si no aparece nadie, revisa los filtros.'));
    return;
  }
  const relA = state.relative.get(A.person_id) ?? {};
  const relB = B._team ? teamRelative(people) : (state.relative.get(B.person_id) ?? {});
  const score = { a: 0, b: 0, tie: 0 };
  // En monitores grandes hay dos columnas: se abre la primera fila completa.
  const openGroups = matchMedia('(min-width: 2200px)').matches ? 2 : 1;
  // Solo se conserva lo que alguien abrió o cerró: lo demás sigue el ancho actual.
  const previous = new Map(
    [...box.querySelectorAll('details.h2h-fold')]
      .filter((d) => d.hasAttribute('open') !== (d.getAttribute('data-default') === 'open'))
      .map((d) => [d.getAttribute('data-group'), d.hasAttribute('open')]),
  );
  const groups = H2H_GROUPS.filter((g) => state.showExp || !g.exp)
    .map((g, gi) => {
      const rows = g.rows
        .filter((m) => state.showExp || !m.exp)
        .map((m) => {
          const get = (r, rel) => {
            const v = m.value ? m.value(r) : (g.source === 'relative' ? rel : r)[m.key];
            return v == null ? null : Number(v);
          };
          const va = get(A, relA),
            vb = get(B, relB);
          if (va == null && vb == null) return null;
          const w = h2hWinner(va, vb, m.better, g.source === 'relative' ? 0 : (m.digits ?? 0));
          if (w) score[w]++;
          const fmt = (v) => (v == null ? '—' : m.signed ? (v > 0 ? '+' : '') + fmtNum(v, m.digits ?? 0) : m.pct ? fmtPct(v, m.digits ?? 0) : fmtNum(v, g.source === 'relative' ? 0 : (m.digits ?? 0)));
          // Largo de cada barra: |valor| / el mayor de los dos (la fila tiene su propia escala).
          const max = Math.max(Math.abs(va ?? 0), Math.abs(vb ?? 0));
          const len = (v) => (v == null || max === 0 ? 0 : (100 * Math.abs(v)) / max);
          const who = w === 'a' ? A.person_name : w === 'b' ? B.person_name : null;
          const tip =
            `${m.label}: ${A.person_name} ${fmt(va)} · ${B.person_name} ${fmt(vb)}` +
            (m.better === 'low' ? ' (menos es mejor)' : '') +
            (!m.better ? '' : w === 'tie' ? ' · empate' : who ? ` · mejor: ${who}` : '');
          return el(
            'div',
            { class: `h2h-row ${w ? `w-${w}` : 'neutral'}${m.exp ? ' exp' : ''}`, title: m.exp ? `${tip} · Experimental: dato que EA no documenta` : tip },
            el('div', { class: 'h2h-label' }, m.label, m.better === 'low' ? ' ↓' : ''),
            el(
              'div',
              { class: 'h2h-bars' },
              el('span', { class: 'h2h-val a' }, fmt(va)),
              el('div', { class: 'h2h-track a', 'aria-hidden': 'true' }, el('i', { style: `width:${len(va)}%` })),
              el('div', { class: 'h2h-track b', 'aria-hidden': 'true' }, el('i', { style: `width:${len(vb)}%` })),
              el('span', { class: 'h2h-val b' }, fmt(vb)),
            ),
          );
        })
        .filter(Boolean);
      // Cada grupo se pliega; el primero (rendimiento) se ve abierto.
      return rows.length
        ? el(
            'details',
            { class: 'h2h-fold', 'data-group': g.title, 'data-default': gi < openGroups ? 'open' : 'closed', open: (previous.get(g.title) ?? gi < openGroups) ? true : null },
            el('summary', { class: 'section-title' }, g.title, el('span', { class: 'muted small' }, ` · ${rows.length} datos`)),
            el('div', { class: 'h2h-group' }, rows),
          )
        : null;
    })
    .flat()
    .filter(Boolean);

  const roles = (rel) => (rel.roles ?? '').split(', ').filter(Boolean);
  const differentRoles = !B._team && A.main_position !== B.main_position;
  const lowSample = A.matches < MIN_FIT_MATCHES || (!B._team && B.matches < MIN_FIT_MATCHES);
  const card = (r, rel, cls) =>
    el(
      'div',
      { class: `h2h-player ${cls}` },
      r._team ? el('span', { class: 'avatar lg team-avatar', 'aria-hidden': 'true' }, 'EQ') : avatar(r.person_name, true),
      el(
        'div',
        {},
        el('div', { class: 'name' }, el('span', { class: 'swatch', 'aria-hidden': 'true' }), ' ', r.person_name),
        r._team ? null : el('div', { class: 'badges' }, roles(rel).length ? roles(rel).map(posBadge) : posBadge(r.main_position)),
        el('div', { class: 'muted small' }, r._team ? `${r._count} jugadores · ${fmtNum(state.ranking[0]?.club_matches)} partidos del club` : `${r.matches} PJ · ${fmtNum(r.minutes_played)} min`),
      ),
    );
  // Marcador visual: proporción de datos que gana cada uno (empates en gris al centro).
  const judged = score.a + score.b + score.tie;
  const seg = (n, cls, label) => (n ? el('span', { class: cls, style: `flex:${n}`, title: label }) : null);
  const scoreboard = judged
    ? el(
        'div',
        { class: 'h2h-score', role: 'img', 'aria-label': `Con estos datos, ${A.person_name} gana ${score.a} comparaciones, ${B.person_name} gana ${score.b} y hay ${score.tie} empates.` },
        el('div', { class: 'num a' }, String(score.a), el('small', {}, 'datos')),
        el(
          'div',
          { class: 'h2h-score-bar' },
          seg(score.a, 'sa', `${A.person_name}: mejor en ${score.a}`),
          seg(score.tie, 'st', `Empates: ${score.tie}`),
          seg(score.b, 'sb', `${B.person_name}: mejor en ${score.b}`),
        ),
        el('div', { class: 'num b' }, String(score.b), el('small', {}, 'datos')),
      )
    : null;

  box.replaceChildren(
    ...[
      el('div', { class: 'h2h-heads' }, card(A, relA, 'a'), el('div', { class: 'vs' }, 'vs'), card(B, relB, 'b')),
      scoreboard,
      differentRoles ? el('p', { class: 'h2h-note' }, 'Juegan en posiciones distintas.', el('span', { 'data-share-skip': '' }, ' Abre «Comparado con su posición» para ver sus índices.')) : null,
      lowSample ? el('p', { class: 'h2h-note' }, `Alguno tiene menos de ${MIN_FIT_MATCHES} partidos: las diferencias pueden ser casualidad.`) : null,
      el(
        'div',
        { class: 'duel-jumps', role: 'group', 'aria-label': 'Ir a un grupo de datos' },
        groups.map((group) =>
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                group.open = true;
                group.querySelector('summary').focus({ preventScroll: true });
                group.scrollIntoView({ block: 'start' });
              },
            },
            group.getAttribute('data-group'),
          ),
        ),
      ),
      ...groups,
    ].filter(Boolean),
  );
  // Enlace para compartir la comparación (?a=…&b=…).
  const url = new URL(location.href);
  url.searchParams.set('a', String(A.person_id));
  url.searchParams.set('b', String(B.person_id));
  history.replaceState(null, '', url);
}

/** Abre Cara a cara con este jugador como A (botón del detalle). */
function compareWith(personId) {
  state.h2h.a = personId;
  if (state.h2h.b === personId) state.h2h.b = null;
  setView('h2h');
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
}

// ---------------------------------------------------------------------------
// Comparar (rival superior/parejo/inferior, tipo de partido, jugadores en cancha)
// ---------------------------------------------------------------------------

const SPLIT_HELP = {
  rival: `Compara el nivel del rival con el de nuestro club en ese partido. Superior: más de ${RIVAL_EVEN_GAP} puntos por encima. Inferior: más de ${RIVAL_EVEN_GAP} por debajo. Parejo: el resto. En los partidos antiguos, nuestro nivel se estima con un registro diario de EA.`,
  type: 'Compara cómo rinde cada jugador en liga, play-off y amistosos.',
  team_size: 'Cuántos jugadores del club estaban en cancha en ese partido.',
  opp_humans: 'Agrupa por número de jugadores humanos del rival. El MVP se elige entre los humanos de ambos equipos.',
  division: 'Agrupa por la división del club registrada para cada partido. «Sin dato» reúne los partidos sin división confirmada. Mira cuántos partidos hay en cada grupo.',
};
// Datos de Comparar. Los 4 "General" los calcula la base (person_split_stats); el resto
// se calculan en el navegador con la línea de tiempo y
// los mismos grupos (splitBucket). p90: suma × 5400 / segundos; ratio: num / den en %.

async function renderCompare(filters, requestId) {
  // "Humanos rivales" se calcula en el navegador (la base no tiene ese grupo).
  // "División" también, porque la base agrupa el número de EA tal cual y desde el
  // 26-nov-2026 EA lo manda ×2 (la línea de tiempo ya llega traducida).
  // "rival" también, porque depende de nuestro nivel en cada partido.
  const local = ['opp_humans', 'division', 'rival'].includes(state.split);
  const rows = !filters.types.length ? [] : local ? clientSplitRows(state.split) : await api.getSplitStats(state.split, filters);
  if (requestId !== state.requestId) return;
  $('#split-help').textContent = SPLIT_HELP[state.split];
  const metric = METRIC[state.splitMetric] ? state.splitMetric : 'avg_rating';
  // Datos calculados en el navegador: se agregan a cada fila de la base como una columna más.
  if (!(metric in (rows[0] ?? {})) && METRIC[metric].theme !== 'General') {
    const extra = splitExtra(metric, state.split);
    for (const r of rows) r[metric] = extra.get(`${r.person_id}|${r.bucket}`) ?? null;
  }
  const low = Boolean(METRIC[metric].low);
  const buckets = [...new Map(rows.map((r) => [r.bucket, r.bucket_order])).entries()].sort((a, b) => a[1] - b[1]).map(([b]) => b);
  const people = new Map();
  for (const r of rows) {
    if (!people.has(r.person_id)) people.set(r.person_id, { name: r.person_name, total: 0, cells: {} });
    const p = people.get(r.person_id);
    p.total += Number(r.matches);
    p.cells[r.bucket] = r;
  }
  const list = [...people.entries()].filter(([, p]) => p.total >= state.minMatches).sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'));
  const max = Math.max(1, ...rows.map((r) => Number(r[metric] ?? 0)));
  const table = $('#compare-table');
  // Los grupos de división llegan como "División N" con el número de EA: se muestran como en el juego.
  const bucketLabel = (b) => {
    const m = /^División (\d+)$/.exec(b);
    return m ? { text: Number(m[1]) > 1 ? `División ${gameDivision(m[1])}` : TOP_DIVISION_NAME, title: divisionTitle(m[1]) } : { text: b, title: null };
  };
  const head = el(
    'thead',
    {},
    el(
      'tr',
      {},
      el('th', { scope: 'col' }, 'Jugador'),
      buckets.map((b) => el('th', { scope: 'col', title: bucketLabel(b).title }, bucketLabel(b).text)),
    ),
  );
  const body = el(
    'tbody',
    {},
    list.length
      ? list.map(([id, p]) => {
          const values = buckets
            .map((b) => p.cells[b]?.[metric])
            .filter((v) => v != null)
            .map(Number);
          const best = values.length > 1 ? (low ? Math.min(...values) : Math.max(...values)) : null;
          return el(
            'tr',
            { class: 'clickable', ...onActivate(() => openPerson(id)) },
            el('td', {}, playerCell(p.name)),
            buckets.map((b) => {
              const c = p.cells[b];
              if (!c) return el('td', { class: 'muted', title: 'Sin partidos en este grupo' }, '—');
              const v = c[metric];
              if (v == null) return el('td', { class: 'muted', title: 'Sin este dato en esos partidos' }, el('span', { class: 'muted small' }, `${c.matches} PJ · —`));
              return el(
                'td',
                {},
                el(
                  'span',
                  { class: `bar-cell ${best != null && Number(v) === best ? 'best' : ''}` },
                  el('span', { class: 'muted small' }, `${c.matches} PJ`),
                  el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.max(0, Math.min(100, (Number(v ?? 0) / max) * 100))}%` })),
                  el('span', { class: 'val' }, metric.endsWith('pct') ? fmtPct(v) : fmtNum(v, METRIC[metric].digits)),
                ),
              );
            }),
          );
        })
      : [emptyRow(buckets.length + 1)],
  );
  table.replaceChildren(head, body);
  renderSlope(list, buckets, metric, bucketLabel);
}

/** Diferencia con signo y color: positivo = al equipo le va mejor. */
function deltaCell(v, digits, suffix = '', muted = false) {
  if (v == null || Number.isNaN(v)) return el('td', { class: 'muted' }, '—');
  const text = `${v > 0 ? '+' : ''}${fmtNum(v, digits)}${suffix}`;
  return el('td', { class: muted ? 'muted' : v > 0 ? 'delta-up' : v < 0 ? 'delta-down' : null }, el(muted ? 'span' : 'strong', {}, text));
}

/**
 * Compañeros (antes "Duplas"; une las antiguas tablas "Duplas" y "Con y sin"):
 *  1. El equipo con y sin cada jugador (con gráfica de la diferencia en % de victorias).
 *  2. Un jugador elegido: cómo le va al equipo CON él junto a cada compañero, y SIN él.
 * Todo es correlación: también influyen el rival, la posición y la suerte.
 */
function renderPairs() {
  const roster = matchRoster(state.timeline);
  const all = [...roster.values()];
  const people = state.ranking.filter((r) => r.matches >= 1).sort((a, b) => b.matches - a.matches);
  $('#pairs-combos')?.replaceChildren(findCombos()); // Antes en Hallazgos

  // 1. Con y sin cada jugador
  const buttons = /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#impact-period button'));
  const drawImpact = (fromDebut) => {
    buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(fromDebut === (i === 0))));
    const sampleLabel = (n) => (n === 0 ? 'Sin contraste' : n < 5 ? 'Escasa' : n < 15 ? 'Limitada' : 'Amplia');
    const impact = teammateResults(all, people, fromDebut).filter((x) => x.a.n >= state.minMatches);
    $('#impact-context').textContent =
      (fromDebut ? 'Cada fila empieza en la primera aparición del jugador dentro de los filtros. ' : 'Incluye partidos anteriores a la primera aparición de cada jugador. ') +
      'Muestra según el grupo menor · Escasa de 1 a 4 PJ · Limitada de 5 a 14 · Amplia desde 15.';
    const warnings = impact.flatMap(({ p, overlaps }) => overlaps.map(({ name, n, total }) => el('li', {}, `${name} también faltó en ${n} de las ${total} ausencias de ${p.person_name}.`)));
    $('#impact-overlap').replaceChildren(
      ...(warnings.length
        ? [
            el(
              'details',
              {},
              el('summary', {}, 'Ausencias compartidas · ' + warnings.length),
              el(
                'p',
                { class: 'muted' },
                'Desde que ambos debutaron en el período, faltaron juntos al menos 5 veces y en el 80 % o más de las ausencias indicadas. Esto dificulta separar su efecto individual.',
              ),
              el('ul', {}, ...warnings),
            ),
          ]
        : []),
    );
    const cols = ['Jugador', 'PJ con / sin', '% vic. con', '% vic. sin', 'Δ vic. (pp)', 'Muestra', 'GF/PJ con / sin', 'GC/PJ con / sin', 'Dif./PJ con / sin', 'Δ dif./PJ'];
    $('#impact-table').replaceChildren(
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          cols.map((h, i) => el('th', { scope: 'col', class: i === 0 ? 'left' : null }, h)),
        ),
      ),
      el(
        'tbody',
        {},
        impact.length
          ? impact.map(({ p, a, b, delta }) =>
              el(
                'tr',
                {
                  class: `clickable${Math.min(a.n, b.n) < 5 ? ' low-sample' : ''}`,
                  title: Math.min(a.n, b.n) < 5 ? `Pocos partidos para ${p.person_name}: la diferencia no es confiable` : null,
                  ...onActivate(() => openPerson(p.person_id)),
                },
                el('td', {}, playerCell(p.person_name)),
                el('td', {}, `${a.n} / ${b.n}`),
                el('td', {}, fmtPct(a.winPct, 0)),
                el('td', {}, fmtPct(b.winPct, 0)),
                deltaCell(delta, 0, ' pp', Math.min(a.n, b.n) < 5),
                el('td', {}, sampleLabel(Math.min(a.n, b.n))),
                el('td', {}, `${fmtNum(a.gf, 2)} / ${fmtNum(b.gf, 2)}`),
                el('td', {}, `${fmtNum(a.ga, 2)} / ${fmtNum(b.ga, 2)}`),
                // Diferencia de goles por partido con y sin él.
                el('td', {}, `${fmtSigned2(a.gf - a.ga)} / ${b.n ? fmtSigned2(b.gf - b.ga) : '—'}`),
                deltaCell(b.n ? a.gf - a.ga - (b.gf - b.ga) : null, 2, '', Math.min(a.n, b.n) < 5),
              ),
            )
          : [emptyRow(cols.length, 'Sin datos para estos filtros.')],
      ),
    );
    renderImpactChart(impact.filter((x) => x.delta != null && x.b.n > 0));
  };
  buttons.forEach((btn, i) => {
    btn.onclick = () => drawImpact(i === 0);
  });
  drawImpact(buttons[0].getAttribute('aria-pressed') === 'true');
  renderPairMatrix(
    all,
    people.filter((p) => p.matches >= state.minMatches),
  );

  // 2. Un jugador: con él (junto a cada compañero) y sin él
  const sel = $('#pairs-person');
  if (!people.some((p) => p.person_id === state.pairsPerson)) state.pairsPerson = people[0]?.person_id ?? null;
  sel.replaceChildren(...people.map((p) => el('option', { value: p.person_id }, `${p.person_name} (${p.matches} PJ)`)));
  sel.value = String(state.pairsPerson ?? '');
  const X = people.find((p) => p.person_id === state.pairsPerson);
  if (!X) {
    $('#pairs-with').replaceChildren();
    $('#pairs-without').replaceChildren();
    return;
  }
  const withX = all.filter((m) => m.people.has(X.person_id));
  const withoutX = all.filter((m) => !m.people.has(X.person_id));
  const ratingOf = (id) => (m) => m.people.get(id)?.rating ?? null;
  const mates = people.filter((p) => p.person_id !== X.person_id);
  $('#pairs-with-title').textContent = `Con ${X.person_name}`;
  $('#pairs-without-title').textContent = `Sin ${X.person_name}`;

  const totalWith = teamResults(withX, ratingOf(X.person_id));
  const withRows = mates
    .map((y) => {
      const both = withX.filter((m) => m.people.has(y.person_id));
      return { y, s: teamResults(both, ratingOf(X.person_id)), ry: teamResults(both, ratingOf(y.person_id)).rating };
    })
    .filter((r) => r.s.n > 0)
    .sort((a, b) => b.s.n - a.s.n);
  const withCols = ['Junto a', 'PJ', 'V-E-D', '% Vic.', 'Dif. goles / PJ', `Calif. de ${X.person_name}`, 'Calif. del compañero'];
  $('#pairs-with').replaceChildren(
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        withCols.map((h, i) => el('th', { scope: 'col', class: i === 0 ? 'left' : null }, h)),
      ),
    ),
    el(
      'tbody',
      {},
      el(
        'tr',
        { class: 'total-row' },
        el('td', { class: 'left' }, el('strong', {}, 'Total con él')),
        el('td', {}, String(totalWith.n)),
        el('td', {}, vedText(totalWith)),
        el('td', {}, fmtPct(totalWith.winPct, 0)),
        deltaCell(totalWith.n ? totalWith.gf - totalWith.ga : null, 2),
        el('td', {}, fmtNum(totalWith.rating, 2)),
        el('td', { class: 'muted' }, '—'),
      ),
      withRows.length
        ? withRows.map(({ y, s, ry }) =>
            el(
              'tr',
              { class: `clickable${lowNote(s.n)}`, ...onActivate(() => openPerson(y.person_id)) },
              el('td', {}, playerCell(y.person_name)),
              el('td', {}, String(s.n)),
              el('td', {}, vedText(s)),
              el('td', {}, fmtPct(s.winPct, 0)),
              deltaCell(s.gf - s.ga, 2),
              el('td', {}, fmtNum(s.rating, 2)),
              el('td', {}, fmtNum(ry, 2)),
            ),
          )
        : emptyRow(withCols.length, 'Nunca jugó con otro jugador del club en estos partidos.'),
    ),
  );

  const totalWithout = teamResults(withoutX);
  const withoutRows = mates
    .map((y) => {
      const onlyY = withoutX.filter((m) => m.people.has(y.person_id));
      const s = teamResults(onlyY, ratingOf(y.person_id));
      const together = teamResults(
        withX.filter((m) => m.people.has(y.person_id)),
        ratingOf(y.person_id),
      );
      return { y, s, delta: s.rating != null && together.rating != null ? together.rating - s.rating : null };
    })
    .filter((r) => r.s.n > 0)
    .sort((a, b) => b.s.n - a.s.n);
  const withoutCols = ['Compañero', 'PJ', 'V-E-D', '% Vic.', 'Dif. goles / PJ', 'Calif. del compañero', `Cambio de calificación con ${X.person_name}`];
  $('#pairs-without').replaceChildren(
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        withoutCols.map((h, i) =>
          el('th', { scope: 'col', class: i === 0 ? 'left' : null, title: i === 6 ? `Calificación del compañero cuando juega con ${X.person_name} menos cuando juega sin él` : null }, h),
        ),
      ),
    ),
    el(
      'tbody',
      {},
      el(
        'tr',
        { class: 'total-row' },
        el('td', { class: 'left' }, el('strong', {}, 'Total sin él')),
        el('td', {}, String(totalWithout.n)),
        el('td', {}, totalWithout.n ? vedText(totalWithout) : '—'),
        el('td', {}, fmtPct(totalWithout.winPct, 0)),
        deltaCell(totalWithout.n ? totalWithout.gf - totalWithout.ga : null, 2),
        el('td', { class: 'muted' }, '—'),
        el('td', { class: 'muted' }, '—'),
      ),
      withoutRows.length
        ? withoutRows.map(({ y, s, delta }) =>
            el(
              'tr',
              { class: `clickable${lowNote(s.n)}`, ...onActivate(() => openPerson(y.person_id)) },
              el('td', {}, playerCell(y.person_name)),
              el('td', {}, String(s.n)),
              el('td', {}, vedText(s)),
              el('td', {}, fmtPct(s.winPct, 0)),
              deltaCell(s.gf - s.ga, 2),
              el('td', {}, fmtNum(s.rating, 2)),
              deltaCell(delta, 2),
            ),
          )
        : emptyRow(withoutCols.length, `${X.person_name} jugó todos los partidos de estos filtros.`),
    ),
  );
}

/**
 * Gráfica divergente: % de victorias con el jugador menos sin él. Dos colores
 * (azul = al equipo le va mejor con él; naranja = peor) y el número con signo al
 * lado, para no depender solo del color. El cero es la línea gris del centro.
 */
function renderImpactChart(list) {
  const box = $('#impact-chart');
  if (!list.length) {
    box.replaceChildren(el('p', { class: 'muted small' }, 'La gráfica necesita al menos un jugador con partidos en los que jugó y otros en los que faltó.'));
    return;
  }
  const sorted = [...list].sort((a, b) => b.delta - a.delta);
  const max = Math.max(...sorted.map((x) => Math.abs(x.delta))) || 1;
  box.replaceChildren(
    el(
      'div',
      { class: 'dbars', role: 'list' },
      sorted.map(({ p, a, b, delta }) =>
        el(
          'div',
          {
            class: `dbar${Math.min(a.n, b.n) < 5 ? ' low-sample' : ''}`,
            role: 'listitem',
            title: `${p.person_name}: el equipo gana el ${fmtNum(a.winPct, 0)} % con él (${a.n} PJ) y el ${fmtNum(b.winPct, 0)} % sin él (${b.n} PJ)`,
          },
          el('span', { class: 'dbar-name' }, p.person_name),
          el(
            'span',
            { class: 'dbar-track' },
            el('span', { class: 'dbar-neg' }, delta < 0 ? el('i', { style: `width:${(100 * -delta) / max}%` }) : null),
            el('span', { class: 'dbar-pos' }, delta > 0 ? el('i', { style: `width:${(100 * delta) / max}%` }) : null),
          ),
          el('span', { class: 'dbar-val' }, `${delta > 0 ? '+' : ''}${fmtNum(delta, 0)} pp`),
        ),
      ),
    ),
    el('p', { class: 'dbar-legend muted small' }, el('span', { class: 'sw pos' }), ' Mayor porcentaje de victorias con él  ', el('span', { class: 'sw neg' }), ' Mayor porcentaje de victorias sin él'),
  );
}

// ---------------------------------------------------------------------------
// Por posición
// ---------------------------------------------------------------------------

async function renderPositions(filters, requestId) {
  const rows = filters.types.length ? await api.getPositionStats(filters) : [];
  if (requestId !== state.requestId) return;
  const list = rows.filter((r) => r.player_position === state.position && r.matches >= state.minMatches).sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating));
  const isGk = state.position === 'goalkeeper';
  const cols = ['#', 'Jugador', 'PJ', 'Calif.', 'G', 'A', 'G+A por 90 min', 'Precisión de pase', '% de entradas ganadas', 'Vallas', '% MVP en sus partidos', '% Vic.'];
  $('#positions-table').replaceChildren(
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        cols.map((h, i) => el('th', { scope: 'col', class: i === 1 ? 'left' : i === 0 ? 'rank' : null }, h)),
      ),
    ),
    el(
      'tbody',
      {},
      list.length
        ? list.map((r, i) =>
            el(
              'tr',
              { class: 'clickable', ...onActivate(() => openPerson(r.person_id)) },
              el('td', { class: 'rank' }, String(i + 1)),
              el('td', { class: 'left' }, playerCell(r.person_name)),
              el('td', {}, fmtNum(r.matches)),
              el('td', { class: 'sorted' }, fmtNum(r.avg_rating, 2)),
              el('td', {}, fmtNum(r.goals)),
              el('td', {}, fmtNum(r.assists)),
              el('td', {}, fmtNum(r.ga_per90, 2)),
              el('td', {}, fmtPct(r.pass_accuracy_pct)),
              el('td', {}, fmtPct(r.tackle_success_pct)),
              el('td', {}, isGk || r.clean_sheets ? fmtNum(r.clean_sheets) : '—'),
              el('td', {}, fmtPct(r.mom_pct)),
              el('td', {}, fmtPct(r.win_pct)),
            ),
          )
        : [emptyRow(cols.length, `Nadie jugó de ${POS_LABEL[state.position].toLowerCase()} con estos filtros.`)],
    ),
  );
}

// ---------------------------------------------------------------------------
// Miembros (members/stats de EA)
// ---------------------------------------------------------------------------

/** Secciones que se abren con un enlace desde Mejor jugador, y su vista. Al volver atrás se regresa a la vista de la dirección. */
const SECTION_VIEWS = { '#con-y-sin': 'pairs', '#partidos-sin-guardar': 'members' };

const RECON_STATUS = {
  ok: { icon: '✓', label: 'Coincide con EA' },
  faltan: { icon: '⚠', label: 'Faltan' },
  extra: { icon: '•', label: 'Más datos guardados' },
  sin_datos: { icon: '–', label: 'Sin datos' },
};

let recon = { requestId: null, rows: null };

/** Comparación con EA del club abierto. El aviso, la tabla y Mejor jugador comparten una consulta por carga. */
function loadRecon(requestId) {
  if (recon.requestId !== requestId) recon = { requestId, rows: api.getReconciliation(state.clubId) };
  return recon.rows;
}

/** Compara con EA y muestra un aviso si algún miembro tiene datos sin capturar. */
async function renderReconAlert(requestId) {
  const rows = await loadRecon(requestId).catch(() => null);
  if (requestId !== state.requestId) return;
  showCoverage(rows);
}

function renderRecon(rows) {
  const diff = (v) => (v == null ? '—' : v === 0 ? '0' : fmtSigned(v));
  const cols = [
    'Estado',
    'Miembro',
    'Desde',
    'Partidos guardados / EA',
    'Diferencia de partidos',
    'Goles guardados / EA',
    'Diferencia de goles',
    'Asistencias guardadas / EA',
    'Diferencia de asistencias',
    'MVP guardados / EA',
    'Diferencia de MVP',
  ];
  $('#recon-table').replaceChildren(
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        cols.map((h, i) => el('th', { scope: 'col', class: i < 2 ? 'left' : null }, h)),
      ),
    ),
    el(
      'tbody',
      {},
      rows.length
        ? rows.map((r) => {
            const s = RECON_STATUS[r.status] ?? RECON_STATUS.sin_datos;
            return el(
              'tr',
              r.person_id
                ? {
                    class: 'clickable',
                    ...onActivate(() => {
                      // Sin evento hashchange: al salir del enlace no se vuelve a Mejor jugador.
                      history.replaceState(null, '', location.pathname + location.search);
                      setView('ranking');
                      openPerson(r.person_id);
                    }),
                  }
                : {},
              el('td', { class: 'left' }, el('span', { class: r.status === 'faltan' ? 'badge warn' : 'badge' }, `${s.icon} ${s.label}`)),
              el('td', { class: 'left' }, playerCell(r.member_name)),
              el('td', {}, fmtDate(`${r.first_date}T12:00:00Z`, false)),
              el('td', {}, `${fmtNum(r.cap_games)} / ${fmtNum(r.ea_games)}`),
              el('td', { class: r.diff_games < 0 ? 'sorted' : null }, diff(r.diff_games)),
              el('td', {}, `${fmtNum(r.cap_goals)} / ${fmtNum(r.ea_goals)}`),
              el('td', {}, diff(r.diff_goals)),
              el('td', {}, `${fmtNum(r.cap_assists)} / ${fmtNum(r.ea_assists)}`),
              el('td', {}, diff(r.diff_assists)),
              el('td', {}, `${fmtNum(r.cap_mom)} / ${fmtNum(r.ea_mom)}`),
              el('td', {}, diff(r.diff_mom)),
            );
          })
        : [emptyRow(cols.length, 'Aún no hay registros de EA para comparar lo que se guardó.')],
    ),
  );
}

/**
 * "¿Los datos son confiables?". Corre en vivo el
 * chequeo de la migración 030 (cada dato guardado frente al JSON original de EA) para el club
 * elegido. Cualquiera lo puede correr; también corre a diario (integrity.yml).
 */
async function renderIntegrity(requestId) {
  const box = $('#integrity-body');
  const run = async (recheck = false) => {
    const runRequestId = recheck ? state.requestId : requestId;
    box.replaceChildren(el('p', { class: 'muted' }, 'Comparando el registro guardado con los datos originales de EA…'));
    let r;
    try {
      r = await api.getIntegrityReport(state.clubId, recheck);
    } catch {
      if (runRequestId !== state.requestId) return;
      box.replaceChildren(el('p', { class: 'few-data' }, 'No se pudo verificar el registro. Intenta de nuevo.'), again());
      return;
    }
    if (runRequestId !== state.requestId) return;
    // 031: el resultado se reutiliza hasta 5 minutos (límite de costo para la base gratuita).
    const when = `${fmtDate(r.checked_at)}${r.cached ? ' (se vuelve a calcular como máximo cada 5 minutos)' : ''}`;
    const scope = `${fmtNum(r.matches)} partidos y ${fmtNum(r.player_rows)} registros de jugadores`;
    const missingRaw = r.matches - r.raw_matches;
    // Todo en una línea; la explicación,
    // en el desplegable de index.html.
    const meta = () => el('span', { class: 'muted small integrity-meta' }, `Revisado: ${when} · `, again());
    if (!r.mismatch_count) {
      box.replaceChildren(
        ...[
          el('p', { class: 'integrity-ok' }, el('strong', {}, '✔ Sin diferencias en los datos comparados'), el('span', { class: 'muted' }, ` · ${scope} en el registro.`), ' ', meta()),
          missingRaw > 0 ? el('p', { class: 'muted small' }, `Falta el registro original de EA de ${fmtNum(missingRaw)} partido${missingRaw === 1 ? '' : 's'}.`) : null,
        ].filter(Boolean),
      );
      return;
    }
    const label = (f) => f.replaceAll('_', ' ');
    box.replaceChildren(
      ...[
        el(
          'p',
          { class: 'integrity-bad' },
          el('strong', {}, `⚠ ${fmtNum(r.mismatch_count)} diferencia${r.mismatch_count === 1 ? '' : 's'} entre los datos guardados y el original de EA. `),
          `Alcance del registro: ${scope}.`,
        ),
        el(
          'div',
          { class: 'table-wrap' },
          el(
            'table',
            { class: 'data' },
            el(
              'thead',
              {},
              el(
                'tr',
                {},
                ['Partido', 'Jugador', 'Dato', 'Guardado', 'Según EA'].map((h, i) => el('th', { scope: 'col', class: i < 3 ? 'left' : null }, h)),
              ),
            ),
            el(
              'tbody',
              {},
              r.mismatches.map((m) =>
                el(
                  'tr',
                  {},
                  el('td', { class: 'left' }, m.played_at ? fmtDate(m.played_at) : '—'),
                  el('td', { class: 'left' }, m.player ?? '(el partido)'),
                  el('td', { class: 'left' }, label(m.field)),
                  el('td', {}, m.stored ?? '—'),
                  el('td', {}, m.from_ea ?? '—'),
                ),
              ),
            ),
          ),
        ),
        r.mismatch_count > r.mismatches.length ? el('p', { class: 'muted small' }, `Se muestran las primeras ${r.mismatches.length}.`) : null,
        el('p', {}, meta()),
      ].filter(Boolean),
    );
  };
  const again = () => el('button', { type: 'button', class: 'link-btn', onclick: () => run(true) }, 'Verificar de nuevo');
  await run();
}

async function renderMissingMatchIncidents(requestId) {
  const section = $('#recon-incidents');
  section.hidden = true;
  const clubId = state.clubId;
  const incidents = missingMatchIncidents(clubId);
  if (!incidents.length) return;

  const results = await Promise.allSettled(incidents.map(({ type, from, to }) => api.getMatches({ clubId, types: [type], from, to, excludeIncomplete: false })));
  if (requestId !== state.requestId) return;
  const pending = incidents.filter((incident, i) => {
    const result = results[i];
    return result.status === 'rejected' || !hasMatchingMatch(incident, result.value);
  });
  if (!pending.length) return;

  const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' });
  $('#recon-incident-list').replaceChildren(
    ...pending.map((incident) =>
      el(
        'li',
        {},
        el('div', { class: 'recon-incident-rival' }, incident.opponent),
        el('time', { class: 'muted small', datetime: incident.from.slice(0, 10) }, dateFormat.format(new Date(incident.from))),
        el('span', { class: 'recon-incident-score' }, `${incident.goalsFor}–${incident.goalsAgainst}`),
      ),
    ),
  );
  $('#recon-incidents-error').hidden = results.every((result) => result.status === 'fulfilled');
  section.hidden = false;
}

async function renderMembers(requestId) {
  renderIntegrity(requestId); // en paralelo: no espera a la conciliación
  const incidents = renderMissingMatchIncidents(requestId);
  const rowsVsEa = await loadRecon(requestId);
  if (requestId !== state.requestId) return;
  renderRecon(rowsVsEa);
  const cols = [
    ['Miembro', 'left'],
    ['Personaje', 'left'],
    ['Pos. favorita', 'left'],
    ['Media del Pro', null, 'Media que EA registra para el club'],
    ['Cambio en la media del Pro', null, 'Desde el primer registro'],
    ['PJ (EA, histórico)', null, 'Partidos según EA, desde que está en el club'],
    ['Goles (EA)', null],
    ['Asist. (EA)', null],
    ['% Vic.', null],
    ['Precisión de pase', null],
    ['% de tiros acertados según EA', null],
    ['MVP', null],
    ['Calif. (EA)', null],
    ['Capturados / EA', null, 'Desde la primera foto: partidos capturados por el colector / partidos que EA le sumó'],
  ];
  const rows = state.members;
  $('#members-table').replaceChildren(
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        cols.map(([h, cls, title]) => el('th', { scope: 'col', class: cls, title }, h)),
      ),
    ),
    el(
      'tbody',
      {},
      rows.length
        ? rows.map((m) => {
            const delta = m.pro_overall != null && m.first_overall != null ? m.pro_overall - m.first_overall : null;
            const ea = m.ea_games_since_first,
              got = m.captured_since_first;
            const missing = ea != null && got < ea;
            return el(
              'tr',
              m.person_id ? { class: 'clickable', ...onActivate(() => openPerson(m.person_id)) } : {},
              el('td', {}, playerCell(m.member_name)),
              el('td', { class: 'left' }, m.pro_name ?? '—'),
              el('td', { class: 'left' }, posBadge(m.favorite_position) ?? '—'),
              el('td', { class: 'sorted' }, fmtNum(m.pro_overall)),
              el('td', {}, delta == null ? '—' : fmtSigned(delta)),
              el('td', {}, fmtNum(m.games_played)),
              el('td', {}, fmtNum(m.goals)),
              el('td', {}, fmtNum(m.assists)),
              el('td', {}, fmtPct(m.win_rate, 0)),
              el('td', {}, fmtPct(m.pass_success_rate, 0)),
              el('td', {}, fmtPct(m.shot_success_rate, 0)),
              el('td', {}, fmtNum(m.man_of_the_match)),
              el('td', {}, fmtNum(m.rating_avg, 1)),
              el(
                'td',
                { title: missing ? 'EA sumó más partidos de los que capturamos: posible partido perdido' : null },
                missing ? [el('span', { class: 'warn-icon', 'aria-hidden': 'true' }, '⚠ '), `${got} / ${ea}`] : ea == null ? '—' : `${got} / ${ea}`,
              ),
            );
          })
        : [emptyRow(cols.length, 'Aún no hay totales de jugadores según EA.')],
    ),
  );
  await incidents;
}

// ---------------------------------------------------------------------------
// Club
// ---------------------------------------------------------------------------

function renderClub() {
  // La gráfica del nivel también respeta el período elegido (temporada, fechas o
  // últimos N partidos). Las fotos son diarias: se toman las de los días del período.
  const f = readFilters();
  const dayOf = (iso) => (iso ? iso.slice(0, 10) : null);
  const from = dayOf(f.from),
    to = f.to ? dayOf(f.to) : null;
  const snaps = (state.clubSnaps ?? []).filter((s) => (!from || s.snapshot_date >= from) && (!to || s.snapshot_date < to));
  const chartBox = $('#club-chart');
  measureSection($('#club-chart'), renderClub);
  chartBox.replaceChildren();
  drawLineChart(
    chartBox,
    snaps.filter((s) => s.skill_rating != null),
    {
      label: 'Nivel del club',
      value: (s) => s.skill_rating,
      date: (s) => `${s.snapshot_date}T12:00:00Z`,
      min: 0,
      max: 5000,
      pad: 25,
      step: 50,
      emptyText: 'Aún no hay registros diarios del nivel del club con estos filtros.',
      tooltip: (s) => [
        el(
          'div',
          {},
          el('strong', {}, `Nivel ${fmtNum(s.skill_rating)}`),
          s.current_division != null ? ` · ${gameDivision(s.current_division)}${Number(s.current_division) > 1 ? ' división' : ''}` : '',
        ),
        el('div', { class: 'muted' }, fmtDate(`${s.snapshot_date}T12:00:00Z`, false)),
      ],
    },
  );
  const weeklyBox = $('#club-weekly');
  measureSection($('#club-weekly'), renderClub);
  weeklyBox.replaceChildren();
  drawLineChart(weeklyBox, weeklyAverages(state.timeline), {
    label: 'Calificación media del equipo por semana',
    value: (w) => w.avg,
    date: (w) => `${w.week}T12:00:00Z`,
    min: 0,
    max: 10,
    pad: 0.5,
    emptyText: 'Sin partidos en este rango.',
    tooltip: (w) => [el('div', {}, el('strong', {}, fmtNum(w.avg, 2)), ` · ${w.n} PJ`), el('div', { class: 'muted' }, `Semana del ${fmtDate(`${w.week}T12:00:00Z`, false)}`)],
  });
  const games = [...matchRoster(state.timeline).values()].sort((a, b) => a.at.localeCompare(b.at));
  renderResultsByWeek($('#club-results'), games);
  renderGoalsPerMatch($('#club-goals'), games);
  renderDivisionPath($('#club-division'), games, state.timeline);
  // La tabla semanal (antes en Hallazgos) va junto a la gráfica semanal.
  $('#club-trends')?.replaceChildren(findTrends());
  renderSeasonCompare();
  // "Temporada actual" es lo último que dice EA, no depende del período.
  const last = (state.clubSnaps ?? []).at(-1);
  $('#club-season-card').replaceChildren(
    last
      ? el(
          'div',
          { class: 'season-grid' },
          tile('Partidos de temporada', fmtNum(last.season_games)),
          tile('Goles a favor / en contra', last.season_goals != null ? `${last.season_goals} : ${last.season_goals_against}` : '—'),
          // #7: la mejor división es la de todo el juego (la más alta que EA reporta), no la de esta temporada.
          Object.assign(tile('Mejor división en este juego', gameDivision(last.best_division) ?? '—'), { title: divisionTitle(last.best_division) ?? '' }),
          goalSplitTile(),
          // #7: ascensos y descensos de la temporada (038); sin la columna, se omiten en vez de mostrar los del juego.
          ...('season_promotions' in last ? [tile('Ascensos', fmtNum(last.season_promotions)), tile('Descensos', fmtNum(last.season_relegations))] : []),
          tile('Victorias, empates y derrotas en este juego', last.wins != null ? `${last.wins}-${last.draws}-${last.losses}` : '—'),
        )
      : el('p', { class: 'muted', style: 'padding: 0 18px 18px' }, 'Aún no hay registros de la temporada.'),
  );
}

// Se quitó "Logros en play-off". Los datos
// siguen guardándose en la base (ea_snapshots, vista v_playoff_achievements).

/**
 * Nuestros humanos frente a los
 * humanos rivales en los mismos partidos (026/027, sin identificar), por jugador y por 90
 * min o en proporción. Filtro de partidos: todos, victorias o derrotas.
 */
const VS_METRICS = [
  { label: 'Calificación media', kind: 'mean', num: (t) => Number(t.rating), ok: (t) => t.rating != null, digits: 2 },
  { label: 'Tiros por 90 min', kind: 'p90', num: (t) => Number(t.shots ?? 0) },
  {
    label: '% de tiros a puerta*',
    kind: 'ratio',
    num: (t) => Number(t.box_shots_on_exp ?? 0) + Number(t.outside_shots_on_exp ?? 0),
    den: (t) => ['box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'].reduce((a, k) => a + Number(t[k] ?? 0), 0),
    ok: (t) => t.box_shots_on_exp != null,
  },
  { label: 'Peligro por toque*', kind: 'ratio', num: ballDanger, den: ballTouches, ok: (t) => t.carries_exp != null, digits: 3 },
  { label: 'Pases completados por 90 min', kind: 'p90', num: (t) => Number(t.passes_made ?? 0) },
  { label: 'Precisión de pase', kind: 'ratio', num: (t) => Number(t.passes_made ?? 0), den: (t) => Number(t.pass_attempts ?? 0) },
  {
    label: '% de acierto en pases hacia adelante*',
    kind: 'ratio',
    num: (t) => Number(t.forward_passes_ok_exp ?? 0),
    den: (t) => Number(t.forward_passes_ok_exp ?? 0) + Number(t.forward_passes_failed_exp ?? 0),
    ok: (t) => t.forward_passes_ok_exp != null,
  },
  {
    label: '% de pases con aviso «debió pasar a otro»*',
    kind: 'ratio',
    low: true,
    num: (t) => Number(t.should_have_passed_exp ?? 0),
    den: (t) => Number(t.pass_attempts ?? 0),
    ok: (t) => t.should_have_passed_exp != null,
  },
  {
    label: 'Pérdidas por toque*',
    kind: 'ratio',
    low: true,
    num: (t) => Number(t.possession_lost_exp ?? 0),
    den: ballTouches,
    ok: (t) => t.possession_lost_exp != null && t.carries_exp != null,
    digits: 3,
  },
  { label: 'Entradas ganadas por 90 min', kind: 'p90', num: (t) => Number(t.tackles_made ?? 0) },
  { label: '% de entradas ganadas', kind: 'ratio', num: (t) => Number(t.tackles_made ?? 0), den: (t) => Number(t.tackle_attempts ?? 0) },
  { label: 'Intercepciones por 90 min*', kind: 'p90', num: (t) => Number(t.interceptions_exp ?? 0), ok: (t) => t.interceptions_exp != null },
  { label: 'Recuperaciones por 90 min*', kind: 'p90', num: (t) => Number(t.possession_won_exp ?? 0), ok: (t) => t.possession_won_exp != null },
  { label: 'Duelos aéreos ganados por 90 min*', kind: 'p90', num: (t) => Number(t.aerial_duels_won_exp ?? 0), ok: (t) => t.aerial_duels_won_exp != null },
  { label: 'Faltas por 90 min*', kind: 'p90', low: true, num: (t) => Number(t.fouls_exp ?? 0), ok: (t) => t.fouls_exp != null },
];

function renderUsVsThem(box) {
  if (!box) return;
  const msg = (t) => box.replaceChildren(el('p', { class: 'muted small chart-empty' }, t));
  if (!state.oppPlayers?.length) {
    msg(state.oppPlayers ? 'No hay datos de jugadores rivales con estos filtros. Prueba con más fechas.' : 'No se pudieron leer los datos de los rivales.');
    return;
  }
  const which = state.vsFilter ?? 'all';
  const { nGames, nOurs, nTheirs, items: values } = usVsThemData(VS_METRICS, which);
  const picker = el(
    'div',
    { class: 'ball-ctl' },
    el('span', { class: 'muted small' }, 'Partidos:'),
    el(
      'div',
      { class: 'segmented', role: 'group', 'aria-label': 'Partidos' },
      [
        ['all', 'Todos'],
        ['win', 'Victorias'],
        ['loss', 'Derrotas'],
      ].map(([k, label]) =>
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(which === k),
            onclick: () => {
              state.vsFilter = k;
              renderUsVsThem(box);
            },
          },
          label,
        ),
      ),
    ),
  );
  if (nGames < 3) {
    box.replaceChildren(picker, el('p', { class: 'muted small chart-empty' }, 'Hacen falta al menos 3 partidos con estos filtros.'));
    return;
  }
  const fmtV = (m, v) => (v == null ? '—' : m.kind === 'ratio' && !m.digits ? fmtPct(100 * v, 1) : fmtNum(v, m.digits ?? 2));
  const items = values.filter((x) => x.a != null && x.b != null && x.b !== 0 && x.a !== 0).map((x) => ({ ...x, r: x.m.low ? x.b / x.a : x.a / x.b }));
  const chart = divergingBars(
    items.map((x) => ({
      label: x.m.label,
      value: Math.log(Math.min(2.5, Math.max(0.4, x.r))) / Math.log(2.5),
      text: x.m.low ? `${fmtNum(Math.abs(100 * (x.a / x.b - 1)), 0)} % ${x.a < x.b ? 'menos' : 'más'}` : `${x.a >= x.b ? '+' : '−'}${fmtNum(Math.abs(100 * (x.a / x.b - 1)), 0)} %`,
      sub: `nosotros ${fmtV(x.m, x.a)} · rivales ${fmtV(x.m, x.b)}${x.m.low ? ' · menos es mejor' : ''}`,
      title: `${x.m.label}: nosotros ${fmtV(x.m, x.a)}, rivales ${fmtV(x.m, x.b)}, por jugador humano${x.m.kind === 'p90' ? ' y por 90 min' : ''}${x.m.low ? ' (menos es mejor)' : ''}.${x.m.label.includes('*') ? ' Dato experimental.' : ''}`,
    })),
    ['Ventaja del rival', 'Ventaja del club'],
  );
  box.replaceChildren(
    picker,
    chart,
    el(
      'p',
      { class: 'muted small' },
      `${nGames} partidos completos${which === 'win' ? ' ganados' : which === 'loss' ? ' perdidos' : ''}. Se comparan ${nOurs} actuaciones de campo del club y ${nTheirs} del rival en esos partidos. `,
      'Los datos muestran lo que hizo cada equipo frente al otro. * indica una estimación.',
    ),
  );
}

/**
 * "Por dónde nos hacen daño". Goles recibidos de
 * humanos rivales y de la IA, por posición del rival, y tiros del rival por zona en
 * victorias y derrotas. Medido el 2026-11-29: 91–93 % de los goles los meten humanos,
 * sobre todo delanteros; en derrotas nos tiran ~6,8 veces desde el área, en victorias ~3,5.
 */
function renderWhereHurt(box) {
  if (!box) return;
  const msg = (t) => box.replaceChildren(el('p', { class: 'muted small chart-empty' }, t));
  if (!state.oppPlayers?.length) {
    msg(state.oppPlayers ? 'No hay datos de jugadores rivales con estos filtros. Prueba con más fechas.' : 'No se pudieron leer los datos de los rivales.');
    return;
  }
  const games = rivalGames();
  if (games.length < 3) {
    msg('Hacen falta al menos 3 partidos con estos filtros.');
    return;
  }
  const N = (v) => Number(v ?? 0);
  const ga = games.reduce((a, g) => a + g.ga, 0);
  const humanGoals = games.reduce((a, g) => a + g.them.reduce((s, t) => s + N(t.goals), 0), 0);
  const aiGoals = Math.max(0, ga - humanGoals);
  const share = (x, tot) => (tot ? fmtPct((100 * x) / tot, 0) : '—');
  const tiles = el(
    'div',
    { class: 'season-grid' },
    tile('Goles recibidos por partido', fmtNum(ga / games.length, 2)),
    Object.assign(tile('De humanos rivales', `${humanGoals} (${share(humanGoals, ga)})`), { title: 'Goles que EA anota a jugadores humanos del rival' }),
    Object.assign(tile('De la IA rival', `${aiGoals} (${share(aiGoals, ga)})`), {
      title: 'Estimación de goles de la IA rival. Se restan los goles de jugadores humanos del rival a los goles recibidos. Puede incluir autogoles.',
    }),
  );
  // Por posición del rival.
  const byPos = new Map();
  for (const g of games)
    for (const t of g.them) {
      const p = t.position ?? 'otro';
      const e = byPos.get(p) ?? { goals: 0, shots: 0, sec: 0 };
      e.goals += N(t.goals);
      e.shots += N(t.shots);
      e.sec += N(t.seconds_played);
      byPos.set(p, e);
    }
  const shotsTot = [...byPos.values()].reduce((a, e) => a + e.shots, 0);
  const order = ['forward', 'midfielder', 'defender', 'goalkeeper'];
  const posRows = [...byPos].filter(([, e]) => e.goals || e.shots).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const posTable = el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ['Posición del rival', 'Goles', 'Tiros', 'Goles por jugador humano en 90 min'].map((h, i) => el('th', { scope: 'col', class: i ? '' : 'left' }, h)),
        ),
      ),
      el(
        'tbody',
        {},
        posRows.map(([p, e]) =>
          el(
            'tr',
            {},
            el('td', { class: 'left' }, POS_LABEL[p] ?? 'Posición sin identificar'),
            el('td', {}, `${e.goals} (${share(e.goals, humanGoals)})`),
            el('td', {}, `${e.shots} (${share(e.shots, shotsTot)})`),
            el('td', {}, e.sec ? fmtNum((e.goals * 5400) / e.sec, 2) : '—'),
          ),
        ),
      ),
    ),
  );
  // Victorias frente a derrotas.
  const zone = (g) => {
    let box = 0,
      out = 0,
      boxOn = 0,
      outOn = 0,
      hg = 0;
    for (const t of g.them) {
      box += N(t.box_shots_on_exp) + N(t.box_shots_off_exp);
      out += N(t.outside_shots_on_exp) + N(t.outside_shots_off_exp);
      boxOn += N(t.box_shots_on_exp);
      outOn += N(t.outside_shots_on_exp);
      hg += N(t.goals);
    }
    return { box, out, boxOn, outOn, ga: g.ga, ai: Math.max(0, g.ga - hg) };
  };
  const group = (list) => {
    const z = list.map(zone),
      n = list.length,
      s = (k) => z.reduce((a, x) => a + x[k], 0);
    return n
      ? { n, ga: s('ga') / n, ai: s('ai') / n, box: s('box') / n, out: s('out') / n, boxPct: s('box') ? (100 * s('boxOn')) / s('box') : null, outPct: s('out') ? (100 * s('outOn')) / s('out') : null }
      : null;
  };
  const cols = [
    ['Todos', group(games)],
    ['Victorias', group(games.filter((g) => g.outcome === 'win'))],
    ['Derrotas', group(games.filter((g) => g.outcome === 'loss'))],
  ].filter(([, x]) => x);
  const line = (label, f) =>
    el(
      'tr',
      {},
      el('td', { class: 'left' }, label),
      cols.map(([, x]) => el('td', {}, f(x))),
    );
  const resTable = el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col', class: 'left' }, 'Por partido'),
          cols.map(([k, x]) => el('th', { scope: 'col' }, `${k} (${/** @type {any} */ (x).n})`)),
        ),
      ),
      el(
        'tbody',
        {},
        line('Goles recibidos', (x) => fmtNum(x.ga, 2)),
        line('De la IA rival', (x) => fmtNum(x.ai, 2)),
        line('Tiros del rival desde el área*', (x) => fmtNum(x.box, 1)),
        line('Tiros del rival de afuera*', (x) => fmtNum(x.out, 1)),
        line('% de tiros a puerta desde el área*', (x) => (x.boxPct == null ? '—' : fmtPct(x.boxPct, 0))),
        line('% de tiros a puerta desde fuera del área*', (x) => (x.outPct == null ? '—' : fmtPct(x.outPct, 0))),
      ),
    ),
  );
  box.replaceChildren(
    tiles,
    el('p', { class: 'improve-title' }, 'Quién nos marca'),
    posTable,
    el('p', { class: 'improve-title' }, 'Desde dónde nos tiran'),
    resTable,
    el(
      'p',
      { class: 'muted small' },
      `${games.length} partidos completos con datos del rival. EA registra los goles de sus jugadores humanos. Los de la IA se estiman por diferencia. * indica una aproximación.`,
    ),
  );
}

/**
 * "Para mejorar como equipo".
 * 1) Victorias frente a derrotas: datos del equipo por jugador humano y por 90 min
 *    (así no pesa cuántos humanos éramos), sin partidos abandonados.
 * 2) Situaciones: puntos por partido según humanos propios y rivales, nivel del rival
 *    frente al nuestro, división y tipo de partido; las 3 peores y las 2 mejores con 4+ partidos.
 */
function renderTeamImprove(box, games, timeline) {
  const note = (t) => el('p', { class: 'muted small' }, t);
  const rows = timeline.filter((t) => !t.incomplete && Number(t.seconds_played) > 0);
  const n = (k) => (t) => Number(t[k] ?? 0);
  const METRICS = [
    { label: 'Tiros', p90: n('shots') },
    { label: 'Pases completados', p90: n('passes_made') },
    { label: 'Precisión de pase', pct: [n('passes_made'), n('pass_attempts')] },
    { label: 'Entradas ganadas', p90: n('tackles_made') },
    { label: '% de entradas ganadas', pct: [n('tackles_made'), n('tackle_attempts')] },
    { label: 'Intercepciones*', p90: n('interceptions_exp'), exp: 'interceptions_exp' },
    { label: 'Recuperaciones*', p90: n('possession_won_exp'), exp: 'possession_won_exp' },
    { label: 'Balones perdidos*', p90: n('possession_lost_exp'), exp: 'possession_lost_exp', low: true },
    { label: 'Regates*', p90: n('dribbles_exp'), exp: 'dribbles_exp' },
  ];
  const val = (list, m) => {
    const ok = m.exp ? list.filter((t) => t[m.exp] != null) : list;
    if (m.pct) {
      const d = ok.reduce((a, t) => a + m.pct[1](t), 0);
      return d ? (100 * ok.reduce((a, t) => a + m.pct[0](t), 0)) / d : null;
    }
    const s = ok.reduce((a, t) => a + Number(t.seconds_played), 0);
    return s ? (5400 * ok.reduce((a, t) => a + m.p90(t), 0)) / s : null;
  };
  const wins = rows.filter((t) => t.outcome === 'win'),
    losses = rows.filter((t) => t.outcome === 'loss');
  const nW = new Set(wins.map((t) => t.match_id)).size,
    nL = new Set(losses.map((t) => t.match_id)).size;
  let wl;
  if (nW < 3 || nL < 3) wl = note('Hacen falta al menos 3 victorias y 3 derrotas (sin abandonos) para comparar.');
  else {
    const diffs = METRICS.map((m) => ({ m, w: val(wins, m), l: val(losses, m) }))
      .filter((x) => x.w != null && x.l != null && x.l !== 0)
      .map((x) => ({ ...x, d: x.w / x.l - 1 }))
      .filter((x) => Math.abs(x.d) >= 0.1)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
      .slice(0, 5);
    const fmtV = (x, v) => (x.m.pct ? `${fmtNum(v, 1)} %` : fmtNum(v, 2));
    // Derecha (azul): más en las victorias; izquierda (naranja): más en las derrotas.
    wl = diffs.length
      ? divergingBars(
          diffs
            .sort((a, b) => b.d - a.d)
            .map((x) => ({
              label: x.m.label,
              value: Math.log(Math.min(2.5, Math.max(0.4, x.w / x.l))) / Math.log(2.5),
              text: `${x.d > 0 ? '+' : '−'}${fmtNum(Math.abs(100 * x.d), 0)} %`,
              sub: `victorias ${fmtV(x, x.w)} · derrotas ${fmtV(x, x.l)}${x.m.low ? ' · menos es mejor' : ''}`,
              title: `${x.m.label}: ${fmtV(x, x.w)} en las victorias y ${fmtV(x, x.l)} en las derrotas, por jugador y por 90 min${x.m.exp ? '. Dato experimental' : ''}`,
            })),
          ['Más en las derrotas', 'Más en las victorias'],
        )
      : note('Ningún dato cambia más de un 10 % entre victorias y derrotas.');
  }
  // Situaciones: puntos por partido por grupo.
  const rivalText = new Map(RIVAL_GROUPS.map((g, i) => [g, ['contra rivales superiores', 'contra rivales parejos', 'contra rivales inferiores'][i]]));
  const first = new Map();
  for (const t of timeline) if (!first.has(t.match_id)) first.set(t.match_id, t);
  const pts = (g) => (g.outcome === 'win' ? 3 : g.outcome === 'draw' ? 1 : 0);
  const ppmAll = games.length ? games.reduce((a, g) => a + pts(g), 0) / games.length : 0;
  /** @type {Array<[string, (t: any) => string | null]>} */
  const dims = [
    ['humanos propios', (t) => (t.team_size ? `con ${t.team_size} humanos nuestros` : null)],
    ['humanos rivales', (t) => (t.opponent_humans != null ? `contra ${t.opponent_humans} humanos rivales` : null)],
    ['rival', (t) => rivalText.get(rivalGroup(t)) ?? null],
    ['división', (t) => (t.club_division == null ? null : `en ${Number(t.club_division) > 1 ? `${gameDivision(t.club_division)} división` : TOP_DIVISION_NAME}`)],
    ['tipo', (t) => (TYPE_LABEL[t.match_type] ? `en ${TYPE_LABEL[t.match_type].toLowerCase()}` : null)],
  ];
  const groups = [];
  for (const [, f] of dims) {
    const acc = new Map();
    for (const g of games) {
      const t = first.get(g.id);
      const k = t ? f(t) : null;
      if (!k) continue;
      const a = acc.get(k) ?? { n: 0, p: 0 };
      a.n++;
      a.p += pts(g);
      acc.set(k, a);
    }
    if (acc.size < 2) continue; // un solo grupo: nada que comparar
    for (const [k, a] of acc) if (a.n >= 4) groups.push({ k, n: a.n, ppm: a.p / a.n });
  }
  const worst = [...groups]
    .filter((x) => x.ppm < ppmAll - 0.15)
    .sort((a, b) => a.ppm - b.ppm)
    .slice(0, 3);
  const best = [...groups]
    .filter((x) => x.ppm > ppmAll + 0.15)
    .sort((a, b) => b.ppm - a.ppm)
    .slice(0, 2);
  // Barras de puntos por partido (0–3) con una marca en el promedio del equipo:
  // naranja por debajo, azul por encima.
  const sitList = [...worst, ...best.reverse()];
  const sits = sitList.length
    ? el(
        'div',
        { class: 'hbars' },
        sitList.map((x) =>
          el(
            'div',
            { class: `hbar static ${x.ppm < ppmAll ? 'below' : 'above'}`, title: `${x.k}: ${fmtNum(x.ppm, 2)} puntos por partido en ${x.n} partidos (promedio del equipo: ${fmtNum(ppmAll, 2)})` },
            el('span', { class: 'hbar-name' }, x.k.charAt(0).toUpperCase() + x.k.slice(1)),
            el(
              'span',
              { class: 'hbar-track avg-track', 'aria-hidden': 'true' },
              el('i', { style: `width:${(100 * x.ppm) / 3}%` }),
              el('b', { class: 'avg-mark', style: `left:${(100 * ppmAll) / 3}%` }),
            ),
            el('span', { class: 'hbar-val' }, el('strong', {}, fmtNum(x.ppm, 2)), el('span', { class: 'muted small' }, ` · ${x.n} PJ`)),
          ),
        ),
      )
    : note('Ninguna situación con 4+ partidos se aleja claramente del promedio.');
  box.replaceChildren(
    el(
      'div',
      { class: 'improve', style: 'padding: 0 18px 18px' },
      el(
        'div',
        { class: 'grid-2' },
        el(
          'div',
          {},
          el('p', { class: 'improve-title' }, 'Victorias frente a derrotas'),
          wl,
          note('Las cantidades se expresan por 90 min de juego de los jugadores humanos. Los porcentajes conservan su unidad. Se usan partidos completos.'),
        ),
        el(
          'div',
          {},
          el('p', { class: 'improve-title' }, 'Dónde nos va peor y mejor'),
          sits,
          note(
            `La raya marca el promedio del club con estos filtros (${fmtNum(ppmAll, 2)} puntos por partido). Cada grupo tiene al menos 4 partidos. Un rival es superior o inferior si su nivel se aleja más de ${RIVAL_EVEN_GAP} puntos del nuestro en ese partido. Si no, es parejo.`,
          ),
        ),
      ),
    ),
  );
}

/**
 * División de cada partido, en escalones (arriba la más alta). Sale de
 * club_division de cada partido (anotada al capturar o, si falta, la foto del día).
 * El color del punto es el del resultado, con la letra en la ayuda.
 */
function renderDivisionPath(box, games, timeline) {
  if (!measureSection(box, () => renderDivisionPath(box, games, timeline))) return;
  const divOf = new Map(timeline.filter((t) => t.club_division != null).map((t) => [t.match_id, Number(t.club_division)]));
  const list = games.filter((g) => divOf.has(g.id));
  if (list.length < 2) {
    box.replaceChildren(el('p', { class: 'muted small chart-empty' }, list.length ? 'Hace falta más de un partido con división registrada.' : 'Sin partidos con división registrada en este rango.'));
    return;
  }
  const divs = list.map((g) => divOf.get(g.id));
  const top = Math.min(...divs),
    bottom = Math.max(...divs);
  const levels = [];
  for (let d = top; d <= bottom; d++) levels.push(d);
  // #7: cada temporada que empieza dentro del rango se marca con una línea entre su primer
  // partido y el anterior (si un filtro deja varias juntas, una sola marca las nombra todas).
  // Al empezar una temporada todos los clubes vuelven a la 5ª: el escalón se corta ahí para
  // que la vuelta no parezca un descenso.
  const starts = new Map();
  for (const season of [...(state.seasons ?? [])].sort((a, b) => a.season_no - b.season_no)) {
    const i = list.findIndex((g) => g.at >= season.started_at);
    if (i > 0) starts.set(i, [...(starts.get(i) ?? []), season]);
  }
  const seasonsLabel = (nos) => (nos.length === 1 ? `Temporada ${nos[0].season_no}` : `Temporadas ${nos.map((x) => x.season_no).join(' y ')}`);
  const startsText = [...starts.values()].map((nos) => `; ${nos.length === 1 ? 'empieza la' : 'empiezan las'} ${seasonsLabel(nos).toLowerCase()} el ${fmtDate(nos.at(-1).started_at, false)}`).join('');
  const W = widthOf(box),
    H = Math.max(140, 60 + 34 * levels.length),
    L = 92,
    R = 14,
    T = 14,
    B = 26;
  const sx = (i) => L + (list.length === 1 ? 0 : (i / (list.length - 1)) * (W - L - R));
  const sy = (d) => T + (levels.length === 1 ? (H - T - B) / 2 : ((d - top) / (bottom - top)) * (H - T - B));
  const s = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    class: 'pchart-svg',
    role: 'img',
    'aria-label': `División de cada uno de los ${list.length} partidos, de ${gameDivision(divs[0])} a ${gameDivision(divs.at(-1))}${startsText}`,
  });
  for (const d of levels)
    s.append(
      svg('line', { x1: L, x2: W - R, y1: sy(d), y2: sy(d), class: 'grid-line' }),
      svgText(L - 8, sy(d) + 4, d > 1 ? `${gameDivision(d)} división` : TOP_DIVISION_NAME, { class: 'axis', 'text-anchor': 'end' }),
    );
  const pts = list.map((g, i) => [sx(i), sy(divOf.get(g.id))]);
  for (const [i, nos] of starts) {
    const x = (pts[i - 1][0] + pts[i][0]) / 2;
    const nearEnd = x > W - R - 90;
    s.append(
      svg('line', { x1: x, x2: x, y1: T - 4, y2: H - B, class: 'season-line' }),
      svgText(nearEnd ? x - 4 : x + 4, T + 4, seasonsLabel(nos), { class: 'axis', 'text-anchor': nearEnd ? 'end' : 'start' }),
    );
  }
  // Escalón: horizontal hasta el partido siguiente y luego vertical.
  const path = pts.map(([x, y], i) => (i === 0 || starts.has(i) ? `M${x} ${y}` : `H${x} V${y}`)).join(' ');
  s.append(svg('path', { d: path, class: 'step-line' }));
  list.forEach((g, i) => {
    const c = svg('circle', { cx: pts[i][0], cy: pts[i][1], r: 4, class: `dot-${g.outcome ?? 'none'}` });
    svgTitle(c, `${fmtDate(g.at, false)} · ${gameDivision(divOf.get(g.id))}${divOf.get(g.id) > 1 ? ' división' : ''} · ${OUTCOME[g.outcome]?.label ?? '—'} ${g.gf}-${g.ga}`);
    s.append(c);
  });
  s.append(svgText(L, H - 6, fmtDate(list[0].at, false), { class: 'axis' }), svgText(W - R, H - 6, fmtDate(list.at(-1).at, false), { class: 'axis', 'text-anchor': 'end' }));
  box.replaceChildren(
    s,
    el(
      'p',
      { class: 'chart-legend muted small' },
      ['win', 'draw', 'loss'].map((o) => el('span', {}, el('span', { class: `sw seg-${o}` }), ` ${OUTCOME[o].letter} ${OUTCOME[o].label}  `)),
    ),
  );
}

/**
 * Resultados del equipo según los humanos del rival (023): puntos por partido
 * en barras, con PJ y goles a favor y en contra por partido de cada grupo.
 */
function renderTeamByOppHumans(box, games, timeline) {
  const oppOf = new Map(timeline.filter((t) => t.opponent_humans != null).map((t) => [t.match_id, Number(t.opponent_humans)]));
  const groups = new Map();
  for (const g of games) {
    if (!oppOf.has(g.id)) continue;
    const k = oppOf.get(g.id);
    const a = groups.get(k) ?? { n: 0, pts: 0, gf: 0, ga: 0, ours: 0 };
    a.n++;
    a.pts += g.outcome === 'win' ? 3 : g.outcome === 'draw' ? 1 : 0;
    a.gf += g.gf;
    a.ga += g.ga;
    a.ours += g.people.size;
    groups.set(k, a);
  }
  if (!groups.size) {
    box.replaceChildren(el('p', { class: 'muted small chart-empty' }, 'Sin partidos con el dato de humanos rivales en este rango.'));
    return;
  }
  const list = [...groups].sort((a, b) => a[0] - b[0]);
  box.replaceChildren(
    el(
      'div',
      { class: 'hbars', role: 'list' },
      list.map(([k, a]) => {
        const ppm = a.pts / a.n;
        return el(
          'div',
          {
            class: `hbar static${a.n < 3 ? ' low-sample' : ''}`,
            role: 'listitem',
            title: `${a.n} partidos contra ${k} humanos · ${fmtNum(ppm, 2)} puntos por partido · goles ${fmtNum(a.gf / a.n, 2)} a favor y ${fmtNum(a.ga / a.n, 2)} en contra por partido · nosotros éramos ${fmtNum(a.ours / a.n, 1)} en promedio`,
          },
          el('span', { class: 'hbar-name' }, `${k} ${k === 1 ? 'jugador humano' : 'jugadores humanos'} del rival`),
          el('span', { class: 'hbar-track', 'aria-hidden': 'true' }, el('i', { style: `width:${(100 * ppm) / 3}%` })),
          el('span', { class: 'hbar-val' }, el('strong', {}, fmtNum(ppm, 2)), el('span', { class: 'muted small' }, ` pts · ${a.n} PJ · ${fmtNum(a.gf / a.n, 1)}-${fmtNum(a.ga / a.n, 1)}`)),
        );
      }),
    ),
    el(
      'p',
      { class: 'muted small' },
      'La barra indica puntos por partido (3 por victoria, 1 por empate). Al lado están los partidos y los goles a favor y en contra por partido. En gris, menos de 3 partidos.',
    ),
  );
}

/**
 * Resultados por semana: columnas apiladas de victorias, empates y derrotas. Los
 * colores de resultado son los mismos de las fichas V/E/D y la leyenda lleva la letra,
 * para no depender solo del color.
 */
function renderResultsByWeek(box, games) {
  if (!games.length) {
    box.replaceChildren(el('p', { class: 'muted chart-empty' }, 'Sin partidos en este rango.'));
    return;
  }
  const weeks = new Map();
  for (const g of games) {
    const k = weekKey(g.at);
    if (!weeks.has(k)) weeks.set(k, { win: 0, draw: 0, loss: 0 });
    if (weeks.get(k)[g.outcome] != null) weeks.get(k)[g.outcome]++;
  }
  const list = [...weeks].sort((a, b) => a[0].localeCompare(b[0])).slice(-16);
  const max = Math.max(...list.map(([, w]) => w.win + w.draw + w.loss));
  box.replaceChildren(
    el(
      'div',
      { class: 'vcols', role: 'img', 'aria-label': list.map(([k, w]) => `Semana del ${fmtDate(`${k}T12:00:00Z`, false)}: ${w.win} V, ${w.draw} E, ${w.loss} D`).join('; ') },
      list.map(([k, w]) =>
        el(
          'div',
          { class: 'vcol', title: `Semana del ${fmtDate(`${k}T12:00:00Z`, false)}: ${w.win} victorias, ${w.draw} empates, ${w.loss} derrotas` },
          el('span', { class: 'vcol-total' }, String(w.win + w.draw + w.loss)),
          el(
            'div',
            { class: 'vcol-stack', style: `height:${(100 * (w.win + w.draw + w.loss)) / max}%` },
            ['loss', 'draw', 'win'].map((o) => (w[o] ? el('i', { class: `seg-${o}`, style: `flex:${w[o]}` }) : null)),
          ),
          el('span', { class: 'vcol-label' }, shortDay(`${k}T12:00:00Z`)),
        ),
      ),
    ),
    el(
      'p',
      { class: 'chart-legend muted small' },
      ['win', 'draw', 'loss'].map((o) => el('span', {}, el('span', { class: `sw seg-${o}` }), ` ${OUTCOME[o].letter} ${OUTCOME[o].label}  `)),
    ),
  );
}

/**
 * Goles a favor y en contra de cada partido (los últimos 20), en columnas pareadas.
 * Mismo eje para las dos series (no hay doble eje). Los abandonados van atenuados
 * y con su etiqueta en la ayuda: su marcador lo asigna EA.
 */
function renderGoalsPerMatch(box, games) {
  if (!games.length) {
    box.replaceChildren(el('p', { class: 'muted chart-empty' }, 'Sin partidos en este rango.'));
    return;
  }
  const list = games.slice(-20);
  const max = Math.max(1, ...list.map((g) => Math.max(g.gf, g.ga)));
  box.replaceChildren(
    el(
      'div',
      { class: 'vpairs', role: 'img', 'aria-label': `Goles a favor y en contra de los últimos ${list.length} partidos` },
      list.map((g) =>
        el(
          'div',
          {
            class: `vpair${g.incomplete ? ' abandoned' : ''}`,
            title: `${fmtDate(g.at)} · ${OUTCOME[g.outcome]?.label ?? ''} ${g.gf}–${g.ga}${g.incomplete ? ' · Abandonado · marcador según EA' : ''}`,
          },
          el('div', { class: 'vpair-bars' }, el('i', { class: 'gf', style: `height:${(100 * g.gf) / max}%` }), el('i', { class: 'ga', style: `height:${(100 * g.ga) / max}%` })),
          el('span', { class: `result ${g.outcome} mini` }, OUTCOME[g.outcome]?.letter ?? '?'),
        ),
      ),
    ),
    el('p', { class: 'chart-legend muted small' }, el('span', { class: 'sw gf' }), ' A favor  ', el('span', { class: 'sw ga' }), ' En contra · más viejo a la izquierda'),
  );
}

// ---------------------------------------------------------------------------
// Detalle de jugador
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// "Puntos fuertes y para mejorar". Compara al jugador con
// los demás en su posición principal, dato por dato (los mismos de la fórmula, SUB),
// sin ajustes: valores tal cual, para que se lean fácil. Prioriza lo que más se
// relaciona con ganar según la revisión con datos del 2026-11-22: ataque 1, defensa
// 0,8 y pase 0,5. Solo datos con 5+ partidos suyos y de los demás ahí.
// ---------------------------------------------------------------------------
const IMPROVE_IMPORTANCE = { attack: 1, defense: 0.8, passing: 0.5, defenseGk: 1 };

/**
 * Barras divergentes desde el centro. items: { label, value (−1..1), text, title, sub }.
 * Negativo = izquierda (naranja), positivo = derecha (azul). legend: [izquierda, derecha].
 * El texto de cada fila dice el número, así no se depende solo del color.
 */
function divergingBars(items, legend) {
  return el(
    'div',
    { class: 'dbars improve-bars', role: 'list' },
    items.map((x) =>
      el(
        'div',
        { class: 'dbar', role: 'listitem', title: x.title, tabindex: '0' },
        el('span', { class: 'dbar-name' }, x.label, x.sub ? el('span', { class: 'dbar-sub' }, x.sub) : null),
        el(
          'span',
          { class: 'dbar-track' },
          el('span', { class: 'dbar-neg' }, x.value < 0 ? el('i', { style: `width:${Math.min(100, 100 * -x.value)}%` }) : null),
          el('span', { class: 'dbar-pos' }, x.value > 0 ? el('i', { style: `width:${Math.min(100, 100 * x.value)}%` }) : null),
        ),
        el('span', { class: 'dbar-val' }, x.text),
      ),
    ),
    el('p', { class: 'dbar-legend muted small' }, el('span', { class: 'sw neg' }), ` ${legend[0]}  `, el('span', { class: 'sw pos' }), ` ${legend[1]}`),
  );
}

/**
 * "Puntos fuertes y para mejorar" con selector "Comparar con".
 * Todos los humanos (por defecto) = compañeros habituales + humanos rivales de esa posición
 * (026/027, sin identificar): "un jugador de nuestro nivel". Compañeros = como antes.
 */
function improveBlock(personId) {
  const box = el('div', { class: 'improve-block' });
  const draw = () => {
    const ref = state.improveRef === 'team' || !state.oppPlayers?.length ? 'team' : 'all';
    const picker = el(
      'div',
      { class: 'ball-ctl improve-ref' },
      el('span', { class: 'muted small' }, 'Comparar con:'),
      el(
        'div',
        { class: 'segmented', role: 'group', 'aria-label': 'Comparar con' },
        [
          ['all', 'Todos los humanos'],
          ['team', 'Compañeros'],
        ].map(([k, label]) =>
          el(
            'button',
            {
              type: 'button',
              'aria-pressed': String(ref === k),
              disabled: k === 'all' && !state.oppPlayers?.length ? '' : null,
              title: k === 'all' ? 'Compañeros y rivales que jugaron en su posición principal.' : 'Solo los compañeros del club que juegan esa posición',
              onclick: () => {
                state.improveRef = k;
                draw();
              },
            },
            label,
          ),
        ),
      ),
    );
    box.replaceChildren(picker, improveSection(personId, ref));
  };
  draw();
  return box;
}

function improveSection(personId, ref = 'team') {
  const all = state.timeline.filter((t) => t.position && Number(t.seconds_played) > 0);
  const mine = all.filter((t) => t.person_id === personId);
  const note = (text) => el('p', { class: 'muted small' }, text);
  if (mine.length < IMPROVE_MIN) return note(`Hacen falta al menos ${IMPROVE_MIN} partidos con estos filtros para comparar.`);
  const secs = new Map();
  for (const t of mine) secs.set(t.position, (secs.get(t.position) ?? 0) + Number(t.seconds_played));
  const pos = [...secs].sort((a, b) => b[1] - a[1])[0][0];
  const posName = (POS_LABEL[pos] ?? 'Posición sin identificar').toLowerCase();
  const posRows = mine.filter((t) => t.position === pos);
  if (posRows.length < IMPROVE_MIN) return note(`Hacen falta al menos ${IMPROVE_MIN} partidos de ${posName} para comparar (tiene ${posRows.length}).`);
  // Referencia: los demás en esa posición, solo quienes la jugaron 3+ veces (sin ocasionales);
  // con "Todos los humanos" se suman los humanos rivales de esa posición.
  const reference = (keep) => {
    const count = new Map();
    for (const t of all) if (t.position === pos && t.person_id !== personId && keep(t)) count.set(t.person_id, (count.get(t.person_id) ?? 0) + 1);
    const mates = all.filter((t) => t.position === pos && t.person_id !== personId && keep(t) && count.get(t.person_id) >= 3);
    const rivals = ref === 'all' ? (state.oppPlayers ?? []).filter((t) => t.position === pos && Number(t.seconds_played) > 0 && keep(t)) : [];
    return { mates, rivals, peers: [...mates, ...rivals] };
  };
  // #169: EA solo da 4 posiciones, así que primero se compara con la misma familia de
  // arquetipo (la de más minutos suyos en esa posición); si no alcanza, con la posición sola.
  // Arquetipos desconocidos o sin dato no entran en ninguna familia.
  const famSecs = new Map();
  for (const t of posRows) {
    const f = knownArchFamily(t.archetype_id);
    if (f) famSecs.set(f, (famSecs.get(f) ?? 0) + Number(t.seconds_played));
  }
  const myFam = pos === 'goalkeeper' ? null : ([...famSecs].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null);
  const inFam = (t) => knownArchFamily(t.archetype_id) === myFam;
  const famRows = myFam ? posRows.filter(inFam) : [];
  const famRef = myFam ? reference(inFam) : null;
  const posRef = reference(() => true);
  const byFam = famRows.length >= IMPROVE_MIN && famRef.peers.length >= IMPROVE_MIN;
  const { mates, rivals, peers } = byFam ? famRef : posRef;
  const myRows = byFam ? famRows : posRows;
  const refName = byFam ? `${posName} de arquetipo ${ARCH_FAMILY_LABEL[myFam]}` : posName;
  if (posRef.peers.length < IMPROVE_MIN) return note(`No hay suficientes partidos de otros jugadores como ${posName} para comparar.`);
  const rating = { label: 'Calificación', kind: 'mean', num: (t) => Number(t.rating), ok: (t) => t.rating != null };
  // Prioridad de ataque y defensa según la familia de su arquetipo, como en Mejor jugador
  // (ofensivo 20/10, equilibrado 15/15, defensivo 10/20 → relativo a 15).
  const fam = new Map();
  for (const t of myRows) fam.set(archFamily(t.archetype_id), (fam.get(archFamily(t.archetype_id)) ?? 0) + Number(t.seconds_played));
  const famTot = [...fam.values()].reduce((a, v) => a + v, 0) || 1;
  const famW = (k) => [...fam].reduce((a, [f, s]) => a + (s / famTot) * (ARCH_SPLIT[f][k] / 15), 0);
  const importance = { ...IMPROVE_IMPORTANCE, attack: IMPROVE_IMPORTANCE.attack * famW('attack'), defense: IMPROVE_IMPORTANCE.defense * famW('defense') };
  const nPeers = new Set(mates.map((t) => t.person_id)).size;
  /** @type {Array<[string, any[]]>} */
  const groups =
    pos === 'goalkeeper'
      ? [['defenseGk', SUB.defenseGk]]
      : [
          ['rating', [rating]],
          ['attack', SUB.attack],
          ['defense', SUB.defense],
          ['passing', [...SUB.passing, ...SUB.ballcare]],
        ];
  const items = [];
  for (const [g, specs] of groups) {
    for (const s of specs) {
      // Si al arquetipo le faltan valores de este dato, ese dato se compara con la posición completa.
      let a = byFam ? improveValue(myRows, s) : null,
        b = byFam ? improveValue(peers, s) : null,
        refOf = 'del arquetipo';
      if (a == null || b == null) {
        a = improveValue(posRows, s);
        b = improveValue(posRef.peers, s);
        refOf = 'de la posición';
      }
      if (a == null || b == null || b === 0 || (a === 0 && b === 0)) continue;
      const r = s.low ? (a === 0 ? 2.5 : b / a) : a / b; // > 1 = mejor que los demás
      if (Math.abs(r - 1) < 0.1) continue; // menos del 10 %: no se destaca
      items.push({ s, a, b, r, refOf, score: Math.abs(Math.log(Math.min(2.5, Math.max(0.25, r)))) * (importance[g] ?? 1) });
    }
  }
  const refOf = byFam ? 'del arquetipo' : 'de la posición';
  const fmt = (s, v) => (s.kind === 'ratio' && !/por partido/.test(s.label) ? `${fmtNum(100 * v, 1)} %` : fmtNum(v, 2));
  const top = (list) => list.sort((p, q) => q.score - p.score).slice(0, 3);
  const weak = top(items.filter((x) => x.r < 1)),
    strong = top(items.filter((x) => x.r > 1));
  // Gráfica divergente: a la izquierda (naranja) lo que está por debajo de los
  // demás, a la derecha (azul) lo que está por encima. El largo es la razón en escala
  // logarítmica (×2 y ×½ miden lo mismo), hasta ×2,5.
  const rows = [...weak.sort((p, q) => p.r - q.r), ...strong.sort((p, q) => p.r - q.r)];
  const chart = rows.length
    ? divergingBars(
        rows.map((x) => ({
          label: x.s.label.replace(/^Arquero: /, ''),
          value: Math.log(Math.min(2.5, Math.max(0.4, x.r))) / Math.log(2.5),
          // En los datos donde menos es mejor, el signo confunde junto a una barra azul: se dice "menos"/"más".
          text: x.s.low ? `${fmtNum(Math.abs(100 * (x.a / x.b - 1)), 0)} % ${x.a < x.b ? 'menos' : 'más'}` : `${x.a >= x.b ? '+' : '−'}${fmtNum(Math.abs(100 * (x.a / x.b - 1)), 0)} %`,
          title: `${x.s.label}: ${fmt(x.s, x.a)} frente a ${fmt(x.s, x.b)} ${ref === 'all' ? `de la referencia ${x.refOf}` : `de los compañeros ${x.refOf}`}${x.s.low ? ' (menos es mejor)' : ''}${x.s.label.includes('*') ? '. Dato experimental: interpretación de la comunidad, no oficial de EA' : ''}`,
          sub: `${fmt(x.s, x.a)} · ${ref === 'all' ? `referencia ${x.refOf}` : `compañeros ${x.refOf}`} ${fmt(x.s, x.b)}${x.s.low ? ' · menos es mejor' : ''}`,
        })),
        ['Para mejorar', 'Puntos fuertes'],
      )
    : note(`Ningún dato se aleja más de un 10 % de ${ref === 'all' ? `la referencia ${refOf}` : `los compañeros ${refOf}`}.`);
  const who =
    ref === 'all'
      ? nPeers === 0
        ? `${rivals.length} actuaciones de rivales como ${refName} (ningún compañero habitual juega así)`
        : `${mates.length} actuaciones de ${nPeers === 1 ? 'un compañero habitual' : `${nPeers} compañeros habituales`} y ${rivals.length} de rivales como ${refName}`
      : `${nPeers === 1 ? 'el otro jugador' : `los otros ${nPeers} jugadores`} que juega${nPeers === 1 ? '' : 'n'} habitualmente como ${refName}`;
  const fallback =
    myFam && !byFam
      ? ` No hay suficientes partidos de arquetipo ${ARCH_FAMILY_LABEL[myFam]} en esa posición, así que se compara con la posición completa.`
      : byFam && rows.some((x) => x.refOf === 'de la posición')
        ? ' Los datos que dicen «de la posición» no tienen suficientes valores del arquetipo y se comparan con la posición completa.'
        : '';
  return el(
    'div',
    { class: 'improve' },
    chart,
    note(
      `Comparado con ${who}.${fallback} Tiene ${myRows.length} actuaciones así con estos filtros. Se destacan las diferencias según su tamaño y la importancia de cada dato. En ataque y defensa, la importancia tiene en cuenta los arquetipos que jugó. * indica una estimación.`,
    ),
  );
}

let profileOrigin;
// El perfil se redibuja con cada recarga; solo se desplaza hasta él cuando alguien lo abre.
let scrollToPerson = false;
function showPersonBox(box, block) {
  if (scrollToPerson) box.scrollIntoView({ behavior: scrollBehavior(), block });
  scrollToPerson = false;
}

/** Desplazamiento suave, salvo si el sistema pide menos movimiento. */
const scrollBehavior = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');

function openPerson(personId) {
  profileOrigin = document.activeElement?.closest('.clickable, .rank-card, .podium-card, button, [tabindex]') ?? document.activeElement;
  if (state.personId !== personId) state.personTab = 'resumen';
  state.personId = personId;
  scrollToPerson = true;
  withLoading(renderPerson(readFilters()));
}

// ---------------------------------------------------------------------------
// Indicadores de carga. Una barra animada arriba y el
// contenido atenuado mientras se piden datos; en la primera carga, un esqueleto.
// Aparecen con un pequeño retraso (CSS) para no parpadear en cargas rápidas.
// ---------------------------------------------------------------------------

let loadingCount = 0;
function withLoading(promise) {
  loadingCount++;
  document.body.classList.add('is-loading');
  document.querySelector('main')?.setAttribute('aria-busy', 'true');
  const done = () => {
    loadingCount = Math.max(0, loadingCount - 1);
    if (!loadingCount) {
      document.body.classList.remove('is-loading', 'first-load');
      document.querySelector('main')?.removeAttribute('aria-busy');
    }
  };
  return Promise.resolve(promise).finally(done);
}

const MIN_FIT_MATCHES = 3;
const POS_ORDER = ['forward', 'midfielder', 'defender', 'goalkeeper'];

/**
 * Posición recomendada (sugerencia del equipo). Dos lecturas distintas:
 *  - rendimiento: su calificación en cada posición que jugó vs. el promedio del club ahí;
 *  - perfil: a qué posición se parece su forma de jugar (aunque no la haya jugado).
 * Solo orientativo: no es la fórmula de "mejor jugador".
 */
function positionFitSection(fit) {
  if (!fit.length) return null;
  const played = fit.filter((f) => f.matches >= MIN_FIT_MATCHES && f.rating_idx != null).sort((a, b) => Number(b.rating_idx) - Number(a.rating_idx));
  const profiled = fit.filter((f) => f.profile_match_pct != null && f.others_matches >= MIN_FIT_MATCHES).sort((a, b) => Number(b.profile_match_pct) - Number(a.profile_match_pct));
  const best = played[0],
    like = profiled[0];
  const name = (p) => POS_LABEL[p]?.toLowerCase() ?? p;
  const notes = [];
  if (played.length >= 2) {
    notes.push(
      el('li', {}, 'Rinde mejor como ', el('strong', {}, name(best.player_position)), `: índice ${fmtNum(best.rating_idx, 0)} en ${best.matches} PJ (100 = promedio del club en esa posición).`),
    );
  } else if (played.length === 1) {
    notes.push(el('li', {}, `Solo tiene ${MIN_FIT_MATCHES}+ PJ como ${name(best.player_position)}: hacen falta al menos dos posiciones para comparar su rendimiento.`));
  } else {
    notes.push(el('li', {}, `Todavía no tiene ${MIN_FIT_MATCHES} PJ en ninguna posición para comparar su rendimiento.`));
  }
  if (like && profiled.length >= 2) {
    notes.push(
      el(
        'li',
        {},
        'Su forma de jugar se parece más a la de un ',
        el('strong', {}, name(like.player_position)),
        ` (${fmtNum(like.profile_match_pct, 0)} % de su perfil).`,
        Number(like.matches) === 0 ? ' Nunca jugó ahí: podría probarse, pero es solo una pista.' : '',
      ),
    );
  }
  const rows = [...fit].sort((a, b) => POS_ORDER.indexOf(a.player_position) - POS_ORDER.indexOf(b.player_position));
  return el(
    'div',
    {},
    el('ul', { class: 'fit-summary' }, notes),
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            el('th', { scope: 'col', class: 'left' }, 'Posición'),
            el('th', { scope: 'col' }, 'PJ'),
            el('th', { scope: 'col' }, 'Calif.'),
            el('th', { scope: 'col', title: 'Calificación vs. el promedio del club en esa posición (100 = promedio)' }, 'Índice de calificación'),
            el(
              'th',
              {
                scope: 'col',
                title: 'Reparte el perfil según cuánto se parecen sus estadísticas a las de otros jugadores en cada posición. Suma 100 %.',
              },
              'Perfil',
            ),
          ),
        ),
        el(
          'tbody',
          {},
          rows.map((f) =>
            el(
              'tr',
              { class: f === best && played.length >= 2 ? 'fit-best' : null },
              el('td', { class: 'left' }, posBadge(f.player_position)),
              el('td', {}, fmtNum(f.matches)),
              el('td', {}, fmtNum(f.rating, 2)),
              idxCell(f.rating_idx),
              el(
                'td',
                { title: f.others_matches < MIN_FIT_MATCHES ? 'Pocos datos de otros jugadores en esa posición' : null },
                f.profile_match_pct == null || f.others_matches < MIN_FIT_MATCHES ? '—' : fmtPct(f.profile_match_pct, 0),
              ),
            ),
          ),
        ),
      ),
    ),
    el(
      'p',
      { class: 'muted small' },
      `El índice compara su calificación con el promedio del club en esa posición (100), con al menos ${MIN_FIT_MATCHES} partidos propios para destacar una posición. El perfil compara goles, asistencias, tiros, pases, entradas, atajadas, intercepciones* y regates* por 90 min con los demás jugadores del club. Solo se muestra para posiciones con al menos ${MIN_FIT_MATCHES} registros de ellos.`,
    ),
  );
}

/**
 * "Nivel y división" del detalle: dónde entró, el nivel de sus rivales y su
 * rendimiento en cada división. Las fichas de la media del Pro se llenan después
 * (fillLevelTiles), cuando llegan las fotos diarias de members/stats.
 */
function divisionContext(matches, summary, levelTiles) {
  const first = matches.find((m) => m.club_division != null); // vienen de más viejo a más nuevo
  levelTiles.replaceChildren(
    tile('Media del Pro al inicio del registro', '…'),
    tile('Media actual del Pro', summary?.pro_overall != null ? fmtNum(summary.pro_overall) : '…'),
    tile('Primera división registrada', first ? `${gameDivision(first.club_division)}${Number(first.club_division) > 1 ? ' división' : ''}` : '—'),
    tile('Nivel medio del rival', levelWithGap(summary?.avg_opponent_skill, summary?.avg_skill_gap)),
  );
  levelTiles.lastElementChild.title = 'Promedio de los puntos de nivel de los rivales que enfrentó. Entre paréntesis, la diferencia media con nuestro club: positiva si los rivales eran superiores.';
  levelTiles.children[2].title = first ? `Su primer partido con división registrada: ${fmtDate(first.played_at, false)}` : 'Aún no hay una división confirmada en sus partidos con estos filtros.';

  // Rendimiento por división (1ª arriba; los partidos sin dato, al final).
  const groups = new Map();
  for (const m of matches) {
    const key = m.club_division ?? 'sin';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  const keys = [...groups.keys()].sort((a, b) => Number(a === 'sin') - Number(b === 'sin') || Number(a) - Number(b));
  const avg = (list, f) => {
    const v = list
      .map(f)
      .filter((x) => x != null)
      .map(Number);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  const table = el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          [
            ['Div.', 'División del club'],
            ['PJ', 'Partidos jugados'],
            ['Calif.', 'Calificación media'],
            ['V-E-D', 'Victorias, empates y derrotas'],
            ['Nivel medio del rival', 'Promedio de los puntos de nivel de los rivales que enfrentó. Entre paréntesis, la diferencia media con nuestro club'],
          ].map(([h, t], i) => el('th', { scope: 'col', title: t, class: i === 0 ? 'left' : null }, h)),
        ),
      ),
      el(
        'tbody',
        {},
        keys.length
          ? keys.map((k) => {
              const list = groups.get(k);
              const count = (o) => list.filter((m) => m.outcome === o).length;
              return el(
                'tr',
                {},
                el(
                  'td',
                  { class: 'left', title: k === 'sin' ? null : divisionTitle(k) },
                  k === 'sin' ? el('span', { class: 'muted', title: 'Partidos sin división confirmada' }, 'Sin dato') : el('span', { class: 'div-value' }, divisionIcon(k), gameDivision(k)),
                ),
                el('td', {}, String(list.length)),
                el(
                  'td',
                  {},
                  el(
                    'strong',
                    {},
                    fmtNum(
                      avg(list, (m) => m.rating),
                      2,
                    ),
                  ),
                ),
                el('td', {}, `${count('win')}-${count('draw')}-${count('loss')}`),
                el(
                  'td',
                  {},
                  levelWithGap(
                    avg(list, (m) => m.opponent_skill_rating),
                    avg(list, skillGap),
                  ),
                ),
              );
            })
          : [emptyRow(5, 'Sin partidos para estos filtros.')],
      ),
    ),
  );
  return [levelTiles, table, el('p', { class: 'muted small' }, 'Compara la calificación por división. La 5.ª es la inicial y Élite es la más alta. Mira cuántos partidos hay en cada división.')];
}

/** Media del Pro al entrar (primera foto diaria) y actual (última). */
function fillLevelTiles(box, history, matches) {
  if (!history.length) {
    for (const t of [...box.children].slice(0, 2)) {
      const v = t.querySelector('.value');
      if (v.textContent === '…') v.textContent = '—';
    }
    return;
  }
  const byDate = [...history].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));
  const firstDate = byDate[0].snapshot_date,
    lastDate = byDate.at(-1).snapshot_date;
  // Con varias cuentas se toma la media más alta de cada día.
  const best = (d) => byDate.filter((h) => h.snapshot_date === d).sort((a, b) => b.pro_overall - a.pro_overall)[0];
  const start = best(firstDate),
    now = best(lastDate);
  const delta = now.pro_overall - start.pro_overall;
  box.children[0].querySelector('.value').textContent = fmtNum(start.pro_overall);
  box.children[1].querySelector('.value').textContent = `${fmtNum(now.pro_overall)}${delta ? ` (${delta > 0 ? '+' : ''}${delta})` : ''}`;
  // Si en la primera foto ya llevaba partidos que no capturamos, "al entrar" es en
  // realidad "al empezar a registrar". La foto del día se pisa en cada captura, así
  // que incluye los partidos de ese mismo día (<=).
  const before = Number(start.games_played ?? 0) - matches.filter((m) => m.played_at.slice(0, 10) <= firstDate).length;
  box.children[0].title =
    before > 1
      ? `Primer registro: ${fmtDate(`${firstDate}T12:00:00Z`, false)}. Ya llevaba ${start.games_played} partidos en el club según EA.`
      : `Primer registro: ${fmtDate(`${firstDate}T12:00:00Z`, false)}`;
  if (before > 1) box.children[0].querySelector('.label').textContent = 'Media del Pro al inicio del registro';
}

// ---------------------------------------------------------------------------
// Gráficas del jugador (SVG con viewBox: se escalan al ancho disponible).
// Un solo color de marca (acento); el texto usa los colores de texto, no el de la serie.
// ---------------------------------------------------------------------------

const chartCard = (title, sub, body) => el('div', { class: 'pchart' }, el('h3', {}, title), sub ? el('p', { class: 'muted small' }, sub) : null, body);
/** 2. Calificación contra la diferencia de nivel con el rival: un punto por partido y la tendencia. */
function chartRatingVsRival(rows, W = 560) {
  const pts = rows.filter((r) => r.rating != null && skillGap(r) != null);
  if (pts.length < 2) return chartCard('Calificación según la diferencia de nivel', null, el('p', { class: 'muted' }, 'Hacen falta al menos 2 partidos con el nivel de los dos equipos.'));
  const H = Math.round(Math.min(240, Math.max(180, W * 0.45))),
    L = 30,
    R = 10,
    T = 12,
    B = 34;
  const xs = pts.map(skillGap),
    ys = pts.map((p) => p.rating);
  const x0 = Math.floor((Math.min(...xs) - 30) / 50) * 50,
    x1 = Math.ceil((Math.max(...xs) + 30) / 50) * 50;
  const y0 = Math.max(0, Math.floor(Math.min(...ys, 6) - 0.5)),
    y1 = Math.min(10, Math.ceil(Math.max(...ys, 8) + 0.5));
  const sx = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R),
    sy = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pchart-svg', role: 'img', 'aria-label': 'Calificación de cada partido según la diferencia de nivel con el rival' });
  for (let y = y0; y <= y1; y++) {
    s.append(svg('line', { x1: L, x2: W - R, y1: sy(y), y2: sy(y), class: 'grid-line' }));
    s.append(svgText(L - 8, sy(y) + 4, String(y), { class: 'axis', 'text-anchor': 'end' }));
  }
  if (x0 < 0 && x1 > 0) s.append(svg('line', { x1: sx(0), x2: sx(0), y1: T, y2: H - B, class: 'axis-line' })); // mismo nivel
  s.append(svgText(L, H - 8, fmtSigned(x0), { class: 'axis' }));
  s.append(svgText(W - R, H - 8, fmtSigned(x1), { class: 'axis', 'text-anchor': 'end' }));
  s.append(svgText((L + W - R) / 2, H - 8, 'Nivel del rival menos el nuestro →', { class: 'axis', 'text-anchor': 'middle' }));
  // Tendencia (mínimos cuadrados) con 3 o más partidos: ¿baja contra rivales superiores?
  let slopeText = null;
  if (pts.length >= 3) {
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length,
      my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (den > 0) {
      const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den,
        a = my - b * mx;
      s.append(svg('line', { x1: sx(x0), y1: sy(a + b * x0), x2: sx(x1), y2: sy(a + b * x1), class: 'trend-line' }));
      const per100 = b * 100;
      slopeText =
        Math.abs(per100) < 0.05
          ? 'Con estos partidos, la calificación cambia poco según la diferencia de nivel.'
          : per100 < 0
            ? `Por cada 100 puntos más de diferencia a favor del rival, su calificación baja ${fmtNum(-per100, 2)} en promedio.`
            : `Por cada 100 puntos más de diferencia a favor del rival, su calificación sube ${fmtNum(per100, 2)} en promedio.`;
    }
  }
  for (const p of pts) {
    s.append(
      svgTitle(
        svg('circle', { cx: sx(skillGap(p)), cy: sy(p.rating), r: 6, class: 'dot' }),
        `${fmtDate(p.played_at, false)} · ${p.opponent_name ?? 'Rival'} · nivel ${levelWithGap(p.opponent_skill_rating, skillGap(p), p.club_skill_approx)} · calificación ${fmtNum(p.rating, 1)}`,
      ),
    );
  }
  return chartCard('Calificación según la diferencia de nivel', slopeText ?? 'Cada punto es un partido. Con 3 o más aparece la tendencia.', s);
}

/** 4. Regularidad: cuántos partidos en cada tramo de calificación. */
function chartRatingDistribution(rows, W = 560) {
  const vals = rows.map((r) => r.rating).filter((v) => v != null);
  if (!vals.length) return chartCard('Variación de la calificación', null, el('p', { class: 'muted' }, 'Sin calificaciones en este rango.'));
  const bins = [
    ['<5,5', -Infinity, 5.5],
    ['5,5', 5.5, 6],
    ['6', 6, 6.5],
    ['6,5', 6.5, 7],
    ['7', 7, 7.5],
    ['7,5', 7.5, 8],
    ['8', 8, 8.5],
    ['8,5+', 8.5, Infinity],
  ];
  const counts = bins.map(([, lo, hi]) => vals.filter((v) => v >= lo && v < hi).length);
  const max = Math.max(...counts);
  const H = Math.round(Math.min(220, Math.max(170, W * 0.38))),
    B = 30,
    T = 18,
    gap = W < 380 ? 4 : 10,
    bw = (W - gap * (bins.length - 1)) / bins.length;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pchart-svg', role: 'img', 'aria-label': `Distribución de ${vals.length} calificaciones` });
  s.append(svg('line', { x1: 0, x2: W, y1: H - B, y2: H - B, class: 'grid-line' }));
  bins.forEach(([label, lo, hi], i) => {
    const x = i * (bw + gap),
      h = max ? ((H - B - T) * counts[i]) / max : 0;
    if (counts[i]) {
      s.append(
        svgTitle(
          svg('rect', { x, y: H - B - h, width: bw, height: h, rx: 4, class: 'bar-mark' }),
          `${counts[i]} partido${counts[i] === 1 ? '' : 's'} con calificación ${Number.isFinite(lo) ? fmtNum(lo, 1) : 'menor a'}${Number.isFinite(hi) ? `–${fmtNum(hi, 1)}` : ' o más'}`,
        ),
      );
      s.append(svgText(x + bw / 2, H - B - h - 5, String(counts[i]), { class: 'axis strong', 'text-anchor': 'middle' }));
    }
    s.append(svgText(x + bw / 2, H - 9, label, { class: 'axis', 'text-anchor': 'middle' }));
  });
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / vals.length);
  return chartCard('Variación de la calificación', `${vals.length} partidos · calificación media ${fmtNum(mean, 2)} · variación ${fmtNum(sd, 2)}. Un valor bajo indica calificaciones parecidas.`, s);
}

/** 5. Dónde juega: reparto de minutos por posición, con calificación y PJ en cada una. */
function chartPositions(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.position) continue;
    if (!by.has(r.position)) by.set(r.position, { sec: 0, ratings: [], n: 0 });
    const e = by.get(r.position);
    e.sec += r.seconds;
    e.n++;
    if (r.rating != null) e.ratings.push(r.rating);
  }
  const total = [...by.values()].reduce((a, e) => a + e.sec, 0);
  if (!total) return chartCard('Dónde juega', null, el('p', { class: 'muted' }, 'Sin minutos registrados en este rango.'));
  const list = [...by.entries()].sort((a, b) => b[1].sec - a[1].sec);
  const bar = el(
    'div',
    { class: 'pos-bar', role: 'img', 'aria-label': list.map(([p, e]) => `${POS_LABEL[p] ?? 'Posición sin identificar'} ${Math.round((100 * e.sec) / total)} %`).join(', ') },
    list.map(([p, e]) =>
      el(
        'span',
        { class: `seg pos-${p}`, style: `flex:${e.sec}`, title: `${POS_LABEL[p] ?? 'Posición sin identificar'}: ${Math.round((100 * e.sec) / total)} % de sus minutos` },
        (100 * e.sec) / total >= 18 ? `${Math.round((100 * e.sec) / total)} %` : '',
      ),
    ),
  );
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const table = el(
    'div',
    { class: 'pos-rows' },
    list.map(([p, e]) =>
      el(
        'div',
        { class: 'pos-row' },
        posBadge(p),
        el('span', { class: 'muted small' }, `${Math.round((100 * e.sec) / total)} % · ${fmtNum(e.sec / 60)} min`),
        el('span', {}, el('strong', {}, fmtNum(avg(e.ratings), 2)), el('span', { class: 'muted small' }, ` · ${e.n} PJ`)),
      ),
    ),
  );
  return chartCard('Dónde juega', 'Reparto de sus minutos por posición, y su calificación media en cada una.', el('div', {}, bar, table));
}

/** 6. Calendario: cada día jugado, coloreado por su calificación media (más intenso = mejor). */
function chartCalendar(rows) {
  const days = new Map();
  for (const r of rows) {
    if (r.rating == null) continue;
    const day = colDay(r.played_at);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(r.rating);
  }
  if (!days.size) return chartCard('Calendario', null, el('p', { class: 'muted' }, 'Sin partidos en este rango.'));
  const noon = (day) => new Date(`${day}T12:00:00Z`);
  const dayText = (day, options) => noon(day).toLocaleDateString('es-CO', { timeZone: 'UTC', ...options });
  const played = [...days.keys()].sort();
  const MAX_WEEKS = 26;
  const end = weekKey(noon(played.at(-1)));
  let start = weekKey(noon(played[0]));
  const weeksAll = (Date.parse(end) - Date.parse(start)) / (7 * 864e5) + 1;
  if (weeksAll > MAX_WEEKS) start = addDays(end, -7 * (MAX_WEEKS - 1));
  const weeks = Math.min(weeksAll, MAX_WEEKS);
  const C = 18,
    G = 4,
    L = 22,
    T = 18,
    W = L + weeks * (C + G),
    H = T + 7 * (C + G);
  const s = svg('svg', {
    viewBox: `0 0 ${Math.max(W, 200)} ${H}`,
    width: Math.max(W, 200),
    height: H,
    class: 'pchart-svg cal',
    role: 'img',
    'aria-label': `Calendario de ${days.size} días con partidos`,
  });
  ['L', '', 'X', '', 'V', '', 'D'].forEach((l, i) => l && s.append(svgText(0, T + i * (C + G) + 13, l, { class: 'axis' })));
  let lastMonth = '';
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(start, w * 7);
    const month = dayText(monday, { month: 'short' });
    if (month !== lastMonth) {
      lastMonth = month;
      s.append(svgText(L + w * (C + G), 11, month, { class: 'axis' }));
    }
    for (let i = 0; i < 7; i++) {
      const day = addDays(monday, i);
      const ratings = days.get(day);
      const x = L + w * (C + G),
        y = T + i * (C + G);
      if (!ratings) {
        s.append(svg('rect', { x, y, width: C, height: C, rx: 4, class: 'cal-empty' }));
        continue;
      }
      const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
      // Escala de un solo tono: 5,5 o menos = tenue; 8,5 o más = acento pleno.
      const pct = Math.round(25 + 75 * Math.min(1, Math.max(0, (avg - 5.5) / 3)));
      s.append(
        svgTitle(
          svg('rect', { x, y, width: C, height: C, rx: 4, style: `fill: color-mix(in srgb, var(--accent) ${pct}%, var(--surface-2))` }),
          `${dayText(day, { weekday: 'long', day: 'numeric', month: 'long' })} · ${ratings.length} partido${ratings.length === 1 ? '' : 's'} · calificación ${fmtNum(avg, 2)}`,
        ),
      );
    }
  }
  const legend = el(
    'div',
    { class: 'cal-legend muted small' },
    'Peor ',
    [25, 50, 75, 100].map((p) => el('span', { class: 'cal-swatch', style: `background: color-mix(in srgb, var(--accent) ${p}%, var(--surface-2))` })),
    ' Mejor',
    weeksAll > MAX_WEEKS ? ` · últimas ${MAX_WEEKS} semanas` : '',
  );
  return chartCard('Calendario', 'Cada cuadro es un día; los días con partido se colorean según su calificación media.', el('div', {}, el('div', { class: 'cal-scroll' }, s), legend));
}

/**
 * Achica la imagen elegida a 256×256 (recorte cuadrado al centro) en webp, para que
 * pese poco (el bucket acepta hasta 200 KB). Baja la calidad si hace falta.
 */
async function toAvatarWebp(file) {
  if (!file.type.startsWith('image/')) throw new Error('Elige un archivo de imagen.');
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  for (const q of [0.85, 0.7, 0.5]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', q));
    if (blob && blob.type === 'image/webp' && blob.size <= 190 * 1024) return blob;
  }
  throw new Error('No se pudo achicar la imagen lo suficiente. Prueba con otra.');
}

let photoReloadId = 0;
/** Botones de foto en el detalle: cambiar (elige archivo) y quitar. */
function photoControls(personId, name) {
  const input = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const status = el('span', { class: 'muted small photo-status', role: 'status' });
  const busy = (text) => {
    status.textContent = text;
  };
  const reload = async () => {
    const reloadId = ++photoReloadId;
    const photos = await api.getPlayerPhotos().catch(() => state.photos);
    if (reloadId !== photoReloadId) return;
    state.photos = photos;
    state.photoByName = photoNames(state.ranking, photos);
    renderRanking();
    renderPerson(readFilters());
  };
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      busy('Subiendo…');
      await api.uploadPlayerPhoto(personId, await toAvatarWebp(file));
      await reload();
    } catch {
      busy('No se pudo guardar la foto. Prueba con otra imagen o vuelve a intentar.');
    }
  });
  const has = state.photos.has(personId);
  return el(
    'div',
    { class: 'photo-actions' },
    el('button', { type: 'button', class: 'link-btn', onclick: () => input.click(), title: 'Cualquiera puede cambiar la foto de cualquier jugador' }, has ? 'Cambiar foto' : 'Poner foto'),
    has
      ? el(
          'button',
          {
            type: 'button',
            class: 'link-btn danger',
            onclick: async () => {
              if (!confirm(`¿Quitar la foto de ${name}? Vuelven sus iniciales.`)) return;
              try {
                busy('Quitando…');
                await api.deletePlayerPhoto(personId);
                await reload();
              } catch {
                busy('No se pudo quitar la foto.');
              }
            },
          },
          'Quitar foto',
        )
      : null,
    input,
    status,
  );
}

/**
 * Totales del jugador en ESTE club según EA (members/stats, última foto), sumando sus
 * cuentas. Incluye partidos que no capturamos (por ejemplo, de antes de empezar a seguir el
 * club). Antes era la carrera de EA (members/career/stats), que suma todos sus clubes.
 */
function careerTiles(rows) {
  if (!rows.length) return null;
  const s = (k) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  const games = s('games_played');
  const rating = games ? rows.reduce((a, r) => a + Number(r.rating_avg ?? 0) * Number(r.games_played ?? 0), 0) / games : null;
  return el(
    'div',
    {},
    el(
      'div',
      { class: 'tiles' },
      tile('Partidos', fmtNum(games)),
      tile('Goles', fmtNum(s('goals'))),
      tile('Asistencias', fmtNum(s('assists'))),
      tile('Calif. media', fmtNum(rating, 1)),
      tile('Partidos como MVP', fmtNum(s('man_of_the_match'))),
    ),
    el('p', { class: 'muted small' }, `Totales de EA en el club. Incluyen partidos fuera del registro del dashboard. Actualizados el ${fmtDate(`${rows[0].snapshot_date}T12:00:00Z`, false)}.`),
  );
}

/** Perfil del Pro (nombre, altura, posición favorita y nacionalidad), según EA. */
function profileTiles(rows) {
  if (!rows.length) return null;
  const posName = (p) => POS_LABEL[p] ?? (p == null ? '—' : 'Posición favorita sin identificar');
  return el(
    'div',
    { class: 'tiles' },
    rows.flatMap((p) => [
      tile(rows.length > 1 ? `Pro (${p.member_name})` : 'Nombre del Pro', p.pro_name ?? '—'),
      tile('Altura', p.pro_height ? `${p.pro_height} cm` : '—'),
      tile('Posición favorita', posName(p.favorite_position)),
      tile('Nacionalidad', p.nationality ?? '—'),
    ]),
  );
}

function playerRadar(player, ranking) {
  if (!player) return null;
  const axes = playerRadarData(player, ranking);
  if (axes.every((axis) => axis.fraction == null)) return null;

  const cx = 128,
    cy = 87,
    radius = 52;
  const point = (i, distance) => {
    const angle = (2 * Math.PI * i) / axes.length;
    return [cx + distance * Math.sin(angle), cy - distance * Math.cos(angle)];
  };
  const image = svg('svg', {
    class: 'radar-svg',
    viewBox: '0 0 256 160',
    role: 'img',
    'aria-label': axes.map(({ detail, value }) => detail + ' ' + (value === '—' ? 'sin dato' : value)).join(', '),
  });
  for (const level of [0.25, 0.5, 0.75, 1]) {
    image.append(svg('polygon', { class: 'gridline radar-ring', points: axes.map((_, i) => point(i, level * radius).join(',')).join(' ') }));
  }
  axes.forEach((_, i) => {
    const [x, y] = point(i, radius);
    image.append(svg('line', { class: 'gridline', x1: cx, y1: cy, x2: x, y2: y }));
  });
  const points = axes.map(({ fraction }, i) => (fraction == null ? null : point(i, fraction * radius)));
  if (points.every((p) => p != null)) {
    image.append(svg('polygon', { class: 'radar-area', points: points.map((p) => p.join(',')).join(' ') }));
  } else {
    // Dejar abierto el contorno donde falta un dato.
    points.forEach((p, i) => {
      const next = points[(i + 1) % points.length];
      if (p && next) image.append(svg('line', { class: 'radar-edge', x1: p[0], y1: p[1], x2: next[0], y2: next[1] }));
    });
  }
  axes.forEach(({ label, detail, value }, i) => {
    const p = points[i];
    if (p) image.append(svg('circle', { class: 'radar-dot', cx: p[0], cy: p[1], r: 3.6 }));
    const [x, y] = point(i, radius + 7);
    const anchor = i === 0 ? 'middle' : x > cx ? 'start' : 'end';
    const text = svg('text', { class: 'radar-label', x: x + (i === 0 ? 0 : x > cx ? 3 : -3), y, 'text-anchor': anchor });
    text.textContent = label;
    const title = svg('title');
    title.textContent = detail + ': ' + value;
    text.append(title);
    image.append(text);
  });
  return el(
    'div',
    { class: 'chart person-radar' },
    el('h3', {}, 'Radar de rendimiento'),
    image,
    el(
      'details',
      { class: 'radar-details' },
      el('summary', {}, 'Ver valores'),
      el(
        'dl',
        {},
        axes.map(({ detail, value }) => [el('dt', {}, detail), el('dd', {}, value)]),
      ),
      el(
        'p',
        { class: 'muted small' },
        'El eje de Creatividad usa asistencias. El borde indica el máximo del club con estos filtros para los datos por 90 min, 10 en calificación y 100 % en los porcentajes.',
      ),
    ),
  );
}

function contributionSection(personId) {
  const { expected } = lineupAnalysis(state.timeline).ctx;
  // Map(grupo -> Map(clave -> Map(métrica -> fila))): total, por arquetipo y por posición.
  const byGroup = { total: new Map(), archetype: new Map(), position: new Map() };
  for (const row of playerContributionData(state.timeline, personId, expected)) {
    const key = row.group === 'archetype' ? row.archetypeId : row.group === 'position' ? row.position : null;
    const rows = byGroup[row.group].get(key) ?? new Map();
    rows.set(row.metric, row);
    byGroup[row.group].set(key, rows);
  }
  const groups = byGroup.archetype;
  const sampleCell = (summary) => el('td', { class: summary.n < OUTCOME_MIN ? 'muted' : null }, el('div', { class: 'small' }, outcomeSample(summary)), outcomeMargin(summary));
  const labels = { goal: 'Marca', assist: 'Asiste', rating: 'Supera su media de calificación' };
  const table = (rows, label) =>
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data contribution-table', 'aria-label': label },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ['Qué hizo en el partido', 'Sí', 'No'].map((heading) => el('th', { scope: 'col' }, heading)),
          ),
        ),
        el(
          'tbody',
          {},
          CONTRIBUTION_METRICS.map((metric) => {
            const { yes, no } = rows.get(metric);
            return el('tr', {}, el('th', { scope: 'row' }, labels[metric]), sampleCell(yes), sampleCell(no));
          }),
        ),
      ),
    );
  const total = byGroup.total.get(null);
  const positions = byGroup.position;
  return el(
    'section',
    { class: 'contribution', 'aria-labelledby': 'contribution-title' },
    el('h3', { class: 'section-title', id: 'contribution-title' }, 'Su aporte'),
    el('p', { class: 'small muted' }, 'Puntos del equipo por partido frente a lo esperado. ', OUTCOME_READING, ` Las cifras tenues tienen menos de ${OUTCOME_MIN} PJ.`),
    table(total, 'Su aporte en total'),
    el(
      'details',
      { class: 'fold' },
      el('summary', {}, 'Por posición'),
      [...positions].map(([pos, rows]) => {
        const name = Object.hasOwn(POS_LABEL, pos) ? POS_LABEL[pos] : 'Posición sin identificar';
        return [el('h4', {}, name), table(rows, `Su aporte de ${name.toLowerCase()}`)];
      }),
      positions.size
        ? el(
            'p',
            { class: 'small muted' },
            'Cada partido cuenta en su posición principal (la de más minutos). Si jugó con dos cuentas, sus goles y asistencias se suman. La calificación se compara con su media de todos los partidos del filtro.',
          )
        : el('p', { class: 'small muted' }, 'Sin posiciones registradas con estos filtros.'),
    ),
    el(
      'details',
      { class: 'fold' },
      el('summary', {}, 'Por arquetipo'),
      [...groups].map(([id, rows]) => {
        const name = archetypeName(id); // ya agrega "?" si el número no está confirmado
        return [el('h4', { title: archetypeTitle(id) }, name), table(rows, `Su aporte con ${name}`)];
      }),
      groups.size ? null : el('p', { class: 'small muted' }, 'Sin arquetipos registrados con estos filtros.'),
      [...groups.keys()].some((id) => !ARCHETYPES[id]?.sure) ? el('p', { class: 'small muted' }, '? Identificación sin confirmar.') : null,
    ),
  );
}

/** Una cancha de 105 × 68 m (3 unidades por metro) con el ataque a la derecha y un color por tercio. */
function recoveryPitch({ position, values }, fill) {
  const s = svg('svg', {
    viewBox: '-8 -2 331 208',
    role: 'img',
    'aria-label': `${POS_LABEL[position]}: ${RECOVERY_ZONES.map((z, i) => `${z.label.toLowerCase()} ${fmtNum(values[i], 2)}`).join(', ')} recuperaciones por 90 min`,
  });
  s.append(...values.map((v, i) => svg('rect', { x: i * 105, y: 0, width: 105, height: 204, style: `fill:${fill(v).color}` })));
  const half = () => [
    svg('rect', { x: 0, y: 41.5, width: 49.5, height: 121 }),
    svg('rect', { x: 0, y: 74.5, width: 16.5, height: 55 }),
    svg('path', { d: 'M49.5 80.1A27.5 27.5 0 0 1 49.5 123.9' }),
    svg('rect', { x: -6, y: 91, width: 6, height: 22 }),
  ];
  const lines = svg('g', { class: 'recovery-lines' });
  const right = svg('g', { transform: 'translate(315 0) scale(-1 1)' });
  right.append(...half());
  lines.append(svg('rect', { x: 0, y: 0, width: 315, height: 204 }), svg('path', { d: 'M157.5 30V74.5M157.5 129.5V204' }), svg('circle', { cx: 157.5, cy: 102, r: 27.5 }), ...half(), right);
  s.append(lines, svg('path', { class: 'recovery-cut', d: 'M105 -2V206M210 -2V206' }));
  RECOVERY_ZONES.forEach((z, i) => {
    const style = `fill:${fill(values[i]).ink}`;
    s.append(
      svgText(52.5 + i * 105, 19, z.label, { class: 'recovery-name', 'text-anchor': 'middle', style }),
      svgText([82, 157.5, 233][i], 102, fmtNum(values[i], 2), { class: 'recovery-value', 'text-anchor': 'middle', 'dominant-baseline': 'central', style }),
    );
  });
  return s;
}

/** Dónde recupera el balón*: una cancha por posición, con la misma escala, y el promedio de los demás en su posición. */
function recoveryZonesSection(personId) {
  const { positions, max } = recoveryZonesData(state.timeline, state.oppPlayers ?? [], personId);
  if (!positions.length) return null;
  const mix = (k) => `color-mix(in srgb, var(--zone-high) ${Math.round(100 * k)}%, var(--zone-low))`;
  const fill = (v) => {
    const k = max ? v / max : 0;
    return { color: mix(k), ink: k > 0.55 ? 'var(--zone-ink)' : 'var(--contrast-light)' };
  };
  // Los demás pueden recuperar más que su mejor zona: la barra los incluye para que la marca no se salga.
  const top = Math.max(max, ...positions.flatMap((p) => p.others ?? [])) || 1;
  const at = (v) => `${(100 * v) / top}%`;
  return el(
    'div',
    { class: 'recovery-zones' },
    el(
      'p',
      { class: 'recovery-legend small muted' },
      el(
        'span',
        {},
        'Menos ',
        el(
          'span',
          { class: 'recovery-scale', 'aria-hidden': 'true' },
          [0, 0.25, 0.5, 0.75, 1].map((k) => el('i', { style: `background:${mix(k)}` })),
        ),
        ' Más por 90 min',
      ),
      positions.some((p) => p.others) ? el('span', {}, el('i', { class: 'recovery-mark', 'aria-hidden': 'true' }), ' Los demás en su posición') : null,
    ),
    el(
      'div',
      { class: 'recovery-grid' },
      positions.map((p) =>
        el(
          'div',
          { class: 'recovery-item' },
          el('p', { class: 'recovery-head' }, el('strong', {}, POS_LABEL[p.position]), el('span', { class: 'muted small' }, `${fmtNum(p.n)} partidos · ataca →`)),
          recoveryPitch(p, fill),
          el(
            'ul',
            { class: 'recovery-bars' },
            RECOVERY_ZONES.map((z, i) =>
              el(
                'li',
                {},
                el('span', {}, z.short),
                el(
                  'span',
                  {
                    class: 'recovery-bar',
                    role: 'img',
                    'aria-label': `${fmtNum(p.values[i], 2)} por 90 min${p.others ? `; los demás en su posición, ${fmtNum(p.others[i], 2)}` : ''}`,
                    title: p.others ? `Los demás en su posición: ${fmtNum(p.others[i], 2)} por 90 min` : null,
                  },
                  el('i', { style: `width:${at(p.values[i])}` }),
                  p.others ? el('i', { class: 'recovery-mark', style: `left:${at(p.others[i])}` }) : null,
                ),
                el('span', {}, p.share[i] == null ? '—' : fmtPct(p.share[i], 0)),
              ),
            ),
          ),
        ),
      ),
    ),
    el('p', { class: 'muted small' }, 'El porcentaje es el reparto de sus recuperaciones. La cantidad depende de cuánto le toca defender.'),
  );
}

function closePerson() {
  const box = $('#person-detail');
  state.personId = null;
  box.hidden = true;
  const origin =
    profileOrigin?.isConnected && profileOrigin.offsetWidth && profileOrigin !== document.body
      ? profileOrigin
      : ([...document.querySelectorAll('[data-area][aria-pressed="true"]')].find((button) => /** @type {HTMLElement} */ (button).offsetWidth) ?? $('#close-verification'));
  origin.focus({ preventScroll: true });
  origin.scrollIntoView({ block: 'center' });
}

let personRun = 0;
/** Perfil del jugador abierto. Si mientras carga se abre otro, se cierra o se recarga, este intento se descarta. */
async function renderPerson(filters) {
  const run = ++personRun;
  const { personId } = state;
  const box = $('#person-detail');
  if (personId == null) {
    box.hidden = true;
    return;
  }
  const isCurrent = () => run === personRun && personId === state.personId;
  try {
    await drawPerson(box, personId, filters, isCurrent);
  } catch {
    if (!isCurrent()) return;
    const name = state.ranking.find((r) => r.person_id === personId)?.person_name ?? 'este jugador';
    box.replaceChildren(
      el(
        'p',
        { role: 'alert' },
        `No pudimos cargar el perfil de ${name}. `,
        el('button', { type: 'button', class: 'link-btn', onclick: () => withLoading(renderPerson(readFilters())) }, 'Reintentar'),
        ' · ',
        el('button', { type: 'button', class: 'link-btn', onclick: closePerson }, 'Cerrar'),
      ),
    );
    box.hidden = false;
    showPersonBox(box, 'nearest');
  }
}

async function drawPerson(box, personId, filters, isCurrent) {
  const summary = state.ranking.find((r) => r.person_id === personId);
  const rec = state.records.get(personId);
  const [matches, fitAll] = filters.types.length ? await Promise.all([api.getPersonMatches(personId, filters), api.getPositionFit(filters).catch(() => [])]) : [[], []];
  if (!isCurrent()) return;
  // Tiempos de todos los jugadores de esos partidos (para saber cuándo terminó cada uno).
  const personTimes = playerTimeFlags(await api.getPlayerTimes([...new Set(matches.map((m) => m.match_id))]).catch(() => []));
  if (!isCurrent()) return;
  const fit = positionFitSection(fitAll.filter((f) => f.person_id === personId));
  // Los totales de EA salen de members/stats del club actual.
  const [profiles, members] = await Promise.all([api.getProfiles(state.clubId).catch(() => []), state.members ?? api.getMembers(state.clubId).catch(() => [])]);
  if (!isCurrent()) return;
  const accountNames = new Set(matches.map((m) => m.playername).filter(Boolean));
  const careerSection = careerTiles(members.filter((c) => accountNames.has(c.member_name)));
  const profileSection = profileTiles(profiles.filter((p) => accountNames.has(p.member_name)));

  const name = summary?.person_name ?? matches.at(-1)?.playername ?? 'Jugador';
  const platforms = [...new Set(matches.map((m) => m.platform).filter(Boolean))];
  const close = el(
    'button',
    {
      type: 'button',
      class: 'close',
      'aria-label': 'Cerrar detalle del jugador',
      onclick: closePerson,
    },
    'Cerrar',
  );

  const basics = el(
    'div',
    { class: 'tiles' },
    tile('Partidos', fmtNum(summary?.matches ?? matches.length)),
    tile('V-E-D', summary ? `${summary.wins}-${summary.draws}-${summary.losses}` : '—'),
    tile('Goles + asist.', fmtNum(summary?.goal_contributions)),
    tile('Calif. media', fmtNum(summary?.avg_rating, 2)),
    tile('% MVP en sus partidos', fmtPct(summary?.mom_pct)),
    tile('Precisión de pase', fmtPct(summary?.pass_accuracy_pct)),
  );
  const rel = state.relative.get(personId);
  const relTiles = rel
    ? el(
        'div',
        { class: 'tiles' },
        tile('Calificación vs. su posición', fmtNum(rel.rating_idx, 0)),
        tile('G+A por 90 min vs. su posición', fmtNum(rel.ga90_idx, 0)),
        tile('Precisión de pase frente a su posición', fmtNum(rel.pass_idx, 0)),
        tile('Entradas por 90 min vs. su posición', fmtNum(rel.tackles90_idx, 0)),
        tile('Posiciones jugadas', el('span', { class: 'badges' }, (rel.roles ?? '').split(', ').filter(Boolean).map(posBadge))),
      )
    : null;
  const advanced = summary
    ? el(
        'div',
        { class: 'tiles' },
        tile('G+A por 90 min', fmtNum(summary?.ga_per90, 2)),
        tile('Calificación media de los últimos 5 partidos', fmtNum(summary?.form_rating, 2)),
        tile('Presencia', fmtPct(summary?.attendance_pct)),
        tile('Participación en goles', fmtPct(summary?.goal_participation_pct)),
        tile('Dif. de goles', fmtSigned(summary?.goal_diff)),
      )
    : null;
  const records = rec
    ? el(
        'div',
        { class: 'tiles' },
        tile('Más goles en un partido', fmtNum(rec.max_goals_match), 'record'),
        tile('Partidos con al menos tres goles', fmtNum(rec.hat_tricks), 'record'),
        tile('Mejor calificación', fmtNum(rec.best_rating, 1), 'record'),
        tile('Racha goleadora', `${fmtNum(rec.longest_scoring_streak)} PJ`, 'record'),
        tile('Racha de MVP', `${fmtNum(rec.longest_mom_streak)} PJ`, 'record'),
        tile('Racha más larga sin perder', `${fmtNum(rec.longest_unbeaten_streak)} PJ`, 'record'),
        tile('Invicto actual', `${fmtNum(rec.current_unbeaten_streak)} PJ`, 'record'),
      )
    : null;

  // Nivel y división: contexto para valorar su rendimiento (no es la fórmula de "mejor jugador").
  const levelTiles = el('div', { class: 'tiles' });
  const divisionSection = divisionContext(matches, summary, levelTiles);

  const chartBox = el('div', { class: 'chart' }, el('h3', {}, 'Calificación por partido'));
  const overallBox = el('div', { class: 'chart' }, el('h3', {}, 'Media del Pro, día a día'));
  const table = el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ['Fecha', 'Tipo', 'Rival', 'Res.', 'Pos.', 'Min.', 'Calif.', 'G', 'A', 'MVP'].map((h, i) =>
            el('th', { scope: 'col', class: i < 3 || i === 4 ? 'left' : null, title: h === 'Min.' ? 'Minutos jugados. Las marcas de entrada y salida se estiman con los tiempos de EA.' : null }, h),
          ),
          state.showExp ? ['Regates*', 'Intercep.*', 'Recup.*', 'Pérdidas*'].map((h) => el('th', { scope: 'col', class: 'exp' }, h)) : null,
        ),
      ),
      el(
        'tbody',
        {},
        matches.length
          ? [...matches].reverse().map((m) =>
              el(
                'tr',
                {},
                el('td', { class: 'left' }, fmtDate(m.played_at, false)),
                el('td', { class: 'left' }, el('span', { class: 'badge' }, TYPE_LABEL[m.match_type] ?? 'Tipo de partido sin identificar')),
                el(
                  'td',
                  { class: 'left' },
                  m.opponent_name ?? '—',
                  m.incomplete
                    ? [' ', el('span', { class: 'badge warn', title: 'EA registró una victoria por abandono o nadie del club llegó al 90 % del tiempo. Se muestra el marcador de EA.' }, 'Abandonado')]
                    : null,
                ),
                el('td', {}, resultBadge(m.outcome), ` ${m.goals_for}–${m.goals_against}`),
                el('td', { class: 'left' }, posBadge(m.position)),
                // Minutos tal cual EA, con etiqueta si entró desde la banca o salió antes.
                el('td', {}, fmtNum((m.seconds_played ?? 0) / 60), ' ', timeBadges(personTimes.get(`${m.match_id}|${m.player_id}`))),
                el('td', {}, el('strong', {}, fmtNum(m.rating, 1))),
                el('td', {}, fmtNum(m.goals)),
                el('td', {}, fmtNum(m.assists)),
                el('td', {}, m.is_mom ? '★' : ''),
                state.showExp ? [m.dribbles_exp, m.interceptions_exp, m.possession_won_exp, m.possession_lost_exp].map((v) => el('td', { class: 'exp' }, fmtNum(v))) : null,
              ),
            )
          : [emptyRow(state.showExp ? 14 : 10, 'Sin partidos para estos filtros.')],
      ),
    ),
  );

  // Evolución semanal: su calificación media por semana (el tooltip muestra la del equipo).
  const weeklyBox = el('div', { class: 'chart' }, el('h3', {}, 'Calificación media por semana'));
  const drawWeekly = () => {
    const team = new Map(weeklyAverages(state.timeline).map((w) => [w.week, w]));
    drawLineChart(weeklyBox, weeklyAverages(state.timeline, personId), {
      label: 'Calificación media por semana',
      value: (w) => w.avg,
      date: (w) => `${w.week}T12:00:00Z`,
      min: 0,
      max: 10,
      pad: 0.5,
      emptyText: 'Sin partidos en este rango.',
      tooltip: (w) => [
        el('div', {}, el('strong', {}, fmtNum(w.avg, 2)), ` · ${w.n} PJ`),
        el('div', { class: 'muted' }, `Semana del ${fmtDate(`${w.week}T12:00:00Z`, false)}`),
        team.get(w.week) ? el('div', {}, `Equipo: ${fmtNum(team.get(w.week).avg, 2)}`) : null,
      ],
    });
  };

  const byMatch = perMatchRows(matches);
  // Las gráficas con ejes se dibujan al mostrarse su pestaña, con el ancho real
  // disponible: así los textos de los ejes no se encogen en el celular.
  const rivalSlot = el('div', { class: 'pchart-slot' }),
    distSlot = el('div', { class: 'pchart-slot' });
  const drawMeasured = () => {
    for (const [slot, make] of [
      [rivalSlot, chartRatingVsRival],
      [distSlot, chartRatingDistribution],
    ]) {
      const w = Math.max(240, Math.floor(slot.clientWidth) - 30);
      slot.replaceChildren(make(byMatch, w));
    }
  };
  // Pestañas internas: menos desplazamiento, sobre todo en el celular.
  const sec = (title, content) => (content ? [el('p', { class: 'section-title' }, title), content] : null);
  const historyTools = el('div', { class: 'history-tools' });
  const historyRows = [...table.querySelectorAll('tbody tr')];
  if (historyRows.length > 20) {
    const status = el('span', { role: 'status', class: 'muted small' });
    const more = el('button', { type: 'button', onclick: () => limit(count + 20) }, 'Ver 20 más');
    const all = el('button', { type: 'button', onclick: () => limit(historyRows.length) }, 'Ver todos');
    let count = 0;
    function limit(n) {
      count = Math.min(n, historyRows.length);
      historyRows.forEach((row, i) => {
        row.hidden = i >= count;
      });
      status.textContent = count + ' de ' + historyRows.length + ' partidos';
      more.disabled = all.disabled = count === historyRows.length;
    }
    historyTools.append(status, more, all);
    limit(20);
  }
  const panels = {
    resumen: [
      basics,
      el('div', { class: 'person-overview' }, playerRadar(summary, state.ranking), el('div', { class: 'person-strengths' }, sec('Fortalezas y aspectos por mejorar', improveBlock(personId)))),
      contributionSection(personId),
      sec('En este club, según EA', careerSection),
      sec('Su Pro', profileSection),
      el('div', { class: 'grid-2' }, chartBox, overallBox),
    ],
    // Orden por importancia: rendimiento, relativo a la posición,
    // evolución y, al final, la posición recomendada (orientativa).
    rendimiento: [
      sec('Su lugar en el equipo', teamPlaceSection(personId)),
      sec('Rendimiento y participación', advanced),
      sec('Comparado con su posición · 100 es el promedio', relTiles),
      sec('Dónde recupera el balón*', recoveryZonesSection(personId)),
      el('div', { class: 'grid-2' }, rivalSlot, distSlot),
      weeklyBox,
      sec('Posición recomendada', fit),
    ],
    contexto: [
      sec('Nivel y división', divisionSection),
      el('div', { class: 'grid-2' }, chartPositions(byMatch), chartCalendar(byMatch)), // sin escala: no hace falta medir
      sec('Récords y rachas', records),
    ],
    partidos: [historyRows.length > 20 ? historyTools : null, table],
  };
  const labels = { resumen: 'Resumen', rendimiento: 'Rendimiento', contexto: 'Contexto', partidos: `Partidos (${matches.length})` };
  if (!panels[state.personTab]) state.personTab = 'resumen';
  const drawn = new Set();
  const panelEls = Object.fromEntries(
    Object.entries(panels).map(([k, v]) => [
      k,
      el('div', { class: 'detail-panel', role: 'tabpanel', id: `panel-${k}`, 'aria-labelledby': `detail-tab-${k}`, tabindex: 0, hidden: k !== state.personTab }, v.flat(Infinity).filter(Boolean)),
    ]),
  );
  const tabButtons = Object.keys(panels).map((k) =>
    el(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `detail-tab-${k}`,
        tabindex: k === state.personTab ? 0 : -1,
        'aria-selected': String(k === state.personTab),
        'aria-controls': `panel-${k}`,
        onclick: () => {
          state.personTab = k;
          for (const b of tabButtons) {
            const active = b.id === `detail-tab-${k}`;
            b.setAttribute('aria-selected', String(active));
            b.tabIndex = active ? 0 : -1;
          }
          for (const [pk, p] of Object.entries(panelEls)) p.hidden = pk !== k;
          // Los gráficos se dibujan al mostrarse: oculto no tienen ancho.
          if (k === 'rendimiento' && !drawn.has(k)) {
            drawn.add(k);
            drawWeekly();
            drawMeasured();
          }
        },
      },
      labels[k],
    ),
  );

  const moveTabFocus = (event) => {
    const i = tabButtons.indexOf(event.target);
    if (i < 0) return;
    const count = tabButtons.length;
    let next;
    switch (event.key) {
      case 'ArrowLeft':
        next = (i - 1 + count) % count;
        break;
      case 'ArrowRight':
        next = (i + 1) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    tabButtons[next].focus();
    tabButtons[next].click();
  };

  box.replaceChildren(
    ...[
      el(
        'div',
        { class: 'detail-head' },
        el(
          'div',
          { class: 'detail-id' },
          el('div', { class: 'detail-avatar' }, avatar(name, true), photoControls(personId, name)),
          el(
            'div',
            {},
            el('h2', {}, name),
            el(
              'div',
              { class: 'badges' },
              state.positions?.get(personId)?.length ? positionShares(personId, summary?.main_position) : posBadge(summary?.main_position),
              platforms.map((p) => el('span', { class: 'badge' }, platformLabel(p))),
              ...(state.archLevels?.get(personId) ?? []).map((a) => el('span', { class: 'badge', title: archLevelTitle(a) }, archLevelText(a))),
              !state.archLevels?.get(personId)?.some((a) => a.ovr != null) && summary?.pro_overall != null
                ? el('span', { class: 'badge', title: 'Media del Pro que EA registra para el club. EA no indica a qué arquetipo corresponde.' }, `Media del Pro ${summary.pro_overall}`)
                : null,
              summary?.pro_name ? el('span', { class: 'badge', title: 'Nombre del personaje' }, summary.pro_name) : null,
            ),
          ),
        ),
        el(
          'div',
          { class: 'detail-actions' },
          pieceShareButton({
            title: name,
            hint: 'Compartir la ficha del jugador',
            origin: () => box.querySelector('.detail-tabs'),
            content: () => [box.querySelector('.detail-head').cloneNode(true), basics.cloneNode(true)],
          }),
          el('button', { type: 'button', class: 'close', onclick: () => compareWith(personId) }, 'Comparar con…'),
          close,
        ),
      ),
      el('div', { class: 'detail-tabs', role: 'tablist', 'aria-label': 'Secciones del jugador', onkeydown: moveTabFocus }, tabButtons),
      ...Object.values(panelEls),
    ],
  );
  box.hidden = false;
  if (state.personTab === 'rendimiento') {
    drawn.add('rendimiento');
    drawWeekly();
    drawMeasured();
  }
  drawLineChart(
    chartBox,
    matches.filter((m) => m.rating != null),
    {
      label: 'Calificación por partido',
      value: (p) => p.rating,
      date: (p) => p.played_at,
      min: 0,
      max: 10,
      pad: 0.5,
      emptyText: 'Sin calificaciones en este rango.',
      tooltip: (p) => [
        el('div', {}, el('strong', {}, fmtNum(p.rating, 1)), ` · ${OUTCOME[p.outcome]?.label ?? ''} ${p.goals_for}–${p.goals_against}`),
        el(
          'div',
          { class: 'muted' },
          `${fmtDate(p.played_at, false)} · ${p.opponent_name ?? ''}${p.opponent_skill_rating ? ` · nivel ${levelWithGap(p.opponent_skill_rating, skillGap(p), p.club_skill_approx)}` : ''}`,
        ),
        el('div', {}, `G ${p.goals} · A ${p.assists}${p.is_mom ? ' · ★ MVP' : ''}`),
      ],
    },
  );
  showPersonBox(box, 'start');

  // Media del Pro: fotos diarias de members/stats enlazadas a esta persona por gamertag.
  try {
    const names = members.filter((m) => m.person_id === personId).map((m) => m.member_name);
    const history = (await api.getMemberHistory(names, state.clubId)).filter((h) => h.pro_overall != null);
    if (!isCurrent()) return;
    fillLevelTiles(levelTiles, history, matches);
    drawLineChart(overallBox, history, {
      label: 'Media del Pro',
      value: (h) => h.pro_overall,
      date: (h) => `${h.snapshot_date}T12:00:00Z`,
      min: 40,
      max: 99,
      pad: 1,
      emptyText: 'Aún no hay registros de la media del Pro de este jugador.',
      tooltip: (h) => [
        el('div', {}, el('strong', {}, `Media del Pro ${h.pro_overall}`), names.length > 1 ? ` · ${h.member_name}` : ''),
        el('div', { class: 'muted' }, `${fmtDate(`${h.snapshot_date}T12:00:00Z`, false)} · ${h.games_played} partidos según EA`),
      ],
    });
  } catch {
    overallBox.append(el('p', { class: 'muted' }, 'No se pudo cargar el historial de la media del Pro.'));
    fillLevelTiles(levelTiles, [], matches);
  }
}

// ---------------------------------------------------------------------------
// Gráficas del equipo. Un color fijo por jugador (--s1..--s8, en orden de
// aparición, nunca por puesto: filtrar no repinta a nadie) y SIEMPRE el nombre al
// lado de la marca, porque en modo claro algunos colores tienen poco contraste.
// ---------------------------------------------------------------------------

const colLabel = (key) => {
  const c = RANKING_COLUMNS.find((x) => x.key === key);
  return c ? metricLabel(c, c.title ?? c.label) : key;
};
const colValue = (key, r) => {
  const c = RANKING_COLUMNS.find((x) => x.key === key);
  return c?.render ? null : fmtNum(r[key], c?.digits ?? 0);
};
/** Opciones de un desplegable agrupadas por tema, como en Comparar. */
function groupedOptions(cols, labelOf) {
  const groups = new Map();
  for (const c of cols) {
    const g = c.theme ?? 'General';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(c);
  }
  return [...groups].map(([g, list]) =>
    el(
      'optgroup',
      { label: g },
      list.map((c) => el('option', { value: c.key }, labelOf(c))),
    ),
  );
}
/** Datos numéricos que tienen sentido en un eje o en el mapa de calor. */
const numericColumns = () => RANKING_COLUMNS.filter((c) => !c.text && c.key !== 'wins');

/** 1. Dos datos a la vez: dispersión con ejes a elegir; el tamaño es PJ y las líneas punteadas, la mediana. */
function renderScatter(rows) {
  const box = $('#rk-scatter');
  if (!measureSection(box, () => renderScatter(rows))) return;
  const cols = numericColumns();
  for (const [sel, key] of [
    ['#sc-x', 'x'],
    ['#sc-y', 'y'],
  ]) {
    const s = $(sel);
    if (!s.options.length)
      s.replaceChildren(
        ...groupedOptions(cols, (c) => {
          const name = metricOptionLabel(c);
          return c.exp && !name.includes('*') ? `${name} *` : name;
        }),
      );
    s.value = state.scatter[key];
  }
  const { x: kx, y: ky } = state.scatter;
  const pts = rows.filter((r) => r[kx] != null && r[ky] != null).map((r) => ({ r, x: Number(r[kx]), y: Number(r[ky]) }));
  if (pts.length < 2) {
    box.replaceChildren(el('p', { class: 'muted small' }, 'Hacen falta al menos 2 jugadores con los dos datos.'));
    return;
  }
  const W = widthOf(box),
    H = Math.round(Math.min(340, Math.max(240, W * 0.5))),
    L = 44,
    R = 16,
    T = 14,
    B = 36;
  const [x0, x1] = niceRange(pts.map((p) => p.x)),
    [y0, y1] = niceRange(pts.map((p) => p.y));
  const sx = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R),
    sy = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const maxPj = Math.max(...pts.map((p) => p.r.matches));
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pchart-svg', role: 'img', 'aria-label': `${colLabel(kx)} contra ${colLabel(ky)} por jugador` });
  for (let i = 0; i <= 4; i++) {
    const yv = y0 + ((y1 - y0) * i) / 4;
    s.append(
      svg('line', { x1: L, x2: W - R, y1: sy(yv), y2: sy(yv), class: 'grid-line' }),
      svgText(L - 6, sy(yv) + 4, fmtNum(yv, Math.abs(y1 - y0) < 10 ? 1 : 0), { class: 'axis', 'text-anchor': 'end' }),
    );
  }
  s.append(
    svgText(L, H - 8, fmtNum(x0, Math.abs(x1 - x0) < 10 ? 1 : 0), { class: 'axis' }),
    svgText(W - R, H - 8, fmtNum(x1, Math.abs(x1 - x0) < 10 ? 1 : 0), { class: 'axis', 'text-anchor': 'end' }),
  );
  s.append(svgText((L + W - R) / 2, H - 8, `${state.scatter.xLabel ?? colLabel(kx)} →`, { class: 'axis', 'text-anchor': 'middle' }));
  const mx = median(pts.map((p) => p.x)),
    my = median(pts.map((p) => p.y));
  s.append(svg('line', { x1: sx(mx), x2: sx(mx), y1: T, y2: H - B, class: 'median-line' }), svg('line', { x1: L, x2: W - R, y1: sy(my), y2: sy(my), class: 'median-line' }));
  const placed = [];
  for (const p of [...pts].sort((a, b) => b.r.matches - a.r.matches)) {
    const rr = 5 + 9 * Math.sqrt(p.r.matches / maxPj);
    const few = p.r.matches < PODIUM_MIN_MATCHES;
    const g = svg('g', { class: `sc-dot${few ? ' few' : ''}`, tabindex: '0' });
    g.append(svg('circle', { cx: sx(p.x), cy: sy(p.y), r: rr, style: `fill:${few ? 'var(--ink-3)' : personColor(p.r.person_id)}` }));
    const right = sx(p.x) < W - 110;
    // Etiquetas sin pisarse: si choca con una ya puesta, baja 14 px.
    const lx = sx(p.x) + (right ? rr + 4 : -rr - 4),
      lw = p.r.person_name.length * 7;
    const x0b = right ? lx : lx - lw;
    let ly = sy(p.y) + 4;
    while (placed.some((b) => Math.abs(b.y - ly) < 13 && x0b < b.x1 && x0b + lw > b.x0)) ly += 14;
    placed.push({ x0: x0b, x1: x0b + lw, y: ly });
    g.append(svgText(lx, ly, p.r.person_name, { class: 'dot-label', 'text-anchor': right ? 'start' : 'end' }));
    svgTitle(g, `${p.r.person_name} (${p.r.matches} PJ): ${colLabel(kx)} ${colValue(kx, p.r) ?? p.x} · ${colLabel(ky)} ${colValue(ky, p.r) ?? p.y}`);
    g.addEventListener('click', () => openPerson(p.r.person_id));
    s.append(g);
  }
  box.replaceChildren(
    el('div', { class: 'sc-ylabel muted small' }, `↑ ${colLabel(ky)}`),
    s,
    el(
      'p',
      { class: 'muted small' },
      'Las líneas punteadas marcan la mediana de cada dato. En algunos datos, como las pérdidas, menos es mejor. Los puntos más grandes indican más partidos. En gris, menos de 3 partidos.',
    ),
  );
}

/** 2. Mapa de calor: jugador × dato, color según el puesto en el equipo (más intenso = mejor). */
function renderHeatmap(rows) {
  const box = $('#rk-heat');
  const cols = visibleColumns().filter((c) => !c.text && c.kind !== 'base' && betterOf(c));
  const people = rows.filter((r) => r.matches >= state.minMatches);
  if (people.length < 2 || !cols.length) {
    box.replaceChildren(el('p', { class: 'muted small' }, 'Hacen falta al menos 2 jugadores.'));
    return;
  }
  const places = new Map(
    cols.map((c) => {
      const o = bestFirst(people, c) ?? [];
      return [c.key, { p: placesOf(o, c), n: o.length }];
    }),
  );
  const shade = (place, n) => (n < 2 ? 50 : Math.round(15 + 85 * (1 - (place - 1) / (n - 1))));
  const head = el(
    'tr',
    {},
    el('th', { scope: 'col', class: 'left' }, 'Jugador'),
    cols.map((c) => el('th', { scope: 'col', class: c.exp ? 'exp' : null, title: c.title }, c.label)),
  );
  const body = people.map((r) =>
    el(
      'tr',
      { class: `clickable${r.matches < PODIUM_MIN_MATCHES ? ' low-sample' : ''}`, ...onActivate(() => openPerson(r.person_id)) },
      el('td', { class: 'left' }, playerCell(r.person_name)),
      cols.map((c) => {
        const { p, n } = places.get(c.key);
        const place = p.get(r.person_id);
        if (r[c.key] == null || place == null) return el('td', { class: 'muted' }, '—');
        const pct = shade(place, n);
        return el('td', { class: 'heat', style: `--heat:${pct}%`, title: `${c.title ?? c.label}: ${place}º de ${n}` }, c.render ? c.render(r) : fmtNum(r[c.key], c.digits ?? 0));
      }),
    ),
  );
  box.replaceChildren(
    el('div', { class: 'table-wrap' }, el('table', { class: 'data heatmap', 'data-share-cols': '' }, el('thead', {}, head), el('tbody', {}, body))),
    el(
      'p',
      { class: 'muted small heat-legend' },
      'Puesto en el equipo: ',
      el('span', { class: 'heat-sw', style: '--heat:15%' }),
      ' último ',
      el('span', { class: 'heat-sw', style: '--heat:57%' }),
      ' medio ',
      el('span', { class: 'heat-sw', style: '--heat:100%' }),
      ' primero. En datos como las pérdidas, ocupa el primer puesto quien tiene menos.',
    ),
  );
}

/** 4. Por posición: cada índice como un punto por jugador alrededor de la línea 100. */
function renderRoleDots(rows, group) {
  const box = $('#roles-chart');
  if (!measureSection(box, () => renderRoleDots(rows, group))) return;
  const cols = ROLE_COLUMNS.filter((c) => state.showExp || !c.exp);
  const people = rows.filter((r) => r.matches >= state.minMatches);
  const vals = people.flatMap((r) =>
    cols
      .map((c) => r[c.key])
      .filter((v) => v != null)
      .map(Number),
  );
  if (!vals.length) {
    box.replaceChildren(el('p', { class: 'muted small chart-empty' }, 'Sin índices para estos filtros.'));
    return;
  }
  // Si todos dan 100, nadie comparte posición con otro (p. ej. cada uno con un arquetipo
  // distinto): cada uno ES el promedio de su posición y no hay con quién compararlo.
  if (vals.every((v) => Math.abs(v - 100) < 0.5)) {
    box.replaceChildren(
      el(
        'p',
        { class: 'muted small' },
        group === 'archetype'
          ? 'Todos los índices se muestran en 100. Esto puede ocurrir si nadie comparte arquetipo. Elige «Posición» para probar otra referencia.'
          : 'Todos los índices se muestran en 100. Esto puede ocurrir si nadie comparte posición.',
      ),
    );
    return;
  }
  // Escala limitada a ±60: un valor extremo (p. ej. 332 con 2 PJ) no aplasta a los demás;
  // se dibuja en el borde, hueco y con su número.
  const CAP = 60;
  const span = Math.min(CAP, Math.max(30, ...vals.map((v) => Math.abs(v - 100)))) * 1.1;
  const labels = cols.map((c) => (c.key === 'tackles90_idx' ? 'Entradas por 90 min' : c.label));
  const measureLabel = textWidth('700 12px ' + getComputedStyle(box).fontFamily);
  const W = widthOf(box),
    L = Math.max(120, Math.ceil(Math.max(...labels.map(measureLabel))) + 12),
    R = 44,
    rowH = 34,
    T = 10,
    H = T + cols.length * rowH + 26;
  const sxRaw = (v) => L + ((v - (100 - span)) / (2 * span)) * (W - L - R);
  const sx = (v) => sxRaw(Math.max(100 - span, Math.min(100 + span, v)));
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pchart-svg', role: 'img', 'aria-label': `Índices de cada jugador frente al promedio ${roleReference(group)}` });
  // En pantallas angostas, textos cortos para que no se pisen.
  const narrow = W < 460;
  s.append(
    svg('line', { x1: sx(100), x2: sx(100), y1: T - 4, y2: H - 24, class: 'axis-line' }),
    svgText(sx(100), H - 8, narrow ? '100' : `100 = promedio ${roleReference(group)}`, { class: 'axis', 'text-anchor': 'middle' }),
  );
  s.append(
    svgText(L, H - 8, narrow ? `${fmtNum(100 - span)}` : `${fmtNum(100 - span)} peor`, { class: 'axis' }),
    svgText(W - R, H - 8, narrow ? `${fmtNum(100 + span)}` : `mejor ${fmtNum(100 + span)}`, { class: 'axis', 'text-anchor': 'end' }),
  );
  cols.forEach((c, i) => {
    const y = T + i * rowH + rowH / 2;
    s.append(svg('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid-line' }), svgText(L - 8, y + 4, labels[i], { class: 'axis strong', 'text-anchor': 'end' }));
    for (const r of people) {
      if (r[c.key] == null) continue;
      const v = Number(r[c.key]);
      const g = svg('g', { tabindex: '0' });
      const out = Math.abs(v - 100) > span;
      g.append(
        svg('line', { x1: sx(100), x2: sx(v), y1: y, y2: y, style: `stroke:${personColor(r.person_id)}`, class: 'lolli' }),
        svg('circle', { cx: sx(v), cy: y, r: 6, style: out ? `fill:none;stroke:${personColor(r.person_id)};stroke-width:2.5` : `fill:${personColor(r.person_id)}` }),
      );
      // Si queda por debajo de la escala, el número va encima del punto: a la izquierda está el nombre de la fila.
      if (out)
        g.append(
          v > 100 ? svgText(sx(v) + 9, y + 4, fmtNum(v, 0), { class: 'axis strong', 'text-anchor': 'start' }) : svgText(sx(v), y - 10, fmtNum(v, 0), { class: 'axis strong', 'text-anchor': 'middle' }),
        );
      svgTitle(g, `${r.person_name} · ${c.label}: ${fmtNum(v, 0)} (${r.matches} PJ)${out ? ' · fuera de la escala' : ''}`);
      s.append(g);
    }
  });
  box.replaceChildren(
    s,
    el(
      'p',
      { class: 'chart-legend muted small' },
      people.map((r) => el('span', {}, el('span', { class: 'sw', style: `background:${personColor(r.person_id)}` }), ` ${r.person_name}  `)),
    ),
    el(
      'p',
      { class: 'muted small' },
      el('span', { 'data-share-skip': '' }, 'Pasa el cursor sobre un punto para ver el jugador y su índice. '),
      'Un círculo hueco indica un valor fuera de la escala, con el índice al lado.',
    ),
  );
}

/** 5. Comparar: una línea por jugador entre los grupos (p. ej. rival superior → inferior). */
function renderSlope(list, buckets, metric, bucketLabel) {
  const box = $('#compare-chart');
  // La gráfica compara grupos: con uno solo (p. ej. todos los partidos de liga) no hay nada que unir.
  if (buckets.length < 2) {
    box.replaceChildren(
      el(
        'p',
        { class: 'muted small chart-empty' },
        buckets.length ? `Solo hay partidos en un grupo (${bucketLabel(buckets[0]).text}). La gráfica aparece cuando haya partidos en otro grupo.` : 'Sin partidos para estos filtros.',
      ),
    );
    return;
  }
  const series = list
    .map(([id, p]) => ({ id, name: p.name, pts: buckets.map((b, i) => ({ i, b, v: p.cells[b]?.[metric] == null ? null : Number(p.cells[b][metric]), n: p.cells[b]?.matches })) }))
    .filter((s) => s.pts.filter((p) => p.v != null).length >= 2);
  if (!series.length) {
    box.replaceChildren(el('p', { class: 'muted small' }, 'Nadie tiene datos en al menos dos grupos todavía.'));
    return;
  }
  const W = widthOf(box),
    H = 240,
    L = 40,
    R = 120,
    T = 14,
    B = 30;
  const [y0, y1] = niceRange(
    series.flatMap((s) => s.pts.filter((p) => p.v != null).map((p) => p.v)),
    0.15,
  );
  const sx = (i) => L + (i / (buckets.length - 1)) * (W - L - R),
    sy = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const digits = METRIC[metric]?.digits ?? 1;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'pchart-svg', role: 'img', 'aria-label': `${METRIC[metric]?.label ?? metric} de cada jugador en cada grupo` });
  for (let i = 0; i <= 4; i++) {
    const v = y0 + ((y1 - y0) * i) / 4;
    s.append(svg('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), class: 'grid-line' }), svgText(L - 6, sy(v) + 4, fmtNum(v, digits), { class: 'axis', 'text-anchor': 'end' }));
  }
  buckets.forEach((b, i) =>
    s.append(
      svg('line', { x1: sx(i), x2: sx(i), y1: T, y2: H - B, class: 'grid-line' }),
      svgText(sx(i), H - 8, bucketLabel(b).text, { class: 'axis', 'text-anchor': i === 0 ? 'start' : i === buckets.length - 1 ? 'end' : 'middle' }),
    ),
  );
  const ends = series
    .map((se) => ({ se, last: se.pts.filter((p) => p.v != null).at(-1) }))
    .map((e) => ({ ...e, y: sy(e.last.v) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  for (const { se, last, y } of ends) {
    const color = personColor(se.id);
    const g = svg('g', { class: 'race-line', tabindex: '0' });
    const ok = se.pts.filter((p) => p.v != null);
    g.append(svg('polyline', { points: ok.map((p) => `${sx(p.i)},${sy(p.v)}`).join(' '), style: `stroke:${color}` }));
    for (const p of ok) g.append(svg('circle', { cx: sx(p.i), cy: sy(p.v), r: 4 + Math.min(4, (p.n ?? 1) / 3), style: `fill:${color}` }));
    g.append(svgText(sx(last.i) + 10, y + 4, `${se.name}`, { class: 'dot-label' }));
    svgTitle(g, `${se.name}: ${ok.map((p) => `${bucketLabel(p.b).text} ${fmtNum(p.v, digits)} (${p.n} PJ)`).join(' · ')}`);
    g.addEventListener('click', () => openPerson(se.id));
    s.append(g);
  }
  box.replaceChildren(
    s,
    el(
      'p',
      { class: 'muted small' },
      `Cada línea es un jugador. Un punto más grande indica más partidos, hasta el tamaño máximo. Para este dato, ${METRIC[metric]?.low ? 'menos' : 'más'} es mejor. Con pocos partidos la diferencia puede ser casualidad.`,
    ),
  );
}

/** 6. Matriz de duplas: % de victorias cuando dos juegan juntos (gris = menos de 3 partidos juntos). */
function renderPairMatrix(all, people) {
  const box = $('#pairs-matrix');
  const ppl = people.slice(0, 10);
  if (ppl.length < 2) {
    box.replaceChildren(el('p', { class: 'muted small chart-empty' }, 'La matriz aparece cuando haya al menos 2 jugadores con el mínimo de partidos.'));
    return;
  }
  const head = el(
    'tr',
    {},
    el('th', { scope: 'col' }),
    ppl.map((p) => el('th', { scope: 'col', title: p.person_name }, p.person_name)),
  );
  const body = ppl.map((a) =>
    el(
      'tr',
      {},
      el('th', { scope: 'row', class: 'left' }, a.person_name),
      ppl.map((b) => {
        if (a.person_id === b.person_id) return el('td', { class: 'pm-self' }, '');
        const t = teamResults(all.filter((m) => m.people.has(a.person_id) && m.people.has(b.person_id)));
        if (!t.n) return el('td', { class: 'muted' }, '—');
        const few = t.n < PODIUM_MIN_MATCHES;
        return el(
          'td',
          {
            class: `heat${few ? ' few' : ''}`,
            style: few ? null : `--heat:${Math.round(15 + 0.85 * t.winPct)}%`,
            title: `${a.person_name} + ${b.person_name}: ${t.n} PJ juntos, ${vedText(t)} (${fmtNum(t.winPct, 0)} % de victorias)${few ? '. Pocos partidos: no es confiable' : ''}`,
          },
          el('strong', {}, `${fmtNum(t.winPct, 0)} %`),
          el('span', { class: 'muted small' }, ` ${t.n} PJ`),
        );
      }),
    ),
  );
  box.replaceChildren(
    el('div', { class: 'table-wrap' }, el('table', { class: 'data heatmap matrix' }, el('thead', {}, head), el('tbody', {}, body))),
    el(
      'p',
      { class: 'muted small heat-legend' },
      '% de victorias cuando juegan juntos: ',
      el('span', { class: 'heat-sw', style: '--heat:15%' }),
      ' 0 % ',
      el('span', { class: 'heat-sw', style: '--heat:100%' }),
      ' 100 %. En gris, menos de 3 partidos juntos (no es confiable).',
    ),
  );
}

/** 11. Su lugar en el equipo: por cada dato, de último a primero, entre quienes cumplen el mínimo de partidos. */
function teamPlaceSection(personId) {
  const people = state.ranking.filter((r) => r.matches >= state.minMatches);
  const me = people.find((r) => r.person_id === personId);
  if (!me || people.length < 2) return null;
  const cols = visibleColumns().filter((c) => !c.text && c.kind !== 'base' && betterOf(c) && me[c.key] != null);
  const rows = cols
    .map((c) => {
      const o = bestFirst(people, c) ?? [];
      const place = placesOf(o, c).get(personId),
        n = o.length;
      return { c, place, n, pct: n < 2 ? 50 : (100 * (n - place)) / (n - 1) };
    })
    .filter((x) => x.place != null);
  return el(
    'div',
    {},
    el(
      'div',
      { class: 'place-rows' },
      rows.map(({ c, place, n, pct }) =>
        el(
          'div',
          { class: `place-row${c.exp ? ' exp' : ''}`, title: `${c.title ?? c.label}: ${place}º de ${n}` },
          el('span', { class: 'place-label' }, metricLabel(c, c.pick ?? c.title ?? c.label)),
          el('span', { class: 'place-track' }, el('i', { style: `width:${Math.max(3, pct)}%` }), el('b', { 'aria-hidden': 'true' })),
          el('span', { class: 'place-val' }, `${place}º de ${n}`),
        ),
      ),
    ),
    el(
      'p',
      { class: 'muted small' },
      `La barra indica el puesto en cada dato. Llena indica el primer puesto cuando hay varios jugadores. La marca central señala la mitad del grupo o un único jugador con dato. La comparación incluye hasta ${people.length} jugadores con el mínimo de partidos y con dato disponible.`,
    ),
  );
}

const bestScaleName = BEST_MIN_SPREAD === BEST_SCALE_A_SPREAD ? 'Escala A' : 'Escala vigente';
const bestNotePerSdText = new Intl.NumberFormat('es-CO', { maximumSignificantDigits: 15 }).format(BEST_NOTE_PER_SD);
const bestNoteFormula = `50 + ${bestNotePerSdText} × (índice corregido − 100) ÷ dispersión del criterio entre los jugadores del ranking (mínimo ${BEST_MIN_SPREAD}).`;

// Encabezados de la tabla de criterios del mejor jugador, con la explicación
// que se ve al pasar el cursor (title).
const BEST_COLS = [
  ['Criterio', 'Qué se evalúa. Debajo están los datos que usa cada criterio y sus índices. El asterisco (*) marca un dato experimental.'],
  [
    'Índice',
    `100 es la referencia y un índice más alto mejora la nota. La referencia por posición usa a los demás compañeros con al menos ${BEST_PEER_MIN} partidos y el ${fmtNum(100 * BEST_PEER_SHARE)} % de los partidos del club. Para medir la diversidad de esa referencia, cada compañero cuenta de forma gradual hasta completar ${BEST_PEER_FULL} partidos efectivos con datos en esa posición. MVP ajustado y Juego limpio usan el promedio de la clasificación. En Impacto, 100 indica que al club le fue igual con y sin el jugador, frente a los puntos esperados ante cada rival.`,
  ],
  [
    'Índice ajustado por partidos',
    `Con pocos partidos, el índice se acerca a 100. Se calcula como 100 + (índice − 100) × partidos ponderados ÷ (partidos ponderados + ${BEST_SHRINK_K}). Para Impacto se toma el menor recuento ponderado con y sin el jugador en cada ventana y tamaño de equipo. La suma se divide entre ${BEST_IMPACT_WINDOW} para compensar el solapamiento.`,
  ],
  ['Nota', `El índice corregido se convierte en una nota: ${bestNoteFormula} Un índice de 100 da una nota de 50. La nota se limita a 0–100.`],
  ['Peso efectivo', 'Porcentaje del puntaje para este jugador después de repartir ataque y defensa según el arquetipo y redistribuir los criterios sin dato.'],
  ['Puntos que aporta', 'Puntos que suma este criterio. Se obtienen al multiplicar la nota por el peso efectivo. La suma de esta columna es el puntaje.'],
];
const ARCH_FAMILY_LABEL = { offensive: 'ofensivo', balanced: 'equilibrado', defensive: 'defensivo' };

/**
 * #115: "Cuida el balón*" explicado en el desglose (desplegable, legible en el celular).
 * Los pesos se leen de SUB.ballcare: si cambian, el texto cambia con ellos.
 */
function bestBallcareHelp() {
  const [losses, feedback] = SUB.ballcare;
  const total = losses.w + feedback.w;
  return el(
    'details',
    { class: 'col-help small' },
    el('summary', {}, '¿Cómo se calcula «Cuida el balón*»?'),
    el(
      'dl',
      {},
      el('dt', {}, 'Los dos datos'),
      el('dd', {}, 'Pérdidas por toque* = pérdidas ÷ (pases completados + conducciones*). Esa suma aproxima cuántas veces tuvo el balón.'),
      el(
        'dd',
        {},
        '«Amarra y la pierde*» por toque = avisos de EA divididos por los toques aproximados. Los avisos parecen indicar pérdidas al retener el balón. Falta comprobar en el juego qué jugadas los activan.',
      ),
      el('dd', {}, `Con los dos datos, las pérdidas valen ${losses.w} de cada ${total} partes del criterio y el aviso ${feedback.w}. Si falta uno, el otro lleva todo el peso.`),
      el('dt', {}, 'Ejemplo'),
      el('dd', {}, '8 pases completados, 4 conducciones y 3 pérdidas: 3 ÷ (8 + 4) = 25 % de pérdidas por toque.'),
      el('dt', {}, 'Cómo leer el índice'),
      el(
        'dd',
        {},
        'El índice combina ambos datos con ajuste por la diferencia de nivel con el rival. Menos pérdidas y avisos por toque mejoran el índice. El valor 100 indica que igualó la referencia de su posición o que faltaron datos para comparar.',
      ),
      el('dt', {}, '¿Por qué no se usan los pases intentados?'),
      el(
        'dd',
        {},
        'Un pase fallido no siempre es una pérdida: el equipo puede recuperar el balón en la jugada siguiente. EA solo da los totales, no el orden de las jugadas, así que no se puede separar un caso del otro. Por eso se divide por los pases completados.',
      ),
    ),
  );
}

/** Gráfica de la evolución del puntaje (dentro del desglose del jugador). */
function bestHistoryChart(personId) {
  const box = el('div', { class: 'best-history' });
  const loading = el('p', { class: 'muted small' }, 'Calculando la evolución…');
  box.append(
    el('h4', {}, 'Cómo ha cambiado su puntaje'),
    el(
      'p',
      { class: 'muted small' },
      'Cada punto usa los partidos hasta ese día y los filtros actuales. El rendimiento de los demás también influye en el puntaje. La gráfica empieza cuando el jugador alcanza el mínimo de partidos.',
    ),
    loading,
  );
  requestAnimationFrame(async () => {
    const pts = await bestHistory(personId, () => box.isConnected);
    if (!pts) return;
    loading.remove();
    drawBestHistory(box, pts);
  });
  return box;
}

function drawBestHistory(box, pts) {
  if (pts.length < 2) {
    box.append(
      el(
        'p',
        { class: 'muted small' },
        pts.length ? 'Todavía hay un solo día con el mínimo de partidos: hace falta más historia para la gráfica.' : 'Todavía no tiene el mínimo de partidos en ningún día.',
      ),
    );
    return;
  }
  const holder = el('div', { class: 'chart' });
  box.append(holder);
  drawLineChart(holder, pts, {
    value: (p) => p.score,
    date: (p) => `${p.date}T12:00:00Z`,
    min: 0,
    max: 100,
    pad: 3,
    step: 5,
    label: 'Puntaje de mejor jugador por día',
    tooltip: (p) => [
      el('div', {}, el('strong', {}, fmtNum(p.score, 1)), ` · ${p.place}.º de ${p.n}`),
      el('div', { class: 'muted' }, `${fmtDate(`${p.date}T12:00:00Z`, false)} · ${p.matches} PJ de ${p.clubMatches}`),
    ],
  });
}

function bestTable(headers, rows) {
  return el(
    'div',
    { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': headers.join(', ') },
    el(
      'table',
      { class: 'data' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          headers.map((h, i) => el('th', { scope: 'col', class: i ? '' : 'left' }, h)),
        ),
      ),
      el(
        'tbody',
        {},
        rows.map((row) =>
          el(
            'tr',
            {},
            row.map((v, i) => (i ? el('td', {}, v) : el('th', { scope: 'row', class: 'left wrap' }, v))),
          ),
        ),
      ),
    ),
  );
}
function bestDelta(v) {
  return (v >= 0.005 ? '+' : '') + fmtNum(Math.abs(v) < 0.005 ? 0 : v, 2);
}
const BEST_PROFILE_MIN_POINTS = 0.005 * BEST_NOTE_STRETCH;

function bestProfile(r) {
  const groups = new Map(),
    positions = new Map();
  let seconds = 0;
  for (const t of state.timeline ?? []) {
    if (t.person_id !== r.p.person_id) continue;
    const key = t.position + '/' + t.archetype_id,
      s = Number(t.seconds_played) || 0;
    seconds += s;
    positions.set(t.position, (positions.get(t.position) ?? 0) + s);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const lines = [...positions]
    .sort((a, b) => b[1] - a[1])
    .map(([pos]) => POS_SHORT[pos] ?? '—')
    .join(' / ');
  const data = [...groups.values()].map((group) => {
    const t = group[0];
    const avg = (k) => {
      const vals = group.filter((x) => x[k] != null);
      return vals.length ? fmtNum(vals.reduce((n, x) => n + Number(x[k]), 0) / vals.length, 2) : '—';
    };
    const time = group.reduce((n, x) => n + Number(x.seconds_played ?? 0), 0);
    const ga = group.reduce((n, x) => n + Number(x.goals ?? 0) + Number(x.assists ?? 0), 0);
    const peers = new Set((state.timeline ?? []).filter((x) => x.position === t.position && x.person_id !== t.person_id && x.seconds_played > 0).map((x) => x.person_id));
    return [
      (POS_LABEL[t.position] ?? 'Sin posición') + ' · ' + (t.archetype_id == null ? 'Sin arquetipo registrado' : archetypeName(t.archetype_id)),
      new Set(group.map((x) => x.match_id)).size,
      seconds ? fmtNum((100 * time) / seconds, 1) + ' %' : '—',
      avg('pro_overall'),
      avg('rating'),
      time && group.every((x) => x.goals != null && x.assists != null) ? fmtNum((5400 * ga) / time, 2) : '—',
      peers.size,
    ];
  });
  const parts = r.parts
    .filter((x) => x.points != null && x.share > 0)
    .map((x) => ({ name: x.c.label, v: x.points - x.share / 2 }))
    .sort((a, b) => b.v - a.v);
  const summary = (title, items) =>
    items.length
      ? el(
          'p',
          {},
          el('strong', {}, title + ' · '),
          items
            .slice(0, 2)
            .map((x) => x.name + ' (' + bestDelta(x.v) + ')')
            .join(' · '),
        )
      : null;
  return {
    lines,
    detail: el(
      'div',
      { class: 'best-profile small' },
      summary(
        'Fortalezas',
        parts.filter((x) => x.v >= BEST_PROFILE_MIN_POINTS),
      ),
      summary(
        'Por mejorar',
        parts.reverse().filter((x) => x.v <= -BEST_PROFILE_MIN_POINTS),
      ),
      el('p', { class: 'muted' }, 'Puntos por encima o por debajo de una nota de 50 con sus pesos efectivos.'),
      el(
        'details',
        {},
        el('summary', {}, 'Rendimiento por posición y arquetipo'),
        bestTable(['Posición y arquetipo', 'PJ', 'Minutos (%)', 'Media del Pro', 'Nota EA', 'G+A / 90', 'Compañeros'], data),
        el(
          'p',
          { class: 'muted' },
          'Datos sin ajustes. Las medias usan solo registros disponibles. Compañeros cuenta a los demás que jugaron en esa posición en el período, incluso si aún no son habituales.',
        ),
      ),
    ),
  };
}
function impactSummary(r) {
  const share = r.parts.find((x) => x.c.key === 'impact')?.share;
  return share == null
    ? 'Impacto sin partidos comparables. Su peso se reparte entre los demás criterios.'
    : `Impacto pesa ${fmtNum(share, 2)} % · ${fmtNum(r.impactN, 2)} partidos equivalentes. Alcanza su peso base con ${BEST_IMPACT_FULL}.`;
}
function bestCompare(rows, min) {
  if (rows.length < 2) return null;
  const out = el('div', { class: 'compare-points' });
  const sample = el('div', { class: 'compare-sample muted small', role: 'status' });
  const help = el(
    'p',
    { class: 'muted small' },
    'Los puntos dependen de la nota y del peso efectivo de cada criterio. Diferencia = primero − segundo. El guion cuenta como cero. Los totales se calculan antes de redondear.',
  );
  const group = el('div', { class: 'chips-btn compare-positions', role: 'group', 'aria-label': 'Posición para comparar' });
  let active = '';
  const options = [['', 'Todas'], ...Object.entries(POS_LABEL)].map(([key, label]) => {
    const button = el(
      'button',
      {
        type: 'button',
        onclick: () => {
          active = key;
          draw();
        },
      },
      label,
    );
    group.append(button);
    return { key, label, button, counts: key ? matchesInPosition(state.timeline, key) : null };
  });
  const results = new Map();

  const picks = [0, 1].map((i) =>
    el(
      'select',
      { 'aria-label': 'Jugador ' + (i + 1) },
      rows.map((r, j) => el('option', { value: j, selected: i === j }, r.p.person_name)),
    ),
  );
  function draw() {
    const selected = picks.map((p) => rows[Number(p.value)]);
    const ids = selected.map((r) => r.p.person_id);
    const notes = [];
    let shared = 0;
    for (const { key, label, button, counts } of options) {
      if (!key) continue;
      const games = ids.map((id) => counts.get(id) ?? 0);
      button.hidden = games.includes(0);
      button.disabled = games.some((n) => n < min);
      if (active === key && button.disabled) active = '';
      if (button.hidden) continue;
      shared++;
      if (button.disabled) {
        const short = games.map((n, i) => (n < min ? selected[i].p.person_name + ' lleva ' + n + ' de ' + min + ' PJ' : null)).filter(Boolean);
        notes.push(label + ' · ' + short.join(' y ') + '.');
      }
    }
    for (const { key, button } of options) button.setAttribute('aria-pressed', String(active === key));
    if (!shared) notes.push('No han jugado en una misma posición con estos filtros.');
    let [a, b] = selected;
    if (active) {
      if (!results.has(active)) results.set(active, computeBest(state.ranking, state.timeline, { position: active }));
      const result = results.get(active);
      [a, b] = ids.map((id) => result.rows.find((r) => r.p.person_id === id));
      notes.unshift([a, b].map((r) => r.p.person_name + ' · ' + r.p.matches + ' PJ').join('  /  '));
    }
    for (const r of [a, b]) notes.push(r.p.person_name + ' · ' + impactSummary(r));
    sample.replaceChildren(...notes.map((text) => el('p', {}, text)));
    const pair = (name, x, y) => [name, x == null ? '—' : fmtNum(x, 2), y == null ? '—' : fmtNum(y, 2), bestDelta((x ?? 0) - (y ?? 0))];
    out.replaceChildren(
      bestTable(
        ['Criterio', a.p.person_name, b.p.person_name, 'Diferencia'],
        [...a.parts.map((x, i) => pair(x.c.label, x.points, b.parts[i].points)), pair(el('strong', {}, 'Total'), a.total, b.total)],
      ),
    );
  }
  picks.forEach((p, i) =>
    p.addEventListener('change', () => {
      if (p.value === picks[1 - i].value) picks[1 - i].selectedIndex = rows.findIndex((_, j) => j !== p.selectedIndex);
      draw();
    }),
  );
  draw();
  return el(
    'details',
    { class: 'best-sure' },
    el('summary', {}, 'Comparar jugadores por criterio'),
    el('div', { class: 'best-tools compare-tools' }, picks[0], el('span', { class: 'muted small', 'aria-hidden': 'true' }, 'vs.'), picks[1]),
    el('div', { class: 'compare-filter' }, el('span', { class: 'small muted' }, 'Posición'), group),
    sample,
    help,
    out,
  );
}

function bestTrend(rows, matches) {
  const out = el('div');
  const panel = el(
    'details',
    { class: 'best-sure' },
    el('summary', {}, 'Evolución del puntaje'),
    el(
      'p',
      { class: 'muted small' },
      'Cada punto acumula los partidos del filtro hasta ese encuentro del club. Los espacios indican que faltaba el mínimo para clasificar. El tramo solo cambia lo que ves.',
    ),
  );
  const span = el(
    'select',
    { 'aria-label': 'Tramo visible' },
    [15, 30, 0].map((n) => el('option', { value: n, selected: n === 30 }, n ? 'Últimos ' + n : 'Todos los partidos')),
  );
  const checks = rows.map((_, i) => el('input', { type: 'checkbox', checked: i < 3 }));
  // Los colores se acaban en el quinto jugador: los demás comparten el gris y se distinguen por el trazo.
  const DASHES = ['7 4', '2 3', '10 3 2 3', '14 5', '5 2 2 2 2 2'];
  const greys = rows.filter((r) => personColor(r.p.person_id) === SHARED_COLOR);
  const lineStyle = (r) => {
    const grey = greys.indexOf(r);
    return { stroke: personColor(r.p.person_id), 'stroke-width': 2, 'stroke-dasharray': grey > 0 ? DASHES[(grey - 1) % DASHES.length] : 'none' };
  };
  const lineKey = (r) => {
    const key = svg('svg', { class: 'line-key', viewBox: '0 0 28 6', 'aria-hidden': 'true' });
    key.append(svg('line', { x1: 0, x2: 28, y1: 3, y2: 3, ...lineStyle(r) }));
    return key;
  };
  const cache = new Map();
  let version = 0;
  async function draw() {
    const token = ++version;
    if (!panel.open) return;
    const selected = rows.filter((_, i) => checks[i].checked);
    if (!selected.length) {
      out.replaceChildren('Elige al menos un jugador.');
      return;
    }
    out.replaceChildren('Calculando la evolución…');
    const start = Math.max(1, matches.length - (Number(span.value) || matches.length) + 1);
    const points = [];
    for (let i = start; i <= matches.length; i++) {
      if (!cache.has(i)) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (token !== version || !panel.isConnected) return;
        cache.set(i, new Map(scoreReviewMatches(matches.slice(0, i), {}).map((x) => [x.id, x.total])));
      }
      points.push([i, ...selected.map((r) => cache.get(i).get(r.p.person_id))]);
    }
    const width = Math.max(260, out.clientWidth || 600);
    const right = width - 22;
    const graph = svg('svg', { viewBox: `0 0 ${width} 240`, role: 'img', 'aria-label': 'Puntaje acumulado por partido. Datos en la tabla siguiente.', style: 'width:100%' });
    function label(x, y, value) {
      const text = svg('text', { x, y, fill: 'currentColor', 'font-size': 12 });
      text.textContent = String(value);
      graph.append(text);
    }
    for (const v of [0, 25, 50, 75, 100]) {
      const y = 210 - v * 2;
      graph.append(svg('line', { x1: 40, x2: right, y1: y, y2: y, stroke: 'var(--border)' }));
      label(2, y + 5, v);
    }
    label(40, 234, start);
    if (points.length > 1) label(right - 24, 234, matches.length);
    selected.forEach((r, j) => {
      const color = personColor(r.p.person_id);
      let run = null;
      points.forEach(([n, ...values], i) => {
        const v = values[j];
        if (v == null) {
          run = null;
          return;
        }
        const x = 40 + (i * (right - 40)) / Math.max(1, points.length - 1),
          y = 210 - 2 * v;
        if (!run) graph.append((run = svg('polyline', { ...lineStyle(r), fill: 'none', points: '' })));
        run.setAttribute('points', `${run.getAttribute('points')} ${x},${y}`);
        graph.append(svgTitle(svg('circle', { cx: x, cy: y, r: 3, fill: color }), r.p.person_name + ' · PJ ' + n + ' · ' + fmtNum(v, 2)));
      });
    });
    out.replaceChildren(
      graph,
      el(
        'details',
        {},
        el('summary', {}, 'Ver puntajes por partido'),
        bestTable(
          ['PJ del club', ...selected.map((r) => r.p.person_name)],
          points.map(([n, ...vals]) => [n, ...vals.map((v) => (v == null ? '—' : fmtNum(v, 2)))]),
        ),
      ),
    );
  }
  const preset = (name, n) =>
    el(
      'button',
      {
        type: 'button',
        class: 'link-btn',
        onclick: () => {
          checks.forEach((c, i) => {
            c.checked = i < n;
          });
          draw();
        },
      },
      name,
    );
  panel.append(
    el('div', { class: 'best-tools' }, span, preset('Tres primeros', 3), preset('Todos', rows.length), preset('Limpiar', 0)),
    el(
      'div',
      { class: 'best-tools small' },
      checks.map((c, i) => el('label', {}, c, rows[i].p.person_name, lineKey(rows[i]))),
    ),
    out,
  );
  panel.addEventListener('toggle', draw);
  panel.addEventListener('change', draw);
  return panel;
}

/** Avisa en la fila y en el desglose. No cambia el puntaje: de esos partidos no hay datos por jugador. */
function addMissingGamesNote(item, games) {
  const one = games === 1;
  item
    .querySelector('.best-name .best-sure-line')
    .after(el('span', { class: 'best-sure-line best-missing small' }, el('span', { 'aria-hidden': 'true' }, '⚠ '), `${games} ${one ? 'posible partido' : 'posibles partidos'} sin guardar`));
  item
    .querySelector('.best-detail')
    .prepend(
      el(
        'p',
        { class: 'best-missing small' },
        `EA cuenta ${games} ${one ? 'partido' : 'partidos'} más de este jugador que los datos guardados. No ${one ? 'cuenta' : 'cuentan'} en el puntaje. Es el total del club, sin los filtros. `,
        el('a', { href: '#partidos-sin-guardar' }, 'Ver los posibles partidos sin guardar'),
      ),
    );
}

async function renderBest(requestId) {
  const box = $('#best-body');
  if (state.timelineFailed) {
    $('#best-eval').replaceChildren();
    $('#best-eval-alert').replaceChildren();

    $('#best-min').textContent = '';
    box.replaceChildren(
      el(
        'div',
        { class: 'best-detail', role: 'alert' },
        el('p', {}, 'No se pudieron cargar los datos del ranking.'),
        el('button', { type: 'button', class: 'link-btn', onclick: () => refresh() }, 'Reintentar'),
      ),
    );
    return;
  }
  if (LEVEL_FACTOR_ON) {
    const snaps = await api.getMemberLevels(state.clubId).catch(() => []);
    if (requestId !== state.requestId) return;
    const levels = new Map();
    for (const s of snaps) {
      if (!levels.has(s.member_name)) levels.set(s.member_name, []);
      levels.get(s.member_name).push(s);
    }
    state.levels = levels;
  }
  const { rows, others, min, clubMatches } = computeBest();
  const wTotal = BEST_CRITERIA.reduce((a, c) => a + c.weight, 0);
  const pct = (w) => `${fmtNum((100 * w) / wTotal, 1)} %`;
  /** @param {'attack' | 'defense'} key */
  const archetypeWeightRange = (key) => {
    const weights = Object.values(ARCH_SPLIT).map((split) => split[key]);
    return `${pct(Math.min(...weights))}–${pct(Math.max(...weights))}`;
  };
  $('#best-weights').replaceChildren(
    ...BEST_CRITERIA.map((c) =>
      el(
        'tr',
        {},
        el('td', { class: 'left' }, c.label),
        el('td', {}, c.key === 'attack' || c.key === 'defense' ? archetypeWeightRange(c.key) : c.key === 'impact' ? '0–' + pct(c.weight) : pct(c.weight)),
        el('td', { class: 'left muted small wrap' }, el('details', { class: 'fold' }, el('summary', {}, c.short), el('p', {}, c.help))),
      ),
    ),
  );
  $('#best-archetype-share').textContent = pct(ARCH_SPLIT.balanced.attack + ARCH_SPLIT.balanced.defense);

  // Las mediciones van aparte, después de pintar el ranking.
  $('#best-eval').replaceChildren();
  setTimeout(() => {
    if (requestId !== state.requestId || state.view !== 'best') return;
    renderBestEval();
    renderFormulaFinding();
  }, 50);
  $('#best-min').textContent = clubMatches ? `Mínimo para entrar: ${min} partidos.` : '';
  $('#best-min-rule').textContent = clubMatches
    ? Math.ceil(BEST_MIN_SHARE * clubMatches) < BEST_MIN_MATCHES
      ? `${min} partidos, el mínimo fijo (el ${fmtNum(BEST_MIN_SHARE * 100)} % de los ${clubMatches} del club con los filtros actuales da menos)`
      : `${min} partidos (el ${fmtNum(BEST_MIN_SHARE * 100)} % de los ${clubMatches} del club con los filtros actuales; nunca menos de ${BEST_MIN_MATCHES})`
    : 'Sin partidos en este rango';
  if (!rows.length) {
    box.replaceChildren(
      el('p', { class: 'muted', style: 'padding: 0 18px 18px' }, clubMatches ? `Nadie alcanza el mínimo de participación con estos filtros (${min} PJ).` : 'Sin partidos en este rango.'),
    );
    return;
  }
  const matches = scaleReviewMatches(state.timeline ?? []);
  const previous = new Map(matches.length > 5 ? scoreReviewMatches(matches.slice(0, -5), {}).map((x) => [x.id, x.total]) : []);
  const subLine = (sub) =>
    sub?.length
      ? el(
          'div',
          { class: 'best-sub muted small' },
          sub.map((s) => el('span', { title: s.v == null ? 'Sin dato: su peso se reparte' : null }, `${s.label} ${s.v == null ? '—' : fmtNum(s.v, 0)}`)),
        )
      : null;
  const list = el(
    'div',
    { class: 'best-list' },
    rows.map((r, i) => {
      const profile = bestProfile(r);
      const detail = el(
        'div',
        { class: 'best-detail', hidden: true },
        el(
          'div',
          { class: 'share-tools' },
          pieceShareButton({
            title: `Mejor jugador - ${r.p.person_name}`,
            hint: 'Compartir solo este jugador',
            heading: 'Mejor jugador*',
            origin: () => detail.parentElement,
            content: () => [detail.parentElement.cloneNode(true)],
          }),
        ),
        profile.detail,
        el(
          'span',
          { class: 'best-sure-line muted small' },
          `${r.parts.length - r.neutral.length - r.missing.length} criterios con datos · ${r.neutral.length} en 100 por falta de referencia · ${r.missing.length} con peso repartido`,
        ),
        r.difficulty != null ? el('p', { class: 'muted small' }, `Ajuste medio por la diferencia de nivel con el rival: ×${fmtNum(r.difficulty, 2)}. Con ×1,00 el dato conserva su valor.`) : null,
        // El factor de nivel está apagado; sus líneas solo se muestran si se vuelve a usar.
        LEVEL_FACTOR_ON && r.level != null
          ? el(
              'p',
              { class: 'muted small' },
              r.ovr != null
                ? `Factor de nivel: ×${fmtNum(r.level, 2)} (su media del Pro, ${fmtNum(r.ovr, 0)} en promedio, frente a ${fmtNum(r.meanOvr, 0)} del equipo; más bajo = más mérito).`
                : 'Factor de nivel: ×1,00 (EA no tiene fotos de su media del Pro).',
            )
          : null,
        LEVEL_FACTOR_ON && r.levelRows
          ? el(
              'p',
              { class: 'muted small' },
              r.exactLevels === r.levelRows
                ? 'Hay una media del Pro registrada en cada partido. Sigue por confirmar a qué arquetipo corresponde.'
                : `Media del Pro registrada en ${r.exactLevels} de ${r.levelRows} actuaciones. Cuando falta el dato del partido, se usan registros de EA si están disponibles. Sigue por confirmar a qué arquetipo corresponde.`,
            )
          : null,
        r.keeperShare > 0
          ? el(
              'p',
              { class: 'muted small' },
              `Jugó de arquero el ${fmtNum(100 * r.keeperShare, 0)} % de sus minutos: esos minutos se miden con la defensa de arquero y no cuentan en el ataque.${r.onlyKeeper ? ' Es el único arquero del club en estos partidos: sin nadie con quién compararlo, esos minutos no cuentan en la defensa.' : ''}`,
            )
          : null,
        // Qué hace la fórmula con sus minutos fuera de su posición principal.
        r.rotatedShare > 0.005
          ? el(
              'p',
              { class: 'muted small' },
              `Jugó el ${fmtNum(100 * r.rotatedShare, 0)} % de sus minutos ponderados fuera de su posición principal. Cambiar de posición no añade puntos por rotación. Ve el detalle en «¿Cómo se calcula?».`,
            )
          : null,
        r.archRotatedShare > 0.005
          ? el(
              'p',
              { class: 'muted small' },
              `Jugó el ${fmtNum(100 * r.archRotatedShare, 0)} % de sus minutos ponderados en su posición principal con otro arquetipo. ${r.archFactor < 1 ? `En esos minutos, su calificación se divide por ${fmtNum(r.archFactor, 3)} para compensar la baja del equipo al cambiar de arquetipo.` : 'La calificación queda igual con estos partidos.'}`,
            )
          : null,
        el('p', { class: 'muted small' }, impactSummary(r)),
        r.neutral?.length ? el('p', { class: 'muted small' }, `Se usa 100 como referencia por falta de datos comparables en ${r.neutral.join(', ')}.`) : null,
        r.uncomparedPositions.length
          ? el(
              'p',
              { class: 'muted small' },
              `Posiciones sin referencia utilizable (índice neutral de 100 en los datos aplicables): ${r.uncomparedPositions.map((pos) => POS_LABEL[pos] ?? 'Posición sin identificar').join(', ')}.`,
            )
          : null,
        r.families && Object.values(r.families).some((s) => s > 0)
          ? el(
              'p',
              { class: 'muted small' },
              `Minutos de campo por tipo de arquetipo: ${Object.entries(r.families)
                .filter(([, s]) => s > 0)
                .map(([f, s]) => `${ARCH_FAMILY_LABEL[f]} ${fmtNum(100 * s, 0)} %`)
                .join(', ')}. Los pesos de Ataque y Defensa aparecen en el desglose.`,
            )
          : null,
        el('p', { class: 'm-only-block muted small' }, 'Desliza la tabla hacia los lados para ver todas las columnas disponibles.'),
        el(
          'div',
          { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Desglose del puntaje y pesos efectivos' },
          el(
            'table',
            { class: 'data' },
            el(
              'thead',
              {},
              el(
                'tr',
                {},
                BEST_COLS.map(([h, tip], k) => el('th', { scope: 'col', class: k === 0 ? 'left has-tip wrap' : k === 1 || k === 2 ? 'has-tip m-hide' : 'has-tip', title: tip }, h)),
              ),
            ),
            el(
              'tbody',
              {},
              r.parts.map((x) =>
                el(
                  'tr',
                  { title: x.c.help },
                  el('td', { class: 'left wrap' }, x.c.label, subLine(x.sub)),
                  el('td', { class: 'm-hide' }, x.idx == null ? '—' : fmtNum(x.idx, 0)),
                  el('td', { class: 'm-hide' }, x.adj == null ? '—' : fmtNum(x.adj, 0)),
                  el('td', {}, x.score == null ? '—' : fmtNum(x.score, 0)),
                  el('td', {}, x.share == null ? '—' : `${fmtNum(x.share, 1)} %`),
                  el('td', {}, el('strong', {}, x.points == null ? '—' : fmtNum(x.points, 1))),
                ),
              ),
            ),
          ),
        ),
        el('p', { class: 'muted small' }, 'Para ver los resultados del equipo con y sin cada jugador, abre ', el('a', { href: '#con-y-sin' }, 'Compañeros · Con y sin cada jugador'), '.'),
        // El Impacto que falta ya se explica arriba (impactNeutral): no se repite aquí.
        (() => {
          const miss = r.missing.filter((m) => !(r.impactNeutral && m === 'Impacto en el equipo'));
          return miss.length ? el('p', { class: 'muted small' }, `Sin dato en: ${miss.join(', ')}. Su peso se repartió entre los demás criterios.`) : null;
        })(),
        // Las explicaciones al pasar el cursor (title) no existen en el celular:
        // el mismo texto, en un desplegable que se abre tocando.
        el(
          'details',
          { class: 'col-help small' },
          el('summary', {}, '¿Qué significa cada columna y cada criterio?'),
          el('p', { class: 'm-only-block muted' }, 'Las columnas Índice e Índice ajustado por partidos se ven en la computadora o con el celular en horizontal.'),
          el(
            'dl',
            {},
            BEST_COLS.flatMap(([h, tip]) => [el('dt', {}, h), el('dd', {}, tip)]),
          ),
          el(
            'dl',
            {},
            r.parts.flatMap((x) => [el('dt', {}, x.c.label), el('dd', {}, x.c.help)]),
          ),
        ),
        bestBallcareHelp(),
      );
      const head = el(
        'button',
        {
          type: 'button',
          class: 'best-row',
          'aria-expanded': 'false',
          onclick: () => {
            detail.hidden = !detail.hidden;
            head.setAttribute('aria-expanded', String(!detail.hidden));
            // La evolución se calcula y dibuja la primera vez que se abre (visible = con ancho).
            if (!detail.hidden && !detail.querySelector('.best-history')) detail.append(bestHistoryChart(r.p.person_id));
          },
        },
        el('span', { class: i === 0 ? 'best-place' : `best-place m${i + 1}` }, String(i + 1)),
        avatar(r.p.person_name),
        el(
          'span',
          { class: 'best-name' },
          r.p.person_name,

          el(
            'span',
            { class: 'best-sure-line muted small' },
            r.p.matches + ' PJ · ' + profile.lines,
            i ? ' · A ' + fmtNum(rows[0].total - r.total, 2) + ' del 1.º' : '',
            previous.has(r.p.person_id) ? ' · ' + bestDelta(r.total - previous.get(r.p.person_id)) + ' en 5 PJ' : '',
          ),
        ),
        el('span', { class: 'best-bar' }, el('i', { style: `width:${Math.max(2, r.total ?? 0)}%` })),
        el('span', { class: 'best-score' }, r.total == null ? '—' : fmtNum(r.total, 1)),
      );
      return el('div', { class: 'best-item' }, head, detail);
    }),
  );
  const items = [...list.children];
  loadRecon(requestId)
    .then((reconRows) => {
      if (requestId !== state.requestId) return;
      const missing = missingGamesByPerson(reconRows);
      rows.forEach((r, i) => {
        const games = missing.get(r.p.person_id);
        if (games) addMissingGamesNote(items[i], games);
      });
    })
    .catch(() => {}); // Sin la comparación con EA, el ranking se muestra igual.
  const leaderNote = el('p', { id: 'best-leader-note', class: 'best-leader-note', 'aria-live': 'polite' }, 'Comprobando el liderato…');
  const sureState = el('span', { class: 'muted small' }, ' Calculando…');
  const sure = el(
    'details',
    { class: 'best-sure' },
    el('summary', {}, el('strong', {}, '¿Qué tan seguro es este orden?'), sureState),
    el(
      'p',
      { class: 'muted small' },
      `Volvemos a calcular el puntaje ${BEST_SURE_RUNS} veces con grupos de partidos que se eligen al azar. Cada partido tiene un ${fmtNum(100 * BEST_SURE_SHARE)} % de probabilidad de entrar en cada prueba. Para el título, el líder debe quedar fuera de un empate técnico y estar primero en al menos el ${fmtNum(100 * BEST_TITLE_MIN_SHARE)} % de las pruebas.`,
    ),
    el(
      'p',
      { class: 'muted small' },
      `Hay empate técnico si dos jugadores en puestos consecutivos cambian de orden o igualan en puntaje en al menos el ${fmtNum(100 * BEST_TIE_SWAP)} % de las pruebas en las que ambos cumplen el mínimo de partidos.`,
    ),
  );
  const method = el('details', {}, el('summary', {}, 'Cómo se hacen las pruebas'), ...Array.from(sure.querySelectorAll('p')));
  sure.append(el('p', { class: 'small muted' }, 'La frecuencia indica cuántas veces se repitió el puesto al variar la muestra de partidos. No predice resultados futuros.'), method);
  bestUncertainty(
    rows.map((r) => r.p.person_id),
    state.timeline ?? [],
    state.ranking,
    () => requestId === state.requestId && sure.isConnected,
  )
    .then((u) => {
      if (!u) return;
      const leader = rows[0].p;
      const { ties, tiedLeaders, leaderShare, hasTitle } = bestLeaderStatus(u.runs, u.place.get(leader.person_id)[0], u.pairs);
      if (tiedLeaders) {
        const names = new Intl.ListFormat('es-CO').format(rows.slice(0, tiedLeaders).map((r) => r.p.person_name));
        leaderNote.classList.add('best-tie');
        leaderNote.textContent = `Empate técnico entre ${names}`;
      } else if (hasTitle) {
        leaderNote.textContent = `Mejor jugador — ${leader.person_name}`;
        items[0].querySelector('.best-place').classList.add('m1');
      } else {
        leaderNote.textContent = `Liderazgo por confirmar. ${leader.person_name} quedó primero en el ${fmtNum(100 * leaderShare)} % de las pruebas.`;
      }
      if (hasTitle && rows.length > 1) leaderNote.textContent += ' · ' + 'Ventaja de ' + fmtNum(rows[0].total - rows[1].total, 2) + ' puntos';
      // Cada empate se enmarca en la lista. El del liderato se anuncia arriba; los demás llevan su propio rótulo.
      const tieGroups = bestTieGroups(ties);
      for (const { start, end } of tieGroups) {
        const note = start ? el('p', { id: `best-tie-note-${start + 1}`, class: 'best-tie' }, `Empate técnico · Puestos ${start + 1}.º ${end - start > 1 ? 'a' : 'y'} ${end + 1}.º`) : null;
        const group = el('div', { class: 'best-tie-group', role: 'group', 'aria-labelledby': (note ?? leaderNote).id }, note);
        list.insertBefore(group, items[start]);
        group.append(...items.slice(start, end + 1));
      }
      rows.forEach((r, i) => {
        const inGroup = tieGroups.find((g) => i >= g.start && i <= g.end);
        // En un empate todos se miden por el mismo puesto: el primero en disputa.
        const placeIndex = inGroup ? inGroup.start : i;
        const item = items[i];
        if (inGroup) {
          const place = item.querySelector('.best-place');
          place.textContent = '';
          place.className = 'best-place best-place-tied';
        }
        const name = item.querySelector('.best-name');
        const share = (100 * u.place.get(r.p.person_id)[placeIndex]) / u.runs;
        const placeLabel = inGroup && !placeIndex ? 'Al frente' : `${placeIndex + 1}.º`;
        name.append(el('span', { class: 'best-sure-line muted small' }, `${placeLabel} en el ${fmtNum(share)} % de pruebas`));
        const excluded = u.excluded.get(r.p.person_id);
        if (excluded) name.append(el('span', { class: 'best-sure-line muted small' }, `Fuera por el mínimo en ${excluded}/${u.runs} repeticiones`));
      });
      if (u.pairs.length)
        sure.append(
          bestTable(
            ['Jugadores', 'Diferencia', 'Inversiones', 'Iguales', 'Pruebas válidas', 'Resultado'],
            u.pairs.map((p, i) => [
              rows[i].p.person_name + ' / ' + rows[i + 1].p.person_name,
              fmtNum(rows[i].total - rows[i + 1].total, 2),
              p.swaps,
              p.tied,
              p.compared + ' / ' + u.runs,
              !p.compared ? 'Sin comparación' : ties[i] ? 'Empate técnico' : 'Sin empate técnico',
            ]),
          ),
        );
      else sure.append(el('p', {}, 'Solo un jugador alcanza el mínimo.'));
      sure.append(method);
      const tieCount = ties.filter(Boolean).length;
      sureState.textContent = tieCount ? ` Empates técnicos: ${tieCount}.` : '';
    })
    .catch(() => {
      leaderNote.textContent = 'No se pudo comprobar el liderato.';
      sureState.textContent = ' No se pudo calcular.';
    });
  box.replaceChildren(
    ...[
      leaderNote,
      list,
      sure,
      bestCompare(rows, min),
      bestTrend(rows, matches),
      el('div', { class: 'best-tools' }, jump('Qué cambia al rotar', 'roles', '#rotation-effects')),
      others.length ? el('p', { class: 'muted small best-others' }, `Todavía sin el mínimo de ${min} partidos: ${others.map((o) => `${o.person_name} (${o.matches} PJ)`).join(', ')}.`) : null,
      clubMatches < FEW_MATCHES ? el('p', { class: 'few-data' }, `Con ${clubMatches} partidos del club, este ranking todavía puede cambiar mucho.`) : null,
    ].filter(Boolean),
  );
}

// ---------------------------------------------------------------------------
// Gráfico de línea (una sola serie: sin leyenda, el título la nombra)
// ---------------------------------------------------------------------------

let chartSeq = 0;

/**
 * opts: value(p), date(p) ISO, tooltip(p) -> nodos, min/max (límites del eje),
 *       pad (margen), step (cada cuánto una línea guía), label (accesible).
 */
function drawLineChart(container, points, opts) {
  if (points.length === 0) {
    container.append(el('p', { class: 'muted' }, opts.emptyText ?? 'Sin datos en este rango.'));
    return;
  }
  const W = Math.max(280, container.clientWidth || 600),
    H = 200;
  const pad = { l: 38, r: 12, t: 10, b: 24 };
  const vals = points.map((p) => Number(opts.value(p)));
  const step = opts.step ?? 1;
  let yMin = Math.max(opts.min, Math.floor((Math.min(...vals) - opts.pad) / step) * step);
  let yMax = Math.min(opts.max, Math.ceil((Math.max(...vals) + opts.pad) / step) * step);
  if (yMax === yMin) {
    yMin -= step;
    yMax += step;
  }
  const gridEvery = Math.max(step, Math.ceil((yMax - yMin) / 5 / step) * step);
  const x = (i) => (points.length === 1 ? (pad.l + W - pad.r) / 2 : pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1));
  const y = (v) => pad.t + ((yMax - v) * (H - pad.t - pad.b)) / (yMax - yMin || 1);
  const valueAt = (i) => Number(opts.value(points[i]));
  const gid = `area-${++chartSeq}`;

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${opts.label}: ${points.length} puntos, entre ${yMin} y ${yMax}` });
  const defs = svg('defs');
  const grad = svg('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(svg('stop', { offset: '0%', 'stop-color': 'var(--series)', 'stop-opacity': 0.28 }), svg('stop', { offset: '100%', 'stop-color': 'var(--series)', 'stop-opacity': 0 }));
  defs.append(grad);
  chart.append(defs);
  for (let v = yMin; v <= yMax; v += gridEvery) {
    chart.append(svg('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }));
    const label = svg('text', { class: 'axis-label', x: pad.l - 6, y: y(v) + 4, 'text-anchor': 'end' });
    label.textContent = fmtNum(v);
    chart.append(label);
  }
  const first = svg('text', { class: 'axis-label', x: x(0), y: H - 6, 'text-anchor': points.length === 1 ? 'middle' : 'start' });
  first.textContent = fmtDate(opts.date(points[0]), false);
  chart.append(first);
  if (points.length > 1) {
    const last = svg('text', { class: 'axis-label', x: x(points.length - 1), y: H - 6, 'text-anchor': 'end' });
    last.textContent = fmtDate(opts.date(points.at(-1)), false);
    chart.append(last);
    const line = points.map((_, i) => `${i ? 'L' : 'M'}${x(i)},${y(valueAt(i))}`).join('');
    chart.append(svg('path', { d: `${line}L${x(points.length - 1)},${H - pad.b}L${x(0)},${H - pad.b}Z`, fill: `url(#${gid})` }));
    chart.append(svg('path', { class: 'line', d: line }));
  }
  if (points.length <= 40) {
    points.forEach((_, i) => chart.append(svg('circle', { class: 'dot', cx: x(i), cy: y(valueAt(i)), r: 4 })));
  }

  // Capa de hover: línea guía + punto resaltado + tooltip.
  const cross = svg('line', { class: 'crosshair', y1: pad.t, y2: H - pad.b, visibility: 'hidden' });
  const focus = svg('circle', { class: 'dot', r: 6, visibility: 'hidden' });
  const hit = svg('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' });
  chart.append(cross, focus, hit);
  const tip = el('div', { class: 'tooltip', hidden: true });

  hit.addEventListener('pointermove', (ev) => {
    const rect = chart.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * W;
    let i = 0;
    for (let k = 1; k < points.length; k++) if (Math.abs(x(k) - px) < Math.abs(x(i) - px)) i = k;
    for (const [node, attrs] of [
      [cross, { x1: x(i), x2: x(i) }],
      [focus, { cx: x(i), cy: y(valueAt(i)) }],
    ]) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      node.setAttribute('visibility', 'visible');
    }
    tip.replaceChildren(...opts.tooltip(points[i]));
    tip.hidden = false;
    // Coordenadas relativas al contenedor (que también incluye el título).
    const box = container.getBoundingClientRect();
    const left = rect.left - box.left + (x(i) / W) * rect.width;
    const top = rect.top - box.top + (y(valueAt(i)) / H) * rect.height;
    tip.style.left = `${Math.min(Math.max(left - 70, 0), box.width - 180)}px`;
    tip.style.top = `${top + 14}px`;
  });
  hit.addEventListener('pointerleave', () => {
    cross.setAttribute('visibility', 'hidden');
    focus.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
  container.append(chart, tip);
}

// ---------------------------------------------------------------------------
// Carga y eventos
// ---------------------------------------------------------------------------

function refresh() {
  return withLoading(refreshData());
}

async function refreshData() {
  if (!state.clubId) return false;
  const requestId = ++state.requestId;
  const isCurrent = () => requestId === state.requestId;
  showError(null);
  try {
    const base = readBaseFilters();
    // Fechas pedidas en esta recarga, para el pie de las imágenes de Compartir.
    const dates = { lastN: state.lastN, seasonNo: state.seasonNo, from: dateValue('#from'), to: dateValue('#to') };
    const minMatches = state.minMatches;
    const previousPhotos = state.photos;
    // #7: las temporadas se vuelven a leer con los datos (lectura en caché 5 min), para que una
    // pestaña abierta durante un reinicio no dibuje la vuelta a la 5ª como un descenso.
    const seasonsLoaded = loadSeasons();
    // Referencia del refresco automático: se pide ANTES que los datos, así lo cargado la incluye.
    // undefined = la consulta falló (se conserva la referencia anterior).
    const clubId = state.clubId;
    const fresh = latestFromFreshData;
    const latestLoaded = api.getLatestMatch(clubId).catch(() => undefined);
    const data = await loadRefreshData(api, { base, lastN: state.lastN, photos: previousPhotos, members: state.members }, isCurrent);
    const latest = await latestLoaded;
    await seasonsLoaded;
    if (!isCurrent() || !data) return false;
    const { filters, lastFrom, lastFailed, ranking, records, relative, timeline, timelineFailed, oppPlayers, members } = data;
    // Si se cambió una foto mientras llegaban los datos, conserva la lista recién actualizada.
    const photos = state.photos === previousPhotos ? data.photos : state.photos;
    // Media del Pro (EA) por persona: la más alta entre sus cuentas.
    const ea = new Map();
    for (const m of members) {
      if (m.person_id == null || m.pro_overall == null) continue;
      const prev = ea.get(m.person_id);
      if (!prev || m.pro_overall > prev.pro_overall) ea.set(m.person_id, m);
    }
    const ranked = addExtraCounters(ranking, timeline, api.EXTRA_COUNTERS).map((r) =>
      deriveRow({ ...r, pro_overall: ea.get(r.person_id)?.pro_overall ?? null, pro_name: ea.get(r.person_id)?.pro_name ?? null }),
    );
    Object.assign(state, {
      dataRequestId: requestId,
      dataClubId: clubId,
      baseFilters: base,
      // Lo que de verdad se aplicó: si el corte de "Últimos N" falló, no se menciona.
      shareFilters: { types: base.types, dates: datesFilterLabel(lastFailed ? { ...dates, lastN: null } : dates), minMatches, excludeIncomplete: base.excludeIncomplete },
      lastFrom,
      lastFailed: lastFailed ? dates.lastN : null,
      photos,
      oppPlayers,
      timeline,
      timelineFailed,
      members,
      ranking: ranked,
      trend: trendByPerson(timeline),
      positions: positionsByPerson(timeline),
      archLevels: archLevelsByPerson(timeline),
      photoByName: photoNames(ranked, photos),
      records: new Map(records.map((r) => [r.person_id, r])),
      relative: new Map(relative.map((r) => [r.person_id, r])),
    });
    renderReconAlert(requestId).catch(() => {});
    renderRanking();
    renderFewData();
    renderLastFailed();
    renderRivalsFailed();
    updateFiltersSummary();
    renderHeader(requestId)
      .then(() => {
        if (isCurrent() && ['club', 'progress'].includes(state.view)) renderClub();
      })
      .catch(() => {});
    const tasks = [];
    if (state.view === 'lineup') renderLineup($('#lineup'));
    if (state.view === 'roles') {
      renderBallUse($('#ball-use'));
      renderDefenseProfile($('#defense-profile'));
      renderRotation($('#rotation-table'));
      const real = state.roleMode === 'real';
      tasks.push(real ? renderPositions(filters, requestId) : renderRoles(filters, requestId));
    }
    if (state.view === 'h2h') renderH2h();
    if (state.view === 'best') tasks.push(renderBest(requestId));
    if (state.view === 'compare') tasks.push(renderCompare(filters, requestId));
    if (state.view === 'pairs') renderPairs();
    if (state.view === 'matches') tasks.push(renderMatches(filters, requestId));
    if (state.view === 'members') tasks.push(renderMembers(requestId));
    if (state.view === 'findings') renderFindings();
    if (state.personId != null) tasks.push(renderPerson(filters));
    await Promise.all(tasks);
    if (!isCurrent()) return false;
    document.body.classList.remove('club-pending');
    // La referencia avanza solo cuando la vista activa terminó de cargar bien: si algo falla,
    // la próxima revisión vuelve a intentar.
    rememberLatest(clubId, latest, fresh);
    return true;
  } catch (err) {
    if (!isCurrent()) return false;
    const sameClub = state.dataClubId === state.clubId;
    showError(err, !sameClub ? null : state.dataRequestId === requestId ? 'partial' : 'stale');
    if (sameClub) {
      document.body.classList.remove('club-pending');
      // Los datos visibles siguen valiendo: sin esto, lo que se abra desde ellos se descartaría por antiguo.
      state.dataRequestId = requestId;
    } else {
      // El resumen del club no depende de las consultas que fallaron.
      renderReconAlert(requestId).catch(() => {});
      loadSeasons()
        .then(() => (isCurrent() ? renderHeader(requestId) : null))
        .catch(() => {});
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// Refresco automático: cada minuto se revisa el último partido GUARDADO del club. Si el colector
// guardó uno nuevo y terminó bien esa captura, se recargan los datos sin perder filtros ni pestaña;
// si hay un diálogo abierto o algo cargando, solo se avisa. Con la pestaña oculta no consulta:
// revisa al volver. La decisión está en new-matches.js (probada sin DOM).
// ?simular=1 (solo para probar): finge un partido nuevo en cada segunda revisión, cada 10 s.
// ---------------------------------------------------------------------------

const SIMULATE_NEW_MATCH = new URLSearchParams(location.search).get('simular') === '1';
// Una referencia por club: al volver a un club, sus datos pueden salir de la caché.
const latestByClub = /** @type {Map<number, import('./new-matches.js').Known>} */ (new Map());
// true desde que un refresco automático vacía la caché hasta que una carga completa lo aprovecha.
let latestFromFreshData = false;
let simulatedChecks = 0;

function rememberLatest(clubId, row, fresh) {
  const known = latestByClub.get(clubId) ?? null;
  const next = nextKnown(known, clubId, row, fresh);
  if (next) latestByClub.set(clubId, next);
  if (fresh) latestFromFreshData = false;
  // Una carga desde caché (cambio de pestaña o filtro) no trae los partidos nuevos: el aviso sigue.
  if (fresh || !known) $('#new-matches').hidden = true;
}

/** Último partido guardado del club, sin caché. undefined = la consulta falló. */
async function fetchLatest(clubId) {
  const row = await api.getLatestMatch(clubId).catch(() => undefined);
  if (SIMULATE_NEW_MATCH && row && ++simulatedChecks % 2 === 0) return { ...row, first_collected_at: new Date().toISOString() };
  return row;
}

function isBusy() {
  return loadingCount > 0 || document.querySelector('dialog[open]') != null;
}

async function checkNewMatches() {
  if (document.hidden) return;
  const checkedClubId = state.clubId;
  const latest = await fetchLatest(checkedClubId);
  const action = decideNewMatches({ known: latestByClub.get(checkedClubId) ?? null, clubId: state.clubId, checkedClubId, latest, hidden: document.hidden, busy: isBusy() });
  if (action === 'notify') showNewMatches('notify');
  else if (action === 'refresh') autoRefresh();
  else if (action === 'resync') reloadFresh();
}

/** Recarga sin caché, para que la referencia corresponda a lo que se ve. */
function reloadFresh() {
  api.invalidateReadCache();
  latestFromFreshData = true;
  renderStatus();
  return refresh();
}

async function autoRefresh() {
  if (await reloadFresh()) showNewMatches('done');
}

/** Aviso junto al estado del colector: "Hay partidos nuevos · Actualizar" o "Datos actualizados". */
function showNewMatches(kind) {
  const box = $('#new-matches');
  clearTimeout(showNewMatches.timer);
  if (kind === 'notify') {
    box.className = 'status good new-matches';
    box.replaceChildren(el('span', { class: 'icon', 'aria-hidden': 'true' }, '↻'), el('span', {}, 'Hay partidos nuevos · Actualizar'));
    box.disabled = false;
  } else {
    box.className = 'status good new-matches done';
    box.replaceChildren(el('span', { class: 'icon', 'aria-hidden': 'true' }, '✓'), el('span', {}, 'Datos actualizados con partidos nuevos'));
    box.disabled = true;
    showNewMatches.timer = setTimeout(() => (box.hidden = true), 8000);
  }
  box.hidden = false;
}
showNewMatches.timer = 0;

/** @type {Map<number, { season: number, playoffSeason: number | null }>} */
const seenClubNotices = new Map();
/** @type {{ clubId: number, season: number, newSeason: boolean, playoff: boolean } | null} */
let pendingClubNotice = null;
/** @type {{ clubId: number } | null} */
let clubNoticeRequest = null;

function renderClubNotice(notice) {
  pendingClubNotice = notice;
  const box = $('#club-notice');
  const message = $('#club-notice-text');
  box.hidden = !notice;
  const parts = [];
  if (notice?.newSeason) parts.push(`Comenzó la temporada ${notice.season}.`);
  if (notice?.playoff) parts.push(`Ya se registró el primer partido de play-off de ${notice.newSeason ? 'esta temporada' : `la temporada ${notice.season}`}.`);
  const text = parts.join(' ');
  if (message.textContent !== text) {
    message.textContent = text;
    $('#club-notice-announcement').textContent = text;
  }
}

function rememberClubNotice(clubId, seen) {
  seenClubNotices.set(clubId, seen);
  prefs.save({ clubNotices: { ...prefs.load().clubNotices, [clubId]: seen } });
}

function rememberedClubNotice(clubId) {
  return prefs.load().clubNotices?.[clubId] ?? seenClubNotices.get(clubId);
}

async function checkClubNotices() {
  const clubId = state.clubId;
  if (!clubId || document.hidden || clubNoticeRequest?.clubId === clubId) return;
  const request = { clubId };
  clubNoticeRequest = request;
  const isCurrent = () => clubNoticeRequest === request && state.clubId === clubId && !document.hidden;
  try {
    const seasons = await api.getSeasons(clubId);
    const current = seasons.find((season) => !season.ended_at);
    if (!isCurrent() || !current) return;
    const { season_no: season, started_at: startedAt } = current;
    const hasPlayoff = await api.hasSeasonPlayoffMatch(clubId, startedAt).catch(() => null);
    if (!isCurrent()) return;

    // La primera visita toma como referencia lo ya registrado para este club.
    const saved = rememberedClubNotice(clubId);
    const baselinePlayoff = hasPlayoff == null ? null : hasPlayoff ? season : 0;
    const seen = {
      season: saved?.season ?? season,
      playoffSeason: saved?.playoffSeason ?? baselinePlayoff,
    };
    if (!saved || seen.playoffSeason !== saved.playoffSeason) rememberClubNotice(clubId, seen);

    const newSeason = season > seen.season;
    const knownPlayoff = pendingClubNotice?.clubId === clubId && pendingClubNotice.season === season && pendingClubNotice.playoff;
    const playoff = (hasPlayoff ?? knownPlayoff) && seen.playoffSeason != null && seen.playoffSeason < season;
    renderClubNotice(newSeason || playoff ? { clubId, season, newSeason, playoff } : null);
    if (newSeason && !state.seasons.some((item) => item.season_no === season)) loadSeasons();
  } catch {
    // Un error de lectura conserva el aviso y la referencia previos.
  } finally {
    if (clubNoticeRequest === request) clubNoticeRequest = null;
  }
}

function startNewMatchesWatch() {
  $('#new-matches').addEventListener('click', autoRefresh);
  $('#dismiss-club-notice').addEventListener('click', () => {
    const notice = pendingClubNotice;
    if (!notice) return;
    const seen = rememberedClubNotice(notice.clubId);
    rememberClubNotice(notice.clubId, {
      season: notice.newSeason ? notice.season : seen.season,
      playoffSeason: notice.playoff ? notice.season : seen.playoffSeason,
    });
    renderClubNotice(null);
  });
  const check = () => {
    checkNewMatches();
    checkClubNotices();
  };
  setInterval(check, SIMULATE_NEW_MATCH ? 10_000 : NEW_MATCHES_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  checkClubNotices();
}

function setView(view) {
  state.view = view;
  showView(view);
  updateFiltersSummary();
  const url = new URL(location.href);
  if (view !== 'h2h') {
    // Los parámetros a/b solo tienen sentido en Cara a cara.
    url.searchParams.delete('a');
    url.searchParams.delete('b');
  }
  // La dirección recuerda la vista para compartirla o recargar. Un enlace con # conserva la de origen.
  if (!location.hash) {
    if (view === 'ranking' || !isView(view)) url.searchParams.delete('view');
    else url.searchParams.set('view', view);
  }
  if (url.href !== location.href) history.replaceState(null, '', url);
  return refresh();
}

/** Vista pedida en la dirección (?view=…). */
function viewFromUrl() {
  const view = new URLSearchParams(location.search).get('view');
  return isView(view) ? view : 'ranking';
}

/** Abre una vista desde el comienzo y sale del enlace a una sección, si lo había. */
function openView(view) {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  setView(view);
  // La cabecera queda fija: cada vista empieza desde arriba.
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Mantiene el panel dentro del ancho de la pantalla y lo abre hacia el lado con espacio. */
function positionPop(pop) {
  const panel = /** @type {HTMLElement} */ (pop.querySelector('.pop-panel'));
  const anchor = pop.getBoundingClientRect();
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const margin = 12;
  panel.style.maxWidth = `${width - 2 * margin}px`;
  const left = Math.max(margin, Math.min(anchor.left, width - panel.offsetWidth - margin));
  const below = height - anchor.bottom - margin - 6;
  const topbar = document.querySelector('.topbar').getBoundingClientRect();
  const above = anchor.top - Math.max(margin, topbar.bottom) - 6;
  const openUp = below < Math.min(panel.scrollHeight, 320) && above > below;
  pop.toggleAttribute('data-open-up', openUp);
  pop.style.setProperty('--panel-left', `${left - anchor.left}px`);
  pop.style.setProperty('--panel-height', `${Math.min(480, Math.max(0, openUp ? above : below))}px`);
}

function bindSegmented(containerSel, attr, onPick) {
  const buttons = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`${containerSel} button`));
  for (const b of buttons) {
    b.addEventListener('click', () => {
      for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
      onPick(b.dataset[attr]);
    });
  }
}

/**
 * Marca la columna del jugador en cada tabla (class "player-col") para que el CSS
 * la deje fija al desplazar horizontalmente en el celular. Se hace en un solo
 * lugar, observando los cambios del DOM, en vez de tocar cada tabla.
 */
function watchPlayerColumns() {
  const mark = (table) => {
    const row = table.querySelector(':scope > tbody > tr:not(.match-players):not(.role-detail)');
    const cells = row ? [...row.children] : [];
    const idx = cells.findIndex((td) => td.querySelector(':scope > .player-cell'));
    if (idx < 0) return;
    for (const r of table.querySelectorAll(':scope > thead > tr, :scope > tbody > tr:not(.match-players):not(.role-detail)')) {
      r.children[idx]?.classList.add('player-col');
    }
  };
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      document.querySelectorAll('table.data').forEach(mark);
    });
  }).observe(document.querySelector('main'), { childList: true, subtree: true });
}

const RELEASE_CHECK_MS = 5 * 60_000;

/** Compara las versiones numéricas X.Y.Z del historial. */
function isNewerRelease(version, reference) {
  return version.localeCompare(reference, 'en', { numeric: true }) > 0;
}

/** @param {{ version: string, date: string, title: string, changes: string[], formerly?: string }} release */
function renderRelease(release, open) {
  return el(
    'details',
    { class: 'release', open },
    el(
      'summary',
      {},
      el('span', { class: 'release-version' }, `v${release.version}`),
      el('span', { class: 'release-title' }, release.title),
      el('span', { class: 'muted small' }, fmtDate(`${release.date}T12:00:00Z`, false), release.formerly ? ` · antes v${release.formerly}` : ''),
    ),
    el(
      'ul',
      {},
      release.changes.map((change) => el('li', {}, change)),
    ),
  );
}

function setupChangelog() {
  const current = CHANGELOG[0].version;
  const releases = CHANGELOG.filter((release) => !release.internal);
  const latest = releases[0];
  const button = $('#open-changelog');
  const notice = /** @type {HTMLElement} */ ($('#release-update'));
  const viewNotice = $('#view-release-update');
  const reload = $('#reload-release-update');
  const noticeTitle = $('#release-update-title');
  const noticeCopy = $('#release-update-copy');
  const announcement = $('#release-announcement');
  const preview = /** @type {HTMLElement} */ ($('#release-preview'));
  const dialog = /** @type {HTMLDialogElement} */ ($('#changelog'));
  const entries = releases.map((release, index) => renderRelease(release, index === 0));
  let seenInSession = '';
  let publishedVersion = '';
  let dismissedVersion = '';
  let openedFromNotice = false;
  let checking = false;

  $('#version-label').textContent = `v${current}`;
  const commit = new URL(import.meta.url).searchParams.get('v');
  $('#changelog-body').replaceChildren(
    el(
      'p',
      { class: 'beta-note' },
      el('span', { class: 'beta-tag' }, 'Beta'),
      ' La versión beta sigue en ajustes. Los datos de EA se conservan completos y tal como llegan. La primera versión estable será la 1.0.0.',
    ),
    ...entries,
    ...(commit && /^[0-9a-f]{7,40}$/.test(commit) ? [el('p', { class: 'muted small' }, `Publicación ${commit}`)] : []),
  );

  const seenVersion = (saved = prefs.load()) => {
    const seen = saved.seenRelease || '';
    return isNewerRelease(seenInSession, seen) ? seenInSession : seen;
  };
  const updateNotice = () => {
    const saved = prefs.load();
    const unread = isNewerRelease(latest.version, seenVersion(saved));
    const needsReload = Boolean(publishedVersion);
    const version = publishedVersion || latest.version;
    const dismissed = [saved.dismissedRelease, dismissedVersion].some((value) => value && !isNewerRelease(version, value));
    button.toggleAttribute('data-unread', unread || needsReload);
    button.setAttribute('aria-label', `Novedades, versión ${current}${unread || needsReload ? ', hay cambios nuevos' : ''}`);

    const alreadyApplied = !needsReload && saved.reloadRequestedFor === version;
    notice.hidden = dismissed || alreadyApplied || !(unread || needsReload);
    reload.hidden = !needsReload;
    noticeTitle.textContent = needsReload ? 'Nueva versión disponible' : 'Novedades del tablero';
    noticeCopy.textContent = needsReload ? 'Recarga la página para aplicar la actualización.' : latest.title;
    const text = notice.hidden ? '' : `${noticeTitle.textContent}. ${noticeCopy.textContent}`;
    if (announcement.textContent !== text) announcement.textContent = text;
  };

  const open = (event) => {
    if (dialog.open) return;
    openedFromNotice = event.currentTarget === viewNotice;
    const seen = seenVersion();
    entries.forEach((entry, index) => {
      const unread = seen ? isNewerRelease(releases[index].version, seen) : index === 0;
      if (unread) entry.setAttribute('open', '');
    });
    closePanels();
    dialog.showModal();
    if (isNewerRelease(latest.version, seen)) {
      seenInSession = latest.version;
      prefs.save({ seenRelease: latest.version });
    }
    updateNotice();
  };
  button.addEventListener('click', open);
  viewNotice.addEventListener('click', open);
  const reloadPage = () => {
    // Si se aplica la versión solicitada, basta el punto para ver sus notas después.
    prefs.save({ reloadRequestedFor: publishedVersion });
    location.reload();
  };
  reload.addEventListener('click', reloadPage);
  $('#dismiss-release-update').addEventListener('click', () => {
    dismissedVersion = publishedVersion || latest.version;
    prefs.save({ dismissedRelease: dismissedVersion });
    const hadFocus = notice.contains(document.activeElement);
    updateNotice();
    if (hadFocus) (button.offsetWidth ? button : $('#open-club')).focus({ preventScroll: true });
  });
  $('#close-changelog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (openedFromNotice && notice.hidden && document.activeElement === document.body) $('#open-club').focus({ preventScroll: true });
  });
  window.addEventListener('storage', (event) => {
    if (event.key === PREFS_KEY || event.key === null) updateNotice();
  });
  updateNotice();

  async function checkRelease() {
    if (document.hidden || checking) return;
    checking = true;
    try {
      const response = await fetch(new URL('./release.json', import.meta.url), {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;
      const release = await response.json();
      if (
        typeof release?.version !== 'string' ||
        !/^\d+\.\d+\.\d+$/.test(release.version) ||
        typeof release.date !== 'string' ||
        typeof release.title !== 'string' ||
        !Array.isArray(release.changes) ||
        !release.changes.every((change) => typeof change === 'string')
      )
        return;

      const available = isNewerRelease(release.version, latest.version) ? release.version : '';
      if (available === publishedVersion) return;
      publishedVersion = available;
      preview.hidden = !available;
      updateNotice();
      if (available) {
        preview.replaceChildren(
          renderRelease(release, true),
          el(
            'div',
            { class: 'release-reload' },
            el('p', {}, 'Recarga la página para aplicar esta actualización.'),
            el('button', { type: 'button', class: 'status guide-btn', onclick: reloadPage }, 'Recargar página'),
          ),
        );
      }
    } catch {
      // Si falla la consulta, se vuelve a intentar sin interrumpir la vista.
    } finally {
      checking = false;
    }
  }

  setInterval(checkRelease, RELEASE_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkRelease();
  });
  checkRelease();
}

/**
 * Las gráficas que comparten tarjeta con una tabla tienen un botón con memoria.
 * El interruptor "Gráficas" en "Filtros" apaga o prende todas.
 * Una gráfica oculta no tiene ancho: al mostrarla se vuelve a dibujar (refresh).
 */
function setupChartToggles() {
  const hidden = new Set(prefs.load().hiddenCharts ?? []);
  for (const box of document.querySelectorAll('[data-chart]')) {
    // Las tarjetas de gráfica completa ignoran las preferencias antiguas.
    if (box.closest('.chart-card')) continue;
    const id = box.id;
    const btn = el('button', { type: 'button', class: 'chart-toggle', 'aria-controls': id });
    const apply = () => {
      const off = hidden.has(id);
      box.classList.toggle('collapsed', off);
      btn.textContent = off ? '▸ Mostrar gráfica' : '▾ Ocultar gráfica';
      btn.setAttribute('aria-expanded', String(!off));
    };
    btn.addEventListener('click', () => {
      if (hidden.has(id)) hidden.delete(id);
      else hidden.add(id);
      prefs.save({ hiddenCharts: [...hidden] });
      apply();
      if (!hidden.has(id)) refresh();
    });
    box.before(btn);
    apply();
  }
  const sw = $('#show-charts');
  const saved = prefs.load().showCharts;
  sw.checked = saved !== false;
  document.body.classList.toggle('no-charts', !sw.checked);
  sw.addEventListener('change', () => {
    prefs.save({ showCharts: sw.checked });
    document.body.classList.toggle('no-charts', !sw.checked);
    if (sw.checked) refresh();
  });
}

/**
 * App instalable (PWA): el service worker solo deja pasar las peticiones a la red
 * (no guarda nada en caché), así nunca se ve una versión vieja. Chrome lo pide,
 * junto con manifest.webmanifest, para ofrecer "Instalar".
 */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  navigator.serviceWorker.register('sw.js').catch(() => {
    /* sin instalación: el dashboard funciona igual */
  });
}

/**
 * Los filtros con los que se cargaron los datos que se ven (no los marcados mientras
 * llega una recarga), para que la imagen de Compartir diga con qué datos se hizo.
 */
function currentShareFilters(card) {
  const role = card.closest('#view-ranking') ? activeRankRole() : null;
  return state.shareFilters ? shareFilterChips({ ...state.shareFilters, ...role }) : [];
}

/**
 * Franja de pastillas con los filtros, arriba de la imagen. Copia el aspecto de los
 * tipos de partido marcados; los colores se resuelven aquí porque las variables CSS
 * de la página no llegan a la imagen.
 */
function shareFiltersRow(card) {
  const chips = currentShareFilters(card);
  if (!chips.length) return null;
  const root = getComputedStyle(document.documentElement);
  const v = (name) => root.getPropertyValue(name).trim();
  const fontSize = getComputedStyle($('.chip span')).fontSize;
  const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px' });
  for (const text of chips) {
    const chip = el('span', {}, text);
    Object.assign(chip.style, {
      display: 'inline-block',
      padding: '6px 12px',
      borderRadius: '999px',
      border: `1px solid ${v('--accent')}`,
      backgroundColor: v('--accent-soft'),
      color: v('--ink'),
      fontSize,
      fontWeight: '600',
      lineHeight: '1.3',
    });
    row.append(chip);
  }
  return row;
}

function clearPeriod() {
  for (const id of ['#from', '#to']) {
    $(id).value = '';
    $(id).disabled = false;
  }
  state.seasonNo = null;
  $('#season-select').value = '';
}
function clearLastN() {
  state.lastN = null;
  $('#last-n').value = '';
}
function clearTypes() {
  for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('input[name="type"]'))) input.checked = true;
}
function clearMinMatches() {
  $('#min-matches').value = '1';
  state.minMatches = 1;
}
function clearIncomplete() {
  $('#exclude-incomplete').checked = false;
}

/** Filtros generales en uso: su texto y cómo se quita cada uno. */
function activeFilters() {
  const types = /** @type {HTMLInputElement[]} */ ([...document.querySelectorAll('input[name="type"]')]);
  const checked = types.filter((input) => input.checked);
  const period = datesFilterLabel({ lastN: null, seasonNo: state.seasonNo, from: dateValue('#from'), to: dateValue('#to') });
  const last = datesFilterLabel({ lastN: state.lastN, seasonNo: null, from: '', to: '' });
  return [
    checked.length < types.length && { text: checked.map((input) => TYPE_LABEL[input.value]).join(' + ') || 'Ningún tipo de partido', clear: clearTypes },
    last && { text: state.lastFailed === state.lastN ? `${last} (sin aplicar)` : last, clear: clearLastN },
    period && { text: period, clear: clearPeriod },
    state.minMatches > 1 && { text: `Mín. ${state.minMatches} PJ`, clear: clearMinMatches },
    // Por defecto se muestra todo tal cual EA; solo se avisa si se excluyen abandonos.
    $('#exclude-incomplete').checked && { text: 'Sin partidos abandonados', clear: clearIncomplete },
  ].filter(Boolean);
}

function resetFilters() {
  clearPeriod();
  clearLastN();
  clearTypes();
  clearMinMatches();
  clearIncomplete();
  state.rankRole = { position: '', archetype: '' };
  updateFiltersSummary();
  refresh();
}

/** Resume los filtros en el panel, los cuenta en el botón de la cabecera y los muestra sobre el contenido. */
function updateFiltersSummary() {
  const [from, to] = [dateValue('#from'), dateValue('#to')];
  $('#dates-inverted').hidden = state.seasonNo != null || !from || !to || from <= to;
  const active = activeFilters();
  $('#rank-role').hidden = state.view !== 'ranking';
  const role = state.view === 'ranking' ? activeRankRole() : null;
  const chips = [
    ...active.map(({ text, clear }) => ({
      text,
      remove: () => {
        clear();
        updateFiltersSummary();
        refresh();
      },
    })),
    // Llevan "Ranking" porque solo valen en esa vista.
    role?.position && { text: `Ranking: ${POS_LABEL[role.position]}`, remove: () => setRankRole({ position: '' }) },
    role?.archetype && { text: `Ranking: ${archetypeName(role.archetype)}`, remove: () => setRankRole({ archetype: '' }) },
  ].filter(Boolean);
  const text = chips.map((f) => f.text).join(' · ') || 'Todos los partidos';
  $('#filters-summary').textContent = text;
  const count = $('#filters-count');
  count.textContent = String(chips.length);
  count.hidden = !chips.length;
  const button = $('#open-filters');
  button.classList.toggle('on', chips.length > 0);
  button.title = text;
  button.setAttribute('aria-label', `Filtros: ${text}`);
  renderActiveFilters(chips);
}

/** Cada etiqueta quita su filtro. */
function renderActiveFilters(chips) {
  const box = $('#active-filters');
  const list = $('#active-filters-list');
  const focused = [...list.children].indexOf(document.activeElement);
  box.hidden = !chips.length;
  list.replaceChildren(
    ...chips.map(({ text, remove }) =>
      el('button', { type: 'button', class: 'active-filter', title: 'Quitar este filtro', 'aria-label': `Quitar filtro: ${text}`, onclick: remove }, text, el('span', { 'aria-hidden': 'true' }, '×')),
    ),
  );
  $('#clear-all-filters').hidden = chips.length < 2;
  // Al quitar una pastilla con el teclado, el foco pasa a la siguiente o al botón Filtros.
  if (focused >= 0) /** @type {HTMLElement} */ (list.children[Math.min(focused, chips.length - 1)] ?? $('#open-filters')).focus({ preventScroll: true });
}

/** Aviso de que los datos cargados no llevan el corte de «Últimos N» porque su consulta falló. */
function renderLastFailed() {
  const box = $('#last-n-failed');
  box.hidden = state.lastFailed == null;
  if (box.hidden) return;
  box.replaceChildren(
    `No pudimos aplicar «Últimos ${state.lastFailed}». Los datos incluyen todos los partidos de los demás filtros. `,
    el('button', { type: 'button', class: 'link-btn', onclick: () => refresh() }, 'Reintentar'),
  );
}

/** Sin los datos de los rivales, varias secciones comparan solo con el equipo. */
function renderRivalsFailed() {
  const box = $('#rivals-failed');
  box.hidden = state.oppPlayers != null;
  if (box.hidden) return;
  box.replaceChildren(
    'No pudimos cargar los datos de los rivales. Las comparaciones usan solo a los jugadores del equipo. ',
    el('button', { type: 'button', class: 'link-btn', onclick: () => refresh() }, 'Reintentar'),
  );
}

/** Aviso de pocos datos: con menos de 10 partidos, las diferencias suelen ser casualidad. */
const FEW_MATCHES = 10;
function renderFewData() {
  const n = state.ranking[0]?.club_matches ?? 0;
  const box = $('#few-data');
  box.hidden = !(n > 0 && n < FEW_MATCHES);
  if (!box.hidden) box.textContent = `Solo hay ${n} partido${n === 1 ? '' : 's'}. Lee las diferencias con cautela. En el ranking se atenúan los jugadores con menos de ${PODIUM_MIN_MATCHES} partidos.`;
}

/**
 * Clubes seguidos: el elegido sale de la URL (?club=ID, para compartir enlaces); si no
 * viene, del último abierto en este aparato (v2.50: así la app instalada abre el club de
 * quien la usa), y si no, del más reciente. El selector solo aparece si hay más de uno.
 * Fuera del selector, el dashboard de un club no menciona
 * al otro en ninguna parte.
 */
const LAST_CLUB_KEY = 'proclubs.lastClub';
function rememberClub(clubId) {
  try {
    localStorage.setItem(LAST_CLUB_KEY, String(clubId));
  } catch {
    /* sin localStorage */
  }
  const url = new URL(location.href);
  url.searchParams.set('club', String(clubId));
  history.replaceState(null, '', url);
}

/** Espera a que el usuario pulse «Reintentar» en el aviso de que no hay clubes. */
function waitForClubsRetry() {
  const box = $('#error');
  document.body.classList.remove('is-loading', 'first-load');
  document.body.classList.add('club-pending');
  return new Promise((resolve) => {
    const retry = el('button', { type: 'button', class: 'link-btn', onclick: resolve }, 'Reintentar');
    box.replaceChildren('No pudimos cargar los clubes. ', retry);
    box.hidden = false;
  }).then(() => {
    showError(null);
    document.body.classList.remove('club-pending');
    document.body.classList.add('is-loading', 'first-load');
  });
}

/** Clubes seguidos. No termina hasta tener al menos uno: sin club, las consultas leerían los datos de todos. */
async function loadClubs() {
  for (;;) {
    const clubs = await api.getClubs().catch(() => []);
    if (clubs.length) return clubs;
    api.invalidateReadCache();
    await waitForClubsRetry();
  }
}

async function initClubs() {
  state.clubs = await loadClubs();
  const fromUrl = Number(new URLSearchParams(location.search).get('club')) || null;
  let remembered = null;
  try {
    remembered = Number(localStorage.getItem(LAST_CLUB_KEY)) || null;
  } catch {
    /* sin localStorage */
  }
  const known = (id) => state.clubs.some((c) => c.club_id === id);
  state.clubId = known(fromUrl) ? fromUrl : known(remembered) ? remembered : state.clubs[0].club_id;
  rememberClub(state.clubId);
  const choices = $('#club-choices');
  choices.hidden = state.clubs.length < 2;
  if (!choices.hidden) {
    choices.replaceChildren(
      ...state.clubs.map((club) => {
        const crest = /** @type {HTMLElement} */ ($('#open-club .crest').cloneNode(true));
        renderCrest(crest, club);
        return el(
          'button',
          { type: 'button', class: 'club-choice', 'aria-pressed': String(club.club_id === state.clubId), onclick: () => switchClub(club) },
          crest,
          el('span', {}, club.name),
          el('span', { class: 'club-check', 'aria-hidden': 'true' }, '✓'),
        );
      }),
    );
  }
  const club = state.clubs.find((c) => c.club_id === state.clubId);
  if (club) renderClubIdentity(club);
}

let updateNotices = () => {};

function switchClub(club) {
  if (club.club_id === state.clubId) return;
  api.invalidateReadCache();
  state.clubId = club.club_id;
  for (const [i, button] of [...$('#club-choices').children].entries()) {
    button.setAttribute('aria-pressed', String(state.clubs[i].club_id === state.clubId));
  }
  // Hasta que lleguen sus datos, no se ven los del club anterior bajo el nombre del nuevo.
  document.body.classList.add('club-pending');
  renderClubIdentity(club);
  resetClubSummary();
  renderClubNotice(null);
  updateNotices();
  $('#new-matches').hidden = true;
  state.clubSnaps = null;
  state.members = null;
  state.personId = null;
  $('#person-detail').hidden = true;
  rememberClub(state.clubId);
  state.seasonNo = null;
  state.seasons = [];
  for (const id of ['#from', '#to']) $(id).disabled = false;
  updateFiltersSummary();
  refresh();
  checkClubNotices();
}

/**
 * Compartir como imagen: copia de la tarjeta, con los estilos calculados,
 * dibujada en un canvas a partir de un SVG con foreignObject.
 */
const SHARE_SKIP = [
  // Botones y controles.
  '.share-btn, .chart-toggle, .more-row, .col-remove, .data-toolbar, .sort-mobile, .h2h-pickers, .duel-jumps, .link-btn, .photo-actions, .detail-actions',
  // De un grupo de opciones queda solo la elegida.
  ':is(.segmented, .chips-btn, .lineup-chips) > button[aria-pressed="false"]',
  // Instrucciones, explicaciones de los cálculos y desplegables cerrados. Se quedan los que ya dicen algo en su título.
  '[data-share-skip], .col-help, .best-how, .best-detail > p, details:not([open]):not(.rival-item, .best-sure)',
].join(', ');
const SHARE_PADDING = 16;

function inlineShareStyles(src, dst, images) {
  const cs = getComputedStyle(src);
  // Los elementos internos de un SVG pueden tener display:none y seguir
  // siendo necesarios como definiciones de degradados o máscaras.
  const hidden = cs.display === 'none' && (src instanceof HTMLElement || src instanceof SVGSVGElement);
  const closedDetail = src.parentElement?.matches('details:not([open])') && !src.matches('summary');
  if (hidden || closedDetail || src.matches(SHARE_SKIP)) {
    dst.remove();
    return;
  }
  let css = '';
  for (const prop of cs) {
    if (!prop.startsWith('--')) css += `${prop}:${cs.getPropertyValue(prop)};`;
  }
  dst.setAttribute('style', css);
  if (cs.position === 'sticky') Object.assign(dst.style, { position: 'static', boxShadow: 'none' });
  if (src.matches('.card, .card-head, .card-head > h2, table, tbody')) dst.style.height = 'auto';
  if (src.matches('.card-head')) dst.style.gridTemplateRows = 'none';

  const overflow = src.scrollWidth - src.clientWidth;
  if (overflow > 1 && /auto|scroll/.test(cs.overflowX)) {
    dst.style.width = `${src.scrollWidth + src.offsetWidth - src.clientWidth}px`;
    dst.style.maxWidth = 'none';
    dst.style.height = 'auto';
    dst.style.maxHeight = 'none';
    dst.style.overflow = 'visible';
  }

  if (src instanceof HTMLImageElement && dst instanceof HTMLImageElement) {
    images.push({ node: dst, url: src.currentSrc || src.src });
  }
  const children = [...dst.children];
  for (const [i, child] of [...src.children].entries()) inlineShareStyles(child, children[i], images);
}

async function shareImageData(url) {
  if (url.startsWith('data:')) return url;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.src = url;
  let timer;
  try {
    await Promise.race([
      img.decode(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('La foto tardó demasiado')), 4000);
      }),
    ]);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function shareScrollAreas(card) {
  return [...card.querySelectorAll('*')].flatMap((part) => {
    const width = part.clientWidth;
    const overflow = part.scrollWidth - width;
    if (width === 0 || overflow <= 1 || part.closest('details:not([open])') || !part.getClientRects().length) return [];
    return /auto|scroll/.test(getComputedStyle(part).overflowX) ? [{ part, width, overflow }] : [];
  });
}

const SHARE_ROWS = [5, 10];
const SHARE_COLS = 8;

/**
 * Lo que se puede elegir en la vista previa de una tarjeta, según lo que se ve en ella:
 * - data-share-part: sus partes. Empieza la primera, o la que tenga data-share-main.
 * - data-share-rows: tabla de la que se eligen cuántas filas salen.
 * - data-share-cols: tabla de la que se eligen las columnas.
 * @typedef {{ names: string[], fixed: Set<number>, on: Set<number> }} ShareCols
 * @typedef {{ all: string[], parts: Set<string>, rows: { shown: number, total: number, count: number } | null, cols: ShareCols | null }} ShareChoice
 * @returns {ShareChoice}
 */
function shareChoice(card) {
  const visible = (part) => part.getClientRects().length > 0;
  const parts = /** @type {HTMLElement[]} */ ([...card.querySelectorAll('[data-share-part]')]).filter((part) => visible(part) && !part.querySelector(':scope > .chart-empty'));
  const all = [...new Set(parts.map((part) => part.dataset.sharePart))];
  const main = parts.find((part) => part.matches('[data-share-main]')) ?? parts[0];

  let rows = null;
  const list = card.querySelector('table[data-share-rows]');
  if (list) {
    const items = [...list.tBodies[0].rows].filter((row) => row.matches('.clickable'));
    const shown = items.filter((row) => !row.hidden).length;
    rows = { shown, total: items.length, count: Math.min(shown, SHARE_ROWS[0]) };
  }

  let cols = null;
  const table = card.querySelector('table[data-share-cols]');
  if (table && visible(table)) {
    const heads = [...table.tHead.rows[0].cells];
    const names = heads.map((th) => (th.querySelector('button') ?? th).textContent.replace(/ [▲▼]$/, ''));
    // El jugador, lo que va antes y el dato que ordena la tabla salen siempre: sin ellos no se entiende.
    const fixed = new Set(heads.flatMap((th, i) => (i <= names.indexOf('Jugador') || th.matches('[aria-sort]') ? [i] : [])));
    const on = names.map((_, i) => i).filter((i) => !fixed.has(i));
    if (on.length > SHARE_COLS) cols = { names, fixed, on: new Set(on.slice(0, SHARE_COLS)) };
  }
  return { all, parts: new Set(main ? [main.dataset.sharePart] : []), rows, cols };
}

const hasShareOptions = (choice) => choice.all.length > 1 || choice.cols != null || (choice.rows?.shown ?? 0) > SHARE_ROWS[0];

/** Aplica a la copia lo elegido. Si una tabla sale recortada, la imagen lo dice. */
function applyShareChoice(source, { parts, rows, cols }) {
  for (const part of source.querySelectorAll('[data-share-part]')) if (!parts.has(part.dataset.sharePart)) part.remove();
  const note = (table, text) => table.closest('.table-wrap').before(el('p', { class: 'share-note muted small' }, text));

  const list = source.querySelector('table[data-share-rows]');
  if (list && rows) {
    let n = 0;
    for (const row of [...list.tBodies[0].rows]) {
      if (row.matches('.clickable')) n++;
      if (n > rows.count) row.remove();
    }
    if (rows.count < rows.total) note(list, `Últimos ${rows.count} de ${rows.total} partidos.`);
  }

  const table = source.querySelector('table[data-share-cols]');
  if (table && cols) {
    const keep = (i) => cols.fixed.has(i) || cols.on.has(i);
    for (const row of [...table.tHead.rows, ...table.tBodies[0].rows]) {
      if (row.cells.length === cols.names.length) [...row.cells].forEach((cell, i) => keep(i) || cell.remove());
    }
    const left = cols.names.filter((_, i) => !keep(i)).length;
    if (left) note(table, left === 1 ? 'Hay 1 columna más en el tablero.' : `Hay ${left} columnas más en el tablero.`);
  }
}

/** Deja en la copia solo lo que se lee en una imagen: sin controles, y cada lista con su valor elegido. */
function trimShareSource(source, card) {
  const chosen = [...card.querySelectorAll('select')].map((select) => select.selectedOptions[0]?.textContent ?? '');
  for (const [i, select] of [...source.querySelectorAll('select')].entries()) select.replaceWith(el('span', { class: 'share-value' }, chosen[i]));
  for (const part of source.querySelectorAll(SHARE_SKIP)) part.remove();
}

/**
 * @param {any} card
 * @param {string} clubName
 * @param {{ filters?: boolean, choice?: ShareChoice }} [options]
 */
async function cardToPng(card, clubName, { filters: withFilters = true, choice } = {}) {
  const images = [];
  let clone;
  // Se trabaja sobre una copia fuera de la vista: el navegador recalcula la distribución sin
  // los controles y con el ancho completo de las tablas antes de fijar los estilos.
  const source = card.cloneNode(true);
  trimShareSource(source, card);
  if (choice) applyShareChoice(source, choice);
  // Las partes angostas, como la cancha, no necesitan el ancho de toda la tarjeta.
  const widths = [...source.querySelectorAll('[data-share-part]')].map((part) => Number(part.dataset.shareWidth) || Infinity);
  const baseWidth = Math.min(Math.ceil(card.getBoundingClientRect().width), widths.length ? Math.max(...widths) : Infinity);
  let width = baseWidth;
  Object.assign(source.style, { position: 'fixed', inset: '0 auto auto -100000px', width: `${width}px`, maxWidth: 'none' });
  source.setAttribute('inert', '');
  source.setAttribute('aria-hidden', 'true');
  card.before(source);
  try {
    const areas = shareScrollAreas(source);
    const extra = Math.max(0, ...areas.map((area) => area.overflow));
    if (extra > 0) {
      width += extra;
      source.style.width = `${width}px`;
      // Al compartir dos tablas lado a lado, cada una recibe solo parte del ancho adicional.
      // Medir cuánto ganó cada una permite calcular el ancho que todavía necesita.
      const remaining = areas.map(({ part, width: before }) => {
        const overflow = part.scrollWidth - part.clientWidth;
        const gained = part.clientWidth - before;
        if (overflow <= 1 || gained <= 1) return 0;
        const share = Math.max(gained / extra, before / baseWidth);
        return Math.ceil(overflow / share);
      });
      width += Math.max(0, ...remaining);
      source.style.width = `${width}px`;
    }
    clone = source.cloneNode(true);
    inlineShareStyles(source, clone, images);
  } finally {
    source.remove();
  }
  Object.assign(clone.style, { position: 'static', inset: 'auto', width: `${width}px`, maxWidth: 'none', margin: '0' });
  const bodyCs = getComputedStyle(document.body);
  const wrap = el('div', { xmlns: 'http://www.w3.org/1999/xhtml' });
  Object.assign(wrap.style, {
    boxSizing: 'border-box',
    width: `${width + SHARE_PADDING * 2}px`,
    padding: `${SHARE_PADDING}px`,
    backgroundColor: bodyCs.backgroundColor,
    color: bodyCs.color,
    fontFamily: bodyCs.fontFamily,
    lineHeight: bodyCs.lineHeight,
    colorScheme: bodyCs.colorScheme,
  });
  const foot = el(
    'div',
    { style: 'margin-top:8px;font-size:12px;opacity:.7;overflow-wrap:anywhere' },
    `${clubName} · ${new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' })} · ${location.host}${location.pathname}`,
  );
  const filters = withFilters ? shareFiltersRow(card) : null;
  if (filters) wrap.append(filters);
  wrap.append(clone, foot);

  // Una foto repetida solo se convierte una vez. Si el servidor no permite
  // incrustar un icono de división, se conserva su nombre en la captura.
  const byUrl = new Map();
  await Promise.all(
    images.map(async ({ node, url }) => {
      if (!byUrl.has(url)) byUrl.set(url, shareImageData(url));
      const data = await byUrl.get(url);
      if (data) {
        node.removeAttribute('srcset');
        node.removeAttribute('loading');
        node.src = data;
        return;
      }
      const container = node.closest('.div-value');
      const division = container?.querySelector('.div-text');
      if (container) container.style.width = 'auto'; // sin el hueco del ícono
      if (division) {
        Object.assign(division.style, { position: 'static', width: 'auto', height: 'auto', clip: 'auto', overflow: 'visible' });
      }
      node.remove();
    }),
  );

  // Medir y serializar el mismo árbol, aislado de las reglas de la página.
  const host = el('div', { style: 'position:fixed;left:-100000px;top:0', 'aria-hidden': 'true', inert: true });
  host.attachShadow({ mode: 'open' }).append(wrap);
  document.body.append(host);
  let w, h, xml;
  try {
    w = Math.max(wrap.offsetWidth, wrap.scrollWidth);
    h = Math.max(wrap.offsetHeight, wrap.scrollHeight);
    xml = new XMLSerializer().serializeToString(wrap);
  } finally {
    host.remove();
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const scale = Math.min(2, 8000 / Math.max(w, h), Math.sqrt(12_000_000 / (w * h)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(w * scale));
  canvas.height = Math.max(1, Math.floor(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar la imagen');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (!ctx.getImageData(0, 0, 1, 1).data[3]) throw new Error('El navegador no pudo dibujar la tarjeta');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = bodyCs.backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo crear la imagen'))), 'image/png'));
}

/** Controles de la vista previa: qué partes, cuántas filas y qué columnas salen. */
function renderShareOptions(choice, onChange) {
  const box = $('#share-options');
  box.hidden = !choice || !hasShareOptions(choice);
  if (box.hidden) return box.replaceChildren();
  const syncs = [];
  const sync = () => syncs.forEach((fn) => fn());
  const changed = () => {
    sync();
    onChange();
  };
  const button = (label, onclick, isOn, isLocked = () => false) => {
    const btn = /** @type {HTMLButtonElement} */ (el('button', { type: 'button', onclick }, label));
    syncs.push(() => {
      btn.setAttribute('aria-pressed', String(isOn()));
      btn.disabled = isLocked();
    });
    return btn;
  };
  // Siempre queda al menos una opción: la última marcada no se puede quitar.
  const toggles = (set, options) =>
    options.map(([key, label]) =>
      button(
        label,
        () => {
          if (!set.delete(key)) set.add(key);
          changed();
        },
        () => set.has(key),
        () => set.size === 1 && set.has(key),
      ),
    );
  const group = (label, buttons) => el('div', { class: 'share-option', role: 'group', 'aria-label': label }, el('span', { class: 'muted small' }, label), el('div', { class: 'chips-btn' }, buttons));

  const { all, parts, rows, cols } = choice;
  const out = [];
  if (all.length > 1) {
    out.push(
      group(
        'Incluir',
        toggles(
          parts,
          all.map((name) => [name, name]),
        ),
      ),
    );
  }
  if (rows && rows.shown > SHARE_ROWS[0]) {
    const pick = (count) => () => {
      if (rows.count === count) return;
      rows.count = count;
      changed();
    };
    const counts = [...SHARE_ROWS.filter((n) => n < rows.shown), rows.shown];
    const box = group(
      'Partidos',
      counts.map((n) => button(n === rows.shown ? `Los ${n} de la lista` : `Últimos ${n}`, pick(n), () => rows.count === n)),
    );
    syncs.push(() => {
      box.hidden = !parts.has('Lista');
    });
    out.push(box);
  }
  if (cols) {
    const free = cols.names.flatMap((name, i) => (cols.fixed.has(i) ? [] : [[i, name]]));
    const summary = el('summary', {});
    syncs.push(() => {
      summary.textContent = `Columnas · ${cols.on.size} de ${free.length}`;
    });
    const setAll = (indexes) => () => {
      cols.on.clear();
      for (const [i] of indexes) cols.on.add(i);
      changed();
    };
    out.push(
      el(
        'details',
        { class: 'fold share-cols' },
        summary,
        el(
          'div',
          { class: 'share-cols-actions' },
          el('button', { type: 'button', class: 'link-btn', onclick: setAll(free) }, 'Marcar todas'),
          el('button', { type: 'button', class: 'link-btn', onclick: setAll(free.slice(0, SHARE_COLS)) }, `Solo las ${SHARE_COLS} primeras`),
        ),
        el('div', { class: 'chips-btn', role: 'group', 'aria-label': 'Columnas' }, toggles(cols.on, free)),
      ),
    );
  }
  box.replaceChildren(...out);
  sync();
}

/** @param {{ file: File, title: string, trigger: HTMLElement, choice?: ShareChoice, redraw: () => Promise<File> }} options */
function showShareImage({ file, title, trigger, choice, redraw }) {
  const dialog = /** @type {HTMLDialogElement} */ ($('#share-image'));
  const preview = /** @type {HTMLImageElement} */ ($('#share-preview'));
  const download = /** @type {HTMLAnchorElement} */ ($('#share-download'));
  const send = /** @type {HTMLButtonElement} */ ($('#share-send'));
  const status = $('#share-status');
  let current = file;
  let url = '';
  let closed = false;
  // Deja tiempo al navegador para iniciar una descarga hecha justo antes de cerrar o de cambiar la imagen.
  const release = (old) => old && setTimeout(() => URL.revokeObjectURL(old), 30_000);
  const show = (next) => {
    release(url);
    current = next;
    url = URL.createObjectURL(next);
    preview.src = url;
    download.href = url;
  };
  // Mientras se rehace, no se puede enviar ni descargar una imagen que ya no es la elegida.
  const setReady = (ready) => {
    preview.setAttribute('aria-busy', String(!ready));
    send.disabled = !ready;
    if (ready) download.href = url;
    else download.removeAttribute('href');
  };
  preview.alt = title;
  download.download = file.name;
  status.textContent = '';
  show(file);
  setReady(true);
  send.hidden = !(typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }));

  let pending = false;
  let drawing = false;
  const update = async () => {
    pending = true;
    if (drawing) return; // al terminar la actual se dibuja la última selección
    drawing = true;
    setReady(false);
    status.textContent = 'Actualizando imagen…';
    let failed = false;
    while (pending && !closed) {
      pending = false;
      failed = false;
      try {
        const next = await redraw();
        if (!pending && !closed) show(next);
      } catch (error) {
        console.error(error);
        failed = true;
      }
    }
    drawing = false;
    if (closed) return;
    status.textContent = failed ? 'No se pudo crear la imagen con esa selección. Prueba otra.' : '';
    if (!failed) setReady(true);
  };
  renderShareOptions(choice, update);

  send.onclick = async () => {
    const sent = url;
    const isCurrent = () => !closed && url === sent;
    status.textContent = '';
    send.disabled = true;
    try {
      await navigator.share({ files: [current], title });
      if (isCurrent()) dialog.close();
    } catch (error) {
      if (isCurrent() && error?.name !== 'AbortError') status.textContent = 'El navegador no pudo compartir la imagen. Puedes descargarla.';
    } finally {
      if (isCurrent() && !drawing) send.disabled = false;
    }
  };
  dialog.addEventListener(
    'close',
    () => {
      closed = true;
      preview.removeAttribute('src');
      download.removeAttribute('href');
      send.onclick = null;
      $('#share-options').replaceChildren();
      release(url);
      trigger.focus();
    },
    { once: true },
  );
  dialog.showModal();
}

/**
 * Imagen de una parte de la página (un partido, un jugador, una gráfica): se arma una
 * tarjeta temporal junto al original, para que le apliquen los mismos estilos.
 * @param {{ origin: () => Element, content: () => Element[], heading?: string, filters?: boolean }} piece
 */
function pieceToPng({ origin, content, heading, filters }, clubName) {
  const place = origin();
  const card = el('section', { class: 'card share-piece' }, heading ? el('h2', {}, heading) : null, content());
  card.style.width = `${Math.ceil(place.getBoundingClientRect().width) + 2 * SHARE_PADDING}px`;
  place.after(card);
  try {
    // cardToPng copia la tarjeta antes de su primera espera: después ya se puede quitar.
    return cardToPng(card, clubName, { filters });
  } finally {
    card.remove();
  }
}

let creatingShareImage = false;
/**
 * @param {(clubName: string) => Promise<Blob>} draw
 * @param {ShareChoice} [choice]
 */
async function shareImage(btn, title, draw, choice) {
  if (creatingShareImage || /** @type {HTMLDialogElement} */ ($('#share-image')).open) return;
  const clubName = $('#club-name').textContent.trim();
  const name = `${title} - ${clubName}`.replace(/[\\/:*?"<>|]+/g, '').slice(0, 80) + '.png';
  const label = btn.querySelector('.share-label');
  creatingShareImage = true;
  label.textContent = 'Creando imagen…';
  btn.disabled = true;
  try {
    const create = async () => new File([await draw(clubName)], name, { type: 'image/png' });
    const file = await create();
    if (matchMedia('(pointer: coarse)').matches || (choice && hasShareOptions(choice))) {
      // El envío nativo requiere un gesto reciente. Se inicia al tocar
      // Compartir imagen, cuando el archivo ya está listo.
      showShareImage({ file, title, trigger: btn, choice, redraw: create });
    } else {
      const url = URL.createObjectURL(file);
      el('a', { href: url, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    }
  } catch (error) {
    console.error(error);
    alert('No se pudo crear la imagen de esta sección.');
  } finally {
    label.textContent = 'Compartir';
    btn.disabled = false;
    creatingShareImage = false;
  }
}

function cardHasShareContent(card) {
  return [...card.children].some((part) => {
    if (part.matches('.card-head, .chart-toggle, .best-how, details:not([open])') || !part.getClientRects().length) return false;
    if (part.matches('[data-chart]') && part.querySelector(':scope > .chart-empty')) return false;
    return (
      part.matches('canvas, img, svg') ||
      (part instanceof HTMLElement && part.textContent.trim() && part.innerText.trim() !== '') ||
      [...part.querySelectorAll('canvas, img, svg')].some((graphic) => graphic.getClientRects().length)
    );
  });
}

/** @param {(btn: HTMLElement) => void} share */
function newShareButton(hint, share) {
  const icon = svg('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': 'true' });
  icon.append(
    svg('rect', { x: 1.5, y: 2.5, width: 13, height: 11, rx: 2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }),
    svg('circle', { cx: 5.5, cy: 6.5, r: 1.3, fill: 'currentColor' }),
    svg('path', { d: 'M2.5 12 6.5 8.5 9 10.5 11.5 8 14 10.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
  );
  const btn = el('button', { type: 'button', class: 'share-btn', title: hint }, icon, el('span', { class: 'share-label' }, 'Compartir'));
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    share(btn);
  });
  return btn;
}

const headingText = (heading) => heading.firstChild?.textContent.trim() || 'Sección';

function addShareButton(card, heading) {
  heading.append(
    newShareButton('Descargar o compartir esta sección como imagen', (btn) => {
      if (!cardHasShareContent(card)) return;
      const choice = shareChoice(card);
      shareImage(btn, headingText(heading), (clubName) => cardToPng(card, clubName, { choice }), choice);
    }),
  );
}

/**
 * Botón Compartir de una sola parte. Las funciones se leen al tocarlo, con lo que se ve en ese momento.
 * @param {{ title: string, hint: string, origin: () => Element, content: () => Element[], heading?: string, filters?: boolean }} options
 */
function pieceShareButton({ title, hint, ...piece }) {
  return newShareButton(hint, (btn) => shareImage(btn, title, (clubName) => pieceToPng(piece, clubName)));
}

/** En el detalle del jugador, cada bloque con título se comparte por separado y lleva su nombre. */
function addPersonShareButtons() {
  const box = $('#person-detail');
  const name = box.querySelector('.detail-head h2')?.textContent;
  if (box.hidden || !name) return;
  for (const heading of box.querySelectorAll('.detail-panel:not([hidden]) h3, .detail-panel:not([hidden]) > .section-title, .person-strengths > .section-title')) {
    if (heading.querySelector('.share-btn') || !heading.getClientRects().length) continue;
    // Con h3, el bloque es su caja. Con un título suelto, lo que sigue hasta el próximo bloque.
    const parts = () => {
      if (heading.matches('h3')) return [heading.parentElement];
      const out = [heading];
      for (let next = heading.nextElementSibling; next && !next.matches('.section-title, .grid-2, .chart, .contribution, .person-overview'); next = next.nextElementSibling) out.push(next);
      return out;
    };
    heading.append(
      pieceShareButton({
        title: `${name} - ${headingText(heading)}`,
        hint: `Compartir solo «${headingText(heading)}»`,
        heading: name,
        origin: () => parts().at(-1),
        content: () => parts().map((part) => part.cloneNode(true)),
      }),
    );
  }
}

function setupShareButtons() {
  let pending = false;
  const observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      // La tarjeta puede aparecer al cambiar de pestaña o al volver a obtener datos.
      const cards = [...document.querySelectorAll('main .view:not([hidden]) .card')].flatMap((card) => {
        const heading = card.querySelector(':scope > .card-head > h2');
        if (!heading) return [];
        return [{ card, heading, button: heading.querySelector(':scope > .share-btn'), canShare: cardHasShareContent(card) }];
      });
      for (const { card, heading, button, canShare } of cards) {
        if (canShare && !button) addShareButton(card, heading);
        if (!canShare) button?.remove();
      }
      addPersonShareButtons();
    });
  });
  observer.observe(document.querySelector('main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  // Ocultar todas las gráficas y salir del esqueleto cambia clases del body.
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

async function init() {
  $('#best-supply-rule').textContent =
    `El ajuste se activa en cada posición con al menos ${BEST_SUPPLY_MIN_ROWS} actuaciones válidas en ${BEST_SUPPLY_MIN_MATCHES} partidos distintos y ${BEST_SUPPLY_MIN_PEOPLE} personas con ${BEST_SUPPLY_MIN_ROWS_PER_PERSON} actuaciones válidas cada una. Para que una actuación cuente, el partido debe estar completo, la persona debe jugar al menos ${BEST_SUPPLY_MIN_MINUTES} minutos y tener calificación, y los compañeros humanos que jugaron deben tener datos de pase y sumar al menos un intento.`;
  $('#best-note-rule').textContent = `${bestNoteFormula} Un índice de 100 da una nota de 50. El mínimo de dispersión reduce el efecto de diferencias pequeñas entre jugadores.`;
  $('#best-level-rule').textContent = LEVEL_FACTOR_ON
    ? 'La fórmula ajusta el rendimiento según la media del Pro.'
    : 'La media del Pro queda fuera del puntaje por ahora. Seguimos evaluando el ajuste.';
  watchPlayerColumns();
  setupChartToggles();
  setupShareButtons();
  registerServiceWorker();
  setupChangelog();
  await initClubs();
  document.querySelector('.filters').addEventListener('change', updateFiltersSummary);
  document.querySelector('.filters').addEventListener('input', updateFiltersSummary);
  await loadSeasons();
  $('#season-select').addEventListener('change', (e) => {
    state.seasonNo = e.target.value === '' ? null : Number(e.target.value);
    for (const id of ['#from', '#to']) $(id).disabled = state.seasonNo != null;
    updateFiltersSummary();
    refresh();
  });
  $('#last-n').addEventListener('change', (e) => {
    state.lastN = Number(e.target.value) || null;
    updateFiltersSummary();
    refresh();
  });
  $('#clear-dates').addEventListener('click', () => {
    clearPeriod();
    clearLastN();
    updateFiltersSummary();
    refresh();
  });
  $('#reset-filters').addEventListener('click', resetFilters);
  $('#clear-all-filters').addEventListener('click', () => {
    resetFilters();
    $('#open-filters').focus({ preventScroll: true });
  });
  const pops = /** @type {NodeListOf<HTMLDetailsElement>} */ (document.querySelectorAll('details.pop'));
  for (const pop of pops) {
    pop.addEventListener('toggle', () => {
      if (!pop.open) return;
      for (const other of pops) if (other !== pop) other.open = false;
      positionPop(pop);
    });
    pop.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !pop.open) return;
      const target = /** @type {HTMLElement} */ (event.target);
      if (CSS.supports('selector(:open)') && target.closest('select:open')) return;
      const nested = target.closest('details[open]');
      const closing = /** @type {HTMLDetailsElement} */ (nested ?? pop);
      closing.open = false;
      /** @type {HTMLElement} */ (closing.querySelector('summary')).focus();
      event.stopPropagation();
      event.preventDefault();
    });
  }
  const positionOpenPop = () => {
    for (const pop of pops) if (pop.open) positionPop(pop);
  };
  window.addEventListener('resize', positionOpenPop);
  window.addEventListener('scroll', positionOpenPop, { passive: true });
  document.addEventListener('click', (event) => {
    const target = /** @type {Node} */ (event.target);
    // Añadir un dato puede sustituir el botón pulsado al redibujar la lista.
    if (!target.isConnected) return;
    for (const pop of pops) if (pop.open && !pop.contains(target)) pop.open = false;
  });
  for (const input of document.querySelectorAll('input[name="type"], #from, #to, #exclude-incomplete')) {
    input.addEventListener('change', refresh);
  }
  $('#min-matches').addEventListener('input', (e) => {
    state.minMatches = Math.max(1, Number(e.target.value) || 1);
    refresh();
  });
  setupNavigation(openView);
  showView(state.view);
  updateNotices = setupTopbar({
    prefs,
    onSelect: openView,
    club: () => String(state.clubId ?? ''),
    players: () =>
      state.ranking.map((r) => ({
        name: r.person_name,
        icon: avatar(r.person_name),
        open: () => {
          if (location.hash) openView('ranking');
          openPerson(r.person_id);
        },
      })),
  });
  $('#see-all-matches').addEventListener('click', () => {
    closePanels();
    openView('matches');
    $('#current-view').focus({ preventScroll: true });
  });
  /** @param {HashChangeEvent} [event] */
  const route = async (event) => {
    const oldHash = event ? new URL(event.oldURL).hash : '';
    if (!location.hash && SECTION_VIEWS[oldHash]) await setView(viewFromUrl());
    if (location.hash === '#verificacion') await setView('members');
    const { hash } = location;
    const view = SECTION_VIEWS[hash];
    if (view) {
      await setView(view);
      if (location.hash !== hash || state.view !== view) return;
      const heading = $(hash);
      revealSection(heading);
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    }
  };
  window.addEventListener('hashchange', route);
  $('#close-verification').addEventListener('click', (e) => {
    e.preventDefault();
    history.replaceState(null, '', location.pathname + location.search);
    setView('ranking');
  });
  const resetSortIf = (flag) => {
    if (RANKING_COLUMNS.find((c) => c.key === state.sort.key)?.[flag]) state.sort = { key: 'avg_rating', dir: -1 };
  };
  const guide = $('#guide');
  $('#open-guide').addEventListener('click', () => {
    closePanels();
    guide.showModal();
  });
  $('#close-guide').addEventListener('click', () => guide.close());
  guide.addEventListener('click', (event) => {
    if (event.target === guide) guide.close();
  });

  const saved = prefs.load();
  if (typeof saved.showExp === 'boolean') state.showExp = saved.showExp;
  if (saved.colKinds && typeof saved.colKinds === 'object') state.colKinds = { ...state.colKinds, ...saved.colKinds };
  if (Array.isArray(saved.addedCols)) state.addedCols = saved.addedCols.filter((k) => RANKING_COLUMNS.some((c) => c.key === k));
  if (saved.scatter && RANKING_COLUMNS.some((c) => c.key === saved.scatter.x) && RANKING_COLUMNS.some((c) => c.key === saved.scatter.y)) state.scatter = { x: saved.scatter.x, y: saved.scatter.y };
  for (const [sel, key] of [
    ['#sc-x', 'x'],
    ['#sc-y', 'y'],
  ]) {
    $(sel).addEventListener('change', (e) => {
      state.scatter = { ...state.scatter, [key]: e.target.value };
      prefs.save({ scatter: state.scatter });
      renderScatter(rankingRows());
    });
  }
  $('#show-exp').checked = state.showExp;
  updateFiltersSummary();
  const syncKinds = bindDataKinds();
  $('#show-exp').addEventListener('change', (e) => {
    state.showExp = e.target.checked;
    prefs.save({ showExp: state.showExp });
    if (!visibleColumns().some((c) => c.key === state.sort.key)) resetSortIf('exp');
    syncKinds();
    refresh();
  });
  $('#role-group-select').addEventListener('change', (e) => {
    state.roleGroup = e.target.value;
    const byArchetype = state.roleGroup === 'archetype';
    $('#role-average-note').replaceChildren(
      el('strong', {}, byArchetype ? '100 es el promedio del club con el mismo arquetipo.' : '100 es el promedio del club en esa posición.'),
      ' Cada arquetipo o posición cuenta según los minutos jugados ahí.',
      el('span', { 'data-share-skip': '' }, ' Toca una fila para ver el desglose.'),
    );
    refresh();
  });
  bindSegmented('#role-mode-buttons', 'mode', (v) => {
    state.roleMode = v;
    const real = v === 'real';
    $('#roles-card').hidden = real;
    $('#positions-card').hidden = !real;
    refresh();
  });
  $('#h2h-a').addEventListener('change', (e) => {
    state.h2h.a = Number(e.target.value);
    renderH2h();
  });
  $('#h2h-b').addEventListener('change', (e) => {
    state.h2h.b = pickerValue(e.target.value);
    renderH2h();
  });
  $('#h2h-swap').addEventListener('click', () => {
    state.h2h = { a: state.h2h.b, b: state.h2h.a };
    renderH2h();
  });
  // Enlace compartido de Cara a cara: …/?a=ID&b=ID (b=team: promedio del equipo)
  const qs = new URLSearchParams(location.search);
  const startH2h = qs.has('a') && qs.has('b');
  if (startH2h) state.h2h = { a: Number(qs.get('a')), b: pickerValue(qs.get('b')) };
  $('#pairs-person').addEventListener('change', (e) => {
    state.pairsPerson = Number(e.target.value);
    renderPairs();
  });
  bindSegmented('#split-buttons', 'split', (v) => {
    state.split = v;
    refresh();
  });
  // Comparar: menú de datos agrupado por tema. * = experimental.
  {
    const sel = $('#split-metric');
    const themes = [...new Set(Object.values(METRIC).map((m) => m.theme))];
    sel.replaceChildren(
      ...themes.map((th) =>
        el(
          'optgroup',
          { label: th },
          Object.entries(METRIC)
            .filter(([, m]) => m.theme === th)
            .map(([k, m]) => el('option', { value: k }, m.label)),
        ),
      ),
    );
    sel.value = state.splitMetric;
    sel.addEventListener('change', () => {
      state.splitMetric = sel.value;
      refresh();
    });
  }
  $('#position-select').addEventListener('change', (e) => {
    state.position = e.target.value;
    refresh();
  });

  renderStatus();
  setInterval(renderStatus, 60_000);
  startNewMatchesWatch();
  if (location.hash === '#verificacion' || SECTION_VIEWS[location.hash]) await route();
  else if (startH2h) setView('h2h');
  else await setView(viewFromUrl());
}

// Si el arranque falla antes de pedir datos, que no quede el esqueleto de carga para siempre.
init().finally(() => {
  if (!loadingCount) document.body.classList.remove('first-load', 'is-loading');
});

// ===========================================================================
// Pestaña "Hallazgos". Todo se calcula en vivo con los partidos del
// club y los filtros de arriba; en el código solo van parámetros decididos (mínimos y el filtro de
// casualidades), nunca resultados medidos. Son correlaciones, no causas.
// ===========================================================================
const fcard = (title, sub, ...body) =>
  el('div', { class: 'card find-card' }, el('div', { class: 'card-head' }, el('h2', {}, title), sub ? el('p', { class: 'muted small' }, sub) : null), el('div', { class: 'find-body' }, body));

function renderFindings() {
  const box = $('#findings');
  if (!box) return;

  // Duplicados unificados. "Con quién nos va mejor" está en Compañeros y la tabla semanal en Club.
  box.replaceChildren(...[findDecide()].filter(Boolean));
  const games = [...matchRoster(state.timeline).values()].sort((a, b) => a.at.localeCompare(b.at));
  renderUsVsThem($('#club-vs'));
  renderWhereHurt($('#club-hurt'));
  renderTeamImprove($('#club-improve'), games, state.timeline);
  $('#findings-when')?.replaceChildren(...[findWhenMore()].filter(Boolean));
  renderTeamByOppHumans($('#club-opp-humans'), games, state.timeline);
}

/** Qué se relaciona con ganar: va junto a la fórmula, en Mejor jugador. */
function renderFormulaFinding() {
  $('#formula-panel').replaceChildren(findFormula() ?? el('p', { class: 'muted' }, 'Faltan partidos para evaluar la fórmula con estos filtros.'));
}

/** 1. Qué decide nuestros partidos. */
function findDecide() {
  const { games, rows, max } = findDecideData();
  const groupText = (points, n) => (n ? `${fmtNum(points, 2)} puntos por partido (${n} ${n === 1 ? 'partido' : 'partidos'})` : 'sin partidos');
  return fcard(
    'Estadísticas asociadas a los resultados',
    `Puntos por partido cuando el club supera al rival en cada dato y cuando queda por detrás, en ${games.length} partidos.`,
    el(
      'div',
      { class: 'find-rows' },
      rows.map((r) =>
        el(
          'div',
          { class: `find-row${r.clear ? '' : ' muted'}` },
          el('div', { class: 'fr-label' }, r.m.label, r.clear ? el('span', { class: 'badge find-clear' }, 'Diferencia clara') : null),
          el(
            'div',
            { class: 'fr-bars' },
            el('div', { class: 'fr-bar' }, el('i', { style: `width:${(100 * r.win) / max}%;background:var(--good)` }), el('span', {}, `Ventaja del club · ${groupText(r.win, r.nw)}`)),
            el('div', { class: 'fr-bar' }, el('i', { style: `width:${(100 * r.lose) / max}%;background:var(--loss)` }), el('span', {}, `Ventaja del rival · ${groupText(r.lose, r.nl)}`)),
          ),
        ),
      ),
    ),
    el('p', { class: 'muted small' }, 'En gris, la diferencia aún es incierta. * Estimación.'),
    el(
      'details',
      { class: 'small muted' },
      el('summary', {}, '¿Cómo se calcula?'),
      el(
        'p',
        {},
        'Solo cuentan partidos completos con datos del rival. Las cantidades se calculan por 90 min de juego de los jugadores de campo y las proporciones conservan su unidad. En datos como las pérdidas, un valor menor cuenta como ventaja. «Diferencia clara» exige al menos 5 partidos por grupo y una diferencia de al menos dos veces su margen de error.',
      ),
    ),
  );
}

function findWhenMore() {
  const data = findWhenMoreData();
  if (!data) return null;
  const { keep, nearly, tests } = data;
  // Una tarjeta por hallazgo.
  const card = (t, faint) => {
    const better = t.Y.good === 'high' ? t.b > 0 : t.b < 0;
    return el(
      'div',
      { class: `fw-card ${better ? 'fw-good' : 'fw-bad'}${faint ? ' fw-faint' : ''}` },
      el('div', { class: 'fw-who' }, playerCell(t.who)),
      el('div', { class: 'fw-when' }, `Cuando ${t.X.label}`, el('span', { class: 'muted small' }, ` (${t.X.unit})`)),
      el('div', { class: 'fw-effect' }, el('strong', {}, `${t.b >= 0 ? '+' : '−'}${fmtNum(Math.abs(t.b), 2)}`), el('span', {}, ` ${t.Y.label} por partido`)),
      el('div', { class: 'fw-foot muted small' }, `${better ? 'Asociado a mejores resultados' : 'Asociado a peores resultados'} · ± ${fmtNum(t.se, 2)} · ${t.n} PJ`),
    );
  };
  return fcard(
    'Resultados asociados a lo que hace cada jugador',
    'Cada jugador se compara consigo mismo para ver qué resultados acompañan a valores por encima de lo habitual.',
    el(
      'div',
      { class: 'fw-grid' },
      keep.map((t) => card(t, false)),
    ),
    nearly.length
      ? el(
          'details',
          { class: 'small fw-more' },
          el('summary', {}, `Pistas sin confirmar (${nearly.length})`),
          el(
            'div',
            { class: 'fw-grid' },
            nearly.map((t) => card(t, true)),
          ),
        )
      : null,
    el(
      'details',
      { class: 'small muted' },
      el('summary', {}, '¿Cómo se calcula?'),
      el(
        'p',
        {},
        `Se compara a cada jugador de campo consigo mismo con al menos ${FIND_MIN_PJ} partidos completos de 30 min o más con dato. El análisis tiene en cuenta la diferencia de nivel con el rival y cuántos jugadores tenía el club. Se probaron ${tests.length} combinaciones de jugador, dato y resultado. El filtro de Benjamini-Hochberg (${Math.round(FIND_FDR * 100)} %) reduce las coincidencias por azar. * indica una estimación.`,
      ),
    ),
  );
}

function findCombos() {
  let withPositions = prefs.load().combosWithPositions === true;
  const { expected } = lineupAnalysis(state.timeline).ctx;
  const body = el('tbody', {});
  const buttons = [false, true].map((option) =>
    el(
      'button',
      {
        type: 'button',
        'aria-pressed': String(option === withPositions),
        onclick: () => {
          if (withPositions === option) return;
          withPositions = option;
          prefs.save({ combosWithPositions: withPositions });
          buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(Boolean(i) === withPositions)));
          draw();
        },
      },
      option ? 'Con posiciones' : 'Sin posiciones',
    ),
  );
  const draw = () => {
    const { rows } = findCombosData(state.timeline, { withPositions, expected });
    body.replaceChildren(
      ...(rows.length
        ? rows.map((e) =>
            el(
              'tr',
              {},
              el(
                'td',
                { class: 'left wrap' },
                e.members.map(({ personId, name, position }, i) => [
                  i ? ' + ' : '',
                  el('span', { class: 'combo-member', style: `border-bottom:3px solid ${personColor(personId)}` }, name, withPositions ? ` (${outcomePosition(position)})` : ''),
                ]),
              ),
              el('td', {}, fmtNum(e.n)),
              el('td', {}, el('strong', {}, fmtNum(e.p / e.n, 2))),
              el('td', {}, `${fmtNum(e.gf / e.n, 1)} – ${fmtNum(e.ga / e.n, 1)}`),
              // Vuelve el nivel medio del rival, como contexto de la columna ajustada.
              el('td', {}, levelWithGap(e.sk / e.n, e.gap)),
              el('td', { class: e.summary.n < OUTCOME_MIN ? 'muted' : null }, outcomeMargin(e.summary)),
            ),
          )
        : [emptyRow(6, 'Ningún grupo alcanza el mínimo de partidos con estos filtros.')]),
    );
  };
  draw();
  return fcard(
    'Resultados por grupo de compañeros',
    `Cada grupo reúne a quienes jugaron al menos 60 min en los mismos partidos. Se muestran los grupos con ${FIND_COMBO_MIN} PJ o más, ordenados por puntos por partido.`,
    el('div', { class: 'segmented', role: 'group', 'aria-label': 'Cómo agrupar a los compañeros' }, buttons),
    el('p', { class: 'small muted' }, '«Frente a lo esperado» compara con lo que el club suele sacar ante rivales de ese nivel: 0 es lo normal.'),
    el(
      'details',
      { class: 'small muted fold' },
      el('summary', {}, '¿Cómo se lee?'),
      OUTCOME_READING,
      ` Al mirar muchas filas, alguna puede destacar por azar. Las cifras tenues tienen menos de ${OUTCOME_MIN} PJ y su margen es poco fiable.`,
    ),
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'data wrap-head combo-results' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ['Jugadores del grupo', 'PJ', 'Pts por partido', 'GF–GC por partido', 'Nivel medio del rival', 'Frente a lo esperado'].map((h) =>
              el(
                'th',
                {
                  scope: 'col',
                  title:
                    h === 'Frente a lo esperado'
                      ? 'Puntos por partido del grupo menos los que el club suele sacar con esa diferencia de nivel. 0 = lo esperado.'
                      : h === 'Nivel medio del rival'
                        ? 'Puntos de nivel que EA registró para los rivales de esos partidos. Entre paréntesis, la diferencia media con nuestro club.'
                        : null,
                },
                h,
              ),
            ),
          ),
        ),
        body,
      ),
    ),
  );
}

/** 4. Cómo está cambiando el equipo (por semana, de lunes a domingo, hora de Colombia). */
function findTrends() {
  return periodTable(findTrendsData());
}

function renderSeasonCompare() {
  const box = $('#club-seasons');
  if (!box) return;
  const MIN = SEASON_MIN_PJ;
  const { cols, players } = seasonBreakdown(findGames(), state.seasons, MIN);
  if (cols.length < 2) {
    box.replaceChildren(
      el(
        'p',
        { class: 'muted small pad' },
        cols.length
          ? 'Solo hay partidos de una temporada con estos filtros. Para comparar, elige un intervalo que incluya partidos de dos temporadas si están disponibles.'
          : 'Sin partidos en las temporadas registradas.',
      ),
    );
    return;
  }
  const cell = (c, f, dg) => (c.n >= MIN ? fmtNum(f(c), dg) : '—');
  const trend = (p, f) => {
    const v = p.s.filter((c) => c.n >= MIN).map(f);
    const d = v.at(-1) - v.at(-2);
    return el('td', { class: Math.abs(d) < 1e-9 ? 'muted' : d > 0 ? 'rot-good' : 'rot-bad' }, `${d >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(d), 2)}`);
  };
  const rating = (c) => c.r / c.n;
  const ga90 = (c) => (c.ga * 5400) / c.sec;
  box.replaceChildren(
    periodTable(cols),
    players.length
      ? el(
          'div',
          { class: 'table-wrap' },
          el(
            'table',
            { class: 'data wrap-head' },
            el(
              'thead',
              {},
              el(
                'tr',
                {},
                el('th', { scope: 'col', class: 'left' }, 'Jugador'),
                cols.map(([l]) => el('th', { scope: 'col' }, l, el('br'), el('span', { class: 'muted small' }, 'Calificación · Goles + asistencias por 90 min'))),
                el('th', { scope: 'col' }, 'Calif.'),
                el('th', { scope: 'col' }, 'Goles + asistencias por 90 min'),
              ),
            ),
            el(
              'tbody',
              {},
              players.map((p) =>
                el(
                  'tr',
                  {},
                  el('td', { class: 'left' }, p.name),
                  p.s.map((c) => el('td', {}, c.n >= MIN ? `${cell(c, rating, 2)} · ${cell(c, ga90, 2)}` : '—', el('br'), el('span', { class: 'muted small' }, `${c.n} PJ`))),
                  trend(p, rating),
                  trend(p, ga90),
                ),
              ),
            ),
          ),
        )
      : null,
    el(
      'p',
      { class: 'muted small pad' },
      `Jugadores con al menos ${MIN} partidos en dos temporadas o más. Las flechas comparan las dos temporadas más recientes en que cada jugador cumple el mínimo.`,
    ),
  );
}

/** Tabla de datos del equipo por período (semanas o temporadas): columnas [etiqueta, partidos]. */
function periodTable(periods) {
  const M = [
    { label: 'Puntos por partido', dg: 2, good: 'high', f: (gs) => gs.reduce((a, g) => a + (POINTS_OF[g.outcome] ?? 0), 0) / gs.length },
    { label: 'Goles recibidos por partido', dg: 1, good: 'low', f: (gs) => gs.reduce((a, g) => a + g.ga, 0) / gs.length },
    {
      label: 'Balones perdidos por 90 min*',
      dg: 1,
      good: 'low',
      f: (gs) => {
        const r = gs.flatMap((g) => g.rows).filter((t) => t.possession_lost_exp != null && t.position !== 'goalkeeper');
        return (r.reduce((a, t) => a + Number(t.possession_lost_exp), 0) * 5400) / r.reduce((a, t) => a + Number(t.seconds_played), 0);
      },
    },
    {
      label: 'Fuera de posición*',
      dg: 1,
      unit: ' %',
      good: 'low',
      f: (gs) => {
        const r = gs.flatMap((g) => g.rows).filter((t) => t.in_position_exp != null);
        const i = r.reduce((a, t) => a + Number(t.in_position_exp), 0),
          o = r.reduce((a, t) => a + Number(t.out_of_position_exp ?? 0), 0);
        return (100 * o) / (i + o);
      },
    },
    {
      label: 'Tiros desde el área*',
      dg: 0,
      unit: ' %',
      good: 'high',
      f: (gs) => {
        const r = gs.flatMap((g) => g.rows).filter((t) => t.box_shots_on_exp != null);
        const b = r.reduce((a, t) => a + Number(t.box_shots_on_exp) + Number(t.box_shots_off_exp ?? 0), 0),
          o = r.reduce((a, t) => a + Number(t.outside_shots_on_exp ?? 0) + Number(t.outside_shots_off_exp ?? 0), 0);
        return (100 * b) / (b + o);
      },
    },
    {
      label: 'Nivel medio del rival',
      dg: 0,
      good: null,
      f: (gs) => {
        const s = gs.filter((g) => Number.isFinite(g.sk));
        return s.reduce((a, g) => a + g.sk, 0) / s.length;
      },
    },
    {
      label: 'Diferencia media de nivel con el rival',
      dg: 0,
      signed: true,
      good: null,
      f: (gs) => {
        const s = gs.filter((g) => g.gap != null);
        return s.reduce((a, g) => a + g.gap, 0) / s.length;
      },
    },
  ];
  return el(
    'div',
    { class: 'table-wrap' },
    el(
      'table',
      { class: 'data wrap-head' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col', class: 'left' }, 'Dato'),
          periods.map(([l, gs]) => el('th', { scope: 'col' }, l, el('br'), el('span', { class: 'muted small' }, `${gs.length} PJ`))),
          el('th', { scope: 'col' }, 'Tendencia'),
        ),
      ),
      el(
        'tbody',
        {},
        M.map((m) => {
          const v = periods.map(([, gs]) => m.f(gs));
          const d = v.at(-1) - v[0];
          const good = m.good == null ? null : m.good === 'high' ? d > 0 : d < 0;
          return el(
            'tr',
            {},
            el('td', { class: 'left' }, m.label),
            v.map((x) => el('td', {}, Number.isFinite(x) ? `${m.signed ? fmtSigned(Math.round(x) || 0) : fmtNum(x, m.dg)}${m.unit ?? ''}` : '—')),
            el('td', { class: good == null ? 'muted' : good ? 'rot-good' : 'rot-bad' }, v.length < 2 ? '—' : `${d >= 0 ? '▲' : '▼'} ${good == null ? '' : good ? 'mejor' : 'peor'}`),
          );
        }),
      ),
    ),
  );
}

/** 5. Para la fórmula: qué tanto se relaciona cada dato con ganar (cada uno contra sí mismo). */
function findFormula() {
  const data = findFormulaData();
  if (!data) return null;
  const { rows, max } = data;
  return fcard(
    'Qué se relaciona con ganar',
    'Cada jugador comparado consigo mismo. Es una asociación: no demuestra la causa ni modifica el puntaje.',
    el(
      'div',
      { class: 'find-rows' },
      rows.map((r) => {
        return el(
          'div',
          { class: `find-row${r.clear ? '' : ' muted'}` },
          el(
            'div',
            { class: 'fr-label' },
            r.label,
            el('span', { class: 'muted small' }, ` · ${r.matches} PJ · ${r.players} jugadores`),
            r.clear ? el('span', { class: 'badge find-clear' }, '✓') : null,
          ),
          el(
            'div',
            { class: 'fr-divwrap' },
            el(
              'div',
              { class: 'fr-div' },
              el('i', { style: `left:${50 + (Math.min(0, r.b) / max) * 50}%;width:${(Math.abs(r.b) / max) * 50}%;background:${r.b >= 0 ? 'var(--good)' : 'var(--loss)'}` }),
            ),
            el('span', { class: 'fr-val' }, `${r.b >= 0 ? '+' : '−'}${fmtNum(Math.abs(r.b), 2)} ± ${fmtNum(r.se, 2)} pts`),
          ),
        );
      }),
    ),
    el('p', { class: 'muted small' }, 'Verde indica más puntos para el equipo y rojo, menos. Las barras tenues son señales sin confirmar. * Dato experimental.'),
    el(
      'details',
      { class: 'small muted' },
      el('summary', {}, '¿Cómo se calcula?'),
      el(
        'p',
        {},
        'El cambio corresponde a una desviación típica más en cada dato, teniendo en cuenta la diferencia de nivel con el rival y cuántos jugadores del club jugaron. ± muestra el error estándar. ✓ indica la misma dirección en ambas mitades.',
      ),
    ),
  );
}

// ===========================================================================
// "Valores en evaluación" en Mejor jugador. Cada tema de la revisión
// periódica con su valor actual (parámetro decidido), el dato que lo sustenta (calculado en vivo con
// los partidos del club y los filtros) y una alerta si los datos ya piden revisarlo. Nada medido se
// escribe a mano: si cambia un partido, cambia lo que se ve.
// ===========================================================================

// Se calcula al abrir la ficha para no retrasar el ranking.
function renderScaleEvaluation(topic, timeline, open) {
  const list = el('ul', { class: 'eval-ev small' });
  const details = el(
    'details',
    { class: 'eval-item eval-followup', open: open || null },
    el(
      'summary',
      { class: 'eval-head' },
      el('strong', {}, topic.title),
      el(
        'div',
        { class: 'muted small' },
        `En uso: ${bestScaleName} (dispersión mínima de ${BEST_MIN_SPREAD}). Las notas usan ${bestNotePerSdText} puntos por desviación. Comparamos mínimos de ${BEST_REFERENCE_SPREAD} y ${BEST_SCALE_A_SPREAD} para ver cuánto cambian las notas.`,
      ),
    ),
    list,
    el(
      'p',
      { class: 'muted small eval-ev' },
      'Esta ficha ordena por puntaje. Para el título también cuenta el empate técnico. La revisión sigue los cambios diarios, el orden de los primeros y cuántas notas llegan a 0 o 100.',
    ),
  );
  details.addEventListener('toggle', () => {
    if (!details.open || list.childElementCount) return;
    const matches = scaleReviewMatches(timeline);
    const { scale5, scaleA } = compareBestScales(matches);
    const missing = 'Muestra insuficiente';
    const evidence = new Map([scale5, scaleA].map((result) => [result, scaleEvidence(result)]));
    const line = (label, metric) => el('li', {}, `${label}: `, el('strong', {}, `${BEST_REFERENCE_SPREAD}: ${metric(scale5)} · A (${BEST_SCALE_A_SPREAD}): ${metric(scaleA)}`));
    const sameOrder = (result) => {
      const { reliability } = result;
      if (!evidence.get(result).halves || reliability.sameOrder == null) return missing;
      return reliability.sameOrder ? 'sí' : 'no';
    };
    const agreement = (result) => {
      const { correlation } = result.reliability;
      const sample = `${correlation.n} jugadores`;
      if (!evidence.get(result).halves) return `${missing} (${sample})`;
      return correlation.r == null ? `Sin variación suficiente (${sample})` : `${fmtNum(correlation.r, 2)} (${sample})`;
    };
    const movement = (result) => {
      const { movement } = result.stability;
      return evidence.get(result).movement ? `${fmtNum(movement.mean, 2)} puntos (${movement.n} comparaciones de jugadores)` : missing;
    };
    const changes = (result) => {
      const { changes, compared } = result.stability;
      return evidence.get(result).changes ? `${changes} de ${compared}` : missing;
    };
    const noteLimits = ({
      stability: {
        noteLimits: { low, high, total },
      },
    }) => (total ? `${low} en 0 y ${high} en 100 de ${total}` : missing);
    const lastRanking = ({ stability }) =>
      stability.days
        .at(-1)
        ?.ranking.map(({ name, total }) => `${name} (${fmtNum(total, 1)})`)
        .join(' · ') || missing;
    list.replaceChildren(
      el('li', {}, `Mismos partidos para ambas escalas (${matches.length} con los filtros actuales).`),
      el(
        'li',
        {},
        `Se necesitan al menos ${SCALE_MIN_HALF_MATCHES} partidos por mitad y ${SCALE_MIN_SHARED_PLAYERS} jugadores en ambas. Los cambios diarios requieren al menos ${SCALE_MIN_DAYS} días con partidos y ${SCALE_MIN_DAYS - 1} comparaciones entre días.`,
      ),
      line('Coincidencia de puntajes entre mitades (de −1 a 1). Cerca de 1, quienes puntúan alto en una mitad tienden a puntuar alto en la otra', agreement),
      line('Mismo orden en los primeros puestos de ambas mitades', sameOrder),
      line('Cambio medio del puntaje entre días con partidos (hasta 12 días)', movement),
      line('Cambios de líder entre días con un único líder', changes),
      line('Orden y puntajes al último día', lastRanking),
      line('Notas de criterio en los extremos al último día', noteLimits),
    );
  });
  return details;
}

function renderPendingEvaluations(topics) {
  const current = {
    supply: 'La precisión oficial de pase de los compañeros ajusta la Calificación del puntaje en cada posición con suficientes actuaciones válidas.',
    rivals: `La diferencia de nivel con el rival ajusta el aporte de cada partido hasta un ${fmtNum(100 * RIVAL_CAP)} % respecto al valor base (exponente ${fmtNum(RIVAL_ELASTICITY, 1)}).`,
    mvp: `peso base ${evalWeight('mvp')}, ajustado por dificultad y humanos`,
    impact: `peso base ${evalWeight('impact')}`,
    overlap: `G+A en Ataque: ${SUB.attack.find(({ label }) => label === 'G+A por 90 min')?.w ?? 0} de ${evalTotal(SUB.attack)}`,
    ballcare: evalSubWeights(SUB.ballcare),
  };
  return el(
    'details',
    { class: 'small muted eval-how eval-pending' },
    el('summary', {}, `Temas que se revisan fuera de esta página (${topics.length})`),
    el(
      'ul',
      { class: 'eval-ev' },
      topics.map(({ id, title, question }) => el('li', {}, el('strong', {}, title), el('div', {}, question), current[id] ? el('div', {}, `Hoy: ${current[id]}`) : null)),
    ),
  );
}

function jump(title, view, target) {
  return el(
    'button',
    {
      type: 'button',
      class: 'link-btn',
      onclick: async () => {
        await setView(view);
        const section = $(target) ?? $('#view-' + view);
        revealSection(section);
        const fold = section.closest('details');
        if (fold) fold.open = true;
        section.setAttribute('tabindex', '-1');
        section.focus({ preventScroll: true });
        section.scrollIntoView({ block: 'center' });
      },
    },
    title,
  );
}
function reviewCut() {
  const club = state.clubId;
  const line = el('p', { class: 'small muted' }, 'Corte de revisión no disponible.');
  fetch('./reviews.json?v=__V__')
    .then((res) => (res.ok ? res.json() : []))
    .then((cuts) => {
      const cut = cuts.find((c) => String(c.club) === String(club));
      if (!cut || !Number.isInteger(cut.number)) return;
      const next = cut.last + REVIEW_EVERY_MATCHES;
      line.replaceChildren(
        'Al publicar esta versión · ' + cut.count + ' partidos sin filtros · ',
        el(
          'a',
          { href: 'https://github.com/PinedaS/proclubs-stats/issues/' + cut.number, target: '_blank', rel: 'noopener noreferrer' },
          'Tarea ' + (cut.open ? 'abierta' : 'cerrada') + ' a los ' + cut.last + ' partidos',
        ),
        ' · ' + (cut.count >= next ? 'Umbral alcanzado en ' + next + ' PJ' : 'Próximo aviso a los ' + next + ' PJ (faltaban ' + (next - cut.count) + ')'),
      );
    })
    .catch(() => {});
  return line;
}
function renderBestEval() {
  const box = $('#best-eval');
  if (!box) return;
  const scaleOpen = Boolean(box.querySelector('.eval-followup[open]'));
  const evalById = new Map(evalItems().map((item) => [item.id, item]));
  const items = REVIEW_TOPICS.flatMap((topic) => {
    const item = evalById.get(topic.id);
    return item ? [{ ...topic, ...item }] : [];
  });
  const scaleTopic = REVIEW_TOPICS.find(({ id }) => id === 'scale');
  const pending = REVIEW_TOPICS.filter(({ id }) => id !== 'scale' && !evalById.has(id));
  const alerts = items.filter((i) => i.alert).length;
  const fitText = ({ fit, unit }) => {
    const sample = `${fit.matches} PJ · ${fit.players} jugadores`;
    return fit.b == null
      ? `Muestra insuficiente · ${sample}`
      : `${evalSign(fit.b)} ± ${fmtNum(fit.se, 2)} ${unit} · ${sample}${fit.status === 'insufficient' ? ' · Muestra insuficiente para confirmar' : ''}`;
  };
  box.replaceChildren(
    el(
      'details',
      { class: 'card best-review', open: alerts > 0 },
      el('summary', { class: 'card-head' }, 'Valores en evaluación · ' + REVIEW_TOPICS.length + ' temas · ' + alerts + ' alertas con estos filtros'),
      el(
        'div',
        { class: 'card-head' },
        el('p', { class: 'muted small' }, `La revisión completa abarca los ${REVIEW_TOPICS.length} temas cada ${REVIEW_EVERY_MATCHES} partidos nuevos del club.`),
        reviewCut(),
        el('h3', {}, 'Resultados con los filtros actuales'),
        el('p', { class: 'muted small' }, 'Se recalculan con los partidos que coinciden con tus filtros. Una alerta señala un tema que vale la pena revisar.'),
      ),
      el(
        'div',
        { class: 'eval-list' },
        scaleTopic ? renderScaleEvaluation(scaleTopic, state.timeline ?? [], scaleOpen) : null,
        items.map((i) =>
          el(
            'details',
            { class: `eval-item${i.alert ? ' eval-alert' : ''}`, open: i.alert ? true : null },
            el(
              'summary',
              { class: 'eval-head' },
              el('strong', {}, i.title),
              ' ',
              i.alert
                ? el('span', { class: 'eval-warn' }, '⚠ Revisar')
                : el('span', { class: 'eval-ok muted small' }, i.evidence.every((e) => e.fit.status === 'insufficient') ? 'Muestra insuficiente' : 'Sin sugerencia de cambio'),
            ),
            el('div', { class: 'muted small' }, 'En uso · ' + i.current),
            i.alert ? el('p', { class: 'eval-warn' }, '⚠ ', i.alert) : null,
            el(
              'ul',
              { class: 'eval-ev small' },
              i.evidence.map((e) =>
                el(
                  'li',
                  { class: e.fit?.clear ? null : 'muted' },
                  `${e.label}: `,
                  el('strong', {}, fitText(e)),
                  e.fit.clear ? el('span', { class: 'badge find-clear' }, 'Misma dirección en las dos mitades') : null,
                ),
              ),
            ),
          ),
        ),
      ),
      pending.length ? renderPendingEvaluations(pending) : null,
      el(
        'details',
        { class: 'small muted eval-how' },
        el('summary', {}, '¿Cómo se leen las mediciones?'),
        el('p', {}, 'En «Escala de las notas», ordenamos los partidos por fecha y los alternamos entre dos mitades. Menos variación diaria indica un puntaje más estable.'),
        el(
          'p',
          {},
          `En las demás fichas comparamos actuaciones del mismo jugador o resultados del equipo. Según el dato, tenemos en cuenta la diferencia de nivel con el rival y cuántos jugadores del club jugaron. En Ataque y Pase, cada resultado corresponde a una desviación típica más en el dato. Una alerta exige una señal clara en la misma dirección en dos tramos de al menos ${EVAL_MIN_MATCHES} partidos cada uno. Los datos con asterisco son experimentales.`,
        ),
        // #153: la regla de evidencia (#149) se comprueba en la revisión periódica, no aquí. Sin
        // nombrar otros clubes: "todos los partidos que mira la revisión".
        el(
          'p',
          {},
          'Una alerta o una señal que se repite en ambos tramos pide revisar el tema, no cambiarlo. Para cambiar la fórmula, la señal además tiene que confirmarse en la revisión periódica: que se repita entre revisiones, que aparezca con todos los partidos que mira la revisión (no solo con los que se ven aquí), con un motivo de fútbol creíble y sin que el resultado la explique al revés.',
        ),
      ),
    ),
  );
  const flag = $('#best-eval-alert');
  if (flag) flag.replaceChildren(alerts ? jump(`⚠ ${alerts} valor${alerts === 1 ? '' : 'es'} de la fórmula para revisar`, 'best', '#best-eval') : '');
}
