// Refresco automático cuando el colector guarda partidos nuevos. Sin DOM: se prueba en
// dashboard/test/new-matches.test.mjs; app.js solo consulta y dibuja.

/** Cada cuánto se revisa si hay partidos nuevos (parámetro decidido, no medido). */
export const NEW_MATCHES_CHECK_MS = 60_000;

/**
 * `recent`: los últimos partidos guardados que ya tienen estadísticas.
 * @typedef {{ match_id: string | number, first_collected_at: string, recent?: Array<string | number> }} LatestRow
 * @typedef {{ clubId: number | null, key: string | null, recent?: Array<string | number> }} Known
 */

/**
 * Llave del último partido GUARDADO (no jugado): un partido viejo que se guarda tarde también
 * cuenta como nuevo. Empieza por la fecha ISO, así el orden de texto es el orden de tiempo.
 * @param {LatestRow | null} row
 */
export function latestKey(row) {
  return row ? `${row.first_collected_at}|${row.match_id}` : null;
}

/**
 * Referencia que queda tras una carga de datos COMPLETA. `latest` es undefined si la consulta
 * falló: entonces se conserva la anterior. Solo avanza en la primera carga de un club o cuando la
 * carga viene de un refresco que vació la caché (`fresh`); si no, los datos pueden venir de la
 * caché y avanzarla escondería un partido nuevo.
 * @param {Known | null} known
 * @param {number | null} clubId
 * @param {LatestRow | null | undefined} latest
 * @param {boolean} fresh
 * @returns {Known | null}
 */
export function nextKnown(known, clubId, latest, fresh) {
  if (latest === undefined) return known?.clubId === clubId ? known : null;
  if (known?.clubId === clubId && !fresh) return known;
  return { clubId, key: latestKey(latest), recent: latest?.recent ?? [] };
}

/**
 * Qué hacer al revisar:
 *  - 'none': nada nuevo, o no se puede saber todavía;
 *  - 'refresh': hay partidos nuevos, recargar y avisar;
 *  - 'notify': hay partidos nuevos pero la persona está en medio de algo, solo avisar;
 *  - 'resync': no había referencia del club (falló su consulta al cargar), recargar sin avisar.
 * @param {{
 *   known: Known | null,
 *   clubId: number | null,
 *   checkedClubId: number | null,
 *   latest: LatestRow | null | undefined,
 *   hidden: boolean,
 *   busy: boolean,
 * }} s
 */
export function decideNewMatches({ known, clubId, checkedClubId, latest, hidden, busy }) {
  // Pestaña en segundo plano: se revisa al volver (visibilitychange).
  if (hidden) return 'none';
  // La respuesta es de otro club: se cambió mientras llegaba.
  if (checkedClubId !== clubId) return 'none';
  // Consulta fallida: no hay nada que comparar.
  if (latest === undefined) return 'none';
  // Sin referencia del club que se ve: se recupera con una recarga silenciosa.
  if (!known || known.clubId !== clubId) return busy ? 'none' : 'resync';
  if (!latest) return 'none';
  const key = latestKey(latest);
  // Un partido guardado antes puede recibir sus estadísticas después que otro más reciente.
  const completed = (latest.recent ?? []).some((id) => !(known.recent ?? []).includes(id));
  if (known.key != null && /** @type {string} */ (key) <= known.key && !completed) return 'none';
  return busy ? 'notify' : 'refresh';
}
