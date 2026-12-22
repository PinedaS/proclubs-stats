// Novedades del bot: una sola vez y en un solo grupo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NOVEDADES, guardarAnuncio, leerAnuncio, publicarNovedades, textoNovedades } from '../novedades.js';

const version = (v, cambio, extra = {}) => ({ version: v, date: '2026-01-01', title: v, changes: [cambio], ...extra });
const LISTA = [version('0.4.0', 'cuatro'), version('0.3.0', 'tres', { internal: true }), version('0.2.0', 'dos'), version('0.1.0', 'uno')];
const ELEGIDO = '1@g.us';

function escenario(t, enviar = async () => {}) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'novedades-'));
  t.after(() => fs.rmSync(carpeta, { recursive: true }));
  const enviados = [];
  const encender = (novedades = LISTA, grupos = new Set([ELEGIDO, '2@g.us'])) => publicarNovedades({ carpeta, grupos, novedades, enviar: async (...datos) => (enviados.push(datos), enviar()) });
  return { carpeta, enviados, encender };
}

test('publica solo en el grupo elegido y una vez, aunque se reinicie', async (t) => {
  const { carpeta, enviados, encender } = escenario(t);
  assert.equal(await encender(), false, 'sin grupo elegido no publica');
  guardarAnuncio(carpeta, { grupo: ELEGIDO, ultima: null });
  assert.equal(await encender(), true);
  assert.equal(await encender(), false);
  assert.deepEqual(enviados, [[ELEGIDO, '*Novedades del bot* · 0.4.0\n\n• cuatro']]);
  guardarAnuncio(carpeta, null);
  assert.equal(leerAnuncio(carpeta), null);
});
test('junta las versiones que faltaban y omite las internas', () => {
  assert.equal(textoNovedades('0.1.0', LISTA), '*Novedades del bot* · 0.4.0\n\n• cuatro\n• dos');
  assert.equal(textoNovedades('0.2.0', LISTA.slice(1)), null, 'solo había una interna');
  assert.equal(textoNovedades('9.9.9', LISTA), null, 'se volvió a una versión anterior');
});
test('un grupo sin autorizar no recibe nada y un envío fallido no se repite', async (t) => {
  const { carpeta, enviados, encender } = escenario(t, async () => {
    throw new Error('sin red');
  });
  guardarAnuncio(carpeta, { grupo: ELEGIDO, ultima: '0.2.0' });
  assert.equal(await encender(LISTA, new Set(['2@g.us'])), false);
  assert.equal(enviados.length, 0);
  await assert.rejects(encender(), /sin red/);
  assert.equal(await encender(), false);
  assert.equal(enviados.length, 1);
});
test('los textos caben en un mensaje corto', () => {
  for (const { changes, fixes = [] } of NOVEDADES) for (const cambio of [...changes, ...fixes]) assert.ok(cambio.length <= 120, cambio);
});

test('los errores corregidos van aparte, también en un parche, salvo los internos', () => {
  const lista = [
    { ...version('0.4.2', 'x', { internal: true }), fixes: ['invisible'] },
    { ...version('0.4.1', ''), changes: [], fixes: ['arreglo'] },
    version('0.4.0', 'función'),
    version('0.3.0', 'vieja'),
  ];
  assert.equal(textoNovedades('0.4.0', lista), '*Novedades del bot* · 0.4.1\n\n*Errores corregidos:*\n• arreglo');
  assert.equal(textoNovedades('0.3.0', lista), '*Novedades del bot* · 0.4.1\n\n• función\n\n*Errores corregidos:*\n• arreglo');
  assert.equal(textoNovedades('0.4.1', lista), null);
});
