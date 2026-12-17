import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FORMATION, FORMATIONS, LINEUP_SLOTS, lineupData, lineupFormationFits, lineupSlotAlternative, lineupSlotFit, lineupWithChoices, suggestLineup } from '../calc.js';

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
    const wingbacks = slots.filter((slot) => slot.profile === 'wb');
    assert.equal(wingbacks.length, defenders === 3 ? 2 : 0, id);
    assert.equal(lines.find((line) => line.id === 'defender').cap, defenders + wingbacks.length, id);
    if (wingbacks.length) {
      assert.ok(wingbacks[0].x < 20 && wingbacks[1].x > 80, id);
      assert.ok(
        wingbacks.every((slot) => slot.y < slots.find((spot) => spot.profile === 'cb').y),
        id,
      );
      assert.equal(
        profiles.some(({ id }) => id === 'wm'),
        false,
        id,
      );
    }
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

test('3-1-4-2 distingue al pivote, al central y al carrilero por sus actuaciones', () => {
  const formation = FORMATIONS.find((item) => item.id === '3-1-4-2');
  const rows = [
    { person_id: 0, position: 'midfielder', tackles_made: 5, tackle_attempts: 6, interceptions_exp: 6, passes_made: 15, pass_attempts: 20, forward_passes_ok_exp: 3, forward_passes_failed_exp: 4 },
    { person_id: 1, position: 'midfielder', tackles_made: 1, tackle_attempts: 4, interceptions_exp: 0, passes_made: 35, pass_attempts: 40, forward_passes_ok_exp: 18, forward_passes_failed_exp: 3 },
    { person_id: 2, position: 'defender', tackles_made: 5, tackle_attempts: 6, aerial_won_def_exp: 5, interceptions_exp: 6, crosses_ok_exp: 0, crosses_failed_exp: 0 },
    { person_id: 3, position: 'defender', tackles_made: 3, tackle_attempts: 5, aerial_won_def_exp: 0, interceptions_exp: 2, crosses_ok_exp: 4, crosses_failed_exp: 2, beats_exp: 3 },
  ];
  const timeline = Array.from({ length: 10 }, (_, match_id) =>
    rows.map((row) => ({ match_id, seconds_played: 5400, rating: 8, crosses_ok_exp: 0, crosses_failed_exp: 0, beats_exp: 0, ...row })),
  ).flat();
  const { per } = lineupData(timeline);
  const picks = suggestLineup([...per.keys()], per, formation);
  assert.deepEqual(Object.fromEntries(picks.map(({ id, slot }) => [id, slot?.id])), { 0: 'cdm', 1: 'cm', 2: 'cb', 3: 'wb' });
});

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

test('el arquetipo desempata puestos cercanos y cede ante una elección explícita o un encaje claro', () => {
  const formation = FORMATIONS.find((item) => item.id === '4-3-3-holding');
  const acc = { n: 5, lineScore: 100, peersTrust: 1, fit: { cm: 0.5, cdm: 0.495 } };
  const per = new Map([[1, { lines: new Map([['midfielder', acc]]) }]]);
  const planned = new Map([[1, '4']]);
  const slotFor = (choices, archetypes) => suggestLineup([1], per, formation, choices, archetypes)[0].slot.id;

  assert.equal(slotFor(), 'cm');
  assert.equal(slotFor(undefined, planned), 'cdm');
  assert.equal(slotFor(undefined, new Map([[1, '5']])), 'cm');
  assert.equal(slotFor(new Map([[1, 'cm']]), planned), 'cm');
  acc.fit.cdm = 0.1;
  assert.equal(slotFor(undefined, planned), 'cm');
});

test('el volante de banda requiere un encaje por fuera cuando hay datos de centros y desborde', () => {
  const formation = FORMATIONS.find((item) => item.id === '4-1-3-2');
  const midfielder = (fit, detail = {}) => ({ n: 10, lineScore: 100, peersTrust: 1, fit, detail });
  const defensive = midfielder(
    { cm: 0.2, cdm: 0.4, wm: 0.6 },
    {
      wm: [
        { mt: { key: 'cross_ok90' }, v: 0, z: -1 },
        { mt: { key: 'beats90' }, v: 1, z: -0.5 },
        { mt: { key: 'int90' }, v: 4, z: 2 },
      ],
    },
  );
  const per = new Map([
    [1, { lines: new Map([['midfielder', defensive]]) }],
    [2, { lines: new Map([['midfielder', { ...defensive, fit: { cm: 0.8, cdm: 0.1, wm: 0.4 } }]]) }],
    [3, { lines: new Map([['midfielder', midfielder({ cm: 0.8, cdm: 0.5, wm: 0.2 })]]) }],
  ]);
  const assignments = (choices) => Object.fromEntries(suggestLineup([...per.keys()], per, formation, choices).map(({ id, slot }) => [id, slot?.id]));
  assert.deepEqual(assignments(), { 1: 'cdm', 2: 'cm', 3: 'wm' });
  assert.deepEqual(assignments(new Map([[3, 'cm']])), { 1: 'cdm', 2: 'cm', 3: 'wm' });

  // Si se llenan los puestos interiores y tiene historial arriba, todavía puede entrar como delantero.
  per.get(1).lines.set('forward', { n: 10, lineScore: 95, peersTrust: 1, fit: { st: 0.5 } });
  per.set(4, { lines: new Map([['midfielder', { ...defensive, lineScore: 110 }]]) });
  assert.deepEqual(assignments(), { 1: 'st', 2: 'cm', 3: 'wm', 4: 'cdm' });
});

test('un delantero sin cupo ocupa un puesto ofensivo libre y conserva la asignación respaldada', () => {
  const forward = (lineScore) => ({ n: 10, lineScore, peersTrust: 1, fit: { st: 0.2 } });
  const per = new Map([
    [1, { lines: new Map([['forward', forward(105)]]) }],
    [2, { lines: new Map([['forward', forward(95)]]) }],
  ]);
  const result = (formationId) =>
    suggestLineup(
      [1, 2],
      per,
      FORMATIONS.find(({ id }) => id === formationId),
    );
  for (const [formationId, role] of [
    ['4-1-4-1', 'wm'],
    ['4-2-3-1-narrow', 'cam'],
  ]) {
    const picks = result(formationId);
    assert.equal(picks.find(({ id }) => id === 1).slot.id, 'st');
    const alternative = picks.find(({ id }) => id === 2);
    assert.equal(alternative.slot.id, role);
    assert.equal(alternative.fromAttack, true);
  }
  const attackers = result('4-1-3-2');
  assert.ok(attackers.every(({ slot, fromAttack }) => slot.id === 'st' && !fromAttack));
});

test('un Mago pasa a un puesto de creación libre si el encaje es parecido', () => {
  const formation = FORMATIONS.find(({ id }) => id === '4-1-3-2');
  const acc = { n: 38, lineScore: 100, peersTrust: 1, fit: { cm: 0.025, cdm: 0.108, wm: -0.03 } };
  const per = new Map([[1, { lines: new Map([['midfielder', acc]]) }]]);
  const slotFor = (archetypes, choices) => suggestLineup([1], per, formation, choices, archetypes)[0].slot.id;
  const mago = new Map([[1, '11']]);
  assert.equal(slotFor(), 'cdm');
  assert.equal(slotFor(mago), 'cm');
  assert.equal(slotFor(mago, new Map([[1, 'cdm']])), 'cdm');
  acc.fit.cdm = 0.4;
  assert.equal(slotFor(mago), 'cdm');
});

test('un delantero reubicado toma la mediapunta si un compañero puede bajar con encaje parecido', () => {
  const formation = FORMATIONS.find(({ id }) => id === '3-4-2-1');
  const player = (line, lineScore, fit) => ({ lines: new Map([[line, { n: 10, lineScore, peersTrust: 1, fit }]]) });
  const per = new Map([
    [1, player('forward', 110, { st: 0.3 })],
    [2, player('forward', 90, { st: 0.1 })],
    [3, player('midfielder', 100, { cam: 0.5, cm: 0.1 })],
    [4, player('midfielder', 100, { cam: 0.4, cm: 0.38 })],
    [5, player('midfielder', 100, { cam: 0.1, cm: 0.5 })],
  ]);
  const pick = (choices) => suggestLineup([1, 2, 3, 4, 5], per, formation, choices);
  assert.deepEqual(Object.fromEntries(pick().map(({ id, slot }) => [id, slot.id])), { 1: 'st', 2: 'cam', 3: 'cam', 4: 'cm', 5: 'cm' });
  assert.equal(pick().find(({ id }) => id === 2).swappedWith, 4);
  const reserved = pick(new Map([[4, 'cam']]));
  assert.equal(reserved.find(({ id }) => id === 2).slot.id, 'cm');
  assert.equal(reserved.find(({ id }) => id === 4).slot.id, 'cam');
});

test('un delantero sin banda compatible entra por dentro si un compañero puede ocupar la banda libre', () => {
  const formation = FORMATIONS.find(({ id }) => id === '4-4-1-1-midfield');
  const player = (line, lineScore, fit, detail = {}) => ({ lines: new Map([[line, { n: 10, lineScore, peersTrust: 1, fit, detail }]]) });
  const poorWidth = [
    { mt: { key: 'cross_ok90' }, v: 0, z: -1 },
    { mt: { key: 'beats90' }, v: 1, z: -0.5 },
  ];
  const per = new Map([
    [1, player('forward', 110, { st: 0.3 })],
    [2, player('forward', 90, { st: 0.1 }, { wing: poorWidth })],
    [3, player('midfielder', 100, { cam: 0.5, cm: 0.1, wm: 0.35 })],
    [4, player('midfielder', 100, { cam: 0.1, cm: 0.45, wm: 0.3 }, { wm: poorWidth })],
    [5, player('midfielder', 100, { cam: 0.1, cm: 0.5, wm: 0.05 })],
  ]);
  const pick = (choices) => suggestLineup([1, 2, 3, 4, 5], per, formation, choices);
  assert.deepEqual(Object.fromEntries(pick().map(({ id, slot }) => [id, slot.id])), { 1: 'st', 2: 'cam', 3: 'wm', 4: 'cm', 5: 'cm' });
  const alternative = pick().find(({ id }) => id === 2);
  assert.equal(alternative.fromAttack, true);
  assert.equal(alternative.swappedWith, 3);
  const reserved = pick(new Map([[3, 'cam']]));
  assert.equal(reserved.find(({ id }) => id === 2).slot, null);
  assert.equal(reserved.find(({ id }) => id === 3).slot.id, 'cam');
});

test('el reparto de líneas prefiere muestras respaldadas a un intercambio que solo favorecen muestras pequeñas', () => {
  const formation = FORMATIONS.find(({ id }) => id === '4-1-4-1');
  const data = (n, lineScore) => ({ n, lineScore, peersTrust: 1, fit: { st: 0, cm: 0, cdm: 0, wm: 0 } });
  const per = new Map([
    [
      1,
      {
        lines: new Map([
          ['forward', data(74, 100.5)],
          ['midfielder', data(5, 97.9)],
        ]),
      },
    ],
    [
      2,
      {
        lines: new Map([
          ['forward', data(4, 93.6)],
          ['midfielder', data(37, 87.2)],
        ]),
      },
    ],
    [3, { lines: new Map([['midfielder', data(63, 100.4)]]) }],
    [4, { lines: new Map([['midfielder', data(63, 106.7)]]) }],
  ]);
  const attack = () => suggestLineup([...per.keys()], per, formation).find(({ slot }) => slot?.line === 'forward').id;
  assert.equal(attack(), 1);
  assert.equal(suggestLineup([2], per, formation)[0].slot.line, 'midfielder');

  // Una línea alternativa puede imponerse con una muestra y un rendimiento suficientes.
  per.get(2).lines.set('forward', data(30, 103));
  assert.equal(attack(), 2);

  // Con poco historial, una línea alternativa sigue disponible para incluir al grupo si hace falta.
  const narrowAttack = FORMATIONS.find(({ id }) => id === '4-2-4');
  per.get(2).lines.set('forward', data(4, 93.6));
  assert.equal(suggestLineup([...per.keys()], per, narrowAttack).filter(({ slot }) => slot).length, 4);
});

test('un arquetipo manual limita todos los puestos de campo sin saltarse la evidencia de banda', () => {
  const player = (line, score, fit, detail = {}) => ({ lines: new Map([[line, { n: 12, lineScore: score, peersTrust: 1, fit, detail }]]) });
  const per = new Map([
    [1, player('forward', 110, { st: 0.3 })],
    [
      2,
      player(
        'midfielder',
        90,
        { cdm: 0.6, cm: 0.5, cam: 0.3, wm: 0.1 },
        {
          wm: [
            { mt: { key: 'cross_ok90' }, v: 0, z: -1 },
            { mt: { key: 'beats90' }, v: 1, z: -0.5 },
          ],
        },
      ),
    ],
    [3, player('midfielder', 100, { cdm: 0.6, cm: 0.5, cam: 0.2, wm: 0.1 })],
  ]);
  const playerTwo = (formationId, choices, planned) =>
    suggestLineup(
      [1, 2, 3],
      per,
      FORMATIONS.find(({ id }) => id === formationId),
      choices,
      undefined,
      planned,
    ).find(({ id }) => id === 2).slot?.id;
  const chispa = new Map([[2, '10']]);
  assert.equal(playerTwo('4-1-4-1', undefined, chispa), undefined);
  assert.equal(playerTwo('4-1-4-1', new Map([[2, 'wm']]), chispa), 'wm');
  assert.equal(playerTwo('3-4-2-1', new Map([[2, 'cm']]), chispa), 'cam');
  assert.ok(['cm', 'cdm'].includes(playerTwo('4-1-4-1')));
});

test('un puesto elegido a mano puede cambiar de línea sin arquetipo y reacomoda a los demás', () => {
  const formation = FORMATIONS.find(({ id }) => id === '4-3-3-holding');
  const data = (lineScore, fit) => ({ n: 20, lineScore, peersTrust: 1, fit });
  const forward = (score) => ['forward', data(score, { st: 0.5, wing: 0 })];
  const midfielder = (score) => ['midfielder', data(score, { cm: 0.5, cdm: 0 })];
  const per = new Map([
    [1, { lines: new Map([forward(110), midfielder(90)]) }],
    [2, { lines: new Map([forward(100)]) }],
    [3, { lines: new Map([midfielder(100)]) }],
  ]);
  const slots = (choices) => Object.fromEntries(suggestLineup([...per.keys()], per, formation, choices).map(({ id, slot }) => [id, slot?.id]));
  const automatic = slots();
  assert.ok(['st', 'wing'].includes(automatic[1]));
  assert.equal(slots(new Map([[1, 'cdm']]))[1], 'cdm');
  assert.equal(slots(new Map([[1, 'cdm']]))[2], 'st');
  assert.equal(slots(new Map([[2, 'st']]))[1], 'wing');
  // Elegir lo mismo que Automático no mueve a nadie.
  for (const [id, slot] of Object.entries(automatic)) assert.deepEqual(slots(new Map([[Number(id), slot]])), automatic);
  // Sin partidos en la línea, la elección no se aplica.
  assert.deepEqual(slots(new Map([[3, 'st']])), automatic);
});

test('una elección que deja a alguien sin puesto se descarta y no ocupa el cupo', () => {
  const formation = FORMATIONS.find(({ id }) => id === '4-1-4-1');
  const forward = (lineScore) => ({ lines: new Map([['forward', { n: 10, lineScore, peersTrust: 1, fit: { st: 0.2 } }]]) });
  const per = new Map([
    [1, forward(110)],
    [2, forward(90)],
  ]);
  // Con Francotirador, el titular solo cabe de delantero centro.
  const planned = new Map([[1, '13']]);
  const apply = (requested) => lineupWithChoices([1, 2], per, formation, new Map(requested), undefined, planned);
  const { automatic, picks, applied } = apply([[2, 'st']]);
  assert.ok(automatic.every(({ slot }) => slot));
  assert.deepEqual(picks, automatic);
  assert.equal(applied.size, 0);
  // La elección rechazada no impide aplicar otra.
  assert.deepEqual(
    [
      ...apply([
        [2, 'st'],
        [1, 'st'],
      ]).applied,
    ],
    [[1, 'st']],
  );
});

test('elegir a un suplente no saca al titular que ubicó Automático', () => {
  const keeper = (lineScore) => ({ lines: new Map([['goalkeeper', { n: 10, lineScore, peersTrust: 1, fit: { gk: 0 } }]]) });
  const per = new Map([
    [1, keeper(110)],
    [2, keeper(90)],
  ]);
  const { automatic, picks, applied } = lineupWithChoices([1, 2], per, DEFAULT_FORMATION, new Map([[2, 'gk']]));
  assert.equal(automatic.find(({ slot }) => slot).id, 1);
  assert.deepEqual(picks, automatic);
  assert.equal(applied.size, 0);
});

test('quien ya estaba fuera no impide aplicar una elección que cabe', () => {
  const formation = FORMATIONS.find(({ id }) => id === '3-4-2-1');
  const data = (lineScore, fit) => ({ n: 20, lineScore, peersTrust: 1, fit });
  const mid = (score) => ['midfielder', data(score, { cam: 0.5, cm: 0.1 })];
  const per = new Map([
    ['A', { lines: new Map([['forward', data(110, { st: 0.3 })]]) }],
    ['B', { lines: new Map([['forward', data(80, { st: 0.1 })], mid(105)]) }],
    ['C', { lines: new Map([mid(90)]) }],
    ['D', { lines: new Map([mid(100)]) }],
  ]);
  // Con Rematador solo caben de delantero centro o mediapunta.
  const planned = new Map(['A', 'B', 'C', 'D'].map((id) => [id, '12']));
  const slots = (picks) => Object.fromEntries(picks.map(({ id, slot }) => [id, slot?.id]));
  const { automatic, picks, applied } = lineupWithChoices([...per.keys()], per, formation, new Map([['B', 'st']]), undefined, planned);
  assert.deepEqual(slots(automatic), { A: 'st', B: 'cam', C: undefined, D: 'cam' });
  assert.equal(applied.get('B'), 'st');
  assert.deepEqual(slots(picks), { A: 'cam', B: 'st', C: undefined, D: 'cam' });
});

test('pocos partidos malos en una línea no dan ventaja frente a muchos algo mejores en otra', () => {
  const rows = (person_id, position, n, rating) =>
    Array.from({ length: n }, (_, i) => ({
      match_id: `${person_id}-${position}-${i}`,
      person_id,
      person_name: `P${person_id}`,
      position,
      seconds_played: 5400,
      rating: rating + (i % 2 ? 0.3 : -0.3),
      outcome: 'draw',
    }));
  const regulars = [...rows(1, 'forward', 60, 7.8), ...rows(2, 'midfielder', 60, 8)];
  const score = (extra, line) =>
    lineupData([...regulars, ...extra])
      .per.get(3)
      .lines.get(line).lineScore;
  const weak = [...rows(3, 'midfielder', 46, 7), ...rows(3, 'forward', 4, 6.2)];
  // Su nivel en el medio completa lo que falta por saber arriba.
  assert.ok(score(weak, 'forward') < score(rows(3, 'forward', 4, 6.2), 'forward') - 2);
  assert.ok(score(weak, 'midfielder') - score(weak, 'forward') > 3);
  // Un buen nivel en otra línea también cuenta a favor, y el portero queda aparte.
  const short = rows(3, 'forward', 4, 7.8);
  assert.ok(score([...short, ...rows(3, 'midfielder', 46, 9)], 'forward') > score(short, 'forward') + 2);
  const keepers = rows(4, 'goalkeeper', 20, 7);
  const alone = lineupData([...regulars, ...keepers, ...short])
    .per.get(3)
    .lines.get('forward').lineScore;
  const keeper = lineupData([...regulars, ...keepers, ...short, ...rows(3, 'goalkeeper', 20, 5)])
    .per.get(3)
    .lines.get('forward').lineScore;
  assert.ok(Math.abs(alone - keeper) < 1e-9);
});

test('señala las formaciones que encajan, y ninguna si muchas encajan parecido', () => {
  const data = (lineScore, fit, se = 1) => ({ n: 30, lineScore, peersTrust: 3, fit, se });
  const forward = (score, se) => ({ lines: new Map([['forward', data(score, { st: 0.2, wing: 0.2 }, se)]]) });
  const trio = new Map([1, 2, 3].map((id) => [id, forward(100)]));
  const { status, ids } = lineupFormationFits([1, 2, 3], trio);
  assert.equal(status, 'best');
  // Solo las de tres delanteros los ubican a todos en su línea.
  assert.deepEqual(
    ids,
    FORMATIONS.filter(({ lines }) => lines.find(({ id }) => id === 'forward').cap >= 3).map(({ id }) => id),
  );
  // Un delantero centro cabe en todas.
  assert.deepEqual(lineupFormationFits([1], trio), { status: 'similar', ids: [] });
  // Cinco delanteros no caben arriba en ninguna.
  const five = new Map([...trio, [4, forward(100)], [5, forward(100)]]);
  assert.deepEqual(lineupFormationFits([1, 2, 3, 4, 5], five), { status: 'none', ids: [] });
  // El margen de error decide cuántas destacan.
  const wide = (se) => new Map([1, 2, 3].map((id) => [id, { lines: new Map([['forward', data(100, { st: 0, wing: id === 1 ? 0 : 0.6 }, se)]]) }]));
  assert.ok(lineupFormationFits([1, 2, 3], wide(0.1)).ids.length <= lineupFormationFits([1, 2, 3], wide(5)).ids.length);
});
