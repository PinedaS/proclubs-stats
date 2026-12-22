import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toClubSnapshotRow } from '../src/club.ts';

// Desde el 26-nov-2026 EA mezcla dos escalas en currentDivision; bestDivision sigue en la vieja.
// Cada temporada todos empiezan en la 5ª (6): división vieja = 6 − ascensos + descensos.
const before = new Date('2026-11-25T12:00:00Z');
const after = new Date('2026-11-29T22:00:00Z');

test('club: antes del corte, la mejor división puede venir de la actual', () => {
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '5', currentDivision: '4' }, '1', before);
  assert.equal(row?.current_division, 4);
  assert.equal(row?.best_division, 4);
});

test('club: después del corte, la actual se guarda tal cual y no empeora la mejor', () => {
  // FC Aston Huila el 29-nov: actual 10 (= 4ª en el juego), +2 −1, mejores 5 y 4 (escala vieja).
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '4', currentDivision: '10', promotions: '2', relegations: '1' }, '1', after);
  assert.equal(row?.current_division, 10);
  assert.equal(row?.best_division, 4);
});

test('club: después del corte, la actual sale de los contadores aunque el número sea ambiguo', () => {
  // 100 D CILANTRO: actual 6 en la escala nueva (= 2ª), +4 −1 → 3; mejora la mejor histórica (4).
  const row = toClubSnapshotRow({ bestDivision: '4' }, { bestDivision: '4', currentDivision: '6', promotions: '4', relegations: '1' }, '1', after);
  assert.equal(row?.best_division, 3);
  // Club nuevo: actual 6 en la escala vieja (= 5ª), sin ascensos: no inventa una 2ª.
  const newClub = toClubSnapshotRow({ bestDivision: '6' }, { bestDivision: '6', currentDivision: '6', promotions: '0', relegations: '0' }, '1', after);
  assert.equal(newClub?.best_division, 6);
});

test('club: un número impar ≥ 7 sin contadores solo puede ser de la escala nueva', () => {
  // 9 = 4ª (número viejo 5).
  const row = toClubSnapshotRow({ bestDivision: '6' }, { bestDivision: '6', currentDivision: '9' }, '1', after);
  assert.equal(row?.current_division, 9);
  assert.equal(row?.best_division, 5);
});

test('club: un número ≤ 6 sin contadores después del corte no cuenta para la mejor', () => {
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '5', currentDivision: '4' }, '1', after);
  assert.equal(row?.current_division, 4);
  assert.equal(row?.best_division, 5);
});

test('club: conserva por separado los ascensos y descensos del juego y de la temporada 3', () => {
  const overall = { promotions: '5', relegations: '1' };
  const at = new Date('2026-12-08T12:00:00Z');
  const row = toClubSnapshotRow(overall, { currentDivision: '5', promotions: '1', relegations: '0' }, '1', at)!;
  assert.equal(row.current_division, 5);
  assert.deepEqual([row.promotions, row.relegations], [5, 1]);
  assert.deepEqual([row.season_promotions, row.season_relegations], [1, 0]);

  const missing = toClubSnapshotRow(overall, null, '1', at)!;
  assert.deepEqual([missing.season_promotions, missing.season_relegations], [null, null]);
});
