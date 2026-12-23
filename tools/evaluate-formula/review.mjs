import {
  REVIEW_ARCH_SPLIT,
  REVIEW_CANDIDATES,
  REVIEW_CANDIDATES_DATE,
  REVIEW_DAMAGE_FALL,
  REVIEW_DAMAGE_MATCHES,
  REVIEW_DAMAGE_RULE,
  REVIEW_DAMAGE_T,
  REVIEW_EVERY_MATCHES,
  REVIEW_TOPICS,
} from './topics.mjs';
import {
  BEST_MIN_SPREAD,
  BEST_NOTE_PER_SD_1033,
  BEST_RATING_WEIGHT_1250,
  BEST_REFERENCE_SPREAD,
  BEST_SCALE_A_SPREAD,
  bestSupply,
  compareBestScales,
  fitReviewLine,
  matchRoster,
  POINTS_OF,
  POS_LABEL,
  reviewBestFormula,
  reviewCorrelation,
  reviewLeaders,
  reviewMatchRows,
  scoreReviewMatches,
  setState,
  skillGap,
  summarizeReview,
} from '../../dashboard/calc.js';
import { clubSkillAt, clubSkillReadings } from '../../dashboard/club-skill.js';
import { printPasses, reviewPasses } from './passes.mjs';
import { finishingLuck, printFinishingLuck, printRatingBias, ratingBias } from './rating.mjs';
import { formulaSignals, printSignals } from './signals.mjs';

const FORMULAS = {
  baseline1033: { label: '0.103.3', options: { formula1033: true } },
  scaleOnly: { label: 'Solo escala', options: { supply: false, rivalByLevel: true, neutralUnpaired: true, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  supplyOnly: { label: 'Solo ajuste por el pase de sus compañeros', options: { notePerSd: BEST_NOTE_PER_SD_1033, rivalByLevel: true, neutralUnpaired: true, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  rivalLevel: { label: 'Escala y ajuste por el pase de sus compañeros (0.105.0, nivel del rival solo)', options: { rivalByLevel: true, neutralUnpaired: true, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  impactFactor: { label: '0.106.0, con la diferencia de nivel con el rival', options: { impactByFactor: true, neutralUnpaired: true, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  impactExpected: { label: '0.124.0, con Impacto frente a los puntos esperados', options: { neutralUnpaired: true, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  unpaired: { label: '0.125.0, con margen para los minutos sin compañeros en la posición', options: { rivalTrust: 0, ratingWeight: BEST_RATING_WEIGHT_1250 } },
  ratingWeight: { label: '0.126.0, con menos peso para la calificación', options: { rivalTrust: 0 } },
  current: { label: 'Vigente, con los rivales como referencia para quien juega solo en su posición', options: {} },
  // Candidata: no es un componente publicado, así que no entra en la revisión de daños (COMPONENTS).
  archSplit: {
    label: `Candidata: vigente con ataque y defensa ${REVIEW_ARCH_SPLIT.offensive.attack}/${REVIEW_ARCH_SPLIT.offensive.defense} según el arquetipo`,
    options: { archSplit: REVIEW_ARCH_SPLIT },
  },
};
const formulaEntries = Object.entries(FORMULAS);
// `since`: desde cuándo se juzga cada cambio publicado. La escala y el pase usan el corte fijado con la captura
// de referencia; los demás, la hora en que se integró su versión.
const COMPONENTS = [
  { label: 'Escala', version: '0.104.0', since: '2026-12-15T18:52:35Z', withComponent: 'rivalLevel', withoutComponent: 'supplyOnly' },
  { label: 'El pase de sus compañeros', version: '0.104.0', since: '2026-12-15T18:52:35Z', withComponent: 'rivalLevel', withoutComponent: 'scaleOnly' },
  { label: 'Diferencia de nivel con el rival', version: '0.106.0', since: '2026-12-17T18:55:08Z', withComponent: 'impactFactor', withoutComponent: 'rivalLevel' },
  { label: 'Impacto frente a los puntos esperados', version: '0.107.0', since: '2026-12-17T19:10:23Z', withComponent: 'impactExpected', withoutComponent: 'impactFactor' },
  { label: 'Minutos sin compañeros en la posición', version: '0.125.0', since: '2026-12-23T20:38:58Z', withComponent: 'unpaired', withoutComponent: 'impactExpected' },
  { label: 'Peso de la calificación', version: '0.126.0', since: '2026-12-23T21:39:38Z', withComponent: 'ratingWeight', withoutComponent: 'unpaired' },
  { label: 'Rivales como referencia en la posición', version: '0.127.0', since: '2026-12-23T23:35:46Z', withComponent: 'current', withoutComponent: 'ratingWeight' },
];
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

/**
 * Nuestro nivel en cada partido de la captura, con la misma regla de dashboard/api.js: el
 * último conocido antes de jugarlo. Devuelve partido → nivel.
 */
export function clubSkills({ matches, clubSnapshots = [] }) {
  const clubId = (row) => String(row.club_id);
  const snapshots = Map.groupBy(clubSnapshots, clubId);
  const readings = new Map([...Map.groupBy(matches, clubId)].map(([id, rows]) => [id, clubSkillReadings(snapshots.get(id), rows)]));
  return new Map(matches.map((m) => [matchKey(m), clubSkillAt(readings.get(clubId(m)), m.played_at)?.value ?? null]));
}

export const RIVAL_FORECAST_START = 30;
const RIVAL_SNAPSHOT_LEAD_MS = 30 * 60 * 1000;

/**
 * ¿La diferencia de nivel explica los resultados mejor que el nivel del rival solo?
 * Correlación con los puntos y la diferencia de goles, y predicción hacia adelante: cada
 * partido se predice con una recta ajustada solo con los anteriores. `change` es el error
 * cuadrático con la diferencia menos el error con el nivel solo (negativo = mejor la diferencia).
 * Recibe el nivel propio de las fotos previas. Con `since`, resume solo partidos nuevos.
 */
export function reviewRivalStrength(matches, since = null) {
  const games = matches
    .filter((m) => m.complete && m.points != null && skillGap(m) != null)
    .map((m) => ({ at: Date.parse(m.played_at), level: Number(m.opponent_skill_rating), gap: skillGap(m), points: m.points, goals: Number(m.goals_for) - Number(m.goals_against) }));
  const predict = (past, x, y, game) => {
    const fit = fitReviewLine(past.map((g) => [g[x], g[y]]));
    return fit.yMean + (fit.xx ? (fit.xy / fit.xx) * (game[x] - fit.xMean) : 0);
  };
  return Object.fromEntries(
    ['points', 'goals'].map((y) => {
      const changes = games.flatMap((game, i) => {
        if (i < RIVAL_FORECAST_START || (since != null && game.at <= since)) return [];
        const past = games.slice(0, i);
        const error = (x) => (game[y] - predict(past, x, y, game)) ** 2;
        return [error('gap') - error('level')];
      });
      const correlation = (x) => reviewCorrelation(games.map((g) => [g[x], g[y]]));
      return [y, { level: correlation('level'), gap: correlation('gap'), change: summarizeReview(changes) }];
    }),
  );
}

function peerThroughPassesPer90(_row, peers) {
  const passes = peers.map((peer) => number(peer.through_passes_exp));
  if (passes.some((value) => value == null)) return null;
  const seconds = peers.reduce((sum, peer) => sum + Number(peer.seconds_played), 0);
  return (5400 * passes.reduce((sum, value) => sum + value, 0)) / seconds;
}

function estimatedReceiptsPer90(row) {
  const fields = ['pass_attempts', 'shots', 'possession_lost_exp', 'possession_won_exp', 'interceptions_exp'];
  const values = fields.map((key) => number(row[key]));
  if (values.some((value) => value == null)) return null;
  const [attempts, shots, lost, won, interceptions] = values;
  return (5400 * (attempts + shots + lost - won - interceptions)) / Number(row.seconds_played);
}

const SUPPLY_VARIANTS = [
  { key: 'accuracy', label: 'Precisión oficial (vigente)' },
  { key: 'withThroughPasses', label: 'Precisión + filtrados/90* de los compañeros', component: peerThroughPassesPer90 },
  { key: 'withReceipts', label: 'Precisión + balones recibidos (estimados)*', component: estimatedReceiptsPer90 },
];

function reviewSupply(matches) {
  const rows = matches.flatMap((m) => m.rows);
  return Object.fromEntries(
    SUPPLY_VARIANTS.map(({ key, component }) => {
      const { positions } = bestSupply(rows, component);
      return [key, { active: [...positions.values()].filter(({ active }) => active).length, positions: Object.fromEntries(positions) }];
    }),
  );
}

const targetModels = { rating: ratingAgainstLevel, points: pointsAgainstLevel };

function forecastErrors(history, next, key, metric) {
  const options = FORMULAS[key].options;
  const expected = targetModels[metric](history);
  const residual = (game, id) => {
    const actual = metric === 'rating' ? number(game.people.get(id)?.rating) : game.points;
    const context = expected(game.skill);
    return actual == null || context == null ? null : actual - context;
  };
  const scores = scoreReviewMatches(history, options);
  const complete = history.filter((game) => game.complete);
  const calibration = scores.flatMap(({ id, total }) => {
    const values = complete
      .filter((game) => game.people.has(id))
      .map((game) => residual(game, id))
      .filter((value) => value != null);
    return values.length ? [[total, mean(values)]] : [];
  });
  const fit = fitReviewLine(calibration);
  if (!fit) return new Map();
  const slope = fit.xx ? fit.xy / fit.xx : 0;

  const errors = new Map();
  for (const game of next.filter((match) => match.complete)) {
    const playerErrors = new Map();
    for (const { id, total } of scores) {
      if (!game.people.has(id)) continue;
      const observed = residual(game, id);
      if (observed == null) continue;
      const predicted = fit.yMean + slope * (total - fit.xMean);
      playerErrors.set(id, (predicted - observed) ** 2);
    }
    if (playerErrors.size) errors.set(game.match_id, playerErrors);
  }
  return errors;
}

// Diferencias menores son redondeo: dos escalas equivalentes no deben figurar como un cambio.
const ERROR_TOLERANCE = 1e-12;

export function pairedErrors(withComponent, withoutComponent) {
  const differences = [];
  for (const [match, playerErrors] of withComponent) {
    const comparison = withoutComponent.get(match);
    const paired = [...playerErrors].filter(([id]) => comparison?.has(id)).map(([id, error]) => error - comparison.get(id));
    if (!paired.length) continue;
    const difference = mean(paired);
    differences.push(Math.abs(difference) < ERROR_TOLERANCE ? 0 : difference);
  }
  const stats = summarizeReview(differences);
  const t = stats.se ? stats.mean / stats.se : stats.se === 0 && stats.mean ? Math.sign(stats.mean) * Infinity : null;
  return { ...stats, t, worsens: stats.mean > 0 && t >= REVIEW_DAMAGE_T };
}

function positionChanges(history, block, withComponent, withoutComponent) {
  const matches = [...history, ...block];
  const byPosition = Map.groupBy(
    block.flatMap((m) => m.rows).filter((row) => Number(row.seconds_played) > 0),
    (row) => row.position,
  );
  return Object.fromEntries(
    Object.keys(POS_LABEL).map((position) => {
      const people = new Set(byPosition.get(position)?.map(({ person_id }) => person_id));
      const scores = (key) => scoreReviewMatches(matches, { ...FORMULAS[key].options, position });
      const comparison = new Map(scores(withoutComponent).map(({ id, total }) => [id, total]));
      const differences = scores(withComponent)
        .filter(({ id }) => people.has(id) && comparison.has(id))
        .map(({ id, total }) => total - comparison.get(id));
      return [position, summarizeReview(differences)];
    }),
  );
}

/** Fecha y hora ISO con zona explícita. Sin zona, el corte cambiaría según el equipo que la ejecute. */
export function parseSince(text) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(text ?? '');
  const [year, month, day] = (parts ?? []).slice(1).map(Number);
  const time = parts && new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day ? Date.parse(text) : NaN;
  if (!Number.isFinite(time)) throw new Error('Usa --desde con una fecha y hora ISO válida y su zona, por ejemplo 2026-12-15T18:52:35Z.');
  return time;
}

/** Posiciones cuyo puntaje medio cae en todos los bloques lo bastante para no ser un simple reacomodo. */
export function repeatedFalls(positions) {
  const falls = ({ mean: change, se }) => change != null && se != null && change <= -REVIEW_DAMAGE_FALL && -change > REVIEW_DAMAGE_T * se;
  return Object.keys(POS_LABEL).filter((position) => positions.every((block) => falls(block[position])));
}

/** Quiénes jugaron sin compañeros en su posición y cuánto cambia su puntaje frente a contar esos minutos como neutros. */
export function reviewUnpaired(matches) {
  const before = new Map(scoreReviewMatches(matches, FORMULAS.impactExpected.options).map((p) => [p.id, p.total]));
  return reviewMatchRows(matches, FORMULAS.unpaired.options)
    .filter(({ total }) => Number.isFinite(total))
    .map(({ p, total, unpairedShare, unpairedNeutral }) => ({ id: p.person_id, name: p.person_name, share: unpairedShare, over: unpairedNeutral > 0, total, change: total - before.get(p.person_id) }))
    .sort((a, b) => b.share - a.share);
}

function damageReview(matches, since, components = COMPONENTS) {
  if (since == null) return null;
  const start = matches.findIndex((m) => Date.parse(m.played_at) > since);
  if (start <= 0 || matches.length - start < REVIEW_DAMAGE_MATCHES) return null;
  const blocks = [0, REVIEW_EVERY_MATCHES].map((offset) => {
    const cut = start + offset;
    return { history: matches.slice(0, cut), next: matches.slice(cut, cut + REVIEW_EVERY_MATCHES) };
  });
  return components.map(({ label, withComponent, withoutComponent }) => {
    const positions = blocks.map(({ history, next }) => positionChanges(history, next, withComponent, withoutComponent));
    const forecast = Object.fromEntries(
      Object.keys(targetModels).map((metric) => {
        const errors = (key) => new Map(blocks.flatMap(({ history, next }) => [...forecastErrors(history, next, key, metric)]));
        return [metric, pairedErrors(errors(withComponent), errors(withoutComponent))];
      }),
    );
    return { label, positions, repeatedFalls: repeatedFalls(positions), forecast };
  });
}

/** Cada cambio publicado, juzgado con los partidos posteriores a su publicación. `left`: cuántos faltan. */
function publishedChanges(matches) {
  return COMPONENTS.map((component) => {
    const since = parseSince(component.since);
    const played = matches.filter((m) => Date.parse(m.played_at) > since).length;
    const { label, version } = component;
    return { label, version, left: Math.max(0, REVIEW_DAMAGE_MATCHES - played), damage: damageReview(matches, since, [component])?.[0] ?? null };
  });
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

export function analyzeReview({ clubs, matches, pms, opp = [], rivalTotals = [], opponentSnapshots = [], clubSnapshots = [] }, { since = null } = {}) {
  // La misma referencia que carga el dashboard: todas las fórmulas de la revisión la leen del estado.
  setState({ rivalReference: rivalTotals });
  const byMatch = Map.groupBy(pms, matchKey);
  const matchesByPublicKey = Map.groupBy(matches, publicRivalKey);
  const opponentRows = Map.groupBy(opp, publicRivalKey);
  const snapshots = new Map(opponentSnapshots.map((row) => [snapshotKey(row.for_club_id, row.opponent_club_id, row.snapshot_date), count(row.games_played)]));
  const divisions = Map.groupBy(
    clubSnapshots.filter((s) => s.promotions != null && s.relegations != null).sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date)),
    (s) => String(s.club_id),
  );
  const ownSkill = clubSkills({ matches, clubSnapshots });
  const priorSkills = Map.groupBy(
    clubSnapshots
      .map((snapshot) => ({ ...snapshot, capturedAt: Date.parse(snapshot.captured_at) }))
      .filter((snapshot) => Number.isFinite(snapshot.capturedAt) && number(snapshot.skill_rating) != null)
      .sort((a, b) => a.capturedAt - b.capturedAt),
    (snapshot) => String(snapshot.club_id),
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
        const rows = (byMatch.get(matchKey(m)) ?? []).map((r) => ({
          ...r,
          club_division: normalizedDivision(r, clubDivisions),
          club_skill_rating: ownSkill.get(matchKey(m)),
        }));
        const people = matchRoster(rows).get(m.match_id)?.people ?? new Map();
        return {
          ...m,
          club_skill_rating: ownSkill.get(matchKey(m)),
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
    const cut = chronological.length - REVIEW_EVERY_MATCHES;
    const clubSkillsBeforeMatch = priorSkills.get(String(club.club_id)) ?? [];
    const rivalMatches = chronological.map((m) => {
      const cutoff = Date.parse(m.played_at) - RIVAL_SNAPSHOT_LEAD_MS;
      const snapshot = clubSkillsBeforeMatch.findLast((s) => s.capturedAt <= cutoff);
      return { ...m, club_skill_rating: number(snapshot?.skill_rating) };
    });
    const scales = compareBestScales(chronological);
    const matrix = Object.fromEntries(
      formulaEntries.map(([key, { options }]) => [key, { ...(key === 'current' ? scales.scaleA : reviewBestFormula(chronological, options)), predictive: predictiveValidity(chronological, options) }]),
    );
    return {
      id: club.club_id,
      total: chronological.length,
      name: club.name,
      matrix,
      signals: formulaSignals({ timeline: chronological.flatMap((m) => m.rows), oppPlayers: opp.filter((row) => String(row.club_id) === String(club.club_id)) }),
      supply: reviewSupply(chronological),
      unpaired: { all: reviewUnpaired(chronological), recent: reviewUnpaired(chronological.slice(-REVIEW_DAMAGE_MATCHES)) },
      passes: reviewPasses(chronological),
      damage: damageReview(chronological, since),
      published: publishedChanges(chronological),
      rivalStrength: reviewRivalStrength(rivalMatches, since),
      recentForecast: cut > 0 ? Object.fromEntries(formulaEntries.map(([key, { options }]) => [key, predictiveValidity(chronological, options, cut)])) : null,
      previous: { ...reviewBestFormula(chronological, { legacy: true }), predictive: predictiveValidity(chronological, { legacy: true }) },
      ...scales,
    };
  });
  return {
    clubs: clubReports,
    ratingBias: ratingBias({ matches, pms, opp }),
    finishing: finishingLuck({ matches, pms }),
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

export function printReview(capture, options) {
  const review = analyzeReview(capture, options);
  console.log('\n== Revisión periódica de Mejor jugador y rivales');
  for (const { name, matrix, signals, previous, supply, unpaired, passes, damage, rivalStrength, scale5, scaleA, recentForecast } of review.clubs) {
    console.log(`\n${name}`);
    console.log(`  Comparación de fórmulas sobre los mismos partidos (dispersión mínima ${BEST_MIN_SPREAD})`);
    for (const [label, metrics] of [...formulaEntries.map(([key, { label }]) => [label, matrix[key]]), ['0.90.0 (referencia histórica)', previous]]) {
      const forecast = metrics.predictive;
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
      for (const [key, { label }] of formulaEntries) {
        const forecast = recentForecast[key];
        console.log('    ' + label + ' · calificación ajustada ' + correlationText(forecast.rating) + ' · puntos ajustados ' + correlationText(forecast.points));
      }
    }
    for (const { key, label } of SUPPLY_VARIANTS) {
      const report = supply[key];
      console.log(`  ${label} · ${report.active} de ${Object.keys(report.positions).length} posiciones activas`);
      for (const [position, stats] of Object.entries(report.positions)) {
        console.log(
          `    ${POS_LABEL[position]} · ${stats.rows} filas, ${stats.matches} partidos, ${stats.people} personas con muestra · pendiente ${decimal(stats.slope)} · ajuste medio ${decimal(stats.delta)}`,
        );
      }
    }
    console.log('  Minutos sin compañeros en la posición · parte del total (! si pasa del margen), puntaje y cambio frente a tratarlos como neutros');
    for (const [key, title] of [
      ['all', 'Todos los partidos'],
      ['recent', `Últimos ${REVIEW_DAMAGE_MATCHES}`],
    ]) {
      console.log(
        `    ${title}: ${unpaired[key].map(({ name: player, share, over, total, change }) => `${player} ${decimal(100 * share)} %${over ? '!' : ''}, ${decimal(total)} (${change > 0 ? '+' : ''}${decimal(change)})`).join(' · ') || '—'}`,
      );
    }
    printPasses(passes);
    if (damage) {
      for (const { label, positions, repeatedFalls, forecast } of damage) {
        console.log(`  ${label} · daños en los dos bloques nuevos`);
        for (const position of Object.keys(POS_LABEL)) console.log(`    ${POS_LABEL[position]} · cambio medio de puntaje ${positions.map((block) => estimateText(block[position])).join(' | ')}`);
        console.log(`    Caída repetida: ${repeatedFalls.map((position) => POS_LABEL[position]).join(', ') || '—'}`);
        for (const [metric, title] of [
          ['rating', 'Calificación'],
          ['points', 'Puntos'],
        ]) {
          console.log(`    ${title} · cambio de error cuadrático por partido ${estimateText(forecast[metric])} · t=${decimal(forecast[metric].t)}`);
        }
      }
    }
    printSignals(signals, new Map(REVIEW_TOPICS.map(({ id, title }) => [id, title])));
    console.log('  Fuerza del rival: diferencia de nivel frente al nivel del rival solo');
    for (const [key, title] of [
      ['points', 'Puntos'],
      ['goals', 'Diferencia de goles'],
    ]) {
      const { level, gap, change } = rivalStrength[key];
      console.log(`    ${title} · nivel solo ${correlationText(level)} · diferencia ${correlationText(gap)}`);
      console.log(`      Cambio del error al predecir cada partido con los anteriores (negativo = mejor la diferencia): ${estimateText(change)}`);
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
    const { predictive } = matrix.current;
    console.log(`  Validez predictiva de la escala vigente (${predictive.firstMatches} → ${predictive.nextMatches} partidos, ${predictive.completeNext} completos en el segundo tramo)`);
    console.log(`    Calificación ajustada: ${correlationText(predictive.rating)} · puntos ajustados: ${correlationText(predictive.points)}`);
    for (const p of predictive.players) console.log(`    ${p.name} (${decimal(p.total)}): calificación ${comparisonText(p.rating)} · puntos con él ${comparisonText(p.points)}`);
  }
  printRatingBias(review.ratingBias);
  printFinishingLuck(review.finishing, capture.clubs);
  console.log(`\n  ${REVIEW_DAMAGE_RULE}`);
  if (review.clubs.length >= 2 && review.clubs.every((club) => club.damage)) {
    for (const [i, { label }] of COMPONENTS.entries()) {
      const positionalFall = review.clubs.some((club) => club.damage[i].repeatedFalls.length > 0);
      const metrics = Object.keys(targetModels).filter((metric) => review.clubs.every((club) => club.damage[i].forecast[metric].worsens));
      console.log(
        `    ${label} · caída repetida ${sameOrderText(positionalFall)} · mayor error en todos los clubes ${metrics.map((metric) => (metric === 'rating' ? 'calificación' : 'puntos')).join(', ') || '—'}`,
      );
    }
  } else {
    console.log('    Revisión de daños pendiente hasta reunir los dos bloques nuevos de cada club y señalar el corte de referencia.');
  }
  console.log(`  Candidatas del ${REVIEW_CANDIDATES_DATE}`);
  for (const candidate of REVIEW_CANDIDATES) console.log(`    ${candidate}`);
  console.log(`\n  Rivales por partidos jugados: ${review.completeMatches} partidos completos, ${review.missingSnapshot} sin contador del día`);
  console.log('  Referencia de puntos por partido del 2026-12-07 (153 partidos sin abandonos)');
  for (const g of review.rivals) {
    console.log(`    ${g.group} (${g.matches} partidos, referencia ${decimal(g.historicalPoints)}): puntos/partido ${comparisonText(g.points)}`);
    console.log(`      Calificación: ${comparisonText(g.rating)} · goles de IA rival/partido: ${estimateText(g.ai)}`);
  }
}
