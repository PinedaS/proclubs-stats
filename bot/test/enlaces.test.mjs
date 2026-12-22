// Cada respuesta lleva al lugar del dashboard donde está ese dato. Datos inventados y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { makeFixture } from '../../dashboard/test/fixture.mjs';
import { DASHBOARD_URL, dashboardLink, readFilterLink, readLink, withoutLink } from '../../dashboard/links.js';
import { crearBot } from '../bot.js';
import { crearDatos } from '../datos.js';

const fx = makeFixture();
const partidos = [...new Map(fx.timeline.map((t) => [t.match_id, { ...t, opponent_name: 'Rival' }])).values()].reverse();
const api = {
  EXTRA_COUNTERS: [],
  invalidateReadCache() {},
  getClubs: async () => [{ club_id: 7, name: 'Club' }],
  getRecentMatches: async (_club, n) => partidos.slice(0, n),
  getNthLatestMatchDate: async (_f, n) => partidos[n - 1].played_at,
  loadDivisionContext: async () => {},
  getMembers: async () => [],
  // El último jugó muy poco: así la tabla sí pide un mínimo.
  getPersonStats: async () => fx.ranking.map((r, i, todos) => ({ ...r, goals: i, club_matches: 40, matches: i === todos.length - 1 ? 1 : 30 })),
  getPersonRecords: async () => [],
  getRelativeStats: async () => [],
  getRatingsTimeline: async (f) => fx.timeline.filter((t) => !f.from || t.played_at >= f.from),
  getPlayerPhotos: async () => new Map(),
  getOpponentPlayers: async () => [],
};
const responder = crearBot(crearDatos(/** @type {any} */ (api), 'Club'), assert.fail);
const enlaceDe = async (pregunta) => {
  const url = /\n(https:\S+)$/.exec(await responder(pregunta))?.[1];
  return url ? Object.fromEntries(new URL(url).searchParams) : null;
};
const id = (nombre) => String(fx.ranking.find((r) => r.person_name === nombre).person_id);

describe('enlaces del bot', () => {
  test('cada consulta abre su dato, en el club del bot', async () => {
    const club = '7';
    const ultimo = partidos[0].match_id;
    assert.deepEqual(await enlaceDe('último partido'), { club, partido: ultimo });
    assert.deepEqual(await enlaceDe('últimos 3 partidos'), { club, view: 'matches', ultimos: '3' });
    assert.deepEqual(await enlaceDe('mejor jugador'), { club, view: 'best' });
    assert.deepEqual(await enlaceDe('goleadores'), { club, dato: 'goals', orden: 'desc' });
    assert.deepEqual(await enlaceDe('menos goles'), { club, dato: 'goals', orden: 'asc', minimo: '6' });
    assert.deepEqual(await enlaceDe('datos de Jugador A'), { club, jugador: id('Jugador A') });
    assert.deepEqual(await enlaceDe('datos de Jugador A en los últimos 4 partidos'), { club, jugador: id('Jugador A'), ultimos: '4' });
    assert.deepEqual(await enlaceDe('comparar Jugador A con Jugador B'), { club, a: id('Jugador A'), b: id('Jugador B') });
  });
  test('sin un destino claro no hay enlace', async () => {
    for (const pregunta of ['hola', 'datos de nadie', 'datos de jugador', 'comparar Jugador A con Jugador A']) assert.equal(await enlaceDe(pregunta), null, pregunta);
  });
  test('mejor, comparar y dato usan el mismo corte en la lectura y el enlace', async () => {
    const cortes = [];
    const datos = crearDatos(
      {
        ...api,
        getNthLatestMatchDate: async (f, n) => {
          cortes.push(n);
          return api.getNthLatestMatchDate(f, n);
        },
        getPersonStats: async (f) => {
          cortes.push(f.from);
          return api.getPersonStats(f);
        },
      },
      'Club',
    );
    const responder = crearBot(datos, assert.fail);
    for (const [frase, destino, comparacion] of [
      ['quién fue el mejor de los últimos 8 partidos', { view: 'best' }, false],
      ['más goles en los últimos 8 partidos', { dato: 'goals', orden: 'desc' }, false],
      ['comparar Jugador A con Jugador B por goles en los últimos 8 partidos', { a: id('Jugador A'), b: id('Jugador B'), dato: 'goals' }, true],
    ]) {
      const texto = await responder(frase);
      assert.match(texto.split('\n')[0], / · últimos 8 partidos$/);
      const enlace = new URL(texto.split('\n').at(-1));
      assert.deepEqual(Object.fromEntries(enlace.searchParams), { club: '7', ultimos: '8', ...destino });
      assert.deepEqual(cortes.splice(0), [...(comparacion ? [null] : []), 8, partidos[7].played_at]);
    }
  });
});

describe('links.js', () => {
  test('lo que se arma es lo que se lee', () => {
    const { search } = new URL(dashboardLink({ club: 7, dato: 'goals', orden: 'asc', ultimos: 5, minimo: null }));
    assert.deepEqual(readLink(search), { dato: 'goals', dir: 1, jugador: null, partido: null });
    assert.equal(readFilterLink(search).lastN, 5);
  });
  test('ignora valores inválidos y quita solo el destino', () => {
    assert.deepEqual(readLink('?jugador=-1&orden=x'), { dato: null, dir: -1, jugador: null, partido: null });
    assert.equal(readFilterLink('?ultimos=5000').lastN, null);
    assert.equal(withoutLink(`${DASHBOARD_URL}?club=7&dato=goals&orden=asc&view=best#x`), `${DASHBOARD_URL}?club=7&view=best#x`);
  });
});
