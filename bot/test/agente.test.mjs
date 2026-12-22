// Pruebas del agente con respuestas inventadas de Cloudflare y sin red.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearBot, entender } from '../bot.js';
import { comprobarAcceso, crearInterprete, guardarAcceso, leerAcceso, sinNumeros, validar } from '../interprete.js';
import { AYUDA, ERROR, textoGoleadores, textoJugador } from '../respuestas.js';

const ACCESO = { cuenta: 'a'.repeat(32), token: 'token-inventado-para-pruebas' };
const responde = (response, estado = 200) => new Response(JSON.stringify({ result: { response } }), { status: estado });
const jugador = (id, nombre, datos = {}) => ({ person_id: id, person_name: nombre, goals: 0, assists: 0, matches: 10, avg_rating: 7.25, mom_count: 1, ...datos });

describe('consultas nuevas', () => {
  const jugadores = [jugador(1, 'Uno', { goals: 3 }), jugador(2, 'Dos', { goals: 9, matches: 1 }), jugador(3, 'Tres')];
  test('se piden con frases fijas', () => {
    assert.deepEqual(entender('¿Goleadores?'), { tipo: 'goleadores' });
    assert.deepEqual(entender('Datos de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
    assert.deepEqual(entender('estadísticas de Uno'), { tipo: 'jugador', nombres: ['Uno'] });
  });
  test('goleadores ordena, omite a quien no ha marcado y dice qué partidos cuenta', () => {
    assert.equal(textoGoleadores(jugadores), 'Goleadores · todos los partidos\n1. Dos: 9 en 1 partido\n2. Uno: 3 en 10 partidos');
    assert.match(textoGoleadores([jugador(3, 'Tres')]), /Nadie/);
  });
  test('los empatados en goles comparten puesto', () => {
    const texto = textoGoleadores([jugador(1, 'A', { goals: 5 }), jugador(2, 'B', { goals: 5 }), jugador(3, 'C', { goals: 1 })]);
    assert.match(texto, /1\. A: 5.*\n1\. B: 5.*\n3\. C: 1/);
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
    const interpretar = crearInterprete({ ...ACCESO, pedir: async (url, opciones) => (pedidos.push({ url, opciones }), responde({ consulta: 'goleadores', nombres: [] })) });
    assert.deepEqual(await interpretar('quién la mete más @573001234567 o +57 300 123-4567'), { tipo: 'goleadores' });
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
  const datos = { ultimoPartido: async () => null, jugadores: async () => [jugador(1, 'Uno', { goals: 3 })] };
  test('las frases fijas no lo usan y las demás sí', async () => {
    const textos = [];
    const responder = crearBot(datos, assert.fail, async (t) => (textos.push(t), { tipo: 'goleadores' }));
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
    const casos = [async () => responde({ consulta: 'ninguna', nombres: [] }), async () => responde('esto no es JSON'), async () => responde(null, 429), lento];
    for (const pedir of casos) {
      const responder = crearBot(datos, (e) => avisos.push(e.message), crearInterprete({ ...ACCESO, pedir, esperaMs: 20 }));
      assert.equal(await responder('algo raro'), AYUDA);
      assert.match(await responder('goleadores'), /1\. Uno/);
    }
    assert.equal(avisos.length, 2);
    assert.match(avisos[0], /agente.*429/);
    assert.doesNotMatch(avisos.join(), /algo raro|token-inventado/);
  });
  test('un fallo de los datos sigue dando el error de siempre', async () => {
    const roto = { jugadores: () => Promise.reject(new Error('detalle')) };
    assert.equal(
      await crearBot(
        roto,
        () => {},
        async () => ({ tipo: 'goleadores' }),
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
