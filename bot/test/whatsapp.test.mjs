// Pruebas de la conexión a WhatsApp con mensajes inventados: sin red y sin Baileys.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { CLUB } from '../datos.js';
import { crearContestador, mantener, trasCorte } from '../conexion.js';
import { LIMITES, crearFiltro } from '../filtro.js';
import { cambiarGrupo, carpetaDelBot, leerGrupos, memoriaDeContestados, prepararCarpeta, reservarSesion } from '../sesion.js';

const GRUPO = '100-200@g.us';
const OTRO = '100-300@g.us';
const PROPIOS = ['111:7@lid', '222:7@s.whatsapp.net'];
const AHORA = 1_800_000_000_000;

function escenario() {
  const reloj = { ahora: AHORA };
  const preguntaDe = crearFiltro({ grupos: new Set([GRUPO]), ahora: () => reloj.ahora });
  let n = 0;
  const enviar = ({ texto = '@111 último partido', menciones = ['111@lid'], key = {}, hace = 0, contenido } = {}) =>
    preguntaDe(
      { key: { remoteJid: GRUPO, fromMe: false, id: `m${n++}`, ...key }, messageTimestamp: (reloj.ahora - hace) / 1000 },
      contenido ?? { extendedTextMessage: { text: texto, contextInfo: { mentionedJid: menciones } } },
      PROPIOS,
    );
  return { reloj, enviar };
}

describe('qué mensajes se contestan', () => {
  test('una mención por LID o por número, sin la mención en la pregunta', () => {
    const { enviar } = escenario();
    assert.equal(enviar(), 'último partido');
    assert.equal(enviar({ texto: '@222, mejor jugador', menciones: ['222@s.whatsapp.net'] }), 'mejor jugador');
    assert.equal(enviar({ texto: 'comparar A\ncon B @111' }), 'comparar A con B');
    assert.equal(enviar({ texto: '@111' }), '', 'la mención sola muestra la ayuda');
  });
  test('no contesta sin mención, a otra cuenta ni a un número escrito a mano', () => {
    const { enviar } = escenario();
    assert.equal(enviar({ menciones: [] }), null);
    assert.equal(enviar({ menciones: undefined, contenido: { conversation: '@111 último partido' } }), null);
    assert.equal(enviar({ menciones: ['333@lid'] }), null);
    assert.equal(enviar({ menciones: ['111@s.whatsapp.net'] }), null, 'mismos dígitos, otro tipo de cuenta');
  });
  test('no contesta en otros chats, a sí mismo ni a contenidos sin texto', () => {
    const { enviar } = escenario();
    for (const remoteJid of ['999@g.us', '333@s.whatsapp.net', undefined]) assert.equal(enviar({ key: { remoteJid } }), null);
    assert.equal(enviar({ key: { fromMe: true } }), null);
    for (const contenido of [{}, { audioMessage: {} }, { imageMessage: { contextInfo: { mentionedJid: ['111@lid'] } } }]) assert.equal(enviar({ contenido }), null);
  });
  test('lee la pregunta al pie de una foto y avisa si es muy larga', () => {
    const { enviar } = escenario();
    const contextInfo = { mentionedJid: ['111@lid'] };
    assert.equal(enviar({ contenido: { imageMessage: { caption: '@111 goleadores', contextInfo } } }), 'goleadores');
    const largo = '@111 ' + 'a'.repeat(LIMITES.texto);
    assert.match(enviar({ texto: largo }).aviso, /muy larga/);
    assert.equal(enviar({ texto: largo, menciones: [] }), null, 'sin mención no se contesta');
  });
  test('no contesta mensajes viejos ni repetidos', () => {
    const { enviar } = escenario();
    assert.equal(enviar({ hace: LIMITES.antiguedadMs + 1000 }), null);
    assert.equal(enviar({ hace: NaN }), null);
    assert.equal(enviar({ key: { id: 'igual' } }), 'último partido');
    assert.equal(enviar({ key: { id: 'igual' } }), null);
  });
  test('para al llegar al máximo por minuto y después sigue', () => {
    const { enviar, reloj } = escenario();
    for (let i = 0; i < LIMITES.porMinuto; i++) assert.notEqual(enviar({ key: { participant: `${i}@lid` } }), null);
    assert.equal(enviar({ key: { participant: 'otra@lid' } }), null);
    reloj.ahora += 60_000;
    assert.notEqual(enviar({ key: { participant: 'otra@lid' } }), null);
  });
  test('a quien pregunta sin parar deja de contestarle, sin avisarle ni afectar a los demás', () => {
    const { enviar, reloj } = escenario();
    const de = (participant, texto) => enviar({ texto: `@111 ${texto}`, key: { participant } });
    for (let i = 0; i < LIMITES.porPersona; i++) assert.equal(de('5:1@lid', `goles ${i}`), `goles ${i}`);
    assert.equal(de('5:2@lid', 'otra'), null, 'desde otro dispositivo es la misma persona');
    for (let i = 0; i < 20; i++) assert.equal(de('5:1@lid', `más ${i}`), null);
    assert.equal(de('6@lid', 'goles'), 'goles', 'lo que se ignora no gasta el máximo de todos');
    reloj.ahora += 60_000;
    assert.equal(de('5:1@lid', 'goles'), 'goles');
  });
  test('la misma pregunta repetida en un minuto se contesta una vez', () => {
    const { enviar, reloj } = escenario();
    const key = { participant: '5@lid' };
    assert.equal(enviar({ key }), 'último partido');
    assert.equal(enviar({ key: { ...key, id: 'otra' }, texto: '@111  ÚLTIMO  partido' }), null);
    assert.equal(enviar({ key, texto: '@222 último partido', menciones: ['222@s.whatsapp.net'] }), null, 'mencionado de la otra forma');
    assert.equal(enviar({ key: { participant: '6@lid' } }), 'último partido');
    reloj.ahora += 60_000;
    assert.equal(enviar({ key }), 'último partido');
  });
});

describe('cortes de conexión', () => {
  test('se detiene cuando reintentar no sirve o empeora las cosas', () => {
    for (const codigo of [401, 403, 411, 440, 500]) assert.ok('motivo' in trasCorte({ codigo, intentos: 0, vinculado: true }), String(codigo));
    assert.ok('motivo' in trasCorte({ codigo: 408, intentos: 0, vinculado: false }), 'el QR venció');
  });
  test('reintenta cada vez más despacio, hasta un minuto', () => {
    const espera = (intentos) => trasCorte({ codigo: 428, intentos, vinculado: true }).esperaMs;
    assert.deepEqual([0, 1, 4, 5, 50].map(espera), [2000, 4000, 32000, 60000, 60000]);
    assert.deepEqual(trasCorte({ codigo: 515, intentos: 0, vinculado: false }), { esperaMs: 0 });
  });
});

describe('sesión', () => {
  test('la carpeta queda fuera del repo y solo la lee su dueño', { skip: process.platform === 'win32' }, (t) => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-'));
    t.after(() => fs.rmSync(base, { recursive: true }));
    const carpeta = carpetaDelBot({ XDG_STATE_HOME: base });
    prepararCarpeta(carpeta);
    assert.equal(fs.statSync(carpeta).mode & 0o777, 0o700);
    assert.deepEqual(leerGrupos(carpeta), new Map());
    cambiarGrupo(carpeta, GRUPO, 'Club B');
    assert.equal(fs.statSync(path.join(carpeta, 'grupos.json')).mode & 0o777, 0o600);
    assert.deepEqual(leerGrupos(carpeta), new Map([[GRUPO, 'Club B']]));
    assert.deepEqual(cambiarGrupo(carpeta, GRUPO, null), new Map());
    fs.writeFileSync(path.join(carpeta, 'grupos.json'), JSON.stringify([GRUPO]));
    assert.deepEqual(leerGrupos(carpeta), new Map([[GRUPO, CLUB]]), 'el archivo anterior no traía clubes');
    for (const id of ['', undefined, '333@s.whatsapp.net']) assert.throws(() => cambiarGrupo(carpeta, id, 'Club B'), /identificador de un grupo/);
  });
  test('no deja encender dos bots con la misma sesión', { skip: process.platform !== 'linux' }, async () => {
    const carpeta = `/prueba/${process.pid}`;
    const primero = await reservarSesion(carpeta);
    await assert.rejects(reservarSesion(carpeta), /ya está encendido/);
    await new Promise((listo) => primero.close(listo));
    (await reservarSesion(carpeta)).close();
  });
});

describe('de la conexión a la respuesta, con un WhatsApp simulado', () => {
  const pausa = () => new Promise((listo) => setImmediate(listo));
  const corte = (statusCode) => ({ connection: 'close', lastDisconnect: { error: { output: { statusCode } } } });
  const mensaje = (id, texto = '@111 último partido', { grupo = GRUPO, hace = 0 } = {}) => ({
    key: { remoteJid: grupo, id },
    messageTimestamp: (AHORA - hace) / 1000,
    message: { extendedTextMessage: { text: texto, contextInfo: { mentionedJid: ['111@lid'] } } },
  });

  function encendido({
    alAbrir = async () => false,
    guardar = async () => {},
    responder = async ({ texto }) => `Respuesta a ${texto}`,
    falla = false,
    contestados,
    reloj = { ahora: AHORA },
    avanza = false,
  } = {}) {
    const visto = { sockets: [], enviados: [], notas: [], esperas: [], horas: [] };
    const control = new AbortController();
    const fin = mantener({
      crear() {
        const socket = {
          ev: new EventEmitter(),
          user: { lid: PROPIOS[0], id: PROPIOS[1] },
          cerrado: false,
          end: () => (socket.cerrado = true),
          sendMessage: async (...datos) => {
            if (falla === true || (typeof falla === 'function' && falla(socket, visto))) throw new Error('detalle con el teléfono 222');
            visto.enviados.push(datos);
            visto.horas.push(reloj.ahora);
          },
        };
        visto.sockets.push(socket);
        return socket;
      },
      guardar,
      vinculado: () => true,
      alAbrir,
      ...crearContestador({
        preguntaDe: crearFiltro({ grupos: new Set([GRUPO, OTRO]), ahora: () => reloj.ahora, contestados }),
        esperar: async (ms) => {
          visto.esperas.push(ms);
          if (avanza) reloj.ahora += ms;
        },
        responder,
        contenidoDe: (m) => m,
        ahora: () => reloj.ahora,
        anotar: (t) => visto.notas.push(t),
      }),
      esperar: async (ms) => void visto.esperas.push(ms),
      apagado: control.signal,
    });
    return { visto, fin, apagar: () => control.abort() };
  }

  test('contesta citando y se apaga al pedirlo', async () => {
    const { visto, fin, apagar } = encendido();
    const [socket] = visto.sockets;
    const pregunta = mensaje('a');
    const otra = mensaje('b', '@111 hola');
    socket.ev.emit('messages.upsert', { type: 'notify', messages: [pregunta, otra] });
    await pausa();
    assert.deepEqual(visto.enviados, [
      [GRUPO, { text: 'Respuesta a último partido' }, { quoted: pregunta }],
      [GRUPO, { text: 'Respuesta a hola' }, { quoted: otra }],
    ]);
    apagar();
    await fin;
    assert.ok(socket.cerrado);
  });
  test('al volver contesta las tres últimas de cada grupo, con pausa y sin repetir', async () => {
    const guardados = [];
    const { visto, fin, apagar } = encendido({ contestados: { leer: () => ['ya'], guardar: (ids) => guardados.push(ids) } });
    const [socket] = visto.sockets;
    socket.ev.emit('connection.update', { connection: 'open' });
    const llegar = (...messages) => socket.ev.emit('messages.upsert', { type: 'append', messages });
    const minutos = (n) => n * 60_000;
    llegar(mensaje('vieja', '@111 vieja', { hace: LIMITES.atrasadoMs + 1000 }), mensaje('ya', '@111 ya contestada'), mensaje('1', '@111 uno', { hace: minutos(90) }));
    llegar(mensaje('2', '@111 dos', { hace: minutos(80) }), mensaje('3', '@111 tres', { hace: minutos(70) }), mensaje('4', '@111 cuatro', { hace: minutos(60) }));
    llegar(mensaje('5', '@111 Dos', { hace: minutos(50) }), mensaje('6', '@111 otra', { grupo: OTRO, hace: minutos(40) }), { ...mensaje('mio'), key: { remoteJid: GRUPO, id: 'mio', fromMe: true } });
    for (let i = 0; i < 5; i++) await pausa();
    assert.deepEqual(
      visto.enviados.map(([grupo, { text }, { quoted }]) => [grupo, text, quoted.key.id]),
      [
        [GRUPO, 'Respuesta a tres', '3'],
        [GRUPO, 'Respuesta a cuatro', '4'],
        [GRUPO, 'Respuesta a Dos', '5'],
        [OTRO, 'Respuesta a otra', '6'],
      ],
    );
    assert.ok(visto.esperas.length >= 4, 'espera a que lleguen todas y entre respuestas');
    assert.ok(['1', '6', 'ya'].every((id) => guardados.at(-1).includes(id)));
    // La misma pregunta, entregada otra vez como nueva, no se repite.
    socket.ev.emit('messages.upsert', { type: 'notify', messages: [mensaje('5', '@111 dos')] });
    await pausa();
    assert.equal(visto.enviados.length, 4);
    apagar();
    await fin;
  });
  test('de lo atrasado cuenta la hora y no el orden de llegada, y avisa si una es muy larga', async () => {
    const { visto, fin, apagar } = encendido();
    const [socket] = visto.sockets;
    socket.ev.emit('connection.update', { connection: 'open' });
    const larga = '@111 ' + 'a'.repeat(LIMITES.texto);
    socket.ev.emit('messages.upsert', { type: 'append', messages: [larga, '@111 b', '@111 c', '@111 d'].map((texto, i) => mensaje(String(i), texto, { hace: (i + 5) * 60_000 })) });
    for (let i = 0; i < 5; i++) await pausa();
    assert.deepEqual(
      visto.enviados.map(([, , { quoted }]) => quoted.key.id),
      ['2', '1', '0'],
    );
    assert.match(visto.enviados[2][1].text, /muy larga/);
    apagar();
    await fin;
  });
  test('si se corta antes de contestar lo atrasado, lo guarda para la conexión siguiente', async () => {
    const { visto, fin, apagar } = encendido();
    visto.sockets[0].ev.emit('messages.upsert', { type: 'append', messages: [mensaje('a', undefined, { hace: 600_000 })] });
    visto.sockets[0].ev.emit('connection.update', corte(428));
    for (let i = 0; i < 3; i++) await pausa();
    assert.equal(visto.enviados.length, 0);
    visto.sockets[1].ev.emit('connection.update', { connection: 'open' });
    for (let i = 0; i < 3; i++) await pausa();
    assert.equal(visto.enviados.length, 1);
    apagar();
    await fin;
  });
  test('lo que ya contestó se recuerda al reiniciar, sin textos', (t) => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-'));
    t.after(() => fs.rmSync(carpeta, { recursive: true }));
    assert.deepEqual(memoriaDeContestados(carpeta).leer(), []);
    memoriaDeContestados(carpeta).guardar(['a', 'b']);
    assert.deepEqual(memoriaDeContestados(carpeta).leer(), ['a', 'b']);
    fs.writeFileSync(path.join(carpeta, 'contestados.json'), '["a');
    assert.deepEqual(memoriaDeContestados(carpeta).leer(), []);
  });
  test('pasa quién pregunta y envía las etiquetas', async () => {
    const recibido = [];
    const { visto, fin, apagar } = encendido({
      responder: async ({ autor, participantes, grupo }) => (recibido.push(autor, await participantes(), grupo), { text: '@333', mentions: ['333@lid'] }),
    });
    const [socket] = visto.sockets;
    socket.groupMetadata = async () => ({ participants: [{ id: '333@lid' }] });
    const pregunta = mensaje('a');
    Object.assign(pregunta.key, { participant: '333@lid', participantAlt: '444@s.whatsapp.net' });
    socket.ev.emit('messages.upsert', { type: 'notify', messages: [pregunta] });
    await pausa();
    assert.deepEqual(visto.notas, ['Contestó con etiquetas.']);
    assert.deepEqual(recibido, [['333@lid', '444@s.whatsapp.net'], [{ id: '333@lid' }], GRUPO]);
    assert.deepEqual(visto.enviados, [[GRUPO, { text: '@333', mentions: ['333@lid'] }, { quoted: pregunta }]]);
    apagar();
    await fin;
  });
  test('tras un corte abre otra conexión y no repite una pregunta ya contestada', async () => {
    const { visto, fin, apagar } = encendido();
    visto.sockets[0].ev.emit('messages.upsert', { type: 'notify', messages: [mensaje('a')] });
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await pausa();
    assert.equal(visto.sockets.length, 2);
    assert.deepEqual(visto.esperas, [2000]);
    visto.sockets[1].ev.emit('messages.upsert', { type: 'notify', messages: [mensaje('a'), mensaje('b', '@111 goles')] });
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await pausa();
    assert.equal(visto.enviados.length, 2);
    assert.equal(visto.sockets.length, 2, 'el aviso de una conexión vieja no abre otra');
    apagar();
    await fin;
  });
  test('una sesión cerrada, un fallo al abrir o al guardar detienen el bot', async () => {
    const cerrada = encendido();
    cerrada.visto.sockets[0].ev.emit('connection.update', corte(401));
    await assert.rejects(cerrada.fin, /cerró la sesión/);
    const abrir = encendido({
      alAbrir: async () => {
        throw new Error('al abrir');
      },
    });
    abrir.visto.sockets[0].ev.emit('connection.update', { connection: 'open' });
    await assert.rejects(abrir.fin, /al abrir/);
    const guardar = encendido({
      guardar: async () => {
        throw new Error('al guardar');
      },
    });
    guardar.visto.sockets[0].ev.emit('creds.update');
    await assert.rejects(guardar.fin, /al guardar/);
  });
  test('si no puede enviar, sigue encendido y no escribe el detalle', async () => {
    const { visto, fin, apagar } = encendido({ falla: true });
    visto.sockets[0].ev.emit('messages.upsert', { type: 'notify', messages: [mensaje('a')] });
    await pausa();
    assert.deepEqual(visto.notas, ['No se pudo enviar una respuesta. Se reintentará una vez al volver la conexión.']);
    apagar();
    await fin;
  });

  const abrir = (socket) => socket.ev.emit('connection.update', { connection: 'open' });
  const recibir = (socket, ...messages) => socket.ev.emit('messages.upsert', { type: 'notify', messages });
  const calma = async () => {
    for (let i = 0; i < 40; i++) await pausa();
  };
  const primero = (socket, visto) => socket === visto.sockets[0];

  test('una respuesta que no salió por un corte se envía una vez al volver', async () => {
    const { visto, fin, apagar } = encendido({ falla: primero });
    abrir(visto.sockets[0]);
    recibir(visto.sockets[0], mensaje('a'));
    await pausa();
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await calma();
    assert.equal(visto.enviados.length, 0, 'sin conexión no envía');
    abrir(visto.sockets[1]);
    await calma();
    abrir(visto.sockets[1]);
    await calma();
    assert.equal(visto.enviados.length, 1);
    assert.equal(visto.enviados[0][1].text, 'Respuesta a último partido');
    assert.equal(visto.notas.at(-1), 'Contestó una pregunta. Fue un reintento.');
    apagar();
    await fin;
  });
  test('si la conexión vuelve antes de tener la respuesta, también la envía', async () => {
    let soltar;
    const { visto, fin, apagar } = encendido({ falla: primero, responder: () => new Promise((listo) => (soltar = () => listo('tarde'))) });
    abrir(visto.sockets[0]);
    recibir(visto.sockets[0], mensaje('a'));
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await calma();
    abrir(visto.sockets[1]);
    await calma();
    soltar();
    await calma();
    assert.deepEqual(
      visto.enviados.map((e) => e[1].text),
      ['tarde'],
    );
    apagar();
    await fin;
  });
  test('muchos cortes no producen spam: tres por grupo, con pausa, un reintento y sin respuestas viejas', async () => {
    const reloj = { ahora: AHORA };
    const cortado = encendido({ falla: primero, reloj });
    const { visto } = cortado;
    abrir(visto.sockets[0]);
    for (let i = 0; i < 6; i++) recibir(visto.sockets[0], { ...mensaje(`m${i}`, `@111 goles ${i}`), key: { remoteJid: GRUPO, id: `m${i}`, participant: `${i}@lid` } });
    await calma();
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await calma();
    visto.esperas.length = 0;
    abrir(visto.sockets[1]);
    await calma();
    assert.deepEqual(
      visto.enviados.map((e) => e[1].text),
      ['Respuesta a goles 3', 'Respuesta a goles 4', 'Respuesta a goles 5'],
    );
    assert.deepEqual(visto.esperas, [5000, 5000, 5000]);
    cortado.apagar();
    await cortado.fin;

    let intentos = 0;
    const siempre = encendido({ falla: () => ++intentos > 0 });
    abrir(siempre.visto.sockets[0]);
    recibir(siempre.visto.sockets[0], mensaje('a'));
    await calma();
    for (let i = 0; i < 4; i++) {
      siempre.visto.sockets.at(-1).ev.emit('connection.update', corte(428));
      await calma();
      abrir(siempre.visto.sockets.at(-1));
      await calma();
    }
    assert.equal(intentos, 2, 'el envío y un solo reintento');
    siempre.apagar();
    await siempre.fin;

    const tarde = { ahora: AHORA };
    const vieja = encendido({ falla: primero, reloj: tarde });
    abrir(vieja.visto.sockets[0]);
    recibir(vieja.visto.sockets[0], mensaje('a'));
    await calma();
    vieja.visto.sockets[0].ev.emit('connection.update', corte(428));
    await calma();
    tarde.ahora += LIMITES.reintentoMs + 1;
    abrir(vieja.visto.sockets[1]);
    await calma();
    assert.equal(vieja.visto.enviados.length, 0, 'pasó demasiado tiempo');
    vieja.apagar();
    await vieja.fin;
  });
  test('los reintentos gastan del mismo máximo por minuto que las respuestas nuevas', async () => {
    const reloj = { ahora: AHORA };
    const { visto, fin, apagar } = encendido({ falla: primero, reloj, avanza: true });
    abrir(visto.sockets[0]);
    recibir(visto.sockets[0], mensaje('a'));
    await calma();
    visto.sockets[0].ev.emit('connection.update', corte(428));
    await calma();
    reloj.ahora += 61_000;
    for (let i = 0; i < 10; i++) recibir(visto.sockets[1], { ...mensaje(`n${i}`, `@111 goles ${i}`, { hace: -61_000 }), key: { remoteJid: GRUPO, id: `n${i}`, participant: `${i}@lid` } });
    await calma();
    abrir(visto.sockets[1]);
    await calma();
    assert.equal(visto.enviados.length, 11);
    assert.ok(visto.horas[10] - visto.horas[0] >= 60_000, 'el reintento espera su turno');
    apagar();
    await fin;
  });
});
