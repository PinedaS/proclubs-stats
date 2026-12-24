import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  BEST_CRITERIA,
  BEST_NOTE_PER_SD,
  BEST_NOTE_PER_SD_1033,
  SUB,
  bestSupply,
  roleIndex,
  peerTrust,
  bestIndices,
  colDay,
  compareBestScales,
  computeBest,
  reviewBestFormula,
  reviewMatchRows,
  scaleReviewMatches,
  setState,
} from '../calc.js';
import { clubSkills, pairedErrors, parseSince, analyzeReview, printReview, reviewRivalStrength, repeatedFalls, reviewUnpaired } from '../../tools/evaluate-formula/review.mjs';
import { countedPasses, reviewPasses, scoreWithPassExcess } from '../../tools/evaluate-formula/passes.mjs';
import { finishingLuck, ratingBias } from '../../tools/evaluate-formula/rating.mjs';
import { makeFixture } from './fixture.mjs';

const club = { club_id: 11, name: 'Club inventado' };
const match = (id, day, extra = {}) => ({
  club_id: club.club_id,
  match_id: String(id),
  played_at: `2026-12-${String(day).padStart(2, '0')}T02:00:00Z`,
  match_type: 'leagueMatch',
  winner_by_dnf: false,
  opponent_club_id: 100 + id,
  opponent_skill_rating: 300 + 100 * (id % 3),
  opponent_humans: 2,
  goals_for: 3,
  goals_against: 2,
  outcome: 'win',
  ...extra,
});

function player(m, id, rating, extra = {}) {
  return {
    ...m,
    person_id: id,
    person_name: `Jugador ${id}`,
    seconds_played: 5400,
    incomplete: false,
    position: 'forward',
    team_size: 3,
    rating,
    ...extra,
  };
}

function snapshot(m, games, day = m.played_at.slice(0, 10)) {
  return { for_club_id: m.club_id, opponent_club_id: m.opponent_club_id, snapshot_date: day, games_played: games };
}

test('con dispersión baja, un mínimo de 10 reduce a la mitad la distancia de las notas a 50', () => {
  const matches = Array.from({ length: 6 }, (_, i) => match(i + 1, i + 1));
  const pms = matches.flatMap((m) => [player(m, 1, 8.2), player(m, 2, 8)]);
  const ranking = [1, 2].map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 6, club_matches: 6 }));
  const reference = computeBest(ranking, pms, { minSpread: 5 });
  const actual = computeBest(ranking, pms);
  assert.deepEqual(actual, computeBest(ranking, pms, { minSpread: 10 }));
  const rating = ({ rows }) => rows[0].parts.find(({ c }) => c.key === 'rating');
  assert.ok(rating(reference).score > 50);
  assert.equal(rating(actual).idx, rating(reference).idx);
  assert.equal(rating(actual).score, 50 + (rating(reference).score - 50) / 2);
  assert.ok(actual.rows[0].total < reference.rows[0].total);
});

test('la comparación de escalas usa solo los partidos filtrados y los ordena una vez', () => {
  // Cinco partidos el primer día (el piso del mínimo) y uno más el tercero.
  const early = Array.from({ length: 5 }, (_, i) => ({ ...match(i + 1, 1), played_at: `2026-12-01T1${i + 2}:00:00Z` }));
  const late = match(6, 3);
  const rows = [player(late, 1, 8), ...early.flatMap((m) => [player(m, 1, 8.4), player(m, 2, 8.1)])];
  const matches = scaleReviewMatches(rows);
  assert.deepEqual(
    matches.map(({ match_id, rows }) => [match_id, rows.length]),
    [
      ['1', 2],
      ['2', 2],
      ['3', 2],
      ['4', 2],
      ['5', 2],
      ['6', 1],
    ],
  );
  const full = compareBestScales(matches);
  assert.equal(full.scale5.reliability.evenMatches, 3);
  assert.equal(full.scaleA.stability.days.length, 2);
  assert.equal(full.scaleA.stability.movementDays, 1);

  const earlyIds = new Set(early.map(({ match_id }) => match_id));
  const filtered = compareBestScales(scaleReviewMatches(rows.filter(({ match_id }) => earlyIds.has(match_id))));
  assert.equal(filtered.scale5.reliability.evenMatches, 2);
  assert.equal(filtered.scaleA.stability.days.length, 1);
  assert.equal(filtered.scaleA.stability.movement.mean, null);
});

test('compara fiabilidad, estabilidad, puestos y puntajes con ambas escalas', ({ mock }) => {
  const matches = Array.from({ length: 12 }, (_, i) => match(i + 1, i + 1, { opponent_skill_rating: 400 }));
  const grades = [
    [8.3, 8.2, 8.1],
    [8, 8.4, 8.2],
    [8.2, 8.1, 8.3],
    [8.1, 8.5, 8.4],
  ];
  const pms = matches.flatMap((m, i) => grades[i % grades.length].map((rating, j) => player(m, j + 1, rating, { is_mom: i === 5 && j === 0 })));
  const capture = { clubs: [club], matches, pms };
  const { scale5, scaleA, matrix } = analyzeReview(capture).clubs[0];
  const { reliability, stability } = scale5;
  assert.equal(reliability.correlation.n, 3);
  assert.equal(scaleA.reliability.correlation.n, 3);
  assert.ok(scaleA.reliability.correlation.r > reliability.correlation.r);
  assert.notDeepEqual(scaleA.reliability.oddTop, reliability.oddTop);
  assert.notDeepEqual(scaleA.reliability.evenTop, reliability.evenTop);
  // Con el piso de 5 partidos, los primeros cuatro días no tienen puntaje.
  assert.equal(stability.movement.n, 21);
  assert.equal(scaleA.stability.movement.n, 21);
  assert.ok(scaleA.stability.movement.mean < stability.movement.mean);
  assert.equal(stability.changes, 1);
  assert.equal(scaleA.stability.changes, 1);
  const ranking = [1, 2, 3].map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 12, club_matches: 12 }));
  const finalScores = (minSpread) => computeBest(ranking, pms, { minSpread }).rows.map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total }));
  assert.deepEqual(stability.days.at(-1).ranking, finalScores(5));
  assert.deepEqual(scaleA.stability.days.at(-1).ranking, finalScores(10));

  const log = mock.method(console, 'log', () => {});
  printReview(capture);
  const output = log.mock.calls.map(({ arguments: args }) => args.join(' ')).join('\n');
  assert.match(output, /dispersión mínima vigente: 10/);
  assert.deepEqual(
    matrix.baseline1033.stability.days.at(-1).ranking,
    computeBest(ranking, pms, { formula1033: true }).rows.map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total })),
  );
  assert.match(output, /0\.103\.3 · fiabilidad .* · cambio diario/);
  assert.match(output, /Precisión oficial \(vigente\) · 0 de 4 posiciones activas/);
  assert.match(output, /Precisión \+ filtrados\/90\* de los compañeros · 0 de 4 posiciones activas/);
  assert.match(output, /Precisión \+ balones recibidos \(estimados\)\* · 0 de 4 posiciones activas/);
  assert.match(output, /Calificación futura ajustada .* · puntos futuros ajustados/);
  assert.match(output, /Notas en los extremos: 0 en 0 y 0 en 100 de 21/);
  const correlationLine = output.split('\n').find((line) => line.includes('Correlación: escala 5'));
  assert.ok(correlationLine.includes(`escala 5 r=${reliability.correlation.r.toFixed(2)} `));
  assert.ok(correlationLine.includes(`A (10) r=${scaleA.reliability.correlation.r.toFixed(2)} `));
  const movementLine = output.split('\n').find((line) => line.includes('Cambio absoluto medio diario del club'));
  assert.ok(movementLine.includes(`escala 5 ${stability.movement.mean.toFixed(2)} ±`));
  assert.ok(movementLine.includes(`A (10) ${scaleA.stability.movement.mean.toFixed(2)} ±`));
  assert.match(output, /Cambios de líder entre días con líder único: escala 5 1\/\d+ \| A \(10\) 1\/\d+/);
  const rankingLine = output.split('\n').find((line) => line.includes('Puestos y puntajes al último día'));
  assert.ok(rankingLine.includes(`escala 5 1. Jugador 1 (${finalScores(5)[0].total.toFixed(2)})`));
  assert.ok(rankingLine.includes(`A (10) 1. Jugador 1 (${finalScores(10)[0].total.toFixed(2)})`));
  assert.match(output, /Notas de criterio en los extremos al último día: escala 5 0 en 0 y 0 en 100 de 21 \| A \(10\) 0 en 0 y 0 en 100 de 21/);
});

test('cuenta las notas de criterio en 0 y 100 al último cierre y excluye las ausentes', () => {
  const matches = Array.from({ length: 24 }, (_, i) => match(i + 1, i + 1));
  const ratings = [1, 10, ...Array(10).fill(5.5)];
  const rows = matches.flatMap((m) => ratings.map((rating, i) => player(m, i + 1, rating, { team_size: ratings.length })));
  const { stability } = reviewBestFormula(scaleReviewMatches(rows), { notePerSd: 30 });
  assert.deepEqual(stability.noteLimits, { low: 1, high: 1, total: 72 });
});

test('calcula el ranking real en impares y pares cronológicos del club y compara el orden', () => {
  const matches = Array.from({ length: 12 }, (_, i) => match(i + 1, i + 1));
  const people = [1, 2, 3, 4, 5];
  const grades = [
    [9.7, 9.1, 8.3, 7.8, 6.3],
    [9.7, 8.6, 9.4, 7.0, 6.6],
  ];
  const pms = matches.flatMap((m, i) => people.map((id, j) => player(m, id, grades[i % 2][j], { club_division: 10 })));
  const foreign = match(8, 2, { club_id: 22 });
  const result = analyzeReview({ clubs: [club, { club_id: 22 }], matches: [foreign, ...matches.toReversed()], pms: [...pms, player(foreign, 1, 10)] });
  const { reliability } = result.clubs[0].scaleA;
  const directScore = (parity) => {
    const rows = pms.filter((r) => Number(r.match_id) % 2 === parity).map((r) => ({ ...r, club_division: 5 }));
    const ranking = people.map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 6, club_matches: 6 }));
    return computeBest(ranking, rows)
      .rows.slice(0, 3)
      .map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total }));
  };
  assert.deepEqual([reliability.oddMatches, reliability.evenMatches], [6, 6]);
  assert.deepEqual(reliability.oddTop.flat(), directScore(1));
  assert.deepEqual(reliability.evenTop.flat(), directScore(0));
  assert.equal(reliability.sameOrder, false);
  assert.equal(reliability.correlation.n, 5);
  assert.ok(reliability.correlation.r > 0 && reliability.correlation.r < 1);
  assert.ok(reliability.correlation.ci95[0] < reliability.correlation.r);
  assert.ok(reliability.correlation.ci95[1] > reliability.correlation.r);
  assert.equal(result.clubs[1].scaleA.reliability.sameOrder, null);
});

test('calibra lo esperado solo en el primer tramo y mide la aportación posterior por jugador', () => {
  // Primer tramo: tres partidos repetidos dos veces, para que los dos lleguen al piso de 5.
  const firstHalf = [
    [{ outcome: 'win', opponent_skill_rating: 300 }, 9, 7],
    [{ outcome: 'loss', opponent_skill_rating: 500 }, 7, 5],
    [{ outcome: 'draw', opponent_skill_rating: 400 }, 9, 5],
  ];
  const early = Array.from({ length: 6 }, (_, i) => [match(i + 1, i + 1, firstHalf[i % 3][0]), firstHalf[i % 3][1], firstHalf[i % 3][2]]);
  // Segundo tramo: los tres partidos de antes y tres sin actuaciones (no cuentan como completos).
  const next = [
    match(7, 7, { outcome: 'win', opponent_skill_rating: 500 }),
    match(8, 8, { outcome: 'loss', opponent_skill_rating: null }),
    match(9, 9, { winner_by_dnf: true }),
    match(10, 10),
    match(11, 11),
    match(12, 12),
  ];
  const matches = [...early.map(([m]) => m), ...next];
  const pms = [...early.flatMap(([m, one, two]) => [player(m, 1, one), player(m, 2, two)]), player(next[0], 1, 10), player(next[1], 1, 10), player(next[2], 2, 10)];
  const { predictive } = analyzeReview({ clubs: [club], matches, pms }).clubs[0].matrix.current;
  assert.deepEqual([predictive.firstMatches, predictive.nextMatches, predictive.completeNext], [6, 6, 2]);
  assert.equal(predictive.rating.n, 1);
  assert.equal(predictive.rating.r, null);
  const one = predictive.players.find(({ id }) => id === 1);
  assert.deepEqual(one.points.actual, { n: 2, mean: 1.5, se: 1.5 });
  assert.deepEqual(one.points.difference, { n: 1, mean: 3, se: null });
  assert.deepEqual(one.rating.difference, { n: 1, mean: 4, se: null });
  const two = predictive.players.find(({ id }) => id === 2);
  assert.equal(two.points.actual.n, 0);
  assert.equal(two.rating.difference.mean, null);
});

test('mide 12 días de Colombia con puntajes acumulados y cambios entre líderes únicos', () => {
  const matches = Array.from({ length: 15 }, (_, i) => match(i + 1, i + 2));
  // Dos partidos en el mismo día de Colombia, uno a cada lado de medianoche UTC.
  matches.push(match(30, 15, { played_at: '2026-12-15T23:00:00Z' }));
  const pms = matches.flatMap((m, i) => [player(m, 1, i < 7 ? 9.8 : 4), player(m, 2, i < 7 ? 6 : 10)]);
  const { stability } = analyzeReview({ clubs: [club], matches, pms }).clubs[0].scaleA;
  assert.equal(stability.days.length, 12);
  assert.equal(stability.days[0].day, '2026-12-04');
  assert.equal(stability.days.at(-1).day, '2026-12-15');
  // El primer día del corte acumula 4 partidos: menos que el piso de 5, sin puntaje ni líder.
  assert.deepEqual(stability.days[0].ranking, []);
  assert.deepEqual(stability.days[0].leaders, []);
  assert.deepEqual(
    stability.days[1].leaders.map(({ id }) => id),
    [1],
  );
  assert.equal(stability.days.at(-1).leaders[0].id, 2);
  assert.equal(stability.changes, 1);
  assert.equal(stability.compared, 10);
  assert.equal(stability.players[0].change.n, 10);
  assert.ok(stability.players[0].change.mean > 0);
  assert.ok(stability.players[0].change.se > 0);
});

test('agrupa la foto del día UTC y descuenta todos los goles humanos solo cuando se pueden verificar', () => {
  const games = [0, 9, 10, 29, 30, 99, 100, 110, null, 1, 1, 1];
  const matches = games.map((_, i) => match(i + 1, i + 1));
  matches[7].played_at = matches[6].played_at;
  matches[9].winner_by_dnf = true;
  matches[11].outcome = null;
  const pms = matches.flatMap((m, i) => [player(m, 1, 8, { incomplete: i === 10 }), player(m, 2, 6, { incomplete: i === 10 })]);
  const opponentSnapshots = matches.flatMap((m, i) => [snapshot(m, games[i]), snapshot(m, 800, '2026-12-31'), { ...snapshot(m, 900), for_club_id: 22 }]);
  const opp = [
    { ...matches[0], goals: '1', seconds_played: 15 },
    { ...matches[0], goals: 0 },
    { ...matches[1], goals: 0 }, // falta un humano
    { ...matches[2], goals: null },
    { ...matches[2], goals: 0 },
    { ...matches[3], goals: 3 }, // más goles humanos que goles en contra
    { ...matches[3], goals: 0 },
    { ...matches[4], goals: 0 },
    { ...matches[4], goals: 0 },
    { ...matches[5], goals: 1 },
    { ...matches[5], goals: 1 },
    { ...matches[6], goals: 1 },
    { ...matches[6], goals: 0 },
    { ...matches[9], goals: 0 },
    { ...matches[9], goals: 0 },
  ];
  const result = analyzeReview({ clubs: [club], matches, pms, opp, opponentSnapshots });
  assert.equal(result.completeMatches, 10);
  assert.equal(result.missingSnapshot, 1);
  assert.deepEqual(
    result.rivals.map(({ matches }) => matches),
    [3, 2, 2, 2],
  );
  assert.deepEqual(
    result.rivals.map(({ historicalPoints }) => historicalPoints),
    [2.28, 2.4, 1.09, 1.02],
  );
  assert.deepEqual(
    result.rivals.map(({ ai }) => ai),
    [
      { n: 1, mean: 1, se: null },
      { n: 0, mean: null, se: null },
      { n: 2, mean: 1, se: 1 },
      { n: 0, mean: null, se: null },
    ],
  );
  assert.deepEqual(result.rivals[0].points.difference, { n: 2, mean: 0, se: 0 });
  assert.deepEqual(result.rivals[0].rating.difference, { n: 3, mean: 0, se: 0 });
  assert.equal(analyzeReview({ clubs: [club], matches, pms }).missingSnapshot, 10);
});

const datum = (id, match_id, value, position = 'forward', seconds_played = 5400) => ({ person_id: id, match_id, value, position, seconds_played, _d: 1, _mw: 1 });
const rate = { kind: 'ratio', num: (t) => t.value, den: (t) => t.attempts ?? 1 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' frente a ' + expected);

test('MI-100 pondera por intentos, excluye al propio y usa el histórico si falta el par del partido', () => {
  const mine = [datum(1, 1, 4), { ...datum(1, 3, 6), attempts: 3 }];
  const all = [...mine, datum(2, 1, 2), datum(2, 2, 6)];
  // Histórico 4. En el primer partido (4+2)/2=3, en el tercero 4 por intento.
  close(roleIndex(mine, all, rate), 100 * (1 + (10 / 15 - 1) * peerTrust(2, 0.2)));
  close(roleIndex(mine, all, rate, all, null, new Set(), true), 100 * (1 + (10 / 16 - 1) * peerTrust(2, 1)));
  const inverse = { ...rate, low: true };
  close(roleIndex(mine, all, inverse), 100 * (1 + (30 / 25 - 1) * peerTrust(2, 0.2)));
  const zero = datum(1, 1, 0);
  assert.equal(roleIndex([zero], [zero, datum(2, 1, 0)], inverse), 100);
});
test('MI-100 no cuenta los minutos sin compañeros y distingue datos ausentes', () => {
  const peer = datum(2, 1, 2),
    first = datum(1, 1, 4);
  const base = roleIndex([first], [first, peer], rate);
  for (const share of [0.1, 0.25, 0.4, 0.5]) {
    const rows = [{ ...first, seconds_played: 5400 * (1 - share) }, datum(1, 2, 9, 'defender', 5400 * share)];
    close(roleIndex(rows, [...rows, peer], rate), base);
    // Hasta la 0.124.0 esos minutos valían 100.
    close(roleIndex(rows, [...rows, peer], rate, undefined, null, new Set(), false, new Map(), null), 100 + (base - 100) * (1 - share));
  }
  assert.equal(roleIndex([first], [first, peer], { ...rate, ok: (t) => t.person_id === 1 }), null);
});
test('MI-100 no cuenta en un porcentaje las actuaciones sin intentos (0.98.0)', () => {
  const first = datum(1, 1, 4),
    peer = datum(2, 1, 2);
  const blank = (id, match_id, position) => ({ ...datum(id, match_id, 0, position), attempts: 0 });
  const base = roleIndex([first], [first, peer], rate);
  // Compañeros sin intentos: no suben la confianza en la referencia.
  const empty = [3, 4, 5].map((i) => blank(3, 10 + i));
  close(roleIndex([first], [first, peer, ...empty], rate), base);
  // Minutos propios sin intentos en otra posición: no diluyen el dato hacia 100.
  const mine = [first, blank(1, 2, 'defender')];
  close(roleIndex(mine, [...mine, peer], rate), base);
  // Una posición con compañeros, pero ninguno con intentos, no es una posición sin pares.
  assert.equal(roleIndex([first], [first, blank(2, 1)], rate), null);
  // Los datos por 90 min no cambian, y el modo histórico (0.90.0) conserva el cálculo anterior.
  const p90 = { kind: 'p90', num: (t) => t.value };
  const zeroP90 = datum(3, 11, 0);
  assert.notEqual(roleIndex([first], [first, peer, zeroP90], p90), roleIndex([first], [first, peer], p90));
  const legacy = (all) => roleIndex([first], all, rate, all, null, new Set(), true);
  assert.notEqual(legacy([first, peer, ...empty]), legacy([first, peer]));
});
test('misma actuación por partido con especialistas y dos jugadores que alternan posiciones', () => {
  const all = Array.from({ length: 20 }, (_, i) => [1, 2, 3, 4].map((id) => datum(id, i, 1 + (i % 3), id === 1 || id === 3 + (i % 2) ? 'forward' : 'midfielder')));
  // Las parejas alternas comparten la misma distribución histórica en cada línea.
  for (const pair of all) for (const t of pair) t.value = 1 + (Math.floor(t.match_id / 2) % 3);
  for (const id of [1, 2, 3, 4])
    close(
      roleIndex(
        all.flat().filter((t) => t.person_id === id),
        all.flat(),
        rate,
      ),
      100,
    );
});
// Dos delanteros con diferencias claras. El primero juega además de defensa, donde al principio está solo.
function unpaired(value, mates = 0, extra = 12) {
  const row = (id, i, position, rating, tackles) =>
    player(match(i, 1 + (i % 28)), id, rating, { position, tackles_made: tackles, tackle_attempts: 10, passes_made: 10, pass_attempts: 15, is_mom: id === 1 && position === 'forward' && i % 3 === 0 });
  const pms = Array.from({ length: 12 }, (_, i) => [row(1, i, 'forward', 8, 4), row(2, i, 'forward', 7, 2)]).flat();
  for (let i = 0; i < extra; i++) pms.push(row(1, 12 + i, 'defender', value, value), row(2, 12 + i, i < mates ? 'defender' : 'forward', 7, i < mates ? 5 : 2));
  return pms;
}
const CLUB = [1, 2].map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 24, club_matches: 24 }));
const POSITIONAL = ['rating', 'attack', 'defense', 'passing', 'ballcare', 'positioning', 'mvp'];
const indices = (pms, options) =>
  Object.fromEntries(
    computeBest(CLUB, pms, options)
      .rows.find(({ p }) => p.person_id === 1)
      .parts.map(({ c, idx }) => [c.key, idx]),
  );

const rated = (pms, options) => computeBest(CLUB, pms, options).rows.find(({ p }) => p.person_id === 1);

test('dentro del margen, jugar bien o mal donde nadie más juega no mueve los criterios por posición', () => {
  const good = indices(unpaired(9, 0, 3)),
    bad = indices(unpaired(3, 0, 3)),
    none = indices(unpaired(9, 0, 0));
  for (const key of POSITIONAL) if (key in good) assert.equal(good[key], bad[key], key);
  assert.ok(none.rating > 100 && good.rating > 100);
  assert.ok(indices(unpaired(9, 0, 3), { neutralUnpaired: true }).rating < good.rating, 'la fórmula anterior lo acercaba a 100');
  const row = rated(unpaired(9, 0, 3));
  close(row.unpairedShare, 0.2);
  close(row.unpairedNeutral, 0);
  assert.equal(rated(unpaired(9, 0, 3), { neutralUnpaired: true }).unpairedShare, 0);
});

test('quedarse solo en una posición más allá del margen acerca el puntaje a 100', () => {
  const rating = (extra, options) => indices(unpaired(9, 0, extra), options).rating;
  const values = [3, 6, 12, 24].map((extra) => rating(extra));
  for (let i = 1; i < values.length; i++) assert.ok(values[i] < values[i - 1] && values[i] > 100, String(values));
  assert.ok(rating(24, { unpairedFree: Infinity }) > rating(24));
  // Sin margen se reproduce el trato neutral de todos los minutos sin compañeros.
  close(rating(12, { unpairedFree: 0 }), rating(12, { neutralUnpaired: true }));
  assert.ok(rated(unpaired(9, 0, 12)).unpairedNeutral > 0);
});

test('los minutos entran de a poco cuando aparece un compañero, para bien y para mal', () => {
  const rating = (value, mates) => indices(unpaired(value, mates)).rating;
  const total = Math.abs(rating(3, 10) - rating(3, 0));
  assert.ok(total > 1);
  for (let n = 1; n <= 10; n++) assert.ok(Math.abs(rating(3, n) - rating(3, n - 1)) < total / 2, `salto con ${n} partidos del compañero`);
  assert.ok(rating(3, 10) < rating(3, 0), 'jugar mal baja el puntaje cuando hay con quién comparar');
  assert.ok(rating(9, 10) > rating(3, 10));
});

test('quien juega mejor en la posición supera a quien lleva más partidos', () => {
  const pms = Array.from({ length: 40 }, (_, i) => {
    const m = match(i, 1 + (i % 28));
    return i < 30 ? player(m, 1, 7, { position: 'defender' }) : player(m, 2, 8, { position: 'defender' });
  });
  const ranking = [30, 10].map((matches, i) => ({ person_id: i + 1, person_name: `Jugador ${i + 1}`, matches, club_matches: 40 }));
  assert.equal(computeBest(ranking, pms, { position: 'defender' }).rows[0].p.person_id, 2);
});

test('sin compañeros en ninguna posición, los criterios por posición quedan en 100', () => {
  const pms = Array.from({ length: 6 }, (_, i) => [player(match(i, i + 1), 1, 9, { position: 'defender' }), player(match(i, i + 1), 2, 5)]).flat();
  const { rows } = computeBest(
    CLUB.map((p) => ({ ...p, matches: 6, club_matches: 6 })),
    pms,
  );
  for (const row of rows) {
    assert.equal(row.unpairedShare, 1);
    assert.equal(row.parts.find(({ c }) => c.key === 'rating').idx, 100);
  }
});

// Rivales de los mismos días: delanteros de 7 y defensas de 6, con el doble de entradas que los delanteros.
function rivalRows(defenders = 20, at = (i) => match(i, 1 + (i % 28)).played_at) {
  const row = (i, position, rating, tackles) => ({
    day: colDay(at(i)),
    appearances: 1,
    position,
    seconds_played: 5400,
    rating,
    tackles_made: tackles,
    tackle_attempts: 10,
    passes_made: 10,
    pass_attempts: 15,
  });
  return [...Array.from({ length: 24 }, (_, i) => row(i, 'forward', 7, 2)), ...Array.from({ length: defenders }, (_, i) => row(i, 'defender', 6, 4))];
}

test('sin compañeros en la posición, los rivales distinguen jugar bien de jugar mal', () => {
  const rating = (value, options) => indices(unpaired(value), { rivals: rivalRows(), ...options }).rating;
  assert.ok(rating(8) > rating(6) && rating(6) > rating(4));
  assert.equal(rating(8, { rivalTrust: 0 }), rating(4, { rivalTrust: 0 }), 'sin rivales daba igual');
  // Solo de defensa, igual que un defensa rival y con un compañero del nivel de sus delanteros: 100 exacto.
  const alone = (value) =>
    computeBest(
      CLUB,
      Array.from({ length: 24 }, (_, i) => [
        player(match(i, 1 + (i % 28), { opponent_skill_rating: 400 }), 1, value, { position: 'defender' }),
        player(match(i, 1 + (i % 28), { opponent_skill_rating: 400 }), 2, 7),
      ]).flat(),
      {
        rivals: rivalRows(),
        rivalByLevel: true,
      },
    ).rows.find(({ p }) => p.person_id === 1);
  close(alone(6).parts[0].idx, 100);
  // Cuenta la mitad de la diferencia: 9 frente a 6 es 1,5 veces, así que 125.
  close(alone(9).parts[0].idx, 125);
  assert.deepEqual([alone(6).rivalPositions, alone(6).marginPositions], [['defender'], []]);
});

test('sumar las actuaciones de los rivales da el mismo puntaje', () => {
  const rows = rivalRows();
  const total = (position) => {
    const list = rows.filter((t) => t.position === position);
    const sums = Object.fromEntries(Object.keys(list[0]).map((k) => [k, list.reduce((a, t) => a + Number(t[k]), 0)]));
    return {
      ...sums,
      position,
      day: list[0].day,
    };
  };
  const a = indices(unpaired(9), { rivals: rows }),
    b = indices(unpaired(9), { rivals: ['forward', 'defender'].map(total) });
  for (const key of Object.keys(a)) if (a[key] != null) close(a[key], b[key]);
});

test('los totales de la base traen todas las columnas que usa la fórmula', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20261224000052_rival_daily_totals.sql', import.meta.url), 'utf8');
  const columns = new Set(
    /create table public\.rival_daily_totals \(([\s\S]*?)\n\);/
      .exec(sql)[1]
      .match(/^ {2}\w+/gm)
      .map((c) => c.trim()),
  );
  const used = new Set();
  const row = new Proxy({}, { get: (_, key) => (used.add(key), 1) });
  for (const spec of [...SUB.attack, ...SUB.defense, ...SUB.passing, ...SUB.ballcare]) [spec.num, spec.den, spec.ok].forEach((read) => read?.(row));
  assert.ok(used.size > 20);
  assert.deepEqual(
    [...used].filter((c) => !columns.has(c)),
    [],
  );
});

test('sin rivales suficientes, posteriores o en el arco, se conserva el margen', () => {
  const pms = unpaired(9);
  const before = indices(pms, { rivalTrust: 0 });
  assert.deepEqual(indices(pms, { rivals: rivalRows(14) }), before);
  assert.deepEqual(indices(pms, { rivals: rivalRows(20, () => '2027-01-01T00:00:00Z') }), before, 'un partido posterior no cuenta');
  assert.notDeepEqual(indices(pms, { rivals: rivalRows() }), before);
  const keeper = (rows) => rows.map((t) => (t.position === 'defender' ? { ...t, position: 'goalkeeper' } : t));
  assert.deepEqual(indices(keeper(pms), { rivals: keeper(rivalRows()) }), indices(keeper(pms), { rivalTrust: 0 }));
  assert.deepEqual(rated(pms, { rivals: rivalRows(14) }).marginPositions, ['defender']);
});

test('con compañeros completos en la posición, los rivales no cambian nada', () => {
  const pms = unpaired(9, 12);
  assert.deepEqual(indices(pms, { rivals: rivalRows() }), indices(pms, { rivalTrust: 0 }));
  // El dashboard los toma del estado.
  setState({ rivalReference: rivalRows() });
  assert.deepEqual(indices(unpaired(9)), indices(unpaired(9), { rivals: rivalRows() }));
  setState({ rivalReference: undefined });
});

test('la revisión informa qué minutos no cuentan y cuánto cambia cada puntaje', () => {
  const report = reviewUnpaired(scaleReviewMatches(unpaired(9, 0, 4)));
  assert.deepEqual(
    report.map(({ id, share, over }) => [id, share, over]),
    [
      [1, 0.25, true],
      [2, 0, false],
    ],
  );
  assert.ok(report[0].change > 0);
});

test('un arquero sin pares aporta defensa neutral y no recibe bonificación por rotar', () => {
  const m = match(1, 1),
    p = player(m, 1, 8, { position: 'goalkeeper', saves: 5, goals_conceded: 0 });
  const index = bestIndices([{ person_id: 1 }], [p]).get(1);
  assert.equal(index.defense, 100);
  assert.equal(index.rating, 100);
  assert.equal(index.attack, null);
  assert.equal(index.rotFactor, 1);
  assert.deepEqual(index.rotAttack, []);
});
test('la revisión compara la fórmula anterior con la oficial sin mezclar clubes', () => {
  const matches = Array.from({ length: 12 }, (_, i) => match(i + 1, i + 1));
  const pms = matches.flatMap((m) => [1, 2, 3].map((id) => player(m, id, 8, { possession_lost_exp: id, carries_exp: 10, passes_made: 12 })));
  const capture = { clubs: [club], matches, pms };
  const result = analyzeReview(capture).clubs[0];
  const last = (x) => x.stability.days.at(-1).ranking;
  assert.notDeepEqual(last(result.previous), last(result.scaleA));
  const second = { ...club, club_id: 22 };
  const copy = (x) => ({ ...x, club_id: 22, goals: 5 });
  const joined = analyzeReview({ clubs: [club, second], matches: [...matches, ...matches.map(copy)], pms: [...pms, ...pms.map(copy)] });
  assert.deepEqual(joined.clubs[0], result);
});

test('el tramo reciente de 15 partidos queda fuera del puntaje que se evalúa en todas las fórmulas', () => {
  const matches = Array.from({ length: 25 }, (_, i) => match(i + 1, i + 1));
  const report = (grade) => analyzeReview({ clubs: [club], matches, pms: matches.flatMap((m, i) => [1, 2, 3].map((id) => player(m, id, i < 10 ? 6 + id : grade))) }).clubs[0].recentForecast;
  const a = report(6),
    b = report(9);
  for (const key of ['baseline1033', 'scaleOnly', 'supplyOnly', 'rivalLevel', 'impactFactor', 'impactExpected', 'unpaired', 'ratingWeight', 'current', 'archSplit']) {
    assert.equal(a[key].firstMatches, 10);
    assert.equal(a[key].nextMatches, 15);
    assert.equal(a[key].players.length, 3);
    assert.deepEqual(
      a[key].players.map((x) => x.total),
      b[key].players.map((x) => x.total),
    );
    assert.notEqual(a[key].players[0].rating.actual.mean, b[key].players[0].rating.actual.mean);
  }
});

test('MI-100 suma referencias por posición con peso parcial y tope por compañero', () => {
  const mine = [datum(1, 0, 2)];
  const peers = Array.from({ length: 12 }, (_, i) => datum(2, i + 1, 1));
  for (const n of [1, 5, 9, 10, 11, 12]) {
    const all = [...mine, ...peers.slice(0, n), { ...datum(3, 20, 1), _mw: 0.5 }, datum(3, 21, 1, 'midfielder')];
    close(roleIndex(mine, all, rate), 100 * (1 + peerTrust(n + 0.5, Math.min(1, n / 10) + 0.05)));
  }
});

function supplyFixture({ extreme = 1, effect = 1, training = 12, position = 'forward' } = {}) {
  const rows = [];
  const append = (id, rating, signal) => {
    const game = match(rows.length + 1, 1 + Math.floor(rows.length / 6), { opponent_skill_rating: 400 });
    rows.push(
      player(game, id, rating, { position, passes_made: 15, pass_attempts: 20 + 4 * signal, shots: 4, possession_lost_exp: 3, possession_won_exp: 2, interceptions_exp: 1 }),
      player(game, 8, 8, {
        position: 'midfielder',
        seconds_played: 3600,
        passes_made: 12 + 2 * signal,
        pass_attempts: 20,
        through_passes_exp: 5 + signal,
      }),
      player(game, 9, 8, { position: 'defender', seconds_played: 1800, passes_made: 4, pass_attempts: 5, through_passes_exp: 1 }),
    );
  };
  for (let i = 0; i < training; i++) {
    const signal = i % 2 ? 1 : -1;
    append(4, 8 + effect * signal, signal);
    append(5, 8 + effect * signal, signal);
  }
  for (let i = 0; i < 7; i++) {
    append(1, 8, extreme);
    append(2, 8, -extreme);
    rows.push(player(match(rows.length + 1, 1, { opponent_skill_rating: 400 }), 3, 7, { position }));
  }
  const ranking = [1, 2, 3].map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 7, club_matches: 2 * training + 21 }));
  return { rows, ranking };
}

const criterion = ({ rows }, id, key) => rows.find(({ p }) => p.person_id === id).parts.find(({ c }) => c.key === key);

test('conserva los pesos de 0.103.3 y omite el ajuste por el pase de sus compañeros en ambos modos históricos', () => {
  assert.equal(BEST_CRITERIA.find(({ key }) => key === 'passing').weight, 10);
  assert.deepEqual(
    SUB.attack.map(({ w }) => w),
    [30, 15, 5, 5, 10, 15, 5, 5, 5, 5],
  );
  assert.deepEqual(
    SUB.passing.map(({ w }) => w),
    [25, 15, 15, 10, 5, 5, 5, 5],
  );
  const { rows, ranking } = supplyFixture();
  const missing = rows.map((row) => ({ ...row, passes_made: null }));
  for (const options of [{}, { legacy: true }, { formula1033: true }]) {
    const result = computeBest(ranking, rows, options);
    const rated = criterion(result, 1, 'rating');
    assert.equal(criterion(result, 1, 'passing').weight, 10);
    assert.deepEqual(
      criterion(result, 1, 'attack').sub.map(({ w }) => w),
      SUB.attack.map(({ w }) => w),
    );
    assert.deepEqual(
      criterion(result, 1, 'passing').sub.map(({ w }) => w),
      SUB.passing.map(({ w }) => w),
    );
    assert.equal(rated.weight, options.legacy || options.formula1033 ? 25 : 20);
    assert.equal(criterion(computeBest(ranking, rows, { ...options, ratingWeight: 12 }), 1, 'rating').weight, 12);
    const multiplier = options.formula1033 ? BEST_NOTE_PER_SD_1033 : BEST_NOTE_PER_SD;
    assert.equal(rated.score, 50 + (multiplier * (rated.adj - 100)) / 10);
    if (options.legacy || options.formula1033) assert.equal(rated.idx, criterion(computeBest(ranking, missing, options), 1, 'rating').idx);
  }
  const unconfirmed = rows.map((row) => ({ ...row, bad_passes_exp: row.person_id * 100 }));
  assert.deepEqual(computeBest(ranking, rows), computeBest(ranking, unconfirmed));
});

test('legacy aplica la corrección por rotar a los subcriterios con los pesos históricos', () => {
  const { ranking, timeline } = makeFixture({ matches: 153 });
  const result = computeBest(ranking, timeline, { legacy: true });
  const conversion = criterion(result, 1, 'attack').sub.find(({ label }) => label === 'Conversión de tiros');
  assert.equal(conversion.w, 15);
  assert.ok(Math.abs(conversion.v - 200.4147034106592) < 1e-9);
});

test('El pase de sus compañeros: el ajuste va en ambos sentidos, limita la pendiente y el delta y conserva la referencia', () => {
  const cases = [
    [1, 1],
    [2, 1],
    [2, 0.2],
    [1, -1],
    [0, 1],
  ];
  for (const position of ['forward', 'defender']) {
    for (const [extreme, effect] of cases) {
      const { rows, ranking } = supplyFixture({ extreme, effect, position });
      const baseline = computeBest(ranking, rows, { formula1033: true });
      const result = computeBest(ranking, rows);
      const rating = (r, id) => criterion(r, id, 'rating').idx;
      // Los extremos se estandarizan con todas las filas propias válidas.
      const sd = Math.sqrt((24 + 14 * extreme ** 2) / 38);
      const expectedDelta = effect <= 0 ? 0 : Math.min(0.5, (Math.min(0.5, effect * sd) * extreme) / sd);
      const expected = (100 * peerTrust(14, 1.4) * expectedDelta) / 7.5;
      close(rating(result, 1), rating(baseline, 1) - expected);
      close(rating(result, 2), rating(baseline, 2) + expected);
      assert.equal(rating(result, 3), rating(baseline, 3));
      const filtered = computeBest(ranking, rows, { position });
      assert.equal(rating(filtered, 1), rating(result, 1));
      assert.equal(rating(filtered, 2), rating(result, 2));
    }
  }
});

test('El pase de sus compañeros: los mínimos incluyen 30 filas, 20 partidos y dos personas con 8 filas', () => {
  const { rows } = supplyFixture({ training: 8 });
  const eligible = rows.filter((row) => row.position === 'forward' && row.pass_attempts != null);
  const changes = (timeline) => bestSupply(timeline).positions.get('forward');
  assert.equal(changes(rows).rows, 30);
  assert.equal(changes(rows).people, 2);
  assert.equal(changes(rows).active, true);
  assert.equal(changes(rows.filter((row) => row !== eligible.at(-1))).active, false);
  assert.equal(changes(rows.map((row) => (row === eligible[0] ? { ...row, person_id: 10 } : row))).active, false);
  for (const matches of [19, 20]) {
    const index = new Map(eligible.map((row, i) => [row.match_id, i % matches]));
    const timeline = rows.map((row) => (index.has(row.match_id) ? { ...row, match_id: `agrupado-${index.get(row.match_id)}` } : row));
    const result = changes(timeline);
    assert.equal(result.rows, 30);
    assert.equal(result.matches, matches);
    assert.equal(result.active, matches === 20);
  }
  assert.equal(bestSupply(rows).positions.get('midfielder').active, false);
});

test('El pase de sus compañeros: las actuaciones únicas no anulan la pendiente de quienes sí aportan', () => {
  const { rows } = supplyFixture({ training: 8 });
  const extremes = rows.filter((row) => row.position === 'forward' && [1, 2].includes(row.person_id));
  const ids = new Map(extremes.map((row, i) => [row, 100 + i]));
  const { active, people, slope } = bestSupply(rows.map((row) => (ids.has(row) ? { ...row, person_id: ids.get(row) } : row))).positions.get('forward');
  assert.equal(extremes.length, 14);
  assert.equal(active, true);
  assert.equal(people, 2);
  assert.ok(slope > 0);
});

test('revisión de daños: el redondeo no cuenta como empeoramiento', () => {
  const errors = (extra) => new Map(Array.from({ length: 12 }, (_, i) => [i, new Map([[1, 0.3 + i / 10 + extra(i)]])]));
  const rounding = pairedErrors(
    errors((i) => (i % 4 ? 2e-16 : 0)),
    errors(() => 0),
  );
  assert.equal(rounding.mean, 0);
  assert.equal(rounding.worsens, false);
  const real = pairedErrors(
    errors((i) => 0.1 + i / 1000),
    errors(() => 0),
  );
  assert.equal(real.worsens, true);
});

test('el corte de la revisión exige una fecha real con zona', () => {
  assert.equal(parseSince('2026-12-15T13:52:35-05:00'), Date.parse('2026-12-15T18:52:35Z'));
  for (const value of [undefined, '2026-12-15', '2026-12-15T18:52:35', '2026-02-30T00:00:00Z', '2026-13-01T00:00:00Z', '2026-12-15T25:00:00Z']) assert.throws(() => parseSince(value), /--desde/);
});

test('informe 2×2: cruza escalas y ajuste por precisión con los mismos partidos', () => {
  const { rows } = supplyFixture();
  const matches = scaleReviewMatches(rows).map(({ rows: matchRows }) => matchRows[0]);
  const report = analyzeReview({ clubs: [club], matches, pms: rows }).clubs[0];
  assert.deepEqual(Object.keys(report.supply), ['accuracy', 'withThroughPasses', 'withReceipts']);
  for (const { active, positions } of Object.values(report.supply)) {
    assert.equal(active, 1);
    assert.deepEqual(Object.keys(positions), ['forward', 'midfielder', 'defender', 'goalkeeper']);
  }
  const officialOnly = rows.map((row) => ({ ...row, through_passes_exp: null, shots: null }));
  const { supply } = analyzeReview({ clubs: [club], matches, pms: officialOnly }).clubs[0];
  assert.deepEqual(supply.accuracy, report.supply.accuracy);
  assert.equal(supply.withThroughPasses.active, 0);
  assert.equal(supply.withReceipts.active, 0);
  const ordered = scaleReviewMatches(rows);
  const expected = {
    baseline1033: { formula1033: true },
    scaleOnly: { supply: false, neutralUnpaired: true, ratingWeight: 25 },
    supplyOnly: { notePerSd: BEST_NOTE_PER_SD_1033, neutralUnpaired: true, ratingWeight: 25 },
    impactExpected: { neutralUnpaired: true, ratingWeight: 25 },
    unpaired: { rivalTrust: 0, ratingWeight: 25 },
    ratingWeight: { rivalTrust: 0 },
    current: {},
  };
  for (const [key, options] of Object.entries(expected)) {
    const { predictive, ...metrics } = report.matrix[key];
    assert.deepEqual(metrics, reviewBestFormula(ordered, options));
    assert.equal(predictive.firstMatches + predictive.nextMatches, matches.length);
  }
  const lastScores = (key) => report.matrix[key].stability.days.at(-1).ranking;
  assert.notDeepEqual(lastScores('baseline1033'), lastScores('scaleOnly'));
  assert.notDeepEqual(lastScores('baseline1033'), lastScores('supplyOnly'));
  assert.notDeepEqual(lastScores('current'), lastScores('scaleOnly'));
});

test('revisión de daños: espera los dos bloques nuevos y empareja el error por partido', () => {
  const matches = Array.from({ length: 45 }, (_, i) =>
    match(i + 1, 1, {
      played_at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
      outcome: ['win', 'draw', 'loss'][i % 3],
    }),
  );
  const pms = matches.flatMap((m, i) =>
    [1, 2, 3].map((id) =>
      player(m, id, 6 + id / 2 + (i % 3) / 4, {
        pass_attempts: 14 + id * (i % 3),
        shots: id,
        possession_lost_exp: 3,
        possession_won_exp: 2,
        interceptions_exp: 0,
        forward_passes_ok_exp: 10 - id,
        forward_passes_failed_exp: i % 3,
        should_have_passed_exp: id,
      }),
    ),
  );
  const since = Date.parse(matches[14].played_at);
  const capture = { clubs: [club], matches, pms };
  assert.equal(analyzeReview({ ...capture, matches: matches.slice(0, 44) }, { since }).clubs[0].damage, null);
  const { damage } = analyzeReview(capture, { since }).clubs[0];
  for (const { positions, forecast } of damage) {
    assert.deepEqual(
      positions.map((block) => block.forward.n),
      [3, 3],
    );
    assert.deepEqual(
      positions.map((block) => block.goalkeeper.n),
      [0, 0],
    );
    assert.equal(forecast.rating.n, 30);
    assert.equal(forecast.points.n, 30);
  }
});

test('El pase de sus compañeros: omite la fila sin minutos, calificación, compañeros o componentes completos', () => {
  const cases = [
    (row) => (row.person_id === 1 ? { ...row, seconds_played: 2699 } : row),
    (row) => (row.person_id === 1 ? { ...row, rating: null } : row),
    (row) => (row.person_id === 8 ? { ...row, passes_made: null } : row),
    (row) => (row.person_id === 9 ? { ...row, pass_attempts: null } : row),
    (row) => (row.person_id === 8 ? { ...row, incomplete: true } : row),
    (row) => (row.person_id === 8 ? { ...row, winner_by_dnf: true } : row),
    (row) => (row.person_id !== 1 ? { ...row, seconds_played: 0 } : row),
    (row) => (row.person_id !== 1 ? { ...row, passes_made: 0, pass_attempts: 0 } : row),
  ];
  const { rows, ranking } = supplyFixture();
  const ownMatches = new Set(rows.filter(({ person_id }) => person_id === 1).map(({ match_id }) => match_id));
  for (const modify of cases) {
    const timeline = rows.map((row) => (ownMatches.has(row.match_id) ? modify(row) : row));
    const current = computeBest(ranking, timeline);
    const baseline = computeBest(ranking, timeline, { formula1033: true });
    assert.equal(criterion(current, 1, 'rating').idx, criterion(baseline, 1, 'rating').idx);
    assert.ok(criterion(current, 2, 'rating').idx > criterion(baseline, 2, 'rating').idx);
  }
});

test('El pase de sus compañeros: aplica el delta en la escala del factor por humanos sin recalibrar ese factor', () => {
  const { rows, ranking } = supplyFixture();
  const highSupply = new Set(rows.filter(({ person_id }) => person_id === 1).map(({ match_id }) => match_id));
  const timeline = rows.map((row) => (highSupply.has(row.match_id) ? { ...row, team_size: 4 } : row));
  const current = computeBest(ranking, timeline);
  const baseline = computeBest(ranking, timeline, { formula1033: true });
  const highRating = criterion(baseline, 1, 'rating').idx;
  const trust = peerTrust(14, 1.4);
  // Con dificultad constante y una calificación propia de 8, el delta de −0,5
  // debe reducir en 1/16 la razón frente a la referencia, incluso con el factor por humanos.
  const ownRatio = 1 + (highRating / 100 - 1) / trust;
  assert.ok(Math.abs(criterion(current, 1, 'rating').idx - (highRating - 100 * (ownRatio / 16) * trust)) < 1e-10);
  assert.equal(criterion(current, 3, 'rating').idx, criterion(baseline, 3, 'rating').idx);
});

test('El pase de sus compañeros: usa los totales por intento y excluye al propio jugador, a la IA y a quienes no jugaron', () => {
  const { rows } = supplyFixture({ effect: 0.2 });
  const own = rows.find((row) => row.person_id === 1);
  const histories = rows.map((row, i) => {
    if (row.position === 'forward') {
      return { ...row, seconds_played: 2700, pass_attempts: null, passes_made: null, shots: null };
    }
    // En algunos partidos un compañero tiene todos los intentos y el otro ninguno.
    if (row.person_id === 8 && i % 2) return { ...row, passes_made: row.passes_made + 4, pass_attempts: 25 };
    if (row.person_id === 9 && i % 2 === 0) return { ...row, passes_made: 0, pass_attempts: 0 };
    return row;
  });
  for (const matchId of new Set(rows.map((row) => row.match_id))) {
    histories.push({ match_id: matchId, person_id: null, seconds_played: 5400, passes_made: null }, { match_id: matchId, person_id: 10, seconds_played: 0, pass_attempts: null });
  }
  // Los totales siguen siendo los mismos aunque cambie su reparto entre compañeros.
  const actual = bestSupply(histories);
  const expected = bestSupply(rows);
  assert.ok(expected.deltas.get(own) < 0);
  close(actual.deltas.get(histories[rows.indexOf(own)]), expected.deltas.get(own));
  assert.equal(actual.positions.get('forward').rows, expected.positions.get('forward').rows);
});

test('El pase de sus compañeros: un segundo componente constante aporta cero a la media de los dos z', () => {
  const { rows, ranking } = supplyFixture();
  const current = computeBest(ranking, rows, { supply: () => 3 });
  const baseline = computeBest(ranking, rows, { formula1033: true });
  const difference = criterion(baseline, 1, 'rating').idx - criterion(current, 1, 'rating').idx;
  close(difference, (100 * peerTrust(14, 1.4) * 0.25) / 7.5);
  assert.deepEqual(computeBest(ranking, rows, { formula1033: true, supply: () => 3 }), baseline);
  const noVariation = rows.map((row) => ({ ...row, passes_made: row.pass_attempts }));
  const { positions, deltas } = bestSupply(noVariation);
  assert.equal(positions.get('forward').active, true);
  assert.equal(positions.get('forward').slope, 0);
  assert.equal(deltas.size, 0);
});

test('la revisión compara la diferencia de nivel con el nivel del rival solo, también en partidos nuevos', () => {
  // El resultado depende solo de la diferencia; nuestro nivel sube a mitad de la serie.
  const matches = Array.from({ length: 48 }, (_, i) => {
    const own = i < 24 ? 1400 : 1700;
    const gap = [-150, 0, 150][i % 3];
    const [outcome, goals_for] = gap < 0 ? ['win', 4] : gap > 0 ? ['loss', 0] : ['draw', 2];
    return { ...match(i + 1, 1), played_at: new Date(Date.UTC(2026, 9, i + 1)).toISOString(), opponent_skill_rating: own + gap, club_skill_rating: own, outcome, goals_for };
  });
  const review = (since) =>
    reviewRivalStrength(
      matches.map((m) => ({ ...m, complete: true, points: { win: 3, draw: 1, loss: 0 }[m.outcome] })),
      since,
    );
  const { points, goals } = review(null);
  assert.ok(Math.abs(points.gap.r) > Math.abs(points.level.r));
  assert.ok(goals.gap.r < -0.99);
  assert.equal(points.change.n, 18);
  assert.ok(points.change.mean < 0 && goals.change.mean < 0);
  assert.equal(review(Date.parse(matches[39].played_at)).points.change.n, 8);

  const snapshots = [{ club_id: 11, captured_at: '2026-09-30T23:47:00Z', skill_rating: 1450 }];
  const noted = matches.slice(0, 2).map((m) => ({ ...m, first_collected_at: m.played_at }));
  const known = clubSkills({ matches: [...noted, { ...noted[0], club_id: 12 }], clubSnapshots: snapshots });
  assert.deepEqual([...known.values()], [1450, 1400, null]);
});

test('la regla de daños exige en los dos bloques una caída de al menos 1 punto y mayor que dos errores típicos', () => {
  const none = { n: 0, mean: null, se: null };
  const block = (forward) => ({ forward, midfielder: none, defender: none, goalkeeper: none });
  const falls = (a, b) => repeatedFalls([block(a), block(b)]);
  assert.deepEqual(falls({ n: 3, mean: -1, se: 0.2 }, { n: 3, mean: -1.5, se: 0.3 }), ['forward']);
  assert.deepEqual(falls({ n: 3, mean: -0.02, se: 0.001 }, { n: 3, mean: -0.02, se: 0.001 }), [], 'centésimas');
  assert.deepEqual(falls({ n: 3, mean: -1.5, se: 0.3 }, { n: 3, mean: -1.5, se: 0.75 }), [], 'no supera dos errores típicos');
  assert.deepEqual(falls({ n: 3, mean: -1.5, se: 0.3 }, { n: 3, mean: 1.5, se: 0.3 }), [], 'solo en un bloque');
  assert.deepEqual(falls({ n: 1, mean: -3, se: null }, { n: 3, mean: -3, se: 0.3 }), [], 'una persona no permite estimar el error');
});

test('qué mueve la calificación: recupera el efecto de atacar, defender y recibir goles por posición', () => {
  const matches = Array.from({ length: 50 }, (_, i) => match(i, 1 + (i % 28), { played_at: new Date(Date.UTC(2026, 10, 1, i)).toISOString(), goals_against: i % 4 }));
  const pms = matches.flatMap((m, i) =>
    [1, 2].map((id) => {
      const goals = (i + id) % 3,
        tackles = (i * id) % 5;
      return player(m, id, 6 + id / 2 + 0.5 * goals + 0.1 * tackles - 0.04 * m.goals_against, { position: 'midfielder', goals, tackles_made: tackles });
    }),
  );
  const [own, rivals] = ratingBias({ matches, pms });
  const { rows, fit } = own.positions.find(({ position }) => position === 'midfielder');
  assert.equal(rows, 100);
  close(fit.coef.ga[0], 0.5);
  close(fit.coef.defense[0], 0.1);
  close(fit.coef.against[0], -0.04);
  assert.equal(own.positions.find(({ position }) => position === 'forward').fit, null, 'sin muestra no estima');
  assert.ok(rivals.positions.every(({ rows: n }) => n === 0));
  // Un partido incompleto no entra.
  const partial = pms.map((row) => (row.match_id === '0' ? { ...row, incomplete: true } : row));
  assert.equal(ratingBias({ matches, pms: partial })[0].positions.find(({ position }) => position === 'midfielder').rows, 98);
});

test('pases de más: solo recorta el exceso, frena la ganancia y no deja rastro en la fórmula', () => {
  const rows = [10, 20, 30].map((passes_made) => ({ position: 'midfielder', seconds_played: 5400, passes_made }));
  assert.deepEqual(rows.map(countedPasses(rows, 0.25)), [10, 20, 22.5]);
  const matches = scaleReviewMatches(
    Array.from({ length: 20 }, (_, i) => match(i + 1, i + 1)).flatMap((m, i) =>
      [1, 2, 3].map((id) => player(m, id, 7 + ((i + id) % 3) / 2, { position: 'midfielder', passes_made: 12 + 4 * id, pass_attempts: 20 + 4 * id, possession_lost_exp: 2 + (i % 2), carries_exp: 10 })),
    ),
  );
  const before = reviewBestFormula(matches);
  assert.deepEqual(
    scoreWithPassExcess(matches, 1).map(({ total }) => total),
    reviewMatchRows(matches).map(({ total }) => total),
    'contar todo el exceso es la fórmula vigente',
  );
  const report = reviewPasses(matches);
  assert.deepEqual(reviewBestFormula(matches), before, 'simular no deja rastro');
  const most = report.find(({ id }) => id === 3);
  assert.ok(most.change < 0);
  assert.ok(most.farm > 0 && most.farmCandidate < most.farm);
  close(most.before, most.recent);
});

test('puntería de los compañeros: recupera el efecto y lo promedia por persona', () => {
  const matches = Array.from({ length: 48 }, (_, i) => match(i, 1 + (i % 28)));
  const pms = matches.flatMap((m, i) => {
    const goals = i % 2; // La compañera marca uno de cada dos tiros.
    return [player(m, 1, 7 + 0.2 * (goals - 0.5), { position: 'midfielder' }), player(m, 2, 7, { position: 'forward', goals, shots: 1 })];
  });
  const { positions, people } = finishingLuck({ matches, pms });
  close(positions.find(({ position }) => position === 'midfielder').luck[0], 0.2);
  const creator = people.find(({ name }) => name === 'Jugador 1');
  close(creator.effect, 0);
  close(creator.worst, -0.1);
});
