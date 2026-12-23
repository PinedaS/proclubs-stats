// Pruebas de los cálculos del dashboard (calc.js) con datos inventados (fixture.mjs).
// Correr: npm run test:dashboard (en la raíz). Con UPDATE_GOLDEN=1 se regenera golden-best.json:
// hacerlo SOLO cuando la fórmula cambió a propósito (con la aprobación del dueño).
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../calc.js';
import { clubSkillAt, clubSkillReadings } from '../club-skill.js';
import { REVIEW_ARCH_SPLIT } from '../../tools/evaluate-formula/topics.mjs';
import { makeFixture, rankingOf, rng, RATING_PER_HUMAN, RATING_PER_100_SKILL } from './fixture.mjs';

const GOLDEN = new URL('./golden-best.json', import.meta.url);
let fx;
beforeEach(() => {
  fx = makeFixture();
  C.setState({ timeline: fx.timeline, ranking: fx.ranking, levels: new Map(), members: [] });
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} no está a ±${tol} de ${b}`);

describe('liderato de Mejor jugador', () => {
  test('exige al menos el 75 % de todas las repeticiones para dar el título', () => {
    const pairs = [{ compared: 80, swaps: 0, tied: 0 }];
    for (const [firstPlaces, hasTitle] of [
      [74, false],
      [75, true],
      [76, true],
    ]) {
      assert.deepEqual(C.bestLeaderStatus(100, firstPlaces, pairs), {
        ties: [false],
        tiedLeaders: 0,
        leaderShare: firstPlaces / 100,
        hasTitle,
      });
    }
  });

  test('agrupa la cadena desde arriba y conserva los empates separados', () => {
    const pairs = [
      { compared: 80, swaps: 20, tied: 0 },
      { compared: 100, swaps: 23, tied: 2 },
      { compared: 0, swaps: 0, tied: 0 },
      { compared: 100, swaps: 30, tied: 0 },
    ];
    assert.deepEqual(C.bestLeaderStatus(100, 76, pairs), { ties: [true, true, false, true], tiedLeaders: 3, leaderShare: 0.76, hasTitle: false });
    assert.equal(C.bestLeaderStatus(100, 76, pairs.slice(0, 2)).tiedLeaders, 3);
    assert.equal(C.bestLeaderStatus(100, 76, pairs.slice(2)).tiedLeaders, 0);
  });

  test('separa cada cadena de empates, también fuera del liderato', () => {
    assert.deepEqual(C.bestTieGroups([]), []);
    assert.deepEqual(C.bestTieGroups([false, false]), []);
    assert.deepEqual(C.bestTieGroups([false, true, false]), [{ start: 1, end: 2 }]);
    assert.deepEqual(C.bestTieGroups([true, true, false, true]), [
      { start: 0, end: 2 },
      { start: 3, end: 4 },
    ]);
  });

  test('mide el orden en vivo con la fórmula y una semilla fija', async () => {
    const order = C.computeBest().rows.map((r) => r.p.person_id);
    const u = await C.bestUncertainty(order, fx.timeline, fx.ranking, () => true);
    assert.equal(u.runs, 100);
    const status = C.bestLeaderStatus(u.runs, u.place.get(order[0])[0], u.pairs);
    assert.deepEqual(status, { ties: [false, false, false, false], tiedLeaders: 0, leaderShare: 1, hasTitle: true });
    assert.deepEqual(await C.bestUncertainty(order, fx.timeline, fx.ranking, () => true), u);
    assert.equal(await C.bestUncertainty(order, fx.timeline, fx.ranking, () => false), null);
  });

  test('cuenta las repeticiones sin participación incluso con un solo candidato', async () => {
    // 7 partidos de una sola persona: entra con 5 o más de ellos (el piso del mínimo).
    const timeline = fx.timeline.filter((t) => t.person_id === fx.timeline[0].person_id).slice(0, 7);
    const order = [timeline[0].person_id];
    const u = await C.bestUncertainty(order, timeline, fx.ranking, () => true);
    const firstPlaces = u.place.get(order[0])[0];
    assert.ok(u.excluded.get(order[0]) > 0);
    assert.equal(firstPlaces + u.excluded.get(order[0]), u.runs);
    assert.deepEqual(u.pairs, []);
    assert.equal(C.bestLeaderStatus(u.runs, firstPlaces, u.pairs).hasTitle, true);
  });
});

describe('olsFE (regresión con efecto fijo por grupo)', () => {
  test('recupera la pendiente sembrada, sin importar el nivel de cada grupo', () => {
    const r = rng(3);
    const rows = [];
    for (let g = 0; g < 8; g++)
      for (let i = 0; i < 25; i++) {
        const x = r() * 10,
          z = r() * 5;
        rows.push({ g, x, z, y: 100 * g + 2 * x - 1.5 * z + (r() - 0.5) * 0.2 });
      }
    const fit = C.olsFE(rows, 'y', ['x', 'z'], (q) => q.g);
    near(fit.b, 2, 0.01, 'pendiente de x');
    assert.ok(fit.se > 0 && fit.se < 0.01);
    near(C.olsFE(rows, 'y', ['z', 'x'], (q) => q.g).b, -1.5, 0.01, 'pendiente de z');
  });
  test('sin variación en la x principal o con muy pocos datos devuelve null', () => {
    const flat = [1, 2, 3, 4, 5, 6].map((i) => ({ g: i % 2, x: 1, y: i }));
    assert.equal(
      C.olsFE(flat, 'y', ['x'], (q) => q.g),
      null,
    );
    assert.equal(
      C.olsFE(
        [
          { g: 1, x: 1, y: 1 },
          { g: 1, x: 2, y: 2 },
        ],
        'y',
        ['x'],
        (q) => q.g,
      ),
      null,
    );
  });
  test('agrupa el error por partido sin cambiar la pendiente', () => {
    const r = rng(34);
    const rows = Array.from({ length: 30 }, (_, id) => {
      const x = r() * 3,
        residual = r() - 0.5;
      return Array.from({ length: 4 }, (_, g) => ({ id, g, x, y: g + 2 * x + residual }));
    }).flat();
    const plain = C.olsFE(rows, 'y', ['x'], (q) => q.g);
    const clustered = C.olsFE(
      rows,
      'y',
      ['x'],
      (q) => q.g,
      (q) => q.id,
    );
    near(clustered.b, plain.b, 1e-12, 'pendiente');
    assert.ok(clustered.se > plain.se);
    assert.equal(
      C.olsFE(
        rows,
        'y',
        ['x'],
        (q) => q.g,
        () => 1,
      ),
      null,
    );
  });
  test('quita un control que no varía y sigue estimando', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ g: i % 3, x: i, c: 5, y: 3 * i }));
    near(C.olsFE(rows, 'y', ['x', 'c'], (q) => q.g).b, 3, 1e-9, 'pendiente');
  });
});

describe('assignLineup (reparto óptimo con cupos)', () => {
  test('maximiza la suma y respeta los cupos', () => {
    const slots = [
      { id: 'a', cap: 1 },
      { id: 'b', cap: 2 },
    ];
    const s = { x: { a: 10, b: 1 }, y: { a: 9, b: 8 }, z: { a: 1, b: 7 } };
    const picks = C.assignLineup(['x', 'y', 'z'], slots, (p, sl) => s[p][sl.id]);
    const by = Object.fromEntries(picks.map((p) => [p.id, p.slot?.id]));
    assert.deepEqual(by, { x: 'a', y: 'b', z: 'b' });
  });
  test('quien no puede ir a ningún lugar queda fuera', () => {
    const picks = C.assignLineup(['x', 'y'], [{ id: 'a', cap: 1 }], (p) => (p === 'x' ? 5 : 3));
    assert.equal(picks.filter((p) => p.slot).length, 1);
    assert.equal(picks.find((p) => !p.slot).id, 'y');
    assert.equal(C.assignLineup(['x'], [{ id: 'a', cap: 1 }], () => null)[0].slot, null);
  });
});

describe('Alineación', () => {
  test('lineupContext encuentra los efectos sembrados de humanos y nivel del rival', () => {
    const ctx = C.lineupContext(fx.timeline);
    near(ctx.bTs, RATING_PER_HUMAN, 0.08, 'por humano');
    near(ctx.bSk, RATING_PER_100_SKILL, 0.08, 'por 100 de nivel');
    assert.ok(ctx.slope < 0, 'contra rivales más fuertes se esperan menos puntos');
    const t = fx.timeline[0];
    assert.ok(ctx.expected({ ...t, opponent_skill_rating: 1300 }) > ctx.expected({ ...t, opponent_skill_rating: 1900 }));
  });
  test('sin datos suficientes no corrige nada', () => {
    const ctx = C.lineupContext(fx.timeline.slice(0, 3));
    assert.equal(ctx.bTs, 0);
    assert.equal(ctx.bSk, 0);
    assert.equal(ctx.slope, 0);
  });
  test('lineupData acota los puntos esperados a 0–3', () => {
    const row = (i, gap, outcome, extra) => ({
      ...fx.timeline[0],
      match_id: `e${i}`,
      person_id: 1,
      position: 'forward',
      opponent_skill_rating: 1500 + gap,
      club_skill_rating: 1500,
      outcome,
      ...extra,
    });
    // La recta de 12 rivales cercanos da más de 3 puntos contra uno muy inferior.
    const near = Array.from({ length: 12 }, (_, i) => row(i, i % 2 ? 100 : -100, i % 2 ? 'loss' : 'win'));
    const easy = row('x', -800, 'win', { person_id: 2 });
    const { per, ctx } = C.lineupData([...near, easy]);
    assert.ok(ctx.expected(easy) > 3);
    assert.equal(per.get(2).lines.get('forward').overPpm, 0);
  });
  test('lineupData: el mejor jugador queda arriba en su línea y cada línea tiene sus datos', () => {
    const { per, peersIn } = C.lineupData(fx.timeline);
    const a = per.get(1).lines.get('midfielder');
    const d = per.get(4).lines.get('midfielder');
    assert.ok(a.idx > 100 && d.idx < 100, `A ${a.idx} y D ${d.idx}`);
    assert.ok(a.score > d.score);
    assert.ok(peersIn('midfielder') >= 2);
    assert.ok(Number.isFinite(a.fit.cdm) && Number.isFinite(a.fit.cm));
    assert.equal(per.get(5).lines.get('defender').alone, true, 'único defensa: sin con quién comparar');
  });
});

describe('Con el balón', () => {
  test('por posición: un punto por jugador y posición con 5+ partidos', () => {
    const d = C.ballUseData(fx.timeline, [], 'team', 'position');
    assert.ok(d.length >= 4);
    for (const x of d) assert.ok(x.n >= C.PROFILE_MIN && x.retention > 0 && x.rates.danger.index > 0 && x.touches90 > 0);
    assert.ok(
      d.some((x) => x.label.includes('(')),
      'quien juega dos posiciones lleva la posición en la etiqueta',
    );
  });
  test('por arquetipo: los rivales del mismo arquetipo sirven de referencia', () => {
    assert.equal(C.ballUseData(fx.timeline, [], 'team', 'archetype').length, 0, 'sin rivales nadie comparte arquetipo');
    const rivals = fx.timeline.map((t) => ({ ...t, person_id: null }));
    const d = C.ballUseData(fx.timeline, rivals, 'all', 'archetype');
    assert.ok(d.length > 0);
    assert.ok(d.every((x) => x.rivalRefN > 0));
    // Frente a una copia exacta de sí mismos, la retención da 100.
    for (const x of d) near(x.retention, 100, 15, `retención de ${x.label}`);
  });
  test('creación suma los contadores observados y excluye al jugador de su referencia', () => {
    const row = {
      position: 'midfielder',
      seconds_played: 5400,
      passes_made: 15,
      carries_exp: 5,
      pass_attempts: 18,
      through_passes_exp: 2,
      beats_exp: 2,
      possession_lost_exp: 1,
      should_have_passed_exp: 0,
    };
    const own = Array.from({ length: 5 }, () => ({ ...row, person_id: 1 }));
    const peer = Array.from({ length: 5 }, () => ({ ...row, person_id: 2, through_passes_exp: 1, beats_exp: 1 }));
    const missing = { ...row, person_id: 2, passes_made: 50, beats_exp: null, possession_lost_exp: null, should_have_passed_exp: null };
    const result = C.ballUseData([...own, ...peer, missing], [], 'team').find((r) => r.id === 1);
    assert.deepEqual(result.rates.creation, { actual: 0.2, reference: 0.1, n: 5, refN: 5, index: 200 });
    assert.deepEqual(result.rates.lossIdx, { actual: 0.05, reference: 0.05, n: 5, refN: 5, index: 100 });
    assert.equal(result.rates.worseIdx.actual, 0);
    assert.equal(result.rates.worseIdx.refN, 5);
    assert.equal(result.rates.worseIdx.index, null);
    const smallSample = C.ballUseData([...own, ...peer.slice(1), missing], [], 'team').find((r) => r.id === 1);
    assert.equal(smallSample.rates.creation.index, null);
    assert.equal(C.BALL_METRIC.creation(missing), null);
    assert.equal(C.BALL_METRIC.creation(row), 0.2);
  });
  test('ballOutcome necesita 15+ partidos por tercio', () => {
    const o = C.ballOutcome(fx.timeline, 'danger');
    assert.ok(o && o.nLo >= 15 && o.nHi >= 15);
    assert.equal(C.ballOutcome(fx.timeline.slice(0, 20), 'danger'), null);
  });
});

describe('Defensa sin balón', () => {
  test('compara por posición, excluye al jugador y conserva la muestra observada', () => {
    const defender = { person_id: 1, position: 'defender', seconds_played: 5400, tackle_attempts: 4, tackles_made: 2, interceptions_exp: 3 };
    const own = Array.from({ length: 5 }, () => ({ ...defender }));
    const rivals = Array.from({ length: 5 }, () => ({ ...defender, tackle_attempts: 2, tackles_made: 1, interceptions_exp: 1 }));
    const unrelated = [...rivals.map((t) => ({ ...t, position: 'midfielder' })), ...rivals.map((t) => ({ ...t, position: 'goalkeeper' }))];
    const [point] = C.defenseProfileData([...own, { ...defender, incomplete: true }, { ...defender, seconds_played: 2699 }], [...rivals, ...unrelated]);
    assert.deepEqual(point.horizontal, { actual: 4, reference: 2, n: 5, refN: 5, index: 200 });
    assert.deepEqual(point.rates.interceptions, { actual: 3, reference: 1, n: 5, refN: 5, index: 300 });
    assert.deepEqual(point.rates.success, { actual: 0.5, reference: 0.5, n: 5, refN: 5, index: 100 });
    assert.deepEqual(C.defenseProfileData(own, rivals, 'team'), []);
  });

  test('el acierto exige diez intentos y las intercepciones distinguen cero de un dato ausente', () => {
    const row = { person_id: 1, position: 'midfielder', seconds_played: 5400, tackle_attempts: 1, tackles_made: 1, interceptions_exp: 0 };
    const own = Array.from({ length: 5 }, () => ({ ...row }));
    const peers = Array.from({ length: 5 }, () => ({ ...row, person_id: 2, tackle_attempts: 3, interceptions_exp: 2 }));
    const timeline = [...own, ...peers, { ...row, interceptions_exp: null, tackle_attempts: null }];
    const point = C.defenseProfileData(timeline, [], 'team').find((d) => d.id === 1);
    assert.equal(point.rates.interceptions.index, 0);
    assert.equal(point.rates.interceptions.n, 5);
    assert.equal(point.rates.success.index, null);
    assert.equal(point.attempts, 5);
    assert.equal(point.refAttempts, 15);
  });

  test('los rivales de un partido incompleto no entran en ninguna referencia', () => {
    const day = (i) => `2026-12-${String(i + 1).padStart(2, '0')}T20:00:00Z`;
    const row = (i, person_id, zone, over = {}) => ({
      person_id,
      played_at: day(i),
      match_type: 'leagueMatch',
      position: 'midfielder',
      seconds_played: 5400,
      tackle_attempts: 4,
      tackles_made: 2,
      interceptions_exp: 1,
      possession_won_def_exp: zone,
      possession_won_mid_exp: 1,
      possession_won_att_exp: 1,
      carries_exp: 10,
      passes_made: 10,
      pass_attempts: 12,
      possession_lost_exp: zone,
      ...over,
    });
    const days = [...Array(10).keys()];
    // Los cinco últimos partidos quedaron incompletos; el quinto comparte fecha con uno completo de otro tipo.
    const own = days.map((i) => row(i, 1, 2, { incomplete: i >= 5 }));
    const good = days.slice(0, 5).map((i) => row(i, null, 1));
    const bad = [...days.slice(5).map((i) => row(i, null, 50)), row(4, null, 50, { match_type: 'friendlyMatch' })];
    assert.deepEqual(C.completeRivals(own, [...good, ...bad]), good);
    // Con el filtro «Sin partidos abandonados», los incompletos no llegan en los datos propios.
    assert.deepEqual(C.completeRivals(own.slice(0, 5), [...good, ...bad]), good);
    for (const data of [(r) => C.recoveryZonesData(own, r, 1), (r) => C.defenseProfileData(own, r), (r) => C.ballUseData(own, r)]) {
      assert.ok(data(good).length !== 0);
      assert.deepEqual(data([...good, ...bad]), data(good));
    }
  });

  test('la cancha usa tasas por 90 min, compara con los demás en su posición y no divide por cero', () => {
    const rows = (n, person_id, position, [d, m, a], over = {}) =>
      Array.from({ length: n }, () => ({ person_id, position, seconds_played: 5400, possession_won_def_exp: d, possession_won_mid_exp: m, possession_won_att_exp: a, ...over }));
    const own = [...rows(5, 1, 'midfielder', [2, 1, 1]), ...rows(8, 1, 'forward', [0, 0, 0]), ...rows(4, 1, 'defender', [9, 0, 0])];
    const extra = [...rows(9, 1, 'midfielder', [9, 9, 9], { incomplete: true }), ...rows(9, 1, 'goalkeeper', [9, 0, 0]), ...rows(5, 2, 'midfielder', [1, 2, 3])];
    const { positions, max } = C.recoveryZonesData([...own, ...extra], rows(5, null, 'midfielder', [3, 0, 1]), 1);
    // La referencia junta a compañeros y rivales sin el propio jugador, y con menos de cinco partidos no hay cancha.
    assert.deepEqual(positions, [
      { position: 'forward', n: 8, values: [0, 0, 0], share: [null, null, null], others: null },
      { position: 'midfielder', n: 5, values: [2, 1, 1], share: [50, 25, 25], others: [2, 1, 2] },
    ]);
    assert.equal(max, 2);
    assert.deepEqual(C.recoveryZonesData(rows(9, 1, 'midfielder', [null, null, null]), [], 1), { positions: [], max: 0 });
  });

  test('las recuperaciones por zona exigen muestra y distinguen cero de un dato ausente', () => {
    const row = { person_id: 1, position: 'midfielder', seconds_played: 5400, tackle_attempts: 2, tackles_made: 1, interceptions_exp: 1 };
    const rows = (n, id, zones) => Array.from({ length: n }, () => ({ ...row, person_id: id, ...zones }));
    const own = rows(5, 1, { possession_won_def_exp: 2, possession_won_mid_exp: 0, possession_won_att_exp: 1 });
    const rivals = rows(5, null, { possession_won_def_exp: 1, possession_won_mid_exp: 1, possession_won_att_exp: 0.5 });
    const [{ rates }] = C.defenseProfileData(own, rivals);
    assert.equal(rates.zoneDef.index, 200);
    assert.equal(rates.zoneMid.index, 0);
    // La referencia haría 2,5 recuperaciones en esos minutos: no alcanza para un índice.
    assert.equal(rates.zoneAtt.actual, 1);
    assert.equal(rates.zoneAtt.index, null);
    // Sin la migración 044 no hay dato.
    const [old] = C.defenseProfileData(rows(5, 1, {}), rows(5, null, {}));
    assert.equal(old.rates.zoneDef.n, 0);
    assert.equal(old.rates.zoneDef.index, null);
  });
});

describe('Rotaciones', () => {
  test('el factor por rotar queda entre el mínimo y 1', () => {
    for (const kind of ['position', 'archetype']) {
      const r = C.rotationRatingCost(fx.timeline, kind);
      assert.ok(r.factor >= C.ROTATION_FACTOR_MIN && r.factor <= 1, `${kind}: ${r.factor}`);
    }
    assert.equal(C.rotationTrust(0), C.rotationTrust(1), 'rotar solo cuenta como una persona');
    assert.ok(C.rotationTrust(3) > C.rotationTrust(1));
  });
  test('qué cambia al rotar: filas para el equipo y para un jugador', () => {
    const team = C.rotationEffectsLive(null, fx.timeline);
    assert.ok(team.rows.length > 0 && team.off > 0);
    const one = C.rotationEffectsLive(1, fx.timeline);
    assert.ok(one.off > 0);
    for (const f of Object.values(C.rotationAttackFactors(fx.timeline))) assert.ok(f >= C.ROTATION_ATTACK_MIN);
  });
});

describe('Temporadas', () => {
  test('reparte los partidos por temporada y compara a quien jugó las dos', () => {
    const seasons = [
      { season_no: 3, started_at: '2026-11-08T00:00:00Z', ended_at: null },
      { season_no: 2, started_at: '2026-10-22T07:00:00+00:00', ended_at: '2026-11-08T00:00:00Z' },
    ];
    const { cols, players, by } = C.seasonBreakdown(C.findGames(), seasons);
    assert.deepEqual(
      cols.map((c) => c[0]),
      ['Temporada 2', 'Temporada 3'],
    );
    const total = [...by.values()].reduce((a, g) => a + g.length, 0);
    assert.equal(total, C.findGames().length, 'ningún partido queda fuera');
    assert.ok(players.some((p) => p.name === 'Jugador A'));
    for (const p of players) assert.ok(p.s.filter((c) => c.n >= C.SEASON_MIN_PJ).length >= 2);
  });
  test('con una sola temporada no hay comparación', () => {
    const { cols, players } = C.seasonBreakdown(C.findGames(), [{ season_no: 2, started_at: '2026-01-01T00:00:00Z', ended_at: null }]);
    assert.equal(cols.length, 1);
    assert.equal(players.length, 0);
  });
});

describe('Mejor jugador (computeBest)', () => {
  test('puntajes de 0 a 100, ordenados, y el mínimo de partidos', () => {
    const b = C.computeBest(fx.ranking, fx.timeline);
    assert.ok(b.rows.length >= 4);
    for (const r of b.rows) assert.ok(r.total >= 0 && r.total <= 100, `${r.p.person_name} ${r.total}`);
    for (let i = 1; i < b.rows.length; i++) assert.ok(b.rows[i - 1].total >= b.rows[i].total);
    assert.ok(b.rows.every((r) => r.p.matches >= b.min) && b.others.every((r) => r.matches < b.min));
    assert.equal(b.rows[0].p.person_name, 'Jugador A', 'el que rinde mejor queda primero');
  });
  test('mínimo para entrar: el 15 % de los partidos del club y nunca menos de 5', () => {
    assert.equal(C.bestMinMatches(0), 5);
    assert.equal(C.bestMinMatches(3), 5, 'al inicio de la temporada manda el piso');
    assert.equal(C.bestMinMatches(33), 5);
    assert.equal(C.bestMinMatches(34), 6);
    assert.equal(C.bestMinMatches(99), 15);
    assert.equal(C.bestMinMatches(100), 15);
    assert.equal(C.bestMinMatches(101), 16);
    const b = C.computeBest(fx.ranking, fx.timeline);
    assert.equal(b.min, C.bestMinMatches(b.clubMatches));
    // Con pocos partidos del club nadie llega al piso: el ranking queda vacío.
    const few = fx.ranking.map((r) => ({ ...r, club_matches: 4, matches: Math.min(r.matches, 4) }));
    const firstIds = new Set([...new Set(fx.timeline.map((t) => t.match_id))].slice(0, 4));
    const early = C.computeBest(
      few,
      fx.timeline.filter((t) => firstIds.has(t.match_id)),
    );
    assert.equal(early.min, 5);
    assert.equal(early.rows.length, 0);
  });
  test('cada criterio aporta según su peso (las partes suman el total)', () => {
    for (const r of C.computeBest(fx.ranking, fx.timeline).rows) {
      const parts = r.parts.filter((x) => x.score != null);
      near(
        parts.reduce((a, x) => a + x.points, 0),
        r.total,
        1e-6,
        `${r.p.person_name}: suma de partes`,
      );
      near(
        parts.reduce((a, x) => a + x.share, 0),
        100,
        1e-6,
        `${r.p.person_name}: pesos en % del total`,
      );
    }
  });
  test('si un jugador califica mejor en todos sus partidos, su puntaje sube', () => {
    const base = C.computeBest(fx.ranking, fx.timeline).rows.find((r) => r.p.person_id === 3).total;
    const better = fx.timeline.map((t) => (t.person_id === 3 ? { ...t, rating: Math.min(10, t.rating + 1) } : t));
    C.setState({ timeline: better, ranking: rankingOf(better), levels: new Map(), members: [] });
    const after = C.computeBest(rankingOf(better), better).rows.find((r) => r.p.person_id === 3).total;
    assert.ok(after > base, `${base} → ${after}`);
  });
  test('los amistosos valen la mitad', () => {
    assert.equal(C.matchWeight({ match_type: 'friendlyMatch' }), C.BEST_FRIENDLY_WEIGHT);
    assert.equal(C.matchWeight({ match_type: 'leagueMatch' }), 1);
  });
  test('sin alcanzar los extremos, se amplían las distancias a 50 y se conserva el orden', () => {
    const previous = C.computeBest(fx.ranking, fx.timeline, { notePerSd: C.BEST_NOTE_PER_SD / C.BEST_NOTE_STRETCH }).rows;
    const current = C.computeBest(fx.ranking, fx.timeline).rows;
    assert.ok(previous.length > 1 && previous[0].total > 50);
    assert.deepEqual(
      current.map(({ p }) => p.person_id),
      previous.map(({ p }) => p.person_id),
    );
    for (const [i, row] of current.entries()) {
      for (const { score } of row.parts) assert.ok(score == null || (score > 0 && score < 100));
      near(row.total, 50 + C.BEST_NOTE_STRETCH * (previous[i].total - 50), 1e-10, row.p.person_name);
    }
  });
  test('el comparador reproduce la versión 0.90.0 en su escala original y aplica la vigente por defecto', () => {
    const options = { legacy: true, notePerSd: C.BEST_NOTE_PER_SD / C.BEST_NOTE_STRETCH };
    const previous = C.computeBest(fx.ranking, fx.timeline, options).rows;
    const scores = previous.map((r) => Number(r.total.toFixed(1)));
    assert.deepEqual(scores, [67.6, 49.8, 48.7, 48.3, 44.1]);
    const current = C.computeBest(fx.ranking, fx.timeline, { legacy: true }).rows;
    for (const { p, parts } of current) {
      const original = previous.find((r) => r.p.person_id === p.person_id);
      for (const [i, { score }] of parts.entries()) {
        const oldScore = original.parts[i].score;
        if (oldScore == null) assert.equal(score, null);
        else near(score, Math.max(0, Math.min(100, 50 + C.BEST_NOTE_STRETCH * (oldScore - 50))), 1e-10, parts[i].c.label);
      }
    }
  });
  test('mismo resultado que el guardado (cambiar la fórmula exige actualizar golden-best.json)', () => {
    const got = Object.fromEntries(C.computeBest(fx.ranking, fx.timeline).rows.map((r) => [r.p.person_name, Math.round(r.total * 10) / 10]));
    if (process.env.UPDATE_GOLDEN) fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 2) + '\n');
    const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
    assert.deepEqual(got, want, 'La fórmula da otros puntajes. Si el cambio es a propósito y aprobado, corre UPDATE_GOLDEN=1 npm run test:dashboard.');
  });
});

describe('Nivel del rival frente al nuestro', () => {
  const game = (opponent_skill_rating, club_skill_rating) => ({ opponent_skill_rating, club_skill_rating });
  test('la diferencia exige los dos niveles y los límites cuentan como parejo', () => {
    assert.equal(C.skillGap(game(1700, 1600)), 100);
    assert.equal(C.skillGap(game('1500', '1600')), -100);
    for (const t of [game(null, 1600), game(1600, null), game(1600, undefined), game('x', 1600), null]) assert.equal(C.skillGap(t), null);
    const at = (gap) => C.rivalGroup(game(1600 + gap, 1600));
    assert.deepEqual([C.RIVAL_EVEN_GAP + 1, C.RIVAL_EVEN_GAP, 0, -C.RIVAL_EVEN_GAP, -C.RIVAL_EVEN_GAP - 1].map(at), [
      'Rival superior',
      'Rival parejo',
      'Rival parejo',
      'Rival parejo',
      'Rival inferior',
    ]);
    assert.equal(C.rivalGroup(game(1600, null)), null);
  });
  test('usa el último nivel conocido antes del partido, nunca uno que ya incluya su resultado', () => {
    const snaps = [
      { captured_at: '2026-11-01T23:47:00Z', skill_rating: null },
      { captured_at: '2026-11-02T23:47:00Z', skill_rating: 1500 },
      { captured_at: '2026-11-03T23:47:00Z', skill_rating: 1560 },
    ];
    const daily = clubSkillReadings(snaps, []);
    assert.equal(clubSkillAt(daily, '2026-10-30T20:00:00Z'), null, 'no hay lecturas anteriores');
    assert.equal(clubSkillAt(daily, '2026-11-03T20:00:00Z').value, 1500, 'la foto de la noche ya incluye el partido');
    assert.equal(clubSkillAt(daily, '2026-11-04T20:00:00Z').value, 1560);
    assert.equal(clubSkillAt(clubSkillReadings(undefined, undefined), '2026-11-04T20:00:00Z'), null);
    // El segundo y el tercero se capturaron juntos: su nivel solo sirve para el cuarto.
    const noted = [
      { played_at: '2026-11-04T20:00:00Z', first_collected_at: '2026-11-04T20:02:00Z', club_skill_rating: 1580 },
      { played_at: '2026-11-04T20:20:00Z', first_collected_at: '2026-11-04T20:47:00Z', club_skill_rating: 1540 },
      { played_at: '2026-11-04T20:40:00Z', first_collected_at: '2026-11-04T20:47:00Z', club_skill_rating: 1540 },
      { played_at: '2026-11-04T21:00:00Z', first_collected_at: '2026-11-04T21:02:00Z', club_skill_rating: 1565 },
      { played_at: '2026-11-04T21:04:00Z', first_collected_at: null, club_skill_rating: null },
    ];
    const readings = clubSkillReadings(snaps, noted);
    assert.deepEqual(
      noted.map((m) => clubSkillAt(readings, m.played_at).value),
      [1560, 1580, 1580, 1540, 1540],
      'una lectura hecha menos de 5 minutos antes no cuenta',
    );
  });
  test('el mismo rival vale más cuando nuestro nivel era menor, con el mismo tope', () => {
    const base = { level: 1600, gap: 0 };
    const weak = C.difficultyOf(game(1600, 1450), base),
      strong = C.difficultyOf(game(1600, 1750), base);
    near(weak, Math.sqrt(1750 / 1600), 1e-12, 'club de menor nivel');
    assert.ok(weak > 1 && strong < 1);
    assert.equal(C.difficultyOf(game(3000, 1000), base), 1 + C.RIVAL_CAP);
    assert.equal(C.difficultyOf(game(100, 3000), base), 1 - C.RIVAL_CAP);
    assert.equal(C.difficultyOf(game(1600, null), base), 1);
    assert.equal(C.difficultyOf(game(1600, 1500), null), 1);
  });
  test('si nuestro nivel cambia, la fórmula cambia; sin él o por nivel solo, da lo de 0.105.0', () => {
    const totals = (timeline, options) => C.computeBest(fx.ranking, timeline, options).rows.map((r) => [r.p.person_id, r.total]);
    const days = fx.timeline.map((t, i) => ({ ...t, club_skill_rating: 1450 + Math.round((300 * i) / fx.timeline.length) }));
    const unknown = fx.timeline.map((t) => ({ ...t, club_skill_rating: null }));
    const byLevel = totals(fx.timeline, { rivalByLevel: true });
    assert.deepEqual(totals(unknown), totals(fx.timeline, { rivalByLevel: true, impactByFactor: false }), 'sin nuestro nivel, todo usa el del rival solo');
    assert.deepEqual(totals(days, { rivalByLevel: true }), byLevel, 'el modo anterior no mira nuestro nivel');
    assert.notDeepEqual(totals(days), byLevel);
    for (const options of [{ legacy: true }, { formula1033: true }]) assert.deepEqual(totals(days, options), totals(unknown, options), 'las fórmulas históricas no cambian');
  });
  test('el reparto candidato por arquetipo solo mueve los pesos de ataque y defensa y no toca la fórmula vigente', () => {
    const weights = (archetype_id, options) => {
      const rows = fx.timeline.map((t) => ({ ...t, archetype_id }));
      const row = C.computeBest(fx.ranking, rows, options).rows.find((r) => r.parts.find((x) => x.c.key === 'attack').idx != null);
      return Object.fromEntries(row.parts.map((x) => [x.c.key, x.weight]));
    };
    for (const [id, family] of [
      [11, 'offensive'],
      [8, 'balanced'],
      [4, 'defensive'],
    ]) {
      const current = weights(id);
      near(current.attack, C.ARCH_SPLIT[family].attack, 1e-9, family);
      const candidate = weights(id, { archSplit: REVIEW_ARCH_SPLIT });
      for (const key of ['attack', 'defense']) near(candidate[key], REVIEW_ARCH_SPLIT[family][key], 1e-9, `${family} ${key}`);
      assert.deepEqual({ ...candidate, attack: 0, defense: 0 }, { ...current, attack: 0, defense: 0 });
      assert.equal(REVIEW_ARCH_SPLIT[family].attack + REVIEW_ARCH_SPLIT[family].defense, C.ARCH_SPLIT[family].attack + C.ARCH_SPLIT[family].defense);
      assert.deepEqual(weights(id), current, 'simular no deja rastro');
    }
  });
  test('Impacto compara los puntos con los esperados y no premia jugar contra rivales más fáciles', () => {
    // El resultado depende solo del rival: A juega contra los inferiores y falta contra los superiores.
    const rows = Array.from({ length: 40 }, (_, i) => {
      const easy = i % 2 === 0;
      const base = {
        ...fx.timeline[0],
        match_id: `i${i}`,
        played_at: new Date(Date.UTC(2026, 10, 1, i)).toISOString(),
        match_type: 'leagueMatch',
        incomplete: false,
        seconds_played: 5400,
        team_size: 2,
        opponent_skill_rating: 1600 + (easy ? -200 : 200),
        club_skill_rating: 1600,
        outcome: easy ? 'win' : 'loss',
      };
      return [easy || i === 1 ? 1 : 3, 2].map((id) => ({ ...base, person_id: id, person_name: `P${id}`, playername: `P${id}` }));
    }).flat();
    const ranking = [1, 2, 3].map((id) => ({ person_id: id, person_name: `P${id}`, matches: rows.filter((r) => r.person_id === id).length, club_matches: 40 }));
    const impact = (options) =>
      C.computeBest(ranking, rows, options)
        .rows.find((r) => r.p.person_id === 1)
        .parts.find((x) => x.c.key === 'impact').idx;
    near(impact(), 100, 1e-9, 'solo cambia el rival');
    assert.ok(impact({ impactByFactor: true }) > 150, 'multiplicar por la dificultad sí lo premiaba');
    // Un partido sin resultado conocido no suma ni resta.
    const unknown = rows.map((r) => (r.match_id === 'i5' ? { ...r, outcome: null } : r));
    assert.ok(Number.isFinite(C.computeBest(ranking, unknown).rows[0].parts.find((x) => x.c.key === 'impact').adj ?? 0));
  });
  test('la diferencia media cuenta una vez cada partido', () => {
    const row = { person_id: 1, match_id: 'a', ...game(1700, 1600) };
    const rows = [row, row, { ...row, match_id: 'b', ...game(1500, 1600) }, { ...row, match_id: 'c', ...game(1660, 1600) }, { ...row, match_id: 'd', ...game(1900, null) }];
    assert.equal(C.addExtraCounters([{ person_id: 1 }, { person_id: 2 }], rows, [])[0].avg_skill_gap, 20);
    assert.equal(C.addExtraCounters([{ person_id: 2 }], rows, [])[0].avg_skill_gap, null);
  });
});

describe('Ayudas', () => {
  test('nombres de arquetipos y familias', () => {
    assert.equal(typeof C.archetypeName(11), 'string');
    assert.ok(['attack', 'balanced', 'defense'].includes(C.archFamily(11)) || C.archFamily(11));
    assert.equal(C.archFamily(null), C.archFamily(999), 'desconocido = equilibrado');
    assert.equal(C.knownArchFamily(11), C.archFamily(11), 'conocido: la misma familia');
    assert.equal(C.knownArchFamily(999), null, 'desconocido: sin familia');
    assert.equal(C.knownArchFamily(null), null, 'sin dato: sin familia');
  });
  test('confianza por personas: más personas, más cerca de 1', () => {
    assert.ok(C.peerTrust(20, 1) < C.peerTrust(20, 4));
    assert.ok(C.peerTrust(20, 4) <= 1);
  });
});

test('la cabecera muestra el seguimiento de la temporada abierta y respeta el filtro', () => {
  assert.equal(C.seasonHeaderText(null, 2, true, 'posible_transicion', false), 'Temporada 2 · posible cambio de temporada');
  assert.equal(C.seasonHeaderText(2, 2, true, 'posible_transicion', false), 'Temporada 2 · posible cambio de temporada');
  assert.equal(C.seasonHeaderText(null, 3, true, 'reinicio_confirmado', true), 'Temporada 3 · sin partidos todavía');
  assert.equal(C.seasonHeaderText(null, 3, true, 'activa', false), 'Temporada 3');
  assert.equal(C.seasonHeaderText(1, 2, true, 'posible_transicion', true), 'Temporada 1');
  assert.equal(C.seasonHeaderText(null, 2, false, 'activa', true), 'Temporada 2');
  assert.equal(C.seasonHeaderText(null, 2, true, 'ea_no_disponible', false), 'Temporada 2 · EA no responde');
  assert.equal(C.seasonHeaderText(null, null, false, 'ea_no_disponible', true), 'EA no responde');
  assert.equal(C.seasonHeaderText(null, 3, true, null, true), 'Temporada 3');
  assert.equal(C.seasonHeaderText(null, null, false, 'activa', false), null);
});

test('el recuento de la cabecera distingue total, temporada y otros filtros', () => {
  assert.equal(C.headerMatchCount(0, 0, false), '0 partidos en total');
  assert.equal(C.headerMatchCount(1, 0, false), '1 partido en total');
  assert.equal(C.headerMatchCount(42, 0, false), '42 partidos en total');
  assert.equal(C.headerMatchCount(1, 1, true), '1 partido');
  assert.equal(C.headerMatchCount(3, 1, true), '3 partidos');
  assert.equal(C.headerMatchCount(1, 1, false), '1 partido con filtros');
  assert.equal(C.headerMatchCount(4, 2, false), '4 partidos con filtros');
});

describe('Nivel del club en siete días', () => {
  const day = (n) => `2026-10-${String(n).padStart(2, '0')}`;
  const snap = (n, skill_rating) => ({ snapshot_date: day(n), skill_rating });
  const at = (n) => Date.parse(`${day(n)}T12:00:00Z`);

  test('compara con el registro más reciente de al menos siete días', () => {
    const { last, change } = C.clubLevelWeek([snap(10, 110), snap(1, 70), snap(3, 100), snap(4, 105)]);
    assert.deepEqual(last, { at: at(10), value: 110 });
    assert.deepEqual(change, { delta: 10, since: null, from: at(3), points: [{ at: at(3), value: 100 }, { at: at(4), value: 105 }, last] });
  });

  test('compara por fecha aunque el registro de hace siete días se tomara más tarde', () => {
    const { change } = C.clubLevelWeek([snap(2, 100), { ...snap(3, 110), captured_at: '2026-10-03T23:50:00Z' }, { ...snap(10, 120), captured_at: '2026-10-10T15:00:00Z' }]);
    assert.equal(change.delta, 10);
    assert.equal(change.since, null);
    assert.equal(change.points[0].at, at(3));
  });

  test('si falta el registro de hace siete días usa el anterior e indica su fecha', () => {
    const { last, change } = C.clubLevelWeek([snap(1, 70), snap(2, 100), snap(7, null), snap(10, 90)]);
    assert.deepEqual(change, { delta: -10, since: at(2), from: at(2), points: [{ at: at(2), value: 100 }, last] });
  });

  test('con menos de siete días compara desde el primer registro utilizable', () => {
    const { last, change } = C.clubLevelWeek([snap(2, null), snap(5, 100), snap(10, 100), snap(11, null)]);
    assert.deepEqual(change, { delta: 0, since: at(5), from: at(5), points: [{ at: at(5), value: 100 }, last] });
  });

  test('con un solo dato entrega el nivel sin cambio', () => {
    assert.deepEqual(C.clubLevelWeek([snap(5, 0), snap(6, null)]), { last: { at: at(5), value: 0 }, change: null });
  });

  test('sin registros válidos omite el nivel y el cambio', () => {
    assert.deepEqual(C.clubLevelWeek([]), { last: undefined, change: null });
    assert.deepEqual(C.clubLevelWeek([snap(7, null), snap(8, NaN), { snapshot_date: '', skill_rating: 100 }]), { last: undefined, change: null });
  });
});

describe('Evaluación por puesto', () => {
  const synthetic = (line, count = 12) =>
    Array.from({ length: count }, (_, i) =>
      [1, 2].map((id) => ({
        person_id: id,
        person_name: `Jugador ${id}`,
        match_id: i + 1,
        played_at: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
        position: line,
        seconds_played: 5400,
        rating: 7,
        tackles_made: id === 1 ? 6 : 3,
        tackle_attempts: id === 1 ? 35 : 4,
        goals: id === 1 ? 0 : 2,
        assists: 0,
        shots: id === 1 ? 20 : 3,
        box_shots_on_exp: id === 1 ? 1 : 3,
        box_shots_off_exp: id === 1 ? 19 : 0,
        outside_shots_on_exp: 0,
        outside_shots_off_exp: 0,
        crosses_ok_exp: id === 1 ? 4 : 3,
        crosses_failed_exp: id === 1 ? 20 : 1,
        passes_made: 15,
        pass_attempts: 17,
        possession_lost_exp: id === 1 ? 5 : 0,
        carries_exp: 5,
        in_position_exp: id === 1 ? 60 : 90,
        out_of_position_exp: id === 1 ? 40 : 10,
        saves: id === 1 ? 8 : 4,
        goals_conceded: id === 1 ? 8 : 1,
      })),
    ).flat();
  const detail = (p, slot, key) => p.detail[slot].find((d) => d.mt.key === key);

  test('eficacia, pérdidas y ubicación pesan en todos los puestos; el volumen aislado no domina', () => {
    for (const slot of C.LINEUP_SLOTS) {
      const { per } = C.lineupData(synthetic(slot.line));
      const high = per.get(1).lines.get(slot.line);
      const effective = per.get(2).lines.get(slot.line);
      assert.ok(high.fit[slot.id] < effective.fit[slot.id], slot.id);
      assert.ok(high.score < effective.score, slot.line);
      assert.ok(detail(high, slot.id, 'lost_touch').z < 0);
      assert.ok(detail(effective, slot.id, 'oop_pct').z > 0);
      assert.equal(detail(effective, slot.id, 'lost_touch').v, 0);
    }
    const { per } = C.lineupData(synthetic('midfielder'));
    const m = per.get(1).lines.get('midfielder');
    assert.ok(detail(m, 'cdm', 'tk_pct').z < 0);
    near(detail(m, 'cdm', 'tk90').z, 0, 1e-9, 'el volumen excesivo pierde la prima cuando el acierto es bajo');
  });

  test('ausente, cero, proporción inválida y observación parcial se distinguen', () => {
    const rows = synthetic('midfielder');
    const pct = C.LINEUP_METRICS.cdm.find((d) => d.key === 'tk_pct');
    assert.equal(C.lineupObservation(pct, { ...rows[0], tackle_attempts: 0 }), null);
    assert.equal(C.lineupObservation(pct, { ...rows[0], tackles_made: null }), null);
    assert.equal(C.lineupObservation(pct, { ...rows[0], tackles_made: 99 }), null);
    assert.deepEqual(C.lineupObservation(pct, { ...rows[0], tackles_made: 0 }), { num: 0, den: 35 });
    const filtered = rows.map((row) => (row.person_id === 1 && row.match_id > 1 ? { ...row, possession_lost_exp: null, tackles_made: null } : row));
    const a = C.lineupData(filtered).per.get(1).lines.get('midfielder');
    assert.equal(detail(a, 'cdm', 'tk90').v, 6);
    assert.equal(detail(a, 'cdm', 'lost_touch').raw.den, 22);
    assert.equal(detail(a, 'cdm', 'won90').v, null);
    assert.equal(detail(a, 'cdm', 'won90').z, 0);
  });

  test('pérdidas por toque usa la misma exposición para distintos volúmenes y estilos en cada línea', () => {
    for (const slot of C.LINEUP_SLOTS) {
      const mt = C.LINEUP_METRICS[slot.id].find((m) => m.key === 'lost_touch');
      assert.match(mt.label, /\*$/);
      const rows = synthetic(slot.line).map((row) => ({
        ...row,
        pass_attempts: row.person_id === 1 ? 36 : 12,
        passes_made: row.person_id === 1 ? 34 : 6,
        carries_exp: row.person_id === 1 ? 12 : 28,
        possession_lost_exp: row.person_id === 1 ? 6 : 5,
      }));
      const { per } = C.lineupData(rows);
      for (const id of [1, 2]) {
        const d = detail(per.get(id).lines.get(slot.line), slot.id, mt.key);
        near(d.v, 0.125, 1e-9, slot.id);
        near(d.z, 0, 1e-9, slot.id);
      }
      const row = rows[0];
      assert.deepEqual(C.lineupObservation(mt, row), C.lineupObservation(mt, { ...row, passes_made: 4 }));
      assert.equal(C.lineupObservation(mt, { ...row, pass_attempts: 0, carries_exp: 0 }), null);
      assert.equal(C.lineupObservation(mt, { ...row, pass_attempts: null }), null);
      assert.equal(C.lineupObservation(mt, { ...row, carries_exp: null }), null);
    }
  });

  test('la asignación con puntajes distintos sigue el historial al cambiar nombres, identificadores y orden de las filas', () => {
    const rows = [...synthetic('midfielder'), ...synthetic('forward').map((r) => ({ ...r, person_id: r.person_id + 2, goals: r.goals + 1 }))];
    const slots = C.DEFAULT_FORMATION.profiles.filter((s) => s.line === 'forward' || s.line === 'midfielder');
    const assign = (sample) => {
      const { per } = C.lineupData(sample);
      return C.assignLineup([...per.keys()], slots, (id, slot) => {
        const a = per.get(id).lines.get(slot.line);
        return a ? C.lineupSlotFit(a, slot) : null;
      });
    };
    const baseline = assign(rows);
    assert.equal(baseline.length, 4);
    const renamed = rows.toReversed().map((r) => ({ ...r, person_id: 100 - r.person_id, person_name: `Alias ${r.person_id}` }));
    const result = assign(renamed);
    for (const pick of baseline) {
      const sameHistory = result.find((r) => r.id === 100 - pick.id);
      assert.equal(sameHistory.slot.id, pick.slot.id);
      near(sameHistory.score, pick.score, 1e-9, pick.slot.id);
    }
  });

  test('la referencia cambia con los filtros y absorbe muestras pequeñas y extremos', () => {
    const rows = synthetic('defender');
    const scores = (sample) => C.lineupData(sample).per.get(2).lines.get('defender');
    const full = scores(rows);
    const recent = scores(rows.filter((row) => row.match_id > 9));
    assert.ok(Math.abs(recent.profile) < Math.abs(full.profile));
    const alone = scores(rows.filter((row) => row.person_id === 2));
    assert.equal(alone.profile, 0);
    const subtle = scores(rows.map((r, i) => (i === 0 ? { ...r, passes_made: r.passes_made - 1 } : r)));
    assert.ok(Math.abs(subtle.score - full.score) < 0.15);
    const extreme = scores(rows.map((r, i) => (i === 0 ? { ...r, interceptions_exp: 1e9 } : { ...r, interceptions_exp: 0 })));
    assert.ok(Number.isFinite(extreme.score));
    assert.ok(extreme.detail.cb.every((d) => Math.abs(d.z) <= 2));
    const withNew = [...rows, ...synthetic('goalkeeper', 3).map((r) => ({ ...r, person_id: r.person_id + 2, match_id: r.match_id + 30 }))];
    assert.ok(C.lineupData(withNew).per.get(3).lines.get('goalkeeper').detail.gk.length > 0);
    assert.ok(!C.lineupData(rows).per.has(3));
  });

  test('con perfiles casi empatados, predominan las tareas principales del puesto', () => {
    const wing = C.LINEUP_SLOTS.find((slot) => slot.id === 'wing');
    const st = C.LINEUP_SLOTS.find((slot) => slot.id === 'st');
    const forward = {
      fit: { wing: 0.11, st: 0.1 },
      detail: {
        wing: [{ mt: { key: 'cross_pct' }, z: -0.9 }],
        st: [{ mt: { key: 'conv' }, z: 0.9 }],
      },
    };
    assert.ok(C.lineupSlotFit(forward, st) > C.lineupSlotFit(forward, wing));
    forward.fit.wing = 1;
    assert.ok(C.lineupSlotFit(forward, wing) > C.lineupSlotFit(forward, st));
  });

  const evidenceRows = (matches = 110, effect = () => 1) => {
    let seed = 23;
    const noise = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: matches }, (_, i) => {
      const x = Math.floor(noise() * 8);
      const goals = Math.round(30 + x * effect(i) + noise() * 3);
      const sk = Math.round(1400 + noise() * 300);
      const ts = 2 + Math.floor(noise() * 4);
      const oh = 2 + Math.floor(noise() * 5);
      return [1, 2, 3].map((id) => ({
        person_id: id,
        match_id: i,
        position: 'midfielder',
        seconds_played: 5400,
        played_at: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
        interceptions_exp: x + id,
        in_position_exp: 100 - 8 * x,
        out_of_position_exp: 8 * x,
        goals_for: goals,
        goals_against: 10,
        opponent_skill_rating: sk,
        club_skill_rating: 1550,
        team_size: ts,
        opponent_humans: oh,
        goals: 1,
      }));
    }).flat();
  };

  test('4-3-3 (2) conserva los puestos y puntajes de delanteros y medios con pesos ajustados', () => {
    const mids = evidenceRows().map((row) => ({ ...row, rating: 7 + row.person_id / 10 }));
    const forwards = mids.map((row) => ({
      ...row,
      position: 'forward',
      person_id: row.person_id + 3,
      goals: row.person_id,
      shots: row.person_id + 4,
      crosses_ok_exp: 5 - row.person_id,
      crosses_failed_exp: row.person_id,
    }));
    const { per, evidence } = C.lineupData([...mids, ...forwards]);
    const picks = C.suggestLineup([...per.keys()], per, C.DEFAULT_FORMATION);
    // Resultados de la versión 0.79.1 con estas mismas filas inventadas. Los puestos son
    // idénticos; los puntajes y pesos ajustados cambian apenas porque el umbral de evidencia
    // cuenta ahora también las pruebas de los perfiles nuevos (más pruebas, umbral más alto).
    const expected = [
      [1, 'cm', 98.15014434461041],
      [2, 'cm', 99.20544784229541],
      [3, 'cdm', 101.19811140359707],
      [4, 'wing', 100.6376875314893],
      [5, 'wing', 99.37583424517892],
      [6, 'st', 103.5295347010029],
    ];
    for (const [id, profile, score] of expected) {
      const pick = picks.find((p) => p.id === id);
      assert.equal(pick.slot.id, profile);
      near(per.get(id).lines.get(pick.slot.line).score, score, 1e-3, profile);
    }
    near(evidence.get('midfielder|int90').factor, 1.1407721217634352, 1e-3, 'ajuste histórico');
    near(evidence.get('midfielder|oop_pct').factor, 0.8592278782365648, 1e-3, 'ajuste histórico inverso');
    assert.ok(evidence.get('midfielder|int90').factor < 1.1407721217634352, 'umbral más exigente con más pruebas');
    assert.ok(evidence.has('midfielder|ontarget'));
    assert.ok(evidence.has('defender|cross_pct'));
  });

  test('el ajuste es gradual, acotado y preserva el sentido aun con evidencia contraria', () => {
    const rows = evidenceRows();
    const evidence = C.lineupEvidence(rows);
    const favorable = evidence.get('midfielder|int90');
    const opposed = evidence.get('midfielder|oop_pct');
    assert.ok(favorable.factor > 1 && favorable.factor < 1.2);
    assert.equal(favorable.matches, 110);
    assert.ok(opposed.factor < 1 && opposed.factor > 0.8 && opposed.contra && opposed.mt.low);
    assert.equal(evidence.get('midfielder|goals90').status, 'marcador');
    const repeated = C.lineupEvidence([...rows, ...rows]).get('midfielder|int90');
    near(repeated.factor, favorable.factor, 1e-12, 'duplicar el partido no aumenta el respaldo');
    assert.equal(repeated.matches, favorable.matches);
    const large = C.lineupEvidence(evidenceRows(600));
    assert.ok(large.get('midfielder|int90').factor > favorable.factor);
    assert.ok(large.get('midfielder|int90').factor < 1.2);
    assert.ok(large.get('midfielder|oop_pct').factor > 0.8);
    const changed = C.lineupEvidence(rows.slice(3)).get('midfielder|int90');
    assert.ok(Math.abs(favorable.factor - changed.factor) < 0.05);
  });

  test('pocos partidos, jugadores, controles o signos discordantes conservan los pesos base', () => {
    for (const rows of [evidenceRows().slice(0, 90), evidenceRows().filter((r) => r.person_id === 1), evidenceRows().map((r) => ({ ...r, opponent_skill_rating: null })), evidenceRows(110, () => 0)]) {
      const e = C.lineupEvidence(rows);
      assert.equal(e.get('midfielder|int90').factor, 1);
      assert.equal(e.get('midfielder|oop_pct').contra, false);
    }
  });

  test('una asociación global fuerte no activa pesos si el signo cambia entre mitades', () => {
    const e = C.lineupEvidence(evidenceRows(220, (i) => (i < 110 ? 5 : -1))).get('midfielder|int90');
    assert.ok(e.b / e.se > 5, 'la asociación global supera el umbral');
    assert.equal(e.status, 'sin_respaldo');
    assert.equal(e.factor, 1);
  });
});

describe('filtros en la imagen de Compartir', () => {
  const ALL = ['leagueMatch', 'playoffMatch', 'friendlyMatch'];
  test('fechas: sin filtro, temporada, rango y últimos N', () => {
    assert.equal(C.datesFilterLabel({ lastN: null, seasonNo: null, from: '', to: '' }), null);
    assert.equal(C.datesFilterLabel({ lastN: 10, seasonNo: 2, from: '', to: '' }), 'Últimos 10 · Temporada 2');
    const range = C.datesFilterLabel({ lastN: null, seasonNo: null, from: '2026-11-03', to: '' });
    assert.match(range, /^3 .+ – hoy$/);
    assert.match(C.datesFilterLabel({ lastN: null, seasonNo: null, from: '', to: '2026-11-03' }), /^… – 3 /);
  });
  test('sin filtros dice que se usan todos los datos', () => {
    assert.deepEqual(C.shareFilterChips({ types: ALL, dates: null, minMatches: 1, excludeIncomplete: false }), ['Todos los tipos de partido', 'Todas las fechas']);
  });
  test('nombra los tipos en orden fijo y suma una pastilla por cada opción que cambia los datos', () => {
    assert.deepEqual(C.shareFilterChips({ types: ['friendlyMatch', 'leagueMatch'], dates: 'Temporada 3', minMatches: 5, excludeIncomplete: true }), [
      'Liga, Amistoso',
      'Temporada 3',
      'Tablas con mín. 5 partidos',
      'Sin partidos abandonados',
    ]);
    assert.deepEqual(C.shareFilterChips({ types: [], dates: null, minMatches: 1, excludeIncomplete: false }), ['Ningún tipo de partido', 'Todas las fechas']);
  });
});

describe('Comparar puntos por criterio en una posición', () => {
  test('cuenta encuentros distintos, conserva el mínimo general y no altera el ranking', () => {
    const original = C.computeBest();
    const options = { position: 'midfielder' };
    const filtered = C.computeBest(fx.ranking, fx.timeline, options);
    assert.equal(filtered.min, original.min);
    assert.ok(filtered.rows.length >= 2);
    for (const player of [...filtered.rows.map((r) => r.p), ...filtered.others]) {
      const ids = new Set(fx.timeline.filter((t) => t.person_id === player.person_id && t.position === options.position).map((t) => t.match_id));
      assert.equal(player.matches, ids.size);
      assert.equal(
        filtered.rows.some((r) => r.p.person_id === player.person_id),
        ids.size >= original.min,
      );
    }
    for (const r of filtered.rows)
      near(
        r.total,
        r.parts.reduce((n, c) => n + (c.points ?? 0), 0),
        1e-9,
        'total de criterios',
      );
    assert.deepEqual(C.computeBest(), original);
  });
  test('Impacto excluye partidos previos al debut y distancias de 20, crece sin salto y tiene tope', () => {
    const run = (pattern) => {
      const timeline = Array.from(pattern, (key, i) =>
        [2, key === 'A' ? 1 : 3].map((id) => ({
          ...fx.timeline[0],
          played_at: new Date(1700000000000 + i * 60000).toISOString(),
          match_id: String(i),
          person_id: id,
          team_size: key === 'X' ? 3 : 2,
          incomplete: false,
          match_type: 'leagueMatch',
          outcome: key === 'A' ? 'win' : 'loss',
        })),
      )
        .flat()
        .reverse();
      const r = C.computeBest(rankingOf(timeline), timeline).rows.find((r) => r.p.person_id === 1);
      const part = r.parts.find((x) => x.c.key === 'impact');
      return [r.impactN, part.weight, part.points];
    };
    assert.deepEqual(run('BBBBB' + 'A'.repeat(10)), [0, 0, null]);
    assert.deepEqual(run('A'.repeat(10) + 'X'.repeat(19) + 'B'), [0, 0, null]);
    const [n, w, points] = run('A'.repeat(10) + 'B');
    assert.equal(n, 19 / 20);
    near(w, (5 * n) / 15, 1e-9, 'peso parcial');
    assert.ok(points > 0);
    assert.equal(run('AB'.repeat(40))[1], 5);
  });
  test('jugar en otro puesto no cuenta como ausencia para Impacto', () => {
    const sample = fx.timeline[0];
    const timeline = Array.from({ length: 20 }, (_, i) =>
      [1, 2].map((id) => ({
        ...sample,
        person_id: id,
        match_id: String(i),
        position: id === 1 && i >= 10 ? 'forward' : 'midfielder',
        team_size: 2,
        incomplete: false,
        match_type: 'leagueMatch',
        outcome: i < 10 ? 'win' : 'loss',
      })),
    ).flat();
    const result = C.computeBest(rankingOf(timeline), timeline, { position: 'midfielder' });
    const first = result.rows.find((r) => r.p.person_id === 1);
    assert.equal(first.p.matches, 10);
    assert.equal(first.impactWithout, 0);
    assert.equal(first.parts.find((x) => x.c.key === 'impact').points, null);
    const empty = C.computeBest(rankingOf(timeline), timeline, { position: 'defender' });
    assert.equal(empty.rows.length, 0);
    assert.ok(empty.others.every((p) => p.matches === 0));
  });
});

test('Compañeros separa partidos previos al debut y cuenta ausencias comunes solo desde ambos debuts', () => {
  const games = ['C', 'A', 'AB', 'C', 'C', 'C', 'C', 'C', 'B', 'AB', 'AB', 'AB']
    .map((ids, i) => ({ at: String(i).padStart(2, '0'), people: new Map([...ids].map((id) => [id, true])), outcome: i === 0 ? 'win' : 'loss', gf: i === 0 ? 7 : 0, ga: 1 }))
    .reverse();
  const people = ['A', 'B'].map((person_id) => ({ person_id, person_name: person_id, matches: 5 }));
  const [a, b] = C.teammateResults(games, people, true);
  assert.equal(a.b.n, 6);
  assert.equal(a.b.gf, 0);
  assert.equal(b.b.n, 5);
  assert.deepEqual(a.overlaps, [{ name: 'B', n: 5, total: 6 }]);
  const [full] = C.teammateResults(games, people, false);
  assert.equal(full.b.n, 7);
  assert.equal(full.b.gf, 1);
  assert.deepEqual(full.overlaps, a.overlaps);
  assert.deepEqual(
    C.teammateResults(
      games.filter((m) => m.at !== '04'),
      people,
      true,
    )[0].overlaps,
    [],
  );
});

test('partidos sin guardar: suma las cuentas de cada persona y omite a quien no le falta ninguno', () => {
  const rows = [
    { person_id: 1, diff_games: -2 },
    { person_id: 1, diff_games: -1 },
    { person_id: 1, diff_games: 4 },
    { person_id: 2, diff_games: 0, diff_goals: -1 },
    { person_id: 3, diff_games: null },
    { person_id: null, diff_games: -5 },
  ];
  assert.deepEqual([...C.missingGamesByPerson(rows)], [[1, 3]]);
  assert.equal(C.missingGamesByPerson(null).size, 0);
});
