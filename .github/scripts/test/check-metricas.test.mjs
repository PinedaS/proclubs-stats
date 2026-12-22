import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FILES, extractMetrics, findMissing } from '../check-metricas.mjs';

const read = (filePath) => readFileSync(new URL(`../../../${filePath}`, import.meta.url), 'utf8');
const app = read('dashboard/app.js');
const metrics = read('dashboard/metrics.js');
const calc = read('dashboard/calc.js');
const catalog = read('docs/metricas.md');

test('el catálogo cubre las listas de métricas de los módulos del dashboard', () => {
  assert.deepEqual(findMissing(extractMetrics(FILES.map(read)), catalog), []);
});

test('falla si se borra del catálogo una métrica construida mediante map', () => {
  const key = 'use_the_ball_p90_exp';
  const row = `| \`${key}\` |`;
  const incomplete = catalog
    .split('\n')
    .filter((line) => !line.includes(row))
    .join('\n');

  assert.notEqual(incomplete, catalog);
  assert.deepEqual(findMissing(extractMetrics([app, metrics, calc]), incomplete), [key]);
});

test('detecta una columna y un subcriterio nuevos en los dos módulos', () => {
  const withColumn = metrics.replace('export const RANKING_COLUMNS = [', "export const RANKING_COLUMNS = [{ key: 'prueba_columna', label: 'Columna de prueba' },");
  const withSubcriterion = calc.replace('attack: [', "attack: [{ label: 'Subcriterio de prueba*' },");
  assert.notEqual(withColumn, metrics);
  assert.notEqual(withSubcriterion, calc);
  assert.deepEqual(findMissing(extractMetrics([app, withSubcriterion, withColumn]), catalog), ['Columna de prueba', 'Subcriterio de prueba*', 'prueba_columna']);
});

test('detecta un renombre en el dashboard aunque la clave siga igual', () => {
  // Caso real de #166: la métrica conservó su clave y cambió su nombre visible.
  const renamed = calc.replace("label: 'Pérdidas por oportunidad*'", "label: 'Nombre nuevo de prueba*'");
  assert.notEqual(renamed, calc);
  assert.deepEqual(findMissing(extractMetrics([app, metrics, renamed]), catalog), ['Nombre nuevo de prueba*']);
});
