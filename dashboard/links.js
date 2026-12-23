// Enlaces a un dato exacto del dashboard. Quien arma un enlace y quien lo abre usan este archivo.
//   dato=CLAVE&orden=asc|desc   ranking ordenado por ese dato
//   jugador=ID                  ficha de esa persona
//   partido=ID                  ese partido, abierto en Partidos
// La vista (view) y su sección (seccion) las escribe app.js según lo que esté abierto.
// Los filtros se quedan en la dirección, para recargar o compartir lo que se ve:
//   tipos=liga,playoff,amistoso solo esos tipos de partido ("ninguno" si no hay)
//   temporada=N                 esa temporada; sin ella, desde y hasta
//   desde, hasta=AAAA-MM-DD     fechas de Colombia, las dos incluidas
//   ultimos=N                   solo los últimos N partidos
//   minimo=N                    solo quien jugó al menos N partidos
//   abandonos=no                sin partidos abandonados
const LINK_KEYS = ['dato', 'orden', 'jugador', 'partido'];
const TYPE_NAMES = { leagueMatch: 'liga', playoffMatch: 'playoff', friendlyMatch: 'amistoso' };
const ALL_TYPES = Object.keys(TYPE_NAMES);
const NO_TYPES = 'ninguno';
/** Mayor mínimo de partidos por jugador que admiten el filtro y la dirección. */
export const MAX_MIN_MATCHES = 10_000;
export const DASHBOARD_URL = 'https://pinedas.github.io/proclubs-stats/';

const wholeNumber = (text, max) => {
  const n = /^\d+$/.test(text ?? '') ? Number(text) : 0;
  return n > 0 && n <= max ? n : null;
};

/** Destino pedido en la dirección. Lo que no se reconoce queda en null. */
export function readLink(search) {
  const q = new URLSearchParams(search);
  return {
    dato: q.get('dato'),
    dir: q.get('orden') === 'asc' ? 1 : -1,
    jugador: wholeNumber(q.get('jugador'), Number.MAX_SAFE_INTEGER),
    partido: q.get('partido'),
  };
}

const calendarDate = (text) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? '')) return '';
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) ? text : '';
};

function linkedTypes(text) {
  if (text === NO_TYPES) return [];
  const names = text?.split(',') ?? [];
  const types = ALL_TYPES.filter((type) => names.includes(TYPE_NAMES[type]));
  return types.length ? types : ALL_TYPES;
}

/**
 * Filtros generales de la vista. Los valores vacíos son los iniciales.
 * @typedef {{types: string[], seasonNo: number | null, from: string, to: string, lastN: number | null, minMatches: number, excludeIncomplete: boolean}} PageFilters
 */

/** @returns {PageFilters} Los de la dirección. Lo que no se reconoce queda en su valor inicial. */
export function readFilterLink(search) {
  const q = new URLSearchParams(search);
  const seasonNo = wholeNumber(q.get('temporada'), 1000);
  return {
    types: linkedTypes(q.get('tipos')),
    seasonNo,
    from: seasonNo ? '' : calendarDate(q.get('desde')),
    to: seasonNo ? '' : calendarDate(q.get('hasta')),
    lastN: wholeNumber(q.get('ultimos'), 100),
    minMatches: wholeNumber(q.get('minimo'), MAX_MIN_MATCHES) ?? 1,
    excludeIncomplete: q.get('abandonos') === 'no',
  };
}

/**
 * La misma dirección con esos filtros. Los que están en su valor inicial no se escriben.
 * @param {string} href
 * @param {PageFilters} filters
 */
export function withFilters(href, { types, seasonNo, from, to, lastN, minMatches, excludeIncomplete }) {
  const url = new URL(href);
  const values = {
    tipos: types.length < ALL_TYPES.length ? types.map((type) => TYPE_NAMES[type]).join() || NO_TYPES : null,
    temporada: seasonNo,
    desde: seasonNo ? null : from,
    hasta: seasonNo ? null : to,
    ultimos: lastN,
    minimo: minMatches > 1 ? minMatches : null,
    abandonos: excludeIncomplete ? 'no' : null,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, String(value));
    else url.searchParams.delete(key);
  }
  return url.href;
}

/** La misma dirección sin el destino: ya se abrió y no debe repetirse. */
export function withoutLink(href) {
  const url = new URL(href);
  for (const key of LINK_KEYS) url.searchParams.delete(key);
  return url.href;
}

/** @param {{club: number, view?: string, a?: number, b?: number, dato?: string, orden?: 'asc' | 'desc', jugador?: number, partido?: string, ultimos?: number | null, minimo?: number | null}} target */
export function dashboardLink(target) {
  const url = new URL(DASHBOARD_URL);
  for (const [key, value] of Object.entries(target)) if (value != null) url.searchParams.set(key, String(value));
  return url.href;
}
