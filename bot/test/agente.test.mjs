// Pruebas del agente con respuestas inventadas de Cloudflare y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearBot, entender } from '../bot.js';
import { comprobarAcceso, crearInterprete, guardarAcceso, leerAcceso, sinNumeros, validar } from '../interprete.js';
import { AVISOS, AYUDA, ERROR, SIN_AGENTE, SIN_CUOTA, TARDA, columnaDe, sentido, textoDato, textoJugador } from '../respuestas.js';

const ACCESO = { cuenta: 'a'.repeat(32), token: 'token-inventado-para-pruebas' };
const responde = (response, estado = 200) => new Response(JSON.stringify({ result: { response } }), { status: estado });
const jugador = (id, nombre, datos = {}) => ({ person_id: id, person_name: nombre, goals: 0, assists: 0, matches: 10, avg_rating: 7.25, mom_count: 1, ...datos });

describe('consultas nuevas', () => {
  const jugadores = [jugador(1, 'Uno', { goals: 3 }), jugador(2, 'Dos', { goals: 9, matches: 1 }), jugador(3, 'Tres')];
  test('se piden con frases fijas', () => {
    assert.deepEqual(entender('¿Goleadores?'), { tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }] });
    assert.deepEqual(entender('Datos de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
    assert.deepEqual(entender('estadísticas de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
  });
  test('goleadores ordena de más a menos y los empatados comparten puesto', () => {
    const lista = [jugador(1, 'A', { goals: 5, matches: 1 }), jugador(2, 'B', { goals: 5 }), jugador(3, 'C', { goals: 9 }), jugador(4, 'D', { goals: null })];
    assert.equal(textoDato(columnaDe('goals'), 'mayor', lista, null), '*Goles*\n\n🥇 C: 9 · 10 PJ\n🥈 A: 5 · 1 PJ\n🥈 B: 5 · 10 PJ');
  });
  test('mejor y peor respetan los datos en los que menos es mejor', () => {
    const [pase, perdidos] = ['pass_accuracy_pct', 'possession_lost_exp'].map(columnaDe);
    assert.deepEqual(
      ['mayor', 'menor', 'mejor', 'peor'].map((o) => [sentido(pase, o), sentido(perdidos, o)]),
      [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
      ],
    );
  });
  test('las proporciones exigen un mínimo de partidos, y lo experimental lleva *', () => {
    const lista = [
      jugador(1, 'Poco', { club_matches: 40, matches: 2, pass_accuracy_pct: 100, dribbles_exp_p90: 9 }),
      jugador(2, 'Fijo', { club_matches: 40, matches: 30, pass_accuracy_pct: 81.25, dribbles_exp_p90: 1.5 }),
    ];
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'mejor', lista, null), /^\*Precisión de pase\*\n\n🥇 Fijo: 81,3 %\n\n_Mínimo: 6 PJ_$/);
    assert.match(textoDato(columnaDe('dribbles_exp_p90'), 'mayor', lista, null), /^\*[^*\n]+∗\*\n/, 'la marca de experimental no rompe la negrita');
    assert.match(textoDato(columnaDe('red_cards'), 'mayor', [jugador(1, 'A', { red_cards: 0 })], 10, 40), /últimos 10 partidos\n\nTodos están en cero/);
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'mejor', lista, 100, 101), /_Reviso hasta 100 partidos\._$/);
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'peor', [], 5), /últimos 5 partidos \(de peor a mejor\)\n\nNadie/);
  });
  test('se pide un dato con su nombre, sin agente', () => {
    assert.deepEqual(entender('¿Quién tiene más asistencias?'), { tipo: 'dato', datos: [{ dato: 'assists', orden: 'mayor' }] });
    assert.deepEqual(entender('peor precisión de pase'), { tipo: 'dato', datos: [{ dato: 'pass_accuracy_pct', orden: 'peor' }] });
    assert.deepEqual(entender('peor jugador'), { tipo: 'mejor', orden: 'peor' });
    assert.deepEqual(entender('¿Quién fue el mejor jugador de noviembre?'), { tipo: 'aviso', motivo: 'periodo' });
    assert.deepEqual(entender('para ti quién es el mejor jugador'), { tipo: 'mejor', aproximada: true });
    assert.equal(entender('más ganas').tipo, 'ayuda');
  });
  test('datos de un jugador, con y sin puntaje', () => {
    const datos = { jugadores, minimo: 5, puestos: [{ id: 1, nombre: 'Uno', puntaje: 61.26 }] };
    assert.match(textoJugador('uno', datos), /^Uno · 10 partidos\n\n\*Mejor jugador:\* 61,3\n\*Calificación:\* 7,25\n\*Goles:\* 3\n/);
    assert.equal(textoJugador('uno', datos, ['Tiros: 8']), 'Uno\n\nTiros: 8');
    assert.match(textoJugador('dos', datos), /sin puntaje \(mínimo 5 PJ\)/);
    assert.match(textoJugador('nadie', datos), /No encontré a "nadie"/);
  });
});

describe('lo que se envía a Cloudflare', () => {
  test('solo la pregunta, sin teléfonos ni menciones', async () => {
    const pedidos = [];
    const interpretar = crearInterprete({
      ...ACCESO,
      pedir: async (url, opciones) => (pedidos.push({ url, opciones }), responde({ consulta: 'dato', nombres: [], cantidad: 0, datos: [{ dato: 'goals', orden: 'mayor' }] })),
    });
    assert.deepEqual(await interpretar('quién la mete más @573001234567 o +57 300 123-4567'), { tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }], cantidad: null });
    const [{ url, opciones }] = pedidos;
    assert.ok(url.startsWith(`https://api.cloudflare.com/client/v4/accounts/${ACCESO.cuenta}/ai/run/@cf/`));
    const { messages, chat_template_kwargs } = JSON.parse(opciones.body);
    assert.equal(chat_template_kwargs.enable_thinking, false, 'con razonamiento no alcanza a contestar');
    assert.equal(messages.length, 2);
    assert.equal(messages[1].content, 'quién la mete más o');
    assert.doesNotMatch(opciones.body, /300|4567|token-inventado/);
  });
  test('conserva los nombres con números y no envía textos vacíos', async () => {
    assert.equal(sinNumeros('cómo va Jugador0612987'), 'cómo va Jugador0612987');
    assert.equal(await crearInterprete({ ...ACCESO, pedir: assert.fail })('@573001234567'), null);
  });
});

describe('lo que se acepta del modelo', () => {
  test('objeto, texto JSON o formato de OpenAI', async () => {
    const salida = { consulta: 'comparar', nombres: ['ana', 'jose'] };
    const cuerpos = [{ response: salida }, { response: JSON.stringify(salida) }, { choices: [{ message: { content: JSON.stringify(salida) } }] }];
    for (const result of cuerpos) {
      const interpretar = crearInterprete({ ...ACCESO, pedir: async () => new Response(JSON.stringify({ result })) });
      assert.deepEqual(await interpretar('Ana o José?'), { tipo: 'comparar', nombres: ['ana', 'jose'] });
    }
  });
  test('rechaza consultas desconocidas, nombres inventados o de más y basura', () => {
    const rechazos = [
      null,
      'hola',
      { consulta: 'borrar' },
      { consulta: 'constructor' },
      { consulta: 'dato', datos: [] },
      { consulta: 'dato', datos: 'goals' },
      { consulta: 'dato', datos: Array(4).fill({ dato: 'goals', orden: 'mayor' }) },
      { consulta: 'dato', datos: [{ dato: 'ninguno', orden: 'mayor' }] },
      { consulta: 'dato', datos: [{ dato: 'person_name', orden: 'mayor' }] },
      { consulta: 'dato', datos: [{ dato: 'goals', orden: 'raro' }] },
      { consulta: 'ninguna', nombres: [] },
      { consulta: 'jugador', nombres: [] },
      { consulta: 'jugador', nombres: 'ana' },
      { consulta: 'jugador', nombres: ['Pedro'] },
      { consulta: 'jugador', nombres: [''] },
      { consulta: 'comparar', nombres: ['ana', 7] },
      { consulta: 'comparar', nombres: ['ana', 'jose', 'ana'] },
    ];
    for (const salida of rechazos) assert.equal(validar(salida, 'ana o jose'), null, JSON.stringify(salida));
  });
});

describe('el bot con agente', () => {
  const datos = { ultimoPartido: async () => null, nombres: async () => [], enlace: () => 'https://ejemplo', jugadores: async () => [jugador(1, 'Uno', { goals: 3 })] };
  test('las frases fijas no lo usan y las demás sí', async () => {
    const textos = [];
    const responder = crearBot(datos, assert.fail, async (t) => (textos.push(t), { tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }] }));
    assert.match(await responder('último partido'), /no hay partidos/);
    assert.match(await responder('quién la mete más'), /🥇 Uno: 3/);
    assert.deepEqual(textos, ['quién la mete más']);
  });
  test('si no entiende, falla o tarda, muestra la ayuda y sigue atendiendo', async () => {
    const avisos = [];
    // El intervalo hace de conexión abierta: el temporizador de AbortSignal no mantiene vivo el proceso.
    const lento = (_url, { signal }) =>
      new Promise((_, fallar) => {
        const abierta = setInterval(() => {}, 1_000);
        signal.addEventListener('abort', () => (clearInterval(abierta), fallar(signal.reason)));
      });
    const casos = [async () => responde({ consulta: 'otra', nombres: [] }), async () => responde('esto no es JSON'), async () => responde(null, 429), lento];
    for (const pedir of casos) {
      const responder = crearBot(datos, (e) => avisos.push(e.message), crearInterprete({ ...ACCESO, pedir, esperaMs: 20 }));
      const avisados = avisos.length;
      const respuesta = await responder('algo raro');
      assert.equal(respuesta, avisos.length > avisados ? SIN_AGENTE : AYUDA);
      assert.match(await responder('goleadores'), /🥇 Uno/);
    }
    assert.equal(avisos.length, 2);
    assert.match(avisos[0], /agente.*429/);
    assert.doesNotMatch(avisos.join(), /algo raro|token-inventado/);
  });
  test('repite una vez si el modelo se cae, pero no con la cuota agotada', async () => {
    for (const [estado, veces] of [
      [503, 2],
      [429, 1],
    ]) {
      let pedidos = 0;
      const interpretar = crearInterprete({ ...ACCESO, pedir: async () => (pedidos++, responde(null, estado)) });
      await assert.rejects(interpretar('algo raro'), new RegExp(String(estado)));
      assert.equal(pedidos, veces);
    }
    let pedidos = 0;
    const interpretar = crearInterprete({ ...ACCESO, pedir: async () => (pedidos++ ? responde({ consulta: 'mejor', nombres: [] }) : responde(null, 500)) });
    assert.deepEqual(await interpretar('algo raro'), { tipo: 'mejor' });
  });
  test('sin cuota lo dice, no insiste hasta las 7 p. m. y sigue con las frases fijas', async () => {
    let hora = Date.parse('2026-12-22T16:00:00Z');
    let pedidos = 0;
    const pedir = async () => (pedidos++, Response.json({ errors: [{ code: 4006, message: 'daily free allocation' }] }, { status: 429 }));
    const responder = crearBot(datos, () => {}, crearInterprete({ ...ACCESO, pedir, ahora: () => hora }));
    assert.equal(await responder('algo raro'), SIN_CUOTA);
    assert.equal(await responder('qué tal estuvo Uno en el último partido'), SIN_CUOTA);
    assert.match(await responder('goleadores'), /🥇 Uno/);
    assert.equal(pedidos, 1);
    hora = Date.parse('2026-12-23T00:00:00Z');
    await responder('algo raro');
    assert.equal(pedidos, 2);
  });
  test('varios datos en una pregunta: una lista y un enlace por cada uno', async () => {
    const filas = [jugador(1, 'Uno', { passes_failed: 9, shots_missed: 1 }), jugador(2, 'Dos', { passes_failed: 4, shots_missed: 3 })];
    const vistos = [];
    const conDatos = { ...datos, jugadores: async (n) => (vistos.push(n), filas), enlace: (d) => 'https://ejemplo/' + d.dato };
    const salida = { consulta: 'dato', nombres: [], cantidad: 1, datos: ['shots_missed', 'passes_failed'].map((dato) => ({ dato, orden: 'mayor' })) };
    const texto = await crearBot(conDatos, assert.fail, crearInterprete({ ...ACCESO, pedir: async () => responde(salida) }))('quién falló más goles y pases en el último partido');
    assert.match(texto, /^\*Tiros[^\n]* · último partido\n\n1\. Dos: 3[\s\S]*shots_missed\n\n\n\*Pases[^\n]*\n\n1\. Uno: 9[\s\S]*passes_failed$/);
    assert.deepEqual(vistos, [1], 'los datos se leen una sola vez');
  });
  test('el más y el menos de un mismo dato son dos pedidos', () => {
    const datos = ['mayor', 'menor', 'mayor'].map((orden) => ({ dato: 'passes_failed', orden }));
    assert.deepEqual(validar({ consulta: 'dato', datos }, 'x').datos, datos.slice(0, 2));
  });
  test('lo que no tiene consulta recibe su propia respuesta', async () => {
    for (const motivo of Object.keys(AVISOS)) {
      const conNombres = { ...datos, nombres: async () => [] };
      const responder = crearBot(conNombres, assert.fail, crearInterprete({ ...ACCESO, pedir: async () => responde({ consulta: motivo, nombres: [] }) }));
      const conEnlace = ['periodo', 'filtro'].includes(motivo);
      assert.equal(await responder('algo raro'), AVISOS[motivo] + (conEnlace ? '\n\nhttps://ejemplo' : ''));
    }
  });
  test('si no se puede armar el enlace, el aviso sale igual', async () => {
    const avisos = [];
    const sinRed = { ...datos, nombres: () => Promise.reject(new Error('sin red')) };
    assert.equal(
      await crearBot(
        sinRed,
        (e) => avisos.push(e.message),
        async () => ({ tipo: 'aviso', motivo: 'periodo' }),
      )('algo raro'),
      AVISOS.periodo,
    );
    assert.deepEqual(avisos, ['sin red', 'sin red'], 'al buscar los nombres y al armar el enlace');
  });
  test('saludos, gracias y ayuda no gastan el agente', async () => {
    const responder = crearBot(datos, assert.fail, assert.fail);
    assert.deepEqual(await Promise.all(['¡Hola!', 'gracias', 'ayuda', ''].map(responder)), [AVISOS.saludo, AVISOS.gracias, AYUDA, AYUDA]);
  });
  test('una pregunta que venció esperando ya no lee datos', async () => {
    let lecturas = 0;
    let soltar;
    const lentos = { ...datos, jugadores: () => new Promise((listo) => (soltar = () => listo([]))) };
    const otroClub = { ...datos, jugadores: async () => (lecturas++, []) };
    const primera = crearBot(lentos, assert.fail, null, 10)('goleadores');
    const segunda = crearBot(otroClub, assert.fail, null, 10)('goleadores');
    assert.deepEqual(await Promise.all([primera, segunda]), [TARDA, TARDA]);
    soltar();
    await crearBot(datos, assert.fail)('ayuda');
    assert.equal(lecturas, 0);
  });
  test('si los datos se demoran, avisa y la siguiente espera su turno', async () => {
    const orden = [];
    const lentos = { ...datos, jugadores: () => new Promise((listo) => setTimeout(() => (orden.push('datos'), listo([])), 60)) };
    assert.equal(await crearBot(lentos, assert.fail, null, 10)('goleadores'), TARDA);
    assert.deepEqual(orden, []);
    assert.equal(await crearBot(datos, assert.fail)('ayuda'), AYUDA);
    assert.deepEqual(orden, ['datos']);
  });
  test('un fallo de los datos sigue dando el error de siempre', async () => {
    const roto = { jugadores: () => Promise.reject(new Error('detalle')) };
    assert.equal(
      await crearBot(
        roto,
        () => {},
        async () => ({ tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }] }),
      )('quién la mete más'),
      ERROR,
    );
  });
});

describe('el acceso', () => {
  test('se guarda solo para su dueño, y sin él no hay agente', () => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-'));
    try {
      assert.equal(leerAcceso(carpeta), null);
      fs.writeFileSync(path.join(carpeta, 'cloudflare.json'), 'secreto roto', { mode: 0o644 });
      assert.throws(
        () => leerAcceso(carpeta),
        (e) => /dañado/.test(e.message) && !/secreto/.test(e.message),
      );
      guardarAcceso(carpeta, ACCESO);
      assert.equal(fs.statSync(path.join(carpeta, 'cloudflare.json')).mode & 0o777, 0o600);
      assert.deepEqual(leerAcceso(carpeta), ACCESO);
    } finally {
      fs.rmSync(carpeta, { recursive: true });
    }
  });
  test('rechaza valores que no lo parecen', () => {
    assert.throws(() => comprobarAcceso({ ...ACCESO, cuenta: '../otra' }), /Account ID/);
    assert.throws(() => comprobarAcceso({ ...ACCESO, token: 'con espacios y saltos\n' }), /token/);
  });
});
