import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FORMATION, FORMATIONS, LINEUP_SLOTS, lineupSlotAlternative, lineupSlotFit, suggestLineup } from '../calc.js';

test('el catálogo tiene 29 formaciones válidas con 11 lugares y cupos derivados', () => {
  assert.equal(FORMATIONS.length, 29);
  assert.equal(new Set(FORMATIONS.map((f) => f.id)).size, 29);
  assert.deepEqual(
    FORMATIONS.filter((f) => f.alt),
    [DEFAULT_FORMATION],
  );
  assert.equal(DEFAULT_FORMATION.alt, '4-3-3 (2)');
  assert.equal(DEFAULT_FORMATION.name, '4-3-3 Holding');
  for (const formation of FORMATIONS) {
    const { id, slots, profiles, lines, defenders } = formation;
    assert.equal(slots.length, 11, id);
    assert.equal(slots.filter((slot) => slot.profile === 'gk').length, 1, id);
    assert.equal(new Set(slots.map(({ x, y }) => `${x},${y}`)).size, 11, id);
    assert.ok(
      slots.every(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 100),
      id,
    );
    assert.ok(
      slots.every(({ profile }) => LINEUP_SLOTS.some((slot) => slot.id === profile)),
      id,
    );
    assert.equal(lines.find((line) => line.id === 'defender').cap, defenders, id);
    assert.ok([3, 4, 5].includes(defenders), id);
    assert.equal(
      lines.reduce((sum, line) => sum + line.cap, 0),
      11,
      id,
    );
    for (const profile of profiles) {
      assert.equal(profile.cap, slots.filter((slot) => slot.profile === profile.id).length, id);
    }
    for (const line of lines) {
      assert.equal(
        line.cap,
        profiles.filter((profile) => profile.line === line.id).reduce((sum, profile) => sum + profile.cap, 0),
        id,
      );
    }
  }
  assert.deepEqual(
    FORMATIONS.reduce((counts, f) => ({ ...counts, [f.defenders]: (counts[f.defenders] ?? 0) + 1 }), {}),
    { 3: 5, 4: 20, 5: 4 },
  );
});

function assignMids(formationId, fits) {
  const formation = FORMATIONS.find((f) => f.id === formationId);
  const per = new Map(fits.map((fit, id) => [id, { lines: new Map([['midfielder', { fit, n: 10, lineScore: 100, peersTrust: 1 }]]) }]));
  return suggestLineup([...per.keys()], per, formation).map((pick) => pick.slot?.id);
}

test('4-2-3-1 Narrow admite tres mediapuntas y dos pivotes', () => {
  const narrow = '4-2-3-1-narrow';
  const attack = { cam: 1, cdm: 0 };
  const holding = { cam: 0, cdm: 1 };
  assert.deepEqual(assignMids(narrow, [attack, attack, attack, holding, holding]), ['cam', 'cam', 'cam', 'cdm', 'cdm']);
  assert.deepEqual(assignMids(narrow, [attack, attack]), ['cam', 'cam']);
});

test('4-1-2-1-2 Wide reparte solo por encaje, sin prioridad para los cupos únicos', () => {
  const wide = '4-1-2-1-2-wide';
  const fits = [
    { wm: 1.5, cam: 0.8, cdm: -0.4 },
    { wm: 1.5, cam: -0.4, cdm: 0.8 },
    { wm: 1.9, cam: -0.9, cdm: -0.9 },
    { wm: 1.7, cam: -0.9, cdm: -0.9 },
    { wm: -1.9, cam: -1.9, cdm: -1.9 },
  ];
  assert.deepEqual(assignMids(wide, fits.slice(0, 1)), ['wm']);
  // Los dos encajan mejor de volante: van ahí y la IA cubre MCO y MCD.
  assert.deepEqual(assignMids(wide, fits.slice(0, 2)), ['wm', 'wm']);
  assert.deepEqual(assignMids(wide, fits), ['cam', 'cdm', 'wm', 'wm', undefined]);
});

test('el encaje y el núcleo se comparan con la mejor alternativa disponible de la misma línea', () => {
  const { profiles } = FORMATIONS.find((f) => f.id === '4-1-2-1-2-wide');
  const cam = profiles.find((p) => p.id === 'cam');
  const acc = {
    fit: { cam: 0.25, cdm: -0.2, wm: 0.3, cm: 1.5, st: 2 },
    detail: {
      cam: [{ mt: { key: 'thr90' }, z: 1.8 }],
      wm: [{ mt: { key: 'cross_pct' }, z: -1.8 }],
      cdm: [{ mt: { key: 'tk_pct' }, z: 0.9 }],
    },
  };
  assert.equal(lineupSlotAlternative(acc, cam, profiles).id, 'wm');
  assert.ok(Math.abs(lineupSlotFit(acc, cam, profiles) - 0.211) < 1e-12);
  acc.fit.cdm = acc.fit.wm;
  assert.equal(lineupSlotAlternative(acc, cam, profiles).id, 'cdm');
  assert.ok(Math.abs(lineupSlotFit(acc, cam, profiles) - 0.049) < 1e-12);
  const gk = profiles.find((p) => p.id === 'gk');
  assert.equal(lineupSlotFit({ fit: { gk: 0.8 } }, gk, profiles), 0.8);
});

test('un desempate que apenas invierte el encaje conserva el mejor puesto inicial', () => {
  const formation = FORMATIONS.find((f) => f.id === '4-2-3-1-wide');
  const profiles = formation.profiles.filter((slot) => slot.line === 'midfielder');
  const pivote = profiles.find((slot) => slot.id === 'cdm');
  const volante = profiles.find((slot) => slot.id === 'wm');
  const acc = {
    fit: { cdm: -0.45, wm: -0.47, cam: -0.7 },
    detail: { wm: [{ mt: { key: 'cross_pct' }, z: 0.014 }] },
    n: 10,
    lineScore: 100,
    peersTrust: 1,
  };
  const per = new Map([[1, { lines: new Map([['midfielder', acc]]) }]]);
  assert.ok(lineupSlotFit(acc, pivote, profiles) > lineupSlotFit(acc, volante, profiles));
  assert.equal(suggestLineup([1], per, formation)[0].slot.id, 'cdm');

  // Si hay competencia, una diferencia clara sigue pesando en el reparto.
  acc.detail.wm[0].z = 0.5;
  assert.ok(lineupSlotFit(acc, volante, profiles) > lineupSlotFit(acc, pivote, profiles));
});

test('respeta un puesto elegido y limita las reservas a los cupos de la formación', () => {
  const formation = FORMATIONS.find((item) => item.id === '4-3-3-holding');
  const fits = [
    { cm: 0.1, cdm: 1 },
    { cm: 0.5, cdm: 0 },
  ];
  const per = new Map(fits.map((fit, id) => [id, { lines: new Map([['midfielder', { fit, n: 10, lineScore: 100, peersTrust: 1 }]]) }]));
  const slots = (choices) => Object.fromEntries(suggestLineup([0, 1], per, formation, choices).map(({ id, slot }) => [id, slot?.id]));
  assert.deepEqual(slots(), { 0: 'cdm', 1: 'cm' });
  assert.deepEqual(slots(new Map([[0, 'cm']])), { 0: 'cm', 1: 'cm' });
  assert.deepEqual(
    slots(
      new Map([
        [0, 'cdm'],
        [1, 'cdm'],
      ]),
    ),
    { 0: 'cdm', 1: 'cm' },
  );
});

test('Automático conserva el mejor encaje parecido si el puesto está libre', () => {
  const player = { fit: { cm: 0.5, cdm: 0.49 }, detail: { cdm: [{ mt: { key: 'tk_pct' }, z: 0.6 }] }, n: 10, lineScore: 100, peersTrust: 1 };
  const per = new Map([0, 1, 2].map((id) => [id, { lines: new Map([['midfielder', player]]) }]));
  const holding = FORMATIONS.find((f) => f.id === '4-3-3-holding');
  const defend = FORMATIONS.find((f) => f.id === '4-3-3-defend');
  const slots = (ids, formation, choices) => Object.fromEntries(suggestLineup(ids, per, formation, choices).map(({ id, slot }) => [id, slot?.id]));

  assert.deepEqual(slots([0], holding), { 0: 'cm' });
  assert.deepEqual(slots([0], holding, new Map([[0, 'cdm']])), { 0: 'cdm' });
  assert.deepEqual(
    slots(
      [0, 1, 2],
      holding,
      new Map([
        [1, 'cm'],
        [2, 'cm'],
      ]),
    ),
    { 0: 'cdm', 1: 'cm', 2: 'cm' },
  );
  assert.deepEqual(slots([0, 1], defend), { 0: 'cdm', 1: 'cdm' });
});
