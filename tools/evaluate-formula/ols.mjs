// Regresión lineal con efecto fijo por grupo (cada jugador contra sí mismo), para measure.mjs.
//
// #151: el error típico se agrupa por partido (cluster-robust, CR1). Los compañeros de un
// mismo partido comparten marcador, rival y estado del partido: contarlos como observaciones
// independientes daba márgenes demasiado chicos. Si alguna fila no trae su partido, se usa el
// error clásico y el resultado lo dice (`clustered: false`).

/** Inversa por Gauss-Jordan con pivoteo parcial. */
export function inv(A) {
  const n = A.length;
  const M = A.map((r, i) => [...r, ...A.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    const d = M[i][i];
    for (let j = 0; j < 2 * n; j++) M[i][j] /= d;
    for (let k = 0; k < n; k++)
      if (k !== i) {
        const f = M[k][i];
        for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j];
      }
  }
  return M.map((r) => r.slice(n));
}

/** Partido de una fila: club + match_id, o null si la fila no lo trae. */
export const matchOf = (r) => (r.match_id != null && r.club_id != null ? `${r.club_id}|${r.match_id}` : null);

/**
 * @param {object[]} rows
 * @param {string} yK  variable dependiente
 * @param {string[]} xKs  explicativas
 * @param {(r: object) => string} gK  grupo del efecto fijo (p. ej. persona×club)
 * @param {(r: object) => string | null} [cK]  partido de cada fila, para agrupar el error
 */
export function feOls(rows, yK, xKs, gK, cK = matchOf) {
  const g = new Map();
  for (const r of rows) {
    const k = gK(r);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(r);
  }
  const Y = [],
    X = [],
    C = [];
  let used = 0;
  for (const rs of g.values()) {
    if (rs.length < 2) continue; // un grupo de 1 no aporta nada dentro de la persona
    used++;
    const my = rs.reduce((a, r) => a + r[yK], 0) / rs.length;
    const mx = xKs.map((k) => rs.reduce((a, r) => a + r[k], 0) / rs.length);
    for (const r of rs) {
      Y.push(r[yK] - my);
      X.push(xKs.map((k, i) => r[k] - mx[i]));
      C.push(cK(r));
    }
  }
  const p = xKs.length,
    n = Y.length,
    G = used;
  const XtX = xKs.map((_, i) => xKs.map((_, j) => X.reduce((a, x) => a + x[i] * x[j], 0)));
  const XtY = xKs.map((_, i) => X.reduce((a, x, t) => a + x[i] * Y[t], 0));
  const Ai = inv(XtX);
  const b = Ai.map((r) => r.reduce((a, v, j) => a + v * XtY[j], 0));
  const res = Y.map((y, t) => y - X[t].reduce((a, v, j) => a + v * b[j], 0));
  const sse = res.reduce((a, e) => a + e * e, 0),
    sst = Y.reduce((a, y) => a + y * y, 0);
  const dof = n - p - G;

  // Error agrupado por partido: (X'X)⁻¹ · Σ_c (X_c'e_c)(X_c'e_c)' · (X'X)⁻¹, con la corrección
  // de muestra chica de Stata: c/(c−1) · (n−1)/(n−p−G).
  const clustered = C.length > 0 && C.every((c) => c != null);
  let se;
  let clusters = null;
  if (clustered) {
    const score = new Map();
    C.forEach((c, t) => {
      if (!score.has(c)) score.set(c, new Array(p).fill(0));
      const s = score.get(c);
      for (let j = 0; j < p; j++) s[j] += X[t][j] * res[t];
    });
    clusters = score.size;
    const meat = xKs.map(() => new Array(p).fill(0));
    for (const s of score.values()) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) meat[i][j] += s[i] * s[j];
    const k = clusters > 1 && dof > 0 ? (clusters / (clusters - 1)) * ((n - 1) / dof) : NaN;
    // V = Ai · meat · Ai, en dos pasos.
    const AM = Ai.map((row) => xKs.map((_, j) => row.reduce((a, v, m) => a + v * meat[m][j], 0)));
    const V = AM.map((row) => xKs.map((_, j) => row.reduce((a, v, m) => a + v * Ai[m][j], 0)));
    se = xKs.map((_, i) => Math.sqrt(k * V[i][i]));
  } else {
    const s2 = sse / dof;
    se = xKs.map((_, i) => Math.sqrt(s2 * Ai[i][i]));
  }
  return { n, groups: G, clusters, clustered, r2: 1 - sse / sst, coef: Object.fromEntries(xKs.map((k, i) => [k, [b[i], se[i]]])) };
}

export const fmt = (o) =>
  `n=${o.n} grupos=${o.groups} ${o.clustered ? `partidos=${o.clusters}` : 'error sin agrupar'} R2within=${o.r2.toFixed(3)}  ` +
  Object.entries(o.coef)
    .map(([k, [b, se]]) => `${k} ${b >= 0 ? '+' : ''}${b.toFixed(3)} ±${se.toFixed(3)} (t ${(b / se).toFixed(1)})`)
    .join(' | ');
