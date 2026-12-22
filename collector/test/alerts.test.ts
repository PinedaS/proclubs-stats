import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { alertMessage, decideAlert, windowGapMessage, type RunStatus } from '../src/alerts.ts';

const runs = (s: string): RunStatus[] => [...s].map((c) => (c === 'E' ? 'error' : c === 'R' ? 'running' : 'success'));

describe('decideAlert (más reciente primero)', () => {
  test('sin fallas no avisa', () => {
    assert.equal(decideAlert(runs('SSSS')), null);
    assert.equal(decideAlert([]), null);
  });
  test('menos de 9 fallas no avisan (pueden ser un tropiezo de EA)', () => {
    assert.equal(decideAlert(runs('ES')), null);
    assert.equal(decideAlert(runs(`${'E'.repeat(8)}S`)), null);
  });
  test('avisa justo en la 9.ª falla seguida, no en la 10.ª', () => {
    assert.deepEqual(decideAlert(runs(`${'E'.repeat(9)}S`)), { kind: 'failing', failures: 9 });
    assert.equal(decideAlert(runs(`${'E'.repeat(10)}S`)), null);
  });
  test('repite cada 72 fallas (81, 153…)', () => {
    assert.deepEqual(decideAlert(runs('E'.repeat(81))), { kind: 'failing', failures: 81 });
    assert.equal(decideAlert(runs('E'.repeat(82))), null);
  });
  test('avisa que se recuperó solo si antes hubo 9+ fallas', () => {
    assert.deepEqual(decideAlert(runs(`S${'E'.repeat(9)}S`)), { kind: 'recovered', failures: 9 });
    assert.equal(decideAlert(runs(`S${'E'.repeat(8)}S`)), null);
    assert.equal(decideAlert(runs(`SS${'E'.repeat(9)}`)), null, 'el aviso de recuperación sale una sola vez');
  });
  test('ignora ejecuciones en curso', () => {
    assert.deepEqual(decideAlert(runs(`R${'E'.repeat(9)}S`)), { kind: 'failing', failures: 9 });
  });
});

describe('alertMessage', () => {
  test('incluye club, conteo y enlace; recorta el error', () => {
    const m = alertMessage({ kind: 'failing', failures: 3 }, 'FC Aston Huila', 'https://github.com/x/actions/runs/1', 'x'.repeat(500));
    assert.match(m, /FC Aston Huila/);
    assert.match(m, /3 ejecuciones fallidas/);
    assert.match(m, /actions\/runs\/1/);
    assert.ok(m.length < 600);
  });
});

test('el aviso por hueco solo añade el enlace público cuando está disponible', () => {
  const message = windowGapMessage(null);
  const url = 'https://github.com/example/example/actions/runs/1';
  assert.match(message, /Pudo perderse algún partido anterior/);
  assert.equal(windowGapMessage(url), `${message}\n${url}`);
});
