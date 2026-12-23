// Conteo temporal de vistas abiertas (migración 051): qué vistas se usan, sin saber quién.
// Al terminar se quitan este archivo, su casilla en la guía y countView de api.js.

/** Fin del conteo. La base tiene la misma fecha y es la que manda. */
export const VIEW_COUNT_UNTIL = Date.parse('2027-01-21T05:00:00Z');
/** Tiempo en pantalla para contar una vista: menos que eso suele ser ir de paso. */
export const VIEW_COUNT_DWELL_MS = 3000;
/** Solo cuenta el sitio publicado, no las pruebas ni las copias del proyecto. */
const COUNTED_HOST = 'pinedas.github.io';

/** Un navegador automático o que pide no ser rastreado no cuenta. */
export const countsHere = (host, nav) => host === COUNTED_HOST && !nav.webdriver && nav.doNotTrack !== '1' && !nav.globalPrivacyControl;

/**
 * Cuenta cada vista una vez por carga y club.
 * @param {{ send: (clubId: number, view: string) => Promise<unknown>, enabled: () => boolean, doc?: any, now?: () => number }} options
 */
export function createViewCounter({ send, enabled, doc = document, now = Date.now }) {
  const counted = new Set();
  let current = null;
  let timer;
  function start() {
    clearTimeout(timer);
    if (!current || doc.hidden) return;
    const { clubId, view } = current;
    const key = `${clubId}:${view}`;
    if (counted.has(key)) return;
    timer = setTimeout(() => {
      if (!enabled() || now() >= VIEW_COUNT_UNTIL) return;
      counted.add(key);
      // Si falla se pierde esa visita: nunca debe notarse en el dashboard.
      send(clubId, view).catch(() => {});
    }, VIEW_COUNT_DWELL_MS);
  }
  doc.addEventListener('visibilitychange', start);
  return {
    /** La vista terminó de dibujarse. */
    shown(clubId, view) {
      current = { clubId, view };
      start();
    },
    /** Empezó otra carga: lo que estaba en pantalla deja de contar. */
    left() {
      current = null;
      clearTimeout(timer);
    },
  };
}
