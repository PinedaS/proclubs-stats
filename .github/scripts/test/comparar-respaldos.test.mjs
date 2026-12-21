// Pruebas offline de comparar-respaldos.mjs con datos inventados.
import assert from 'node:assert/strict';
import test from 'node:test';
import { comparar, diferencias, informe, leerPartidos } from '../comparar-respaldos.mjs';
import { huellaContenido } from '../huella.mjs';

const partido = () => ({
  matchId: '1',
  timeAgo: { number: 1, unit: 'days' },
  clubs: { 10: { goals: '2', details: { name: 'Local' } }, 20: { goals: '1', details: { name: 'Visita' } } },
  players: {
    10: { 501: { playername: 'Ana', goals: '2', match_event_aggregate_0: '12:3,40:1' } },
    20: { 777888: { playername: 'NombreViejo', goals: '1', match_event_aggregate_0: '12:5' } },
  },
});
const con = (cambiar) => {
  const p = partido();
  cambiar(p);
  return p;
};
const publicada = huellaContenido(partido());

test('un cambio de nombre se demuestra y no se muestra por defecto', () => {
  const despues = con((p) => (p.players[20][777888].playername = 'NombreNuevo'));
  const r = comparar({ antes: partido(), despues, publicada });
  assert.equal(r.estado, 'solo-nombres');
  const texto = informe('1', '10', r);
  assert.match(texto, /players\.rival\.jugador-1\.playername: \(oculto\) -> \(oculto\)/);
  assert.doesNotMatch(texto, /NombreViejo|NombreNuevo|777888/);
  assert.match(informe('1', '10', r, { mostrarNombres: true }), /777888\.playername: "NombreViejo" -> "NombreNuevo"/);
});

test('un nombre y una estadística a la vez no cuentan como solo nombres', () => {
  const despues = con((p) => {
    p.players[20][777888].playername = 'NombreNuevo';
    p.players[10][501].goals = '3';
  });
  const r = comparar({ antes: partido(), despues, publicada });
  assert.equal(r.estado, 'otros-datos');
  assert.match(informe('1', '10', r), /players\.nuestro-club\.jugador-\d\.goals: "2" -> "3"/);
});

test('los contadores se comparan por código', () => {
  const campo = 'match_event_aggregate_0';
  const ruta = [campo];
  assert.deepEqual(diferencias('12:3,40:1', '12:4,41:2', ruta), [
    { ruta: [campo, '12'], antes: '3', despues: '4' },
    { ruta: [campo, '40'], antes: '1', despues: undefined },
    { ruta: [campo, '41'], antes: undefined, despues: '2' },
  ]);
  // El orden también está en la huella: se informa solo o junto con otro cambio.
  assert.deepEqual(diferencias('12:3,40:1', '40:1,12:3', ruta), [{ ruta, antes: '12:3,40:1', despues: '40:1,12:3' }]);
  assert.deepEqual(diferencias('12:3,40:1', '40:2,12:3', ruta), [
    { ruta: [campo, '40'], antes: '1', despues: '2' },
    { ruta, antes: '12:3,40:1', despues: '40:2,12:3' },
  ]);
});

test('un nombre con forma de contador sigue siendo un nombre y se oculta', () => {
  const antes = con((p) => (p.players[20][777888].playername = '12:3,40:1'));
  const despues = con((p) => (p.players[20][777888].playername = '12:4,40:1'));
  const r = comparar({ antes, despues, publicada: huellaContenido(antes) });
  assert.equal(r.estado, 'solo-nombres');
  assert.doesNotMatch(informe('1', '10', r), /12:|40:|"3"|"4"/);
});

test('un jugador que aparece no muestra su contenido', () => {
  const despues = con((p) => (p.players[20][999] = { playername: 'Secreto' }));
  const r = comparar({ antes: partido(), despues, publicada });
  assert.equal(r.estado, 'otros-datos');
  assert.match(informe('1', '10', r), /\(no existe\) -> \(objeto\)/);
  assert.doesNotMatch(informe('1', '10', r), /Secreto|999/);
});

test('no concluye nada si el primer respaldo no es la versión publicada', () => {
  const nuevo = con((p) => (p.players[10][501].goals = '3'));
  const medio = con((p) => (p.players[10][501].goals = '4'));
  assert.equal(comparar({ antes: nuevo, despues: nuevo, publicada }).estado, 'ya-cambiado');
  assert.equal(comparar({ antes: medio, despues: nuevo, publicada }).estado, 'intermedia');
});

test('campos volátiles, partidos ausentes y partidos sin huella', () => {
  const volatil = con((p) => {
    p.timeAgo.number = 9;
    p.clubs[20].details.name = 'Otro';
  });
  assert.equal(comparar({ antes: partido(), despues: volatil, publicada }).estado, 'sin-cambio');
  assert.equal(comparar({ antes: undefined, despues: partido(), publicada }).estado, 'falta');
  assert.equal(comparar({ antes: partido(), despues: partido() }).estado, 'sin-huella');
});

test('leerPartidos toma solo los pedidos', () => {
  const jsonl = '{"match_id":"1","payload":{"a":1}}\n{"match_id":"2","payload":{"a":2}}\n';
  assert.deepEqual([...leerPartidos(jsonl, ['2'])], [['2', { a: 2 }]]);
});
