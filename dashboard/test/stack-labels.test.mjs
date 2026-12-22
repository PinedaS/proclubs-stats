import test from 'node:test';
import assert from 'node:assert/strict';
import { stackLabels } from '../calc.js';

test('los rótulos que se pisan van en filas distintas', () => {
  assert.deepEqual(stackLabels([]), []);
  assert.deepEqual(
    stackLabels([
      { from: 0, to: 100 },
      { from: 2, to: 102 },
      { from: 4, to: 104 },
    ]),
    [0, 1, 2],
  );
  assert.deepEqual(
    stackLabels([
      { from: 0, to: 100 },
      { from: 2, to: 102 },
      { from: 100, to: 200 },
    ]),
    [0, 1, 0],
  );
});
