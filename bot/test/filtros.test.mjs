import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cantidadDe, crearBot, entender, resolver } from '../bot.js';
import { crearInterprete, validar } from '../interprete.js';
import { dashboardLink } from '../../dashboard/links.js';

const A = 'Mayo [Ñ]+';
const B = 'Liga.7';
const goles = { dato: 'goals', orden: 'mayor' };
const asistencias = { dato: 'assists', orden: 'mayor' };

test('cantidades y signos en las frases fijas', () => {
  for (const [frase, cantidad] of [
    ['últimos 0 partidos', 0],
    ['ultimos cero juegos', 0],
    ['ÚLTIMOS 1 PARTIDO', 1],
    ['últimos dos encuentros', 2],
    ['¡ÚLTIMOS OCHO PARTIDOS!', 8],
    ['los últimos 78 partidos', 78],
    ['los setenta y ocho últimos partidos', 78],
    ['últimos veintidós partidos', 22],
    ['últimos dieciséis partidos', 16],
    ['últimos 100 partidos', 100],
    ['últimos cien partidos', 100],
    ['últimos ciento uno partidos', 101],
    ['últimos 101 partidos', 101],
    ['últimos 100000 partidos', 100000],
    ['los últimos partidos', 5],
  ]) {
    assert.equal(cantidadDe(frase), cantidad, frase);
    assert.deepEqual(entender(frase), cantidad === 0 ? { tipo: 'aviso', motivo: 'periodo' } : { tipo: 'ultimos', cantidad }, frase);
  }
  for (const [frase, consulta] of [
    ['quién va de primero en el ranking?', { tipo: 'mejor' }],
    ['compara a Uno, Dos y Tres', { tipo: 'aviso', motivo: 'varios' }],
    ['contra quién jugamos la última vez y cómo quedó', { tipo: 'ultimo' }],
    ['cómo le está yendo a Uno', { tipo: 'reciente', nombres: ['Uno'], cantidad: 5 }],
    ['precisión de pase de Uno en los últimos 101 partidos', { tipo: 'reciente', nombres: ['Uno'], cantidad: 101, datos: [{ dato: 'pass_accuracy_pct', orden: 'mayor' }] }],
    ['cómo jugó Uno en el último partido', { tipo: 'reciente', nombres: ['Uno'], cantidad: 1 }],
    ['gracias crack', { tipo: 'aviso', motivo: 'gracias' }],
    ['cuántas rojas tiene Uno', { tipo: 'jugador', nombres: ['Uno'], datos: [{ dato: 'red_cards', orden: 'mayor' }] }],
    ['¿QUIÉN FUE EL MEJOR DE LOS ÚLTIMOS 8 PARTIDOS?', { tipo: 'mejor', cantidad: 8 }],
    ['el mejor del último partido.', { tipo: 'ultimo' }],
    ['¿cómo quedó el último partido?', { tipo: 'ultimo' }],
    ['peor jugador del ultimo partido', { tipo: 'dato', datos: [{ dato: 'avg_rating', orden: 'peor' }], cantidad: 1 }],
    ['más asistencias del último partido', { tipo: 'dato', datos: [asistencias], cantidad: 1 }],
    [`datos de ${A} del último partido`, { tipo: 'reciente', nombres: [A], cantidad: 1 }],
    [`datos de ${B}`, { tipo: 'jugador', nombres: [B] }],
    ['datos de Mayo', { tipo: 'jugador', nombres: ['Mayo'] }],
    ['datos de Liga de Niebla', { tipo: 'jugador', nombres: ['Liga de Niebla'] }],
    [`Comparar ${A} vs. ${B} en los últimos 78 partidos.`, { tipo: 'comparar', nombres: [A, B], cantidad: 78 }],
    [`Compara ${A} con ${B} en goles en los últimos 2 partidos`, { tipo: 'comparar', nombres: [A, B], datos: [goles], cantidad: 2 }],
    [`compara ${A} contra ${B} en los últimos dos partidos por goles`, { tipo: 'comparar', nombres: [A, B], datos: [goles], cantidad: 2 }],
    [`compara ${A} con ${B}, últimos dos partidos, por goles`, { tipo: 'comparar', nombres: [A, B], datos: [goles], cantidad: 2 }],
  ]) {
    assert.deepEqual(entender(frase), consulta, frase);
  }
});

test('los filtros que no existen reciben un aviso sin consultar al agente', async () => {
  for (const [motivo, frases] of [
    [
      'periodo',
      [
        'mejor jugador de noviembre',
        'más goles del mes',
        'mejor en 2026',
        'goles del 12/11',
        'mejor jugador de esta temporada',
        'MVP de los últimos 3 meses',
        `datos de ${A} en mayo`,
        'mejor de los últimos cero partidos',
      ],
    ],
    [
      'filtro',
      [
        'goleadores en liga',
        'mejor de los últimos 8 partidos amistosos',
        'mejor arquero de los últimos 8 partidos',
        'menos goles con mínimo de dos partidos',
        'goleadores en las victorias',
        'datos del último partido de visitante',
        'mejor en los primeros 8 partidos',
        'goleadores contra Niebla',
        `compara ${A} con ${B} como lateral`,
      ],
    ],
  ]) {
    for (const frase of frases) assert.deepEqual(await resolver(frase, assert.fail), { tipo: 'aviso', motivo }, frase);
  }
  for (const frase of ['qué tal estuvo Neblina en el último partido', 'quién tuvo más rebotes en los últimos ocho partidos']) {
    assert.deepEqual(await resolver(frase, async () => null), { tipo: 'aviso', motivo: 'filtro' }, frase);
  }
});

test('las salidas incoherentes se corrigen o se rechazan enteras', () => {
  for (const [frase, salida, consulta] of [
    ['quién va arriba en los últimos ocho partidos', { consulta: 'mejor', cantidad: 3 }, { tipo: 'mejor', cantidad: 8 }],
    ['resultados de los últimos 100000 partidos', { consulta: 'ultimo', cantidad: 1 }, { tipo: 'ultimos', cantidad: 100000 }],
    ['qué tal el equipo en los últimos 0 partidos', { consulta: 'mejor' }, { tipo: 'aviso', motivo: 'periodo' }],
    ['quién dio más asistencias del último partido', { consulta: 'ultimo', datos: [asistencias] }, { tipo: 'dato', datos: [asistencias], cantidad: 1 }],
    ['más goles en los últimos 8 partidos', { consulta: 'mejor', datos: [goles] }, { tipo: 'dato', datos: [goles], cantidad: 8 }],
    [`cuántos goles hizo ${A} en los últimos dos partidos`, { consulta: 'mejor', datos: [goles], nombres: [A] }, { tipo: 'reciente', nombres: [A], datos: [goles], cantidad: 2 }],
    [`quién fue mejor en goles, ${A} o ${B}, en los últimos 78 partidos`, { consulta: 'ultimo', datos: [goles], nombres: [A, B] }, { tipo: 'comparar', nombres: [A, B], datos: [goles], cantidad: 78 }],
    [`quién fue mejor entre ${A} y ${B}`, { consulta: 'mejor', nombres: [A, 'Inventado'] }, null],
    ['cómo jugó Nubecita', { consulta: 'jugador', nombres: ['Nube'] }, null],
    ['quién fue mejor en goles', { consulta: 'mejor', datos: [{ dato: 'inventado', orden: 'mayor' }] }, null],
  ]) {
    assert.deepEqual(validar(salida, frase), consulta, frase);
  }
});

test('del agente a las lecturas, los títulos y los enlaces', async () => {
  const lecturas = [];
  const filas = [
    { person_id: 1, person_name: A, matches: 8, club_matches: 100, goals: 7, assists: 3 },
    { person_id: 2, person_name: B, matches: 4, club_matches: 100, goals: 2, assists: 1 },
  ];
  const datos = {
    enlace: (destino) => dashboardLink({ club: 1, ...destino }),
    nombres: async () => (lecturas.push(['nombres']), filas),
    jugadores: async (n) => (lecturas.push(['jugadores', n]), filas),
    mejorJugador: async (n) => (lecturas.push(['mejor', n]), { jugadores: filas, puestos: [], minimo: 5 }),
    ultimosPartidos: async (n) => {
      lecturas.push(['partidos', n]);
      return { partidos: Array.from({ length: n }, (_, i) => ({ match_id: String(i + 1) })), filas: [{ ...filas[0], match_id: '1' }] };
    },
  };
  for (const [frase, salida, llamadas, titulo, contenido, enlace] of [
    [
      'quién va arriba en los últimos 101 partidos',
      { consulta: 'mejor' },
      [['nombres'], ['mejor', 100]],
      '*Mejor jugador* · últimos 100 partidos',
      'Reviso hasta 100 partidos.',
      { view: 'best', ultimos: '100' },
    ],
    [
      'quién más anotó en los últimos 78 juegos',
      { consulta: 'mejor', datos: [goles] },
      [['nombres'], ['jugadores', 78]],
      '*Goles* · últimos 78 partidos',
      `🥇 ${A}: 7`,
      { dato: 'goals', orden: 'desc', ultimos: '78' },
    ],
    [
      `¿quién asistió más: ${A} o ${B} en los últimos ocho partidos?`,
      { consulta: 'dato', datos: [asistencias], nombres: [A, B] },
      [['nombres'], ['nombres'], ['mejor', 8]],
      `${A} / ${B} · últimos 8 partidos`,
      '*Asistencias:* 3 / 1',
      { a: '1', b: '2', ultimos: '8', dato: 'assists' },
    ],
    [
      `cuántos goles hizo ${A} en los últimos dos partidos`,
      { consulta: 'jugador', nombres: [A], datos: [goles] },
      [['nombres'], ['partidos', 2], ['nombres'], ['jugadores', 2]],
      `${A} · últimos 2 partidos`,
      '*Goles:* 7',
      { jugador: '1', ultimos: '2', dato: 'goals' },
    ],
  ]) {
    const interpretar = crearInterprete({
      cuenta: 'cuenta-inventada',
      token: 'token-inventado',
      pedir: async () => Response.json({ result: { response: salida } }),
    });
    const [primera, ...lineas] = (await crearBot(datos, assert.fail, interpretar)(frase)).split('\n');
    assert.equal(primera, titulo, frase);
    assert.ok(lineas.join('\n').includes(contenido), frase);
    assert.deepEqual(Object.fromEntries(new URL(lineas.at(-1)).searchParams), { club: '1', ...enlace }, frase);
    assert.deepEqual(lecturas.splice(0), llamadas, frase);
  }
});
