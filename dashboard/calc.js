// Cálculos del dashboard sin DOM: fórmula de Mejor jugador, regresiones, alineación,
// "Con el balón" y temporadas. Se trasladaron tal cual desde app.js para poder probarlos con
// datos fijos (dashboard/test/). No importa nada: así Node lo carga directo en las pruebas.
// app.js le pasa su estado con setState(state); las pruebas, uno armado a mano.

/** Estado del dashboard (filtros, línea de tiempo, miembros…), compartido con app.js. */
let state = {};
/** @param {any} s */
export function setState(s) {
  state = s;
}

export const fmtCache = new Map();
export function fmtNum(value, digits = 0) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '—';
  if (!fmtCache.has(digits)) {
    fmtCache.set(digits, new Intl.NumberFormat('es-CO', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return fmtCache.get(digits).format(Number(value));
}
// ---------------------------------------------------------------------------
// Nivel del rival frente al nuestro
// Nuestro nivel cambia en la temporada: un mismo rival puede ser superior al principio e
// inferior un mes después. Por eso la fuerza del rival es la diferencia de ese partido.
// ---------------------------------------------------------------------------

/** Hasta esta diferencia, en puntos de nivel, el rival es parejo. */
export const RIVAL_EVEN_GAP = 75;
export const RIVAL_GROUPS = ['Rival superior', 'Rival parejo', 'Rival inferior'];

/** Nivel del rival menos el nuestro en ese partido; null si falta alguno. Positivo = rival superior. */
export function skillGap(t) {
  if (t?.opponent_skill_rating == null || t.club_skill_rating == null) return null;
  const gap = Number(t.opponent_skill_rating) - Number(t.club_skill_rating);
  return Number.isFinite(gap) ? gap : null;
}

/** Grupo del rival según la diferencia de nivel (RIVAL_GROUPS), o null sin dato. */
export function rivalGroup(t) {
  const gap = skillGap(t);
  if (gap == null) return null;
  return RIVAL_GROUPS[gap > RIVAL_EVEN_GAP ? 0 : gap < -RIVAL_EVEN_GAP ? 2 : 1];
}

export const POS_SHORT = { forward: 'DEL', midfielder: 'MED', defender: 'DEF', goalkeeper: 'ARQ' };

// ---------------------------------------------------------------------------
// Por posición: rendimiento relativo al promedio del club en cada posición/arquetipo
// ---------------------------------------------------------------------------

/**
 * archetypeid -> nombre (FC 27). Los NOMBRES son los oficiales de EA en español de
 * Latinoamérica (nota de EA del 19-oct-2026, "Actualización de arquetipos", versión es-MX;
 * aquí sin la "/a"). EA solo manda el número: la relación número -> arquetipo es de la
 * comunidad (Interactive-63/eafc-pro-clubs-api-research, issue #5), no oficial.
 * how: 'game' verificado con el juego por nosotros (11 = Mago);
 * 'player' confirmado por jugadores de la comunidad; 'elimination' por descarte (EA confirma
 * 13 arquetipos: 2 arqueros, y el 1 y el 4 son el único nombre que queda para su posición);
 * 'stats' (sure=false) deducido por estadísticas.
 * Revisado contra el issue #5 el 2026-11-30. Con nuestros datos: 4, 5, 8 y 12 cuadran.
 * 2026-12-14: el dueño confirmó en el juego que el 9 es Creador; el 7, el único nombre que
 * quedaba (podían estar cruzados), es Reciclador por descarte.
 */
export const ARCHETYPES = {
  1: { name: 'Paragoles', en: 'Shot Stopper', sure: true, how: 'elimination' },
  2: { name: 'Portero líbero', en: 'Sweeper Keeper', sure: true, how: 'player' },
  3: { name: 'Precursor', en: 'Progressor', sure: true, how: 'player' },
  4: { name: 'Jefe', en: 'Boss', sure: true, how: 'elimination' },
  5: { name: 'Disruptor', en: 'Disruptor', sure: true, how: 'player' },
  6: { name: 'Acechador', en: 'Marauder', sure: true, how: 'player' },
  7: { name: 'Reciclador', en: 'Recycler', sure: true, how: 'elimination' },
  8: { name: 'Maestro', en: 'Maestro', sure: true, how: 'player' },
  9: { name: 'Creador', en: 'Creator', sure: true, how: 'game' },
  10: { name: 'Chispa', en: 'Spark', sure: true, how: 'player' },
  11: { name: 'Mago', en: 'Magician', sure: true, how: 'game' },
  12: { name: 'Rematador', en: 'Finisher', sure: true, how: 'player' },
  13: { name: 'Objetivo', en: 'Target', sure: true, how: 'player' },
};

/** Nombre del arquetipo; con "?" si la comunidad lo dedujo sin confirmarlo. */
export function archetypeName(id) {
  const a = ARCHETYPES[id];
  if (!a) return 'Arquetipo sin identificar';
  return a.sure ? a.name : `${a.name}?`;
}
export const ROTATION_FORMULA_TEXT = {
  attack: 'Cambiar de posición no da una compensación en ataque.',
  none: 'No se ajusta en la fórmula.',
  ballcare: 'La fórmula mantiene las tasas de este criterio al rotar.',
};

/**
 * Cuánto baja
 * la calificación al jugar fuera de la posición principal, calculado con los partidos que recibe
 * (los del club con los filtros): cada jugador contra sí mismo, con la diferencia de nivel y los humanos.
 * La fórmula divide por factor = 1 + baja ÷ calificación media, entre ×0,85 y ×1 (rotar nunca
 * suma), y sin ajuste con menos de ROTATION_FX_MIN_OFF partidos fuera de posición.
 */
export const ROTATION_FACTOR_MIN = 0.85;
/**
 * `kind`: 'position' = fuera de la posición principal; 'archetype' = en su posición
 * principal, pero con otro arquetipo que el habitual ahí (el de más minutos). Si cambia de
 * posición, cuenta como rotar de posición (el arquetipo casi siempre cambia con ella).
 */
export const ROTATION_KINDS = {
  position: { off: 'fuera de su posición', offShort: 'Fuera de su posición', home: 'en su posición principal', what: 'jugar fuera de su posición principal', tab: 'Cambiar de posición' },
  archetype: {
    off: 'con otro arquetipo',
    offShort: 'Con otro arquetipo',
    home: 'con su arquetipo habitual (en su posición principal)',
    what: 'cambiar de arquetipo sin cambiar de posición',
    tab: 'Cambiar de arquetipo',
  },
};
/**
 * * el descuento cuenta según cuántas PERSONAS rotan (con 3+ partidos fuera de lo habitual),
 * personas ÷ (personas + 1), como la referencia de pocas personas: con una sola, la mitad. Así
 * quien rota solo nunca queda sin compensar, pero tampoco se le compensa con su propia baja entera.
 */
export const ROTATION_PEOPLE_MIN_OFF = 3;
export const ROTATION_ATTACK_MIN = 0.5; // un dato de ataque vale como mucho el doble fuera de su posición
/** Partidos de campo de 30+ min sin abandonos, con su posición principal y su arquetipo habitual. */
export function rotationBase(timeline) {
  const base = (timeline ?? []).filter((t) => !t.incomplete && Number(t.seconds_played ?? 0) >= 1800 && t.position && t.position !== 'goalkeeper' && skillGap(t) != null);
  return { base, ...mainPositionAndArchetype(base) };
}
export function rotationPeople(timeline, kind = 'position') {
  const { base, mainPos, mainArch } = rotationBase(timeline);
  const isOff = kind === 'archetype' ? (t) => isArchRotated(t, mainPos, mainArch) : (t) => t.position !== mainPos.get(t.person_id);
  const c = new Map();
  for (const t of base) if (isOff(t)) c.set(t.person_id, (c.get(t.person_id) ?? 0) + 1);
  return [...c.values()].filter((v) => v >= ROTATION_PEOPLE_MIN_OFF).length;
}
// Con menos de una persona con 3+ partidos fuera (rotaciones sueltas), cuenta como una: la mitad.
export const rotationTrust = (people) => Math.max(1, people) / (Math.max(1, people) + 1);
export const rotationTrustText = (people) =>
  people <= 1
    ? `Se aplica el 50 % del ajuste. ${people === 1 ? 'Una persona rotó en al menos tres partidos.' : 'Nadie rotó en al menos tres partidos.'}`
    : `Se aplica el ${fmtNum(100 * rotationTrust(people), 0)} % del ajuste. ${people} jugadores rotaron en al menos tres partidos.`;
export function rotationRatingCost(timeline, kind = 'position') {
  const res = rotationEffectsLive(null, timeline, true, kind);
  const r = /** @type {any} */ (res.rows?.[0]);
  const people = rotationPeople(timeline, kind),
    trust = rotationTrust(people);
  if (!r || r.b == null) return { factor: 1, off: res.off, n: res.n, b: null, se: null, pct: null, people, trust };
  const pct = r.b / r.mean;
  return { factor: Math.min(1, Math.max(ROTATION_FACTOR_MIN, 1 + pct * trust)), off: res.off, n: res.n, b: r.b, se: r.se, pct, people, trust };
}

/**
 * Factor de cada dato de Ataque (SUB.attack) en los minutos fuera de la posición
 * principal. Solo si la baja del equipo es clara (|b| ≥ 2 errores típicos) y va en contra;
 * factor = 1 + baja ÷ índice medio en la posición principal × confianza por personas, ≥ ×0,5.
 * Defensa y pase no se ajustan (con nuestros datos, rotar no les cambia nada claro).
 */
export function rotationAttackFactors(timeline) {
  const out = new Map();
  const { base, mainPos } = rotationBase(timeline);
  const off = base.filter((t) => t.position !== mainPos.get(t.person_id)).length;
  if (off < ROTATION_FX_MIN_OFF || base.length - off < ROTATION_FX_MIN_OFF) return out;
  const trust = rotationTrust(rotationPeople(timeline));
  for (const spec of SUB.attack) {
    const val = (t) => {
      if (spec.ok && !spec.ok(t)) return null;
      const nn = spec.num(t);
      if (spec.kind === 'p90') return (nn * 5400) / Number(t.seconds_played);
      const d = spec.den(t);
      return d > 0 ? nn / d : null;
    };
    const vals = base.map((t) => ({ t, v: val(t) })).filter((x) => x.v != null && Number.isFinite(x.v));
    const sums = new Map();
    for (const { t, v } of vals) {
      const a = sums.get(t.position) ?? { s: 0, n: 0, per: new Map() };
      a.s += v;
      a.n++;
      const pp = a.per.get(t.person_id) ?? { s: 0, n: 0 };
      pp.s += v;
      pp.n++;
      a.per.set(t.person_id, pp);
      sums.set(t.position, a);
    }
    const data = vals
      .map(({ t, v }) => {
        const a = sums.get(t.position),
          me = a.per.get(t.person_id);
        const others = a.n - me.n ? (a.s - me.s) / (a.n - me.n) : null;
        if (!(others > 0)) return null;
        return { y: (100 * v) / others, off: t.position !== mainPos.get(t.person_id) ? 1 : 0, sk: skillGap(t) / 100, own: Number(t.team_size) || 0, g: t.person_id };
      })
      .filter(Boolean);
    const fit = olsFE(data, 'y', ['off', 'sk', 'own'], (r) => r.g);
    if (!fit) continue;
    const home = data.filter((r) => !r.off),
      mean = home.reduce((a, r) => a + r.y, 0) / (home.length || 1);
    const cost = spec.low ? fit.b > 0 : fit.b < 0;
    if (!cost || Math.abs(fit.b) < 2 * fit.se || !(mean > 0)) continue;
    const f = spec.low ? Math.min(1 / ROTATION_ATTACK_MIN, 1 + (fit.b / mean) * trust) : Math.max(ROTATION_ATTACK_MIN, 1 + (fit.b / mean) * trust);
    out.set(spec, { f, b: fit.b, se: fit.se, label: spec.label });
  }
  return out;
}

/**
 * La misma medición, en vivo, con los partidos del club y los filtros
 * de arriba, para todo el equipo o para un jugador. Equipo: cada jugador contra sí mismo (efecto
 * fijo por persona); jugador: solo sus partidos. Siempre con la diferencia de nivel y los humanos.
 * Dato del partido ÷ promedio de los DEMÁS del club en esa posición (como compara la fórmula).
 */
export const ROTATION_FX_MIN_OFF = 5; // partidos fuera de su posición (equipo)
export const ROTATION_FX_MIN_OFF_PLAYER = 3; // y del jugador elegido
export const rp90 = (k) => (t) => (Number(t[k] ?? NaN) * 5400) / Number(t.seconds_played);
export const rratio = (a, b) => (t) => {
  const d = b(t);
  return d > 0 ? a(t) / d : null;
};
export const rn = (k) => (t) => (t[k] == null ? NaN : Number(t[k]));
export const ROTATION_METRICS = [
  { part: 'Calificación', item: 'Calificación de EA', f: rn('rating'), rating: true },
  { part: 'Ataque', item: 'Goles + asistencias por 90 min', f: (t) => ((Number(t.goals ?? 0) + Number(t.assists ?? 0)) * 5400) / Number(t.seconds_played), formula: ROTATION_FORMULA_TEXT.attack },
  { part: 'Ataque', item: 'Tiros por 90 min', f: rp90('shots') },
  { part: 'Ataque', item: 'Regates por 90 min*', f: rp90('dribbles_exp') },
  { part: 'Ataque', item: 'Conducciones por 90 min*', f: rp90('carries_exp') },
  { part: 'Ataque', item: 'Rivales superados por 90 min*', f: rp90('beats_exp') },
  { part: 'Ataque', item: 'Faltas recibidas por 90 min*', f: rp90('fouls_won_exp') },
  { part: 'Defensa', item: 'Entradas ganadas por 90 min', f: rp90('tackles_made'), formula: ROTATION_FORMULA_TEXT.none },
  { part: 'Defensa', item: '% de entradas ganadas', f: rratio(rn('tackles_made'), rn('tackle_attempts')) },
  { part: 'Defensa', item: 'Intercepciones por 90 min*', f: rp90('interceptions_exp') },
  { part: 'Defensa', item: 'Recuperaciones por 90 min*', f: rp90('possession_won_exp') },
  { part: 'Defensa', item: 'Duelos aéreos ganados por 90 min*', f: rp90('aerial_duels_won_exp') },
  { part: 'Pase', item: 'Precisión de pase', f: rratio(rn('passes_made'), rn('pass_attempts')), formula: ROTATION_FORMULA_TEXT.none },
  { part: 'Pase', item: 'Pases por 90 min', f: rp90('passes_made') },
  { part: 'Pase', item: 'Filtrados por 90 min*', f: rp90('through_passes_exp') },
  {
    part: 'Cuida el balón*',
    item: 'Pérdidas por toque*',
    f: rratio(rn('possession_lost_exp'), (t) => Number(t.passes_made ?? 0) + Number(t.carries_exp ?? NaN)),
    low: true,
    formula: ROTATION_FORMULA_TEXT.ballcare,
  },
  {
    part: 'Cuida el balón*',
    item: 'Amarra y la pierde por toque*',
    f: rratio(rn('fb_use_the_ball_exp'), (t) => Number(t.passes_made ?? 0) + Number(t.carries_exp ?? NaN)),
    low: true,
  },
];

/**
 * Mínimos cuadrados con efecto fijo por grupo (gk) o con constante (un solo grupo).
 * Con clusterOf, agrupa los residuos para calcular el error típico.
 * @param {(row: any) => any} [clusterOf]
 */
export function olsFE(rows, y, xs, gk, clusterOf) {
  const groups = new Map();
  for (const r of rows) {
    const k = gk(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const Y = [],
    X = [],
    clusters = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const my = g.reduce((a, r) => a + r[y], 0) / g.length;
    const mx = xs.map((k) => g.reduce((a, r) => a + r[k], 0) / g.length);
    for (const r of g) {
      Y.push(r[y] - my);
      if (clusterOf) clusters.push(clusterOf(r));
      X.push(xs.map((k, i) => r[k] - mx[i]));
    }
  }
  // Se quitan los controles que no varían (por ejemplo, siempre con los mismos humanos).
  const keep = xs.map((_, i) => X.some((x) => Math.abs(x[i]) > 1e-9));
  if (!keep[0]) return null;
  const idx = xs.map((_, i) => i).filter((i) => keep[i]);
  const p = idx.length,
    n = Y.length,
    df = n - p - groups.size;
  if (df < 3) return null;
  const A = idx.map((i) => idx.map((j) => X.reduce((a, x) => a + x[i] * x[j], 0)));
  const bY = idx.map((i) => X.reduce((a, x, t) => a + x[i] * Y[t], 0));
  const M = A.map((r, i) => [...r, ...A.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < p; i++) {
    let q = i;
    for (let k = i + 1; k < p; k++) if (Math.abs(M[k][i]) > Math.abs(M[q][i])) q = k;
    [M[i], M[q]] = [M[q], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    const d = M[i][i];
    for (let j = 0; j < 2 * p; j++) M[i][j] /= d;
    for (let k = 0; k < p; k++)
      if (k !== i) {
        const f = M[k][i];
        for (let j = 0; j < 2 * p; j++) M[k][j] -= f * M[i][j];
      }
  }
  const inv = M.map((r) => r.slice(p));
  const b = inv.map((r) => r.reduce((a, v, j) => a + v * bY[j], 0));
  const residuals = Y.map((yv, t) => yv - idx.reduce((s, i, j) => s + X[t][i] * b[j], 0));
  if (clusterOf) {
    const scores = new Map();
    for (const [i, cluster] of clusters.entries()) {
      const influence = idx.reduce((sum, col, j) => sum + X[i][col] * inv[0][j], 0);
      scores.set(cluster, (scores.get(cluster) ?? 0) + influence * residuals[i]);
    }
    const g = scores.size;
    if (g < 2) return null;
    const variance = [...scores.values()].reduce((sum, score) => sum + score ** 2, 0);
    return { b: b[0], se: Math.sqrt(variance * (g / (g - 1)) * ((n - 1) / df)), n };
  }
  const sse = residuals.reduce((sum, residual) => sum + residual ** 2, 0);
  return { b: b[0], se: Math.sqrt((sse / df) * inv[0][0]), n };
}

/**
 * Filas de "Qué cambia al rotar" calculadas con los partidos recibidos (por defecto state.timeline;
 * personId null = todo el equipo). ratingOnly: solo la calificación (lo que usa la fórmula).
 */
/** Posición principal de cada persona y, en ella, su arquetipo habitual (los de más minutos). */
export function mainPositionAndArchetype(list) {
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const pos = new Map(),
    arch = new Map();
  for (const t of list) {
    const s = pos.get(t.person_id) ?? {};
    s[t.position] = (s[t.position] ?? 0) + Number(t.seconds_played ?? 0);
    pos.set(t.person_id, s);
  }
  const mainPos = new Map([...pos].map(([id, s]) => [id, top(s)]));
  for (const t of list) {
    if (t.position !== mainPos.get(t.person_id) || t.archetype_id == null) continue;
    const s = arch.get(t.person_id) ?? {};
    s[t.archetype_id] = (s[t.archetype_id] ?? 0) + Number(t.seconds_played ?? 0);
    arch.set(t.person_id, s);
  }
  return { mainPos, mainArch: new Map([...arch].map(([id, s]) => [id, top(s)])) };
}
/** ¿Este partido cuenta como "con otro arquetipo"? (en su posición principal y con otro arquetipo). */
export const isArchRotated = (t, mainPos, mainArch) =>
  t.position === mainPos.get(t.person_id) && t.archetype_id != null && mainArch.get(t.person_id) != null && String(t.archetype_id) !== String(mainArch.get(t.person_id));

export function rotationEffectsLive(personId, timeline = state.timeline, ratingOnly = false, kind = 'position') {
  let base = (timeline ?? []).filter((t) => !t.incomplete && Number(t.seconds_played ?? 0) >= 1800 && t.position && t.position !== 'goalkeeper' && skillGap(t) != null);
  const { mainPos, mainArch } = mainPositionAndArchetype(base);
  // Arquetipo: solo los partidos en su posición principal (fuera de ella ya es rotar de posición).
  if (kind === 'archetype') base = base.filter((t) => t.position === mainPos.get(t.person_id) && t.archetype_id != null);
  const isOff = kind === 'archetype' ? (t) => isArchRotated(t, mainPos, mainArch) : (t) => t.position !== mainPos.get(t.person_id);
  const mine = personId == null ? base : base.filter((t) => t.person_id === personId);
  const off = mine.filter(isOff).length;
  const minOff = personId == null ? ROTATION_FX_MIN_OFF : ROTATION_FX_MIN_OFF_PLAYER;
  if (off < minOff || mine.length - off < minOff) return { off, n: mine.length, rows: null, minOff };
  const rows = (ratingOnly ? ROTATION_METRICS.slice(0, 1) : ROTATION_METRICS).map((m) => {
    const vals = base.map((t) => ({ t, v: m.f(t) })).filter((x) => x.v != null && Number.isFinite(x.v));
    const sums = new Map(); // posición → { s, n } y por persona, para el promedio de los DEMÁS
    for (const { t, v } of vals) {
      const k = t.position,
        a = sums.get(k) ?? { s: 0, n: 0, per: new Map() };
      a.s += v;
      a.n++;
      const pp = a.per.get(t.person_id) ?? { s: 0, n: 0 };
      pp.s += v;
      pp.n++;
      a.per.set(t.person_id, pp);
      sums.set(k, a);
    }
    const data = vals
      .filter(({ t }) => personId == null || t.person_id === personId)
      .map(({ t, v }) => {
        const a = sums.get(t.position),
          me = a.per.get(t.person_id);
        const others = a.n - me.n ? (a.s - me.s) / (a.n - me.n) : null;
        if (!m.rating && !(others > 0)) return null;
        return { y: m.rating ? v : (100 * v) / others, off: isOff(t) ? 1 : 0, sk: skillGap(t) / 100, own: Number(t.team_size) || 0, g: personId == null ? t.person_id : 0 };
      })
      .filter(Boolean);
    const fit = olsFE(data, 'y', ['off', 'sk', 'own'], (r) => r.g);
    if (!fit) return { ...m, value: '—', effect: null, note: 'sin datos suficientes' };
    const clear = Math.abs(fit.b) >= 2 * fit.se;
    const better = m.low ? fit.b < 0 : fit.b > 0;
    const meanRating = m.rating ? data.reduce((a, r) => a + r.y, 0) / data.length : null;
    const sign = (v, d) => `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), d)}`;
    const value = m.rating
      ? `${sign(fit.b, 2)} ± ${fmtNum(fit.se, 2)} de calificación (≈ ${sign((100 * fit.b) / meanRating, 1)} %)`
      : `${sign(fit.b, 0)} ± ${fmtNum(fit.se, 0)}${m.low && clear && fit.b > 0 ? ' (la pierde más)' : ''}`;
    // La calificación es la única que ajusta la fórmula: su texto dice con qué factor, calculado aquí mismo.
    let formula = m.formula;
    if (kind === 'archetype' && formula && (m.part === 'Ataque' || m.part === 'Defensa'))
      formula = 'No se ajusta aquí: ataque y defensa ya pesan según el arquetipo de cada partido (ofensivo, equilibrado o defensivo).';
    if (m.rating && kind === 'archetype') {
      const people = rotationPeople(timeline, kind),
        trust = rotationTrust(people);
      const f = Math.min(1, Math.max(ROTATION_FACTOR_MIN, 1 + (fit.b / meanRating) * trust));
      const K = ROTATION_KINDS[kind];
      formula =
        personId == null
          ? f < 1
            ? `Se compensa parte de la bajada observada en el equipo. En los minutos ${K.off}, la calificación se divide por ${fmtNum(f, 3)}. ${rotationTrustText(people)}`
            : `Con estos partidos, la calificación conserva su valor al rotar.`
          : `El ajuste de la calificación usa el cambio observado en «Todo el equipo».`;
    }
    if (kind === 'position' && (m.rating || m.formula === ROTATION_FORMULA_TEXT.attack)) formula = 'Cambiar de posición no modifica la calificación ni los datos de ataque.';
    // Sin llegar a "claro", si pasa de una vez su margen se dice hacia
    // dónde va y que faltan partidos para confirmarlo (las dos cosas a la vez).
    const lean = !clear && Math.abs(fit.b) >= fit.se ? (better ? 'good' : 'bad') : null;
    return { ...m, value, formula, b: fit.b, se: fit.se, mean: meanRating, effect: clear ? (better ? 'good' : 'bad') : null, lean };
  });
  return { off, n: mine.length, rows, minOff };
}

// ---------------------------------------------------------------------------
// "Con el balón". Distingue a quien retiene mucho y genera
// poco de quien retiene y le sirve al equipo. Fuera de la fórmula del mejor jugador.
// Medido el 2026-11-25: quienes más retienen también son los que
// más peligro generan por toque; nadie quedaba en "amarra sin generar".
// ---------------------------------------------------------------------------

export const PROFILE_MIN = 5; // Actuaciones propias y de referencia para un índice por posición.
export const ballTouches = (t) => Number(t.passes_made ?? 0) + Number(t.carries_exp ?? 0);
export const ballDanger = (t) =>
  Number(t.shots ?? 0) + 2 * Number(t.goals ?? 0) + 2 * Number(t.assists ?? 0) + Number(t.through_passes_exp ?? 0) + Number(t.beats_exp ?? 0) + Number(t.second_assists_exp ?? 0);

const ballCreation = (t) => (t.through_passes_exp == null || t.beats_exp == null ? null : Number(t.through_passes_exp) + Number(t.beats_exp));

const rateExposure = () => ({ num: 0, den: 0, n: 0 });
function addRateExposure(exposure, num, den) {
  if (num == null || !(den > 0)) return;
  exposure.num += Number(num);
  exposure.den += den;
  exposure.n++;
}

function compareRates(own, group, minDen = 0) {
  const refN = group.n - own.n;
  const refDen = group.den - own.den;
  const actual = own.den > 0 ? own.num / own.den : null;
  const reference = refDen > 0 ? (group.num - own.num) / refDen : null;
  const index = own.n >= PROFILE_MIN && refN >= PROFILE_MIN && own.den >= minDen && refDen >= minDen && actual != null && reference > 0 ? (100 * actual) / reference : null;
  return { actual, reference, n: own.n, refN, index };
}

/**
 * ref: 'all' (v2.45, por defecto) = el promedio de la posición incluye a los humanos rivales
 * (sin identificar, migración 026): "un jugador de nuestro nivel", porque el juego nos empareja
 * por nivel. 'team' = solo los compañeros de club (como hasta la v2.44).
 */
export function ballUseData(timeline, rivals = [], ref = 'all', by = 'position') {
  // Agrupar por arquetipo en vez de posición. Los rivales
  // traen su arquetipo desde la migración 034; sin él, solo cuentan por posición.
  const gk = by === 'archetype' ? (t) => (t.archetype_id == null ? null : `a${t.archetype_id}`) : (t) => t.position;
  const valid = (t) => Number(t.seconds_played) >= 2700 && t.carries_exp != null && ['forward', 'midfielder'].includes(t.position) && gk(t) != null;
  const rows = timeline.filter((t) => !t.incomplete && valid(t));
  const acc = () => ({
    horizontal: rateExposure(),
    danger: rateExposure(),
    creation: rateExposure(),
    loss: rateExposure(),
    worse: rateExposure(),
    tch: 0,
    m90: 0,
    list: [],
  });
  const add = (a, t) => {
    const touches = ballTouches(t);
    // La tasa horizontal divide los totales. También cuenta las conducciones en partidos sin pases completados.
    a.horizontal.num += Number(t.carries_exp);
    a.horizontal.den += Number(t.passes_made ?? 0);
    a.horizontal.n++;
    addRateExposure(a.danger, ballDanger(t), touches);
    addRateExposure(a.creation, ballCreation(t), touches);
    addRateExposure(a.loss, t.possession_lost_exp, touches);
    addRateExposure(a.worse, t.should_have_passed_exp, Number(t.pass_attempts));
    a.tch += touches;
    a.m90 += Number(t.seconds_played) / 5400;
    a.list.push(t);
  };
  const per = new Map(),
    pos = new Map();
  // Con arquetipo, la posición de cada punto es la de más partidos con ese arquetipo.
  const posCount = new Map();
  for (const t of rows) {
    const k = `${t.person_id}|${gk(t)}`;
    if (!per.has(k)) per.set(k, { ...acc(), id: t.person_id, name: t.person_name, position: t.position, group: gk(t), arch: t.archetype_id });
    add(per.get(k), t);
    const pc = posCount.get(k) ?? {};
    pc[t.position] = (pc[t.position] ?? 0) + 1;
    posCount.set(k, pc);
    if (!pos.has(gk(t))) pos.set(gk(t), acc());
    add(pos.get(gk(t)), t);
  }
  for (const [k, pc] of posCount) per.get(k).position = Object.entries(pc).sort((a, b) => b[1] - a[1])[0][0];
  // Rivales: solo suman a la referencia de su grupo (nunca aparecen como puntos).
  const rivalN = {};
  if (ref === 'all')
    for (const t of completeRivals(timeline, rivals)) {
      if (!valid(t)) continue;
      if (!pos.has(gk(t))) pos.set(gk(t), acc());
      add(pos.get(gk(t)), { ...t, outcome: null });
      rivalN[gk(t)] = (rivalN[gk(t)] ?? 0) + 1;
    }
  const pts = (o) => (o === 'win' ? 3 : o === 'draw' ? 1 : 0);
  const multiPos = new Set([...per.values()].map((a) => a.id).filter((id, i, all) => all.indexOf(id) !== i));
  const out = [];
  for (const a of per.values()) {
    const g = pos.get(a.group);
    const horizontal = compareRates(a.horizontal, g.horizontal);
    if (horizontal.index == null) continue;
    const rates = {
      danger: compareRates(a.danger, g.danger),
      creation: compareRates(a.creation, g.creation),
      lossIdx: compareRates(a.loss, g.loss),
      worseIdx: compareRates(a.worse, g.worse),
    };
    // Efecto en el equipo: puntos cuando retiene más que su propia mediana frente a menos.
    const ratio = (t) => (Number(t.passes_made) ? Number(t.carries_exp ?? 0) / Number(t.passes_made) : 0);
    const sorted = a.list.map(ratio).sort((x, y) => x - y),
      med = sorted[Math.floor(sorted.length / 2)];
    const hi = a.list.filter((t) => ratio(t) > med),
      lo = a.list.filter((t) => ratio(t) <= med);
    const ppm = (l) => (l.length ? l.reduce((s, t) => s + pts(t.outcome), 0) / l.length : null);
    out.push({
      id: a.id,
      name: a.name,
      position: a.position,
      group: a.group,
      arch: a.arch,
      n: horizontal.n,
      retention: horizontal.index,
      horizontal,
      rates,
      touches90: a.tch / a.m90,
      hiPts: ppm(hi),
      loPts: ppm(lo),
      hiN: hi.length,
      loN: lo.length,
      rivalRefN: rivalN[a.group] ?? 0,
      label: multiPos.has(a.id) ? `${a.name} (${by === 'archetype' ? archetypeName(a.arch) : POS_SHORT[a.position]})` : a.name,
    });
  }
  return out;
}

/**
 * Qué dicen NUESTROS resultados de cada dato. Cada jugador
 * contra sí mismo (mismo club y posición, 6+ partidos): puntos del equipo en sus partidos
 * del tercio alto del dato frente a los del tercio bajo. Medido el 2026-11-25: peligro por
 * toque 2,00 frente a 0,72; elige un pase peor 1,14 frente a 1,60; retener, sin efecto.
 */
export const BALL_METRIC = {
  danger: (t) => ballDanger(t) / ballTouches(t),
  creation: (t) => {
    const creation = ballCreation(t);
    return creation == null ? null : creation / ballTouches(t);
  },
  worse: (t) => (t.should_have_passed_exp != null && Number(t.pass_attempts) > 0 ? Number(t.should_have_passed_exp) / Number(t.pass_attempts) : null),
  loss: (t) => (t.possession_lost_exp == null ? null : Number(t.possession_lost_exp) / ballTouches(t)),
  retention: (t) => (Number(t.passes_made) ? Number(t.carries_exp ?? 0) / Number(t.passes_made) : null),
};
export function ballOutcome(timeline, key) {
  const f = BALL_METRIC[key];
  const rows = timeline.filter((t) => !t.incomplete && Number(t.seconds_played) >= 2700 && t.carries_exp != null && ['forward', 'midfielder'].includes(t.position) && ballTouches(t) > 0 && t.outcome);
  const groups = new Map();
  for (const t of rows) {
    const k = `${t.person_id}|${t.position}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const pts = (o) => (o === 'win' ? 3 : o === 'draw' ? 1 : 0);
  const lo = [],
    hi = [];
  for (const list of groups.values()) {
    const v = list.map((t) => [f(t), pts(t.outcome)]).filter(([x]) => x != null && Number.isFinite(x));
    if (v.length < 6) continue;
    const s = v.map(([x]) => x).sort((a, b) => a - b);
    const t1 = s[Math.floor(s.length / 3)],
      t2 = s[Math.floor((2 * s.length) / 3)];
    for (const [x, p] of v) {
      if (x < t1) lo.push(p);
      else if (x >= t2) hi.push(p);
    }
  }
  if (lo.length < 15 || hi.length < 15) return null;
  const avg = (b) => b.reduce((a, c) => a + c, 0) / b.length;
  return { lo: avg(lo), hi: avg(hi), nLo: lo.length, nHi: hi.length };
}

export const DEFENSE_MIN_TACKLES = 10;
/** Recuperaciones que haría la referencia en los minutos del jugador: con menos, una sola cambia mucho el índice. */
export const ZONE_MIN_EXPECTED = 5;
/** Tercio del campo donde se recupera el balón*. */
export const RECOVERY_ZONES = [
  { key: 'zoneDef', field: 'possession_won_def_exp', label: 'Zona defensiva', short: 'Defensiva' },
  { key: 'zoneMid', field: 'possession_won_mid_exp', label: 'Zona media', short: 'Media' },
  { key: 'zoneAtt', field: 'possession_won_att_exp', label: 'Zona de ataque', short: 'Ataque' },
];

/**
 * Rivales de los partidos completos del club. La vista de rivales no dice qué partido quedó
 * incompleto ni lo identifica: se reconoce por la fecha y el tipo.
 */
export function completeRivals(timeline, rivals) {
  const key = (t) => `${t.played_at}|${t.match_type}`;
  const complete = new Set(timeline.filter((t) => !t.incomplete).map(key));
  return (rivals ?? []).filter((t) => complete.has(key(t)));
}

/** Actuación de 45 min o más fuera del arco, en un partido completo. */
const defenseValid = (t) => !t.incomplete && Number(t.seconds_played) >= 2700 && ['forward', 'midfielder', 'defender'].includes(t.position);

/**
 * Recuperaciones por zona* de un jugador, por 90 min, en cada posición con PROFILE_MIN actuaciones.
 * `others` es el promedio de los demás en esa posición, compañeros y rivales, como en «Sin balón»
 * (null sin muestra), y `share`, el reparto de sus recuperaciones. `max` es la zona más alta del jugador en todas sus posiciones.
 */
export function recoveryZonesData(timeline, rivals, personId) {
  const faced = completeRivals(timeline, rivals);
  const rates = (rows) => {
    const seen = rows.filter((t) => defenseValid(t) && RECOVERY_ZONES.every(({ field }) => t[field] != null));
    if (seen.length < PROFILE_MIN) return null;
    const minutes90 = seen.reduce((a, t) => a + Number(t.seconds_played) / 5400, 0);
    return { n: seen.length, values: RECOVERY_ZONES.map(({ field }) => seen.reduce((a, t) => a + Number(t[field]), 0) / minutes90) };
  };
  const positions = ['forward', 'midfielder', 'defender']
    .flatMap((position) => {
      const own = rates(timeline.filter((t) => t.person_id === personId && t.position === position));
      if (!own) return [];
      const total = own.values.reduce((a, v) => a + v, 0);
      return [
        {
          position,
          n: own.n,
          values: own.values,
          share: own.values.map((v) => (total ? (100 * v) / total : null)),
          others: rates([...timeline.filter((t) => t.person_id !== personId), ...faced].filter((t) => t.position === position))?.values ?? null,
        },
      ];
    })
    .sort((a, b) => b.n - a.n);
  return { positions, max: Math.max(0, ...positions.flatMap((p) => p.values)) };
}

export function defenseProfileData(timeline, rivals = [], ref = 'all') {
  const acc = () => ({ attempts: rateExposure(), interceptions: rateExposure(), success: rateExposure(), zoneDef: rateExposure(), zoneMid: rateExposure(), zoneAtt: rateExposure() });
  const add = (a, t) => {
    const attempts = t.tackle_attempts == null ? null : Number(t.tackle_attempts);
    const won = t.tackles_made == null ? null : Number(t.tackles_made);
    const minutes90 = Number(t.seconds_played) / 5400;
    addRateExposure(a.attempts, attempts, minutes90);
    addRateExposure(a.interceptions, t.interceptions_exp, minutes90);
    for (const { key, field } of RECOVERY_ZONES) addRateExposure(a[key], t[field], minutes90);
    // Los partidos con cero intentos también aportan al recuento de actuaciones observadas.
    if (won != null && won >= 0 && attempts != null && attempts >= won) {
      a.success.num += won;
      a.success.den += attempts;
      a.success.n++;
    }
  };
  const players = new Map();
  const groups = new Map();
  const group = (position) => {
    if (!groups.has(position)) groups.set(position, acc());
    return groups.get(position);
  };
  for (const t of timeline) {
    if (!defenseValid(t)) continue;
    const key = `${t.person_id}|${t.position}`;
    if (!players.has(key)) players.set(key, { ...acc(), id: t.person_id, name: t.person_name, position: t.position });
    add(players.get(key), t);
    add(group(t.position), t);
  }
  if (ref === 'all') {
    for (const t of completeRivals(timeline, rivals)) {
      if (defenseValid(t)) add(group(t.position), t);
    }
  }
  const zone = (own, group) => {
    const rate = compareRates(own, group);
    return rate.reference * own.den >= ZONE_MIN_EXPECTED ? rate : { ...rate, index: null };
  };
  const points = [];
  for (const a of players.values()) {
    const g = groups.get(a.position);
    const horizontal = compareRates(a.attempts, g.attempts);
    if (horizontal.index == null) continue;
    points.push({
      id: a.id,
      position: a.position,
      label: `${a.name} (${POS_SHORT[a.position]})`,
      horizontal,
      rates: {
        ...Object.fromEntries(RECOVERY_ZONES.map(({ key }) => [key, zone(a[key], g[key])])),
        interceptions: compareRates(a.interceptions, g.interceptions),
        success: compareRates(a.success, g.success, DEFENSE_MIN_TACKLES),
      },
      attempts: a.success.den,
      refAttempts: g.success.den - a.success.den,
    });
  }
  return points;
}

// ---------------------------------------------------------------------------
// Alineación sugerida. EA solo aporta cuatro posiciones generales. El puesto
// dentro de una línea se infiere por perfil, con el lado indistinto.
// ---------------------------------------------------------------------------

export const LINEUP_SLOTS = [
  { id: 'wing', label: 'Extremo', short: 'EXT', line: 'forward' },
  { id: 'st', label: 'Delantero centro', short: 'DC', line: 'forward' },
  { id: 'cm', label: 'Interior', short: 'MC', line: 'midfielder' },
  { id: 'cdm', label: 'Pivote', short: 'MCD', line: 'midfielder' },
  { id: 'cam', label: 'Mediapunta*', short: 'MCO*', line: 'midfielder' },
  { id: 'wm', label: 'Volante*', short: 'VOL*', line: 'midfielder' },
  { id: 'wb', label: 'Carrilero*', short: 'CAR*', line: 'defender' },
  { id: 'cb', label: 'Central*', short: 'DFC*', line: 'defender' },
  { id: 'fb', label: 'Lateral*', short: 'LAT*', line: 'defender' },
  { id: 'gk', label: 'Arquero', short: 'ARQ', line: 'goalkeeper' },
];

const PITCH_COLUMNS = { 1: [50], 2: [29, 71], 3: [17, 50, 83], 4: [12, 37, 63, 88], 5: [10, 30, 50, 70, 90] };

/** @param {[number, ...string[]][]} rows Altura y perfiles de cada fila, de izquierda a derecha. */
function formation(id, name, rows, alt = '') {
  const slots = rows.flatMap(([y, ...profiles]) => {
    const widePair = profiles.length === 2 && profiles.every((profile) => profile === 'wm' || profile === 'wb');
    const narrowTrio = profiles.length === 3 && profiles.every((profile) => profile === 'cam');
    const columns = widePair ? [15, 85] : narrowTrio ? [26, 50, 74] : PITCH_COLUMNS[profiles.length];
    return profiles.map((profile, i) => ({
      profile,
      x: columns[i],
      y: y + (profile === 'cb' && profiles.includes('fb') ? 4 : 0) - (profile === 'st' && profiles.length === 3 ? 7 : 0),
    }));
  });
  slots.push({ profile: 'gk', x: 50, y: 91 });
  const profiles = LINEUP_SLOTS.map((slot) => ({ ...slot, cap: slots.filter((s) => s.profile === slot.id).length })).filter((slot) => slot.cap);
  const lines = [...new Set(profiles.map((slot) => slot.line))].map((id) => ({
    id,
    cap: profiles.filter((slot) => slot.line === id).reduce((sum, slot) => sum + slot.cap, 0),
  }));
  // El nombre de la formación cuenta la línea de atrás, no a los carrileros adelantados.
  const defenders = slots.filter(({ profile }) => profile === 'cb' || profile === 'fb').length;
  return { id, name, alt, defenders, slots, profiles, lines };
}

const BACK_THREE = /** @type {[number, ...string[]]} */ ([75, 'cb', 'cb', 'cb']);
const BACK_FOUR = /** @type {[number, ...string[]]} */ ([72, 'fb', 'cb', 'cb', 'fb']);
const BACK_FIVE = /** @type {[number, ...string[]]} */ ([72, 'fb', 'cb', 'cb', 'cb', 'fb']);
const FRONT_THREE = /** @type {[number, ...string[]]} */ ([20, 'wing', 'st', 'wing']);
const TWO_STRIKERS = /** @type {[number, ...string[]]} */ ([15, 'st', 'st']);
const ONE_STRIKER = /** @type {[number, ...string[]]} */ ([13, 'st']);

// Guía de formaciones de Clubes FC 27 de proclubshq.com (2026-12-03).
// Catálogo pendiente de corroborar con el juego. Solo alt indica un nombre confirmado.
export const FORMATIONS = [
  formation('3-1-4-2', '3-1-4-2', [TWO_STRIKERS, [40, 'wb', 'cm', 'cm', 'wb'], [57, 'cdm'], BACK_THREE]),
  formation('3-4-1-2', '3-4-1-2', [TWO_STRIKERS, [32, 'cam'], [52, 'wb', 'cm', 'cm', 'wb'], BACK_THREE]),
  formation('3-4-2-1', '3-4-2-1', [ONE_STRIKER, [32, 'cam', 'cam'], [52, 'wb', 'cm', 'cm', 'wb'], BACK_THREE]),
  formation('3-4-3-flat', '3-4-3 Flat', [FRONT_THREE, [46, 'wb', 'cm', 'cm', 'wb'], BACK_THREE]),
  formation('3-5-2', '3-5-2', [TWO_STRIKERS, [35, 'wb', 'cam', 'wb'], [54, 'cdm', 'cdm'], BACK_THREE]),
  formation('4-1-2-1-2-narrow', '4-1-2-1-2 Narrow', [TWO_STRIKERS, [30, 'cam'], [44, 'cm', 'cm'], [58, 'cdm'], BACK_FOUR]),
  formation('4-1-2-1-2-wide', '4-1-2-1-2 Wide', [TWO_STRIKERS, [30, 'cam'], [44, 'wm', 'wm'], [58, 'cdm'], BACK_FOUR]),
  formation('4-1-3-2', '4-1-3-2', [TWO_STRIKERS, [39, 'wm', 'cm', 'wm'], [56, 'cdm'], BACK_FOUR]),
  formation('4-1-4-1', '4-1-4-1', [ONE_STRIKER, [39, 'wm', 'cm', 'cm', 'wm'], [56, 'cdm'], BACK_FOUR]),
  formation('4-2-1-3', '4-2-1-3', [FRONT_THREE, [38, 'cam'], [55, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-2-2-2', '4-2-2-2', [TWO_STRIKERS, [35, 'cam', 'cam'], [54, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-2-3-1-narrow', '4-2-3-1 Narrow', [ONE_STRIKER, [34, 'cam', 'cam', 'cam'], [54, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-2-3-1-wide', '4-2-3-1 Wide', [ONE_STRIKER, [34, 'wm', 'cam', 'wm'], [54, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-2-4', '4-2-4', [[18, 'wing', 'st', 'st', 'wing'], [47, 'cm', 'cm'], BACK_FOUR]),
  formation('4-3-1-2', '4-3-1-2', [TWO_STRIKERS, [34, 'cam'], [52, 'cm', 'cm', 'cm'], BACK_FOUR]),
  formation('4-3-2-1', '4-3-2-1', [ONE_STRIKER, [32, 'cam', 'cam'], [52, 'cm', 'cm', 'cm'], BACK_FOUR]),
  formation('4-3-3-attack', '4-3-3 Attack', [FRONT_THREE, [37, 'cam'], [54, 'cm', 'cm'], BACK_FOUR]),
  formation('4-3-3-defend', '4-3-3 Defend', [FRONT_THREE, [39, 'cm'], [55, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-3-3-flat', '4-3-3 Flat', [FRONT_THREE, [46, 'cm', 'cm', 'cm'], BACK_FOUR]),
  formation('4-3-3-holding', '4-3-3 Holding', [FRONT_THREE, [39, 'cm', 'cm'], [55, 'cdm'], BACK_FOUR], '4-3-3 (2)'),
  formation('4-4-1-1-midfield', '4-4-1-1 Midfield', [ONE_STRIKER, [32, 'cam'], [52, 'wm', 'cm', 'cm', 'wm'], BACK_FOUR]),
  formation('4-4-2-flat', '4-4-2 Flat', [TWO_STRIKERS, [45, 'wm', 'cm', 'cm', 'wm'], BACK_FOUR]),
  formation('4-4-2-holding', '4-4-2 Holding', [TWO_STRIKERS, [38, 'wm', 'wm'], [53, 'cdm', 'cdm'], BACK_FOUR]),
  formation('4-5-1-attack', '4-5-1 Attack', [ONE_STRIKER, [33, 'cam', 'cam'], [52, 'wm', 'cm', 'wm'], BACK_FOUR]),
  formation('4-5-1-flat', '4-5-1 Flat', [ONE_STRIKER, [45, 'wm', 'cm', 'cm', 'cm', 'wm'], BACK_FOUR]),
  formation('5-2-1-2', '5-2-1-2', [TWO_STRIKERS, [34, 'cam'], [52, 'cm', 'cm'], BACK_FIVE]),
  formation('5-2-3', '5-2-3', [FRONT_THREE, [47, 'cm', 'cm'], BACK_FIVE]),
  formation('5-3-2-holding', '5-3-2 Holding', [TWO_STRIKERS, [39, 'cm', 'cm'], [55, 'cdm'], BACK_FIVE]),
  formation('5-4-1-flat', '5-4-1 Flat', [ONE_STRIKER, [45, 'wm', 'cm', 'cm', 'wm'], BACK_FIVE]),
];
export const DEFAULT_FORMATION = FORMATIONS.find((f) => f.id === '4-3-3-holding');

export const LINEUP_MIN = 3; // partidos observados en una línea para sugerirla
export const LINEUP_CTX_WEIGHT = 8; // puntos de índice por cada punto por partido de diferencia del equipo con él en esa línea
export const LINEUP_MIN_SD = 0.6;
const LINEUP_EXPERIENCE_WEIGHT = 16; // límite comparable con los 16,5 puntos de la calificación ajustada
const lineupSampleTrust = (matches) => matches / (matches + 8);
const LINEUP_RATING_WEIGHT = 0.55; // puntos por cada punto del índice de calificación
const LINEUP_FORMATION_SHARE = 1 / 3; // si destacan más formaciones que esta parte del catálogo, no se señala ninguna
const lineupRatingGap = (acc) => Math.max(-30, Math.min(30, acc.idx - 100));
// Datos de cada puesto.
// p90: cantidad por 90 min; num/den: proporción, acercada al promedio de la línea con
// k intentos de "peso"; low: menos es mejor; w: importancia. * = experimental (contador
// sin documentar, ver docs/ea-data.md).
const lineupNumber = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const sumOf =
  (...keys) =>
  (row) => {
    const values = keys.map((key) => lineupNumber(row[key]));
    return values.some((value) => value == null || value < 0) ? null : values.reduce((sum, value) => sum + value, 0);
  };

const TACKLE_ACCURACY = { key: 'tk_pct', label: '% de entradas ganadas', num: sumOf('tackles_made'), den: sumOf('tackle_attempts'), k: 20, unit: 'entradas' };
const PASS_ACCURACY = { key: 'pass_pct', label: 'Precisión de pase', num: sumOf('passes_made'), den: sumOf('pass_attempts'), k: 50, unit: 'pases' };
const FAILED_TACKLES = {
  key: 'tk_fail90',
  label: 'Entradas fallidas',
  goodLabel: 'Pocas entradas fallidas',
  p90: (row) => {
    const made = sumOf('tackles_made')(row);
    const attempts = sumOf('tackle_attempts')(row);
    return made == null || attempts == null || made > attempts ? null : attempts - made;
  },
  low: true,
};
const LOST_PER_TOUCH = (w) => ({
  key: 'lost_touch',
  label: 'Pérdidas por oportunidad*',
  goodLabel: 'Pocas pérdidas por oportunidad*',
  num: sumOf('possession_lost_exp'),
  // Usa las oportunidades de pase para que una menor precisión no eleve también esta tasa.
  den: sumOf('pass_attempts', 'carries_exp'),
  k: 100,
  unit: 'oportunidades',
  low: true,
  w,
});
const OUT_OF_POSITION = (w) => ({
  key: 'oop_pct',
  label: 'Fuera de posición*',
  goodLabel: 'Pocas acciones fuera de posición*',
  num: sumOf('out_of_position_exp'),
  den: sumOf('in_position_exp', 'out_of_position_exp'),
  k: 200,
  unit: 'acciones',
  low: true,
  w,
});
const CROSS_OK90 = { key: 'cross_ok90', label: 'Centros completados*', p90: sumOf('crosses_ok_exp'), guard: 'cross_pct' };
const CROSS_PCT = { key: 'cross_pct', label: 'Centros acertados*', num: sumOf('crosses_ok_exp'), den: sumOf('crosses_ok_exp', 'crosses_failed_exp'), k: 20, unit: 'centros' };
const BEATS90 = { key: 'beats90', label: 'Rivales superados*', p90: sumOf('beats_exp') };
const AST90 = { key: 'ast90', label: 'Asistencias', p90: sumOf('assists'), outcomeOverlap: true };
const THR90 = { key: 'thr90', label: 'Pases filtrados*', p90: sumOf('through_passes_exp') };
const GOALS90 = { key: 'goals90', label: 'Goles', p90: sumOf('goals'), outcomeOverlap: true };
const ONTARGET = {
  key: 'ontarget',
  label: 'Tiros a puerta*',
  num: sumOf('box_shots_on_exp', 'outside_shots_on_exp'),
  den: sumOf('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'),
  k: 15,
  unit: 'tiros',
};
const INT90 = { key: 'int90', label: 'Intercepciones*', p90: sumOf('interceptions_exp') };
const TK90 = { key: 'tk90', label: 'Entradas ganadas', p90: sumOf('tackles_made'), guard: 'tk_pct' };
const WON90 = { key: 'won90', label: 'Balones recuperados*', p90: sumOf('possession_won_exp') };
const AER_DEF90 = { key: 'aerDef90', label: 'Aéreos ganados en defensa*', p90: sumOf('aerial_won_def_exp') };
const LONG_PCT = { key: 'long_pct', label: 'Pases largos completados*', num: sumOf('long_passes_ok_exp'), den: sumOf('long_passes_ok_exp', 'long_passes_failed_exp'), k: 20, unit: 'pases largos' };
const FOULS90 = { key: 'fouls90', label: 'Faltas cometidas*', goodLabel: 'Pocas faltas cometidas*', p90: sumOf('fouls_exp'), low: true };
const FWD_PCT = {
  key: 'fwd_pct',
  label: 'Pases hacia adelante acertados*',
  num: sumOf('forward_passes_ok_exp'),
  den: sumOf('forward_passes_ok_exp', 'forward_passes_failed_exp'),
  k: 40,
  unit: 'pases adelante',
};
const AST2_90 = { key: 'ast2_90', label: '2ª asistencias*', p90: sumOf('second_assists_exp'), outcomeOverlap: true };
export const LINEUP_METRICS = {
  wing: [
    { ...CROSS_OK90, w: 1.5 },
    { ...CROSS_PCT, w: 1.5 },
    { ...BEATS90, w: 1.5 },
    { ...AST90, w: 1.5 },
    { ...THR90, w: 1.5 },
    { key: 'fwon90', label: 'Faltas recibidas*', p90: sumOf('fouls_won_exp'), w: 0.5 },
    LOST_PER_TOUCH(1.5),
    OUT_OF_POSITION(0.75),
  ],
  st: [
    { ...GOALS90, w: 2 },
    { key: 'conv', label: 'Conversión', num: sumOf('goals'), den: sumOf('shots'), k: 15, unit: 'tiros', outcomeOverlap: true, w: 2 },
    {
      key: 'ontarget',
      label: 'Tiros a puerta*',
      num: sumOf('box_shots_on_exp', 'outside_shots_on_exp'),
      den: sumOf('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'),
      k: 15,
      unit: 'tiros',
      w: 1,
    },
    {
      key: 'box',
      label: 'Tiros desde el área*',
      num: sumOf('box_shots_on_exp', 'box_shots_off_exp'),
      den: sumOf('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'),
      k: 10,
      unit: 'tiros',
      w: 1.5,
    },
    { key: 'shots90', label: 'Tiros', p90: sumOf('shots'), guard: 'ontarget', w: 0.75 },
    { key: 'aerAtt90', label: 'Aéreos ganados en ataque*', p90: sumOf('aerial_won_att_exp'), w: 1.5 },
    { key: 'ftg90', label: 'Goles al primer toque*', p90: sumOf('first_time_goals_exp'), outcomeOverlap: true, w: 0.5 },
    LOST_PER_TOUCH(1),
    OUT_OF_POSITION(0.5),
  ],
  cdm: [
    { ...INT90, w: 1.5 },
    { ...TK90, w: 0.5 },
    { ...TACKLE_ACCURACY, w: 2 },
    { ...FAILED_TACKLES, w: 1 },
    { ...WON90, w: 1 },
    { ...AER_DEF90, w: 0.5 },
    { ...PASS_ACCURACY, w: 1 },
    { ...LONG_PCT, w: 0.5 },
    LOST_PER_TOUCH(1),
    { ...FOULS90, w: 0.5 },
    OUT_OF_POSITION(1.5),
  ],
  cm: [
    { key: 'fwd90', label: 'Pases hacia adelante completados*', p90: sumOf('forward_passes_ok_exp'), guard: 'fwd_pct', w: 1 },
    {
      key: 'fwd_pct',
      label: 'Pases hacia adelante acertados*',
      num: sumOf('forward_passes_ok_exp'),
      den: sumOf('forward_passes_ok_exp', 'forward_passes_failed_exp'),
      k: 40,
      unit: 'pases adelante',
      w: 1.5,
    },
    { ...PASS_ACCURACY, w: 1 },
    { ...AST90, w: 1 },
    { ...AST2_90, w: 1 },
    { ...THR90, w: 1 },
    { ...GOALS90, w: 1 },
    { key: 'pass90', label: 'Pases completados', p90: sumOf('passes_made'), guard: 'pass_pct', w: 0.5 },
    { ...BEATS90, w: 0.5 },
    { ...WON90, w: 0.5 },
    LOST_PER_TOUCH(1.5),
    OUT_OF_POSITION(1),
  ],
  cam: [
    { ...GOALS90, w: 1.5 },
    { ...AST90, w: 1.5 },
    { ...AST2_90, w: 1 },
    { ...THR90, w: 1.5 },
    { ...FWD_PCT, w: 1 },
    { ...BEATS90, w: 1 },
    { ...ONTARGET, w: 0.5 },
    LOST_PER_TOUCH(1.5),
    OUT_OF_POSITION(0.75),
  ],
  wm: [
    { ...CROSS_OK90, w: 1 },
    { ...CROSS_PCT, w: 1 },
    { ...BEATS90, w: 1 },
    { ...AST90, w: 1 },
    { ...WON90, w: 1 },
    { ...TACKLE_ACCURACY, w: 1 },
    { ...INT90, w: 0.75 },
    { ...PASS_ACCURACY, w: 0.75 },
    LOST_PER_TOUCH(1.5),
    OUT_OF_POSITION(1),
  ],
  wb: [
    { ...CROSS_OK90, w: 1.5 },
    { ...CROSS_PCT, w: 1.5 },
    { ...BEATS90, w: 1 },
    { ...WON90, w: 1 },
    { ...TACKLE_ACCURACY, w: 1 },
    { ...INT90, w: 1 },
    { ...PASS_ACCURACY, w: 0.75 },
    LOST_PER_TOUCH(1.25),
    OUT_OF_POSITION(1.5),
  ],
  cb: [
    { ...TACKLE_ACCURACY, w: 2 },
    { ...TK90, w: 0.5 },
    { ...FAILED_TACKLES, w: 1 },
    { ...INT90, w: 1.5 },
    { ...AER_DEF90, w: 1.5 },
    { ...WON90, w: 0.75 },
    { ...PASS_ACCURACY, w: 1 },
    { ...LONG_PCT, w: 0.5 },
    { ...FOULS90, w: 0.5 },
    LOST_PER_TOUCH(1),
    OUT_OF_POSITION(2),
  ],
  fb: [
    { ...TACKLE_ACCURACY, w: 1.5 },
    { ...FAILED_TACKLES, w: 1 },
    { ...INT90, w: 1 },
    { ...WON90, w: 1 },
    { ...CROSS_OK90, w: 1 },
    { ...CROSS_PCT, w: 0.75 },
    { ...BEATS90, w: 0.5 },
    { ...PASS_ACCURACY, w: 1 },
    LOST_PER_TOUCH(1.25),
    OUT_OF_POSITION(1.5),
  ],
  gk: [
    { key: 'save_pct', label: '% de atajadas', num: sumOf('saves'), den: sumOf('saves', 'goals_conceded'), k: 20, unit: 'tiros recibidos', outcomeOverlap: true, w: 3 },
    { key: 'goals_conceded90', label: 'Goles recibidos', goodLabel: 'Pocos goles recibidos', p90: sumOf('goals_conceded'), low: true, outcomeOverlap: true, w: 0.75 },
    { key: 'saves90', label: 'Atajadas', p90: sumOf('saves'), guard: 'save_pct', w: 0.5 },
    { ...PASS_ACCURACY, w: 1.25 },
    { ...LONG_PCT, w: 1 },
    LOST_PER_TOUCH(1),
    OUT_OF_POSITION(1),
  ],
};

const lineupMetricsByLine = new Map();
for (const { id, line } of LINEUP_SLOTS) {
  if (!lineupMetricsByLine.has(line)) lineupMetricsByLine.set(line, new Map());
  for (const metric of LINEUP_METRICS[id]) lineupMetricsByLine.get(line).set(metric.key, metric);
}

// Un registro desconocido no se convierte en cero ni añade tiempo al denominador.
export function lineupObservation(metric, row) {
  const seconds = lineupNumber(row.seconds_played);
  if (!(seconds > 0)) return null;
  const num = (metric.p90 ?? metric.num)(row);
  const den = metric.p90 ? seconds / 5400 : metric.den(row);
  return num == null || !(den > 0) || (!metric.p90 && metric.key !== 'lost_touch' && num > den) ? null : { num, den };
}

const LINEUP_EVIDENCE_MATCHES = 40;
const LINEUP_EVIDENCE_MIN_DEN = 5;
const LINEUP_EVIDENCE_MAX_CHANGE = 0.2;
const LINEUP_EVIDENCE_CONTROLS = ['x', 'sk', 'ts', 'oh'];

// Umbral conservador para todas las pruebas que se hacen (todas las métricas de todas
// las líneas, incluidas las de los perfiles nuevos), con pruebas bilaterales.
const LINEUP_EVIDENCE_TESTS = [...lineupMetricsByLine.values()].reduce((n, metrics) => n + [...metrics.values()].filter((m) => !m.outcomeOverlap).length, 0);
const LINEUP_EVIDENCE_THRESHOLD = 0.5 + Math.sqrt(2 * Math.log((2 * LINEUP_EVIDENCE_TESTS) / 0.05));

export function lineupEvidence(timeline) {
  const out = new Map();
  const base = timeline.filter(
    (row) =>
      !row.incomplete &&
      Number(row.seconds_played) >= 2700 &&
      [row.goals_for, row.goals_against, skillGap(row), row.team_size, row.opponent_humans].every((v) => lineupNumber(v) != null) &&
      row.match_id != null &&
      row.person_id != null,
  );
  for (const [line, metrics] of lineupMetricsByLine) {
    for (const mt of metrics.values()) {
      const result = { b: null, se: null, factor: 1, contra: false, matches: 0, mt, line, status: 'insuficiente' };
      out.set(`${line}|${mt.key}`, result);
      if (mt.outcomeOverlap) {
        result.status = 'marcador';
        continue;
      }
      const rows = [];
      for (const row of base) {
        if (row.position !== line) continue;
        const obs = lineupObservation(mt, row);
        if (!obs || (!mt.p90 && obs.den < LINEUP_EVIDENCE_MIN_DEN)) continue;
        rows.push({
          x: obs.num / obs.den,
          y: Number(row.goals_for) - Number(row.goals_against),
          sk: skillGap(row) / 100,
          ts: Number(row.team_size),
          oh: Number(row.opponent_humans),
          person: row.person_id,
          match: row.match_id,
          at: row.played_at ?? '',
        });
      }
      const counts = new Map();
      for (const row of rows) {
        if (!counts.has(row.person)) counts.set(row.person, new Set());
        counts.get(row.person).add(row.match);
      }
      const distinct = [...new Map(rows.filter((row) => counts.get(row.person).size >= 6).map((row) => [JSON.stringify([row.person, row.match]), row])).values()];
      const matches = [...new Map(distinct.map((row) => [row.match, row.at]))]
        .sort(([a, at], [b, bt]) => String(at).localeCompare(String(bt)) || String(a).localeCompare(String(b)))
        .map(([match]) => match);
      result.matches = matches.length;
      if (matches.length < LINEUP_EVIDENCE_MATCHES || new Set(distinct.map((row) => row.person)).size < 2) continue;
      const values = distinct.map((row) => row.x).sort((a, b) => a - b);
      const lo = values[Math.floor(0.025 * values.length)];
      const hi = values[Math.ceil(0.975 * (values.length - 1))];
      if (!(hi > lo)) continue;
      // Limita la influencia de observaciones extremas en los ajustes, sin cambiar las cifras mostradas.
      for (const row of distinct) row.x = Math.max(lo, Math.min(hi, row.x));
      const fit = (sample) =>
        olsFE(
          sample,
          'y',
          LINEUP_EVIDENCE_CONTROLS,
          (r) => r.person,
          (r) => r.match,
        );
      const full = fit(distinct);
      if (!full || !(full.se > 1e-9)) continue;
      result.b = full.b;
      result.se = full.se;
      result.status = 'sin_respaldo';
      const t = (full.b / full.se) * (mt.low ? -1 : 1);
      if (Math.abs(t) <= LINEUP_EVIDENCE_THRESHOLD) continue;
      const first = new Set(matches.slice(0, Math.floor(matches.length / 2)));
      const before = fit(distinct.filter((row) => first.has(row.match)));
      const after = fit(distinct.filter((row) => !first.has(row.match)));
      if (!before || !after || before.b * full.b <= 0 || after.b * full.b <= 0) continue;
      const excess = Math.abs(t) - LINEUP_EVIDENCE_THRESHOLD;
      const trust = matches.length / (matches.length + LINEUP_EVIDENCE_MATCHES);
      result.factor = 1 + Math.sign(t) * LINEUP_EVIDENCE_MAX_CHANGE * trust * (excess / (1 + excess));
      result.contra = t < 0;
      result.status = 'estable';
    }
  }
  return out;
}

/** Con menos partidos con los dos niveles, lo esperado es el promedio del club. */
const EXPECTED_MIN_MATCHES = 10;

/**
 * Puntos por partido que el club suele sacar según la diferencia de nivel con el rival:
 * mínimos cuadrados simples, un dato por partido. Sin la diferencia, el promedio del club.
 * Lo usan «Frente a lo esperado», la Alineación sugerida e Impacto (Mejor jugador).
 * `slope` es el cambio por cada 100 puntos de diferencia; `mean`, el promedio del club.
 */
export function expectedPoints(timeline) {
  const games = new Map();
  for (const t of timeline) if (t.outcome && !games.has(t.match_id)) games.set(t.match_id, { p: POINTS_OF[t.outcome] ?? 0, sk: skillGap(t) == null ? null : skillGap(t) / 100 });
  const gs = [...games.values()];
  const withSk = gs.filter((g) => g.sk != null);
  const mean = gs.length ? gs.reduce((a, g) => a + g.p, 0) / gs.length : null;
  let slope = 0,
    mx = 0,
    my = mean ?? 0;
  if (withSk.length >= EXPECTED_MIN_MATCHES) {
    mx = withSk.reduce((a, g) => a + g.sk, 0) / withSk.length;
    my = withSk.reduce((a, g) => a + g.p, 0) / withSk.length;
    const sxx = withSk.reduce((a, g) => a + (g.sk - mx) ** 2, 0);
    slope = sxx > 0 ? withSk.reduce((a, g) => a + (g.sk - mx) * (g.p - my), 0) / sxx : 0;
  }
  const expected = (t) => (skillGap(t) == null || slope === 0 ? (mean ?? 0) : my + slope * (skillGap(t) / 100 - mx));
  return { expected, slope, mean };
}

/** Puntos del partido menos los esperados, con lo esperado acotado a 0–3: la recta puede salirse con rivales extremos. */
const pointsOverExpected = (t, expected) => POINTS_OF[t.outcome] - Math.min(3, Math.max(0, expected(t)));

/**
 * 0.72.0. Lo que no depende del
 * jugador se descuenta con lo medido en los datos del rango:
 *  - calificación: humanos propios y diferencia de nivel con el rival, cada jugador contra sí mismo
 *    (olsFE); solo se descuenta un efecto claro (|b| ≥ 2 errores típicos);
 *  - resultados: puntos menos los esperados por la diferencia de nivel (recta de los
 *    partidos del club), así jugar contra rivales superiores no castiga una línea.
 */
export function lineupContext(timeline) {
  const rows = timeline
    .filter((t) => t.rating != null && t.position && t.position !== 'goalkeeper' && Number(t.seconds_played) >= 1800 && skillGap(t) != null && t.team_size != null)
    .map((t) => ({ y: Number(t.rating), ts: Number(t.team_size), sk: skillGap(t) / 100, g: t.person_id }));
  const clear = (f) => (f && Math.abs(f.b) >= 2 * f.se ? f.b : 0);
  const bTs = rows.length ? clear(olsFE(rows, 'y', ['ts', 'sk'], (r) => r.g)) : 0;
  const bSk = rows.length ? clear(olsFE(rows, 'y', ['sk', 'ts'], (r) => r.g)) : 0;
  const mTs = rows.length ? rows.reduce((a, r) => a + r.ts, 0) / rows.length : 0;
  const mSk = rows.length ? rows.reduce((a, r) => a + r.sk, 0) / rows.length : 0;
  const adjRating = (t) => Number(t.rating) - (t.team_size != null ? bTs * (Number(t.team_size) - mTs) : 0) - (skillGap(t) != null ? bSk * (skillGap(t) / 100 - mSk) : 0);
  const { expected, slope, mean } = expectedPoints(timeline);
  return { adjRating, expected, bTs, bSk, slope, clubPpm: mean };
}

export function lineupData(timeline) {
  const ctx = lineupContext(timeline);
  const evidence = lineupEvidence(timeline);
  const per = new Map(); // person_id -> { name, lines: Map(line -> acc) }
  for (const t of timeline) {
    if (!t.position || !(Number(t.seconds_played) > 0)) continue;
    const p = per.get(t.person_id) ?? { name: t.person_name, lines: new Map(), ids: new Set() };
    p.ids.add(t.match_id);
    const a = p.lines.get(t.position) ?? { n: 0, r: 0, r2: 0, rn: 0, raw: 0, metrics: new Map(), matches: new Set(), over: 0, rows: [] };
    a.rows.push(t);
    if (t.match_id == null || !a.matches.has(t.match_id)) a.n++;
    if (t.match_id != null) a.matches.add(t.match_id);
    if (lineupNumber(t.rating) > 0) {
      const r = ctx.adjRating(t);
      a.r += r;
      a.r2 += r ** 2;
      a.raw += Number(t.rating);
      a.rn++;
    }
    for (const mt of lineupMetricsByLine.get(t.position)?.values() ?? []) {
      const obs = lineupObservation(mt, t);
      if (!obs) continue;
      const agg = a.metrics.get(mt.key) ?? { num: 0, den: 0, n: 0 };
      agg.num += obs.num;
      agg.den += obs.den;
      agg.n++;
      a.metrics.set(mt.key, agg);
    }
    // Contexto: cómo le fue al equipo con él en esa línea (puntos 3/1/0) y frente a lo esperado por el rival.
    a.w = (a.w ?? 0) + (t.outcome === 'win' ? 1 : 0);
    a.d = (a.d ?? 0) + (t.outcome === 'draw' ? 1 : 0);
    a.l = (a.l ?? 0) + (t.outcome === 'loss' ? 1 : 0);
    if (Object.hasOwn(POINTS_OF, t.outcome)) a.over += pointsOverExpected(t, ctx.expected);
    p.lines.set(t.position, a);
    per.set(t.person_id, p);
  }
  const clubPpm = ctx.clubPpm;
  // Índice de calificación en cada línea frente a los demás de esa línea (sin él).
  const tot = new Map();
  for (const p of per.values())
    for (const [l, a] of p.lines) {
      const s = tot.get(l) ?? { r: 0, rn: 0 };
      s.r += a.r;
      s.rn += a.rn;
      tot.set(l, s);
    }
  for (const p of per.values())
    for (const [l, a] of p.lines) {
      const s = tot.get(l);
      const orn = s.rn - a.rn;
      const own = a.rn ? a.r / a.rn : null,
        others = orn ? (s.r - a.r) / orn : null;
      a.rating = a.rn ? a.raw / a.rn : null; // la de EA, para mostrar
      a.adjRating = own;
      a.alone = others == null;
      a.idx = own == null || others == null ? 100 : (100 * own) / others;
      a.others = others;
      // Estimación prudente: el índice menos un error típico. Así, con el mismo índice,
      // gana la línea donde tiene más partidos (con 5 PJ el margen es mayor que con 25).
      const sd = a.rn > 1 ? Math.sqrt(Math.max(0, (a.r2 - (a.r * a.r) / a.rn) / (a.rn - 1))) : 0;
      a.se = (100 * Math.max(sd, LINEUP_MIN_SD)) / (others ?? own ?? 7) / Math.sqrt(Math.max(a.rn || a.n, 1));
      // Contexto: puntos por partido del equipo con él en esa línea
      // frente al promedio del club, acercado a 0 con pocos partidos (n / (n + 15)). Cada
      // punto por partido de diferencia vale LINEUP_CTX_WEIGHT puntos de índice.
      const played = a.w + a.d + a.l;
      a.ppm = played ? (3 * a.w + a.d) / played : null;
      // Puntos sobre lo esperado por la diferencia de nivel, no sobre el promedio.
      a.overPpm = played ? a.over / played : null;
      // 0.99.0 (#240): el mismo dato por partido, con su margen, para mostrarlo. No cambia la ubicación.
      a.outcome = outcomeOverExpected(a.rows, ctx.expected);
      delete a.rows;
      a.ctx = a.overPpm != null ? LINEUP_CTX_WEIGHT * a.overPpm * (played / (played + 15)) : 0;
      a.score = 100 + LINEUP_RATING_WEIGHT * lineupSampleTrust(a.rn) * lineupRatingGap(a) - a.se + a.ctx;
    }
  // Con pocos partidos en una línea de campo, lo que falta por saber se completa con el nivel de la
  // persona en las otras, no con el promedio de los demás. Así una mala muestra corta no la favorece.
  for (const { lines } of per.values())
    for (const [line, a] of lines) {
      if (line === 'goalkeeper') continue;
      const others = [...lines].filter(([other, b]) => other !== line && other !== 'goalkeeper' && !b.alone).map(([, b]) => b);
      const n = others.reduce((sum, b) => sum + b.rn, 0);
      if (!n) continue;
      const level = others.reduce((sum, b) => sum + b.rn * lineupRatingGap(b), 0) / n;
      a.score += LINEUP_RATING_WEIGHT * (1 - lineupSampleTrust(a.rn)) * lineupSampleTrust(n) * level;
    }
  // El perfil se compara dentro de la línea. La dispersión mínima evita que una
  // diferencia minúscula reciba la misma nota que una grande con solo dos personas.
  const peers = new Map();
  const trust = (matches) => (matches / (matches + 8)) ** 2;
  for (const [line, metrics] of lineupMetricsByLine) {
    const players = [...per.values()].map((p) => p.lines.get(line)).filter(Boolean);
    const eligible = players.filter((a) => a.n >= LINEUP_MIN);
    peers.set(line, eligible.length);
    const refs = new Map();
    for (const mt of metrics.values()) {
      const samples = players
        .map((a) => a.metrics.get(mt.key))
        .filter(Boolean)
        .map((obs) => ({ obs, weight: trust(obs.n) }));
      if (samples.length < 2) continue;
      // La referencia incorpora minutaje escaso con peso gradual, sin salto al tercer partido.
      const weight = samples.reduce((sum, item) => sum + item.weight, 0);
      const weighted = (fn) => samples.reduce((sum, item) => sum + fn(item.obs) * item.weight, 0) / weight;
      const center = weighted(({ num, den }) => num / den);
      const prior = mt.p90 ? 3 : mt.k;
      const value = ({ num, den }) => (num + prior * center) / (den + prior);
      const middle = weighted(value);
      const rawSD = Math.sqrt(weighted((o) => (value(o) - middle) ** 2));
      const sd = Math.max(rawSD, Math.abs(center) * 0.2, mt.p90 ? 0.15 : 0.04);
      refs.set(mt.key, { middle, sd, value });
    }
    const slots = LINEUP_SLOTS.filter((slot) => slot.line === line);
    const defaultSlots = DEFAULT_FORMATION.profiles.filter((slot) => slot.line === line);
    const totalTrust = players.reduce((sum, a) => sum + trust(a.n), 0);
    for (const a of players) {
      a.fit = {};
      a.detail = {};
      for (const slot of slots) {
        const detail = LINEUP_METRICS[slot.id].map((base) => {
          const w = base.w * (evidence.get(`${line}|${base.key}`)?.factor ?? 1);
          const mt = { ...base, baseW: base.w, w };
          const obs = a.metrics.get(mt.key);
          const ref = refs.get(mt.key);
          const v = obs ? obs.num / obs.den : null;
          const z = obs && ref ? Math.max(-2, Math.min(2, ((ref.value(obs) - ref.middle) / ref.sd) * (mt.low ? -1 : 1))) : 0;
          return { mt, v, z, raw: mt.p90 ? null : (obs ?? { num: 0, den: 0 }) };
        });
        const byKey = new Map(detail.map((d) => [d.mt.key, d]));
        for (const d of detail) {
          if (!d.mt.guard || d.z <= 0) continue;
          const quality = byKey.get(d.mt.guard);
          // Con acierto inferior a la referencia, la prima por volumen se atenúa.
          d.z *= quality?.v == null ? 0.5 : Math.max(0, Math.min(1, 1 + quality.z));
        }
        const wsum = detail.reduce((sum, d) => sum + d.mt.w, 0);
        const fit = detail.reduce((sum, d) => sum + d.mt.w * d.z, 0) / wsum;
        a.fit[slot.id] = fit;
        a.detail[slot.id] = detail;
      }
      a.peersTrust = totalTrust - trust(a.n);
      a.lineScore = a.score;
      a.profile = lineupProfile(a, defaultSlots);
      a.score += a.profile;
    }
  }
  const peersIn = (line) => peers.get(line) ?? 0;
  return { per, peersIn, clubPpm, ctx, evidence };
}

function lacksLineupWidth(detail) {
  // Solo se descarta la banda cuando ambas señales observadas quedan por debajo de la referencia.
  return ['cross_ok90', 'beats90'].every((key) => detail?.some((d) => d.mt.key === key && d.v != null && d.z < -0.2));
}

export function canPlayLineupSlot(acc, slot) {
  return slot.id !== 'wm' || !lacksLineupWidth(acc.detail?.wm);
}

export function lineupProfile(acc, slots, reserved = null) {
  // El mejor puesto disponible cuenta al decidir la línea. Con pocos
  // compañeros o partidos, su influencia se acerca a cero.
  const bestFit = Math.max(...slots.filter((slot) => slot.id === reserved || canPlayLineupSlot(acc, slot)).map((slot) => acc.fit[slot.id]));
  return 12 * bestFit * (acc.n / (acc.n + 12)) * (acc.peersTrust / (1 + acc.peersTrust));
}

// Una muestra pequeña acerca el índice a 100. Compara también su respaldo con el de su línea más jugada.
function lineupExperienceCost(person, acc) {
  const strongest = Math.max(0, ...Array.from(person.lines.values(), ({ n }) => n));
  return LINEUP_EXPERIENCE_WEIGHT * (lineupSampleTrust(strongest) - lineupSampleTrust(acc.n));
}

const LINEUP_CORE = {
  wing: ['cross_pct', 'cross_ok90', 'beats90'],
  st: ['goals90', 'conv', 'ontarget'],
  cm: ['fwd_pct', 'thr90', 'ast90'],
  cdm: ['tk_pct', 'int90', 'oop_pct'],
  cam: ['thr90', 'ast90', 'goals90'],
  wm: ['cross_pct', 'cross_ok90', 'beats90'],
  wb: ['cross_pct', 'cross_ok90', 'won90'],
  cb: ['tk_pct', 'aerDef90', 'int90'],
  fb: ['tk_pct', 'cross_ok90', 'won90'],
};
export const LINEUP_SLOT_MARGIN = 0.25;
const LINEUP_SLOT_TIE_SCORE = 0.005;

// Posiciones del menú según la transcripción de Clublytics, pendiente de corroborar en el juego.
// https://clublytics.online/guides/best-playstyles-in-pro-clubs-fc-26
// Los lados se agrupan. El carrilero se infiere cuando aparecen tanto lateral como volante.
const LINEUP_ARCHETYPE_ROLES = {
  1: ['gk'],
  2: ['gk'],
  3: ['fb', 'cb', 'cdm'],
  4: ['fb', 'cb', 'cdm'],
  5: ['fb', 'wb', 'cdm', 'cm', 'wm', 'wing'],
  6: ['fb', 'wb', 'cdm', 'wm'],
  7: ['cb', 'cdm', 'cm', 'cam'],
  8: ['cdm', 'cm', 'cam', 'wm'],
  9: ['cm', 'cam', 'wm', 'wing'],
  10: ['cam', 'wm', 'wing'],
  11: ['st', 'cam', 'wm', 'wing'],
  12: ['st', 'cam', 'wing'],
  13: ['st', 'cam', 'wing'],
};

export function lineupArchetypeAllows(archetype, slotId) {
  const roles = LINEUP_ARCHETYPE_ROLES[archetype];
  return !roles || roles.includes(slotId);
}

function lineupArchetypeFit(acc, slotId, archetype) {
  if (!LINEUP_ARCHETYPE_ROLES[archetype]?.includes(slotId)) return 0;
  return 0.04 * (12 / (12 + (acc.n ?? 0)));
}

function lineupCoreFit(acc, id) {
  const metrics = LINEUP_CORE[id];
  const sum = (acc.detail?.[id] ?? []).filter((d) => metrics.includes(d.mt.key)).reduce((total, d) => total + d.z, 0);
  return sum / metrics.length;
}

export function lineupSlotAlternative(acc, slot, profiles) {
  return profiles
    .filter((candidate) => candidate.line === slot.line && candidate.id !== slot.id && canPlayLineupSlot(acc, candidate))
    .sort((a, b) => (acc.fit?.[b.id] ?? 0) - (acc.fit?.[a.id] ?? 0) || lineupCoreFit(acc, b.id) - lineupCoreFit(acc, a.id))[0];
}

// Con perfiles casi empatados, pesan las responsabilidades principales del puesto.
export function lineupSlotFit(acc, slot, profiles = DEFAULT_FORMATION.profiles, archetype = null) {
  const other = lineupSlotAlternative(acc, slot, profiles);
  const fit = acc.fit?.[slot.id] ?? 0;
  if (!other) return fit;
  const gap = fit - (acc.fit?.[other.id] ?? 0);
  const close = Math.max(0, 1 - Math.abs(gap) / (2 * LINEUP_SLOT_MARGIN));
  const profileScore = gap * (1 - close) + 0.2 * close * (lineupCoreFit(acc, slot.id) - lineupCoreFit(acc, other.id));
  const archetypeEdge = lineupArchetypeFit(acc, slot.id, archetype) - lineupArchetypeFit(acc, other.id, archetype);
  // Si el desempate queda en cero a dos decimales, no invierte el encaje de partida.
  const score = Math.abs(profileScore) < LINEUP_SLOT_TIE_SCORE && gap !== 0 && profileScore * gap <= 0 ? Math.sign(gap) * Math.min(Math.abs(gap), LINEUP_SLOT_TIE_SCORE) : profileScore;
  const archetypeCloseness = Math.max(0, 1 - Math.abs(gap) / LINEUP_SLOT_MARGIN);
  return score + archetypeCloseness * archetypeEdge;
}

/**
 * @param {{get: (id: number, line: string) => string | number | null | undefined}} archetypes Arquetipo previsto para la línea.
 * @param {number} choiceBonus Prioridad de un puesto elegido a mano. Por encima de 1000 supera a ubicar a otro humano.
 */
export function suggestLineup(players, per, formation, slotChoices = new Map(), archetypes = new Map(), manualArchetypes = new Map(), choiceBonus = 100) {
  const profilesByLine = new Map(formation.lines.map(({ id }) => [id, formation.profiles.filter((slot) => slot.line === id)]));
  const allowed = (id, slot) => slot.line === 'goalkeeper' || lineupArchetypeAllows(manualArchetypes.get(id), slot.id);
  const explicitlyPicked = (id, slot) => slotChoices.get(id) === slot.id;
  const canPlay = (id, acc, slot) => allowed(id, slot) && (canPlayLineupSlot(acc, slot) || explicitlyPicked(id, slot));
  // Separa el cupo de banda para que el reparto entre líneas respete también su disponibilidad.
  const wideSlot = formation.profiles.find((slot) => slot.id === 'wm');
  // Con puestos o arquetipos elegidos a mano se cuentan los puestos exactos desde el reparto entre líneas.
  const lineSlots =
    manualArchetypes.size || slotChoices.size
      ? formation.profiles.map((slot) => ({ id: slot.line, cap: slot.cap, profile: slot }))
      : formation.lines.flatMap((line) =>
          line.id === wideSlot?.line
            ? [
                { ...line, cap: line.cap - wideSlot.cap },
                { ...line, cap: wideSlot.cap, profile: wideSlot },
              ]
            : [{ ...line, profile: null }],
        );
  const linePicks = assignLineup(players, lineSlots, (id, line) => {
    const acc = per.get(id).lines.get(line.id);
    if (!acc || acc.n < LINEUP_MIN || (line.profile && !canPlay(id, acc, line.profile))) return null;
    const reserved = line.profile && explicitlyPicked(id, line.profile) ? choiceBonus : 0;
    const profile = lineupProfile(
      acc,
      profilesByLine.get(line.id).filter((slot) => allowed(id, slot)),
      reserved ? line.profile.id : null,
    );
    return acc.lineScore + profile - lineupExperienceCost(per.get(id), acc) + reserved;
  });
  const picks = linePicks.filter((pick) => !pick.slot);
  for (const line of formation.lines) {
    const ids = linePicks.filter((pick) => pick.slot?.id === line.id).map((pick) => pick.id);
    const profiles = profilesByLine.get(line.id);
    if (profiles.length === 1) {
      picks.unshift(...ids.map((id) => ({ id, slot: profiles[0] })));
      continue;
    }
    const accOf = (id) => per.get(id).lines.get(line.id);
    const profilesFor = (id) => profiles.filter((slot) => allowed(id, slot));
    const fitOf = (id, slot) => (canPlay(id, accOf(id), slot) ? lineupSlotFit(accOf(id), slot, profilesFor(id), archetypes.get(id, line.id)) : null);
    const assignments = assignLineup(ids, profiles, (id, slot) => {
      const fit = fitOf(id, slot);
      // La reserva conserva prioridad entre asignaciones factibles sin dejar fuera a otro humano.
      return fit == null ? null : fit + (explicitlyPicked(id, slot) ? 10 : 0);
    });
    const free = new Map(profiles.map(({ id, cap }) => [id, cap]));
    for (const { slot } of assignments) {
      if (slot) free.set(slot.id, free.get(slot.id) - 1);
    }

    // Recupera el encaje inicial solo si todos los que prefieren ese puesto caben
    // en lugares ya libres. Si hay competencia, prevalece el reparto de equipo.
    const moves = new Map();
    for (const pick of assignments) {
      if (!pick.slot || slotChoices.get(pick.id) === pick.slot.id) continue;
      const acc = per.get(pick.id).lines.get(line.id);
      const eligibleProfiles = profilesFor(pick.id);
      const archetype = archetypes.get(pick.id, line.id);
      // Si el Mago queda de pivote, busca un puesto libre de creación con encaje parecido.
      const creativeRole =
        Number(archetype) === 11 && pick.slot.id === 'cdm'
          ? lineupSlotAlternative(
              acc,
              pick.slot,
              // El interior es una alternativa del simulador si el historial lo respalda.
              eligibleProfiles.filter((slot) => free.get(slot.id) && (slot.id === 'cam' || slot.id === 'cm')),
            )
          : null;
      const other = creativeRole ?? lineupSlotAlternative(acc, pick.slot, eligibleProfiles);
      if (!other || !free.get(other.id)) continue;
      const gap = (acc.fit?.[other.id] ?? 0) - (acc.fit?.[pick.slot.id] ?? 0);
      const adjustedGap = gap + lineupArchetypeFit(acc, other.id, archetype) - lineupArchetypeFit(acc, pick.slot.id, archetype);
      if (Math.abs(gap) >= LINEUP_SLOT_MARGIN || (!creativeRole && adjustedGap <= 0)) continue;
      const requests = moves.get(other) ?? [];
      requests.push(pick);
      moves.set(other, requests);
    }
    for (const [slot, requests] of moves) {
      if (requests.length > free.get(slot.id)) continue;
      for (const pick of requests) {
        pick.slot = slot;
        pick.score = fitOf(pick.id, slot);
      }
    }
    picks.unshift(...assignments);
  }
  // Si se llena el ataque, ofrece a los delanteros un puesto libre en el mediocampo ofensivo.
  const unplaced = picks.filter(({ slot }) => !slot);
  if (!unplaced.length) return picks;
  const attackingMidfield = { cam: 3, wm: 2, cm: 1 };
  const vacant = formation.profiles
    .filter(({ id }) => attackingMidfield[id])
    .map((slot) => ({ ...slot, cap: slot.cap - picks.filter((pick) => pick.slot?.id === slot.id).length }))
    .filter(({ cap }) => cap > 0);
  const assignedForwards = picks.filter((pick) => pick.slot?.line === 'forward').length;
  const availableForwards = formation.lines.find((line) => line.id === 'forward')?.cap;
  if (!vacant.length || assignedForwards !== availableForwards) return picks;
  const fallbackFit = (id, slot) => {
    const { lines } = per.get(id);
    const attack = lines.get('forward');
    if (!attack || attack.n < LINEUP_MIN || !allowed(id, slot)) return null;
    if (slot.id === 'wm' && lacksLineupWidth(lines.get('midfielder')?.detail?.wm ?? attack.detail?.wing)) return null;
    return attackingMidfield[slot.id] + lineupArchetypeFit(attack, slot.id, archetypes.get(id, slot.line));
  };
  const alternatives = assignLineup(
    unplaced.map(({ id }) => id),
    vacant,
    fallbackFit,
  ).map((pick) => ({ ...pick, fromAttack: Boolean(pick.slot) }));
  const placed = picks.filter(({ slot }) => slot);

  const free = new Map(vacant.map(({ id, cap }) => [id, cap]));
  for (const { slot } of alternatives) {
    if (slot) free.set(slot.id, free.get(slot.id) - 1);
  }

  // Primero incluye a quienes siguen fuera. Luego prueba adelantar a los que ya entraron.
  const moved = new Set();
  for (const alternative of alternatives.toSorted((a, b) => Number(a.fromAttack) - Number(b.fromAttack))) {
    if (alternative.slot?.id === 'cam') continue;
    const destinations = alternative.slot ? [alternative.slot] : vacant.filter(({ id }) => free.get(id) > 0);
    const candidates = placed.flatMap((pick) => {
      const current = pick.slot;
      if (!attackingMidfield[current.id] || (alternative.slot && current.id !== 'cam') || slotChoices.get(pick.id) === current.id || moved.has(pick.id)) return [];
      const score = fallbackFit(alternative.id, current);
      if (score == null) return [];
      const acc = per.get(pick.id).lines.get(current.line);
      return destinations.flatMap((slot) => {
        if (slot.id === current.id || !canPlay(pick.id, acc, slot)) return [];
        const cost = (acc.fit[current.id] ?? 0) - (acc.fit[slot.id] ?? 0);
        return cost < LINEUP_SLOT_MARGIN ? [{ pick, acc, slot, score, cost }] : [];
      });
    });
    const best = candidates.sort((a, b) => b.score - a.score || a.cost - b.cost)[0];
    if (!best) continue;
    if (!alternative.slot) free.set(best.slot.id, free.get(best.slot.id) - 1);
    alternative.slot = best.pick.slot;
    alternative.score = best.score;
    alternative.fromAttack = true;
    alternative.swappedWith = best.pick.id;
    moved.add(best.pick.id);
    best.pick.slot = best.slot;
    best.pick.score = lineupSlotFit(
      best.acc,
      best.slot,
      profilesByLine.get(best.slot.line).filter((slot) => allowed(best.pick.id, slot)),
      archetypes.get(best.pick.id, best.slot.line),
    );
  }
  return [...placed, ...alternatives];
}

/**
 * Formaciones que mejor encajan con quienes juegan: las que quedan a menos de un error típico de la
 * mejor. Solo compiten las que ubican a todos donde tienen suficientes partidos. No predice resultados.
 */
export function lineupFormationFits(players, per, archetypes, manualArchetypes) {
  const fits = FORMATIONS.flatMap((formation) => {
    const picks = suggestLineup(players, per, formation, undefined, archetypes, manualArchetypes);
    if (picks.some(({ slot, fromAttack }) => !slot || fromAttack)) return [];
    let score = 0;
    let variance = 0;
    for (const { id, slot } of picks) {
      const acc = per.get(id).lines.get(slot.line);
      score += acc.lineScore + lineupProfile(acc, [slot], slot.id) - lineupExperienceCost(per.get(id), acc);
      variance += acc.se ** 2;
    }
    return [{ id: formation.id, score, margin: Math.sqrt(variance) }];
  });
  if (!fits.length) return { status: 'none', ids: [] };
  const top = fits.reduce((best, fit) => (fit.score > best.score ? fit : best));
  const ids = fits.filter(({ score }) => top.score - score <= top.margin).map(({ id }) => id);
  return ids.length > FORMATIONS.length * LINEUP_FORMATION_SHARE ? { status: 'similar', ids: [] } : { status: 'best', ids };
}

/**
 * Aplica los puestos elegidos a mano, en orden. Se descarta el que deje sin puesto
 * a alguien ubicado por Automático o que deshaga una elección anterior.
 */
export function lineupWithChoices(players, per, formation, requested, archetypes, manualArchetypes) {
  const suggest = (ids, choices, bonus) => suggestLineup(ids, per, formation, choices, archetypes, manualArchetypes, bonus);
  const slotOf = (picks, id) => picks.find((pick) => pick.id === id)?.slot;
  const automatic = suggest(players, new Map());
  let applied = new Map();
  let picks = automatic;
  for (const [id, slotId] of requested) {
    const choices = new Map(applied).set(id, slotId);
    const keeps = (next) => automatic.every((pick) => !pick.slot || slotOf(next, pick.id)) && [...choices].every(([other, wanted]) => slotOf(next, other)?.id === wanted);
    let next = suggest(players, choices);
    // Si no cabe de entrada, fija la elección y deja que los demás se reubiquen.
    if (!keeps(next)) next = suggest(players, choices, 10000);
    if (!keeps(next)) {
      // Quien ya estaba fuera no puede ocupar el lugar que necesita alguien ubicado por Automático.
      const first = players.filter((player) => slotOf(automatic, player) || choices.has(player));
      const out = players.filter((player) => !first.includes(player)).map((player) => ({ id: player, slot: null, score: null }));
      next = [...suggest(first, choices, 10000), ...out];
    }
    if (!keeps(next)) continue;
    applied = choices;
    picks = next;
  }
  return { automatic, picks, applied };
}

/**
 * Reparte a los elegidos en `slots` ({cap}) maximizando la suma de `score(id, slot)`
 * (null = no puede ir ahí). Programación dinámica por cupos; quien no cabe queda fuera.
 */
export function assignLineup(players, slots, score) {
  const caps0 = slots.map((s) => s.cap);
  const memo = new Map();
  const solve = (i, caps) => {
    if (i === players.length) return { total: 0, picks: [] };
    const key = `${i}|${caps.join(',')}`;
    if (memo.has(key)) return memo.get(key);
    /** @type {any} */
    let best = null;
    slots.forEach((s, j) => {
      if (!caps[j]) return;
      const sc = score(players[i], s);
      if (sc == null) return;
      const next = caps.slice();
      next[j]--;
      const rest = solve(i + 1, next);
      if (rest && (!best || sc + rest.total > best.total)) best = { total: sc + rest.total, picks: [{ id: players[i], slot: s, score: sc }, ...rest.picks] };
    });
    // Sin lugar en sus líneas: queda fuera (muy penalizado, solo si no hay otra opción).
    const rest = solve(i + 1, caps);
    if (rest && (!best || rest.total - 1000 > best.total)) best = { total: rest.total - 1000, picks: [{ id: players[i], slot: null, score: null }, ...rest.picks] };
    memo.set(key, best);
    return best;
  };
  return solve(0, caps0)?.picks ?? [];
}

// ---------------------------------------------------------------------------
// Compañeros (antes "Duplas")
// ---------------------------------------------------------------------------

/**
 * Partidos del club con quién jugó cada uno (de state.timeline, con los filtros).
 * Map match_id -> { outcome, gf, ga, people: Map(person_id -> { name, rating }) }.
 * Si alguien jugó con dos cuentas en el mismo partido, su calificación se promedia.
 */
export function matchRoster(rows) {
  const out = new Map();
  for (const r of rows) {
    if (!out.has(r.match_id))
      out.set(r.match_id, {
        id: r.match_id,
        at: r.played_at,
        outcome: r.outcome,
        gf: r.goals_for,
        ga: r.goals_against,
        incomplete: r.incomplete,
        opp: r.opponent_skill_rating,
        gap: skillGap(r),
        people: new Map(),
      });
    const ppl = out.get(r.match_id).people;
    if (!ppl.has(r.person_id)) ppl.set(r.person_id, { name: r.person_name, ratings: [] });
    if (r.rating != null) ppl.get(r.person_id).ratings.push(Number(r.rating));
  }
  for (const m of out.values()) for (const p of m.people.values()) p.rating = p.ratings.length ? p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length : null;
  return out;
}
// La tabla descriptiva usa resultados brutos. Las coincidencias siempre
// empiezan cuando ambos jugadores ya aparecen en el período seleccionado.
export function teammateResults(all, people, fromDebut) {
  const games = all.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)));
  const debut = new Map();
  games.forEach((m, i) => {
    for (const id of m.people.keys()) if (!debut.has(id)) debut.set(id, i);
  });
  return people.map((p) => {
    const id = p.person_id;
    const since = games.slice(debut.get(id) ?? games.length);
    const withP = since.filter((m) => m.people.has(id));
    const missing = since.filter((m) => !m.people.has(id));
    const a = teamResults(withP),
      b = teamResults(fromDebut ? missing : games.filter((m) => !m.people.has(id)));
    const overlaps = [];
    for (const q of people) {
      if (q.person_id === id || q.matches < 5) continue;
      const shared = games.slice(Math.max(debut.get(id), debut.get(q.person_id))).filter((m) => !m.people.has(id));
      const n = shared.filter((m) => !m.people.has(q.person_id)).length;
      if (n >= 5 && n >= 0.8 * shared.length) overlaps.push({ name: q.person_name, n, total: shared.length });
    }
    return { p, a, b, overlaps, delta: a.winPct != null && b.winPct != null ? a.winPct - b.winPct : null };
  });
}

export const POINTS_OF = { win: 3, draw: 1, loss: 0 };

// ---------------------------------------------------------------------------
// Mejor jugador (EXPERIMENTAL). Fórmula aprobada por el usuario el 2026-11-16
// y ampliada el mismo día: criterios y pesos FIJOS (todos ven el
// mismo ranking) y un mínimo de partidos para entrar (BEST_MIN_*). No cambia ningún
// dato de EA: es un cálculo encima.
//
//   1. Cada criterio es un índice: 100 = promedio (de la posición, cuando aplica).
//      Calificación, ataque, defensa y pase se comparan con el promedio del club
//      en las posiciones que jugó, ponderado por sus minutos en cada una.
//   2. Dificultad: en esos cuatro, cada partido pesa según la
//      diferencia de nivel con el rival (ver difficultyOf, entre ×0,85 y ×1,15) y la media del
//      Pro. Lo bueno se multiplica; lo malo se divide. Desde la v2.40 la división ya
//      no premia (los datos no lo respaldan) y el promedio de los demás se ajusta
//      igual que los partidos del jugador.
//   3. Corrección por pocos partidos: 100 + (índice − 100) × PJ / (PJ + 5).
//   4. Nota 0–100: 50 + (índice − 100), recortada a [0, 100].
//   5. Puntaje = promedio ponderado de las notas. Si a alguien le falta un
//      criterio o un dato, su peso se reparte entre los demás (se avisa).
// ---------------------------------------------------------------------------

/**
 * Partidos que EA sumó a cada persona y no están guardados, con las filas de v_reconciliation de un club.
 * Suma las cuentas de la persona. Tener más partidos guardados en una cuenta no compensa lo que falta en otra.
 */
export function missingGamesByPerson(rows) {
  const missing = new Map();
  for (const { person_id, diff_games } of rows ?? []) {
    if (person_id != null && diff_games < 0) missing.set(person_id, (missing.get(person_id) ?? 0) - diff_games);
  }
  return missing;
}

// Para entrar hace falta el 20 % de los
// partidos del club en el rango filtrado y al menos 5 PJ (antes, solo el 30 %). El 20 % deja
// entrar antes a quien llega a mitad de temporada; el piso evita que al inicio de una
// temporada entre alguien con 1 o 2 partidos (el 5 es el mismo de la corrección).
export const BEST_MIN_SHARE = 0.15;
export const BEST_MIN_MATCHES = 5;
/** Partidos que hacen falta para entrar a Mejor jugador con `clubMatches` partidos del club. */
export const bestMinMatches = (clubMatches) => Math.max(BEST_MIN_MATCHES, Math.ceil(BEST_MIN_SHARE * clubMatches));
export const BEST_SHRINK_K = 5;
// Para servir de comparación en los promedios por posición
// hace falta el 15 % de los partidos del club y al menos 5 PJ (el mismo 5 de la corrección).
export const BEST_PEER_SHARE = 0.15;
export const BEST_PEER_MIN = 5;
// Nota: 50 + BEST_NOTE_PER_SD × (índice corregido − 100) / dispersión del criterio.
// La dispersión mínima evita que diferencias mínimas se agranden con pocos jugadores.
export const BEST_NOTE_PER_SD_1033 = 15;
export const BEST_NOTE_STRETCH = 1.5;
export const BEST_NOTE_PER_SD = BEST_NOTE_PER_SD_1033 * BEST_NOTE_STRETCH;
export const BEST_REFERENCE_SPREAD = 5;
export const BEST_SCALE_A_SPREAD = 10;
export const BEST_MIN_SPREAD = BEST_SCALE_A_SPREAD;
// En la fórmula, un amistoso vale la mitad que un
// partido de liga o de play-off. Los datos y las demás pestañas no cambian.
export const BEST_FRIENDLY_WEIGHT = 0.5;
// El umbral fijo solo se conserva para reproducir fórmulas históricas.
const BEST_IMPACT_MIN_WITHOUT = 5;
export const BEST_IMPACT_WINDOW = 20;
export const BEST_IMPACT_FULL = 15;
export const matchWeight = (t) => (t.match_type === 'friendlyMatch' ? BEST_FRIENDLY_WEIGHT : 1);
// Dentro de cada
// persona, la calificación de EA SUBE +0,18 por división más alta (±0,08), así que el
// premio de +5 % por división no se sostiene: queda en 0. El nivel del rival baja la
// calificación −0,24 por cada 100 (±0,06), la mitad de lo que corregía el factor
// proporcional: ahora es (nivel / medio) ^ 0,5.
export const DIV_STEP = 0; // antes 0,05 (+5 % por división sobre la 5ª)
export const RIVAL_ELASTICITY = 0.5;
export const RIVAL_CAP = 0.15; // factor del rival entre ×0,85 y ×1,15
export const LEVEL_CAP = 0.1; // factor de nivel del jugador entre ×0,90 y ×1,10
// El factor de nivel vale la mitad. Factor =
// (media del equipo / su media) ^ 0,5. Con los datos del 2026-11-22 (128 partidos con la
// media exacta) la calificación subía ~0,05 por punto de media (± 0,16), y el factor
// proporcional suponía ~0,10. Revisar con ~50 partidos por club.
export const LEVEL_ELASTICITY = 0.5;
// El factor de nivel se APAGA. La media del Pro
// también sube con consumibles (monedas ganadas o compradas con dinero real) y en otros
// modos, y se congela en el tope de la temporada; además, con nuestros partidos no se ve que
// cambie el rendimiento (+0,045 ± 0,08 de calificación por punto). Simulado antes: ningún
// puesto cambió. Se deja el cálculo para la revisión de los 50 partidos (true = volver a usarlo).
export const LEVEL_FACTOR_ON = false;

/**
 * Media del Pro de una cuenta el día del partido:
 * la foto diaria de ese día o la anterior más cercana; si el partido es anterior a
 * la primera foto, la primera. null si EA no tiene fotos de esa cuenta.
 */
export function levelOn(playername, playedAt) {
  const list = state.levels?.get(playername);
  if (!list?.length) return null;
  const day = String(playedAt).slice(0, 10);
  let best = list[0];
  for (const s of list) if (s.snapshot_date <= day) best = s;
  return Number(best.pro_overall);
}
export const BEST_CRITERIA = [
  {
    key: 'rating',
    label: 'Calificación frente a su posición',
    weight: 25,
    short: 'Su calificación de EA frente a la de los demás en esa posición.',
    help: 'Compara su calificación de EA con la de los demás compañeros habituales de su posición. Ajusta por la diferencia de nivel con el rival, por cuántos jugadores del club estuvieron en cancha y por la precisión de pase de sus compañeros en ese partido, en los dos sentidos. Este último ajuste se activa en cada posición cuando hay suficientes partidos. La calificación de EA sigue igual.',
  },
  {
    key: 'attack',
    label: 'Ataque frente a su posición',
    weight: 15,
    short: 'Goles, asistencias, acierto y otras acciones de ataque.',
    help: 'Compara goles más asistencias, acierto y otras acciones de ataque con los demás en su posición, con ajuste por la diferencia de nivel con el rival. Ve los datos en el desglose.',
  },
  {
    key: 'defense',
    label: 'Defensa frente a su posición',
    weight: 15,
    short: 'Entradas, intercepciones*, recuperaciones* y duelos aéreos*. En el arco, atajadas y goles recibidos.',
    help: 'Entradas, % de entradas ganadas, intercepciones*, recuperaciones*, balones quitados* y duelos aéreos* frente a su posición, ajustados por dificultad. Sus minutos de arquero se miden con % de atajadas, goles recibidos (menos es mejor), atajadas y vallas invictas.',
  },
  {
    key: 'passing',
    label: 'Pase frente a su posición',
    weight: 10,
    short: 'Precisión, cantidad y elección de pases*.',
    help: 'Compara la precisión, la cantidad y la elección de pases* con los demás en su posición, con ajuste por la diferencia de nivel con el rival. Los pases a fuera de juego* restan. Ve los datos en el desglose.',
  },
  // Las pérdidas por toque salen de Pase (pesaban
  // ~1,6 % del total) y son un criterio propio. Motivo: hay quien la amarra de más
  // y la termina perdiendo. Castiga perderla, no conducir: quien conduce mucho sin perderla no
  // pierde nada. Simulado antes con datos reales: ningún puesto cambió.
  // Suma "Amarra y la pierde*" (código 212,
  // SIN CONFIRMAR) y el criterio pasa de 10 a 15. Motivo: castigar a quien se queda con el
  // balón y lo pierde. La relación con más goles en contra que lo respaldó no se repitió en la
  // revisión del 2026-12-21: se mantiene por ahora y tiene una prueba fijada para la siguiente.
  {
    key: 'ballcare',
    label: 'Cuida el balón*',
    weight: 15,
    short: 'Cuántas veces pierde el balón por cada toque. Menos es mejor.',
    help: 'Compara pérdidas* y avisos «Amarra y la pierde*» por toque aproximado con los demás en su posición y ajusta por la diferencia de nivel con el rival. Menos pérdidas y avisos mejoran la nota. Los avisos parecen indicar pérdidas al retener el balón. Falta comprobar en el juego qué jugadas los activan.',
  },
  // Ubicación: su propio % en posición, sin compararlo con los demás de su posición
  // ni corregirlo por pocos partidos. La nota es el % tal cual.
  {
    key: 'positioning',
    label: 'Ubicación*',
    weight: 5,
    short: 'Qué parte de sus avisos de ubicación son «fuera de posición». Menos es mejor.',
    help: 'En minutos de campo, compara el porcentaje de avisos «fuera de posición» sobre todos los avisos de ubicación con el de los demás en su posición. Recibir menos avisos en proporción mejora la nota.',
  },
  {
    key: 'impact',
    label: 'Impacto en el equipo',
    weight: 5,
    short: 'Puntos del club con y sin el jugador, según el nivel del rival.',
    help: `Compara los puntos del club con y sin el jugador, menos los que suele sacar con esa diferencia de nivel, desde su primera aparición en el filtro. Agrupa partidos cercanos de igual número de humanos en ventanas móviles de ${BEST_IMPACT_WINDOW} partidos. El peso crece hasta ${BEST_IMPACT_FULL} partidos equivalentes. El resto se reparte entre los demás criterios.`,
  },
  {
    key: 'mvp',
    label: 'MVP ajustado',
    weight: 5,
    short: 'Su porcentaje de MVP, según el rival y los humanos en cancha.',
    help: 'Compara su porcentaje de MVP con el promedio de la clasificación. Cada premio se ajusta por la diferencia de nivel con el rival y el número de humanos de ambos equipos.',
  },
  {
    key: 'fairplay',
    label: 'Juego limpio',
    weight: 5,
    short: 'Tarjetas, penales cometidos* y faltas* por 90 min. Menos es mejor.',
    help: 'Sanciones por 90 min frente al promedio: roja 3, amarilla* 1, penal cometido* 1, falta* 0,25. Menos sanciones = más puntos.',
  },
  // Se quitó "Regularidad" (5). Medida con 91
  // partidos: las diferencias entre jugadores eran ruido (mitades par/impar r −0,21), las
  // caídas crecen con la media (r 0,59, premiaba calificaciones bajas) y un mal partido no
  // cuesta más que lo que suma uno bueno. Su peso se reparte en proporción entre los demás.
];

// Datos de cada criterio por posición. kind: 'p90' = por 90 min; 'ratio' = num / den.
// low: menos es mejor. w: peso dentro del criterio.
export const n = (k) => (t) => Number(t[k] ?? 0);
export const sum =
  (...ks) =>
  (t) =>
    ks.reduce((a, k) => a + Number(t[k] ?? 0), 0);
export const has =
  (...ks) =>
  (t) =>
    ks.every((k) => t[k] != null);
export const SUB = {
  attack: [
    { label: 'G+A por 90 min', w: 30, kind: 'p90', num: sum('goals', 'assists') },
    { label: 'Conversión de tiros', w: 15, kind: 'ratio', num: n('goals'), den: n('shots') },
    // Regates y rival superado no se relacionan con los
    // puntos (medido el 2026-12-02, cada uno contra sí mismo); los tiros sí. Se revisa periódicamente.
    { label: 'Regates por 90 min*', w: 5, kind: 'p90', num: n('dribbles_exp'), ok: has('dribbles_exp') },
    { label: 'Rivales superados por 90 min*', w: 5, kind: 'p90', num: n('beats_exp'), ok: has('beats_exp') },
    { label: 'Segundas asistencias por 90 min*', w: 10, kind: 'p90', num: n('second_assists_exp'), ok: has('second_assists_exp') },
    { label: 'Tiros por 90 min', w: 15, kind: 'p90', num: n('shots') },
    { label: '% de tiros a puerta*', w: 5, kind: 'ratio', num: n('shots_on_target_exp'), den: sum('shots_on_target_exp', 'shots_off_target_exp'), ok: has('shots_on_target_exp') },
    { label: 'Conducciones por 90 min*', w: 5, kind: 'p90', num: n('carries_exp'), ok: has('carries_exp') },
    { label: 'Faltas recibidas por 90 min*', w: 5, kind: 'p90', num: n('fouls_won_exp'), ok: has('fouls_won_exp') },
    // Selección de tiro, qué parte de sus tiros fueron desde el
    // área. Con los datos del 2026-11-22 se relaciona con los puntos del equipo (r 0,20) y casi
    // no repite lo que ya se cuenta (0,21 con G+A/90). Tiros por zona verificados (166/176).
    {
      label: '% de tiros desde el área*',
      w: 5,
      kind: 'ratio',
      num: sum('box_shots_on_exp', 'box_shots_off_exp'),
      den: sum('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'),
      ok: has('box_shots_on_exp'),
    },
  ],
  defense: [
    // La eficacia pesa 45 de 90 (antes 15) y la
    // cantidad 45 (antes 75). Medido el 2026-12-02: ir más a cortar no se relaciona con puntos ni con
    // goles recibidos; ganar más las entradas apunta a menos tiros rivales desde el área (no claro aún).
    // Se revisa en cada revisión periódica.
    { label: 'Entradas ganadas por 90 min', w: 10, kind: 'p90', num: n('tackles_made') },
    { label: '% de entradas ganadas', w: 45, kind: 'ratio', num: n('tackles_made'), den: n('tackle_attempts') },
    { label: 'Intercepciones por 90 min*', w: 15, kind: 'p90', num: n('interceptions_exp'), ok: has('interceptions_exp') },
    { label: 'Recuperaciones por 90 min*', w: 10, kind: 'p90', num: n('possession_won_exp'), ok: has('possession_won_exp') },
    { label: 'Balones quitados por 90 min*', w: 5, kind: 'p90', num: n('dispossessed_exp'), ok: has('dispossessed_exp') },
    { label: 'Duelos aéreos ganados por 90 min*', w: 5, kind: 'p90', num: n('aerial_duels_won_exp'), ok: has('aerial_duels_won_exp') },
    // Quitados "% de entradas limpias*" (código 164) y "Entradas peligrosas por 90*"
    // (163). Verificado el 2026-11-22 con los datos oficiales: 164 es igual a las entradas
    // ganadas (168 de 176 registros), así que el % daba ~100 % para todos; 163 es siempre
    // una parte de las entradas perdidas (175 de 176) y no coincide con las faltas (133 de
    // 176), así que no son "peligrosas". Los demás pesos se reparten solos (suman 90).
  ],
  // Arquero: se usa en los minutos que jugó de arquero.
  defenseGk: [
    { label: 'Arquero · % de atajadas', w: 50, kind: 'ratio', num: n('saves'), den: sum('saves', 'goals_conceded') },
    { label: 'Arquero · Goles recibidos por 90 min', w: 20, kind: 'p90', low: true, num: n('goals_conceded') },
    { label: 'Arquero · Atajadas por 90 min', w: 15, kind: 'p90', num: n('saves') },
    { label: 'Arquero · Vallas invictas por partido', w: 15, kind: 'ratio', num: n('clean_sheets_gk'), den: () => 1 },
  ],
  passing: [
    { label: 'Precisión de pase', w: 25, kind: 'ratio', num: n('passes_made'), den: n('pass_attempts') },
    { label: 'Pases completados por 90 min', w: 15, kind: 'p90', num: n('passes_made') },
    { label: 'Pases filtrados por 90 min*', w: 15, kind: 'p90', num: n('through_passes_exp'), ok: has('through_passes_exp') },
    // "Pérdidas por toque*" pasó a su propio criterio (SUB.ballcare, "Cuida el balón*").
    {
      label: '% de acierto en pases hacia adelante*',
      w: 10,
      kind: 'ratio',
      num: n('forward_passes_ok_exp'),
      den: sum('forward_passes_ok_exp', 'forward_passes_failed_exp'),
      ok: has('forward_passes_ok_exp'),
    },
    { label: '% de acierto en pases largos*', w: 5, kind: 'ratio', num: n('long_passes_ok_exp'), den: sum('long_passes_ok_exp', 'long_passes_failed_exp'), ok: has('long_passes_ok_exp') },
    { label: 'Pases al primer toque por 90 min*', w: 5, kind: 'p90', num: n('first_time_passes_exp'), ok: has('first_time_passes_exp') },
    { label: '% de mejores decisiones de pase*', w: 5, kind: 'ratio', num: n('best_option_exp'), den: sum('best_option_exp', 'should_have_passed_exp'), ok: has('best_option_exp') },
    { label: 'Pases a fuera de juego por 90 min*', w: 5, kind: 'p90', low: true, num: n('offside_passes_exp'), ok: has('offside_passes_exp') },
  ],
  // Criterio propio "Cuida el balón*". Pérdidas por cada vez
  // que tiene el balón (pases completados + conducciones*), no por 90 min, para no castigar a
  // quien participa más.
  ballcare: [
    { label: 'Pérdidas por toque*', w: 67, kind: 'ratio', low: true, num: n('possession_lost_exp'), den: sum('passes_made', 'carries_exp'), ok: has('possession_lost_exp', 'carries_exp') },
    // Código 212, SIN CONFIRMAR (ver el menú "Datos"). Un tercio del criterio (5 de 15).
    {
      label: '«Amarra y la pierde» por toque*',
      w: 33,
      kind: 'ratio',
      low: true,
      num: n('fb_use_the_ball_exp'),
      den: sum('passes_made', 'carries_exp'),
      ok: has('fb_use_the_ball_exp', 'carries_exp'),
    },
  ],
};

/**
 * Factor de dificultad de un partido: división × rival (1 si falta el dato).
 * Desde la 0.106.0 el rival se mide por la diferencia con
 * nuestro nivel ese día, no por su nivel solo. `base` = { level, gap }: medias del nivel de
 * los rivales y de la diferencia en los partidos del filtro. El nivel medio lleva la
 * diferencia a la misma escala de antes, así el exponente y el tope significan lo mismo.
 */
export function difficultyOf(t, base) {
  const div = Number(t.club_division);
  const fDiv = Number.isInteger(div) && div >= 1 && div <= 6 ? 1 + DIV_STEP * (6 - div) : 1;
  const gap = skillGap(t);
  const mean = base ? base.level + base.gap : 0;
  const fRival = gap != null && mean > 0 ? Math.min(1 + RIVAL_CAP, Math.max(1 - RIVAL_CAP, Math.max(0, (base.level + gap) / mean) ** RIVAL_ELASTICITY)) : 1;
  return fDiv * fRival;
}

/** Lo que un dato necesita de todo el club, igual para cada jugador: funciones y actuaciones de referencia por posición. */
function specReference(all, spec, peers, legacy) {
  const valid = (t) => (spec.ok ? spec.ok(t) : true) && Number(t.seconds_played ?? 0) > 0;
  const sizeF = teamSizeFactors(all, spec, valid);
  const num = (t) => spec.num(t) / sizeF(t);
  const value = (t) => (spec.low ? num(t) / t._d : num(t) * t._d);
  const denominator = (t) => (spec.kind === 'p90' ? Number(t.seconds_played) : spec.den(t));
  // 0.98.0 (corrección de un error): en un porcentaje, una actuación sin intentos no dice nada de
  // la eficacia. Antes contaba como partido y persona de referencia (subía peerTrust) y sumaba
  // minutos al jugador. Ahora no cuenta, salvo en el modo histórico.
  const exposed = (t) => legacy || spec.kind !== 'ratio' || Number(spec.den(t)) > 0;
  const byPosition = new Map();
  for (const t of peers) {
    if (!t.position) continue;
    let list = byPosition.get(t.position);
    if (!list) byPosition.set(t.position, (list = []));
    // La posición sigue teniendo compañeros aunque ninguno haya tenido intentos.
    const counts = valid(t) && exposed(t);
    // v2.40 (corrección de un error): el promedio de los demás se ajusta por la dificultad
    // y el nivel igual que los partidos del jugador. Antes solo se ajustaban los del
    // jugador, y en un club de división alta todos quedaban "por encima del promedio".
    list.push({ person: t.person_id, match: t.match_id, counts, v: counts ? value(t) : 0, d: counts ? denominator(t) : 0, mw: t._mw ?? 1 }); // Amistoso = ½
  }
  return { valid, exposed, num, denominator, byPosition };
}

/** MI-100 compara tasas por posición y combina los índices por minutos efectivos.
 * legacy reproduce la 0.90.0 solo para la revisión periódica.
 * `references` guarda la referencia de cada dato entre jugadores: solo vale para el mismo `all` y `peers`, sin cambios. */
export function roleIndex(rows, all, spec, peers = all, rotF = null, compared = new Set(), legacy = false, references = new Map()) {
  const rf = rotF?.get(spec)?.f ?? 1; // Compensación por rotar (solo Ataque)
  const self = rows[0]?.person_id;
  let reference = references.get(spec);
  if (!reference) references.set(spec, (reference = specReference(all, spec, peers, legacy)));
  const { valid, exposed, num, denominator, byPosition } = reference;
  const base = new Map();
  const positions = new Set();
  // La referencia del encuentro usa las mismas unidades que el histórico.
  // El peso del partido se aplica después, al acumular el dato del jugador.
  // El promedio de la posición sale solo de los jugadores del ranking (peers).
  for (const position of new Set(rows.map((t) => t.position))) {
    const b = { num: 0, den: 0, n: 0, people: new Map(), matches: new Map() };
    let any = false;
    for (const { person, match: id, counts, v, d, mw } of byPosition.get(position) ?? []) {
      if (person === self) continue;
      positions.add(position);
      if (!counts) continue;
      any = true;
      b.num += mw * v;
      b.den += mw * d;
      if (!legacy) {
        const match = b.matches.get(id);
        if (match) {
          match.num += v;
          match.den += d;
        } else b.matches.set(id, { num: 0 + v, den: 0 + d });
      }
      b.people.set(person, (b.people.get(person) ?? 0) + mw);
      b.n += mw;
    }
    if (any) base.set(position, b);
  }
  const mine = new Map();
  for (const t of rows) {
    // Sus minutos sin intentos tampoco pesan al repartir el dato entre sus posiciones.
    if (!valid(t) || !t.position || !exposed(t)) continue;
    const m = mine.get(t.position) ?? { num: 0, den: 0, sec: 0, expected: 0 };
    const mw = t._mw ?? 1;
    const fr = t._rotated ? rf : 1;
    m.num += mw * (spec.low ? num(t) / fr / t._d : (num(t) / fr) * t._d);
    const d = denominator(t);
    m.den += mw * d;
    const b = base.get(t.position);
    if (!legacy && b?.den) {
      const historical = b.num / b.den;
      const match = b.matches.get(t.match_id);
      const reference = match?.den ? (historical + match.num / match.den) / 2 : historical;
      m.expected += mw * d * reference;
    }
    m.sec += mw * Number(t.seconds_played);
    mine.set(t.position, m);
  }
  let acc = 0,
    w = 0;
  for (const [pos, m] of mine) {
    const b = base.get(pos);
    // Sin compañeros, estos minutos aportan índice 100. Un dato ausente
    // de un compañero existente sigue siendo desconocido.
    if (!legacy && !positions.has(pos)) {
      acc += m.sec;
      w += m.sec;
      continue;
    }
    if (!b || !b.den || !m.den) continue;
    const bv = legacy ? b.num / b.den : m.expected / m.den,
      mv = m.num / m.den;
    let r;
    if (spec.low && !legacy) r = bv + mv ? (2 * bv) / (bv + mv) : 1;
    else if (spec.low) r = mv === 0 ? (bv === 0 ? 1 : 2.5) : bv / mv;
    else r = bv === 0 ? (mv === 0 ? 1 : 2.5) : mv / bv;
    r = Math.min(2.5, Math.max(0.25, r));
    acc += m.sec * (1 + (r - 1) * peerTrust(b.n, referenceCount(b.people, legacy, self)));
    w += m.sec;
    if (m.sec > 0) compared.add(pos);
  }
  return w ? 100 * (acc / w) : null;
}

// Familias de arquetipo y su reparto de los 30
// puntos de ataque + defensa. Números según la comunidad (ver ARCHETYPES).
export const ARCH_FAMILY = {
  9: 'offensive',
  10: 'offensive',
  11: 'offensive',
  12: 'offensive',
  13: 'offensive',
  6: 'balanced',
  8: 'balanced',
  3: 'defensive',
  4: 'defensive',
  5: 'defensive',
  7: 'defensive',
};
export const ARCH_SPLIT = { offensive: { attack: 20, defense: 10 }, balanced: { attack: 15, defense: 15 }, defensive: { attack: 10, defense: 20 } };
export const archFamily = (id) => ARCH_FAMILY[Number(id)] ?? 'balanced';
/** Familia solo si el arquetipo es conocido (sin suponer "equilibrado"); null si falta o es desconocido. */
export const knownArchFamily = (id) => (id == null ? null : (ARCH_FAMILY[Number(id)] ?? null));

/**
 * Jugadores en cancha. Con menos humanos cada uno toca
 * más el balón y sus datos por 90 min se inflan. Para cada dato por 90, factor = lo que
 * produce el club por 90 min con ese número de humanos ÷ lo que produce en general,
 * acercado a 1 con pocos partidos (n ÷ (n + 5)) y recortado a ×0,5–×2. Los % no se ajustan.
 */
export function teamSizeFactors(all, spec, valid) {
  if (spec.kind !== 'p90') return () => 1;
  const by = new Map();
  let num = 0,
    sec = 0;
  for (const t of all) {
    if (!valid(t)) continue;
    const k = Number(t.team_size) || 0,
      mw = t._mw ?? 1;
    const b = by.get(k) ?? { num: 0, sec: 0, ids: new Set() };
    b.num += mw * spec.num(t);
    b.sec += mw * Number(t.seconds_played);
    b.ids.add(t.match_id);
    by.set(k, b);
    num += mw * spec.num(t);
    sec += mw * Number(t.seconds_played);
  }
  const overall = sec ? num / sec : 0;
  const f = new Map();
  for (const [k, b] of by) {
    const raw = overall > 0 && b.sec ? b.num / b.sec / overall : 1;
    const n = b.ids.size; // partidos con ese número de humanos
    const shrunk = 1 + (raw - 1) * (n / (n + BEST_SHRINK_K));
    f.set(k, Math.min(2, Math.max(0.5, shrunk)));
  }
  return (t) => f.get(Number(t.team_size) || 0) ?? 1;
}

// Solo cambia la diversidad de la referencia, no el promedio observado.
// Cada mapa corresponde a un dato y una posición. 0.90 conserva personas enteras.
export const BEST_PEER_FULL = 10;
function referenceCount(people, legacy, self) {
  let count = 0;
  for (const [id, n] of people) if (id !== self) count += legacy ? 1 : Math.min(1, n / BEST_PEER_FULL);
  return count;
}

export const BEST_PEER_PEOPLE_K = 1;
export function peerTrust(peerMatches, peerPeople) {
  if (!(peerMatches > 0) || !(peerPeople > 0)) return 0;
  return (peerMatches / (peerMatches + BEST_SHRINK_K)) * (peerPeople / (peerPeople + BEST_PEER_PEOPLE_K));
}

/** Dato de Ubicación* (ver bestIndices): avisos fuera de posición ÷ todos los avisos de ubicación. */
export const POSITIONING_SPEC = {
  label: 'Fuera de posición %*',
  w: 1,
  kind: 'ratio',
  low: true,
  num: (t) => Number(t.out_of_position_exp ?? 0),
  den: (t) => Number(t.in_position_exp ?? 0) + Number(t.out_of_position_exp ?? 0),
  ok: (t) => t.in_position_exp != null,
};

/** Índice compuesto de un criterio: promedio ponderado de sus datos (los que faltan se omiten). */
export function compositeIndex(rows, all, specs, peers = all, rotF = null, compared = new Set(), legacy = false, references = new Map()) {
  const parts = specs.map((s) => ({ label: s.label, w: s.w, v: roleIndex(rows, all, s, peers, rotF, compared, legacy, references) }));
  const ok = parts.filter((x) => x.v != null);
  const ws = ok.reduce((a, x) => a + x.w, 0);
  return { v: ws ? ok.reduce((a, x) => a + x.v * x.w, 0) / ws : null, parts };
}

export const BEST_SUPPLY_MIN_MINUTES = 45;
export const BEST_SUPPLY_MIN_ROWS = 30;
export const BEST_SUPPLY_MIN_MATCHES = 20;
export const BEST_SUPPLY_MIN_PEOPLE = 2;
export const BEST_SUPPLY_MIN_ROWS_PER_PERSON = 8;
const BEST_SUPPLY_SLOPE_CAP = 0.5;
const BEST_SUPPLY_DELTA_CAP = 0.5;
const hasSupplyValue = (value) => value != null && value !== '' && Number.isFinite(Number(value));

/** @typedef {(row: any, peers: any[]) => number | null} BestSupplyComponent */

/**
 * La revisión local puede añadir un segundo dato que se estandariza por separado.
 * @param {BestSupplyComponent} [extraComponent]
 */
export function bestSupply(rows, extraComponent) {
  const matches = new Map();
  for (const row of rows) {
    if (!matches.has(row.match_id)) matches.set(row.match_id, []);
    matches.get(row.match_id).push(row);
  }
  const samples = new Map(Object.keys(POS_SHORT).map((position) => [position, []]));
  for (const match of matches.values()) {
    if (match.length < 2 || match.some((row) => row.incomplete || row.winner_by_dnf)) continue;
    const humans = match.filter((row) => row.person_id != null && Number(row.seconds_played) > 0);
    for (const row of humans) {
      if (!samples.has(row.position) || Number(row.seconds_played) < BEST_SUPPLY_MIN_MINUTES * 60 || !hasSupplyValue(row.rating)) continue;
      const peers = humans.filter((peer) => peer.person_id !== row.person_id);
      if (!peers.every((peer) => hasSupplyValue(peer.passes_made) && hasSupplyValue(peer.pass_attempts))) continue;
      const attempts = peers.reduce((sum, peer) => sum + Number(peer.pass_attempts), 0);
      if (attempts <= 0) continue;
      const completed = peers.reduce((sum, peer) => sum + Number(peer.passes_made), 0);
      const x = [completed / attempts];
      if (extraComponent) {
        const extra = extraComponent(row, peers);
        if (extra == null) continue;
        x.push(extra);
      }
      samples.get(row.position).push({ row, rating: Number(row.rating), x });
    }
  }
  const deltas = new Map();
  const positions = new Map();
  for (const [position, sample] of samples) {
    const matches = new Set(sample.map(({ row }) => row.match_id)).size;
    const counts = new Map();
    for (const { row } of sample) counts.set(row.person_id, (counts.get(row.person_id) ?? 0) + 1);
    const people = [...counts.values()].filter((count) => count >= BEST_SUPPLY_MIN_ROWS_PER_PERSON).length;
    const active = sample.length >= BEST_SUPPLY_MIN_ROWS && matches >= BEST_SUPPLY_MIN_MATCHES && people >= BEST_SUPPLY_MIN_PEOPLE;
    const summary = { rows: sample.length, matches, people, active, slope: 0, delta: 0 };
    positions.set(position, summary);
    if (!active) continue;

    // Centrar la suma en el primer valor conserva una desviación de cero para datos constantes.
    const means = sample[0].x.map((first, i) => first + sample.reduce((sum, { x }) => sum + (x[i] - first), 0) / sample.length);
    const deviations = means.map((mean, i) => Math.sqrt(sample.reduce((sum, { x }) => sum + (x[i] - mean) ** 2, 0) / sample.length));
    const standardized = sample.map(({ row, rating, x }) => ({
      row,
      rating,
      S: x.reduce((sum, value, i) => sum + (deviations[i] ? (value - means[i]) / deviations[i] : 0), 0) / x.length,
    }));
    // Quien tiene una sola actuación no aporta a la pendiente. Incluirlo restaría grados de libertad.
    const repeated = standardized.filter(({ row }) => counts.get(row.person_id) > 1);
    const fit = olsFE(repeated, 'rating', ['S'], ({ row }) => row.person_id);
    const slope = Math.max(0, Math.min(BEST_SUPPLY_SLOPE_CAP, fit?.b ?? 0));
    summary.slope = slope;
    if (!slope) continue;
    let deltaSum = 0;
    for (const { row, S } of standardized) {
      const delta = -Math.max(-BEST_SUPPLY_DELTA_CAP, Math.min(BEST_SUPPLY_DELTA_CAP, slope * S));
      deltas.set(row, delta);
      deltaSum += delta;
    }
    summary.delta = deltaSum / sample.length;
  }
  return { deltas, positions };
}

/**
 * Índices de cada criterio por persona (sin corregir) y el desglose de los compuestos.
 * @param {boolean | BestSupplyComponent} supply
 * @param {boolean} impactByFactor Impacto con los puntos multiplicados por la dificultad, como hasta la 0.106.0
 * @param {typeof ARCH_SPLIT} archSplit reparto de ataque y defensa por familia; otro valor solo se usa para simular
 */
export function bestIndices(
  people,
  timeline,
  peerIds = new Set(people.map((p) => p.person_id)),
  legacy = false,
  position = null,
  previousImpact = legacy,
  supply = true,
  impactByFactor = previousImpact,
  archSplit = ARCH_SPLIT,
) {
  const out = new Map(people.map((p) => [p.person_id, { sub: {} }]));
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const roster = [...matchRoster(timeline).values()];
  const levels = roster.filter((m) => m.gap != null);
  const rivalBase = levels.length ? { level: avg(levels.map((m) => Number(m.opp))), gap: avg(levels.map((m) => m.gap)) } : null;
  // Nivel: la misma actuación vale más con una media del Pro más baja.
  // Factor = media del equipo / su media ese día, entre ×0,90 y ×1,10; se combina con la dificultad.
  // Media del partido (022, por arquetipo) si existe; si no, la foto diaria (aproximada).
  // Un partido abandonado cuenta según los minutos que duró (el mayor tiempo de
  // juego de sus jugadores ÷ 90 min). Los datos se siguen mostrando tal cual.
  const matchSec = new Map();
  for (const t of timeline) matchSec.set(t.match_id, Math.max(matchSec.get(t.match_id) ?? 0, Number(t.seconds_played ?? 0)));
  const abandonedWeight = (t) => (t.incomplete ? Math.min(1, Math.max(0.05, (matchSec.get(t.match_id) ?? 0) / 5400)) : 1);
  const withLevel = timeline.map((t) => ({ ...t, _exact: t.pro_overall != null, _ovr: t.pro_overall != null ? Number(t.pro_overall) : levelOn(t.playername, t.played_at) }));
  const meanOvr = avg(withLevel.map((t) => t._ovr).filter((v) => v != null));
  const rows = withLevel.map((t) => {
    const diff = difficultyOf(t, rivalBase);
    const lvl = LEVEL_FACTOR_ON && t._ovr && meanOvr ? Math.min(1 + LEVEL_CAP, Math.max(1 - LEVEL_CAP, (meanOvr / t._ovr) ** LEVEL_ELASTICITY)) : 1;
    return Object.assign(t, { _diff: diff, _lvl: lvl, _d: diff * lvl, _mw: matchWeight(t) * abandonedWeight(t) }); // t ya es una copia
  });
  // La calificación de EA sube con menos humanos en
  // cancha (8,13 con 2 frente a 7,17 con 3 al 18-nov). Factor por número de humanos =
  // calificación media del club con ese número ÷ la general, acercado a 1 con
  // n ÷ (n + 5) partidos y recortado a ×0,8–×1,25. _rat = calificación ÷ factor.
  {
    const by = new Map();
    let s = 0,
      w = 0;
    for (const t of rows) {
      if (t.rating == null) continue;
      const k = Number(t.team_size) || 0;
      const b = by.get(k) ?? { s: 0, w: 0, ids: new Set() };
      b.s += t._mw * Number(t.rating);
      b.w += t._mw;
      b.ids.add(t.match_id);
      by.set(k, b);
      s += t._mw * Number(t.rating);
      w += t._mw;
    }
    const overall = w ? s / w : 0;
    const f = new Map(
      [...by].map(([k, b]) => {
        const raw = overall && b.w ? b.s / b.w / overall : 1;
        const n = b.ids.size;
        return [k, Math.min(1.25, Math.max(0.8, 1 + (raw - 1) * (n / (n + BEST_SHRINK_K))))];
      }),
    );
    for (const t of rows) {
      t._sizeF = f.get(Number(t.team_size) || 0) ?? 1;
      t._rat = t.rating == null ? null : Number(t.rating) / t._sizeF;
    }
  }
  const supplyDeltas = !legacy && supply ? bestSupply(rows, typeof supply === 'function' ? supply : undefined).deltas : new Map();
  const mwOf = new Map(rows.map((t) => [t.match_id, t._mw]));
  // Impacto usa los puntos menos los esperados ante ese
  // rival. El factor casi no corregía y una derrota valía 0 contra cualquiera.
  const { expected } = expectedPoints(timeline);
  const impactPoints = new Map();
  for (const t of rows)
    if (!impactPoints.has(t.match_id)) impactPoints.set(t.match_id, impactByFactor ? t._diff * (POINTS_OF[t.outcome] ?? 0) : Object.hasOwn(POINTS_OF, t.outcome) ? pointsOverExpected(t, expected) : 0);
  // El contexto del encuentro conserva la plantilla real y la duración completa.
  const appearances = position ? rows.filter((t) => t.position === position) : rows;
  const byPerson = new Map();
  for (const t of appearances) {
    if (!byPerson.has(t.person_id)) byPerson.set(t.person_id, []);
    byPerson.get(t.person_id).push(t);
  }
  // Posición principal de cada uno (la de más minutos en el rango); las demás son "rotó".
  // En la posición principal, otro arquetipo que el habitual ahí = "rotó de arquetipo".
  {
    const { mainPos, mainArch } = mainPositionAndArchetype(rows);
    for (const t of rows) {
      t._rotated = t.position !== mainPos.get(t.person_id);
      t._archRotated = isArchRotated(t, mainPos, mainArch);
    }
  }
  // Cuánto se descuenta al rotar, calculado con estos mismos partidos (ver rotationRatingCost).
  const rotCost = rotationRatingCost(timeline);
  const rotFactor = legacy ? rotCost.factor : 1;
  const archFactor = rotationRatingCost(timeline, 'archetype').factor;
  const atkF = legacy ? rotationAttackFactors(timeline) : new Map(); // Datos de Ataque con baja clara al rotar

  // Calificación frente a la posición, con dificultad: Σ seg × (calif × d / promedio de la posición) / Σ seg.
  // Los promedios por posición salen solo de los
  // jugadores con al menos el 15 % de los partidos del club y 5 PJ (peerIds), para que
  // un jugador ocasional no baje ni suba el promedio contra el que se comparan los demás.
  const peerRows = appearances.filter((t) => peerIds.has(t.person_id));
  // Desde aquí las filas ya no cambian: la referencia de cada dato sirve para todos los jugadores.
  const references = new Map();
  const posAvg = new Map();
  for (const t of peerRows) {
    if (t.rating == null || !t.position) continue;
    // El promedio se ajusta igual que el jugador (calificación × dificultad y nivel).
    const e = posAvg.get(t.position) ?? { s: 0, n: 0, people: new Map() };
    e.people.set(t.person_id, (e.people.get(t.person_id) ?? 0) + t._mw);
    e.s += t._mw * t._rat * t._d;
    e.n += t._mw;
    posAvg.set(t.position, e);
  }
  for (const p of people) {
    const mine = byPerson.get(p.person_id) ?? [];
    const compared = new Set();
    // Promedio de los DEMÁS en la posición (se le restan sus propios partidos).
    const own = new Map();
    for (const t of mine) {
      if (t.rating == null || !t.position) continue;
      const e = own.get(t.position) ?? { s: 0, n: 0 };
      e.s += t._mw * t._rat * t._d;
      e.n += t._mw;
      own.set(t.position, e);
    }
    let num = 0,
      den = 0;
    for (const t of mine) {
      const pa = posAvg.get(t.position),
        o = own.get(t.position);
      if (t.rating == null || !o) continue;
      const peerN = (pa?.n ?? 0) - o.n;
      if (!pa || peerN <= 1e-9) {
        if (!legacy) {
          const seconds = t._mw * Number(t.seconds_played ?? 0);
          num += seconds;
          den += seconds;
        }
        continue;
      }
      // El delta solo entra en la actuación propia. Si se incorpora al factor por humanos o
      // al promedio de la posición, se mueve la referencia y el efecto puede invertirse.
      const ownRating = (Number(t.rating) + (supplyDeltas.get(t) ?? 0)) / t._sizeF;
      const r = (ownRating * t._d) / ((pa.s - o.s) / peerN) / (t._rotated ? rotFactor : t._archRotated ? archFactor : 1);
      const w = t._mw * (Number(t.seconds_played ?? 0) || 1);
      num += w * (1 + (r - 1) * peerTrust(peerN, referenceCount(pa.people, legacy, p.person_id)));
      den += w;
      compared.add(t.position);
    }
    const o = out.get(p.person_id);
    o.compared = compared;
    o.rating = den ? 100 * (num / den) : null;
    o.difficulty = avg(mine.map((t) => t._diff));
    o.level = avg(mine.map((t) => t._lvl));
    o.ovr = avg(mine.map((t) => t._ovr).filter((v) => v != null));
    o.meanOvr = meanOvr;
    o.exactLevels = mine.filter((t) => t._exact).length;
    o.levelRows = mine.length;
    // Por posición: los minutos de arquero se miden con la
    // defensa de arquero y no cuentan en el ataque; los de campo, con la de campo.
    // Si jugó de las dos formas, la defensa combina ambas según sus minutos.
    const field = mine.filter((t) => t.position !== 'goalkeeper');
    const keeper = mine.filter((t) => t.position === 'goalkeeper');
    const secs = (list) => list.reduce((a, t) => a + t._mw * Number(t.seconds_played ?? 0), 0);
    // Partidos efectivos (amistoso = ½) para la corrección por pocos partidos.
    o.effMatches = [...new Map(mine.map((t) => [t.match_id, t._mw])).values()].reduce((a, v) => a + v, 0);
    const att = field.length ? compositeIndex(field, rows, SUB.attack, peerRows, atkF, compared, legacy, references) : null;
    o.attack = att?.v ?? null;
    o.sub.attack = att?.parts;
    const defF = field.length ? compositeIndex(field, rows, SUB.defense, peerRows, null, compared, legacy, references) : null;
    const soloKeeper = !legacy && keeper.length && !peerRows.some((t) => t.position === 'goalkeeper' && t.person_id !== p.person_id);
    const defK = soloKeeper ? { v: 100, parts: [] } : keeper.length ? compositeIndex(keeper, rows, SUB.defenseGk, peerRows, null, compared, legacy, references) : null;
    const parts = [
      [defF, secs(field)],
      [defK, secs(keeper)],
    ].filter(([c, s]) => c?.v != null && s > 0);
    const ws = parts.reduce((a, [, s]) => a + s, 0);
    o.defense = ws ? parts.reduce((a, [c, s]) => a + c.v * s, 0) / ws : null;
    o.sub.defense = [...(defF?.parts ?? []), ...(defK?.parts ?? [])];
    o.keeperShare = mine.length ? secs(keeper) / (secs(mine) || 1) : 0;
    o.rotatedShare = mine.length ? secs(mine.filter((t) => t._rotated)) / (secs(mine) || 1) : 0; // 0.60.0
    o.rotFactor = rotFactor;
    o.rotPeople = rotCost.people;
    o.rotAttack = [...atkF.values()];
    o.archRotatedShare = mine.length ? secs(mine.filter((t) => t._archRotated)) / (secs(mine) || 1) : 0; // 0.63.0
    o.archFactor = archFactor;
    // Ataque y defensa (30 % entre los dos) se reparten según la familia del
    // arquetipo de cada partido de campo, por minutos. Sin arquetipo conocido: 15/15.
    const fs = secs(field);
    const share = (fam) => (fs ? secs(field.filter((t) => archFamily(t.archetype_id) === fam)) / fs : 0);
    o.families = Object.fromEntries(Object.keys(archSplit).map((f) => [f, share(f)]));
    o.weights = fs ? Object.fromEntries(['attack', 'defense'].map((k) => [k, Object.entries(o.families).reduce((a, [f, s]) => a + s * archSplit[f][k], 0)])) : null;
    const pas = compositeIndex(mine, rows, SUB.passing, peerRows, null, compared, legacy, references);
    o.passing = pas.v;
    o.sub.passing = pas.parts;
    const care = compositeIndex(mine, rows, SUB.ballcare, peerRows, null, compared, legacy, references);
    o.ballcare = care.v;
    o.sub.ballcare = care.parts;
  }
  // Si jugó pero nadie más jugó sus posiciones, el criterio frente a la posición queda
  // neutro (100): ni premia ni castiga. Sin esto, su peso se repartía entre el resto.
  for (const p of people) {
    const o = out.get(p.person_id);
    const mine = byPerson.get(p.person_id) ?? [];
    const hasField = mine.some((t) => t.position !== 'goalkeeper');
    const can = { rating: mine.length > 0, passing: mine.length > 0, ballcare: mine.length > 0, attack: hasField, defense: mine.length > 0 };
    o.neutral = Object.keys(can).filter((k) => can[k] && o[k] == null);
    for (const k of o.neutral) o[k] = 100;
  }
  // Ubicación*: % de avisos "fuera de posición"
  // frente a los DEMÁS en su misma posición (como los otros criterios; menos es mejor), solo minutos
  // de campo. Antes (hasta la 0.65.0) era su % en posición tal cual: todos sacaban 79–99 y castigaba
  // a los delanteros, que salen más por naturaleza.
  const fieldPeers = peerRows.filter((t) => t.position !== 'goalkeeper');
  const fieldReferences = new Map();
  for (const p of people) {
    const mine = (byPerson.get(p.person_id) ?? []).filter((t) => t.position !== 'goalkeeper');
    const o = out.get(p.person_id);
    o.positioning = mine.length ? roleIndex(mine, rows, POSITIONING_SPEC, fieldPeers, null, o.compared, legacy, fieldReferences) : null;
    o.uncomparedPositions = [...new Set((byPerson.get(p.person_id) ?? []).map((t) => t.position).filter(Boolean))].filter((pos) => !o.compared.has(pos));
  }
  // Arqueros del club en el rango: con uno solo, sus índices de arquero dan 100 (no hay con quién compararlo).
  const keepers = new Set(rows.filter((t) => t.position === 'goalkeeper').map((t) => t.person_id));
  for (const p of people) out.get(p.person_id).onlyKeeper = keepers.size === 1 && keepers.has(p.person_id);
  const sizeOf = new Map(timeline.map((t) => [t.match_id, Number(t.team_size) || 0]));
  const games = roster.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)));
  for (const p of people) {
    const id = p.person_id;
    const o = out.get(id);
    const debut = games.findIndex((m) => m.people.has(id));
    const playedHere = position ? new Set((byPerson.get(id) ?? []).map((t) => t.match_id)) : null;
    const span = previousImpact ? 1 : BEST_IMPACT_WINDOW;
    const groups = new Map();
    // Cada partido pertenece a 20 ventanas, incluidas las parciales en los bordes.
    // Otra posición ocupa su lugar cronológico sin sumarse a ningún grupo.
    for (let i = previousImpact ? 0 : debut; i >= 0 && i < games.length; i++) {
      const m = games[i];
      const present = m.people.has(id);
      if (present && playedHere && !playedHere.has(m.id)) continue;
      const size = sizeOf.get(m.id);
      const weight = mwOf.get(m.id) ?? 1;
      const points = (weight * impactPoints.get(m.id) * 100) / 3;
      for (let offset = 0; offset < span; offset++) {
        const start = previousImpact ? 0 : i - offset;
        let window = groups.get(start);
        if (!window) groups.set(start, (window = new Map()));
        let g = window.get(size);
        if (!g) window.set(size, (g = { yes: 0, no: 0, a: 0, b: 0 }));
        if (present) {
          g.yes += weight;
          g.a += points;
        } else {
          g.no += weight;
          g.b += points;
        }
      }
    }
    let num = 0,
      den = 0,
      nMin = 0,
      nWithout = 0;
    for (const window of groups.values())
      for (const { yes, no, a, b } of window.values()) {
        if (!yes || !no) continue;
        const weight = (yes * no) / (yes + no);
        num += weight * (a / yes - b / no);
        den += weight;
        nMin += Math.min(yes, no);
        nWithout += no;
      }
    // Deshacer el solapamiento para que una ausencia nunca cuente más de una vez.
    o.impactWithout = nWithout / span;
    o.impactN = nMin / span;
    o.impact = den && (!previousImpact || nWithout >= BEST_IMPACT_MIN_WITHOUT) ? 100 + num / den : null;
    if (o.impact == null && debut >= 0) o.impactNeutral = true;
  }
  // El MVP se elige entre los humanos de LOS DOS equipos (verificado el
  // 2026-11-22), así que cada MVP vale según el total de humanos en cancha: nuestros
  // + del rival (023). Si falta el dato del rival, se usa el promedio de los rivales.
  const oppOf = new Map(rows.filter((t) => t.opponent_humans != null).map((t) => [t.match_id, Number(t.opponent_humans)]));
  const meanOpp = avg([...oppOf.values()]) ?? 0;
  const totalHumans = (t) => (Number(t.team_size) || 0) + (oppOf.get(t.match_id) ?? meanOpp);
  const meanTotal = avg(roster.map((m) => (sizeOf.get(m.id) ?? 0) + (oppOf.get(m.id) ?? meanOpp)).filter((v) => v > 0)) || 1;
  // MVP frente al promedio de los que entran (amistoso = ½).
  const mvpPct = (p) => {
    const mine = byPerson.get(p.person_id) ?? [];
    const n = mine.reduce((a, t) => a + t._mw, 0);
    // Cada MVP vale según la dificultad del partido y su nivel (_d), y según
    // cuántos humanos había en cancha: ganarlo entre 8 vale el doble que entre 4. Se
    // divide por el promedio para no inflar el total.
    return n ? (100 * mine.reduce((a, t) => a + (t.is_mom ? t._mw * t._d * ((totalHumans(t) || meanTotal) / meanTotal) : 0), 0)) / n : null;
  };
  const mvps = new Map(people.map((p) => [p.person_id, mvpPct(p)]));
  const mvpMean = avg([...mvps.values()].filter((v) => v != null));
  for (const p of people) {
    const v = mvps.get(p.person_id);
    out.get(p.person_id).mvp = mvpMean && v != null ? (100 * v) / mvpMean : null;
  }
  // Juego limpio: puntos de sanción por 90 (roja 3, amarilla* 1, penal* 1, falta* 0,25) frente al promedio.
  const sanction = (p) => {
    const mine = byPerson.get(p.person_id) ?? [];
    const sec = mine.reduce((a, t) => a + t._mw * Number(t.seconds_played ?? 0), 0);
    if (!sec) return null;
    // Lo malo se divide por la dificultad y el nivel (_d), como en los otros criterios.
    const pts = mine.reduce(
      (a, t) => a + (t._mw / t._d) * (3 * Number(t.red_cards ?? 0) + Number(t.yellow_cards_exp ?? 0) + Number(t.penalties_conceded_exp ?? 0) + 0.25 * Number(t.fouls_exp ?? 0)),
      0,
    );
    return (pts * 5400) / sec;
  };
  const sanctions = new Map(people.map((p) => [p.person_id, sanction(p)]));
  const sMean = avg([...sanctions.values()].filter((v) => v != null));
  for (const p of people) {
    const s = sanctions.get(p.person_id);
    // ε evita dividir por cero: quien no tiene sanciones queda arriba, sin un índice infinito.
    const eps = Math.max(0.05, 0.1 * (sMean ?? 0));
    out.get(p.person_id).fairplay = s == null || sMean == null ? null : (100 * (sMean + eps)) / (s + eps);
  }
  // "Regularidad" se quitó de la fórmula (ver BEST_CRITERIA).
  return out;
}

export function matchesInPosition(timeline, position) {
  const matches = new Map();
  for (const t of timeline) {
    if (t.position !== position) continue;
    if (!matches.has(t.person_id)) matches.set(t.person_id, new Set());
    matches.get(t.person_id).add(t.match_id);
  }
  return new Map([...matches].map(([id, ids]) => [id, ids.size]));
}

/**
 * Dificultad por el nivel del rival solo, como hasta la 0.105.0: si nuestro nivel es siempre
 * el medio de los rivales, la diferencia equivale a ese cálculo (nivel ÷ nivel medio).
 */
function withConstantClubSkill(timeline) {
  const levels = [...new Map(timeline.filter((t) => t.opponent_skill_rating != null).map((t) => [t.match_id, Number(t.opponent_skill_rating)])).values()];
  if (!levels.length) return timeline;
  const level = levels.reduce((a, v) => a + v, 0) / levels.length;
  return timeline.map((t) => ({ ...t, club_skill_rating: level }));
}

/** Ranking del mejor jugador con el desglose de cada criterio. */
export function computeBest(
  ranking = state.ranking,
  timeline = state.timeline,
  {
    minSpread = BEST_MIN_SPREAD,
    legacy = false,
    position = null,
    previousImpact = legacy,
    formula1033 = false,
    notePerSd = formula1033 ? BEST_NOTE_PER_SD_1033 : BEST_NOTE_PER_SD,
    supply = /** @type {boolean | BestSupplyComponent} */ (true),
    rivalByLevel = legacy || formula1033,
    impactByFactor = rivalByLevel || previousImpact,
    archSplit = ARCH_SPLIT,
  } = {},
) {
  // Sin nuestro nivel en ningún partido (p. ej. falló esa lectura), también se usa el del rival solo.
  if (rivalByLevel || !timeline.some((t) => skillGap(t) != null)) timeline = withConstantClubSkill(timeline);
  if (position) {
    const matches = matchesInPosition(timeline, position);
    // Mismo mínimo sobre los partidos del club, contando solo los PJ en la posición.
    ranking = ranking.map((p) => ({ ...p, matches: matches.get(p.person_id) ?? 0 }));
  }
  const clubMatches = ranking[0]?.club_matches ?? 0;
  const min = bestMinMatches(clubMatches);
  const eligible = ranking.filter((r) => r.matches >= min);
  const others = ranking.filter((r) => r.matches < min);
  // Quiénes sirven de comparación en los promedios por posición.
  const peerMin = Math.max(BEST_PEER_MIN, Math.ceil(BEST_PEER_SHARE * clubMatches));
  const peerIds = new Set(ranking.filter((r) => r.matches >= peerMin).map((r) => r.person_id));
  const idx = bestIndices(eligible, timeline, peerIds, legacy, position, previousImpact, formula1033 ? false : supply, impactByFactor, archSplit);
  // 1) Índice y corrección por pocos partidos de cada criterio.
  const pre = eligible.map((p) => {
    const raw = idx.get(p.person_id);
    const parts = BEST_CRITERIA.map(
      /** @returns {any} */ (c) => {
        const v = raw[c.key];
        // Peso de la persona: ataque y defensa según su arquetipo; Impacto según la muestra comparable.
        // El modo histórico conserva el peso anterior al cambio de 0.96.
        const base = c.key === 'impact' && previousImpact ? 10 : (raw.weights?.[c.key] ?? c.weight);
        const weight = c.key === 'impact' && !previousImpact ? base * Math.min(1, raw.impactN / BEST_IMPACT_FULL) : base;
        if (v == null || !Number.isFinite(v)) return { c, weight, idx: null, adj: null, sub: raw.sub[c.key] };
        // Partidos efectivos (amistoso = ½); Impacto, por el menor entre con y sin él.
        const n = c.key === 'impact' ? (raw.impactN ?? 0) : (raw.effMatches ?? p.matches);
        const adj = c.absolute ? v : 100 + (v - 100) * (n / (n + BEST_SHRINK_K));
        return { c, weight, idx: v, adj, sub: raw.sub[c.key] };
      },
    );
    return { p, raw, parts };
  });
  // 2) Dispersión de cada criterio entre los jugadores del ranking: así cada
  //    criterio mueve el puntaje según su peso y no según lo disperso que sea.
  const spread = new Map(
    BEST_CRITERIA.map((c, k) => {
      const vals = pre.map((r) => r.parts[k].adj).filter((v) => v != null);
      const m = vals.reduce((a, v) => a + v, 0) / (vals.length || 1);
      const sd = Math.sqrt(vals.reduce((a, v) => a + (v - m) ** 2, 0) / (vals.length || 1));
      return [c.key, Math.max(minSpread, sd)];
    }),
  );
  const rows = pre
    .map(({ p, raw, parts }) => {
      for (const x of parts) {
        if (x.adj == null) {
          x.score = null;
          continue;
        }
        // Los criterios absolutos usan su valor directo. Los demás comparten la escala,
        // también en modo histórico. Todas las notas se recortan a 0–100.
        x.score = Math.max(0, Math.min(100, x.c.absolute ? x.adj : 50 + (notePerSd * (x.adj - 100)) / spread.get(x.c.key)));
      }
      const used = parts.filter((x) => x.score != null);
      const wsum = used.reduce((a, x) => a + x.weight, 0);
      for (const x of parts) {
        x.points = x.score == null || !wsum ? null : (x.score * x.weight) / wsum;
        x.share = x.score == null || !wsum ? null : (100 * x.weight) / wsum; // peso efectivo en % (los pesos ya no suman 100)
      }
      return {
        p,
        parts,
        impactNeutral: raw.impactNeutral,
        impactWithout: raw.impactWithout,
        impactN: raw.impactN,
        families: raw.families,
        neutral: BEST_CRITERIA.filter((c) => raw.neutral?.includes(c.key)).map((c) => c.label),
        uncomparedPositions: raw.uncomparedPositions,
        difficulty: raw.difficulty,
        level: raw.level,
        ovr: raw.ovr,
        meanOvr: raw.meanOvr,
        exactLevels: raw.exactLevels,
        levelRows: raw.levelRows,
        keeperShare: raw.keeperShare,
        rotatedShare: raw.rotatedShare,
        rotFactor: raw.rotFactor,
        rotPeople: raw.rotPeople,
        rotAttack: raw.rotAttack,
        archRotatedShare: raw.archRotatedShare,
        archFactor: raw.archFactor,
        onlyKeeper: raw.onlyKeeper,
        total: wsum ? used.reduce((a, x) => a + x.points, 0) : null,
        missing: parts.filter((x) => x.score == null).map((x) => x.c.label),
      };
    })
    .sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
  return { rows, others, min, clubMatches };
}

const SCALE_REVIEW_TOP = 3;
const SCALE_REVIEW_DAYS = 12;
const scaleReviewDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', dateStyle: 'short' });
const scaleMean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

export function summarizeReview(values) {
  const n = values.length;
  const average = scaleMean(values);
  const se = n > 1 ? Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (n * (n - 1))) : null;
  return { n, mean: average, se };
}

export function fitReviewLine(pairs) {
  if (pairs.length < 2) return null;
  const xMean = scaleMean(pairs.map(([x]) => x));
  const yMean = scaleMean(pairs.map(([, y]) => y));
  const xx = pairs.reduce((sum, [x]) => sum + (x - xMean) ** 2, 0);
  const yy = pairs.reduce((sum, [, y]) => sum + (y - yMean) ** 2, 0);
  const xy = pairs.reduce((sum, [x, y]) => sum + (x - xMean) * (y - yMean), 0);
  return { xMean, yMean, xx, yy, xy };
}

export function reviewCorrelation(pairs) {
  const n = pairs.length;
  const fit = fitReviewLine(pairs);
  if (!fit?.xx || !fit.yy) return { n, r: null, ci95: null };
  const r = Math.max(-1, Math.min(1, fit.xy / Math.sqrt(fit.xx * fit.yy)));
  // Intervalo de Fisher para muestras con variación y sin correlación perfecta.
  const ci95 = n > 3 && Math.abs(r) < 1 ? [-1, 1].map((sign) => Math.tanh(Math.atanh(r) + (sign * 1.96) / Math.sqrt(n - 3))) : null;
  return { n, r, ci95 };
}

function reviewMatchRows(matches, options) {
  const timeline = matches.flatMap((m) => m.rows);
  const roster = matchRoster(timeline);
  const people = new Map();
  for (const { people: participants } of roster.values()) {
    for (const [id, { name }] of participants) {
      const p = people.get(id) ?? { person_id: id, person_name: name, matches: 0, club_matches: roster.size };
      p.matches++;
      people.set(id, p);
    }
  }
  return computeBest([...people.values()], timeline, options).rows;
}

function reviewRanking(rows) {
  return rows.filter(({ total }) => Number.isFinite(total)).map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total }));
}

export function scoreReviewMatches(matches, options) {
  return reviewRanking(reviewMatchRows(matches, options));
}

export function reviewLeaders(ranking, limit = ranking.length) {
  const groups = [];
  for (const [i, player] of ranking.entries()) {
    if (i === 0 || player.total !== ranking[i - 1].total) {
      if (i + 1 > limit) break;
      groups.push([]);
    }
    groups.at(-1).push(player);
  }
  return groups;
}

function reliability(matches, options) {
  const odd = scoreReviewMatches(
    matches.filter((_, i) => i % 2 === 0),
    options,
  );
  const even = scoreReviewMatches(
    matches.filter((_, i) => i % 2 === 1),
    options,
  );
  const evenScores = new Map(even.map(({ id, total }) => [id, total]));
  const pairs = odd.filter(({ id }) => evenScores.has(id)).map(({ id, total }) => [total, evenScores.get(id)]);
  const oddTop = reviewLeaders(odd, SCALE_REVIEW_TOP);
  const evenTop = reviewLeaders(even, SCALE_REVIEW_TOP);
  const order = (groups) => groups.map((group) => group.map(({ id }) => id).sort());
  return {
    oddMatches: Math.ceil(matches.length / 2),
    evenMatches: Math.floor(matches.length / 2),
    correlation: reviewCorrelation(pairs),
    oddTop,
    evenTop,
    sameOrder: oddTop.length && evenTop.length ? JSON.stringify(order(oddTop)) === JSON.stringify(order(evenTop)) : null,
  };
}

function stability(matches, options) {
  const dayEnds = new Map();
  for (const [i, m] of matches.entries()) dayEnds.set(scaleReviewDay.format(new Date(m.played_at)), i + 1);
  const finalRows = reviewMatchRows(matches, options);
  const finalNotes = finalRows.flatMap(({ parts }) => parts.map(({ score }) => score).filter((score) => score != null));
  const days = [...dayEnds.entries()].slice(-SCALE_REVIEW_DAYS).map(([day, end]) => {
    const ranking = end === matches.length ? reviewRanking(finalRows) : scoreReviewMatches(matches.slice(0, end), options);
    return { day, ranking, leaders: reviewLeaders(ranking, 1)[0] ?? [] };
  });
  const players = new Map();
  let changes = 0;
  let compared = 0;
  let movementDays = 0;
  for (const [i, day] of days.entries()) {
    const previous = days[i - 1];
    if (!previous) continue;
    if (previous.leaders.length === 1 && day.leaders.length === 1) {
      compared++;
      if (previous.leaders[0].id !== day.leaders[0].id) changes++;
    }
    const previousScores = new Map(previous.ranking.map(({ id, total }) => [id, total]));
    let hasComparablePlayer = false;
    for (const player of day.ranking) {
      if (!previousScores.has(player.id)) continue;
      hasComparablePlayer = true;
      const change = players.get(player.id) ?? { name: player.name, values: [] };
      change.values.push(Math.abs(player.total - previousScores.get(player.id)));
      players.set(player.id, change);
    }
    if (hasComparablePlayer) movementDays++;
  }
  return {
    days,
    noteLimits: { low: finalNotes.filter((score) => score === 0).length, high: finalNotes.filter((score) => score === 100).length, total: finalNotes.length },
    changes,
    compared,
    movementDays,
    movement: summarizeReview([...players.values()].flatMap(({ values }) => values)),
    players: [...players].map(([id, { name, values }]) => ({ id, name, change: summarizeReview(values) })),
  };
}

/** Mide una fórmula sobre encuentros ordenados cronológicamente. */
export function reviewBestFormula(matches, options = {}) {
  return { reliability: reliability(matches, options), stability: stability(matches, options) };
}
export function compareBestScales(matches) {
  const measure = (minSpread) => reviewBestFormula(matches, { minSpread });
  return { scale5: measure(BEST_REFERENCE_SPREAD), scaleA: measure(BEST_SCALE_A_SPREAD) };
}

export const SCALE_MIN_HALF_MATCHES = 10;
export const SCALE_MIN_SHARED_PLAYERS = 4;
export const SCALE_MIN_DAYS = 3;

/** Decide qué indicadores en vivo tienen datos suficientes para mostrarse. */
export function scaleEvidence({ reliability, stability }) {
  return {
    halves: Math.min(reliability.oddMatches, reliability.evenMatches) >= SCALE_MIN_HALF_MATCHES && reliability.correlation.n >= SCALE_MIN_SHARED_PLAYERS,
    movement: stability.movementDays >= SCALE_MIN_DAYS - 1,
    changes: stability.compared >= SCALE_MIN_DAYS - 1,
  };
}

/** Agrupa las actuaciones filtradas por partido antes de simular ambas escalas. */
export function scaleReviewMatches(timeline) {
  const matches = new Map();
  for (const row of timeline) {
    const match = matches.get(row.match_id) ?? { match_id: row.match_id, played_at: row.played_at, rows: [] };
    match.rows.push(row);
    matches.set(row.match_id, match);
  }
  return [...matches.values()].sort((a, b) => Date.parse(a.played_at) - Date.parse(b.played_at) || String(a.match_id).localeCompare(String(b.match_id)));
}

/** Cede el hilo si el tramo ya duró casi un cuadro: la página sigue respondiendo. */
function createYielder(budget = 12) {
  let start = performance.now();
  return async () => {
    if (performance.now() - start < budget) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    start = performance.now();
  };
}

/**
 * Qué tan firme es el orden.
 * Repite la fórmula BEST_SURE_RUNS veces, cada una con el 80 % de los partidos elegidos al
 * azar (semilla fija: el resultado no cambia al recargar), y cuenta en qué puesto queda
 * cada uno y cuántas veces cada par de puestos seguidos se invierte. No cambia el puntaje.
 * Cede el hilo entre pruebas; `alive()` corta si se volvió a dibujar.
 */
export const BEST_SURE_RUNS = 100;
export const BEST_SURE_SHARE = 0.8;
export const BEST_TIE_SWAP = 0.25;
export const BEST_TITLE_MIN_SHARE = 0.75;
export async function bestUncertainty(order, tl, ranking, alive) {
  const ids = [...new Set(tl.map((t) => t.match_id))].sort();
  const names = new Map(ranking.map((r) => [r.person_id, r.person_name]));
  let seed = 20261202 + ids.length;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const place = new Map(order.map((id) => [id, new Array(order.length).fill(0)]));
  const pairs = order.slice(1).map(() => ({ compared: 0, swaps: 0, tied: 0 }));
  const excluded = new Map(order.map((id) => [id, 0]));
  let runs = 0;
  // Deja pintar el ranking antes de la primera prueba.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const yieldIfLong = createYielder();
  for (let b = 0; b < BEST_SURE_RUNS; b++) {
    await yieldIfLong();
    if (!alive()) return null;
    const keep = new Set(ids.filter(() => rnd() < BEST_SURE_SHARE));
    const sub = tl.filter((t) => keep.has(t.match_id));
    const per = new Map();
    for (const t of sub) {
      if (!per.has(t.person_id)) per.set(t.person_id, new Set());
      per.get(t.person_id).add(t.match_id);
    }
    const sampleRanking = [...per].map(([id, s]) => ({ person_id: id, person_name: names.get(id) ?? '', matches: s.size, club_matches: keep.size }));
    const scored = computeBest(sampleRanking, sub).rows;
    const pos = new Map(scored.map((r, i) => [r.p.person_id, i]));
    runs++;
    for (const id of order) {
      const i = pos.get(id);
      if (i == null) excluded.set(id, excluded.get(id) + 1);
      else if (i < order.length) place.get(id)[i]++;
    }
    pairs.forEach((pair, i) => {
      const a = pos.get(order[i]),
        b = pos.get(order[i + 1]);
      if (a == null || b == null) return;
      pair.compared++;
      if (scored[a].total === scored[b].total) pair.tied++;
      else if (b < a) pair.swaps++;
    });
  }
  return { runs, place, pairs, excluded };
}

/**
 * Cadenas de empates técnicos en el orden. `ties[i]` compara los puestos i e i+1.
 * Cada grupo da los índices de su primer y último puesto: [true, true, false, true] → 0–2 y 3–4.
 */
export function bestTieGroups(ties) {
  const groups = [];
  ties.forEach((tie, i) => {
    if (!tie) return;
    const last = groups.at(-1);
    if (last?.end === i) last.end = i + 1;
    else groups.push({ start: i, end: i + 1 });
  });
  return groups;
}

/** Resume la incertidumbre del liderato a partir de las repeticiones ya calculadas. */
export function bestLeaderStatus(runs, firstPlaces, pairs) {
  const ties = pairs.map((p) => p.compared > 0 && (p.swaps + p.tied) / p.compared >= BEST_TIE_SWAP);
  const firstClearPair = ties.indexOf(false);
  const tiedLeaders = ties[0] ? (firstClearPair === -1 ? ties.length : firstClearPair) + 1 : 0;
  const leaderShare = firstPlaces / runs;
  // El grupo puede existir incluso al alcanzar el umbral, porque cada par tiene su propia muestra.
  return { ties, tiedLeaders, leaderShare, hasTitle: tiedLeaders === 0 && leaderShare >= BEST_TITLE_MIN_SHARE };
}

export function findGames() {
  const g = new Map();
  for (const t of state.timeline) {
    if (t.incomplete) continue;
    const e = g.get(t.match_id) ?? {
      id: t.match_id,
      at: t.played_at,
      outcome: t.outcome,
      gf: Number(t.goals_for),
      ga: Number(t.goals_against),
      sk: Number(t.opponent_skill_rating ?? NaN),
      gap: skillGap(t),
      rows: [],
    };
    e.rows.push(t);
    g.set(t.match_id, e);
  }
  return [...g.values()];
}

/**
 * Temporada a temporada: los mismos datos de la tabla semanal, por
 * temporada del juego, y la calificación y G+A/90 de cada jugador. Usa los partidos que
 * dejan los filtros: con "Todas las del juego" compara todas.
 */
export const SEASON_MIN_PJ = 3; // partidos en una temporada para comparar a un jugador

/**
 * Partidos por temporada (games de findGames) y, por jugador, calificación, G+A y
 * segundos en cada una; solo quienes tienen `min`+ PJ en al menos dos temporadas.
 */
export function seasonBreakdown(games, seasonsIn, min = SEASON_MIN_PJ) {
  const seasons = [...(seasonsIn ?? [])].sort((a, b) => a.season_no - b.season_no);
  const inSeason = (iso) => {
    const t = Date.parse(iso);
    return seasons.find((s) => t >= Date.parse(s.started_at) && (!s.ended_at || t < Date.parse(s.ended_at)));
  };
  const by = new Map();
  for (const g of games) {
    const s = inSeason(g.at);
    if (!s) continue;
    if (!by.has(s.season_no)) by.set(s.season_no, []);
    by.get(s.season_no).push(g);
  }
  const cols = seasons.filter((s) => by.has(s.season_no)).map((s) => [`Temporada ${s.season_no}`, by.get(s.season_no)]);
  const people = new Map();
  cols.forEach(([, gs], i) => {
    for (const t of gs.flatMap((g) => g.rows)) {
      const p = people.get(t.person_id) ?? { name: t.person_name ?? t.playername, s: cols.map(() => ({ n: 0, r: 0, ga: 0, sec: 0 })) };
      const c = p.s[i];
      c.n++;
      c.r += Number(t.rating);
      c.ga += Number(t.goals) + Number(t.assists);
      c.sec += Number(t.seconds_played);
      people.set(t.person_id, p);
    }
  });
  const players = [...people.values()].filter((p) => p.s.filter((c) => c.n >= min).length >= 2).sort((a, b) => a.name.localeCompare(b.name));
  return { seasons, by, cols, players };
}

/**
 * @param {number | null} selected Temporada elegida en el filtro.
 * @param {number | null} season Temporada de la cabecera.
 * @param {boolean} open Si la temporada de la cabecera sigue abierta.
 * @param {string | null} status null cuando la vista de seguimiento no responde.
 * @param {boolean} empty Si hay datos suficientes para mostrar una temporada sin partidos.
 */
export function seasonHeaderText(selected, season, open, status, empty) {
  const shown = selected ?? season;
  const base = shown == null ? null : `Temporada ${shown}`;
  if (status === 'ea_no_disponible') return [base, 'EA no responde'].filter(Boolean).join(' · ');
  if (base == null || status == null || !open || shown !== season) return base;
  if (status === 'posible_transicion') return `${base} · posible cambio de temporada`;
  if (empty) return `${base} · sin partidos todavía`;
  return base;
}

/** Texto del recuento de partidos guardados en la cabecera. */
export function headerMatchCount(count, filterCount, seasonOnly) {
  const noun = Number(count) === 1 ? 'partido' : 'partidos';
  const suffix = filterCount === 0 ? ' en total' : seasonOnly ? '' : ' con filtros';
  return `${fmtNum(count)} ${noun}${suffix}`;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Nivel observado y cambio semanal, con solo los registros del intervalo para la gráfica.
 * Compara por fecha y no por hora: hay un registro por día y su hora de captura varía.
 * @param {{snapshot_date: string, skill_rating: number | null}[]} snapshots
 */
export function clubLevelWeek(snapshots) {
  const points = snapshots
    .map((s) => ({ at: Date.parse(`${s.snapshot_date}T12:00:00Z`), value: s.skill_rating }))
    .filter((p) => Number.isFinite(p.at) && p.value != null && Number.isFinite(p.value))
    .sort((a, b) => a.at - b.at);
  const last = points.at(-1);
  if (points.length < 2) return { last, change: null };
  const cutoff = last.at - WEEK_MS;
  const baseline = points.findLast((p) => p.at <= cutoff);
  const start = baseline ?? points[0];
  return {
    last,
    change: {
      delta: last.value - start.value,
      since: start.at === cutoff ? null : start.at,
      from: start.at,
      points: points.filter((p) => p.at >= start.at),
    },
  };
}

// Cálculos de las tablas, el historial y los hallazgos del dashboard.

export const POS_LABEL = { forward: 'Delantero', midfielder: 'Mediocampista', defender: 'Defensa', goalkeeper: 'Arquero' };

const PLATFORM_LABEL = { ps5: 'PS5', pc: 'PC', 'xbox-series': 'Xbox Series', ps4: 'PS4', 'xbox-one': 'Xbox One', switch: 'Switch' };

export const fmtPct = (v, d = 1) => (v == null ? '—' : `${fmtNum(v, d)} %`);

/** Nivel del rival y, entre paréntesis, su diferencia con el nuestro: «1.612 (+85)». ≈ = nuestro nivel sale de la foto diaria. */
export function levelWithGap(level, gap, approx = false) {
  if (level == null || gap == null) return fmtNum(level);
  return `${fmtNum(level)} (${approx ? '≈ ' : ''}${fmtSigned(Math.round(gap) || 0)})`;
}
export const fmtSigned = (v) => (v == null ? '—' : v > 0 ? `+${fmtNum(v)}` : fmtNum(v));

// Una instancia por formato, sin guardar fechas ni resultados de los jugadores.
function dateFormatter(/** @type {Intl.DateTimeFormatOptions} */ options) {
  const formatter = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', ...options });
  return (value) => {
    const date = new Date(value);
    // Intl.format lanza RangeError donde toLocaleString devolvía «Invalid Date».
    return Number.isNaN(date.getTime()) ? date.toString() : formatter.format(date);
  };
}

const mediumDate = dateFormatter({ dateStyle: 'medium' });
const mediumDateTime = dateFormatter({ dateStyle: 'medium', timeStyle: 'short' });
export const shortDay = dateFormatter({ day: 'numeric', month: 'short' });
export const shortTime = dateFormatter({ hour: 'numeric', minute: '2-digit' });

export function fmtDate(iso, withTime = true) {
  return withTime ? mediumDateTime(iso) : mediumDate(iso);
}

export function fmtAgo(minutes) {
  if (minutes < 1) return 'hace menos de 1 min';
  if (minutes < 60) return `hace ${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `hace ${Math.round(hours)} h`;
  return `hace ${Math.round(hours / 24)} días`;
}

export function initials(name) {
  const clean = String(name ?? '?')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const text = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
  return (text || '?').toUpperCase();
}

export const platformLabel = (p) => PLATFORM_LABEL[p] ?? p;

/**
 * División como la muestra el JUEGO. Verificado con el usuario (2026-11-16): el juego
 * muestra siempre una menos que la API de EA (API 6 = 5ª del juego, API 5 = 4ª). La API
 * tiene 6 niveles: el 1 es la División Élite, por encima de la 1ª (identificada por su
 * ícono; EA describe la pirámide "de la División 5 a la División Élite"). En la base se
 * guarda el número de EA, tal cual; solo se traduce al mostrar, y el tooltip dice cómo
 * lo envía EA.
 */
export const TOP_DIVISION_NAME = 'División Élite';

export function gameDivision(apiDiv) {
  if (apiDiv == null) return null;
  const n = Number(apiDiv) - 1;
  return n >= 1 ? `${n}ª` : TOP_DIVISION_NAME;
}

/**
 * Ícono oficial de la división (imágenes públicas de EA, documentadas por la
 * comunidad). Verificado el 2026-11-16: el número de la imagen es el de la API
 * (divisioncrest1 = escudo morado con león = División Élite; divisioncrest5
 * muestra un "4"). Si no carga, se quita y queda el texto.
 */
export const DIVISION_ICON = (n) => `https://media.contentapi.ea.com/content/dam/eacom/fc/pro-clubs/divisioncrest${n}.png`;

/**
 * Escudo del club: el propio (crestAssetId) o el real (teamId), desde la dirección
 * pública de EA que documenta la comunidad. Si ninguno carga, queda el escudo
 * dibujado con las iniciales.
 */
export const CREST_URL = (id) => `https://eafc24.content.easports.com/fifa/fltOnlineAssets/24B23FDE-7835-41C2-87A2-F453DFDB2E82/2024/fcweb/crests/256x256/l${id}.png`;

export const divisionTitle = (apiDiv) => (apiDiv == null ? null : 'División que muestra el juego.');

/** "Temporada 2 · 3 dic – hoy". */
export function seasonLabel(s) {
  return `Temporada ${s.season_no} · ${shortDay(s.started_at)} – ${s.ended_at ? shortDay(s.ended_at) : 'hoy'}`;
}

/**
 * Racha actual según los partidos capturados (del más reciente hacia atrás):
 * "3 victorias seguidas", "2 derrotas seguidas" o "4 sin perder".
 */
export function streakText(recent) {
  if (!recent.length) return null;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  if (recent[0].outcome === 'loss') {
    const n = recent.findIndex((m) => m.outcome !== 'loss');
    return plural(n < 0 ? recent.length : n, 'derrota', 'derrotas seguidas').replace(/^1 derrota$/, 'Viene de 1 derrota');
  }
  const unbeaten = recent.findIndex((m) => m.outcome === 'loss');
  const runUnbeaten = unbeaten < 0 ? recent.length : unbeaten;
  const wins = recent.findIndex((m) => m.outcome !== 'win');
  const runWins = wins < 0 ? recent.length : wins;
  if (runWins === runUnbeaten && runWins > 1) return `${runWins} victorias seguidas`;
  return plural(runUnbeaten, 'partido sin perder', 'sin perder');
}

/**
 * Media del Pro por arquetipo (022): la última media observada después de un
 * partido con cada arquetipo. Map person_id -> [{ arch, ovr, at }] (de más reciente a más vieja).
 */
export function archLevelsByPerson(rows) {
  const by = new Map();
  // TODOS los arquetipos jugados, aunque sea un partido y aunque
  // no haya media registrada para él (ovr null: se muestra solo el nombre).
  for (const t of rows) {
    if (t.archetype_id == null) continue;
    if (!by.has(t.person_id)) by.set(t.person_id, new Map());
    const m = by.get(t.person_id);
    const e = m.get(t.archetype_id) ?? { arch: t.archetype_id, ovr: null, ovrAt: '', at: '', n: 0 };
    e.n++;
    if (t.played_at > e.at) e.at = t.played_at;
    if (t.pro_overall != null && t.played_at > e.ovrAt) {
      e.ovr = Number(t.pro_overall);
      e.ovrAt = t.played_at;
    }
    m.set(t.archetype_id, e);
  }
  // El más usado primero (más partidos con él); a igualdad, el más reciente.
  return new Map([...by].map(([id, m]) => [id, [...m.values()].sort((a, b) => b.n - a.n || b.at.localeCompare(a.at))]));
}

export const archLevelText = (a) => `${archetypeName(a.arch)}${a.ovr != null ? ` ${a.ovr}` : ''}`;

export const archLevelTitle = (a) =>
  `${archetypeTitle(a.arch)} ${a.n} partidos con este arquetipo en el rango${a.ovr != null ? ` · Última media del Pro registrada junto a uno de esos partidos: ${a.ovr}` : ' · Sin media del Pro registrada'}.`;

/** Totales que se pasan a "por 90 min" en el navegador (clave + "_p90"). */
/** Filas jugador × partido de una posición o un arquetipo ('' o null = sin filtrar por ese lado). */
export function filterByRole(timeline, { position, archetype }) {
  return timeline.filter((t) => (!position || t.position === position) && (!archetype || String(t.archetype_id) === String(archetype)));
}

/** Arquetipos que se pueden elegir: los jugados en esa posición (o en cualquiera), en el orden de ARCHETYPES. */
export function archetypeOptions(timeline, position) {
  return [...new Set(filterByRole(timeline, { position, archetype: '' }).map((t) => t.archetype_id))]
    .filter((id) => id != null)
    .map(String)
    .sort((a, b) => Number(a) - Number(b));
}

const SUM_KEYS = [
  'goals',
  'assists',
  'shots',
  'passes_made',
  'pass_attempts',
  'tackles_made',
  'tackle_attempts',
  'saves',
  'goals_conceded',
  'clean_sheets_def',
  'clean_sheets_gk',
  'red_cards',
  'seconds_played',
  'dribbles_exp',
  'interceptions_exp',
  'possession_won_exp',
  'possession_lost_exp',
  'aerial_duels_won_exp',
  'fouls_exp',
  'yellow_cards_exp',
  'shots_on_target_exp',
  'shots_off_target_exp',
  'second_assists_exp',
  'forward_passes_ok_exp',
  'forward_passes_failed_exp',
  'through_passes_exp',
  'best_option_exp',
  'should_have_passed_exp',
  'fouls_won_exp',
  'offsides_exp',
  'penalties_conceded_exp',
  'crosses_ok_exp',
  'crosses_failed_exp',
];

/** Redondeo como el round() de Postgres: la mitad se aleja del cero. */
const roundTo = (v, digits) => (v == null || !Number.isFinite(v) ? null : (Math.sign(v) * Math.round(Math.abs(v) * 10 ** digits + 1e-7)) / 10 ** digits);
/** Suma de una columna; null si ninguna fila tiene el dato (como sum() en SQL). */
const sumColumn = (rows, key) => rows.reduce((a, r) => (r[key] == null ? a : (a ?? 0) + Number(r[key])), null);
const avgOf = (values) => {
  const v = values.filter((x) => x != null).map(Number);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/**
 * Lo mismo que la función person_stats de la base, sobre las filas jugador × partido que
 * reciba. Se usa en Ranking al filtrar por posición o arquetipo, que la función SQL no
 * distingue. Si cambia person_stats, cambiar también aquí.
 * clubMatches: partidos del club con los demás filtros (para la presencia).
 */
export function personStats(rows, clubMatches) {
  const people = new Map();
  for (const r of rows) {
    if (!people.has(r.person_id)) people.set(r.person_id, []);
    people.get(r.person_id).push(r);
  }
  return [...people].map(([personId, list]) => {
    // Un partido jugado con dos cuentas cuenta una vez.
    const byMatch = new Map();
    for (const r of list) {
      if (!byMatch.has(r.match_id)) byMatch.set(r.match_id, []);
      byMatch.get(r.match_id).push(r);
    }
    const games = [...byMatch.values()]
      .map((g) => ({ ...g[0], rating: avgOf(g.map((r) => r.rating)), incomplete: g.some((r) => r.incomplete) }))
      .sort((a, b) => b.played_at.localeCompare(a.played_at));
    const matches = games.length;
    const s = Object.fromEntries(SUM_KEYS.map((k) => [k, sumColumn(list, k)]));
    const ratio = (a, b, digits = 1, scale = 100) => (a == null || !b ? null : roundTo((scale * a) / b, digits));
    const plus = (a, b) => (a == null || b == null ? null : a + b);
    const won = (outcome) => games.filter((g) => g.outcome === outcome).length;
    const positions = new Map();
    for (const r of list) if (r.position) positions.set(r.position, (positions.get(r.position) ?? 0) + 1);
    const keeper = list.filter((r) => r.position === 'goalkeeper');
    const gkSaves = sumColumn(keeper, 'saves');
    const ga = plus(s.goals, s.assists);
    const momCount = list.filter((r) => r.is_mom).length;
    const teamGoals = sumColumn(games, 'goals_for');
    const ratings = games.map((g) => g.rating).filter((x) => x != null);
    const mean = avgOf(ratings);
    return {
      ...s,
      person_id: personId,
      person_name: list[0].person_name,
      main_position: [...positions].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
      matches,
      wins: won('win'),
      draws: won('draw'),
      losses: won('loss'),
      goal_contributions: ga,
      pass_accuracy_pct: ratio(s.passes_made, s.pass_attempts),
      tackle_success_pct: ratio(s.tackles_made, s.tackle_attempts),
      mom_count: momCount,
      mom_pct: ratio(momCount, matches),
      avg_rating: roundTo(avgOf(list.map((r) => r.rating)), 2),
      ga_per_match: ratio(ga, matches, 2, 1),
      minutes_played: s.seconds_played == null ? null : roundTo(s.seconds_played / 60, 0),
      goals_per90: ratio(s.goals, s.seconds_played, 2, 5400),
      assists_per90: ratio(s.assists, s.seconds_played, 2, 5400),
      ga_per90: ratio(ga, s.seconds_played, 2, 5400),
      shot_conversion_pct: ratio(s.goals, s.shots),
      save_pct: ratio(gkSaves, plus(gkSaves, sumColumn(keeper, 'goals_conceded'))),
      clean_sheets: plus(s.clean_sheets_def, s.clean_sheets_gk),
      team_goals: teamGoals,
      goal_participation_pct: ratio(ga, teamGoals),
      goal_diff: teamGoals == null ? null : teamGoals - (sumColumn(games, 'goals_against') ?? 0),
      club_matches: clubMatches,
      attendance_pct: ratio(matches, clubMatches),
      form_rating: roundTo(avgOf(games.slice(0, 5).map((g) => g.rating)), 2),
      rating_stddev: ratings.length < 2 ? null : roundTo(Math.sqrt(ratings.reduce((a, x) => a + (x - mean) ** 2, 0) / (ratings.length - 1)), 2),
      avg_opponent_skill: roundTo(avgOf(games.map((g) => g.opponent_skill_rating)), 0),
      shot_accuracy_exp_pct: ratio(s.shots_on_target_exp, plus(s.shots_on_target_exp, s.shots_off_target_exp)),
      platforms: [...new Set(list.map((r) => r.platform).filter(Boolean))].sort().join(', ') || null,
      incomplete_matches: games.filter((g) => g.incomplete).length,
      avg_team_size: roundTo(avgOf(list.map((r) => r.team_size)), 1),
      forward_pass_pct_exp: ratio(s.forward_passes_ok_exp, plus(s.forward_passes_ok_exp, s.forward_passes_failed_exp)),
      best_option_pct_exp: ratio(s.best_option_exp, plus(s.best_option_exp, s.should_have_passed_exp)),
      cross_pct_exp: ratio(s.crosses_ok_exp, plus(s.crosses_ok_exp, s.crosses_failed_exp)),
    };
  });
}

const PER90_KEYS = [
  'shots',
  'passes_made',
  'second_assists_exp',
  'dribbles_exp',
  'through_passes_exp',
  'possession_lost_exp',
  'tackles_made',
  'interceptions_exp',
  'possession_won_exp',
  'aerial_duels_won_exp',
  'fouls_exp',
  'beats_exp',
  'dispossessed_exp',
];

/**
 * Suma por persona los contadores de la línea de tiempo (mismos filtros que el
 * ranking) y arma los datos derivados: tiros por zona y % de pases por distancia.
 * Si una persona no tiene ningún valor de un contador, queda en null (no en 0).
 */
export function addExtraCounters(rows, timeline, extraCounters) {
  const sums = new Map();
  const gaps = new Map(); // persona → partido → diferencia de nivel con el rival
  for (const t of timeline) {
    if (!sums.has(t.person_id)) sums.set(t.person_id, {});
    const s = sums.get(t.person_id);
    if (skillGap(t) != null) {
      if (!gaps.has(t.person_id)) gaps.set(t.person_id, new Map());
      gaps.get(t.person_id).set(t.match_id, skillGap(t));
    }
    for (const k of extraCounters) if (t[k] != null) s[k] = (s[k] ?? 0) + Number(t[k]);
    // Pases hacia adelante completados (viene en la línea de tiempo por la fórmula, no en EXTRA_COUNTERS).
    if (t.forward_passes_ok_exp != null) s.fwd_ok = (s.fwd_ok ?? 0) + Number(t.forward_passes_ok_exp);
    // Goles solo de los partidos con contadores, para que "goles en el área" no mezcle partidos sin dato.
    if (t.outside_goals_exp != null) s.goals_with_counters = (s.goals_with_counters ?? 0) + Number(t.goals ?? 0);
    // Segundos solo de los partidos con conducciones (para el por 90 sin mezclar partidos sin dato).
    if (t.carries_exp != null) s.carries_sec = (s.carries_sec ?? 0) + Number(t.seconds_played ?? 0);
    // "% de pases con aviso «debió pasar a otro»*" (código 182) y los pases intentados de esos mismos partidos.
    if (t.should_have_passed_exp != null) {
      s.should_have_passed_exp = (s.should_have_passed_exp ?? 0) + Number(t.should_have_passed_exp);
      s.shp_attempts = (s.shp_attempts ?? 0) + Number(t.pass_attempts ?? 0);
    }
    // Ubicación (en / fuera de posición) y fuera de posición de nivel 3, con sus segundos.
    if (t.in_position_exp != null) {
      s.pos_in = (s.pos_in ?? 0) + Number(t.in_position_exp);
      s.pos_out = (s.pos_out ?? 0) + Number(t.out_of_position_exp ?? 0);
    }
    if (t.out_of_position_sev3_exp != null) s.sev3_sec = (s.sev3_sec ?? 0) + Number(t.seconds_played ?? 0);
    // Código 212 (sin confirmar), con los segundos y los toques (pases completados +
    // conducciones) de esos mismos partidos.
    if (t.fb_use_the_ball_exp != null && t.carries_exp != null) {
      s.ub_sec = (s.ub_sec ?? 0) + Number(t.seconds_played ?? 0);
      s.ub_touches = (s.ub_touches ?? 0) + Number(t.passes_made ?? 0) + Number(t.carries_exp);
      s.ub_n = (s.ub_n ?? 0) + Number(t.fb_use_the_ball_exp);
    }
  }
  const add = (a, b) => (a == null && b == null ? null : (a ?? 0) + (b ?? 0));
  const pct = (ok, ko) => (ok == null || ok + (ko ?? 0) === 0 ? null : Math.round((1000 * ok) / (ok + (ko ?? 0))) / 10);
  return rows.map((r) => {
    const s = sums.get(r.person_id) ?? {};
    const mine = [...(gaps.get(r.person_id)?.values() ?? [])];
    return {
      ...r,
      ...s,
      avg_skill_gap: mine.length ? Math.round(mine.reduce((a, v) => a + v, 0) / mine.length) : null,
      box_shots_exp: add(s.box_shots_on_exp, s.box_shots_off_exp),
      outside_shots_exp: add(s.outside_shots_on_exp, s.outside_shots_off_exp),
      short_pass_pct_exp: pct(s.short_passes_ok_exp, s.short_passes_failed_exp),
      medium_pass_pct_exp: pct(s.medium_passes_ok_exp, s.medium_passes_failed_exp),
      long_pass_pct_exp: pct(s.long_passes_ok_exp, s.long_passes_failed_exp),
      // 024: goles dentro del área = goles − goles de afuera (en los partidos con contadores).
      inside_goals_exp: s.outside_goals_exp == null ? null : (s.goals_with_counters ?? 0) - s.outside_goals_exp,
      // 024: de los pases completados, qué parte fue hacia adelante (adelante + atrás + lados = completados, verificado).
      forward_share_pct_exp: pct(s.fwd_ok, add(s.backward_passes_ok_exp, s.sideways_passes_ok_exp)),
      // 025
      backward_pass_pct_exp: pct(s.backward_passes_ok_exp, s.backward_passes_failed_exp),
      sideways_pass_pct_exp: pct(s.sideways_passes_ok_exp, s.sideways_passes_failed_exp),
      carries_exp_p90: s.carries_exp == null || !s.carries_sec ? null : (5400 * s.carries_exp) / s.carries_sec,
      should_have_passed_pct_exp: s.should_have_passed_exp == null || !s.shp_attempts ? null : (100 * s.should_have_passed_exp) / s.shp_attempts,
      use_the_ball_p90_exp: s.ub_n == null || !s.ub_sec ? null : (5400 * s.ub_n) / s.ub_sec,
      use_the_ball_touch_exp: s.ub_n == null || !s.ub_touches ? null : (100 * s.ub_n) / s.ub_touches,
      out_of_position_pct_exp: s.pos_in == null || s.pos_in + s.pos_out === 0 ? null : (100 * s.pos_out) / (s.pos_in + s.pos_out),
      oop_sev3_p90_exp: s.out_of_position_sev3_exp == null || !s.sev3_sec ? null : (5400 * s.out_of_position_sev3_exp) / s.sev3_sec,
    };
  });
}

/** Agrega a cada fila de person_stats los datos derivados (por 90 min, % de victorias). */
export function deriveRow(r) {
  const out = { ...r, win_pct: r.matches ? Math.round((1000 * r.wins) / r.matches) / 10 : null };
  out.shots_missed = r.shots == null || r.goals == null ? null : Number(r.shots) - Number(r.goals);
  out.passes_failed = r.pass_attempts == null || r.passes_made == null ? null : Number(r.pass_attempts) - Number(r.passes_made);
  // MVP sobre los partidos del club = MVP en sus partidos × presencia.
  out.mom_club_pct = r.mom_pct != null && r.attendance_pct != null ? (Number(r.mom_pct) * Number(r.attendance_pct)) / 100 : null;
  for (const k of PER90_KEYS) out[`${k}_p90`] = r[k] == null || !Number(r.minutes_played) ? null : (Number(r[k]) * 90) / Number(r.minutes_played);
  return out;
}

const PLAYER_RADAR_AXES = [
  { key: 'avg_rating', label: 'Calificación', detail: 'Calificación media', max: 10 },
  { key: 'pass_accuracy_pct', label: 'Pases', detail: 'Precisión de pase', max: 100 },
  { key: 'shots_p90', label: 'Tiros', detail: 'Tiros por 90 min' },
  { key: 'tackles_made_p90', label: 'Entradas', detail: 'Entradas ganadas por 90 min' },
  { key: 'win_pct', label: 'Victorias', detail: 'Porcentaje de victorias', max: 100 },
  { key: 'assists_per90', label: 'Creatividad', detail: 'Asistencias por 90 min' },
  { key: 'goals_per90', label: 'Goles', detail: 'Goles por 90 min' },
];

/** El radar conserva el valor mostrado y escala solo la distancia al centro. */
export function playerRadarData(player, ranking) {
  const read = (row, key) => {
    const raw = row[key];
    const value = Number(raw);
    return raw != null && Number.isFinite(value) && value >= 0 ? value : null;
  };
  return PLAYER_RADAR_AXES.map(({ key, label, detail, max }) => {
    const value = read(player, key);
    const limit = max ?? ranking.reduce((highest, row) => Math.max(highest, read(row, key) ?? 0), 0);
    const fraction = value == null ? null : limit === 0 ? 0 : Math.min(1, value / limit);
    const text = max === 100 ? fmtPct(value) : fmtNum(value, 2);
    return { label, detail, value: text, fraction };
  });
}

export const isAdded = (c) => state.addedCols.includes(c.key);

export const metricLabel = (c, text) => (c.exp && !text.includes('*') ? `${text}*` : text);

export const metricOptionLabel = (c) => metricLabel(c, c.pick ?? (c.title?.length <= 58 ? c.title : c.label));

/** ¿El dato pasa los filtros de "Datos" (totales/proporciones, oficiales/experimentales)? */
export const passesKinds = (c) => {
  const k = state.colKinds;
  return (c.kind === 'abs' ? k.abs : k.rate) && (c.exp ? state.showExp : k.official);
};

export const cellClass = (c, extra = '') => [c.text ? 'left' : '', c.exp ? 'exp' : '', isAdded(c) ? 'added' : '', extra].join(' ').trim() || null;

/**
 * Posiciones de cada persona según sus minutos en los partidos filtrados.
 * Nadie queda definido por una sola posición: se muestran todas las que suman al
 * menos el 10 % de sus minutos (las demás, en el texto de ayuda).
 */
export function positionsByPerson(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.position) continue;
    if (!by.has(r.person_id)) by.set(r.person_id, new Map());
    const m = by.get(r.person_id);
    m.set(r.position, (m.get(r.position) ?? 0) + Number(r.seconds_played ?? 0));
  }
  const out = new Map();
  for (const [id, m] of by) {
    const total = [...m.values()].reduce((a, b) => a + b, 0) || 1;
    out.set(
      id,
      [...m].map(([pos, sec]) => ({ pos, sec, pct: (100 * sec) / total })).sort((a, b) => b.sec - a.sec),
    );
  }
  return out;
}

/** 'high' (más es mejor, por defecto), 'low' (menos es mejor) o null (no es mérito: sin podio). */
export const betterOf = (col) => (col.text ? null : col.better === undefined ? 'high' : col.better);

/** Mínimo de partidos para subir al podio: con 1 o 2 PJ cualquiera queda arriba por casualidad. */
export const PODIUM_MIN_MATCHES = 3;

/** Filas de mejor a peor según la columna, sin importar cómo esté ordenada la tabla. */
export function bestFirst(rows, col) {
  const better = betterOf(col);
  if (!better) return null;
  const sign = better === 'high' ? -1 : 1;
  return rows.filter((r) => r[col.key] != null).sort((a, b) => (Number(a[col.key]) - Number(b[col.key])) * sign);
}

/** Puestos con empates: quienes tienen el mismo valor comparten puesto (1, 1, 3…). */
export function placesOf(ordered, col) {
  const places = new Map();
  ordered.forEach((r, i) => {
    const prev = ordered[i - 1];
    const same = prev && Number(prev[col.key]) === Number(r[col.key]);
    places.set(r.person_id, same ? places.get(prev.person_id) : i + 1);
  });
  return places;
}

/**
 * Entradas desde la banca y salidas antes de tiempo, DEDUCIDAS de los tiempos que da
 * EA (no lo dice directamente; verificado en 2 casos reales el 2026-11-16):
 *   - gameTime: reloj del partido cuando terminó su participación;
 *   - secondsPlayed: cuánto jugó.
 * Entró tarde si gameTime − secondsPlayed > 1 min (entró en ese minuto); salió antes si
 * su gameTime es más de 1 min menor que el final del partido (el mayor gameTime).
 * Si todos terminan a la vez antes del 90 %, es el partido el que se cortó: no se marca a nadie.
 * Devuelve Map "match_id|player_id" -> { in: minuto|null, out: minuto|null }.
 */
export function playerTimeFlags(times) {
  const byMatch = new Map();
  for (const t of times) {
    if (!byMatch.has(t.match_id)) byMatch.set(t.match_id, []);
    byMatch.get(t.match_id).push(t);
  }
  const flags = new Map();
  for (const [matchId, list] of byMatch) {
    const end = Math.max(...list.map((t) => t.game_time ?? 0));
    for (const t of list) {
      if (t.game_time == null || t.seconds_played == null) continue;
      const late = t.game_time - t.seconds_played > 60 ? Math.round((t.game_time - t.seconds_played) / 60) : null;
      const early = end - t.game_time > 60 ? Math.round(t.game_time / 60) : null;
      if (late != null || early != null) flags.set(`${matchId}|${t.player_id}`, { in: late, out: early });
    }
  }
  return flags;
}

/** person_id -> calificación de cada partido (si jugó con 2 cuentas, el promedio). */
export function trendByPerson(rows) {
  const per = new Map();
  for (const r of rows) {
    if (r.rating == null) continue;
    const key = `${r.person_id}|${r.match_id}`;
    if (!per.has(key)) per.set(key, { person: r.person_id, at: r.played_at, sum: 0, n: 0 });
    const e = per.get(key);
    e.sum += Number(r.rating);
    e.n++;
  }
  const out = new Map();
  for (const e of [...per.values()].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!out.has(e.person)) out.set(e.person, []);
    out.get(e.person).push(e.sum / e.n);
  }
  return out;
}

/**
 * Calificación media por semana (lunes a domingo, hora de Colombia), del equipo o de
 * una persona. Devuelve [{ week: 'YYYY-MM-DD' (lunes), avg, n }] en orden.
 */
export function weeklyAverages(rows, personId = null) {
  const weeks = new Map();
  for (const r of rows) {
    if (r.rating == null || (personId != null && r.person_id !== personId)) continue;
    const key = weekKey(r.played_at);
    if (!weeks.has(key)) weeks.set(key, { week: key, sum: 0, n: 0, matches: new Set() });
    const w = weeks.get(key);
    w.sum += Number(r.rating);
    w.n++;
    w.matches.add(r.match_id);
  }
  return [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ week: w.week, avg: w.sum / w.n, n: w.matches.size }));
}

const ARCHETYPE_SOURCE = 'Nombre oficial de EA. La comunidad identificó a qué arquetipo corresponde el registro';

const ARCHETYPE_HOW = {
  game: 'confirmado con el juego',
  player: 'confirmado por jugadores',
  elimination: 'confirmado por descarte (es el único arquetipo que queda para esa posición)',
  stats: 'sin confirmar: deducido por estadísticas',
};

export const archetypeTitle = (id) => {
  const a = ARCHETYPES[id];
  return a ? `${a.name} (en inglés, ${a.en}). ${ARCHETYPE_SOURCE} (${ARCHETYPE_HOW[a.how] ?? 'sin confirmar'}).` : 'Arquetipo sin identificar';
};

export const roleLabel = (group, key) => (group === 'archetype' ? archetypeName(key) : (POS_LABEL[key] ?? 'Posición sin identificar'));

export const roleReference = (group) => (group === 'archetype' ? 'del arquetipo' : 'de la posición');

/** Índice (100 = típico) en palabras: "casi igual" (±5), "1,7 veces" o "un 31 %" menos. */
export function ballRel(v, same, more, less) {
  if (Math.abs(v - 100) < 5) return same;
  return v > 100 ? more(`${fmtNum(v / 100, 1)} veces`) : less(`un ${Math.round(100 - v)} %`);
}

export const fmtSigned2 = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtNum(v, 2)}`);

export const per90 = (r, key) => (r[key] == null || !Number(r.minutes_played) ? null : (Number(r[key]) * 90) / Number(r.minutes_played));

export const perMatch = (r, key) => (r[key] == null || !r.matches ? null : Number(r[key]) / r.matches);

/**
 * 'a', 'b', 'tie' o null (sin dato o no se juzga). Empate solo si los dos valores
 * son iguales tal como se muestran (redondeados a `digits` decimales): 6,90 vs 6,70
 * tiene ganador.
 */
export function h2hWinner(va, vb, better, digits = 0) {
  if (!better || va == null || vb == null || Number.isNaN(va) || Number.isNaN(vb)) return null;
  const f = 10 ** digits;
  const ra = Math.round(va * f),
    rb = Math.round(vb * f);
  if (ra === rb) return 'tie';
  return ra > rb === (better === 'high') ? 'a' : 'b';
}

/** Valor del selector para comparar contra el promedio del equipo. */
export const TEAM = 'team';

/**
 * "Promedio del equipo": un jugador ficticio que junta a todos los que cumplen el
 * mínimo de partidos. Los totales se suman y las tasas se recalculan con esas sumas
 * (pases %, por 90 min, % MVP…), así pesa cada partido y no cada jugador por igual.
 * Lo que no se puede recalcular (calificación media, forma, experimentales en %) es
 * el promedio de los jugadores ponderado por sus partidos.
 */
export function teamAverageRow(people) {
  const sum = (k) => people.reduce((a, r) => a + Number(r[k] ?? 0), 0);
  const wmean = (k) => {
    const list = people.filter((r) => r[k] != null);
    const w = list.reduce((a, r) => a + r.matches, 0);
    return w ? list.reduce((a, r) => a + Number(r[k]) * r.matches, 0) / w : null;
  };
  const pct = (n, d) => (d ? (100 * n) / d : null);
  const row = {};
  for (const k of Object.keys(people[0] ?? {})) {
    if (people.some((r) => r[k] != null && typeof r[k] !== 'boolean' && !Number.isNaN(Number(r[k])))) row[k] = wmean(k);
  }
  Object.assign(row, { person_id: TEAM, person_name: 'Promedio del equipo', _team: true, _count: people.length, platforms: null });
  for (const k of [
    'matches',
    'wins',
    'draws',
    'losses',
    'goals',
    'assists',
    'shots',
    'passes_made',
    'pass_attempts',
    'tackles_made',
    'tackle_attempts',
    'mom_count',
    'red_cards',
    'seconds_played',
    'minutes_played',
    'goal_diff',
    'team_goals',
    ...PER90_KEYS,
  ])
    row[k] = sum(k);
  const min = row.minutes_played || null;
  Object.assign(row, {
    pass_accuracy_pct: pct(row.passes_made, row.pass_attempts),
    tackle_success_pct: pct(row.tackles_made, row.tackle_attempts),
    mom_pct: pct(row.mom_count, row.matches),
    shot_conversion_pct: pct(row.goals, row.shots),
    goal_participation_pct: pct(row.goals + row.assists, row.team_goals),
    goals_per90: min && (row.goals * 90) / min,
    assists_per90: min && (row.assists * 90) / min,
    ga_per90: min && ((row.goals + row.assists) * 90) / min,
    main_position: null,
  });
  return deriveRow(row);
}

/** Índices relativos a la posición del "equipo": promedio ponderado por partidos (≈100). */
export function teamRelative(people) {
  const out = {};
  for (const k of ['rating_idx', 'ga90_idx', 'pass_idx', 'tackles90_idx', 'save_idx', 'interceptions90_idx_exp']) {
    const list = people.map((p) => [state.relative.get(p.person_id)?.[k], p.matches]).filter(([v]) => v != null);
    const w = list.reduce((a, [, m]) => a + m, 0);
    out[k] = w ? list.reduce((a, [v, m]) => a + Number(v) * m, 0) / w : null;
  }
  return out;
}

export const pickerValue = (v) => (v === TEAM ? TEAM : Number(v));

const n0 = (k) => (t) => Number(t[k] ?? 0);

export const METRIC = {
  avg_rating: { label: 'Calificación', digits: 2, theme: 'General' },
  ga_per90: { label: 'Goles + asistencias por 90 min', digits: 2, theme: 'General' },
  win_pct: { label: '% Victorias', digits: 1, theme: 'General' },
  mom_pct: { label: '% MVP en sus partidos', digits: 1, theme: 'General' },
  goals_p90: { label: 'Goles por 90 min', digits: 2, theme: 'Ataque', p90: n0('goals') },
  assists_p90: { label: 'Asistencias por 90 min', digits: 2, theme: 'Ataque', p90: n0('assists') },
  shots_p90: { label: 'Tiros por 90 min', digits: 2, theme: 'Ataque', p90: n0('shots') },
  conversion_pct: { label: 'Conversión de tiros', digits: 1, theme: 'Ataque', num: n0('goals'), den: n0('shots') },
  dribbles_p90: { label: 'Regates por 90 min*', digits: 2, theme: 'Ataque', p90: n0('dribbles_exp'), exp: 'dribbles_exp' },
  pass_pct: { label: 'Precisión de pase', digits: 1, theme: 'Pase', num: n0('passes_made'), den: n0('pass_attempts') },
  passes_p90: { label: 'Pases completados por 90 min', digits: 1, theme: 'Pase', p90: n0('passes_made') },
  through_p90: { label: 'Pases filtrados por 90 min*', digits: 2, theme: 'Pase', p90: n0('through_passes_exp'), exp: 'through_passes_exp' },
  lost_p90: { label: 'Balones perdidos por 90 min* (menos es mejor)', digits: 2, theme: 'Pase', p90: n0('possession_lost_exp'), exp: 'possession_lost_exp', low: true },
  tackles_p90: { label: 'Entradas ganadas por 90 min', digits: 2, theme: 'Defensa', p90: n0('tackles_made') },
  tackle_pct: { label: '% de entradas ganadas', digits: 1, theme: 'Defensa', num: n0('tackles_made'), den: n0('tackle_attempts') },
  interceptions_p90: { label: 'Intercepciones por 90 min*', digits: 2, theme: 'Defensa', p90: n0('interceptions_exp'), exp: 'interceptions_exp' },
  recoveries_p90: { label: 'Recuperaciones por 90 min*', digits: 2, theme: 'Defensa', p90: n0('possession_won_exp'), exp: 'possession_won_exp' },
  oop_pct: {
    label: '% de avisos fuera de posición* (menos es mejor)',
    digits: 1,
    theme: 'Ubicación',
    num: n0('out_of_position_exp'),
    den: (t) => Number(t.in_position_exp ?? 0) + Number(t.out_of_position_exp ?? 0),
    exp: 'in_position_exp',
    low: true,
  },
  oop_sev3_p90: { label: 'Avisos del nivel más grave por 90 min* (menos es mejor)', digits: 2, theme: 'Ubicación', p90: n0('out_of_position_sev3_exp'), exp: 'out_of_position_sev3_exp', low: true },
};

/** Grupo de un partido, igual que person_split_stats en la base (misma etiqueta), salvo 'rival'. */
function splitBucket(t, split) {
  if (split === 'rival') return rivalGroup(t) ?? 'Sin dato';
  if (split === 'type') return t.match_type === 'leagueMatch' ? 'Liga' : t.match_type === 'playoffMatch' ? 'Play-off' : 'Amistoso';
  if (split === 'team_size') return t.team_size == null ? null : `${t.team_size} jugadores`;
  if (split === 'division') return t.club_division == null ? 'Sin dato' : `División ${t.club_division}`;
  if (split === 'opp_humans') return t.opponent_humans == null ? 'Sin dato' : `${t.opponent_humans} ${Number(t.opponent_humans) === 1 ? 'jugador humano' : 'jugadores humanos'} del rival`;
  return null;
}

/**
 * Grupos que la base no calcula (humanos del rival, nivel del rival frente al nuestro). Arma las mismas filas que
 * person_split_stats (PJ, V-E-D, calificación, G+A/90, % victorias, % MVP) desde la
 * línea de tiempo, con los mismos criterios que el SQL de la 011.
 */
export function clientSplitRows(split) {
  const acc = new Map();
  for (const t of state.timeline) {
    const b = splitBucket(t, split);
    if (b == null) continue;
    const k = `${t.person_id}|${b}`;
    const order = split === 'rival' ? RIVAL_GROUPS.indexOf(b) : split === 'division' ? Number(t.club_division) : Number(t.opponent_humans);
    const a = acc.get(k) ?? { person_id: t.person_id, person_name: t.person_name, bucket: b, bucket_order: b === 'Sin dato' ? 99 : order, ids: new Map(), ratings: [], ga: 0, sec: 0, mom: 0 };
    a.ids.set(t.match_id, t.outcome);
    if (t.rating != null) a.ratings.push(Number(t.rating));
    a.ga += Number(t.goals ?? 0) + Number(t.assists ?? 0);
    a.sec += Number(t.seconds_played ?? 0);
    if (t.is_mom) a.mom++;
    acc.set(k, a);
  }
  return [...acc.values()].map((a) => {
    const n = a.ids.size,
      out = [...a.ids.values()];
    const c = (o) => out.filter((x) => x === o).length;
    return {
      person_id: a.person_id,
      person_name: a.person_name,
      bucket: a.bucket,
      bucket_order: a.bucket_order,
      matches: n,
      wins: c('win'),
      draws: c('draw'),
      losses: c('loss'),
      win_pct: n ? Math.round((1000 * c('win')) / n) / 10 : null,
      ga_per90: a.sec ? Math.round((a.ga * 540000) / a.sec) / 100 : null,
      avg_rating: a.ratings.length ? Math.round((100 * a.ratings.reduce((x, y) => x + y, 0)) / a.ratings.length) / 100 : null,
      mom_pct: n ? Math.round((1000 * a.mom) / n) / 10 : null,
    };
  });
}

/** Calcula en el navegador un dato de Comparar por persona y grupo: Map("persona|grupo" → valor). */
export function splitExtra(metric, split) {
  const m = METRIC[metric];
  const acc = new Map();
  for (const t of state.timeline) {
    if (m.exp && t[m.exp] == null) continue; // dato experimental que falta en ese partido
    const b = splitBucket(t, split);
    if (b == null) continue;
    const k = `${t.person_id}|${b}`;
    const a = acc.get(k) ?? { num: 0, den: 0 };
    if (m.p90) {
      a.num += m.p90(t);
      a.den += Number(t.seconds_played ?? 0);
    } else {
      a.num += m.num(t);
      a.den += m.den(t);
    }
    acc.set(k, a);
  }
  return new Map([...acc].map(([k, a]) => [k, a.den ? (m.p90 ? (a.num * 5400) / a.den : (100 * a.num) / a.den) : null]));
}

/** Resultados del equipo en una lista de partidos. rateOf(m): calificación a promediar (opcional). */
export function teamResults(list, rateOf = null) {
  const n = list.length;
  const c = (o) => list.filter((m) => m.outcome === o).length;
  const ratings = rateOf ? list.map(rateOf).filter((v) => v != null) : [];
  return {
    n,
    w: c('win'),
    d: c('draw'),
    l: c('loss'),
    winPct: n ? (100 * c('win')) / n : null,
    gf: n ? list.reduce((a, m) => a + m.gf, 0) / n : null,
    ga: n ? list.reduce((a, m) => a + m.ga, 0) / n : null,
    rating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
  };
}

export const vedText = (s) => `${s.w}-${s.d}-${s.l}`;

/** Con menos de 3 partidos (o del mínimo elegido) la diferencia puede ser casualidad: fila atenuada. */
export const fewMatches = (n) => n < Math.max(state.minMatches, PODIUM_MIN_MATCHES);

export const lowNote = (n) => (fewMatches(n) ? ' low-sample' : '');

/**
 * Cobertura de un dato que no se capturó desde el principio: en cuántas filas existe.
 * show = false si falta en más de la mitad (se guarda, pero no se muestra: la
 * comparación sería engañosa). partial = existe, pero no en todas.
 */
const COVERAGE_MIN = 0.5;

export function coverage(rows, get) {
  const total = rows.length;
  const have = rows.filter((r) => get(r) != null).length;
  return { total, have, partial: have > 0 && have < total, show: total === 0 || have / total >= COVERAGE_MIN };
}

/**
 * Foto de EA del rival (`v_opponent_snapshots`): la del día del partido o la
 * anterior más cercana; sin `before`, la más reciente. Lista ordenada de vieja a nueva.
 */
export function opponentSnapshot(oppId, before) {
  if (oppId == null) return null;
  const day = before ? before.slice(0, 10) : null;
  let best = null;
  for (const s of state.oppSnaps ?? []) {
    if (String(s.opponent_club_id) !== String(oppId)) continue;
    if (day && s.snapshot_date > day) continue;
    best = s;
  }
  return best;
}

/**
 * Partidos válidos para comparar con los rivales (sin abandonados), con nuestros humanos
 * y los humanos rivales de cada uno. Los rivales se unen por fecha y hora del partido.
 */
export function rivalGames() {
  const games = new Map();
  for (const t of state.timeline) {
    if (t.incomplete || Number(t.seconds_played) <= 0) continue;
    const g = games.get(t.played_at) ?? { at: t.played_at, outcome: t.outcome, ga: Number(t.goals_against ?? 0), us: [], them: [] };
    g.us.push(t);
    games.set(t.played_at, g);
  }
  for (const t of state.oppPlayers ?? []) {
    const g = games.get(t.played_at);
    if (g && Number(t.seconds_played) > 0) g.them.push(t);
  }
  return [...games.values()].filter((g) => g.them.length);
}

/**
 * Jugadores de campo del club frente a los del rival. Cada dato usa los mismos partidos en los
 * dos lados: los completos, con el resultado pedido, donde ambos lo tienen.
 * @param {Array<{kind: string, num: (t: any) => number, den?: (t: any) => number, ok?: (t: any) => boolean}>} metrics
 * @param {string} which 'all' o un resultado ('win', 'loss')
 */
export function usVsThemData(metrics, which = 'all') {
  const field = (list) => list.filter((t) => t.position !== 'goalkeeper');
  const games = rivalGames()
    .filter((g) => which === 'all' || g.outcome === which)
    .map((g) => ({ us: field(g.us), them: field(g.them) }))
    .filter((g) => g.us.length && g.them.length);
  const value = (rows, m) => {
    if (rows.length < 5) return null;
    const sum = (f) => rows.reduce((a, t) => a + f(t), 0);
    if (m.kind === 'mean') return sum(m.num) / rows.length;
    const den = m.kind === 'p90' ? sum((t) => Number(t.seconds_played)) / 5400 : sum(m.den);
    return den > 0 ? sum(m.num) / den : null;
  };
  const items = metrics.map((m) => {
    const has = (t) => !m.ok || m.ok(t);
    // Sin intentos en un lado no hay tasa que comparar: ese partido no cuenta en ninguno.
    const rated = (rows) => rows.length > 0 && (m.kind !== 'ratio' || rows.reduce((a, t) => a + m.den(t), 0) > 0);
    const paired = games.map((g) => ({ us: g.us.filter(has), them: g.them.filter(has) })).filter((g) => rated(g.us) && rated(g.them));
    return {
      m,
      a: value(
        paired.flatMap((g) => g.us),
        m,
      ),
      b: value(
        paired.flatMap((g) => g.them),
        m,
      ),
    };
  });
  const count = (side) => games.reduce((a, g) => a + g[side].length, 0);
  return { nGames: games.length, nOurs: count('us'), nTheirs: count('them'), items };
}

/**
 * "La clave del partido". En cada partido, ¿quién
 * tuvo más de cada dato, nosotros o el rival (por humano y por 90 min, o en proporción)?
 * Puntos por partido cuando se lo ganamos frente a cuando nos lo ganan. Medido el
 * 2026-11-29 con 104 partidos: tiros desde el área* 2,08 frente a 0,61 (r 0,47), tiros
 * r 0,42; % de pase, entradas y aéreos ≈ 0. Son relaciones, no causas.
 */
const KEY_METRICS = [
  { label: 'Tiros desde el área por 90 min*', kind: 'p90', num: (t) => Number(t.box_shots_on_exp ?? 0) + Number(t.box_shots_off_exp ?? 0), ok: (t) => t.box_shots_on_exp != null },
  { label: 'Tiros', kind: 'p90', num: (t) => Number(t.shots ?? 0) },
  {
    label: '% de tiros a puerta*',
    kind: 'ratio',
    num: (t) => Number(t.box_shots_on_exp ?? 0) + Number(t.outside_shots_on_exp ?? 0),
    den: (t) => ['box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp'].reduce((a, k) => a + Number(t[k] ?? 0), 0),
    ok: (t) => t.box_shots_on_exp != null,
  },
  {
    label: '% de acierto en pases hacia adelante*',
    kind: 'ratio',
    num: (t) => Number(t.forward_passes_ok_exp ?? 0),
    den: (t) => Number(t.forward_passes_ok_exp ?? 0) + Number(t.forward_passes_failed_exp ?? 0),
    ok: (t) => t.forward_passes_ok_exp != null,
  },
  { label: 'Pases filtrados*', kind: 'p90', num: (t) => Number(t.through_passes_exp ?? 0), ok: (t) => t.through_passes_exp != null },
  { label: 'Pérdidas por toque*', kind: 'ratio', low: true, num: (t) => Number(t.possession_lost_exp ?? 0), den: ballTouches, ok: (t) => t.possession_lost_exp != null && t.carries_exp != null },
  { label: 'Rivales superados*', kind: 'p90', num: (t) => Number(t.beats_exp ?? 0), ok: (t) => t.beats_exp != null },
  { label: 'Precisión de pase', kind: 'ratio', num: (t) => Number(t.passes_made ?? 0), den: (t) => Number(t.pass_attempts ?? 0) },
  { label: 'Pases completados', kind: 'p90', num: (t) => Number(t.passes_made ?? 0) },
  { label: 'Intercepciones*', kind: 'p90', num: (t) => Number(t.interceptions_exp ?? 0), ok: (t) => t.interceptions_exp != null },
  { label: 'Recuperaciones*', kind: 'p90', num: (t) => Number(t.possession_won_exp ?? 0), ok: (t) => t.possession_won_exp != null },
  { label: 'Entradas ganadas', kind: 'p90', num: (t) => Number(t.tackles_made ?? 0) },
  { label: '% de entradas ganadas', kind: 'ratio', num: (t) => Number(t.tackles_made ?? 0), den: (t) => Number(t.tackle_attempts ?? 0) },
  { label: 'Duelos aéreos ganados*', kind: 'p90', num: (t) => Number(t.aerial_duels_won_exp ?? 0), ok: (t) => t.aerial_duels_won_exp != null },
  { label: 'Faltas*', kind: 'p90', low: true, num: (t) => Number(t.fouls_exp ?? 0), ok: (t) => t.fouls_exp != null },
];

/** Lunes de la semana de una fecha, en hora de Colombia, como 'YYYY-MM-DD'. */
export function weekKey(iso) {
  const day = colDay(iso);
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

export const IMPROVE_MIN = 5;

/** Valor de un dato en un grupo de filas: por 90 min, proporción o promedio. Null si hay pocas filas. */
export function improveValue(rows, s) {
  const ok = rows.filter((t) => (s.ok ? s.ok(t) : true) && Number(t.seconds_played) > 0);
  if (ok.length < IMPROVE_MIN) return null;
  if (s.kind === 'mean') return ok.reduce((a, t) => a + s.num(t), 0) / ok.length;
  const num = ok.reduce((a, t) => a + s.num(t), 0);
  const den = s.kind === 'p90' ? ok.reduce((a, t) => a + Number(t.seconds_played), 0) / 5400 : ok.reduce((a, t) => a + s.den(t), 0);
  return den > 0 ? num / den : null;
}

/** Una partida por persona y partido (si jugó con 2 cuentas en el mismo partido, se promedia). */
export function perMatchRows(matches) {
  const by = new Map();
  for (const m of matches) {
    if (!by.has(m.match_id)) by.set(m.match_id, { ...m, ratings: [], seconds: 0 });
    const e = by.get(m.match_id);
    if (m.rating != null) e.ratings.push(Number(m.rating));
    e.seconds += Number(m.seconds_played ?? 0);
  }
  return [...by.values()].map((e) => ({ ...e, rating: e.ratings.length ? e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length : null }));
}

/** Los avatares se dibujan por nombre. */
export function photoNames(ranking, photos) {
  return new Map(ranking.filter((r) => photos.has(r.person_id)).map((r) => [r.person_name, photos.get(r.person_id)]));
}

// Los colores se asignan POR CLUB y en un orden que no depende de los filtros
// (más partidos según EA primero, luego por id). Antes se asignaban en orden de aparición
// en toda la sesión, y un club podía quedar con dos verdes.
const SERIES_SLOTS = 5; // ver --s1..--s5 en styles.css: más de 5 colores no se distinguen bien

const colorSlots = new Map(); // person_id -> 1..n, del club actual

let colorClub = null,
  colorMembers = null;

/** Color de quienes no alcanzan uno propio. */
export const SHARED_COLOR = 'var(--ink-3)';

export function personColor(id) {
  // Se rehace al cambiar de club o cuando llegan los miembros (una vez por club).
  if (colorClub !== state.clubId || colorMembers !== state.members) {
    colorSlots.clear();
    colorClub = state.clubId;
    colorMembers = state.members;
    const games = new Map();
    for (const m of state.members ?? []) if (m.person_id != null) games.set(m.person_id, (games.get(m.person_id) ?? 0) + Number(m.games_played ?? 0));
    [...games].sort((a, b) => b[1] - a[1] || a[0] - b[0]).forEach(([pid]) => colorSlots.set(pid, colorSlots.size + 1));
  }
  if (!colorSlots.has(id)) colorSlots.set(id, colorSlots.size + 1);
  const n = colorSlots.get(id);
  return n <= SERIES_SLOTS ? `var(--s${n})` : SHARED_COLOR;
}

export const median = (vals) => {
  const v = [...vals].sort((a, b) => a - b);
  return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
};

export function niceRange(vals, pad = 0.1) {
  let lo = Math.min(...vals),
    hi = Math.max(...vals);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const p = (hi - lo) * pad;
  // Un dato que no puede ser negativo no muestra un eje negativo.
  const min = Math.min(...vals);
  return [min >= 0 ? Math.max(0, lo - p) : lo - p, hi + p];
}

/**
 * Cómo cambió el puntaje de una persona. Para cada día con
 * partidos del rango, la misma fórmula con los partidos jugados HASTA ese día (acumulado):
 * el último punto es el puntaje de hoy. PJ y partidos del club salen de la línea de tiempo.
 * Devuelve [{ date, score, place, n, matches }] solo de los días en que tenía el mínimo.
 * Cede el hilo entre días; `alive()` corta si ya no hace falta (devuelve null).
 */
export async function bestHistory(personId, alive = () => true) {
  // Día en hora de Colombia (como el resto del dashboard), no el UTC.
  const dayOf = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const tl = (state.timeline ?? []).map((t) => ({ t, day: dayOf(t.played_at) }));
  const days = [...new Set(tl.map((x) => x.day))].sort();
  const names = new Map(state.ranking.map((r) => [r.person_id, r.person_name]));
  const out = [];
  const yieldIfLong = createYielder();
  for (const day of days) {
    await yieldIfLong();
    if (!alive()) return null;
    const sub = tl.filter((x) => x.day <= day).map((x) => x.t);
    const club = new Set(sub.map((t) => t.match_id)).size;
    const per = new Map();
    for (const t of sub) {
      if (!per.has(t.person_id)) per.set(t.person_id, new Set());
      per.get(t.person_id).add(t.match_id);
    }
    const ranking = [...per].map(([id, s]) => ({ person_id: id, person_name: names.get(id) ?? '', matches: s.size, club_matches: club }));
    const { rows } = computeBest(ranking, sub);
    const i = rows.findIndex((r) => r.p.person_id === personId);
    if (i >= 0 && rows[i].total != null) out.push({ date: day, score: rows[i].total, place: i + 1, n: rows.length, matches: rows[i].p.matches, clubMatches: club });
  }
  return out;
}

export const FIND_MIN_PJ = 10; // partidos de un jugador para el bloque 2

export const FIND_FDR = 0.1; // filtro de casualidades (Benjamini-Hochberg)

export const FIND_COMBO_MIN = 3; // partidos de una combinación de humanos

/** Día en hora de Colombia (UTC−5 todo el año), como 'YYYY-MM-DD'. */
export const colDay = (iso) => new Date(new Date(iso).getTime() - 5 * 3600e3).toISOString().slice(0, 10);

/** Suma días a un 'YYYY-MM-DD'. */
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Instante en que empieza un día en Colombia, para los filtros de fecha; null si está vacío o no es válido. */
export function dayStart(day, plusDays = 0) {
  const start = Date.parse(`${day}T00:00:00-05:00`);
  return Number.isNaN(start) ? null : new Date(start + plusDays * 864e5).toISOString();
}

const pOf = (b, se) => {
  const z = Math.abs(b / se);
  const t = 1 / (1 + 0.2316419 * z);
  const p = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return 2 * p;
};

export function findDecideData() {
  const games = rivalGames();
  const rows = KEY_METRICS.map((m) => {
    const win = [],
      lose = [];
    for (const g of games) {
      const side = (list) => {
        const L = list.filter((t) => t.position !== 'goalkeeper' && (!m.ok || m.ok(t)));
        if (!L.length) return null;
        const num = L.reduce((a, t) => a + m.num(t), 0);
        const den = m.kind === 'p90' ? L.reduce((a, t) => a + Number(t.seconds_played), 0) / 5400 : L.reduce((a, t) => a + m.den(t), 0);
        return den > 0 ? num / den : null;
      };
      const a = side(g.us),
        b = side(g.them);
      if (a == null || b == null || a === b) continue;
      ((m.low ? a < b : a > b) ? win : lose).push(POINTS_OF[g.outcome] ?? 0);
    }
    const mean = (x) => x.reduce((s, v) => s + v, 0) / (x.length || 1),
      sd = (x) => Math.sqrt(x.reduce((s, v) => s + (v - mean(x)) ** 2, 0) / Math.max(1, x.length - 1));
    const diff = mean(win) - mean(lose),
      se = Math.sqrt(sd(win) ** 2 / (win.length || 1) + sd(lose) ** 2 / (lose.length || 1));
    return { m, win: mean(win), lose: mean(lose), nw: win.length, nl: lose.length, diff, clear: win.length >= 5 && lose.length >= 5 && Math.abs(diff) >= 2 * se };
  })
    .filter((r) => r.nw + r.nl >= 10)
    .sort((a, b) => b.diff - a.diff);
  const max = Math.max(...rows.map((r) => Math.max(r.win, r.lose)), 1);
  return { games, rows, max };
}

/** 2. Cuando él hace más X, el equipo… (cada uno contra sí mismo, con filtro de casualidades). */
const FIND_X = [
  {
    label: 'sale de posición*',
    unit: '+10 puntos de %',
    step: 10,
    f: (t) => {
      const a = Number(t.in_position_exp ?? NaN),
        b = Number(t.out_of_position_exp ?? 0);
      return a + b > 0 ? (100 * b) / (a + b) : null;
    },
  },
  { label: 'va a cortar (entradas intentadas)', unit: '+1 por 90 min', step: 1, f: (t) => (Number(t.tackle_attempts) * 5400) / Number(t.seconds_played) },
  { label: 'pierde balones*', unit: '+1 por 90 min', step: 1, f: (t) => (t.possession_lost_exp == null ? null : (Number(t.possession_lost_exp) * 5400) / Number(t.seconds_played)) },
  { label: 'conduce el balón*', unit: '+5 por 90 min', step: 5, f: (t) => (t.carries_exp == null ? null : (Number(t.carries_exp) * 5400) / Number(t.seconds_played)) },
  { label: 'pasa el balón', unit: '+10 pases por 90 min', step: 10, f: (t) => (Number(t.passes_made) * 5400) / Number(t.seconds_played) },
  { label: 'comete faltas*', unit: '+1 por 90 min', step: 1, f: (t) => (t.fouls_exp == null ? null : (Number(t.fouls_exp) * 5400) / Number(t.seconds_played)) },
];

const FIND_Y = [
  { label: 'puntos del equipo', good: 'high', f: (t) => POINTS_OF[t.outcome] ?? 0 },
  { label: 'goles recibidos', good: 'low', f: (t) => Number(t.goals_against) },
];

export function findWhenMoreData() {
  const base = state.timeline.filter((t) => !t.incomplete && Number(t.seconds_played) >= 1800 && t.position && t.position !== 'goalkeeper' && skillGap(t) != null);
  const by = new Map();
  for (const t of base) {
    if (!by.has(t.person_id)) by.set(t.person_id, []);
    by.get(t.person_id).push(t);
  }
  const tests = [];
  for (const [, list] of by) {
    if (list.length < FIND_MIN_PJ) continue;
    for (const X of FIND_X)
      for (const Y of FIND_Y) {
        const data = list.map((t) => ({ x: X.f(t), y: Y.f(t), sk: skillGap(t) / 100, own: Number(t.team_size) || 0, g: 0 })).filter((r) => r.x != null && Number.isFinite(r.x));
        if (data.length < FIND_MIN_PJ) continue;
        const fit = olsFE(data, 'y', ['x', 'sk', 'own'], (r) => r.g);
        if (!fit || !(fit.se > 0)) continue;
        tests.push({ who: list[0].person_name, id: list[0].person_id, X, Y, b: fit.b * X.step, se: fit.se * X.step, n: data.length, p: pOf(fit.b, fit.se) });
      }
  }
  // Benjamini-Hochberg: se queda con los que sobreviven al filtro de casualidades.
  const sorted = [...tests].sort((a, b) => a.p - b.p);
  let k = 0;
  sorted.forEach((t, i) => {
    if (t.p <= ((i + 1) / sorted.length) * FIND_FDR) k = i + 1;
  });
  const keep = sorted.slice(0, k);
  // Si nada pasa el filtro estricto, el bloque no se muestra.
  if (!keep.length) return null;
  const nearly = sorted.slice(k).filter((t) => Math.abs(t.b) >= 2 * t.se);
  return { keep, nearly, tests };
}

// ---------------------------------------------------------------------------
// 0.99.0 (#240): resultados del equipo frente a lo esperado por la diferencia de nivel con el rival.
// Se usan en Alineación sugerida, Compañeros y el detalle del jugador. Es una
// asociación: quién juega y dónde también depende del día y de quién se conectó.
// ---------------------------------------------------------------------------

/** Partidos mínimos para mostrar una fila sin atenuarla. */
export const OUTCOME_MIN = 5;

/**
 * Resumen de los resultados del equipo en un conjunto de filas de la línea de tiempo.
 * Cuenta una vez cada partido con resultado válido (aunque haya varias filas del mismo).
 * `over` es la media de (puntos − esperado) y `se` su error típico (null con menos de 2 PJ).
 * `expected(t)` es la función de `lineupContext(timeline).expected`.
 * @returns {{ n: number, w: number, d: number, l: number, ppm: number | null, over: number | null, se: number | null, gf: number | null, ga: number | null }}
 */
export function outcomeOverExpected(rows, expected) {
  const seen = new Map();
  for (const t of rows) {
    if (t.match_id == null || seen.has(t.match_id) || !Object.hasOwn(POINTS_OF, t.outcome)) continue;
    seen.set(t.match_id, t);
  }
  const games = [...seen.values()];
  const n = games.length;
  const count = (o) => games.filter((t) => t.outcome === o).length;
  const res = games.map((t) => pointsOverExpected(t, expected));
  const over = n ? res.reduce((a, v) => a + v, 0) / n : null;
  const se = n > 1 ? Math.sqrt(res.reduce((a, v) => a + (v - over) ** 2, 0) / (n - 1) / n) : null;
  const avg = (k) => {
    const v = games.map((t) => t[k]).filter((x) => x != null && x !== '' && Number.isFinite(Number(x)));
    return v.length ? v.reduce((a, x) => a + Number(x), 0) / v.length : null;
  };
  return { n, w: count('win'), d: count('draw'), l: count('loss'), ppm: n ? games.reduce((a, t) => a + POINTS_OF[t.outcome], 0) / n : null, over, se, gf: avg('goals_for'), ga: avg('goals_against') };
}

/**
 * Por partido, la fila principal de cada persona (la de más minutos si jugó con dos cuentas).
 * Map match_id -> Map(person_id -> fila).
 */
function mainRows(timeline, minSeconds = 1) {
  const out = new Map();
  for (const t of timeline) {
    if (t.match_id == null || !(Number(t.seconds_played) >= minSeconds)) continue;
    const m = out.get(t.match_id) ?? new Map();
    const prev = m.get(t.person_id);
    if (!prev || Number(t.seconds_played) > Number(prev.seconds_played)) m.set(t.person_id, t);
    out.set(t.match_id, m);
  }
  return out;
}

/**
 * Alineación sugerida: cómo nos fue con los humanos elegidos en sus posiciones.
 * `picks`: [{ personId, position }] con la posición de EA (forward, midfielder, defender, goalkeeper).
 * `exact`: partidos con exactamente esos humanos en esas posiciones (sin otros humanos).
 * `pairs`: cada pareja de la alineación en sus posiciones (puede haber otros humanos), con
 * al menos `min` partidos, ordenadas por partidos.
 */
export function lineupResults(timeline, picks, expected, min = OUTCOME_MIN) {
  const byMatch = mainRows(timeline);
  const at = (m, p) => m.get(p.personId)?.position === p.position;
  const exactRows = [],
    pairs = [];
  for (const m of byMatch.values()) if (m.size === picks.length && picks.every((p) => at(m, p))) exactRows.push(...m.values());
  for (let i = 0; i < picks.length; i++)
    for (let j = i + 1; j < picks.length; j++) {
      const two = [picks[i], picks[j]];
      const rows = [];
      for (const m of byMatch.values()) if (two.every((p) => at(m, p))) rows.push(m.get(two[0].personId));
      const summary = outcomeOverExpected(rows, expected);
      if (summary.n >= min) pairs.push({ picks: two, summary });
    }
  pairs.sort((a, b) => b.summary.n - a.summary.n);
  return { exact: outcomeOverExpected(exactRows, expected), pairs };
}

/**
 * Resultados por grupo de compañeros (antes sin ajustar). Agrupa a los humanos que jugaron
 * al menos 60 min en el mismo partido; con `withPositions`, también por la posición de cada uno.
 * Cada fila conserva los campos anteriores (who, n, p, gf, ga, sk), la diferencia media de nivel (gap) y suma `members` y `summary`.
 */
export function findCombosData(timeline = state.timeline, { withPositions = false, expected = lineupContext(timeline).expected } = {}) {
  const games = new Map();
  for (const t of timeline) {
    if (t.incomplete) continue;
    const e = games.get(t.match_id) ?? { outcome: t.outcome, gf: Number(t.goals_for), ga: Number(t.goals_against), sk: Number(t.opponent_skill_rating ?? NaN), gap: skillGap(t), first: t, rows: [] };
    e.rows.push(t);
    games.set(t.match_id, e);
  }
  const list = [...games.values()];
  const meanSk = list.reduce((a, g) => a + (Number.isFinite(g.sk) ? g.sk : 0), 0) / (list.filter((g) => Number.isFinite(g.sk)).length || 1);
  const by = new Map();
  for (const g of list) {
    // Solo partidos con resultado: así el recuento, los puntos y lo ajustado usan la misma muestra.
    if (!Object.hasOwn(POINTS_OF, g.outcome)) continue;
    const main = new Map();
    for (const t of g.rows) {
      if (!(Number(t.seconds_played) >= 3600)) continue;
      const prev = main.get(t.person_id);
      if (!prev || Number(t.seconds_played) > Number(prev.seconds_played)) main.set(t.person_id, t);
    }
    const members = [...main.values()]
      .map((t) => ({ personId: t.person_id, name: t.person_name, position: withPositions ? (t.position ?? null) : null }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.personId).localeCompare(String(b.personId)) || String(a.position).localeCompare(String(b.position)));
    if (!members.length) continue;
    const k = members.map((m) => `${m.personId}:${m.position ?? ''}`).join('|');
    const e = by.get(k) ?? { who: members.map((m) => m.name), members, n: 0, p: 0, gf: 0, ga: 0, sk: 0, gaps: [], rows: [] };
    e.n++;
    e.p += POINTS_OF[g.outcome];
    e.gf += g.gf;
    e.ga += g.ga;
    e.sk += Number.isFinite(g.sk) ? g.sk : meanSk;
    if (g.gap != null) e.gaps.push(g.gap);
    e.rows.push(g.first);
    by.set(k, e);
  }
  const rows = [...by.values()]
    .filter((e) => e.n >= FIND_COMBO_MIN)
    .map(({ rows: r, gaps, ...e }) => ({ ...e, gap: gaps.length ? gaps.reduce((a, v) => a + v, 0) / gaps.length : null, summary: outcomeOverExpected(r, expected) }))
    .sort((a, b) => b.p / b.n - a.p / a.n);
  return { rows, meanSk };
}

export const CONTRIBUTION_METRICS = ['goal', 'assist', 'rating'];

/**
 * "Su aporte" (detalle del jugador): resultados del equipo cuando la persona marca o no,
 * asiste o no y califica por encima o no de su propia media en el período filtrado.
 * Devuelve una fila por métrica para el total (`group: 'total'`), por cada arquetipo usado
 * (`group: 'archetype'`, `archetypeId`) y por cada posición (`group: 'position'`, `position`).
 * La media de calificación es la de todos sus partidos del filtro, también en cada grupo. `yes` y `no` son resúmenes; la interfaz atenúa los de menos de OUTCOME_MIN partidos.
 * Los partidos sin el dato (calificación ausente) quedan fuera de ese corte.
 */
export function playerContributionData(timeline, personId, expected) {
  const games = [];
  const groupBy = (list, key) => {
    const m = new Map();
    for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
    return m;
  };
  const mine = groupBy(
    timeline.filter((t) => t.person_id === personId && Number(t.seconds_played) > 0),
    (t) => t.match_id,
  );
  for (const rows of mine.values()) {
    const main = rows.reduce((a, t) => (Number(t.seconds_played) > Number(a.seconds_played) ? t : a));
    const sum = (k) => (rows.some((t) => t[k] != null) ? rows.reduce((a, t) => a + Number(t[k] ?? 0), 0) : null);
    const ratings = rows.map((t) => t.rating).filter((v) => v != null && Number(v) > 0);
    games.push({
      row: main,
      archetypeId: main.archetype_id ?? null,
      goal: sum('goals'),
      assist: sum('assists'),
      rating: ratings.length ? ratings.reduce((a, v) => a + Number(v), 0) / ratings.length : null,
    });
  }
  const rated = games.filter((g) => g.rating != null);
  const meanRating = rated.length ? rated.reduce((a, g) => a + g.rating, 0) / rated.length : null;
  const test = {
    goal: (g) => (g.goal == null ? null : g.goal > 0),
    assist: (g) => (g.assist == null ? null : g.assist > 0),
    rating: (g) => (g.rating == null || meanRating == null ? null : g.rating > meanRating),
  };
  const byCount = (m) => [...m].sort((a, b) => b[1].length - a[1].length);
  // 0.100.0 (#243): también por posición (la de más minutos en el partido).
  const groups = [
    ['total', null, games],
    ...byCount(
      groupBy(
        games.filter((g) => g.archetypeId != null),
        (g) => g.archetypeId,
      ),
    ).map(([id, list]) => ['archetype', id, list]),
    ...byCount(
      groupBy(
        games.filter((g) => g.row.position),
        (g) => g.row.position,
      ),
    ).map(([position, list]) => ['position', position, list]),
  ];
  const out = [];
  for (const [group, key, list] of groups)
    for (const metric of CONTRIBUTION_METRICS) {
      const split = (v) =>
        outcomeOverExpected(
          list.filter((g) => test[metric](g) === v).map((g) => g.row),
          expected,
        );
      out.push({
        group,
        archetypeId: group === 'archetype' ? key : null,
        position: group === 'position' ? key : null,
        metric,
        yes: split(true),
        no: split(false),
      });
    }
  return out;
}

export function findTrendsData() {
  const games = findGames();
  const by = new Map();
  for (const g of games) {
    const k = weekKey(g.at);
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(g);
  }
  const weeks = [...by].sort((a, b) => a[0].localeCompare(b[0]));
  const lbl = (k) => {
    const d = new Date(k + 'T00:00:00Z'),
      e = new Date(d);
    e.setUTCDate(e.getUTCDate() + 6);
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return d.getUTCMonth() === e.getUTCMonth() ? `${d.getUTCDate()}–${e.getUTCDate()} ${MES[e.getUTCMonth()]}` : `${d.getUTCDate()} ${MES[d.getUTCMonth()]}–${e.getUTCDate()} ${MES[e.getUTCMonth()]}`;
  };
  return weeks.map(([k, gs]) => [lbl(k), gs]);
}

export function findFormulaData() {
  const p90 = p90of;
  /** @type {Array<[string, (t: any) => number | null]>} */
  const D = [
    ['Calificación', (t) => (t.rating == null ? null : Number(t.rating))],
    ['G+A por 90 min', (t) => ((Number(t.goals) + Number(t.assists)) * 5400) / Number(t.seconds_played)],
    ['Tiros por 90 min', p90('shots')],
    [
      '% de tiros desde el área*',
      (t) => {
        const b = Number(t.box_shots_on_exp ?? NaN) + Number(t.box_shots_off_exp ?? 0),
          o = Number(t.outside_shots_on_exp ?? 0) + Number(t.outside_shots_off_exp ?? 0);
        return b + o > 0 ? (100 * b) / (b + o) : null;
      },
    ],
    ['Precisión de pase', (t) => (Number(t.pass_attempts) > 0 ? (100 * Number(t.passes_made)) / Number(t.pass_attempts) : null)],
    ['Pases completados por 90 min', p90('passes_made')],
    ['% de entradas ganadas', (t) => (Number(t.tackle_attempts) > 0 ? (100 * Number(t.tackles_made)) / Number(t.tackle_attempts) : null)],
    ['Entradas intentadas por 90 min', p90('tackle_attempts')],
    ['Intercepciones por 90 min*', p90('interceptions_exp')],
    ['Pérdidas por 90 min*', p90('possession_lost_exp')],
    ['Fuera de posición %*', FIND_X[0].f],
  ];
  const rows = D.map(([label, f]) => ({ label, ...evalPerSd(f) }))
    .filter((r) => r.b != null)
    .sort((a, b) => b.b - a.b);
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => Math.abs(r.b) + r.se), 0.1);
  return { rows, max };
}

export const EVAL_MIN_MATCHES = 10;

const EVAL_FULL_THRESHOLD = 3.2; // margen conservador para los contrastes simultáneos

const EVAL_HALF_THRESHOLD = 2;

export const evalSign = (v, d = 2) => `${v >= 0 ? '+' : '−'}${fmtNum(Math.abs(v), d)}`;

/**
 * @returns {{ matches: number, players: number, status: string, b?: number, se?: number, n?: number, clear?: boolean }}
 */
function evalFit(data, controls = ['sk', 'own']) {
  const valid = data.filter((r) => r.x != null && [r.x, r.y, ...controls.map((k) => r[k])].every(Number.isFinite));
  const comparable = (sample) => {
    const counts = new Map();
    for (const row of sample) counts.set(row.g, (counts.get(row.g) ?? 0) + 1);
    return sample.filter((row) => counts.get(row.g) >= 2);
  };
  const rows = comparable(valid);
  const matches = [...new Map(rows.map((r) => [r.id, r.at]))].sort(([a, t], [b, u]) => t.localeCompare(u) || String(a).localeCompare(String(b)));
  const summary = { matches: matches.length, players: new Set(rows.flatMap((r) => r.players)).size };
  const fit = (sample, min) => {
    const used = comparable(sample);
    if (new Set(used.map((r) => r.id)).size < min) return null;
    if (used.some((r) => r.g != null) && new Set(used.map((r) => r.g)).size < 2) return null;
    const result = olsFE(
      used,
      'y',
      ['x', ...controls],
      (r) => r.g,
      (r) => r.id,
    );
    return result && Number.isFinite(result.se) && result.se > 0 ? result : null;
  };
  const full = fit(rows, EVAL_MIN_MATCHES * 2);
  if (!full) return { ...summary, status: 'insufficient' };
  const first = new Set(matches.slice(0, Math.floor(matches.length / 2)).map(([id]) => id));
  const early = fit(
    rows.filter((r) => first.has(r.id)),
    EVAL_MIN_MATCHES,
  );
  const late = fit(
    rows.filter((r) => !first.has(r.id)),
    EVAL_MIN_MATCHES,
  );
  if (!early || !late) return { ...summary, ...full, status: 'insufficient' };
  const clear = Math.abs(full.b) >= EVAL_FULL_THRESHOLD * full.se && [early, late].every((part) => Math.sign(part.b) === Math.sign(full.b) && Math.abs(part.b) >= EVAL_HALF_THRESHOLD * part.se);
  return { ...summary, ...full, clear, status: clear ? 'replicated' : 'unconfirmed' };
}

const evalPlayerMeta = (t) => ({ id: t.match_id, at: t.played_at, players: [t.person_id], g: t.person_id });

const evalMatchMeta = (g) => ({ id: g.id, at: g.at, players: g.field.map((t) => t.person_id), g: null });

/** Registros jugador-partido de campo, 30+ min, sin abandonos, con la diferencia de nivel. */
const evalPlayerRows = () => (state.timeline ?? []).filter((t) => !t.incomplete && Number(t.seconds_played) >= 1800 && t.position && t.position !== 'goalkeeper' && skillGap(t) != null);

/** Un registro por partido: nuestros humanos de campo y los tiros rivales desde el área. */
export function evalMatches() {
  const oppBox = new Map();
  // #171: si a algún humano rival le falta el desglose por zonas, el total del partido no se
  // conoce: el partido queda sin dato en vez de sumar solo una parte de los tiros.
  const partial = new Set();
  const matchKey = (t) => `${t.played_at}|${t.match_type}`;
  for (const o of state.oppPlayers ?? []) {
    const key = matchKey(o);
    if (o.box_shots_on_exp == null || o.box_shots_off_exp == null) {
      partial.add(key);
      continue;
    }
    oppBox.set(key, (oppBox.get(key) ?? 0) + Number(o.box_shots_on_exp) + Number(o.box_shots_off_exp));
  }
  for (const key of partial) oppBox.delete(key);
  const by = new Map();
  for (const t of state.timeline ?? []) {
    if (t.incomplete || !(Number(t.seconds_played) > 0)) continue;
    const g = by.get(t.match_id) ?? {
      id: t.match_id,
      at: t.played_at,
      // #171: matchKey() usa played_at; sin este campo el cruce con los tiros rivales no encontraba nada.
      played_at: t.played_at,
      match_type: t.match_type,
      outcome: t.outcome,
      ga: Number(t.goals_against),
      sk: skillGap(t) ?? NaN,
      opp: Number(t.opponent_skill_rating) / 100,
      club: Number(t.club_skill_rating) / 100,
      rows: [],
    };
    g.rows.push(t);
    by.set(t.match_id, g);
  }
  const counts = new Map();
  for (const g of by.values()) counts.set(matchKey(g), (counts.get(matchKey(g)) ?? 0) + 1);
  return [...by.values()]
    .filter((g) => Number.isFinite(g.sk))
    .map((g) => ({ ...g, pts: POINTS_OF[g.outcome] ?? 0, box: counts.get(matchKey(g)) === 1 ? (oppBox.get(matchKey(g)) ?? null) : null, field: g.rows.filter((t) => t.position !== 'goalkeeper') }));
}

/** Efecto de +1 desviación típica de un dato en los puntos, cada jugador contra sí mismo. */
function evalPerSd(f, y = (t) => POINTS_OF[t.outcome] ?? 0) {
  const rows = evalPlayerRows()
    .map((t) => ({ ...evalPlayerMeta(t), x: f(t), y: y(t), sk: skillGap(t) / 100, own: Number(t.team_size) || 0 }))
    .filter((r) => r.x != null && Number.isFinite(r.x));
  const fit = evalFit(rows);
  if (fit.b == null) return fit;
  const m = rows.reduce((a, r) => a + r.x, 0) / rows.length,
    sd = Math.sqrt(rows.reduce((a, r) => a + (r.x - m) ** 2, 0) / (rows.length - 1));
  return { ...fit, b: fit.b * sd, se: fit.se * sd };
}

const p90of = (k) => (t) => (t[k] == null ? null : (Number(t[k]) * 5400) / Number(t.seconds_played));

export const evalWeight = (key) => BEST_CRITERIA.find((criterion) => criterion.key === key)?.weight;

export const evalTotal = (parts) => parts.reduce((total, { w }) => total + w, 0);

export const evalSubWeights = (parts) => `${parts.map(({ label, w }) => `${label} ${w}`).join(' · ')} (de ${evalTotal(parts)})`;

export function evalItems() {
  const items = [];
  const ev = (label, fit, unit) => ({ label, fit, unit });
  const matches = evalMatches();
  const mrow = (x, y) => matches.map((g) => ({ ...evalMatchMeta(g), x: x(g), y: y(g), sk: g.sk / 100, own: g.rows.length })).filter((r) => r.x != null && Number.isFinite(r.x) && r.y != null);
  const tackPct = (g) => {
    const a = g.field.reduce((s, t) => s + Number(t.tackle_attempts ?? 0), 0);
    return a >= 3 ? (100 * g.field.reduce((s, t) => s + Number(t.tackles_made ?? 0), 0)) / a / 10 : null;
  };
  const defVol = (g) => {
    const sec = g.field.reduce((s, t) => s + Number(t.seconds_played), 0);
    return sec ? (g.field.reduce((s, t) => s + Number(t.tackle_attempts ?? 0) + Number(t.interceptions_exp ?? 0), 0) * 5400) / sec : null;
  };

  // 1. Defensa: eficacia o cantidad.
  const dEffPts = evalFit(mrow(tackPct, (g) => g.pts)),
    dEffBox = evalFit(mrow(tackPct, (g) => g.box)),
    dVolPts = evalFit(mrow(defVol, (g) => g.pts)),
    dVolGa = evalFit(mrow(defVol, (g) => g.ga));
  const defenseTotal = evalTotal(SUB.defense);
  const tackleWeight = SUB.defense.find(({ label }) => label === '% de entradas ganadas')?.w ?? 0;
  let alert = null;
  if ((dVolPts?.clear && dVolPts.b > 0) || (dVolGa?.clear && dVolGa.b < 0)) alert = 'La cantidad de acciones defensivas ya se relaciona con los resultados: revisar si vuelve a pesar más.';
  else if (dEffPts?.clear && dEffPts.b > 0) alert = 'Ganar las entradas ya se relaciona claramente con sumar puntos: evaluar si la eficacia debe pesar más.';
  items.push({
    id: 'defense',
    current: `Pesos de Defensa (de ${defenseTotal}): acierto en entradas ${tackleWeight} · cantidad ${defenseTotal - tackleWeight}`,
    alert,
    evidence: [
      ev('Diez puntos porcentuales más de entradas ganadas · cambio en puntos por partido', dEffPts, 'pts'),
      ev('Diez puntos porcentuales más de entradas ganadas · cambio en tiros del rival desde el área*', dEffBox, 'tiros'),
      ev('Una acción defensiva más por jugador y por 90 min* · cambio en puntos', dVolPts, 'pts'),
      ev('Una acción defensiva más por jugador y por 90 min* · cambio en goles recibidos', dVolGa, 'goles'),
    ],
  });

  // 2. Ataque: terminar o conducir (efecto de una desviación típica en los puntos).
  /** @type {Array<[string, (t: any) => number | null]>} */
  const A = [
    ['Tiros por 90 min', p90of('shots')],
    ['Conversión de tiros', (t) => (Number(t.shots) > 0 ? (100 * Number(t.goals)) / Number(t.shots) : null)],
    ['Regates por 90 min*', p90of('dribbles_exp')],
    ['Rivales superados por 90 min*', p90of('beats_exp')],
    ['Conducciones por 90 min*', p90of('carries_exp')],
    ['Faltas recibidas por 90 min*', p90of('fouls_won_exp')],
  ];
  const aFits = A.flatMap(([l, f]) => {
    const part = SUB.attack.find(({ label }) => label === l);
    return part ? [{ l, w: part.w, fit: evalPerSd(f) }] : [];
  });
  const rising = aFits.filter((x) => x.w <= 5 && x.fit?.clear && x.fit.b > 0).map((x) => x.l);
  items.push({
    id: 'attack',
    current: evalSubWeights(SUB.attack),
    alert: rising.length ? `${rising.join(', ')} se relaciona con sumar puntos en ambos tramos: evaluar su peso.` : null,
    evidence: aFits.map((x) => ev(`${x.l} por encima de su valor habitual · cambio en puntos por partido`, x.fit, 'pts')),
  });

  // 2b. Pase: avanzar o acumular. Efecto de una desviación típica en los puntos y en los goles a favor.
  const pct2 = (ok, ko) => (t) => {
    const a = ok.reduce((s, k) => s + Number(t[k] ?? 0), 0),
      b = ko.reduce((s, k) => s + Number(t[k] ?? 0), 0);
    return t[ok[0]] == null || a + b === 0 ? null : (100 * a) / (a + b);
  };
  const P = [
    ['Pases filtrados por 90 min*', p90of('through_passes_exp')],
    ['% de acierto en pases hacia adelante*', pct2(['forward_passes_ok_exp'], ['forward_passes_failed_exp'])],
    ['% de mejores decisiones de pase*', pct2(['best_option_exp'], ['should_have_passed_exp'])],
    ['Pases completados por 90 min', p90of('passes_made')],
    ['% de acierto en pases largos*', pct2(['long_passes_ok_exp'], ['long_passes_failed_exp'])],
    ['Pases al primer toque por 90 min*', p90of('first_time_passes_exp')],
  ];
  const pFits = P.map(([l, f]) => ({ l, pts: evalPerSd(f), gf: evalPerSd(f, (t) => Number(t.goals_for)) }));
  const pRise = pFits.filter((x) => x.pts?.clear && x.pts.b > 0).map((x) => x.l);
  items.push({
    id: 'passing',
    current: evalSubWeights(SUB.passing),
    alert: pRise.length ? `${pRise.join(', ')} ya se relaciona claramente con sumar puntos: evaluar subir su peso.` : null,
    evidence: pFits.flatMap((x) => [
      ev(`${x.l} por encima de su valor habitual · cambio en puntos por partido`, x.pts, 'pts'),
      ev(`${x.l} por encima de su valor habitual · cambio en goles a favor por partido`, x.gf, 'goles'),
    ]),
  });

  // 3. Humanos en cancha.
  const hRating = evalFit(
    evalPlayerRows()
      .filter((t) => t.rating != null)
      .map((t) => ({ ...evalPlayerMeta(t), x: Number(t.team_size) || 0, y: Number(t.rating), sk: skillGap(t) / 100 })),
    ['sk'],
  );
  const hPts = evalFit(
    matches.map((g) => ({ ...evalMatchMeta(g), x: g.rows.length, y: g.pts, sk: g.sk / 100 })),
    ['sk'],
  );
  items.push({
    id: 'humans',
    current: 'La calificación y los datos por 90 min se ajustan según cuántos jugadores del club estuvieron en cancha.',
    alert: hPts.clear ? 'El número de humanos se relaciona con el resultado en ambos tramos: revisar la corrección.' : null,
    evidence: [ev('+1 humano propio → calificación de cada jugador', hRating, 'de calificación'), ev('+1 humano propio → puntos del equipo', hPts, 'pts')],
  });

  // 4. Ubicación.
  const oop = (t) => {
    const a = Number(t.in_position_exp ?? NaN),
      b = Number(t.out_of_position_exp ?? 0);
    return a + b > 0 ? (100 * b) / (a + b) / 10 : null;
  };
  const pl = (f, y) =>
    evalPlayerRows()
      .map((t) => ({ ...evalPlayerMeta(t), x: f(t), y: y(t), sk: skillGap(t) / 100, own: Number(t.team_size) || 0 }))
      .filter((r) => r.x != null && Number.isFinite(r.x));
  const uGa = evalFit(pl(oop, (t) => Number(t.goals_against))),
    uPts = evalFit(pl(oop, (t) => POINTS_OF[t.outcome] ?? 0));
  items.push({
    id: 'position',
    current: `peso ${evalWeight('positioning')}, frente a los demás de la posición`,
    alert: (uGa?.clear && uGa.b > 0) || (uPts?.clear && uPts.b < 0) ? 'Salir de posición ya se relaciona claramente con peores resultados: evaluar subir su peso.' : null,
    evidence: [
      ev('Diez puntos porcentuales más de avisos fuera de posición* · cambio en goles recibidos', uGa, 'goles'),
      ev('Diez puntos porcentuales más de avisos fuera de posición* · cambio en puntos', uPts, 'pts'),
    ],
  });

  // 5. Tarjetas.
  const cards = (g) => g.field.reduce((s, t) => s + Number(t.yellow_cards_exp ?? 0) + 3 * Number(t.red_cards ?? 0), 0);
  const cPts = evalFit(mrow(cards, (g) => g.pts)),
    cGa = evalFit(mrow(cards, (g) => g.ga));
  items.push({
    id: 'cards',
    current: `Juego limpio, peso ${evalWeight('fairplay')}`,
    alert: (cPts?.clear && cPts.b < 0) || (cGa?.clear && cGa.b > 0) ? 'Las tarjetas ya se relacionan claramente con peores resultados: evaluar que cada tarjeta reste.' : null,
    evidence: [
      ev('Un punto más de tarjetas del equipo* (una roja pesa tres) · cambio en puntos', cPts, 'pts'),
      ev('Un punto más de tarjetas del equipo* (una roja pesa tres) · cambio en goles recibidos', cGa, 'goles'),
    ],
  });

  // 6. Media del Pro (factor de nivel, apagado), con el paso de las semanas como control.
  const t0 = (state.timeline ?? []).reduce((oldest, t) => Math.min(oldest, Date.parse(t.played_at)), Infinity);
  const lvl = evalFit(
    evalPlayerRows()
      .filter((t) => t.pro_overall != null && t.rating != null)
      .map((t) => ({
        ...evalPlayerMeta(t),
        x: Number(t.pro_overall),
        y: Number(t.rating),
        sk: skillGap(t) / 100,
        own: Number(t.team_size) || 0,
        wk: (Date.parse(t.played_at) - t0) / 6048e5,
      })),
    ['sk', 'own', 'wk'],
  );
  items.push({
    id: 'level',
    current: LEVEL_FACTOR_ON ? 'Ajuste por media del Pro activo' : 'La media del Pro queda fuera del puntaje',
    alert:
      !LEVEL_FACTOR_ON && lvl?.clear && lvl.b > 0 ? 'Una media del Pro más alta se relaciona con una mejor calificación en ambos tramos. Conviene revisar el ajuste, que sigue desactivado.' : null,
    evidence: [ev('+1 punto de media → calificación (con el paso de las semanas como control)', lvl, 'de calificación')],
  });

  // 7. Diferencia de nivel: usar la resta supone que, con el mismo rival, un nivel
  // propio más alto va con mejores resultados. Con las semanas como control: el nivel sube con el tiempo.
  const weekOf = (at) => (Date.parse(at) - t0) / 6048e5;
  const gapControls = ['opp', 'own', 'wk'];
  const gPts = evalFit(
      matches.map((g) => ({ ...evalMatchMeta(g), x: g.club, y: g.pts, opp: g.opp, own: g.rows.length, wk: weekOf(g.at) })),
      gapControls,
    ),
    gRating = evalFit(
      evalPlayerRows()
        .filter((t) => t.rating != null)
        .map((t) => ({
          ...evalPlayerMeta(t),
          x: Number(t.club_skill_rating) / 100,
          y: Number(t.rating),
          opp: Number(t.opponent_skill_rating) / 100,
          own: Number(t.team_size) || 0,
          wk: weekOf(t.played_at),
        })),
      gapControls,
    );
  items.push({
    id: 'skill-gap',
    current: `La dificultad usa el nivel del rival menos el nuestro. Hasta ${RIVAL_EVEN_GAP} puntos de diferencia, el rival es parejo.`,
    alert: [gPts, gRating].some((f) => f.clear && f.b < 0)
      ? 'Contra rivales del mismo nivel, tener un nivel propio más alto se relaciona con peores resultados. Conviene revisar si se usa la diferencia.'
      : null,
    evidence: [
      ev('+100 puntos de nivel propio contra un rival del mismo nivel → puntos del equipo', gPts, 'pts'),
      ev('+100 puntos de nivel propio contra un rival del mismo nivel → calificación', gRating, 'de calificación'),
    ],
  });
  return items;
}

/** Lo elegido en el menú "Fechas" ("Últimos 10 · Temporada 2"); null si no hay filtro de fechas. */
export function datesFilterLabel({ lastN, seasonNo, from, to }) {
  const short = (v) => shortDay(`${v}T12:00:00Z`);
  const period = seasonNo != null ? `Temporada ${seasonNo}` : from || to ? `${from ? short(from) : '…'} – ${to ? short(to) : 'hoy'}` : null;
  return [lastN ? `Últimos ${lastN}` : null, period].filter(Boolean).join(' · ') || null;
}

export const MATCH_TYPE_NAMES = { leagueMatch: 'Liga', playoffMatch: 'Play-off', friendlyMatch: 'Amistoso' };

/**
 * Filtros que cambian los datos, una pastilla por filtro arriba de las imágenes de Compartir.
 * Las opciones solo visuales (gráficas, experimentales) no se incluyen.
 */
export function shareFilterChips({ types, dates, minMatches, excludeIncomplete, position = '', archetype = '' }) {
  const all = Object.keys(MATCH_TYPE_NAMES);
  const chosen = all.filter((t) => types.includes(t));
  const chips = [chosen.length === all.length ? 'Todos los tipos de partido' : chosen.map((t) => MATCH_TYPE_NAMES[t]).join(', ') || 'Ningún tipo de partido', dates || 'Todas las fechas'];
  // Solo en las tarjetas de Ranking, que son las que se filtran así.
  if (position) chips.push(POS_LABEL[position]);
  if (archetype) chips.push(archetypeName(archetype));
  // El mínimo solo filtra jugadores en las tablas, no los partidos.
  if (minMatches > 1) chips.push(`Tablas con mín. ${minMatches} partidos`);
  if (excludeIncomplete) chips.push('Sin partidos abandonados');
  return chips;
}

/**
 * Fila de cada rótulo para que ninguno pise a otro de la misma fila.
 * @param {{from: number, to: number}[]} spans
 * @returns {number[]}
 */
export function stackLabels(spans) {
  const rows = [];
  return spans.map((span) => {
    const free = rows.findIndex((row) => row.every((other) => span.to <= other.from || span.from >= other.to));
    const row = free < 0 ? rows.length : free;
    (rows[row] ??= []).push(span);
    return row;
  });
}
