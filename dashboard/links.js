// Enlaces a un dato exacto del dashboard. Quien arma un enlace y quien lo abre usan este archivo.
//   dato=CLAVE&orden=asc|desc   ranking ordenado por ese dato
//   jugador=ID                  ficha de esa persona
//   partido=ID                  ese partido, abierto en Partidos
//   ultimos=N                   con los otros, solo los últimos N partidos
//   minimo=N                    con los otros, solo quien jugó al menos N partidos
const LINK_KEYS = ['dato', 'orden', 'jugador', 'partido', 'ultimos', 'minimo'];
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
    ultimos: wholeNumber(q.get('ultimos'), 100),
    minimo: wholeNumber(q.get('minimo'), 10_000),
  };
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
