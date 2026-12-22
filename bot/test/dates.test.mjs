// Preguntas por fecha, en días de Colombia, y tablas que premian la precisión y no jugar más partidos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearBot, resolver } from '../bot.js';
import { crearDatos } from '../datos.js';
import { separarFecha } from '../fechas.js';

// Martes 22 de diciembre de 2026, 12:50 p. m. en Colombia.
const AHORA = Date.parse('2026-12-22T17:50:00Z');
const NOMBRES = ['Nube', 'Lince', 'Zorro_7', 'Julio', 'Sabado_10'];
const rangoDe = (texto, ahora = AHORA) => {
  const r = separarFecha(texto, ahora, NOMBRES)?.rango;
  return r && [r.desde?.slice(0, 13) ?? null, r.hasta?.slice(0, 13) ?? null];
};
const pedir = (texto) =>
  resolver(
    texto,
    () => assert.fail('no hace falta el modelo'),
    assert.fail,
    async () => NOMBRES,
    () => AHORA,
  );

test('cada fecha es el rango correcto en Colombia', () => {
  for (const [texto, desde, hasta] of [
    ['goles de hoy', '2026-12-22T05', '2026-12-23T05'],
    ['goles el día de ayer', '2026-12-21T05', '2026-12-22T05'],
    ['goles anoche', '2026-12-21T23', '2026-12-22T11'],
    ['goles esta tarde', '2026-12-22T17', '2026-12-22T23'],
    ['goles de anteayer', '2026-12-20T05', '2026-12-21T05'],
    ['goles el sábado', '2026-12-19T05', '2026-12-20T05'],
    ['goles el martes', '2026-12-22T05', '2026-12-23T05'],
    ['goles el martes pasado', '2026-12-15T05', '2026-12-16T05'],
    ['goles el fin de semana', '2026-12-19T05', '2026-12-21T05'],
    ['goles de esta semana', '2026-12-21T05', null],
    ['goles de la semana pasada', '2026-12-14T05', '2026-12-21T05'],
    ['goles del mes', '2026-12-01T05', null],
    ['goles del mes pasado', '2026-11-01T05', '2026-12-01T05'],
    ['goles en noviembre', '2026-11-01T05', '2026-12-01T05'],
    ['goles del 20/12', '2026-12-20T05', '2026-12-21T05'],
    ['goles del 20 de diciembre de 2026', '2026-12-20T05', '2026-12-21T05'],
    ['goles del 31/12', '2025-12-31T05', '2026-01-01T05'],
    ['goles desde el lunes', '2026-12-21T05', null],
    ['goles en los últimos 3 días', '2026-12-20T05', null],
    ['goles en 2026', '2026-01-01T05', '2027-01-01T05'],
  ])
    assert.deepEqual(rangoDe(texto), [desde, hasta], texto);
  // A las 11 p. m. del 31 en Colombia ya es otro año en UTC.
  assert.deepEqual(rangoDe('goles de hoy', Date.parse('2027-01-01T04:00:00Z')), ['2026-12-31T05', '2027-01-01T05']);
  assert.deepEqual(rangoDe('goles del mes pasado', Date.parse('2027-01-05T12:00:00Z')), ['2026-12-01T05', '2027-01-01T05']);
});

test('lo que no es una fecha, o no se puede separar, no se inventa', async () => {
  for (const texto of ['datos de Julio', 'goles de Sabado_10', 'goles de Nube', 'datos de Hoyos', 'goles en los últimos 5 partidos']) assert.equal(separarFecha(texto, AHORA, NOMBRES), null, texto);
  for (const texto of ['goles del 31/02', 'goles hasta ayer', 'goles entre ayer y hoy', 'goles antes de enero', 'goles de los últimos 5 partidos de ayer'])
    assert.deepEqual(await pedir(texto), { tipo: 'aviso', motivo: 'periodo' }, texto);
  // Quien se llama como una fecha: el nombre manda, salvo que la frase diga "en" o "el".
  assert.deepEqual(rangoDe('goles en julio'), ['2026-07-01T05', '2026-08-01T05']);
  assert.deepEqual((await pedir('/jugador Sabado 10 ayer')).nombres, ['Sabado_10']);
  assert.deepEqual(await pedir('quién es el mejor hoy en día'), { tipo: 'mejor' });
});

test('la fecha sirve con cualquier consulta y con los comandos', async () => {
  for (const [texto, tipo, nombres, dato] of /** @type {[string, string, string[]?, string?][]} */ ([
    ['datos de pases de cada jugador el día de hoy', 'dato', undefined, 'passes_made'],
    ['hoy quién dio más asistencias?', 'dato', undefined, 'assists'],
    ['hoy', 'ultimos'],
    ['cómo nos fue ayer', 'ultimos'],
    ['último partido de ayer', 'ultimo'],
    ['mejor jugador de esta semana', 'mejor'],
    ['goles de Nube el sábado', 'reciente', ['Nube'], 'goals'],
    ['comparar Nube con Lince en goles esta semana', 'comparar', ['Nube', 'Lince'], 'goals'],
    ['qué hizo mal Nube este mes', 'balance', ['Nube']],
    ['/top pases hoy', 'dato', undefined, 'passes_made'],
    ['/ultimo hoy', 'ultimos'],
    ['/bienmal ayer', 'balance', []],
    ['/jugador Zorro 7 el sábado', 'reciente', ['Zorro_7']],
    ['/comparar Nube Lince diciembre', 'comparar', ['Nube', 'Lince']],
  ])) {
    const p = /** @type {any} */ (await pedir(texto));
    assert.equal(p.tipo, tipo, texto);
    assert.ok(p.rango, texto);
    if (nombres) assert.deepEqual(p.nombres, nombres, texto);
    if (dato) assert.equal(p.datos[0].dato, dato, texto);
  }
  assert.deepEqual(await pedir('/top hoy'), { tipo: 'uso', comando: 'top' });
});

const jugador = (id, nombre, bien, intentos, partidos) => ({
  person_id: id,
  person_name: nombre,
  matches: partidos,
  club_matches: 8,
  passes_made: bien,
  passes_failed: intentos - bien,
  pass_attempts: intentos,
  pass_accuracy_pct: (100 * bien) / intentos,
});
const JUGADORES = [jugador(1, 'Nube', 114, 159, 5), jugador(2, 'Lince', 61, 71, 3)];
const LEIDAS = [];
const DATOS = {
  nombres: async () => JUGADORES,
  jugadores: async (ultimos, fechas) => (LEIDAS.push(fechas), JUGADORES),
  enlace: (destino) => JSON.stringify(destino),
  partidosEntre: async () => ({ fechas: { desde: 'x', hasta: null }, cuantos: 8, recientes: true }),
};

test('las estadísticas de pases premian la precisión, y el total solo si lo piden', async () => {
  const decir = crearBot(/** @type {any} */ (DATOS), assert.fail);
  for (const texto of ['estadísticas de pases de los últimos 8 partidos', '/top pases 8', 'pases de cada jugador hoy'])
    assert.match(await decir(texto), /Precisión de pase[^]*🥇 Lince: 85,9\s% \(61 de 71\)\n🥈 Nube: 71,7\s% \(114 de 159\)\n/, texto);
  assert.match(await decir('quién dio más pases en los últimos 8 partidos'), /Pases completados[^]*🥇 Nube: 114 de 159/);
  const ambos = await decir('ranking de pases acertados y fallados de los últimos 8 partidos');
  assert.match(ambos, /🥇 Lince: 85,9\s% \(61 bien, 10 mal\)\n🥈 Nube: 71,7\s% \(114 bien, 45 mal\)/);
  assert.equal(ambos.match(/Nube/g).length, 1, 'una sola tabla');
});

test('con pocos partidos, o poca diferencia, todos van en la misma tabla', async () => {
  const tabla = (texto, partidos, jugados) => {
    const jugadores = [jugador(1, 'Nube', 114, 159, jugados[0]), jugador(2, 'Lince', 61, 71, jugados[1]), jugador(3, 'Zorro_7', 20, 20, jugados[2])];
    return crearBot(/** @type {any} */ ({ ...DATOS, jugadores: async () => jugadores.map((j) => ({ ...j, club_matches: partidos })) }), assert.fail)(texto);
  };
  for (const [partidos, jugados] of [
    [6, [6, 2, 1]],
    [10, [10, 9, 1]],
    [40, [5, 3, 2]],
  ]) {
    const texto = await tabla(`pases de los últimos ${partidos} partidos`, partidos, jugados);
    assert.match(texto, /🥇 Zorro_7: 100,0\s% \(20 de 20\)\n🥈 Lince[^]*\n🥉 Nube/, String(partidos));
    assert.doesNotMatch(texto, /menos de|Mínimo|minimo=| PJ/);
  }
  // Con muchos partidos, uno suelto no le gana a quien los jugó casi todos.
  const largo = await tabla('pases de los últimos 40 partidos', 40, [40, 30, 2]);
  assert.match(largo, /🥇 Lince[^]*_Con menos de 6 PJ:_\n• Zorro_7: 100,0\s% \(20 de 20\)/);
  assert.match(largo, /"minimo":6/);
  const solo = { ...jugador(1, 'Nube', 20, 20, 1), club_matches: 40 };
  const unico = await crearBot(/** @type {any} */ ({ ...DATOS, jugadores: async () => [solo] }), assert.fail)('pases de los últimos 40 partidos');
  assert.match(unico, /_Con menos de 6 PJ:_\n• Nube/);
  assert.doesNotMatch(unico, /🥇/);
});

test('la respuesta dice la fecha, y el enlace no promete un corte que no tiene', async () => {
  const con = (cambios) => crearBot(/** @type {any} */ ({ ...DATOS, ...cambios }), assert.fail);
  LEIDAS.length = 0;
  const hoy = await con({})('pases de hoy');
  assert.match(hoy, /· hoy \(\d+\/\d+\), 8 partidos/);
  assert.match(hoy, /"ultimos":8/);
  assert.deepEqual(LEIDAS, [{ desde: 'x', hasta: null }]);
  const viejo = await con({ partidosEntre: async () => ({ fechas: {}, cuantos: 8, recientes: false }) })('pases de ayer');
  assert.match(viejo, /El enlace abre todos los partidos[^]*"ultimos":null/);
  assert.match(await con({ partidosEntre: async () => ({ fechas: {}, cuantos: 0, recientes: false }) })('pases de ayer'), /^No hay partidos guardados: ayer/);
  assert.match(await con({ partidosEntre: async () => null })('pases de la temporada 9'), /^No tengo registrada la temporada 9/);
});

test('una temporada se busca por su número, la actual o la anterior', async () => {
  const pedidos = [];
  const api = {
    invalidateReadCache() {},
    getClubs: async () => [{ club_id: 1, name: 'Club' }],
    getSeasons: async () => [
      { season_no: 3, started_at: 'c', ended_at: null },
      { season_no: 2, started_at: 'b', ended_at: 'c' },
    ],
    getMatches: async (f) => (pedidos.push([f.from, f.to]), [{ match_id: 'm' }]),
    getRecentMatches: async () => [{ match_id: 'm' }],
  };
  const datos = crearDatos(/** @type {any} */ (api), 'Club');
  for (const temporada of [0, -1, 2]) assert.equal((await datos.partidosEntre({ desde: null, hasta: null, nombre: '', temporada })).cuantos, 1);
  assert.deepEqual(pedidos, [
    ['c', null],
    ['b', 'c'],
    ['b', 'c'],
  ]);
  assert.equal(await datos.partidosEntre({ desde: null, hasta: null, nombre: '', temporada: 9 }), null);
});

test('un periodo largo se lee completo, y el último de un día es solo ese partido', async () => {
  const todos = Array.from({ length: 450 }, (_, i) => ({
    match_id: String(i),
    played_at: new Date(AHORA - i * 3_600_000).toISOString(),
    outcome: 'win',
    goals_for: 1,
    goals_against: 0,
    opponent_name: `Rival ${i}`,
  }));
  const api = {
    invalidateReadCache() {},
    getClubs: async () => [{ club_id: 1, name: 'Club' }],
    getMatches: async (f) => todos.filter((m) => m.played_at >= f.from && (!f.to || m.played_at < f.to)).slice(0, 200),
    getRecentMatches: async () => todos.slice(0, 1),
    getRatingsTimeline: async () => [],
    getPersonStats: async () => [],
  };
  const datos = crearDatos(/** @type {any} */ (api), 'Club');
  assert.equal((await datos.partidosEntre({ desde: '2026-01-01T05:00:00.000Z', hasta: null, nombre: '' })).cuantos, 450);
  const dia = new Date(AHORA - 100 * 3_600_000).toISOString();
  const texto = await crearBot(/** @type {any} */ ({ ...datos, partidosEntre: async () => ({ fechas: {}, cuantos: 5, recientes: false, ultimo: dia }) }), assert.fail)('último partido de ayer');
  assert.match(texto, /Rival 100\n/);
  assert.doesNotMatch(texto, /Rival 101/);
});
