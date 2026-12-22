import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FORMATION, FORMATIONS } from '../calc.js';
import { FACILITIES, REPUTATION_BUDGETS } from '../facilities.js';
import { coverage, defensivePlan, facilityPlan, formationTradeoffs, humanGaps, reinforces } from '../team-plan.js';

const placed = [
  { personId: 1, position: 'midfielder', profile: 'cm' },
  { personId: 2, position: 'midfielder', profile: 'cdm' },
  { personId: 3, position: 'forward', profile: 'st' },
];
const cover = coverage(DEFAULT_FORMATION, placed);

test('la cobertura cuenta los puestos de la IA en cada línea', () => {
  assert.deepEqual([cover.GK.ai, cover.DEF.ai, cover.MID.ai, cover.FWD.ai], [1, 4, 1, 2]);
  assert.deepEqual([cover.MID.aiProfiles, cover.FWD.aiProfiles], [['cm'], ['wing', 'wing']]);
});

test('ninguna combinación pasa del presupuesto ni repite una instalación', () => {
  for (const formation of FORMATIONS)
    for (const budget of REPUTATION_BUDGETS) {
      const { picks, spent } = facilityPlan(coverage(formation, placed), [], budget);
      assert.ok(spent <= budget && spent === picks.reduce((a, o) => a + o.cost, 0));
      assert.equal(new Set(picks.map((o) => o.f)).size, picks.length);
      assert.ok(picks.length && picks.every((o) => o.f.line));
    }
});

test('no se mejora a la IA de una línea que ocupan los humanos', () => {
  const full = { ...cover, DEF: { cap: 4, humans: 4, ai: 0, aiProfiles: [], humanProfiles: ['fb', 'cb', 'cb', 'fb'] } };
  assert.ok(facilityPlan(full, [], 2500000).picks.every((o) => o.f.line !== 'DEF'));
  assert.equal(FACILITIES.length, 75);
});

test('un dato flojo de los humanos agrega instalaciones para ellos', () => {
  const row = (person_id, passes_made) => ({ person_id, position: 'midfielder', passes_made, pass_attempts: 20, seconds_played: 5400 });
  const mine = Array.from({ length: 20 }, (_, i) => row(1, 11 + (i % 3)));
  const theirs = Array.from({ length: 20 }, (_, i) => row(9, 16 + (i % 3)));
  const gaps = humanGaps(mine, theirs, placed);
  assert.deepEqual(
    gaps.map((g) => [g.key, g.weak]),
    [['pass', true]],
  );
  assert.ok(facilityPlan(cover, gaps, 1500000).picks.some((o) => !o.f.line && o.gap.key === 'pass'));
  assert.equal(
    humanGaps(
      theirs.map((t) => ({ ...t, person_id: 1 })),
      mine,
      placed,
    )[0].weak,
    false,
  );
});

const rows = (person_id, over = {}) =>
  Array.from({ length: 20 }, (_, i) => ({
    person_id,
    position: 'midfielder',
    seconds_played: 5400,
    possession_won_def_exp: 1,
    possession_won_mid_exp: 2 + (i % 2),
    possession_won_att_exp: 1,
    pass_attempts: 20,
    box_shots_on_exp: 1 + (i % 2),
    box_shots_off_exp: 1,
    outside_shots_on_exp: 1,
    outside_shots_off_exp: 1,
    through_passes_exp: 3 + (i % 2),
    ...over,
  }));
const byId = (id) => FORMATIONS.find((f) => f.id === id);
const lineOf = (mine, theirs, formation = DEFAULT_FORMATION) => defensivePlan(formation, mine, theirs, placed).line;

test('sin diferencias con los rivales, la línea depende solo de la formación', () => {
  assert.equal(lineOf(rows(1), rows(9)), 45);
  assert.equal(lineOf(rows(1), rows(9), byId('4-3-3-flat')), 40);
  assert.equal(lineOf(rows(1), rows(9), byId('5-3-2-holding')), 40);
  assert.equal(lineOf(rows(1), rows(9), byId('5-2-3')), 35);
  assert.equal(lineOf([], []), 45);
});

test('los datos informan, pero no mueven la línea', () => {
  for (const mine of [{ possession_won_mid_exp: 9 }, { possession_won_mid_exp: 0 }, { possession_won_def_exp: 9 }]) assert.equal(lineOf(rows(1, mine), rows(9)), 45);
  assert.equal(lineOf(rows(1), rows(9, { through_passes_exp: 8, box_shots_on_exp: 8 })), 45);
  assert.deepEqual(
    defensivePlan(DEFAULT_FORMATION, rows(1), rows(9), placed).factors.map((f) => f.key),
    ['recovery', 'box', 'through'],
  );
});

test('sin recuperaciones por zona, la línea no usa las totales', () => {
  const plan = defensivePlan(DEFAULT_FORMATION, rows(1, { possession_won_mid_exp: null, possession_won_exp: 9 }), rows(9), placed);
  assert.deepEqual([plan.line, plan.factors.map((f) => f.key)], [45, ['box', 'through']]);
});

test('solo cuentan los elegidos y los rivales de partidos completos', () => {
  const day = (list, played_at, extra = {}) => list.map((r) => ({ ...r, played_at, ...extra }));
  const mine = [...day(rows(1), 'a'), ...day(rows(1), 'b', { incomplete: true }), ...day(rows(7, { possession_won_mid_exp: 30 }), 'a')];
  const theirs = [...day(rows(9), 'a'), ...day(rows(9, { possession_won_mid_exp: 30 }), 'b')];
  const { own, ref } = defensivePlan(DEFAULT_FORMATION, mine, theirs, placed).factors[0].data;
  assert.deepEqual([own, ref], [3.5, 3.5]);
});

test('el enfoque y los cambios salen de la altura', () => {
  const low = defensivePlan(byId('5-2-3'), rows(1), rows(9), placed);
  assert.deepEqual([low.line, low.approach, low.changes.map((x) => x.line)], [35, 'Balanced', [30, 40]]);
});

test('el puesto que cubre la IA cambia el valor de cada instalación', () => {
  const picks = (id) => facilityPlan(coverage(byId(id), [{ personId: 1, position: 'midfielder', profile: 'cm' }]), [], 2500000, 45).picks.map((o) => o.f.name);
  assert.notDeepEqual(picks('4-3-3-holding'), picks('5-4-1-flat'));
});

test('cada formación tiene uno o dos puntos a favor y en contra, sin contradecirse', () => {
  for (const formation of FORMATIONS) {
    const { pros, cons } = formationTradeoffs(formation);
    for (const list of [pros, cons]) assert.ok(list.length >= 1 && list.length <= 2 && list.every((text) => !text.includes('undefined')), formation.id);
    assert.ok(!(pros.join().includes('se presiona mejor') && cons.join().includes('menos gente para presionar')), formation.id);
    const pivot = formation.slots.some((s) => s.profile === 'cdm');
    assert.equal(
      cons.some((text) => text.startsWith('Sin pivote')),
      !pivot,
      formation.id,
    );
    if (formation.defenders === 5) assert.ok(pros[0].includes('cinco defensas') && cons.some((text) => text.startsWith('Con cinco atrás')), formation.id);
  }
});

test('lo que se gana y se arriesga depende de si la línea baja', () => {
  const plan = (id) => defensivePlan(byId(id), rows(1), rows(9), placed).tradeoffs;
  assert.match(plan('4-3-3-flat').gain, /Cuida la espalda/);
  assert.notDeepEqual(plan('4-3-3-flat'), plan('4-3-3-holding'));
});

test('la altura cambia qué instalaciones conviene poner a la defensa de la IA', () => {
  const boosts = (line, attr) =>
    REPUTATION_BUDGETS.reduce((a, budget) => {
      const { picks, spent } = facilityPlan(cover, [], budget, line);
      assert.ok(spent <= budget);
      return a + picks.filter((o) => o.f.line === 'DEF').reduce((b, o) => b + (o.boosts[attr] ?? 0), 0);
    }, 0);
  assert.ok(boosts(40, 'headingAcc') > boosts(45, 'headingAcc'));
  assert.ok(facilityPlan(cover, [], 1000000, 45).picks.every((o) => !o.fitsLine));
});

test('solo se dice que un dato se refuerza si una instalación elegida para los humanos lo mejora', () => {
  const gap = { attrs: ['shortPass', 'vision'] };
  assert.equal(reinforces([{ f: { line: null }, boosts: { shortPass: 2, stamina: 2 } }], gap), true);
  assert.equal(
    reinforces(
      [
        { f: { line: 'MID' }, boosts: { shortPass: 3 } },
        { f: { line: null }, boosts: { finishing: 2 } },
      ],
      gap,
    ),
    false,
  );
  assert.equal(reinforces([], gap), false);
});
