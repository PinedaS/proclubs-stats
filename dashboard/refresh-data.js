/** @typedef {{types: string[], from: string | null, to: string | null, excludeIncomplete: boolean, clubId: number | null}} Filters */

/**
 * Suma el corte de "Últimos N" a la temporada o el rango de fechas.
 * @param {Filters} filters
 * @param {string | null} lastFrom
 */
export function withMatchCutoff(filters, lastFrom) {
  return lastFrom && (!filters.from || lastFrom > filters.from) ? { ...filters, from: lastFrom } : filters;
}

/**
 * Reúne una recarga sin escribir en el estado ni acceder a la interfaz.
 * @param {typeof import('./api.js')} api
 * @param {{base: Filters, lastN: number | null, photos: Map<number, string>, members: any[] | null}} previous
 * @param {() => boolean} isCurrent
 * @param {{rivals?: boolean}} [options] Con `rivals: false` no se leen los jugadores rivales y `oppPlayers` queda en undefined.
 */
export async function loadRefreshData(api, { base, lastN, photos: previousPhotos, members: previousMembers }, isCurrent, { rivals = true } = {}) {
  // Contadores de la temporada para traducir las divisiones del club y los rivales.
  await api.loadDivisionContext(base.clubId);
  if (!isCurrent()) return;

  // Si la consulta del corte falla, se sigue sin él; lastFailed lo avisa (null también es "hay menos de N").
  let lastFailed = false;
  const lastFrom =
    lastN && base.types.length
      ? await api.getNthLatestMatchDate(base, lastN).catch(() => {
          lastFailed = true;
          return null;
        })
      : null;
  if (!isCurrent()) return;
  const filters = withMatchCutoff(base, lastFrom);

  const [members, [ranking, records, relative, timeline, photos, oppPlayers]] = await Promise.all([
    api.getMembers(filters.clubId).catch(() => previousMembers ?? []),
    filters.types.length
      ? Promise.all([
          api.getPersonStats(filters),
          api.getPersonRecords(filters),
          api.getRelativeStats('position', filters),
          api.getRatingsTimeline(filters).then(
            (rows) => ({ rows, failed: false }),
            () => ({ rows: [], failed: true }),
          ),
          api.getPlayerPhotos().catch(() => new Map()),
          rivals ? api.getOpponentPlayers(filters).catch(() => null) : undefined,
        ])
      : [[], [], [], { rows: [], failed: false }, previousPhotos, []],
  ]);
  if (!isCurrent()) return;
  return { filters, lastFrom, lastFailed, ranking, records, relative, timeline: timeline.rows, timelineFailed: timeline.failed, photos, oppPlayers, members };
}
