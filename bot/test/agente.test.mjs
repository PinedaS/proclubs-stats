// Pruebas del agente con respuestas inventadas de Cloudflare y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearBot, entender } from '../bot.js';
import { comprobarAcceso, crearInterprete, guardarAcceso, leerAcceso, sinNumeros, validar } from '../interprete.js';
import { AVISOS, AYUDA, ERROR, SIN_AGENTE, TARDA, columnaDe, sentido, textoDato, textoJugador } from '../respuestas.js';

const ACCESO = { cuenta: 'a'.repeat(32), token: 'token-inventado-para-pruebas' };
const responde = (response, estado = 200) => new Response(JSON.stringify({ result: { response } }), { status: estado });
const jugador = (id, nombre, datos = {}) => ({ person_id: id, person_name: nombre, goals: 0, assists: 0, matches: 10, avg_rating: 7.25, mom_count: 1, ...datos });

describe('consultas nuevas', () => {
  const jugadores = [jugador(1, 'Uno', { goals: 3 }), jugador(2, 'Dos', { goals: 9, matches: 1 }), jugador(3, 'Tres')];
  test('se piden con frases fijas', () => {
    assert.deepEqual(entender('¿Goleadores?'), { tipo: 'dato', dato: 'goals', orden: 'mayor' });
    assert.deepEqual(entender('Datos de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
    assert.deepEqual(entender('estadísticas de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
  });
  test('goleadores ordena de más a menos y los empatados comparten puesto', () => {
    const lista = [jugador(1, 'A', { goals: 5, matches: 1 }), jugador(2, 'B', { goals: 5 }), jugador(3, 'C', { goals: 9 }), jugador(4, 'D', { goals: null })];
    assert.equal(textoDato(columnaDe('goals'), 'mayor', lista, null), 'Goles · todos los partidos\nVa de más a menos.\n1. C: 9 en 10 partidos\n2. A: 5 en 1 partido\n2. B: 5 en 10 partidos');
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
  test('las proporciones exigen un mínimo de partidos, y lo experimental se avisa', () => {
    const lista = [
      jugador(1, 'Poco', { club_matches: 40, matches: 2, pass_accuracy_pct: 100, dribbles_exp_p90: 9 }),
      jugador(2, 'Fijo', { club_matches: 40, matches: 30, pass_accuracy_pct: 81.25, dribbles_exp_p90: 1.5 }),
    ];
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'mejor', lista, null), /mejor a peor\.\n1\. Fijo: 81,3 %\nCon al menos 6 partidos\.$/);
    assert.match(textoDato(columnaDe('dribbles_exp_p90'), 'mayor', lista, null), /\*.*\n[\s\S]*experimental/);
    assert.match(textoDato(columnaDe('red_cards'), 'mayor', [jugador(1, 'A', { red_cards: 0 })], 10, 40), /últimos 10 partidos\nTodos están en cero/);
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'mejor', lista, 10, 40), /Reviso hasta 10 partidos\.$/);
    assert.match(textoDato(columnaDe('pass_accuracy_pct'), 'peor', [], 5), /últimos 5 partidos\nNadie/);
  });
  test('se pide un dato con su nombre, sin agente', () => {
    assert.deepEqual(entender('¿Quién tiene más asistencias?'), { tipo: 'dato', dato: 'assists', orden: 'mayor' });
    assert.deepEqual(entender('peor precisión de pase'), { tipo: 'dato', dato: 'pass_accuracy_pct', orden: 'peor' });
    assert.deepEqual(entender('peor jugador'), { tipo: 'mejor', orden: 'peor' });
    assert.deepEqual(entender('¿Quién fue el mejor jugador de noviembre?'), { tipo: 'aviso', motivo: 'periodo' });
    assert.deepEqual(entender('para ti quién es el mejor jugador'), { tipo: 'mejor', aproximada: true });
    assert.equal(entender('más ganas').tipo, 'ayuda');
  });
  test('datos de un jugador, con y sin puntaje', () => {
    const datos = { jugadores, minimo: 5, puestos: [{ id: 1, nombre: 'Uno', puntaje: 61.26 }] };
    assert.match(textoJugador('uno', datos), /^Uno · todos los partidos\nMejor jugador: 61,3\nPartidos: 10\n[\s\S]*Goles: 3/);
    assert.match(textoJugador('dos', datos), /sin puntaje[\s\S]*al menos 5 partidos/);
    assert.match(textoJugador('nadie', datos), /No encontré a "nadie"/);
  });
});

describe('lo que se envía a Cloudflare', () => {
  test('solo la pregunta, sin teléfonos ni menciones', async () => {
    const pedidos = [];
    const interpretar = crearInterprete({
      ...ACCESO,
      pedir: async (url, opciones) => (pedidos.push({ url, opciones }), responde({ consulta: 'dato', nombres: [], cantidad: 0, dato: 'goals', orden: 'mayor' })),
    });
    assert.deepEqual(await interpretar('quién la mete más @573001234567 o +57 300 123-4567'), { tipo: 'dato', dato: 'goals', orden: 'mayor', cantidad: null });
    const [{ url, opciones }] = pedidos;
    assert.ok(url.startsWith(`https://api.cloudflare.com/client/v4/accounts/${ACCESO.cuenta}/ai/run/@cf/`));
    const { messages, chat_template_kwargs } = JSON.parse(opciones.body);
    assert.equal(chat_template_kwargs.enable_thinking, false, 'con razonamiento no alcanza a contestar');
    assert.equal(messages.length, 2);
    assert.equal(messages[1].content, 'quién la mete más o');
    assert.doesNotMatch(opciones.body, /300|4567|token-inventado/);
  });
  test('conserva los nombres con números y no envía textos vacíos', async () => {
    assert.equal(sinNumeros('cómo va Jugador061298'), 'cómo va Jugador061298');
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
      { consulta: 'dato', dato: 'ninguno', orden: 'mayor' },
      { consulta: 'dato', dato: 'person_name', orden: 'mayor' },
      { consulta: 'dato', dato: 'goals', orden: 'raro' },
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
  const datos = { ultimoPartido: async () => null, enlace: () => 'https://ejemplo', jugadores: async () => [jugador(1, 'Uno', { goals: 3 })] };
  test('las frases fijas no lo usan y las demás sí', async () => {
    const textos = [];
    const responder = crearBot(datos, assert.fail, async (t) => (textos.push(t), { tipo: 'dato', dato: 'goals', orden: 'mayor' }));
    assert.match(await responder('último partido'), /no hay partidos/);
    assert.match(await responder('quién la mete más'), /1\. Uno: 3/);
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
      assert.match(await responder('goleadores'), /1\. Uno/);
    }
    assert.equal(avisos.length, 2);
    assert.match(avisos[0], /agente.*429/);
    assert.doesNotMatch(avisos.join(), /algo raro|token-inventado/);
  });
  test('lo que no tiene consulta recibe su propia respuesta', async () => {
    for (const motivo of Object.keys(AVISOS)) {
      const responder = crearBot(datos, assert.fail, crearInterprete({ ...ACCESO, pedir: async () => responde({ consulta: motivo, nombres: [] }) }));
      assert.equal(await responder('algo raro'), AVISOS[motivo]);
    }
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
        async () => ({ tipo: 'dato', dato: 'goals', orden: 'mayor' }),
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
