// Nivel de nuestro club antes de cada partido. Lo usan api.js y tools/evaluate-formula.

/** La lectura de una captura termina poco después de guardar sus partidos. */
const READ_MARGIN_MS = 5 * 60 * 1000;

/**
 * Lecturas del nivel del club, de vieja a nueva: las fotos diarias y el nivel anotado al capturar
 * cada partido, que ya incluye su resultado. Por eso cada una cuenta desde que se leyó
 * (`captured_at` o `first_collected_at`), no desde la fecha del partido.
 */
export function clubSkillReadings(snapshots, matches) {
  return [...(snapshots ?? []).map((s) => [s.captured_at, s.skill_rating]), ...(matches ?? []).map((m) => [m.first_collected_at, m.club_skill_rating])]
    .map(([at, value]) => ({ at: Date.parse(at), value: value == null ? NaN : Number(value) }))
    .filter(({ at, value }) => Number.isFinite(at) && Number.isFinite(value))
    .sort((a, b) => a.at - b.at);
}

/** Última lectura `{ at, value }` anterior al partido; null si no hay: una posterior ya incluiría su resultado. */
export function clubSkillAt(readings, playedAt) {
  const limit = Date.parse(playedAt) - READ_MARGIN_MS;
  return readings.findLast(({ at }) => at <= limit) ?? null;
}
