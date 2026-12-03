// Pruebas de los cálculos del dashboard (calc.js) con datos inventados (fixture.mjs).
// Correr: npm run test:dashboard (en la raíz). Con UPDATE_GOLDEN=1 se regenera golden-best.json:
// hacerlo SOLO cuando la fórmula cambió a propósito (con la aprobación del dueño).
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../calc.js';
import { makeFixture, rankingOf, rng, RATING_PER_HUMAN, RATING_PER_100_SKILL } from './fixture.mjs';

const GOLDEN = new URL('./golden-best.json', import.meta.url);
let fx;
beforeEach(() => {
  fx = makeFixture();
  C.setState({ timeline: fx.timeline, ranking: fx.ranking, levels: new Map(), members: [] });
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} no está a ±${tol} de ${b}`);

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
    for (const x of d) assert.ok(x.n >= C.BALL_MIN && x.retention > 0 && x.danger > 0 && x.touches90 > 0);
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
  test('ballOutcome necesita 15+ partidos por tercio', () => {
    const o = C.ballOutcome(fx.timeline, 'danger');
    assert.ok(o && o.nLo >= 15 && o.nHi >= 15);
    assert.equal(C.ballOutcome(fx.timeline.slice(0, 20), 'danger'), null);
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
  test('mismo resultado que el guardado (cambiar la fórmula exige actualizar golden-best.json)', () => {
    const got = Object.fromEntries(C.computeBest(fx.ranking, fx.timeline).rows.map((r) => [r.p.person_name, Math.round(r.total * 10) / 10]));
    if (process.env.UPDATE_GOLDEN) fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 2) + '\n');
    const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
    assert.deepEqual(got, want, 'La fórmula da otros puntajes. Si el cambio es a propósito y aprobado, corre UPDATE_GOLDEN=1 npm run test:dashboard.');
  });
});

describe('Ayudas', () => {
  test('nombres de arquetipos y familias', () => {
    assert.equal(typeof C.archetypeName(11), 'string');
    assert.ok(['attack', 'balanced', 'defense'].includes(C.archFamily(11)) || C.archFamily(11));
    assert.equal(C.archFamily(null), C.archFamily(999), 'desconocido = equilibrado');
  });
  test('confianza por personas: más personas, más cerca de 1', () => {
    assert.ok(C.peerTrust(20, 1) < C.peerTrust(20, 4));
    assert.ok(C.peerTrust(20, 4) <= 1);
  });
});

test('la cabecera muestra el seguimiento de la temporada abierta y respeta el filtro', () => {
  assert.equal(C.seasonHeaderText(null, 2, true, 'posible_transicion', false), 'Temporada 2 terminó · esperando datos de la siguiente');
  assert.equal(C.seasonHeaderText(2, 2, true, 'posible_transicion', false), 'Temporada 2 terminó · esperando datos de la siguiente');
  assert.equal(C.seasonHeaderText(null, 3, true, 'reinicio_confirmado', true), 'Temporada 3 · sin partidos todavía');
  assert.equal(C.seasonHeaderText(null, 3, true, 'activa', false), 'Temporada 3');
  assert.equal(C.seasonHeaderText(1, 2, true, 'posible_transicion', true), 'Temporada 1');
  assert.equal(C.seasonHeaderText(null, 2, false, 'activa', true), 'Temporada 2');
  assert.equal(C.seasonHeaderText(null, 2, true, 'ea_no_disponible', false), 'Temporada 2 · EA no responde');
  assert.equal(C.seasonHeaderText(null, null, false, 'ea_no_disponible', true), 'EA no responde');
  assert.equal(C.seasonHeaderText(null, 3, true, null, true), 'Temporada 3');
  assert.equal(C.seasonHeaderText(null, null, false, 'activa', false), null);
});
