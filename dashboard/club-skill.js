// Nivel de nuestro club en un partido (0.106.0, #288). Lo usan api.js y tools/evaluar-formula.

/**
 * Nivel del club antes de un partido según sus fotos (de vieja a nueva): la última anterior
 * al partido o, si es más viejo que todas, la primera. Es una aproximación: hay una foto por día.
 */
export function clubSkillAt(snapshots, playedAt) {
  const at = Date.parse(playedAt);
  let best = null;
  for (const s of snapshots ?? []) {
    if (s.skill_rating == null) continue;
    if (best != null && Date.parse(s.captured_at) >= at) break;
    best = Number(s.skill_rating);
  }
  return best;
}
