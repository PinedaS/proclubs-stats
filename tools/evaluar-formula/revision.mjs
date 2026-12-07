import { BEST_MIN_SPREAD, computeBest, matchRoster, POINTS_OF } from '../../dashboard/calc.js';

const TOP = 3;
const DAYS = 12;
const SCALE_5 = { minSpread: 5 };
const SCALE_A = { minSpread: 10 };
const GROUPS = ['<10', '10–29', '30–99', '100+'];
const HISTORICAL_POINTS = [2.28, 2.4, 1.09, 1.02];
const DIVISION_X2_FROM = Date.parse('2026-11-26T17:47:00Z');
const colombianDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', dateStyle: 'short' });
const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const number = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const count = (value) => {
  const n = number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
};
const matchKey = (m) => JSON.stringify([String(m.club_id), String(m.match_id)]);
const publicRivalKey = (m) => JSON.stringify([String(m.club_id), Date.parse(m.played_at), m.match_type]);
const snapshotKey = (club, rival, day) => JSON.stringify([String(club), String(rival), day]);

function summarize(values) {
  const n = values.length;
  const average = mean(values);
  const se = n > 1 ? Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (n * (n - 1))) : null;
  return { n, mean: average, se };
}

function linearFit(pairs) {
  if (pairs.length < 2) return null;
  const xMean = mean(pairs.map(([x]) => x));
  const yMean = mean(pairs.map(([, y]) => y));
  const xx = pairs.reduce((sum, [x]) => sum + (x - xMean) ** 2, 0);
  const yy = pairs.reduce((sum, [, y]) => sum + (y - yMean) ** 2, 0);
  const xy = pairs.reduce((sum, [x, y]) => sum + (x - xMean) * (y - yMean), 0);
  return { xMean, yMean, xx, yy, xy };
}

function correlation(pairs) {
  const n = pairs.length;
  const fit = linearFit(pairs);
  if (!fit?.xx || !fit.yy) return { n, r: null, ci95: null };
  const r = Math.max(-1, Math.min(1, fit.xy / Math.sqrt(fit.xx * fit.yy)));
  // Intervalo de Fisher para muestras con variación y sin correlación perfecta.
  const ci95 = n > 3 && Math.abs(r) < 1 ? [-1, 1].map((sign) => Math.tanh(Math.atanh(r) + (sign * 1.96) / Math.sqrt(n - 3))) : null;
  return { n, r, ci95 };
}

// La captura pública trae el código de EA. Aplica la conversión de dashboard/api.js
// para la división propia, que es la que afecta el puntaje.
function normalizedDivision(row, snapshots) {
  const division = number(row.club_division);
  const time = Date.parse(row.played_at);
  if (division == null || !Number.isInteger(division) || !Number.isFinite(time) || time < DIVISION_X2_FROM) return row.club_division;
  const asNew = Math.ceil(division / 2);
  if (division >= 7) return asNew;
  const day = new Date(time).toISOString().slice(0, 10);
  const snapshot = snapshots.findLast((s) => s.snapshot_date <= day) ?? snapshots[0];
  if (!snapshot) return null;
  const expected = Math.min(6, Math.max(1, 6 - Number(snapshot.promotions) + Number(snapshot.relegations)));
  return Math.abs(asNew - expected) < Math.abs(division - expected) ? asNew : division;
}

function score(matches, options) {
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
  return computeBest([...people.values()], timeline, options)
    .rows.filter(({ total }) => Number.isFinite(total))
    .map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total }));
}

function leaders(ranking, limit = ranking.length) {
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
  const odd = score(
    matches.filter((_, i) => i % 2 === 0),
    options,
  );
  const even = score(
    matches.filter((_, i) => i % 2 === 1),
    options,
  );
  const evenScores = new Map(even.map(({ id, total }) => [id, total]));
  const pairs = odd.filter(({ id }) => evenScores.has(id)).map(({ id, total }) => [total, evenScores.get(id)]);
  const oddTop = leaders(odd, TOP);
  const evenTop = leaders(even, TOP);
  const order = (groups) => groups.map((group) => group.map(({ id }) => id).sort());
  return {
    oddMatches: Math.ceil(matches.length / 2),
    evenMatches: Math.floor(matches.length / 2),
    correlation: correlation(pairs),
    oddTop,
    evenTop,
    sameOrder: oddTop.length && evenTop.length ? JSON.stringify(order(oddTop)) === JSON.stringify(order(evenTop)) : null,
  };
}

function expectation(matches, metric, max) {
  const pairs = matches.filter((m) => m.complete && m.skill != null && m[metric] != null).map((m) => [m.skill, m[metric]]);
  const fit = linearFit(pairs);
  const slope = fit?.xx ? fit.xy / fit.xx : 0;
  return (skill) => (fit && skill != null ? Math.max(0, Math.min(max, fit.yMean + slope * (skill - fit.xMean))) : null);
}

function compare(observations) {
  const paired = observations.filter(({ actual, expected }) => actual != null && expected != null);
  return {
    actual: summarize(observations.flatMap(({ actual }) => (actual == null ? [] : [actual]))),
    matchedActual: summarize(paired.map(({ actual }) => actual)),
    expected: summarize(paired.map(({ expected }) => expected)),
    difference: summarize(paired.map(({ actual, expected }) => actual - expected)),
  };
}

const pointsAgainstLevel = (matches) => expectation(matches, 'points', 3);
const ratingAgainstLevel = (matches) => expectation(matches, 'rating', 10);

function predictiveValidity(matches) {
  const middle = Math.floor(matches.length / 2);
  const first = matches.slice(0, middle);
  const next = matches.slice(middle).filter((m) => m.complete);
  const expectedPoints = pointsAgainstLevel(first);
  const expectedRating = ratingAgainstLevel(first);
  const players = score(first).map((player) => {
    const appearances = next.filter((m) => m.people.has(player.id));
    return {
      ...player,
      points: compare(appearances.map((m) => ({ actual: m.points, expected: expectedPoints(m.skill) }))),
      rating: compare(appearances.map((m) => ({ actual: m.people.get(player.id).rating, expected: expectedRating(m.skill) }))),
    };
  });
  const association = (metric) => correlation(players.filter((p) => p[metric].difference.n).map((p) => [p.total, p[metric].difference.mean]));
  return { firstMatches: first.length, nextMatches: matches.length - middle, completeNext: next.length, players, points: association('points'), rating: association('rating') };
}

function stability(matches, options) {
  const dayEnds = new Map();
  for (const [i, m] of matches.entries()) dayEnds.set(colombianDay.format(new Date(m.played_at)), i + 1);
  const days = [...dayEnds.entries()].slice(-DAYS).map(([day, end]) => ({ day, ranking: score(matches.slice(0, end), options) }));
  const players = new Map();
  let changes = 0;
  let compared = 0;
  for (const [i, day] of days.entries()) {
    day.leaders = leaders(day.ranking, 1)[0] ?? [];
    const previous = days[i - 1];
    if (!previous) continue;
    if (previous.leaders.length === 1 && day.leaders.length === 1) {
      compared++;
      if (previous.leaders[0].id !== day.leaders[0].id) changes++;
    }
    const previousScores = new Map(previous.ranking.map(({ id, total }) => [id, total]));
    for (const player of day.ranking) {
      if (!previousScores.has(player.id)) continue;
      const change = players.get(player.id) ?? { name: player.name, values: [] };
      change.values.push(Math.abs(player.total - previousScores.get(player.id)));
      players.set(player.id, change);
    }
  }
  return {
    days,
    changes,
    compared,
    movement: summarize([...players.values()].flatMap(({ values }) => values)),
    players: [...players].map(([id, { name, values }]) => ({ id, name, change: summarize(values) })),
  };
}

function aiGoals(match, matchesByPublicKey, opponentRows) {
  const key = publicRivalKey(match);
  if (matchesByPublicKey.get(key).length !== 1) return null;
  const goals = (opponentRows.get(key) ?? []).map((row) => count(row.goals));
  const humanCount = count(match.opponent_humans);
  const against = count(match.goals_against);
  if (humanCount == null || against == null || goals.length !== humanCount || goals.includes(null)) return null;
  const humanGoals = goals.reduce((sum, value) => sum + value, 0);
  return humanGoals <= against ? against - humanGoals : null;
}

export function analyzeReview({ clubs, matches, pms, opp = [], opponentSnapshots = [], clubSnapshots = [] }) {
  const byMatch = Map.groupBy(pms, matchKey);
  const matchesByPublicKey = Map.groupBy(matches, publicRivalKey);
  const opponentRows = Map.groupBy(opp, publicRivalKey);
  const snapshots = new Map(opponentSnapshots.map((row) => [snapshotKey(row.for_club_id, row.opponent_club_id, row.snapshot_date), count(row.games_played)]));
  const divisions = Map.groupBy(
    clubSnapshots.filter((s) => s.promotions != null && s.relegations != null).sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date)),
    (s) => String(s.club_id),
  );
  const groups = GROUPS.map(() => []);
  let completeMatches = 0;
  let missingSnapshot = 0;
  const clubReports = clubs.map((club) => {
    const clubDivisions = divisions.get(String(club.club_id)) ?? [];
    const chronological = matches
      .filter((m) => String(m.club_id) === String(club.club_id))
      .sort((a, b) => Date.parse(a.played_at) - Date.parse(b.played_at) || String(a.match_id).localeCompare(String(b.match_id)))
      .map((m) => {
        const rows = (byMatch.get(matchKey(m)) ?? []).map((r) => ({ ...r, club_division: normalizedDivision(r, clubDivisions) }));
        const people = matchRoster(rows).get(m.match_id)?.people ?? new Map();
        return {
          ...m,
          rows,
          people,
          rating: mean([...people.values()].map((p) => number(p.rating)).filter((value) => value != null)),
          points: Object.hasOwn(POINTS_OF, m.outcome) ? POINTS_OF[m.outcome] : null,
          skill: number(m.opponent_skill_rating),
          complete: m.winner_by_dnf === false && rows.length > 0 && rows.every((row) => row.incomplete === false),
        };
      });
    const expectedPoints = pointsAgainstLevel(chronological);
    const expectedRating = ratingAgainstLevel(chronological);
    for (const m of chronological.filter((m) => m.complete)) {
      completeMatches++;
      const day = new Date(m.played_at).toISOString().slice(0, 10);
      const games = m.opponent_club_id == null ? null : snapshots.get(snapshotKey(m.club_id, m.opponent_club_id, day));
      if (games == null) {
        missingSnapshot++;
        continue;
      }
      const group = games < 10 ? 0 : games < 30 ? 1 : games < 100 ? 2 : 3;
      groups[group].push({
        points: { actual: m.points, expected: expectedPoints(m.skill) },
        rating: { actual: m.rating, expected: expectedRating(m.skill) },
        ai: aiGoals(m, matchesByPublicKey, opponentRows),
      });
    }
    return {
      name: club.name,
      predictive: predictiveValidity(chronological),
      scale5: { reliability: reliability(chronological, SCALE_5), stability: stability(chronological, SCALE_5) },
      scaleA: { reliability: reliability(chronological, SCALE_A), stability: stability(chronological, SCALE_A) },
    };
  });
  return {
    clubs: clubReports,
    completeMatches,
    missingSnapshot,
    rivals: groups.map((group, i) => ({
      group: GROUPS[i],
      matches: group.length,
      historicalPoints: HISTORICAL_POINTS[i],
      points: compare(group.map((m) => m.points)),
      rating: compare(group.map((m) => m.rating)),
      ai: summarize(group.map((m) => m.ai).filter((value) => value != null)),
    })),
  };
}

const decimal = (value) => (value == null ? '—' : value.toFixed(2));
const estimateText = ({ n, mean: average, se }) => `${decimal(average)} ± ${decimal(se)} (n=${n})`;
const correlationText = ({ n, r, ci95 }) => `r=${decimal(r)} (n=${n}; IC 95 % ${ci95 ? ci95.map(decimal).join(' a ') : '—'})`;
const sameOrderText = (sameOrder) => (sameOrder == null ? '—' : sameOrder ? 'sí' : 'no');
const leaderText = (players) => players.map(({ name }) => name).join(' = ') || '—';
const comparisonText = ({ actual, matchedActual, expected, difference }) =>
  `observado ${estimateText(actual)}; con nivel ${decimal(matchedActual.mean)} frente a esperado ${decimal(expected.mean)}; diferencia ${estimateText(difference)}`;

function rankingText(groups) {
  let place = 1;
  return (
    groups
      .map((group) => {
        const text = `${place}. ${group.map(({ name, total }) => `${name} (${decimal(total)})`).join(' = ')}`;
        place += group.length;
        return text;
      })
      .join(' · ') || '—'
  );
}

export function printReview(capture) {
  const review = analyzeReview(capture);
  console.log('\n== Revisión periódica de Mejor jugador y rivales');
  for (const { name, predictive, scale5, scaleA } of review.clubs) {
    console.log(`\n${name}`);
    const compareScales = (label, reference, variant) => console.log(`    ${label}: escala 5 ${reference} | A (10) ${variant}`);
    const { reliability: halves, stability: recent } = scale5;
    const { reliability: halvesA, stability: recentA } = scaleA;
    console.log(`  Escala de las notas (dispersión mínima vigente: ${BEST_MIN_SPREAD})`);
    console.log(`  Fiabilidad (impares ${halves.oddMatches}, pares ${halves.evenMatches})`);
    compareScales('Correlación', correlationText(halves.correlation), correlationText(halvesA.correlation));
    compareScales('Primeros puestos impares', rankingText(halves.oddTop), rankingText(halvesA.oddTop));
    compareScales('Primeros puestos pares', rankingText(halves.evenTop), rankingText(halvesA.evenTop));
    compareScales('Mismo orden en las dos mitades', sameOrderText(halves.sameOrder), sameOrderText(halvesA.sameOrder));
    console.log(`  Estabilidad (últimos ${recent.days.length} días con partidos)`);
    compareScales('Cambio absoluto medio diario del club', estimateText(recent.movement), estimateText(recentA.movement));
    compareScales('Cambios de líder entre días con líder único', `${recent.changes}/${recent.compared}`, `${recentA.changes}/${recentA.compared}`);
    for (const [i, day] of recent.days.entries()) compareScales(`Líder del ${day.day}`, leaderText(day.leaders), leaderText(recentA.days[i].leaders));
    const changesA = new Map(recentA.players.map(({ id, change }) => [id, change]));
    for (const { id, name: playerName, change } of recent.players) compareScales(`${playerName}, cambio absoluto medio`, estimateText(change), estimateText(changesA.get(id)));
    compareScales('Puestos y puntajes al último día', rankingText(leaders(recent.days.at(-1)?.ranking ?? [])), rankingText(leaders(recentA.days.at(-1)?.ranking ?? [])));
    console.log(`  Validez predictiva de la escala vigente (${predictive.firstMatches} → ${predictive.nextMatches} partidos, ${predictive.completeNext} completos en el segundo tramo)`);
    console.log(`    Calificación ajustada: ${correlationText(predictive.rating)} · puntos ajustados: ${correlationText(predictive.points)}`);
    for (const p of predictive.players) console.log(`    ${p.name} (${decimal(p.total)}): calificación ${comparisonText(p.rating)} · puntos con él ${comparisonText(p.points)}`);
  }
  console.log(`\n  Rivales por partidos jugados: ${review.completeMatches} partidos completos, ${review.missingSnapshot} sin contador del día`);
  console.log('  Referencia de puntos por partido del 2026-12-07 (153 partidos sin abandonos)');
  for (const g of review.rivals) {
    console.log(`    ${g.group} (${g.matches} partidos, referencia ${decimal(g.historicalPoints)}): puntos/partido ${comparisonText(g.points)}`);
    console.log(`      Calificación: ${comparisonText(g.rating)} · goles de IA rival/partido: ${estimateText(g.ai)}`);
  }
}
