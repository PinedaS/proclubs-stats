import { REVIEW_EVERY_MATCHES } from '../../dashboard/review-topics.js';
import {
  BEST_MIN_SPREAD,
  BEST_NOTE_PER_SD,
  BEST_REFERENCE_SPREAD,
  BEST_SCALE_A_SPREAD,
  compareBestScales,
  fitReviewLine,
  matchRoster,
  POINTS_OF,
  reviewBestFormula,
  reviewCorrelation,
  reviewLeaders,
  scoreReviewMatches,
  summarizeReview,
} from '../../dashboard/calc.js';

const GROUPS = ['<10', '10–29', '30–99', '100+'];
const HISTORICAL_POINTS = [2.28, 2.4, 1.09, 1.02];
const DIVISION_X2_FROM = Date.parse('2026-11-26T17:47:00Z');
const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const number = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const count = (value) => {
  const n = number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
};
const matchKey = (m) => JSON.stringify([String(m.club_id), String(m.match_id)]);
const publicRivalKey = (m) => JSON.stringify([String(m.club_id), Date.parse(m.played_at), m.match_type]);
const snapshotKey = (club, rival, day) => JSON.stringify([String(club), String(rival), day]);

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

function expectation(matches, metric, max) {
  const pairs = matches.filter((m) => m.complete && m.skill != null && m[metric] != null).map((m) => [m.skill, m[metric]]);
  const fit = fitReviewLine(pairs);
  const slope = fit?.xx ? fit.xy / fit.xx : 0;
  return (skill) => (fit && skill != null ? Math.max(0, Math.min(max, fit.yMean + slope * (skill - fit.xMean))) : null);
}

function compare(observations) {
  const paired = observations.filter(({ actual, expected }) => actual != null && expected != null);
  return {
    actual: summarizeReview(observations.flatMap(({ actual }) => (actual == null ? [] : [actual]))),
    matchedActual: summarizeReview(paired.map(({ actual }) => actual)),
    expected: summarizeReview(paired.map(({ expected }) => expected)),
    difference: summarizeReview(paired.map(({ actual, expected }) => actual - expected)),
  };
}

const pointsAgainstLevel = (matches) => expectation(matches, 'points', 3);
const ratingAgainstLevel = (matches) => expectation(matches, 'rating', 10);

function predictiveValidity(matches, options = {}, middle = Math.floor(matches.length / 2)) {
  const first = matches.slice(0, middle);
  const next = matches.slice(middle).filter((m) => m.complete);
  const expectedPoints = pointsAgainstLevel(first);
  const expectedRating = ratingAgainstLevel(first);
  const players = scoreReviewMatches(first, options).map((player) => {
    const appearances = next.filter((m) => m.people.has(player.id));
    return {
      ...player,
      points: compare(appearances.map((m) => ({ actual: m.points, expected: expectedPoints(m.skill) }))),
      rating: compare(appearances.map((m) => ({ actual: m.people.get(player.id).rating, expected: expectedRating(m.skill) }))),
    };
  });
  const association = (metric) => reviewCorrelation(players.filter((p) => p[metric].difference.n).map((p) => [p.total, p[metric].difference.mean]));
  return { firstMatches: first.length, nextMatches: matches.length - middle, completeNext: next.length, players, points: association('points'), rating: association('rating') };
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
    const baselineOptions = { formula1033: true };
    const cut = chronological.length - REVIEW_EVERY_MATCHES;
    const recentForecast =
      cut > 0
        ? {
            current: predictiveValidity(chronological, {}, cut),
            previous: predictiveValidity(chronological, { legacy: true }, cut),
            baseline1033: predictiveValidity(chronological, baselineOptions, cut),
          }
        : null;
    return {
      recentForecast,
      name: club.name,
      predictive: predictiveValidity(chronological),
      previous: { ...reviewBestFormula(chronological, { legacy: true }), predictive: predictiveValidity(chronological, { legacy: true }) },
      baseline1033: { ...reviewBestFormula(chronological, baselineOptions), predictive: predictiveValidity(chronological, baselineOptions) },
      ...compareBestScales(chronological),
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
      ai: summarizeReview(group.map((m) => m.ai).filter((value) => value != null)),
    })),
  };
}

const decimal = (value) => (value == null ? '—' : value.toFixed(2));
const estimateText = ({ n, mean: average, se }) => `${decimal(average)} ± ${decimal(se)} (n=${n})`;
const correlationText = ({ n, r, ci95 }) => `r=${decimal(r)} (n=${n}; IC 95 % ${ci95 ? ci95.map(decimal).join(' a ') : '—'})`;
const sameOrderText = (sameOrder) => (sameOrder == null ? '—' : sameOrder ? 'sí' : 'no');
const noteLimitsText = ({ low, high, total }) => `${low} en 0 y ${high} en 100 de ${total}`;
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
  for (const { name, predictive, previous, baseline1033, scale5, scaleA, recentForecast } of review.clubs) {
    console.log(`\n${name}`);
    console.log(`  Comparación de fórmulas con la misma escala (${BEST_NOTE_PER_SD} puntos por desviación, dispersión mínima ${BEST_MIN_SPREAD}) y los mismos partidos`);
    for (const [label, metrics, forecast] of [
      ['0.90.0', previous, previous.predictive],
      ['0.103.3 con la escala vigente', baseline1033, baseline1033.predictive],
      ['Vigente', scaleA, predictive],
    ]) {
      const { stability, reliability } = metrics;
      console.log(
        '    ' +
          label +
          ' · fiabilidad ' +
          correlationText(reliability.correlation) +
          ' · cambio diario ' +
          estimateText(stability.movement) +
          ' · cambios de líder ' +
          stability.changes +
          '/' +
          stability.compared,
      );
      console.log('      Calificación futura ajustada ' + correlationText(forecast.rating) + ' · puntos futuros ajustados ' + correlationText(forecast.points));
      console.log('      Clasificación ' + rankingText(reviewLeaders(stability.days.at(-1)?.ranking ?? [])));
      console.log('      Notas en los extremos: ' + noteLimitsText(stability.noteLimits));
    }
    if (recentForecast) {
      const { firstMatches, nextMatches, completeNext } = recentForecast.current;
      console.log('  Validación sobre los últimos ' + nextMatches + ' partidos (' + completeNext + ' completos), con puntajes de los primeros ' + firstMatches);
      for (const [label, forecast] of [
        ['0.90.0', recentForecast.previous],
        ['0.103.3 con la escala vigente', recentForecast.baseline1033],
        ['Vigente', recentForecast.current],
      ]) {
        console.log('    ' + label + ' · calificación ajustada ' + correlationText(forecast.rating) + ' · puntos ajustados ' + correlationText(forecast.points));
      }
    }
    const compareScales = (label, reference, variant) => console.log(`    ${label}: escala ${BEST_REFERENCE_SPREAD} ${reference} | A (${BEST_SCALE_A_SPREAD}) ${variant}`);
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
    compareScales('Puestos y puntajes al último día', rankingText(reviewLeaders(recent.days.at(-1)?.ranking ?? [])), rankingText(reviewLeaders(recentA.days.at(-1)?.ranking ?? [])));
    compareScales('Notas de criterio en los extremos al último día', noteLimitsText(recent.noteLimits), noteLimitsText(recentA.noteLimits));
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
