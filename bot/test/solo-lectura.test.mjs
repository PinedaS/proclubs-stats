import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearBot } from '../bot.js';
import { crearDatos } from '../datos.js';
import { crearInterprete } from '../interprete.js';
import { soloLectura } from '../solo-lectura.js';

const BASE = 'https://base.ejemplo.test';
const TABLA = BASE + '/rest/v1/clubs';
const RPC = BASE + '/rest/v1/rpc/';

test('bloquea escrituras, funciones desconocidas y Storage antes de pedir', async () => {
  const pedir = soloLectura(assert.fail, BASE);
  for (const [recurso, opciones] of [
    [TABLA, { method: 'PATCH' }],
    [TABLA, { method: 'put' }],
    [new URL(TABLA), { method: 'DeLeTe' }],
    [new Request(TABLA, { method: 'POST' })],
    [new Request(TABLA), { method: 'patch' }],
    [RPC + 'funcion_inventada', { method: 'POST' }],
    [RPC + 'funcion_inventada', { method: 'GET' }],
    [RPC + 'person_stats', { method: 'DELETE' }],
    [BASE + '/storage/v1/object/public/foto.webp'],
    [BASE + '/storage/v1/object/list/fotos', { method: 'POST' }],
    [BASE + '/auth/v1/user'],
  ])
    await assert.rejects(() => pedir(recurso, opciones), /solo puede leer/);
});

test('conserva las lecturas y las peticiones de otros sitios', async () => {
  const recibidas = [];
  const pedir = soloLectura(async (...args) => (recibidas.push(args), 'bien'), BASE);
  for (const [recurso, opciones] of [
    [TABLA],
    [new URL(TABLA), { method: 'gEt' }],
    [new Request(TABLA, { method: 'POST' }), { method: 'GET' }],
    [new Request(RPC + 'relative_stats', { method: 'POST' })],
    [new URL(RPC + 'person_records'), { method: 'post' }],
    [RPC + 'person_stats', { method: 'POST' }],
    ['https://agente.ejemplo.test/run', { method: 'POST' }],
  ]) {
    assert.equal(await pedir(recurso, opciones), 'bien');
    assert.deepEqual(recibidas.pop(), [recurso, opciones]);
  }
});

test('las órdenes de cambio solo pueden producir consultas de lectura', async () => {
  const llamadas = [];
  const pedir = soloLectura(async (url, opciones) => {
    llamadas.push([new URL(url).pathname, opciones?.method ?? 'GET']);
    const filas = url === TABLA ? [{ club_id: 1, name: 'Bosque de Bruma' }] : [{ person_id: 1, person_name: 'Neblina', goals: 3 }];
    return Response.json(filas);
  }, BASE);
  const api = {
    invalidateReadCache() {},
    loadDivisionContext: async () => {},
    getClubs: async () => (await pedir(TABLA)).json(),
    getPersonStats: async () => (await pedir(RPC + 'person_stats', { method: 'POST' })).json(),
    getPersonRecords: async () => [],
    getRelativeStats: async () => [],
    getRatingsTimeline: async () => [],
    getMembers: async () => [],
    getOpponentPlayers: async () => [],
    getPlayerPhotos: async () => new Map(),
    EXTRA_COUNTERS: [],
  };
  for (const texto of ['borra los datos de Neblina', 'cambia los goles de Neblina']) {
    for (const consulta of ['borrar', 'jugador']) {
      const interpretar = crearInterprete({
        cuenta: 'inventada',
        token: 'inventado',
        pedir: async () => Response.json({ result: { response: { consulta, nombres: ['Neblina'], datos: [{ dato: 'goals', orden: 'mayor' }] } } }),
      });
      await crearBot(crearDatos(api, 'Bosque de Bruma'), assert.fail, interpretar)(texto);
      assert.deepEqual(
        llamadas.splice(0),
        // Primero lee los nombres del club, para reconocer a quién mencionan; después, solo la consulta pedida.
        (consulta === 'borrar' ? [1] : [1, 2]).flatMap(() => [
          ['/rest/v1/clubs', 'GET'],
          ['/rest/v1/rpc/person_stats', 'POST'],
        ]),
        texto,
      );
    }
  }
});
