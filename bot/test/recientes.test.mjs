// Pruebas de los últimos partidos con datos inventados y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { crearBot, entender } from '../bot.js';
import { crearDatos } from '../datos.js';
import { validar } from '../interprete.js';
import { textoJugadorReciente, textoUltimoPartido, textoUltimosPartidos } from '../respuestas.js';

const partido = (id, outcome, gf, gc, extra = {}) => ({
  match_id: id,
  match_type: 'leagueMatch',
  played_at: `2026-12-0${id}T03:30:00Z`,
  outcome,
  goals_for: gf,
  goals_against: gc,
  opponent_name: `Rival ${id}`,
  ...extra,
});
const fila = (id, persona, nombre, extra = {}) => ({ match_id: id, played_at: `2026-12-0${id}T03:30:00Z`, person_id: persona, person_name: nombre, rating: 7, goals: 0, assists: 0, ...extra });
const partidos = [partido('3', 'win', 3, 1), partido('2', 'draw', 1, 1, { match_type: 'friendlyMatch' }), partido('1', 'loss', 0, 2)];
const filas = [
  fila('1', 1, 'Uno', { rating: 6, incomplete: true }),
  fila('2', 1, 'Uno', { rating: 7.5, goals: 1 }),
  fila('3', 1, 'Uno', { rating: 9, goals: 2, is_mom: true }),
  fila('3', 2, 'Dos', { rating: 8, goals: 1, assists: 2 }),
];
const jugadores = [
  { person_id: 1, person_name: 'Uno' },
  { person_id: 2, person_name: 'Dos' },
  { person_id: 3, person_name: 'Tres' },
];

describe('entender los últimos partidos', () => {
  test('frases fijas, con y sin número', () => {
    assert.deepEqual(entender('últimos partidos'), { tipo: 'ultimos', cantidad: 5 });
    assert.deepEqual(entender('Datos de los últimos 3 partidos'), { tipo: 'ultimos', cantidad: 3 });
    assert.deepEqual(entender('datos de Uno en los últimos 7 partidos'), { tipo: 'reciente', nombres: ['Uno'], cantidad: 7 });
    assert.deepEqual(entender('datos de Uno en el último partido'), { tipo: 'reciente', nombres: ['Uno'], cantidad: 1 });
    assert.deepEqual(entender('datos del último partido'), { tipo: 'ultimo' });
    assert.deepEqual(entender('datos de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
  });
  test('del agente, un número ausente o absurdo vale 5', () => {
    for (const cantidad of [0, -2, 2.5, '3', undefined, 5_000]) assert.deepEqual(validar({ consulta: 'ultimos', nombres: [], cantidad }, 'x'), { tipo: 'ultimos', cantidad: 5 });
    assert.deepEqual(validar({ consulta: 'reciente', nombres: ['Uno'], cantidad: 3 }, 'cómo viene uno'), { tipo: 'reciente', nombres: ['Uno'], cantidad: 3 });
    assert.equal(validar({ consulta: 'reciente', nombres: ['Otro'], cantidad: 3 }, 'cómo viene uno'), null);
  });
});

describe('textos', () => {
  test('balance, resultados, goles y abandonos de los últimos', () => {
    assert.equal(
      textoUltimosPartidos({ partidos, filas }, 3),
      [
        'Últimos 3 partidos',
        '1 victoria, 1 empate y 1 derrota · Goles: 4 a favor y 4 en contra',
        '• 2/12 Victoria 3-1 contra Rival 3 (Liga)',
        '• 1/12 Empate 1-1 contra Rival 2 (Amistoso)',
        '• 30/11 Derrota 0-2 contra Rival 1 (Liga, abandonado)',
        'Goles: Uno (3), Dos',
        'Asistencias: Dos (2)',
      ].join('\n'),
    );
  });
  test('avisa si faltan estadísticas, si no hay partidos y si piden de más', () => {
    const texto = textoUltimosPartidos({ partidos, filas: [] }, 30);
    assert.match(texto, /Faltan las estadísticas de 3 partidos\.\nMuestro hasta 10 partidos\.$/);
    assert.match(textoUltimosPartidos({ partidos: [], filas: [] }, 5), /no hay partidos/);
  });
  test('un jugador en varios partidos, en uno y sin jugar', () => {
    assert.equal(
      textoJugadorReciente('uno', { partidos, filas }, jugadores, 3),
      'Uno · últimos 3 partidos del equipo\nJugó: 3 de 3\nCalificación promedio: 7,50 · MVP: 1\nGoles: 3 · Asistencias: 0\nIncluye 1 partido abandonado.',
    );
    const ultimo = { partidos: partidos.slice(0, 1), filas: filas.slice(2) };
    assert.equal(textoJugadorReciente('uno', ultimo, jugadores, 1), 'Uno · último partido del equipo\nVictoria 3-1 contra Rival 3\nCalificación: 9,0 · MVP: sí\nGoles: 2 · Asistencias: 0');
    assert.equal(textoJugadorReciente('tres', ultimo, jugadores, 1), 'Tres no aparece en el último partido del equipo.');
    assert.match(textoJugadorReciente('nadie', ultimo, jugadores, 1), /No encontré/);
  });
  test('el último partido trae la calificación de cada uno, de mayor a menor', () => {
    assert.match(textoUltimoPartido({ partido: partidos[0], jugadores: [filas[3], filas[2]] }), /\nCalificaciones: Uno 9,0 · Dos 8,0$/);
  });
});

describe('el bot', () => {
  test('lee solo los partidos pedidos, hasta 10, y descarta filas de otros', async () => {
    const pedidos = [];
    const api = {
      invalidateReadCache() {},
      getClubs: async () => [{ club_id: 1, name: 'Club' }],
      getRecentMatches: async (_club, n) => (pedidos.push(n), partidos.slice(0, n)),
      getRatingsTimeline: async (f) => (pedidos.push(f.from), [...filas, fila('9', 1, 'Uno', { goals: 50 })]),
      getPersonStats: async () => jugadores,
    };
    const responder = crearBot(crearDatos(api, 'Club'), assert.fail);
    assert.match(await responder('últimos 2 partidos'), /^Últimos 2 partidos[\s\S]*Goles: Uno \(3\), Dos/);
    assert.match(await responder('datos de Dos en los últimos 40 partidos'), /Jugó: 1 de 3[\s\S]*Reviso hasta 10/);
    assert.deepEqual(pedidos, [2, '2026-12-02T03:30:00Z', 10, '2026-12-01T03:30:00Z']);
  });
  test('una frase que solo nombra el último partido pasa por el agente y, si falla, da el partido', async () => {
    const datos = { enlace: () => 'https://ejemplo', ultimoPartido: async () => null, ultimosPartidos: async () => ({ partidos: partidos.slice(0, 1), filas }), nombres: async () => jugadores };
    const frase = 'cómo jugó Dos en el último partido';
    assert.match(await crearBot(datos, assert.fail, async () => ({ tipo: 'reciente', nombres: ['Dos'], cantidad: 1 }))(frase), /^Dos · último/);
    assert.match(await crearBot(datos, assert.fail, async () => null)(frase), /no hay partidos/);
    assert.match(await crearBot(datos, assert.fail)(frase), /no hay partidos/);
  });
});

test('una calificación ausente no cuenta como cero', () => {
  const partidos = ['1', '2'].map((match_id) => ({ match_id }));
  const fila = (match_id, rating) => ({ match_id, person_id: 1, person_name: 'Uno', goals: 0, assists: 0, rating });
  const texto = (notas) => textoJugadorReciente('uno', { partidos, filas: notas.map((n, i) => fila(String(i + 1), n)) }, [{ person_id: 1, person_name: 'Uno' }], 2);
  assert.match(texto([8, null]), /Calificación promedio: 8,00/);
  assert.match(texto([null, null]), /Calificación promedio: sin datos/);
});

test('la respuesta de un solo dato también avisa del abandono y del límite', () => {
  const partidos = [{ match_id: '1' }];
  const filas = [{ match_id: '1', person_id: 1, person_name: 'Uno', goals: 0, assists: 0, rating: 7, incomplete: true }];
  assert.equal(
    textoJugadorReciente('uno', { partidos, filas }, [{ person_id: 1, person_name: 'Uno' }], 40, ['Tiros: 2']),
    'Uno · último partido\nTiros: 2\nPartido abandonado.\nReviso hasta 10 partidos.',
  );
});
