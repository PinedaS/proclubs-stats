import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARCHIVOS, extraerMetricas, faltantes } from '../check-metricas.mjs';

const leer = (ruta) => readFileSync(new URL(`../../../${ruta}`, import.meta.url), 'utf8');
const app = leer('dashboard/app.js');
const calc = leer('dashboard/calc.js');
const catalogo = leer('docs/metricas.md');

test('el catálogo cubre las listas de métricas de los módulos del dashboard', () => {
  assert.deepEqual(faltantes(extraerMetricas(ARCHIVOS.map(leer)), catalogo), []);
});

test('falla si se borra del catálogo una métrica construida mediante map', () => {
  const clave = 'use_the_ball_p90_exp';
  const fila = `| \`${clave}\` |`;
  const incompleto = catalogo
    .split('\n')
    .filter((linea) => !linea.includes(fila))
    .join('\n');

  assert.notEqual(incompleto, catalogo);
  assert.deepEqual(faltantes(extraerMetricas([app, calc]), incompleto), [clave]);
});

test('detecta una columna y un subcriterio nuevos en los dos módulos', () => {
  const conColumna = app.replace('const RANKING_COLUMNS = [', "export const RANKING_COLUMNS = [{ key: 'prueba_columna', label: 'Columna de prueba' },");
  const conSubcriterio = calc.replace('attack: [', "attack: [{ label: 'Subcriterio de prueba*' },");
  assert.notEqual(conColumna, app);
  assert.notEqual(conSubcriterio, calc);
  assert.deepEqual(faltantes(extraerMetricas([conSubcriterio, conColumna]), catalogo), ['Columna de prueba', 'Subcriterio de prueba*', 'prueba_columna']);
});

test('detecta un renombre en el dashboard aunque la clave siga igual', () => {
  // Caso real de #166: la métrica conservó su clave y cambió su nombre visible.
  const renombrado = calc.replace("label: 'Pérdidas por oportunidad*'", "label: 'Nombre nuevo de prueba*'");
  assert.notEqual(renombrado, calc);
  assert.deepEqual(faltantes(extraerMetricas([app, renombrado]), catalogo), ['Nombre nuevo de prueba*']);
});
