import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXTRA_COUNTERS } from '../api.js';
import * as C from '../calc.js';
import { makeFixture, RATING_PER_HUMAN, rng } from './fixture.mjs';

const fixture = makeFixture();
const first = fixture.timeline[0];
const at = '2026-10-28T15:00:00Z';
function assertGolden(file, actual) {
  const url = new URL(file, import.meta.url);
  const previous = readFileSync(url, 'utf8');
  const next = JSON.stringify(actual, null, 2) + '\n';
  if (process.env.UPDATE_GOLDEN && previous !== next) writeFileSync(url, next);
  assert.deepEqual(actual, JSON.parse(readFileSync(url, 'utf8')));
}

test('el historial acumulado y el remuestreo reproducen las referencias del cálculo original', async () => {
  C.setState({ ...fixture, levels: new Map(), members: [] });
  const rows = C.computeBest().rows;
  const order = rows.map((r) => r.p.person_id);
  const history = await C.bestHistory(order[0]);
  assertGolden(
    './golden-best-history.json',
    history.map(({ score, ...point }) => ({ ...point, score: Number(score.toFixed(6)) })),
  );
  assert.equal(history.at(-1).score, rows[0].total);
  assert.deepEqual(await C.bestHistory(null), []);
  C.setState({ ranking: [] });
  assert.deepEqual(await C.bestHistory(order[0]), []);
  C.setState({ ...fixture, ranking: [], levels: new Map(), members: [] });
  assert.deepEqual(await C.bestHistory(order[0]), history);

  C.setState({ ...fixture, levels: new Map(), members: [] });
  const u = await C.bestUncertainty(order, fixture.timeline, fixture.ranking, () => true);
  assertGolden('./golden-best-uncertainty.json', { runs: u.runs, place: [...u.place], pairs: u.pairs, excluded: [...u.excluded] });
});

test('los contadores solo usan los minutos y los goles con datos observados', () => {
  const row = {
    ...first,
    seconds_played: 2700,
    goals: 3,
    outside_goals_exp: 1,
    box_shots_on_exp: 2,
    box_shots_off_exp: 1,
    short_passes_ok_exp: 3,
    short_passes_failed_exp: 1,
    forward_passes_ok_exp: 2,
    backward_passes_ok_exp: 1,
    carries_exp: 5,
    passes_made: 15,
    pass_attempts: 20,
    should_have_passed_exp: 2,
    in_position_exp: 8,
    out_of_position_exp: 2,
    out_of_position_sev3_exp: 1,
    fb_use_the_ball_exp: 4,
  };
  const missing = { person_id: row.person_id, seconds_played: 5400, game_time: 90, goals: 9, pass_attempts: 40 };
  const absent = { person_id: 100 };
  const [r, blank] = C.addExtraCounters([{ person_id: row.person_id }, absent], [row, missing], EXTRA_COUNTERS);
  assert.equal(r.inside_goals_exp, 2);
  assert.equal(r.box_shots_exp, 3);
  assert.equal(r.short_pass_pct_exp, 75);
  assert.equal(r.forward_share_pct_exp, 66.7);
  assert.equal(r.carries_exp_p90, 10);
  assert.equal(r.should_have_passed_pct_exp, 10);
  assert.equal(r.use_the_ball_p90_exp, 8);
  assert.equal(r.use_the_ball_touch_exp, 20);
  assert.equal(r.out_of_position_pct_exp, 20);
  assert.equal(r.oop_sev3_p90_exp, 2);
  assert.equal(blank.carries_exp_p90, null);
  assert.equal(blank.out_of_position_pct_exp, null);

  const [zero] = C.addExtraCounters([row], [{ person_id: row.person_id, short_passes_ok_exp: 0, carries_exp: 0, in_position_exp: 0, out_of_position_sev3_exp: 0 }], EXTRA_COUNTERS);
  assert.equal(zero.short_pass_pct_exp, null);
  assert.equal(zero.carries_exp_p90, null);
  assert.equal(zero.out_of_position_pct_exp, null);
  assert.equal(zero.oop_sev3_p90_exp, null);
});

test('el ranking y Cara a cara respetan empates, métricas ocultas y promedios ponderados', () => {
  const [a, b, c] = fixture.ranking;
  const people = [
    { ...a, matches: 3, wins: 2, mom_pct: 40, attendance_pct: 50, passes_made: 30, pass_attempts: 50, shots: 10, minutes_played: 180, avg_rating: 8 },
    { ...b, matches: 1, wins: 1, passes_made: 10, pass_attempts: 10, shots: 10, minutes_played: 90, avg_rating: 6 },
    c,
  ];
  C.setState({
    minMatches: 4,
    addedCols: ['shots'],
    showExp: false,
    colKinds: { abs: true, rate: false, official: true },
    relative: new Map([
      [a.person_id, { rating_idx: 110 }],
      [b.person_id, { rating_idx: 90 }],
    ]),
  });
  const [row] = people;
  const derived = C.deriveRow(row);
  assert.equal(derived.win_pct, 66.7);
  assert.equal(derived.shots_p90, 5);
  assert.equal(derived.mom_club_pct, 20);
  assert.equal(C.deriveRow({}).win_pct, null);
  assert.equal(C.deriveRow({ shots: 0 }).shots_p90, null);
  assert.equal(C.deriveRow({}).mom_club_pct, null);

  const col = { key: 'shots', kind: 'abs' };
  assert.deepEqual(C.bestFirst(people, col), people.slice(0, 2));
  assert.deepEqual(C.bestFirst(people, { ...col, better: 'low' }), people.slice(0, 2));
  assert.equal(C.bestFirst(people, { ...col, better: null }), null);
  assert.equal(C.betterOf({ text: true }), null);
  assert.deepEqual([...C.placesOf(people, col).values()], [1, 1, 3]);
  assert.equal(C.isAdded(col), true);
  assert.equal(C.passesKinds(col), true);
  assert.equal(C.passesKinds({ ...col, exp: true }), false);
  assert.equal(C.passesKinds({ kind: 'rate' }), false);
  assert.equal(C.metricOptionLabel({ exp: true, label: 'Tiros', title: 'Tiros al arco' }), 'Tiros al arco*');
  assert.equal(C.metricOptionLabel({ exp: true, label: 'Tiros*' }), 'Tiros*');
  assert.equal(C.metricOptionLabel({ pick: 'Pases' }), 'Pases');
  assert.equal(C.metricLabel(col, 'Tiros'), 'Tiros');
  assert.equal(C.cellClass({ ...col, text: true, exp: true }, 'custom'), 'left exp added custom');
  assert.equal(C.cellClass({}), null);
  assert.equal(C.fewMatches(3), true);
  assert.equal(C.lowNote(3), ' low-sample');
  assert.equal(C.lowNote(4), '');

  assert.equal(C.h2hWinner(6.93, 6.91, 'high', 1), 'tie');
  assert.equal(C.h2hWinner(2, 3, 'low'), 'a');
  assert.equal(C.h2hWinner(2, 3, 'high'), 'b');
  for (const pair of [
    [null, 1, 'high'],
    [1, null, 'high'],
    [1, 2, null],
    [NaN, 2, 'high'],
    [1, NaN, 'high'],
  ]) {
    assert.equal(C.h2hWinner(...pair), null);
  }
  assert.equal(C.per90(row, 'shots'), 5);
  assert.equal(C.per90({ shots: 1 }, 'shots'), null);
  assert.equal(C.per90(c, 'shots'), null);
  assert.equal(C.perMatch(row, 'passes_made'), 10);
  assert.equal(C.perMatch({ passes_made: 10 }, 'passes_made'), null);
  assert.equal(C.perMatch(c, 'shots'), null);
  const team = C.teamAverageRow(people.slice(0, 2));
  assert.equal(team.avg_rating, 7.5);
  assert.equal(team.pass_accuracy_pct, (100 * 40) / 60);
  assert.equal(team.shots_p90, 20 / 3);
  assert.equal(C.teamAverageRow([]).ga_per90, null);
  assert.equal(C.teamRelative(people).rating_idx, 105);
  assert.equal(C.teamRelative(people).pass_idx, null);
  assert.equal(C.pickerValue(C.TEAM), C.TEAM);
  assert.equal(C.pickerValue(String(a.person_id)), a.person_id);
});

test('arma minutos, posiciones y calificaciones por actuación, partido y semana', () => {
  const base = { ...first, played_at: at, seconds_played: 3600, game_time: 5400, player_id: 'a', position: 'forward', rating: '8' };
  const duplicate = { ...base, rating: 6, player_id: 'b', seconds_played: 3300, game_time: 3300, position: 'midfielder' };
  const missing = { ...base, match_id: 'sin-nota', rating: null, position: null, game_time: null, seconds_played: null };
  const rows = [base, duplicate, missing];
  const pos = C.positionsByPerson(rows).get(base.person_id);
  assert.deepEqual(
    pos.map((p) => [p.pos, p.sec]),
    [
      ['forward', 3600],
      ['midfielder', 3300],
    ],
  );
  assert.equal(C.positionsByPerson([{ ...base, seconds_played: null }]).get(base.person_id)[0].pct, 0);
  assert.deepEqual(
    [...C.playerTimeFlags(rows).values()],
    [
      { in: 30, out: null },
      { in: null, out: 55 },
    ],
  );
  assert.equal(C.playerTimeFlags([{ ...base, seconds_played: 5400 }]).size, 0);
  assert.deepEqual(C.trendByPerson(rows).get(base.person_id), [7]);
  assert.deepEqual(C.weeklyAverages(rows, base.person_id), [{ week: '2026-10-26', avg: 7, n: 1 }]);
  assert.deepEqual(C.weeklyAverages(rows, 100), []);
  assert.deepEqual(C.weeklyAverages(rows), [{ week: C.weekKey(at), avg: 7, n: 1 }]);
  assert.deepEqual(
    C.perMatchRows(rows).map(({ rating, seconds }) => [rating, seconds]),
    [
      [7, 6900],
      [null, 0],
    ],
  );
  const secondArch = { ...base, archetype_id: 2, pro_overall: null, played_at: '2026-10-29T15:00:00Z' };
  const levels = C.archLevelsByPerson([secondArch, ...rows, { ...missing, archetype_id: null }]).get(base.person_id);
  assert.deepEqual(
    levels.map(({ arch, n, ovr }) => [arch, n, ovr]),
    [
      [base.archetype_id, 3, base.pro_overall],
      [2, 1, null],
    ],
  );
  assert.match(C.archLevelText(levels[0]), new RegExp(String(base.pro_overall)));
  assert.equal(C.archLevelText(levels[1]), C.archetypeName(2));
  assert.match(C.archLevelTitle(levels[0]), /3 partidos/);
  assert.match(C.archLevelTitle(levels[1]), /Sin media/);
  assert.deepEqual(C.photoNames(fixture.ranking, new Map([[base.person_id, 'foto']])), new Map([[base.person_name, 'foto']]));
  const nextWeek = { ...base, match_id: 'semana-siguiente', played_at: '2026-11-04T15:00:00Z', rating: 9 };
  const unsorted = [nextWeek, ...rows];
  assert.deepEqual(C.trendByPerson(unsorted).get(base.person_id), [7, 9]);
  assert.deepEqual(
    C.weeklyAverages(unsorted).map(({ week, avg }) => [week, avg]),
    [
      ['2026-10-26', 7],
      ['2026-11-02', 9],
    ],
  );
});

test('agrupa el contexto de comparación, calcula tasas y conserva la ausencia de datos', () => {
  const row = { ...first, seconds_played: 2700, goals: 1, assists: 0, club_division: 4, opponent_humans: 1, rating: 7, is_mom: true, outcome: 'win' };
  const other = { ...row, match_id: 'otro', opponent_humans: null, opponent_skill_rating: null, club_division: null, goals: null, assists: null, seconds_played: 0, rating: null, is_mom: false };
  C.setState({
    timeline: [row, other],
    oppSnaps: [
      { opponent_club_id: 9, snapshot_date: '2026-10-26' },
      { opponent_club_id: 8, snapshot_date: '2026-10-26' },
      { opponent_club_id: 9, snapshot_date: '2026-10-28' },
    ],
  });
  const [club, missing] = C.clientSplitRows('opp_humans');
  assert.deepEqual([club.bucket, club.win_pct, club.ga_per90, club.avg_rating, club.mom_pct], ['1 jugador humano del rival', 100, 2, 7, 100]);
  assert.deepEqual([missing.bucket, missing.bucket_order, missing.avg_rating, missing.ga_per90], ['Sin dato', 99, null, null]);
  assert.equal(C.clientSplitRows('division')[0].bucket, 'División 4');
  assert.equal(C.splitExtra('goals_p90', 'rival').get(`${row.person_id}|${C.rivalGroup(row)}`), 2);
  assert.equal(C.splitExtra('goals_p90', 'rival').get(`${row.person_id}|Sin dato`), null);
  assert.equal(C.splitExtra('oop_pct', 'type').values().next().value, (100 * row.out_of_position_exp) / (row.in_position_exp + row.out_of_position_exp));
  assert.equal(C.opponentSnapshot('9', '2026-10-27T01:00:00Z').snapshot_date, '2026-10-26');
  assert.equal(C.opponentSnapshot(9).snapshot_date, '2026-10-28');
  assert.equal(C.opponentSnapshot(null), null);
  assert.equal(C.opponentSnapshot(10), null);
  assert.deepEqual(C.clientSplitRows('sin-grupo'), []);
  C.setState({
    timeline: [
      { ...row, opponent_skill_rating: 1500, club_skill_rating: 1600 },
      { ...other, opponent_skill_rating: 1500, club_skill_rating: 1400, goals: 0, seconds_played: 2700 },
    ],
  });
  // El mismo nivel del rival cae en grupos distintos según el nuestro ese día.
  assert.deepEqual(
    [...C.splitExtra('goals_p90', 'rival')],
    [
      [`${row.person_id}|Rival inferior`, 2],
      [`${row.person_id}|Rival superior`, 0],
    ],
  );
  assert.deepEqual(
    C.clientSplitRows('rival').map(({ bucket, bucket_order, matches }) => [bucket, bucket_order, matches]),
    [
      ['Rival inferior', 2, 1],
      ['Rival superior', 0, 1],
    ],
  );

  const games = [
    { outcome: 'win', gf: 3, ga: 1, rating: 8 },
    { outcome: 'draw', gf: 1, ga: 1, rating: null },
    { outcome: 'loss', gf: 0, ga: 2, rating: 6 },
  ];
  assert.deepEqual(
    C.teamResults(games, (g) => g.rating),
    { n: 3, w: 1, d: 1, l: 1, gf: 4 / 3, ga: 4 / 3, rating: 7, winPct: 100 / 3 },
  );
  assert.equal(C.teamResults([]).gf, null);
  assert.equal(C.vedText(C.teamResults(games)), '1-1-1');
  assert.deepEqual(
    C.coverage([row, other], (t) => t.rating),
    { total: 2, have: 1, partial: true, show: true },
  );
  assert.equal(C.coverage([other], (t) => t.rating).show, false);
  assert.equal(C.coverage([], (t) => t.rating).show, true);

  const sample = [row, row, row, row, row, other];
  assert.equal(C.improveValue(sample, { kind: 'mean', num: (t) => t.rating, ok: (t) => t.rating != null }), 7);
  assert.equal(C.improveValue(sample, { kind: 'p90', num: (t) => t.goals }), 2);
  assert.equal(C.improveValue(sample, { kind: 'ratio', num: (t) => t.goals, den: () => 2 }), 0.5);
  assert.equal(C.improveValue(sample, { kind: 'ratio', num: (t) => t.goals, den: () => 0 }), null);
  assert.equal(C.improveValue([row], { kind: 'p90' }), null);
});

test('formatea cifras, fechas y etiquetas y calcula escalas de gráficos', () => {
  assert.equal(C.fmtPct(5), `${C.fmtNum(5, 1)} %`);
  assert.equal(C.fmtPct(null), '—');
  assert.equal(C.fmtSigned(5), '+5');
  assert.equal(C.fmtSigned(-5), C.fmtNum(-5));
  assert.equal(C.fmtSigned(null), '—');
  assert.equal(C.fmtSigned2(5), `+${C.fmtNum(5, 2)}`);
  assert.equal(C.fmtSigned2(-5), C.fmtNum(-5, 2));
  assert.equal(C.fmtSigned2(null), '—');
  assert.equal(C.evalSign(-5, 0), '−5');
  assert.equal(C.evalSign(5, 0), '+5');
  assert.equal(C.fmtDate(at), new Date(at).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }));
  assert.equal(C.fmtDate(at, false), new Date(at).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium' }));
  assert.deepEqual([0, 2, 60, 2880].map(C.fmtAgo), ['hace menos de 1 min', 'hace 2 min', 'hace 1 h', 'hace 2 días']);
  assert.deepEqual(['Jugador A', 'Árbol', null, ''].map(C.initials), ['JA', 'ÁR', '?', '?']);
  assert.equal(C.platformLabel('ps5'), 'PS5');
  assert.equal(C.platformLabel('otra'), 'otra');
  assert.deepEqual([null, 1, 2].map(C.gameDivision), [null, 'División Élite', '1ª']);
  assert.equal(C.divisionTitle(1), 'División que muestra el juego.');
  assert.equal(C.divisionTitle(null), null);
  assert.match(C.DIVISION_ICON(3), /divisioncrest3\.png$/);
  assert.match(C.CREST_URL(3), /\/l3\.png$/);
  assert.match(C.seasonLabel({ season_no: 2, started_at: at }), /^Temporada 2 · .* – hoy$/);
  assert.doesNotMatch(C.seasonLabel({ season_no: 2, started_at: at, ended_at: at }), /hoy/);
  const streak = (...outcomes) => C.streakText(outcomes.map((outcome) => ({ outcome })));
  const streaks = [streak(), streak('loss'), streak('loss', 'loss', 'win'), streak('win', 'win'), streak('draw'), streak('win', 'draw', 'loss')];
  assert.deepEqual(streaks, [null, 'Viene de 1 derrota', '2 derrotas seguidas', '2 victorias seguidas', '1 partido sin perder', '2 sin perder']);
  assert.equal(C.roleLabel('position', 'forward'), 'Delantero');
  assert.equal(C.roleLabel('position', null), 'Posición sin identificar');
  assert.equal(C.roleLabel('archetype', 2), C.archetypeName(2));
  assert.equal(C.roleReference('archetype'), 'del arquetipo');
  assert.equal(C.roleReference('position'), 'de la posición');
  assert.match(C.archetypeTitle(2), /EA/);
  assert.match(C.archetypeTitle(100), /Sin identificar|sin identificar|EA/);
  const identity = (x) => x;
  assert.equal(C.ballRel(100, 'igual', identity, identity), 'igual');
  assert.equal(C.ballRel(80, 'igual', identity, identity), 'un 20 %');
  assert.equal(C.ballRel(150, 'igual', identity, identity), `${C.fmtNum(1.5, 1)} veces`);
  assert.deepEqual([C.median([]), C.median([2, 1]), C.median([4, 2, 3])], [null, 1.5, 3]);
  assert.deepEqual(C.niceRange([0, 2]), [0, 2.2]);
  assert.deepEqual(C.niceRange([-1, -1]), [-2.2, 0.2]);
  C.setState({ clubId: 'club-a', members: [{ person_id: 'a', games_played: 1 }, { person_id: 'b', games_played: 2 }, { person_id: 'c', games_played: 2 }, { person_id: null }] });
  assert.equal(C.personColor('b'), 'var(--s1)');
  assert.equal(C.personColor('d'), 'var(--s4)');
  assert.equal(C.personColor('e'), 'var(--s5)');
  assert.equal(C.personColor('f'), 'var(--ink-3)');
  C.setState({ clubId: 'club-b' });
  assert.equal(C.personColor('f'), 'var(--s1)');
});

test('evaluación de la fórmula recupera el efecto por humano sembrado en los datos', () => {
  C.setState(fixture);
  const items = C.evalItems();
  assert.deepEqual(
    items.map(({ id }) => id),
    ['defense', 'attack', 'passing', 'humans', 'position', 'cards', 'level', 'skill-gap'],
  );
  const [rating, points] = items.find(({ id }) => id === 'humans').evidence.map(({ fit }) => fit);
  assert.equal(rating.status, 'replicated');
  assert.ok(Math.abs(rating.b - RATING_PER_HUMAN) < 0.04, String(rating.b));
  assert.equal(points.status, 'unconfirmed');
  assert.equal(items.find(({ id }) => id === 'defense').evidence[1].fit.status, 'insufficient');
  assert.equal(C.evalTotal(C.SUB.attack), 100);
  assert.equal(
    C.evalSubWeights([
      { label: 'Tiros', w: 20 },
      { label: 'Goles', w: 40 },
    ]),
    'Tiros 20 · Goles 40 (de 60)',
  );
  assert.equal(C.evalWeight('positioning'), C.BEST_CRITERIA.find(({ key }) => key === 'positioning').weight);

  C.setState({});
  for (const item of C.evalItems()) {
    assert.equal(item.alert, null);
    assert.ok(item.evidence.every(({ fit }) => fit.status === 'insufficient' && fit.matches === 0));
  }
});

test('la evaluación cruza los tiros rivales desde el área con cada partido (#171)', () => {
  const games = [...new Map(fixture.timeline.map((row) => [row.match_id, row])).values()];
  const [partialGame, ...complete] = games;
  // Dos humanos rivales por partido con desglose: 2 + 1 y 3 + 0 → 6 tiros desde el área.
  const oppPlayers = complete.flatMap((row) => [
    { played_at: row.played_at, match_type: row.match_type, box_shots_on_exp: 2, box_shots_off_exp: 1 },
    { played_at: row.played_at, match_type: row.match_type, box_shots_on_exp: 3, box_shots_off_exp: 0 },
  ]);
  // En un partido a un rival le falta el desglose: el total no se conoce.
  oppPlayers.push(
    { played_at: partialGame.played_at, match_type: partialGame.match_type, box_shots_on_exp: 3, box_shots_off_exp: 0 },
    { played_at: partialGame.played_at, match_type: partialGame.match_type, box_shots_on_exp: null, box_shots_off_exp: null },
  );
  C.setState({ ...fixture, oppPlayers });
  const byId = new Map(C.evalMatches().map((g) => [g.id, g]));
  // #171: antes la unión buscaba played_at en partidos que solo guardaban at y nunca encontraba nada.
  assert.equal(byId.get(partialGame.match_id)?.box ?? null, null);
  const withBox = [...byId.values()].filter((g) => g.box != null);
  assert.ok(withBox.length > 0);
  assert.ok(withBox.every((g) => g.box === 6));
  const [, rivalShots] = C.evalItems().find(({ id }) => id === 'defense').evidence;
  assert.ok(rivalShots.fit.matches > 0);
});

test('la evaluación alerta cuando las relaciones sembradas se repiten en las dos mitades', () => {
  const random = rng(51);
  const timeline = fixture.timeline.map((row) => {
    const points = C.POINTS_OF[row.outcome];
    const rate = (5 * points + random()) * (row.seconds_played / 5400);
    return { ...row, beats_exp: rate, through_passes_exp: rate };
  });
  C.setState({ timeline });
  const items = C.evalItems();
  assert.match(items.find(({ id }) => id === 'attack').alert, /Rivales superados/);
  assert.match(items.find(({ id }) => id === 'passing').alert, /Pases filtrados/);
});

test('la media del Pro usa la foto del día o la anterior más cercana', () => {
  const account = first.playername;
  const snapshots = [
    { snapshot_date: '2026-10-26', pro_overall: '80' },
    { snapshot_date: '2026-10-28', pro_overall: '82' },
  ];
  C.setState({ levels: new Map([[account, snapshots]]) });
  assert.equal(C.levelOn(account, '2026-10-25T23:30:00Z'), 80);
  assert.equal(C.levelOn(account, '2026-10-27T15:00:00Z'), 80);
  assert.equal(C.levelOn(account, at), 82);
  assert.equal(C.levelOn('Sin foto', at), null);
});

test('Hallazgos agrupa semanas colombianas, combina compañeros y recupera una señal sembrada', () => {
  const random = rng(31);
  const games = new Map();
  for (const row of fixture.timeline) {
    if (!games.has(row.match_id)) {
      const carries = Math.floor(random() * 18);
      games.set(row.match_id, { carries, allowed: 2 * carries + Math.floor(random() * 3) });
    }
  }
  const timeline = fixture.timeline.map((row) => {
    const { carries, allowed } = games.get(row.match_id);
    return { ...row, carries_exp: (carries * row.seconds_played) / 5400, goals_against: allowed };
  });
  const oppPlayers = timeline.map((row) => ({ ...row, seconds_played: 5400, shots: 0, goals: 0 }));
  C.setState({ timeline, oppPlayers });

  const { keep, tests } = C.findWhenMoreData();
  const finding = keep.find(({ X, Y }) => X.label === 'conduce el balón*' && Y.label === 'goles recibidos');
  assert.ok(Math.abs(finding.b - 10) < 0.4, String(finding.b));
  assert.ok(tests.length > keep.length);
  const formula = C.findFormulaData();
  assert.ok(formula.rows.some(({ label }) => label === 'Calificación'));
  assert.ok(formula.rows.every(({ matches, b, se }) => matches > 0 && Math.abs(b) + se <= formula.max));

  const rivals = C.rivalGames();
  assert.equal(rivals.length, games.size - 1);
  const decide = C.findDecideData();
  assert.equal(decide.games.length, rivals.length);
  assert.ok(decide.rows.some(({ m }) => m.label === 'Tiros'));
  assert.ok(decide.rows.every(({ nw, nl }) => nw + nl >= 10));

  const combos = C.findCombosData();
  assert.ok(combos.rows.length > 0);
  assert.ok(combos.rows.every(({ n }) => n >= 3));
  assert.ok(combos.rows.every((row, index, rows) => index === 0 || row.p / row.n <= rows[index - 1].p / rows[index - 1].n));
  const weeks = C.findTrendsData();
  assert.equal(
    weeks.reduce((total, [, events]) => total + events.length, 0),
    games.size - 1,
  );
  const beforeMonday = { ...first, match_id: 'domingo', played_at: '2026-10-26T04:59:00Z' };
  const afterMidnight = { ...first, match_id: 'lunes', played_at: '2026-10-26T05:00:00Z' };
  const nextWeek = { ...first, match_id: 'cruce', played_at: '2026-10-30T15:00:00Z' };
  C.setState({ timeline: [beforeMonday, afterMidnight, nextWeek] });
  assert.deepEqual(
    C.findTrendsData().map(([label, events]) => [label, events.length]),
    [
      ['19–25 oct', 1],
      ['26 oct–1 nov', 2],
    ],
  );
  assert.equal(C.findWhenMoreData(), null);
  assert.equal(C.findFormulaData(), null);
  assert.deepEqual(C.findDecideData(), { games: [], rows: [], max: 1 });
  assert.deepEqual(
    C.findCombosData().rows.map(({ n, p }) => [n, p]),
    [[3, 9]],
  );
});

test('el radar usa máximos de club y conserva la diferencia entre cero y sin dato', () => {
  const player = C.deriveRow({
    matches: 4,
    wins: 2,
    minutes_played: 180,
    avg_rating: '8',
    pass_accuracy_pct: null,
    shots: 4,
    tackles_made: 0,
    assists_per90: 0.75,
    goals_per90: 1,
  });
  const peer = C.deriveRow({ minutes_played: 90, shots: 4, tackles_made: 0, assists_per90: 1.5, goals_per90: 4 });
  const axes = C.playerRadarData(player, [player, peer]);
  assert.deepEqual(
    axes.map(({ fraction }) => fraction),
    [0.8, null, 0.5, 0, 0.5, 0.5, 0.25],
  );
  assert.deepEqual(
    axes.map(({ value }) => value),
    [C.fmtNum(8, 2), '—', C.fmtNum(2, 2), C.fmtNum(0, 2), C.fmtPct(50), C.fmtNum(0.75, 2), C.fmtNum(1, 2)],
  );
  assert.equal(C.playerRadarData(player, [player]).at(-1).fraction, 1);
});

test('las fechas compartidas conservan el texto local, incluso al cambiar de día o con fechas inválidas', () => {
  for (const iso of ['2026-12-10T04:59:00Z', '2026-12-10T05:00:00Z', '2026-12-10T12:00:00', 'inválida']) {
    const date = new Date(iso);
    assert.equal(C.shortDay(iso), date.toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short' }));
    assert.equal(C.shortTime(iso), date.toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' }));
    assert.equal(C.fmtDate(iso), date.toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }));
    assert.equal(C.fmtDate(iso, false), date.toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium' }));
  }
});

test('personStats reproduce person_stats: cuentas dobles, datos ausentes, forma y arquero', () => {
  const game = (n, over) => ({
    match_id: 'p' + n,
    person_id: 1,
    person_name: 'Uno',
    position: 'forward',
    archetype_id: 11,
    played_at: '2026-11-0' + n + 'T00:00:00Z',
    outcome: 'win',
    goals_for: 2,
    goals_against: 1,
    rating: n,
    goals: 1,
    assists: 0,
    shots: 4,
    saves: 0,
    goals_conceded: 1,
    seconds_played: 5400,
    team_size: 3,
    opponent_skill_rating: 1000,
    platform: 'ps5',
    ...over,
  });
  const rows = [
    ...[1, 2, 3, 4, 5].map((n) => game(n)),
    game(6, { position: 'goalkeeper', archetype_id: 1, outcome: 'loss', goals: 0, saves: 3, is_mom: true, incomplete: true, platform: 'pc' }),
    // El mismo partido con otra cuenta: suma sus datos, pero no otro partido.
    game(6, { position: 'goalkeeper', archetype_id: 1, outcome: 'loss', goals: 0, rating: 8, platform: 'pc' }),
  ];
  const [r] = C.personStats(rows, 12);
  assert.equal(r.main_position, 'forward');
  assert.deepEqual([r.matches, r.wins, r.draws, r.losses, r.incomplete_matches], [6, 5, 0, 1, 1]);
  assert.deepEqual([r.goals, r.team_goals, r.goal_diff, r.goal_participation_pct], [5, 12, 6, 41.7]);
  assert.deepEqual([r.attendance_pct, r.mom_pct, r.minutes_played, r.goals_per90], [50, 16.7, 630, 0.71]);
  // La media es por fila; la forma, por partido (el último promedia las dos cuentas: 7).
  assert.deepEqual([r.avg_rating, r.form_rating], [4.14, 4.2]);
  assert.equal(r.save_pct, 60);
  assert.equal(r.platforms, 'pc, ps5');
  // Un dato que nunca llegó queda en null, no en 0.
  assert.deepEqual([r.offsides_exp, r.cross_pct_exp, r.clean_sheets], [null, null, null]);
  const [one] = C.personStats([game(1, { shots: 0, goals: 0 })], 12);
  assert.deepEqual([one.rating_stddev, one.shot_conversion_pct], [null, null]);
  assert.deepEqual(C.personStats([], 12), []);
});

test('Ranking por posición y arquetipo: filtra partidos y ofrece solo lo jugado', () => {
  const rows = [
    { position: 'forward', archetype_id: 12 },
    { position: 'forward', archetype_id: 9 },
    { position: 'midfielder', archetype_id: 9 },
    { position: 'midfielder', archetype_id: null },
  ];
  assert.equal(C.filterByRole(rows, { position: '', archetype: '' }).length, 4);
  assert.equal(C.filterByRole(rows, { position: 'midfielder', archetype: '' }).length, 2);
  // El desplegable entrega texto y la base, números.
  assert.deepEqual(C.filterByRole(rows, { position: 'forward', archetype: '9' }), [rows[1]]);
  assert.deepEqual(C.archetypeOptions(rows, ''), ['9', '12']);
  assert.deepEqual(C.archetypeOptions(rows, 'midfielder'), ['9']);
  assert.deepEqual(C.shareFilterChips({ types: ['leagueMatch'], dates: null, minMatches: 1, excludeIncomplete: false, position: 'forward', archetype: '9' }), [
    'Liga',
    'Todas las fechas',
    'Delantero',
    'Creador',
  ]);
});

test('la comparación con los rivales usa los mismos partidos en los dos lados', () => {
  const row = (match, extra) => ({ played_at: `2026-11-${String(match).padStart(2, '0')}T00:00:00Z`, seconds_played: 5400, position: 'forward', incomplete: false, outcome: 'win', ...extra });
  const shots = { kind: 'p90', num: (r) => r.shots };
  const box = { kind: 'p90', num: (r) => r.box, ok: (r) => r.box != null };
  const ours = [1, 2, 3, 4, 5].map((m) => row(m, { shots: 2, box: 1 }));
  const theirs = [1, 2, 3, 4, 5].map((m) => row(m, { shots: 1, box: 1 }));
  C.setState({
    // El 6 no tiene datos del rival; el 7 quedó incompleto; el 8 tiene el rival sin el desglose; el 9 es una derrota.
    timeline: [
      ...ours,
      row(6, { shots: 50, box: 50 }),
      row(7, { shots: 50, box: 50, incomplete: true }),
      row(8, { shots: 2, box: 50 }),
      row(9, { shots: 2, box: 1, outcome: 'loss' }),
      row(1, { shots: 50, box: 50, position: 'goalkeeper' }),
    ],
    oppPlayers: [...theirs, row(7, { shots: 50, box: 50 }), row(8, { shots: 1, box: null }), row(9, { shots: 1, box: 1 })],
  });
  const all = C.usVsThemData([shots, box]);
  assert.deepEqual([all.nGames, all.nOurs, all.nTheirs], [7, 7, 7]);
  assert.deepEqual(
    all.items.map(({ a, b }) => [a, b]),
    [
      [2, 1],
      [1, 1],
    ],
  );
  assert.equal(C.usVsThemData([shots], 'win').nGames, 6);
  // Con menos de cinco actuaciones por lado no hay valor.
  assert.deepEqual(
    C.usVsThemData([shots], 'loss').items.map(({ a, b }) => [a, b]),
    [[null, null]],
  );
  C.setState({ timeline: ours, oppPlayers: null });
  assert.equal(C.usVsThemData([shots]).nGames, 0);
  // Una tasa sin intentos en un lado no se compara: ese partido sale de los dos.
  const pct = { kind: 'ratio', num: (r) => r.made, den: (r) => r.tried };
  C.setState({
    timeline: [1, 2, 3, 4, 5, 6].map((m) => row(m, m === 6 ? { made: 0, tried: 0 } : { made: 2, tried: 2 })),
    oppPlayers: [1, 2, 3, 4, 5, 6].map((m) => row(m, m === 6 ? { made: 0, tried: 10 } : { made: 2, tried: 2 })),
  });
  assert.deepEqual(
    C.usVsThemData([pct]).items.map(({ a, b }) => [a, b]),
    [[1, 1]],
  );
});
