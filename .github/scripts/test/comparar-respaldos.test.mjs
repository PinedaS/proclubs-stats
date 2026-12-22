// Pruebas offline de comparar-respaldos.mjs con datos inventados.
import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, differences, report, parseMatches } from '../comparar-respaldos.mjs';
import { contentHash } from '../huella.mjs';

const buildMatch = () => ({
  matchId: '1',
  timeAgo: { number: 1, unit: 'days' },
  clubs: { 10: { goals: '2', details: { name: 'Local' } }, 20: { goals: '1', details: { name: 'Visita' } } },
  players: {
    10: { 501: { playername: 'Ana', goals: '2', match_event_aggregate_0: '12:3,40:1' } },
    20: { 777888: { playername: 'NombreViejo', goals: '1', match_event_aggregate_0: '12:5' } },
  },
});
const withChange = (mutate) => {
  const p = buildMatch();
  mutate(p);
  return p;
};
const publishedHash = contentHash(buildMatch());

test('un cambio de nombre se demuestra y no se muestra por defecto', () => {
  const after = withChange((p) => (p.players[20][777888].playername = 'NombreNuevo'));
  const r = compare({ before: buildMatch(), after, publishedHash });
  assert.equal(r.outcome, 'solo-nombres');
  const text = report('1', '10', r);
  assert.match(text, /players\.rival\.jugador-1\.playername: \(oculto\) -> \(oculto\)/);
  assert.doesNotMatch(text, /NombreViejo|NombreNuevo|777888/);
  assert.match(report('1', '10', r, { showNames: true }), /777888\.playername: "NombreViejo" -> "NombreNuevo"/);
});

test('un nombre y una estadística a la vez no cuentan como solo nombres', () => {
  const after = withChange((p) => {
    p.players[20][777888].playername = 'NombreNuevo';
    p.players[10][501].goals = '3';
  });
  const r = compare({ before: buildMatch(), after, publishedHash });
  assert.equal(r.outcome, 'otros-datos');
  assert.match(report('1', '10', r), /players\.nuestro-club\.jugador-\d\.goals: "2" -> "3"/);
});

test('los contadores se comparan por código', () => {
  const field = 'match_event_aggregate_0';
  const keyPath = [field];
  assert.deepEqual(differences('12:3,40:1', '12:4,41:2', keyPath), [
    { keyPath: [field, '12'], before: '3', after: '4' },
    { keyPath: [field, '40'], before: '1', after: undefined },
    { keyPath: [field, '41'], before: undefined, after: '2' },
  ]);
  // El orden también está en la huella: se informa solo o junto con otro cambio.
  assert.deepEqual(differences('12:3,40:1', '40:1,12:3', keyPath), [{ keyPath, before: '12:3,40:1', after: '40:1,12:3' }]);
  assert.deepEqual(differences('12:3,40:1', '40:2,12:3', keyPath), [
    { keyPath: [field, '40'], before: '1', after: '2' },
    { keyPath, before: '12:3,40:1', after: '40:2,12:3' },
  ]);
});

test('un nombre con forma de contador sigue siendo un nombre y se oculta', () => {
  const before = withChange((p) => (p.players[20][777888].playername = '12:3,40:1'));
  const after = withChange((p) => (p.players[20][777888].playername = '12:4,40:1'));
  const r = compare({ before, after, publishedHash: contentHash(before) });
  assert.equal(r.outcome, 'solo-nombres');
  assert.doesNotMatch(report('1', '10', r), /12:|40:|"3"|"4"/);
});

test('un jugador que aparece no muestra su contenido', () => {
  const after = withChange((p) => (p.players[20][999] = { playername: 'Secreto' }));
  const r = compare({ before: buildMatch(), after, publishedHash });
  assert.equal(r.outcome, 'otros-datos');
  assert.match(report('1', '10', r), /\(no existe\) -> \(objeto\)/);
  assert.doesNotMatch(report('1', '10', r), /Secreto|999/);
});

test('no concluye nada si el primer respaldo no es la versión publicada', () => {
  const newer = withChange((p) => (p.players[10][501].goals = '3'));
  const middle = withChange((p) => (p.players[10][501].goals = '4'));
  assert.equal(compare({ before: newer, after: newer, publishedHash }).outcome, 'ya-cambiado');
  assert.equal(compare({ before: middle, after: newer, publishedHash }).outcome, 'intermedia');
});

test('campos volátiles, partidos ausentes y partidos sin huella', () => {
  const volatileOnly = withChange((p) => {
    p.timeAgo.number = 9;
    p.clubs[20].details.name = 'Otro';
  });
  assert.equal(compare({ before: buildMatch(), after: volatileOnly, publishedHash }).outcome, 'sin-cambio');
  assert.equal(compare({ before: undefined, after: buildMatch(), publishedHash }).outcome, 'falta');
  assert.equal(compare({ before: buildMatch(), after: buildMatch() }).outcome, 'sin-huella');
});

test('leerPartidos toma solo los pedidos', () => {
  const jsonl = '{"match_id":"1","payload":{"a":1}}\n{"match_id":"2","payload":{"a":2}}\n';
  assert.deepEqual([...parseMatches(jsonl, ['2'])], [['2', { a: 2 }]]);
});
