// #151: regresión de measure.mjs con error agrupado por partido (datos inventados).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feOls, fmt } from '../../tools/evaluate-formula/ols.mjs';
import { olsFE } from '../calc.js';

/** Generador con semilla fija, para que la prueba siempre dé lo mismo. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Partidos con un efecto común por partido (el mismo marcador para todos los compañeros). */
function sample({ matches = 40, perMatch = 3, seed = 7 } = {}) {
  const r = rng(seed);
  const rows = [];
  for (let m = 0; m < matches; m++) {
    const shock = (r() - 0.5) * 4; // lo que comparten los compañeros de ese partido
    const sk = 14 + r() * 3;
    for (let p = 0; p < perMatch; p++) {
      const x = r() * 10 + shock; // el dato también se mueve con el partido
      rows.push({ match_id: String(m), club_id: 1, person: `p${p}`, x, sk, y: 0.3 * x - 0.5 * sk + shock + (r() - 0.5) });
    }
  }
  return rows;
}

test('agrupa por partido y lo dice en la salida', () => {
  const o = feOls(sample(), 'y', ['x', 'sk'], (r) => r.person);
  assert.equal(o.clustered, true);
  assert.equal(o.clusters, 40);
  assert.equal(o.groups, 3);
  assert.match(fmt(o), /partidos=40/);
});

test('sin partido en las filas usa el error clásico y lo dice', () => {
  const rows = sample().map((r) => ({ ...r, match_id: null }));
  const o = feOls(rows, 'y', ['x', 'sk'], (r) => r.person);
  assert.equal(o.clustered, false);
  assert.match(fmt(o), /error sin agrupar/);
});

test('duplicar actuaciones dentro de un partido no achica el error agrupado', () => {
  const base = sample();
  const dup = base.flatMap((r) => [r, { ...r, person: `${r.person}b` }, { ...r, person: `${r.person}c` }, { ...r, person: `${r.person}d` }]);
  const clustered = (rows) => feOls(rows, 'y', ['x', 'sk'], (r) => r.person).coef.x[1];
  const classic = (rows) =>
    feOls(
      rows,
      'y',
      ['x', 'sk'],
      (r) => r.person,
      () => null,
    ).coef.x[1];
  // El clásico cree tener 4 veces más datos y se achica a la mitad; el agrupado casi no cambia.
  assert.ok(classic(dup) < 0.6 * classic(base));
  assert.ok(clustered(dup) > 0.85 * clustered(base));
});

test('coincide con olsFE del dashboard en el primer coeficiente', () => {
  const rows = sample({ seed: 11 });
  const o = feOls(rows, 'y', ['x', 'sk'], (r) => r.person);
  const d = olsFE(
    rows,
    'y',
    ['x', 'sk'],
    (r) => r.person,
    (r) => `${r.club_id}|${r.match_id}`,
  );
  assert.ok(Math.abs(o.coef.x[0] - d.b) < 1e-9);
  assert.ok(Math.abs(o.coef.x[1] - d.se) < 1e-9);
});

test('cuenta solo los grupos que entran en la regresión', () => {
  const rows = [...sample(), { match_id: '999', club_id: 1, person: 'solo', x: 1, sk: 15, y: 0 }];
  assert.equal(feOls(rows, 'y', ['x', 'sk'], (r) => r.person).groups, 3);
});
