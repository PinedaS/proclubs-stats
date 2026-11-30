import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toClubSnapshotRow } from '../src/club.ts';

// Desde el reinicio del 26-nov-2026 EA manda currentDivision ×2; bestDivision sigue en la escala vieja.
const before = new Date('2026-11-25T12:00:00Z');
const after = new Date('2026-11-29T22:00:00Z');

test('club: antes del reinicio, la mejor división puede venir de la actual', () => {
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '5', currentDivision: '4' }, '1', before);
  assert.equal(row?.current_division, 4);
  assert.equal(row?.best_division, 4);
});

test('club: después del reinicio, la actual (×2) se guarda tal cual y no empeora la mejor', () => {
  // FC Aston Huila el 29-nov: actual 10 (= 4ª en el juego), mejores 5 y 4 (escala vieja).
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '4', currentDivision: '10' }, '1', after);
  assert.equal(row?.current_division, 10);
  assert.equal(row?.best_division, 4);
});

test('club: después del reinicio, una actual mejor que la histórica se compara en la escala vieja', () => {
  // Actual 4 (×2) = 2 en la escala vieja = 1ª del juego: mejora la mejor histórica (3).
  const row = toClubSnapshotRow({ bestDivision: '3' }, { bestDivision: '3', currentDivision: '4' }, '1', after);
  assert.equal(row?.best_division, 2);
});

test('club: un valor impar después del reinicio es uno viejo que EA no actualizó', () => {
  const row = toClubSnapshotRow({ bestDivision: '5' }, { bestDivision: '5', currentDivision: '5' }, '1', after);
  assert.equal(row?.current_division, 5);
  assert.equal(row?.best_division, 5);
});
