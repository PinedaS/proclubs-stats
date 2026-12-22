// Pruebas del bot con datos inventados y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeFixture } from '../../dashboard/test/fixture.mjs';
import { crearBot, entender } from '../bot.js';
import { crearDatos } from '../datos.js';
import { AYUDA, ERROR, buscarJugador, textoComparar, textoMejorJugador, textoUltimoPartido } from '../respuestas.js';

const CLUB = 'Club de prueba';
const golden = JSON.parse(fs.readFileSync(new URL('../../dashboard/test/golden-best.json', import.meta.url), 'utf8'));

/** Imita dashboard/api.js con los datos inventados. */
function apiFalsa(cambios = {}) {
  const fx = makeFixture();
  const ultimo = fx.timeline.at(-1);
  const llamadas = { cache: 0, clubes: [] };
  const anotar = (valor) => async (f) => (llamadas.clubes.push(f.clubId), valor);
  return {
    llamadas,
    EXTRA_COUNTERS: [],
    invalidateReadCache: () => llamadas.cache++,
    getClubs: async () => [
      { club_id: 2, name: 'Otro club' },
      { club_id: 1, name: CLUB },
    ],
    getRecentMatches: async () => [{ ...ultimo, opponent_name: 'Rival' }],
    loadDivisionContext: async () => {},
    getMembers: async () => [],
    getPersonStats: anotar(fx.ranking),
    getPersonRecords: async () => [],
    getRelativeStats: async () => [],
    getRatingsTimeline: anotar(fx.timeline),
    getPlayerPhotos: async () => new Map(),
    getOpponentPlayers: async () => [],
    ...cambios,
  };
}

const partido = { match_id: 'm1', match_type: 'leagueMatch', played_at: '2026-12-02T03:30:00Z', outcome: 'win', goals_for: 3, goals_against: 1, opponent_name: 'Rival' };
const jugador = (id, nombre, datos = {}) => ({ person_id: id, person_name: nombre, goals: 0, assists: 0, matches: 10, avg_rating: 7.25, mom_count: 1, ...datos });

describe('entender la pregunta', () => {
  test('reconoce las tres consultas con o sin tildes, mayúsculas y signos', () => {
    assert.equal(entender('¿Último partido?').tipo, 'ultimo');
    assert.equal(entender('ULTIMO  PARTIDO').tipo, 'ultimo');
    assert.equal(entender('¿Cómo va mejor jugador?').tipo, 'mejor');
    for (const texto of ['MVP', '¿Quién es el MVP?', 'el mvp del equipo']) assert.equal(entender(texto).tipo, 'mejor', texto);
    assert.equal(entender('¿Quién fue el MVP del último partido?').tipo, 'ultimo');
    for (const texto of ['comparar A con B', 'Compara a A y a B', 'comparar A vs B', '¿Comparar A contra B?']) assert.deepEqual(entender(texto), { tipo: 'comparar', nombres: ['A', 'B'] }, texto);
  });
  test('lo demás es la ayuda', () => {
    for (const texto of ['', 'algo raro', 'comparar A']) assert.equal(entender(texto).tipo, 'ayuda', texto);
  });
});

describe('último partido', () => {
  test('resultado, fecha de Colombia, goles, asistencias y MVP', () => {
    const texto = textoUltimoPartido({ partido, jugadores: [jugador(1, 'Uno', { goals: 1 }), jugador(2, 'Dos', { goals: 2, assists: 1, is_mom: true })] });
    assert.match(texto, /^\*Victoria 3-1\* contra Rival\nLiga · 1\D/, 'el 2 de diciembre a las 3:30 UTC todavía es 1 en Colombia');
    assert.match(texto, /\n\n\*Goles:\* Dos \(2\), Uno\n\*Asistencias:\* Dos\n\*MVP:\* Dos$/);
  });
  test('sin estadísticas, sin partidos, abandonado y sin MVP propio', () => {
    assert.match(textoUltimoPartido({ partido, jugadores: [] }), /todavía no están guardadas/);
    assert.match(textoUltimoPartido(null), /no hay partidos/);
    const texto = textoUltimoPartido({ partido, jugadores: [jugador(1, 'Uno', { incomplete: true })] });
    assert.match(texto, /Abandonado/);
    assert.match(texto, /\n\*MVP:\* no fue nuestro$/);
  });
});

describe('mejor jugador', () => {
  test('da el mismo orden y los mismos puntajes que el dashboard', async () => {
    const { puestos } = await crearDatos(apiFalsa(), CLUB).mejorJugador();
    assert.deepEqual(
      puestos.map((p) => [p.nombre, Math.round(p.puntaje * 10) / 10]),
      Object.entries(golden),
    );
  });
  test('avisa los empates y el liderato sin confirmar', () => {
    const datos = { minimo: 5, puestos: ['Uno', 'Dos', 'Tres'].map((nombre, i) => ({ id: i, nombre, puntaje: 60 - i })) };
    assert.match(textoMejorJugador(datos, { empates: [{ start: 0, end: 1 }], firme: false }), /🥇 Uno: 60,0[\s\S]*\*Empate técnico:\* Uno y Dos$/);
    assert.match(textoMejorJugador(datos, { empates: [{ start: 1, end: 2 }], firme: false }), /:\* Dos y Tres\n_Primer puesto por confirmar_$/);
    assert.doesNotMatch(textoMejorJugador(datos, { empates: [], firme: true }), /Empate|confirmar/);
    assert.match(textoMejorJugador({ minimo: 5, puestos: [] }, null), /Nadie llega/);
  });
});

describe('comparar', () => {
  const jugadores = [jugador(1, 'Ana_Uno'), jugador(2, 'Ana_Dos', { matches: 2 }), jugador(3, 'José')];
  const datos = { jugadores, minimo: 5, puestos: [{ id: 1, nombre: 'Ana_Uno', puntaje: 61.26 }] };
  test('busca sin tildes ni signos y prefiere el nombre completo', () => {
    assert.deepEqual(
      buscarJugador('jose', jugadores).map((j) => j.person_id),
      [3],
    );
    assert.deepEqual(
      buscarJugador('ana uno', jugadores).map((j) => j.person_id),
      [1],
    );
    assert.equal(buscarJugador('ana', jugadores).length, 2);
    assert.equal(buscarJugador('--', jugadores).length, 0);
  });
  test('muestra los datos y explica por qué falta un puntaje', () => {
    const texto = textoComparar(['ana uno', 'ana dos'], datos);
    assert.match(texto, /\*Mejor jugador:\* 61,3 \/ sin puntaje\n\*Partidos:\* 10 \/ 2\n\*Calificación:\* 7,25 \/ 7,25/);
    assert.match(texto, /_Puntaje: mínimo 5 PJ_$/);
  });
  test('nombres repetidos, desconocidos o iguales', () => {
    assert.match(textoComparar(['ana', 'jose'], datos), /varios jugadores.*Ana_Uno y Ana_Dos/);
    assert.match(textoComparar(['jose', 'nadie'], datos), /No encontré a "nadie"/);
    assert.match(textoComparar(['jose', 'José'], datos), /distintos/);
  });
});

describe('el bot completo', () => {
  test('responde las tres consultas, solo con el club configurado y sin caché vieja', async () => {
    const api = apiFalsa();
    const responder = crearBot(crearDatos(api, CLUB), assert.fail);
    const [ultimo, mejor, comparar, ayuda] = await Promise.all(['último partido', 'mejor jugador', 'comparar jugador a con jugador b', 'algo raro'].map(responder));
    assert.match(ultimo, /contra Rival/);
    assert.match(mejor, /🥇 Jugador A: 73,1/);
    assert.match(comparar, /^Jugador A \/ Jugador B\n\n\*Mejor jugador:\* 73,1 \/ 51,9/);
    assert.equal(ayuda, AYUDA);
    assert.equal(api.llamadas.cache, 4, 'cada consulta de datos descarta lo guardado, también la que busca nombres');
    assert.ok(api.llamadas.clubes.every((id) => id === 1));
    for (const texto of [ultimo, mejor, comparar, ayuda]) assert.doesNotMatch(texto, /Otro club/);
  });
  test('atiende de a una pregunta', async () => {
    let activas = 0;
    let maximo = 0;
    const responder = crearBot({
      ultimoPartido: async () => {
        maximo = Math.max(maximo, ++activas);
        await new Promise((r) => setTimeout(r, 5));
        activas--;
        return null;
      },
    });
    await Promise.all([responder('último partido'), responder('último partido')]);
    assert.equal(maximo, 1);
  });
  test('un fallo da un mensaje claro, sin detalles, y no bloquea la pregunta siguiente', async () => {
    const errores = [];
    const api = apiFalsa({
      getRatingsTimeline: async () => {
        throw new Error('Supabase respondió 500: detalle interno');
      },
    });
    const responder = crearBot(crearDatos(api, CLUB), (e) => errores.push(e));
    assert.equal(await responder('último partido'), ERROR);
    assert.equal(await responder('mejor jugador'), ERROR);
    assert.equal(await responder('ayuda'), AYUDA);
    assert.equal(errores.length, 2);
    assert.equal(await crearBot(crearDatos(apiFalsa(), 'No existe'))('último partido'), ERROR);
  });
});
