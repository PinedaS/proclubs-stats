// ¿Se puede subir en Mejor jugador sumando pases fáciles? Simula la candidata (los pases por encima
// de lo normal en la posición cuentan una parte) y vigila si alguien hace muchos más. Para measure.mjs.
import { reviewMatchRows, SUB } from '../../dashboard/calc.js';
import { REVIEW_EVERY_MATCHES, REVIEW_PASS_EXCESS, REVIEW_PASS_FARM } from './topics.mjs';

const value = (v) => Number(v ?? 0);
const seconds = (row) => value(row.seconds_played);
const totals = (rows, fn) => rows.reduce((sum, row) => sum + fn(row), 0);
const per90 = (rows) => (totals(rows, seconds) ? (5400 * totals(rows, (row) => value(row.passes_made))) / totals(rows, seconds) : null);

/** Pases que cuentan de cada actuación: los de encima de la media de su posición valen `excess`. */
export function countedPasses(rows, excess = REVIEW_PASS_EXCESS) {
  const normal = new Map([...Map.groupBy(rows, (row) => row.position)].map(([position, list]) => [position, (per90(list) ?? 0) / 5400]));
  return (row) => {
    const made = value(row.passes_made);
    const usual = (normal.get(row.position) ?? 0) * seconds(row);
    return made <= usual ? made : usual + (made - usual) * excess;
  };
}

/** Puntajes con la candidata. Cambia los datos de Pase y Cuida el balón* solo mientras calcula. */
export function scoreWithPassExcess(matches, excess = REVIEW_PASS_EXCESS) {
  const counted = countedPasses(
    matches.flatMap((m) => m.rows),
    excess,
  );
  const quantity = SUB.passing.find(({ label }) => label === 'Pases completados por 90 min');
  const { num } = quantity;
  const dens = SUB.ballcare.map(({ den }) => den);
  try {
    quantity.num = counted;
    for (const spec of SUB.ballcare) spec.den = (row) => counted(row) + value(row.carries_exp);
    return reviewMatchRows(matches, {});
  } finally {
    quantity.num = num;
    SUB.ballcare.forEach((spec, i) => (spec.den = dens[i]));
  }
}

const withExtraPasses = (matches, id, extra) =>
  matches.map((m) => ({ ...m, rows: m.rows.map((row) => (row.person_id === id ? { ...row, passes_made: value(row.passes_made) + extra, pass_attempts: value(row.pass_attempts) + extra } : row)) }));

/** Por persona: pases por 90 min antes y en los últimos partidos, efecto de la candidata y lo que ganaría con pases fáciles de más. */
export function reviewPasses(matches) {
  const totalsOf = (rows) => new Map(rows.filter(({ total }) => Number.isFinite(total)).map(({ p, total }) => [p.person_id, total]));
  const now = reviewMatchRows(matches, {}).filter(({ total }) => Number.isFinite(total));
  const candidate = totalsOf(scoreWithPassExcess(matches));
  const rowsOf = (list, id) => list.flatMap((m) => m.rows).filter((row) => row.person_id === id);
  return now.map(({ p, total }) => {
    const id = p.person_id;
    const farmed = withExtraPasses(matches, id, REVIEW_PASS_FARM);
    return {
      id,
      name: p.person_name,
      before: per90(rowsOf(matches.slice(0, -REVIEW_EVERY_MATCHES), id)),
      recent: per90(rowsOf(matches.slice(-REVIEW_EVERY_MATCHES), id)),
      total,
      change: candidate.get(id) - total,
      farm: totalsOf(reviewMatchRows(farmed, {})).get(id) - total,
      farmCandidate: totalsOf(scoreWithPassExcess(farmed)).get(id) - candidate.get(id),
    };
  });
}

export function printPasses(report) {
  const text = (v, digits = 1) => (Number.isFinite(v) ? v.toFixed(digits) : '—');
  console.log(
    `  Pases de más · por 90 min antes → últimos ${REVIEW_EVERY_MATCHES} partidos · candidata: el exceso cuenta ${REVIEW_PASS_EXCESS} · ganancia con ${REVIEW_PASS_FARM} pases fáciles más por partido, sin contar la calificación`,
  );
  for (const { name, before, recent, total, change, farm, farmCandidate } of report)
    console.log(
      `    ${name}: ${text(before)} → ${text(recent)} · puntaje ${text(total)}, con la candidata ${change > 0 ? '+' : ''}${text(change)} · ganancia hoy ${text(farm)}, con la candidata ${text(farmCandidate)}`,
    );
}
