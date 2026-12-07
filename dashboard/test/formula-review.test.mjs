import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeBest } from '../calc.js';
import { analyzeReview } from '../../tools/evaluar-formula/revision.mjs';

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
  const { reliability } = result.clubs[0];
  const directScore = (parity) => {
    const rows = pms.filter((r) => Number(r.match_id) % 2 === parity).map((r) => ({ ...r, club_division: 5 }));
    const ranking = people.map((id) => ({ person_id: id, person_name: `Jugador ${id}`, matches: 6, club_matches: 6 }));
    return computeBest(ranking, rows).rows.slice(0, 3).map(({ p, total }) => ({ id: p.person_id, name: p.person_name, total }));
  };
  assert.deepEqual([reliability.oddMatches, reliability.evenMatches], [6, 6]);
  assert.deepEqual(reliability.oddTop.flat(), directScore(1));
  assert.deepEqual(reliability.evenTop.flat(), directScore(0));
  assert.equal(reliability.sameOrder, false);
  assert.equal(reliability.correlation.n, 5);
  assert.ok(reliability.correlation.r > 0 && reliability.correlation.r < 1);
  assert.ok(reliability.correlation.ci95[0] < reliability.correlation.r);
  assert.ok(reliability.correlation.ci95[1] > reliability.correlation.r);
  assert.equal(result.clubs[1].reliability.sameOrder, null);
});

test('calibra lo esperado solo en el primer tramo y mide la aportación posterior por jugador', () => {
  const matches = [
    match(1, 1, { outcome: 'win', opponent_skill_rating: 300 }),
    match(2, 2, { outcome: 'loss', opponent_skill_rating: 500 }),
    match(3, 3, { outcome: 'draw', opponent_skill_rating: 400 }),
    match(4, 4, { outcome: 'win', opponent_skill_rating: 500 }),
    match(5, 5, { outcome: 'loss', opponent_skill_rating: null }),
    match(6, 6, { winner_by_dnf: true }),
  ];
  const pms = [
    player(matches[0], 1, 9),
    player(matches[0], 2, 7),
    player(matches[1], 1, 7),
    player(matches[1], 2, 5),
    player(matches[2], 1, 9),
    player(matches[2], 2, 5),
    player(matches[3], 1, 10),
    player(matches[4], 1, 10),
    player(matches[5], 2, 10),
  ];
  const { predictive } = analyzeReview({ clubs: [club], matches, pms }).clubs[0];
  assert.deepEqual([predictive.firstMatches, predictive.nextMatches, predictive.completeNext], [3, 3, 2]);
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
  const { stability } = analyzeReview({ clubs: [club], matches, pms }).clubs[0];
  assert.equal(stability.days.length, 12);
  assert.equal(stability.days[0].day, '2026-12-04');
  assert.equal(stability.days.at(-1).day, '2026-12-15');
  assert.deepEqual(stability.days[0].leaders.map(({ id }) => id), [1, 2]);
  assert.equal(stability.days.at(-1).leaders[0].id, 2);
  assert.equal(stability.changes, 1);
  assert.equal(stability.compared, 10);
  assert.equal(stability.players[0].change.n, 11);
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
  const opponentSnapshots = matches.flatMap((m, i) => [
    snapshot(m, games[i]),
    snapshot(m, 800, '2026-12-31'),
    { ...snapshot(m, 900), for_club_id: 22 },
  ]);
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
  assert.deepEqual(result.rivals.map(({ matches }) => matches), [3, 2, 2, 2]);
  assert.deepEqual(result.rivals.map(({ historicalPoints }) => historicalPoints), [2.28, 2.4, 1.09, 1.02]);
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
