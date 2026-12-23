import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dashboardLink } from '../../dashboard/links.js';
import { cantidadDe, crearBot, entender, resolver } from '../bot.js';
import { crearContestador, mantener } from '../conexion.js';
import { crearFiltro, LIMITES } from '../filtro.js';
import { crearInterprete, validar } from '../interprete.js';
import { AVISOS, AYUDA, ERROR, SIN_AGENTE, buscarJugador, clave, columnaDe, textoDato } from '../respuestas.js';
import { crearReconocedor, etiquetar } from '../vinculos.js';

const GOLES = { dato: 'goals', orden: 'mayor' };
const CLUB = 1;
const GRUPO = '100-200@g.us';
const CUENTA = '99999999999';
const BOT = `${CUENTA}@lid`;
const AHORA = 1_800_000_000_000;

test('el banco contiene 120 preguntas únicas en el formato del evaluador', () => {
  const archivo = new URL('./fixtures/questions.json', import.meta.url);
  const fuente = readFileSync(archivo, 'utf8');
  const casos = JSON.parse(fuente);
  assert.equal(casos.length, 120);
  assert.equal(fuente.trim().split('\n').length, 122);
  assert.equal(new Set(casos.map(([pregunta]) => pregunta)).size, 120);
  const tipos = new Set(['ultimo', 'ultimos', 'mejor', 'dato', 'jugador', 'reciente', 'comparar', ...Object.keys(AVISOS), 'ayuda']);
  const ordenes = new Set(['mayor', 'menor', 'mejor', 'peor']);

  for (const caso of casos) {
    assert.equal(caso.length, 6);
    const [pregunta, tipo, nombres, cantidad, dato, orden] = caso;
    assert.equal(typeof pregunta, 'string');
    assert.ok(
      tipo.split('|').every((alternativa) => tipos.has(alternativa)),
      pregunta,
    );
    assert.ok(nombres === null || (Array.isArray(nombres) && nombres.every((nombre) => typeof nombre === 'string' && clave(pregunta).includes(clave(nombre)))), pregunta);
    assert.ok(cantidad === null || (Number.isSafeInteger(cantidad) && cantidad > 0), pregunta);
    assert.ok(dato === null || dato.split(',').every(columnaDe), pregunta);
    assert.ok(orden === null || orden.split(',').every((valor) => ordenes.has(valor)), pregunta);
    assert.ok(entender(pregunta).tipo, pregunta);
  }
});

test('448 variantes de preguntas conservan el dato, la persona, el orden y el recorte', () => {
  const formas = [
    [(n) => `más goles en los últimos ${n} partidos`, (n) => ({ tipo: 'dato', datos: [GOLES], cantidad: n })],
    [(n) => `peor precisión de pase en los últimos ${n} juegos`, (n) => ({ tipo: 'dato', datos: [{ dato: 'pass_accuracy_pct', orden: 'peor' }], cantidad: n })],
    [(n) => `cuántos goles hizo Zorro_7 en los últimos ${n} encuentros`, (n) => ({ tipo: 'reciente', nombres: ['Zorro_7'], datos: [GOLES], cantidad: n })],
    [(n) => `compara Nube con Lince en goles en los últimos ${n} juegos`, (n) => ({ tipo: 'comparar', nombres: ['Nube', 'Lince'], datos: [GOLES], cantidad: n })],
  ];
  const variantes = [
    (s) => `¿${s}?!`,
    (s) => s.toUpperCase(),
    (s) => s.normalize('NFD').replace(/\p{M}/gu, ''),
    (s) => s.replaceAll(' ', ' \t \n '),
    (s) => `por favor, ${s}`,
    (s) => `${s}, por favor.`,
    (s) => `¡POR FAVOR: ${s.toUpperCase().replaceAll(' ', '  ')} POR FAVOR!`,
  ];

  for (const n of [1, 2, 3, 5, 9, 10, 11, 12, 15, 21, 29, 32, 78, 99, 100, 101]) {
    for (const [frase, consulta] of formas) {
      const esperado = consulta(n);
      if (esperado.nombres) esperado.nombres = esperado.nombres.map(clave);
      for (const variar of variantes) {
        const texto = variar(frase(n));
        const obtenido = entender(texto);
        if (obtenido.nombres) obtenido.nombres = obtenido.nombres.map(clave);
        assert.deepEqual(obtenido, esperado, texto);
      }
    }
  }
});

test('un recorte inválido no llega al agente ni se toma como otro número', async () => {
  for (const fragmento of ['5.5', '5,5', '-1', '-2.5', '0']) {
    for (const frase of [`últimos ${fragmento} partidos`, `goles en los últimos ${fragmento} juegos`, `datos de Nube de los últimos ${fragmento}`]) {
      assert.equal(cantidadDe(frase), 0, frase);
      assert.deepEqual(await resolver(frase, assert.fail), { tipo: 'aviso', motivo: 'periodo' }, frase);
    }
  }
  for (const frase of ['último 1 partido', 'el último un encuentro', 'Último 01 juego']) assert.deepEqual(entender(frase), { tipo: 'ultimo' }, frase);
  for (const frase of ['último juego', 'cómo quedó el último encuentro']) assert.deepEqual(entender(frase), { tipo: 'ultimo' }, frase);
  assert.deepEqual(entender('datos de Por Favor'), { tipo: 'jugador', nombres: ['Por Favor'] });
  assert.equal(cantidadDe(`últimos ${'9'.repeat(270)} partidos`), Number.MAX_SAFE_INTEGER);
});

test('los recortes acotan la lectura y el enlace conserva el partido, la métrica y el orden', async () => {
  const pedidos = [];
  const partidos = Array.from({ length: 100 }, (_, i) => ({
    match_id: String(i + 1),
    played_at: new Date(Date.UTC(2026, 0, 1, 5) - i * 86_400_000).toISOString(),
    goals_for: 2,
    goals_against: 1,
    outcome: 'win',
  }));
  const responder = crearBot(
    {
      async ultimosPartidos(n) {
        pedidos.push(n);
        return { partidos: partidos.slice(0, n), filas: [] };
      },
      ultimoPartido: async () => ({ partido: partidos[0], jugadores: [] }),
      jugadores: async (n) => [{ person_id: 1, person_name: 'Nube', club_matches: n, matches: n, goals: 2 }],
      enlace: (destino) => dashboardLink({ club: CLUB, ...destino }),
    },
    assert.fail,
  );

  for (const n of [1, 7, 100, 1_000_000]) {
    const texto = await responder(`últimos ${n} partidos`);
    const efectivo = Math.min(n, 100);
    assert.equal(texto.split('\n')[0], n === 1 ? '*Último partido*' : `*Últimos ${efectivo} partidos*`);
    assert.equal(pedidos.pop(), efectivo);
    assert.equal((texto.match(/^• /gm) ?? []).length, Math.min(efectivo, 10));
    assert.equal(texto.includes('Reviso hasta 100 partidos.'), n > 100);
    const link = new URL(texto.split('\n').at(-1));
    assert.deepEqual(Object.fromEntries(link.searchParams), { club: '1', view: 'matches', ultimos: String(efectivo) });
  }

  const ultimo = await responder('último 1 partido');
  assert.equal(new URL(ultimo.split('\n').at(-1)).searchParams.get('partido'), '1');

  const ranking = await responder('menos goles en los últimos 7 partidos');
  assert.match(ranking, /^\*Goles\* · últimos 7 partidos \(de menos a más\)/);
  const link = new URL(ranking.split('\n').at(-1));
  assert.deepEqual(Object.fromEntries(link.searchParams), { club: '1', dato: 'goals', orden: 'asc', ultimos: '7' });
});

test('cero partidos, datos parciales y medianoche colombiana producen respuestas utilizables', async () => {
  const partidos = [
    { match_id: 'noche', played_at: '2026-01-01T04:59:59Z', goals_for: 1, goals_against: 0, outcome: 'win', opponent_name: 'Lince' },
    { match_id: 'dia', played_at: '2026-01-01T05:00:00Z', goals_for: 2, goals_against: 1, outcome: 'win', opponent_name: 'Lince' },
    { match_id: 'sin-datos', played_at: 'fecha inválida', goals_for: null, goals_against: NaN },
  ];
  const nube = { person_id: 1, person_name: 'Nube' };
  const filas = [
    { ...nube, match_id: 'noche', rating: NaN, goals: 1, assists: null },
    { ...nube, match_id: 'dia', rating: 8, goals: 2 },
  ];

  const responder = crearBot(
    {
      ultimosPartidos: async (n) => ({ partidos: partidos.slice(0, n), filas }),
      ultimoPartido: async () => ({ partido: partidos[2], jugadores: [{ ...nube, goals: Infinity, assists: NaN }] }),
      nombres: async () => [nube],
      jugadores: async () => [],
      mejorJugador: async () => ({ jugadores: [nube], puestos: [], minimo: 5 }),
      enlace: (destino) => dashboardLink({ club: CLUB, ...destino }),
    },
    assert.fail,
  );

  const resumen = await responder('últimos tres partidos');
  assert.match(resumen, /Goles: — a favor y — en contra/);
  assert.match(resumen, /^• 31\/12 \*Victoria 1-0\*/m);
  assert.match(resumen, /^• 1\/1 \*Victoria 2-1\*/m);
  assert.match(resumen, /^• — \*Partido —-—\* contra un rival sin nombre \(Partido\)/m);
  const ultimo = await responder('último partido');
  assert.match(ultimo, /^\*Partido —-—\* contra un rival sin nombre\nPartido · —/);
  assert.doesNotMatch(ultimo, /\*Goles:|\*Asistencias:|Infinity/);
  const reciente = await responder('datos de Nube en los últimos dos partidos');
  assert.match(reciente, /\*Calificación promedio:\* 8,00/);
  assert.match(reciente, /\*Asistencias:\* —/);
  const jugador = await responder('datos de Nube');
  assert.match(jugador, /^Nube · — partidos/);
  for (const texto of [resumen, ultimo, reciente, jugador]) assert.doesNotMatch(texto, /\b(?:undefined|NaN|null|Invalid Date)\b/);

  const vacio = crearBot({ ultimoPartido: async () => null, ultimosPartidos: async () => ({ partidos: [], filas: [] }) }, assert.fail);
  for (const pregunta of ['último partido', 'últimos 2 partidos']) assert.match(await vacio(pregunta), /^Todavía no hay partidos guardados\.$/);
});

test('una tabla con 40 empatados conserva todos y excluye métricas no finitas', () => {
  const jugadores = Array.from({ length: 40 }, (_, i) => ({ person_name: `Nube ${i + 1}`, matches: 5, goals: 1_000_000_000 }));
  const ausentes = [NaN, null, Infinity, undefined].map((goals) => ({ person_name: 'Sin dato', matches: 5, goals }));
  const columna = columnaDe('goals');
  const tabla = textoDato(columna, 'mayor', [...ausentes, ...jugadores], null);
  assert.equal((tabla.match(/^🥇 Nube \d+: /gm) ?? []).length, 40);
  assert.match(tabla, /1\.000\.000\.000/);
  assert.doesNotMatch(tabla, /Sin dato|\b(?:undefined|NaN|null)\b/);
  assert.match(textoDato(columna, 'mayor', [{ ...jugadores[0], goals: 0 }], null), /Todos están en cero/);
});

test('un rival con nombre de jugador se respeta incluso si falta fecha o marcador', () => {
  const nombre = 'Lince_*~`';
  const aliases = new Map([[nombre, BOT]]);
  const texto = `• — *Partido —-—* contra ${nombre} (Partido)\n\n*Goles:* ${nombre}`;
  assert.deepEqual(etiquetar(texto, aliases), {
    text: `• — *Partido —-—* contra ${nombre} (Partido)\n\n*Goles:* @${CUENTA}`,
    mentions: [BOT],
  });
});

test('los nombres con espacios o signos son buscables y un apodo ambiguo pide el nombre completo', async () => {
  const jugadores = ['Nube Azul', 'Nube Sur', 'Zorro_7', 'GoLes', 'Lince_*~'].map((person_name, i) => ({ person_id: i + 1, person_name, matches: 1 }));
  assert.deepEqual(buscarJugador('zórro 7', jugadores), [jugadores[2]]);
  assert.deepEqual(buscarJugador('Lince', jugadores), [jugadores[4]]);
  assert.deepEqual(entender('datos de GoLes'), { tipo: 'jugador', nombres: ['GoLes'] });
  assert.deepEqual(await resolver('datos de GoLes', null, assert.fail, async () => ['GoLes']), { tipo: 'jugador', nombres: ['GoLes'] });
  assert.equal((await resolver('datos de goles', null, assert.fail, async () => ['Nube'])).tipo, 'dato');
  for (const texto of ['cómo jugó Pases', 'datos de Pases']) assert.deepEqual((await resolver(texto, null, assert.fail, async () => ['Pases Locos', 'Pases Lentos'])).nombres, ['Pases'], texto);
  assert.deepEqual(await resolver('goles por partido del último juego', async () => null), { tipo: 'aviso', motivo: 'sin_dato' });
  const responder = crearBot({ mejorJugador: async () => ({ jugadores, puestos: [], minimo: 3 }) }, assert.fail);
  assert.match(await responder('datos de nube'), /Hay varios jugadores.+Nube Azul y Nube Sur.+nombre completo/);
});

test('WhatsApp distingue mención, texto, multimedia y citas; cita el mensaje al enviar', async () => {
  const visto = [];
  const preguntas = [];
  const socket = { user: { lid: BOT }, sendMessage: async (...args) => visto.push(args) };
  const filtro = crearFiltro({ grupos: new Set([GRUPO]), ahora: () => AHORA });
  const contestador = crearContestador({
    preguntaDe: filtro,
    contenidoDe: (mensaje) => mensaje,
    responder: async ({ texto }) => (preguntas.push(texto), AYUDA),
    anotar: () => {},
  });
  const contexto = { mentionedJid: [BOT] };
  const mencionar = (text, contextInfo = contexto) => ({ extendedTextMessage: { text, contextInfo } });
  const casos = [
    [mencionar(`(@${CUENTA})`), ''],
    [mencionar(`¿@${CUENTA}? 😅`), '😅'],
    [mencionar(`*@${CUENTA}*\n¿goles?`), '¿goles?'],
    [mencionar(`@${CUENTA} ¿y el de Nube?`, { ...contexto, quotedMessage: { conversation: 'goles de Lince' } }), '¿y el de Nube?'],
    [mencionar('¿y el de Nube?', { quotedMessage: { extendedTextMessage: { text: 'mención vieja', contextInfo: contexto } } }), null],
    [{ stickerMessage: { contextInfo: contexto } }, null],
    [{ audioMessage: { contextInfo: contexto } }, null],
    [{ protocolMessage: { editedMessage: mencionar(`@${CUENTA} edición`) } }, null],
    [mencionar(123), null],
    [mencionar('texto', { mentionedJid: BOT }), null],
    [{ documentMessage: { caption: `(@${CUENTA}) tiros`, contextInfo: contexto } }, 'tiros'],
  ];
  for (const [id, [message, esperado]] of casos.entries()) {
    const paquete = { key: { remoteJid: GRUPO, id: String(id), participant: `${id}@lid` }, messageTimestamp: AHORA / 1000, message };
    await contestador.alRecibir(socket, paquete);
    if (esperado === null) continue;
    assert.equal(preguntas.at(-1), esperado);
    assert.deepEqual(visto.at(-1), [GRUPO, { text: AYUDA }, { quoted: paquete }]);
  }
  assert.equal(visto.length, casos.filter(([, esperado]) => esperado !== null).length);
});

test('los números de la conversación no salen en una respuesta ni en la petición al modelo', async (t) => {
  const carpeta = mkdtempSync(join(tmpdir(), 'bot-robustness-'));
  t.after(() => rmSync(carpeta, { recursive: true }));
  const reconocer = crearReconocedor({ carpeta, responder: assert.fail, personasDe: assert.fail });
  const telefonos = ['00000001234', '+000 (000) 12-34', '@00000001234'];
  for (const telefono of telefonos) {
    const texto = await reconocer({ texto: `datos de ${telefono}`, grupo: GRUPO, autor: [], participantes: async () => [] });
    assert.ok(texto);
    assert.doesNotMatch(texto, /0000|1234/);
  }

  const clasificar = crearInterprete({
    cuenta: 'inventada',
    token: 'inventado',
    pedir: async (_url, { body }) => {
      assert.equal(JSON.parse(body).messages[1].content, 'datos de Nube');
      return Response.json({ result: { response: { consulta: 'jugador', nombres: ['Nube'] } } });
    },
  });
  assert.deepEqual(await clasificar(`datos de Nube ${telefonos.join(' y ').replaceAll(' y ', ' ')}`), { tipo: 'jugador', nombres: ['Nube'] });
});

test('las salidas malformadas del agente se rechazan y un fallo no bloquea la siguiente pregunta', async () => {
  const pregunta = '¿qué tan bien jugó Nube?';
  const salidas = [
    { consulta: ['jugador'], nombres: ['Nube'] },
    { consulta: { toString: null } },
    { consulta: 'constructor' },
    { consulta: 'jugador', nombres: [['Nube']] },
    { consulta: 'jugador', nombres: ['Nub'] },
    { consulta: 'jugador', nombres: ['Lince'] },
    { consulta: 'mejor', nombres: Array(10_000).fill('Nube') },
    { consulta: 'dato', datos: Array(10_000).fill(GOLES) },
    { consulta: 'dato', datos: [null] },
    { consulta: 'dato', datos: [{ ...GOLES, dato: 'prototype' }] },
    { consulta: 'dato', datos: [{ ...GOLES, orden: ['mayor'] }] },
  ];
  for (const salida of salidas) assert.equal(validar(salida, pregunta), null);
  for (const cantidad of ['8', -1, 1.5, { valor: 8 }]) {
    assert.deepEqual(validar({ consulta: 'jugador', nombres: ['Nube'], cantidad }, pregunta), { tipo: 'jugador', nombres: ['Nube'] });
  }

  const avisados = [];
  const responder = crearBot(
    /** @type {any} */ ({ nombres: async () => [] }),
    (error) => avisados.push(error),
    async () => Promise.reject(null),
  );
  assert.equal(await responder(pregunta), SIN_AGENTE);
  assert.equal(avisados.length, 1);
  assert.equal(await responder('ayuda'), AYUDA);
});

test('un apagado previo no abre el socket y cortes repetidos no activan dos reemplazos', async () => {
  let abiertos = 0;
  await mantener({ crear: () => abiertos++, apagado: AbortSignal.abort() });
  assert.equal(abiertos, 0);

  const sockets = [];
  const recibidos = [];
  const control = new AbortController();
  const fin = mantener({
    crear() {
      const socket = { ev: new EventEmitter(), end() {} };
      sockets.push(socket);
      return socket;
    },
    vinculado: () => true,
    guardar: async () => {},
    alAbrir: async () => false,
    esperar: async () => {},
    alRecibir: async (_socket, mensaje) => void recibidos.push(mensaje),
    apagado: control.signal,
  });
  try {
    const [viejo] = sockets;
    const corte = { connection: 'close' };
    viejo.ev.emit('connection.update', corte);
    viejo.ev.emit('connection.update', corte);
    await new Promise((listo) => setImmediate(listo));
    assert.equal(sockets.length, 2);
    viejo.ev.emit('messages.upsert', { type: 'notify', messages: ['viejo'] });
    sockets[1].ev.emit('messages.upsert', { type: 'notify', messages: ['vigente'] });
    assert.deepEqual(recibidos, ['vigente']);
  } finally {
    control.abort();
    await fin;
  }
});

test('entradas largas y ruido Unicode terminan y el bot entrega texto', { timeout: 2000 }, async () => {
  const responder = crearBot(
    {
      jugadores: async () => [],
      nombres: async () => [],
      ultimosPartidos: async () => ({ partidos: [], filas: [] }),
      enlace: (destino) => dashboardLink({ club: CLUB, ...destino }),
    },
    assert.fail,
  );
  const fragmentos = ['🫠', '_~*', '\u0301', '     ', '??', 'nube', '5,5', 'G+A', '😹', '\t', 'de ', '—'];
  const largas = [' '.repeat(30_000), '¿?'.repeat(8_000), `más ${'asistencias'.repeat(1_000)}`, 'de '.repeat(7_000) + 'goles'];
  for (const texto of largas) assert.ok(entender(texto).tipo);
  for (let i = 0; i < 240; i++) {
    const ruido = [...i.toString(fragmentos.length).padStart(3, '0')].map((digito) => fragmentos[parseInt(digito, fragmentos.length)]).join(' ');
    const pregunta = `¿${ruido} ${i % 2 ? 'goles' : 'los últimos partidos'}?`.slice(0, LIMITES.texto);
    const texto = await responder(pregunta);
    assert.ok(texto.trim(), pregunta);
    assert.notEqual(texto, ERROR, pregunta);
    assert.doesNotMatch(texto, /\b(?:undefined|NaN|null)\b/, pregunta);
  }
});

test('lo que resuelven las reglas fijas coincide con lo esperado en el banco', () => {
  const casos = JSON.parse(readFileSync(new URL('./fixtures/questions.json', import.meta.url), 'utf8'));
  let resueltas = 0;
  for (const [texto, tipo, nombres, cantidad, dato] of casos) {
    const obtenido = entender(texto);
    if ('aproximada' in obtenido || (obtenido.tipo === 'ayuda' && !obtenido.pedida)) continue;
    resueltas++;
    assert.ok(tipo.split('|').includes(obtenido.motivo ?? obtenido.tipo), `${texto}: ${JSON.stringify(obtenido)}`);
    if (nombres) assert.deepEqual(obtenido.nombres, nombres, texto);
    if (cantidad && obtenido.tipo !== 'ultimo') assert.equal(obtenido.cantidad, cantidad, texto);
    if (dato) assert.equal(obtenido.datos.map((d) => d.dato).join(), dato, texto);
  }
  assert.ok(resueltas > 40, String(resueltas));
  assert.equal(entender('goles en los 2.5 últimos partidos').motivo, 'periodo');
});
