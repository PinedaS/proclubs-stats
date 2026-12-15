import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roleIndex, peerTrust, bestIndices, compareBestScales, computeBest, reviewBestFormula, scaleEvidence, scaleReviewMatches } from '../calc.js';
import { analyzeReview, printReview } from '../../tools/evaluar-formula/revision.mjs';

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

test('la sección en vivo exige muestras suficientes para comparar mitades, movimiento y líderes', () => {
  const report = (oddMatches, evenMatches, players, movementDays, comparableLeaders) => ({
    reliability: { oddMatches, evenMatches, correlation: { n: players } },
    stability: { movementDays, compared: comparableLeaders },
  });
  assert.deepEqual(scaleEvidence(report(10, 9, 4, 1, 1)), { halves: false, movement: false, changes: false });
  assert.deepEqual(scaleEvidence(report(10, 10, 3, 1, 2)), { halves: false, movement: false, changes: true });
  assert.deepEqual(scaleEvidence(report(10, 10, 4, 2, 2)), { halves: true, movement: true, changes: true });
});

test('la comparación del panel usa solo los partidos filtrados y los ordena una vez', () => {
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
  assert.equal(scaleEvidence(full.scaleA).movement, false);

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
  const { scale5, scaleA } = analyzeReview(capture).clubs[0];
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
  assert.match(output, /Correlación: escala 5 r=0\.51 .* \| A \(10\) r=0\.77/);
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
  const { predictive } = analyzeReview({ clubs: [club], matches, pms }).clubs[0];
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
test('MI-100 conserva minutos sin compañeros como neutros y distingue datos ausentes', () => {
  const peer = datum(2, 1, 2),
    first = datum(1, 1, 4);
  const base = roleIndex([first], [first, peer], rate);
  for (const share of [0.1, 0.25, 0.4, 0.5]) {
    const rows = [{ ...first, seconds_played: 5400 * (1 - share) }, datum(1, 2, 9, 'defender', 5400 * share)];
    close(roleIndex(rows, [...rows, peer], rate), 100 + (base - 100) * (1 - share));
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

test('el tramo reciente de 15 partidos queda fuera del puntaje que se evalúa en las dos fórmulas', () => {
  const matches = Array.from({ length: 25 }, (_, i) => match(i + 1, i + 1));
  const report = (grade) => analyzeReview({ clubs: [club], matches, pms: matches.flatMap((m, i) => [1, 2, 3].map((id) => player(m, id, i < 10 ? 6 + id : grade))) }).clubs[0].recentForecast;
  const a = report(6),
    b = report(9);
  for (const key of ['current', 'previous']) {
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
