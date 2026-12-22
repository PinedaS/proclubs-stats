// Revisión exploratoria local desde la misma captura pública que measure.mjs.
import { readFileSync } from 'node:fs';
import { LINEUP_METRICS, LINEUP_SLOTS, lineupEvidence, lineupObservation, olsFE } from '../../dashboard/calc.js';

const { matches, pms, opp } = JSON.parse(readFileSync(`${process.argv[2]}/r50.json`, 'utf8'));
const matchKey = (row) => JSON.stringify([row.club_id, Date.parse(row.played_at), row.match_type]);
const byKey = new Map();
for (const match of matches) {
  const key = matchKey(match);
  byKey.set(key, byKey.has(key) ? null : match);
}
const byId = new Map(matches.map((match) => [match.match_id, match]));
const qualifying = (row) => Number(row.seconds_played) >= 2700;
const completed = (m) => m && m.winner_by_dnf === false && m.goals_for != null && m.goals_against != null;
const own = pms.filter((row) => qualifying(row) && !row.incomplete && completed(byId.get(row.match_id)));
const rivals = opp
  .filter(qualifying)
  .map((row) => ({ ...row, match: byKey.get(matchKey(row)) }))
  .filter((row) => completed(row.match));
const rosterSizes = new Map(pms.filter((r) => r.team_size != null).map((r) => [r.match_id, Number(r.team_size)]));
const estimate = (rows, sign) => {
  const fit = (list) =>
    list.length >= 15
      ? olsFE(
          list.map((r) => ({ ...r, y: sign * r.margin })),
          'y',
          ['x', 'skill', 'humans', 'opponentHumans'],
          (r) => r.group,
        )
      : null;
  const f = fit(rows);
  if (!f) return '—';
  const halfway = Math.floor(rows.length / 2);
  const first = fit(rows.slice(0, halfway));
  const second = fit(rows.slice(halfway));
  const stable = first && second ? (Math.sign(first.b) === Math.sign(second.b) ? 'mismo signo' : 'cambia signo') : 'sin cortes suficientes';
  return `${f.b.toPrecision(3)} ± ${f.se.toPrecision(2)} (${stable})`;
};

const median = (values) => (values.length ? values.map(Number).sort((a, b) => a - b)[Math.floor(values.length / 2)] : '—');
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const pearson = (pairs) => {
  const x = mean(pairs.map(([v]) => v));
  const y = mean(pairs.map(([, v]) => v));
  const xx = pairs.reduce((a, [v]) => a + (v - x) ** 2, 0);
  const yy = pairs.reduce((a, [, v]) => a + (v - y) ** 2, 0);
  return xx && yy ? pairs.reduce((a, [v, w]) => a + (v - x) * (w - y), 0) / Math.sqrt(xx * yy) : null;
};

console.log(`Captura: ${matches.length} partidos; ${own.length} actuaciones propias y ${rivals.length} rivales elegibles (45+ min, sin abandono, emparejamiento inequívoco en rivales).`);
console.log('Una observación por partido, posición y lado. Se usa la perspectiva del lado evaluado. Estimaciones descriptivas, sin activar pesos.');
for (const line of new Set(LINEUP_SLOTS.map((s) => s.line))) {
  const local = own.filter((row) => row.position === line);
  const visitor = rivals.filter((row) => row.position === line);
  const metrics = new Map(LINEUP_SLOTS.filter((s) => s.line === line).flatMap((s) => LINEUP_METRICS[s.id].map((mt) => [mt.key, mt])));
  const counts = (rows, getMatch) => new Set(rows.map(getMatch)).size;
  console.log(
    `\n${line}: propios ${local.length} actuaciones / ${counts(local, (r) => r.match_id)} partidos; rivales ${visitor.length} / ${counts(visitor, (r) => r.match.match_id)}; segundos medianos ${median(local.map((r) => r.seconds_played))} / ${median(visitor.map((r) => r.seconds_played))}.`,
  );
  const paired = new Map();
  for (const mt of metrics.values()) {
    const aggregate = (rows, getId) => {
      const out = new Map();
      for (const row of rows) {
        const obs = lineupObservation(mt, row);
        if (!obs) continue;
        const id = getId(row);
        const total = out.get(id) ?? { num: 0, den: 0, n: 0 };
        total.num += obs.num;
        total.den += obs.den;
        total.n++;
        out.set(id, total);
      }
      return out;
    };
    const a = aggregate(local, (r) => r.match_id);
    const b = aggregate(visitor, (r) => r.match.match_id);
    const comparable = [...a.keys()].filter((id) => b.has(id)).sort((x, y) => Date.parse(byId.get(x).played_at) - Date.parse(byId.get(y).played_at));
    const getRows = (side) =>
      comparable
        .filter((id) => {
          const match = byId.get(id);
          return rosterSizes.has(id) && match.opponent_humans != null && match.opponent_skill_rating != null && (mt.p90 || Math.min(a.get(id).den, b.get(id).den) >= 5);
        })
        .map((id) => {
          const match = byId.get(id);
          const obs = side.get(id);
          return {
            x: obs.num / obs.den,
            margin: Number(match.goals_for) - Number(match.goals_against),
            skill: Number(match.opponent_skill_rating) / 100,
            humans: rosterSizes.get(id),
            opponentHumans: Number(match.opponent_humans),
            group: `${match.club_id}|${match.match_type}`,
          };
        });
    const ownRows = getRows(a);
    const opponentRows = getRows(b);
    if (!mt.outcomeOverlap) paired.set(mt.key, new Map(comparable.map((id) => [id, a.get(id).num / a.get(id).den])));
    const fit = mt.outcomeOverlap ? 'marcador compartido' : `${estimate(ownRows, 1)} / ${estimate(opponentRows, -1)}`;
    const exposure = (rows) => [...rows.values()].reduce((n, row) => n + row.n, 0);
    console.log(
      `  ${mt.label}: válidas ${exposure(a)}/${local.length} vs ${exposure(b)}/${visitor.length}; ${ownRows.length} partidos comparables, medianas ${median(ownRows.map((r) => r.x.toPrecision(3)))} / ${median(opponentRows.map((r) => r.x.toPrecision(3)))}; asociación propia / rival: ${fit}`,
    );
  }
  const pairs = [...paired];
  for (const [i, [key, values]] of pairs.entries()) {
    for (const [other, ys] of pairs.slice(i + 1)) {
      const common = [...values].filter(([id]) => ys.has(id)).map(([id, val]) => [val, ys.get(id)]);
      const r = common.length >= 20 ? pearson(common) : null;
      if (Math.abs(r) >= 0.8) console.log(`  Redundancia posible propia: ${key} / ${other} r=${r.toFixed(2)} (${common.length} partidos).`);
    }
  }
}
for (const club of new Set(pms.map((row) => row.club_id))) {
  const evidence = lineupEvidence(pms.filter((row) => row.club_id === club));
  const n = [...evidence.values()].filter((e) => e.b != null).length;
  const adjusted = [...evidence.values()].filter((e) => e.factor !== 1);
  console.log(`Club ${club}, producción: ${n} contrastes estimables; ${adjusted.length} ajustes${adjusted.map((e) => ` · ${e.line}/${e.mt.key} ×${e.factor.toFixed(3)}`).join('')}.`);
}
