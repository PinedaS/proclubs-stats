// Conecta el bot a WhatsApp con Baileys, que no es oficial: usar solo una cuenta aparte. Ver README.md.
import makeWASocket, { generateMessageIDV2, normalizeMessageContent, useMultiFileAuthState } from 'baileys';
import qr from 'qrcode-terminal';
import * as api from '../dashboard/api.js';
import { crearBot } from './bot.js';
import { crearContestador, mantener } from './conexion.js';
import { CLUB, crearDatos } from './datos.js';
import { crearFiltro } from './filtro.js';
import { crearInterprete, leerAcceso } from './interprete.js';
import { NOVEDADES, guardarAnuncio, leerAnuncio, publicarNovedades, textoNovedades } from './novedades.js';
import { cambiarGrupo, carpetaDelBot, leerGrupos, prepararCarpeta, reservarSesion, memoriaDeContestados } from './sesion.js';
import { crearReconocedor, desvincular, vincular } from './vinculos.js';
import { soloLectura } from './solo-lectura.js';

globalThis.fetch = soloLectura(fetch);

const USO = `Uso: npm run whatsapp [-- orden]
  (sin orden)      enciende el bot; se apaga con Ctrl+C
  grupos           vincula la cuenta si falta y lista sus grupos
  autorizar ID [CLUB]  permite contestar en ese grupo con los datos de CLUB (nombre exacto)
  quitar ID        deja de contestar en ese grupo
  novedades [ID]   muestra el próximo aviso de novedades; con ID, elige el único grupo donde se publica ("no" lo apaga)
  vincular CUENTA A  relaciona una cuenta terminada en @lid con el jugador A
  desvincular A    olvida qué cuenta es la del jugador A`;

// Los registros de Baileys traen teléfonos y mensajes: no se escriben.
const nada = () => {};
const callado = { level: 'silent', child: () => callado, trace: nada, debug: nada, info: nada, warn: nada, error: nada };

const anotar = (texto) => console.log(`${new Date().toLocaleTimeString('es-CO')}  ${texto}`);
const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

async function conectar({ sesion, grupos, ...resto }) {
  const { state, saveCreds } = await useMultiFileAuthState(sesion);
  const apagado = new AbortController();
  for (const senal of ['SIGINT', 'SIGTERM']) process.once(senal, () => apagado.abort());
  await mantener({
    crear: () =>
      makeWASocket({
        auth: state,
        logger: callado,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        // Ni siquiera descifra los chats privados ni los grupos sin autorizar.
        shouldIgnoreJid: (jid) => !grupos.has(jid),
      }),
    guardar: saveCreds,
    vinculado: () => Boolean(state.creds.me),
    alCodigo(codigo) {
      console.log('\nEn el teléfono del bot: WhatsApp > Dispositivos vinculados > Vincular dispositivo.\n');
      qr.generate(codigo, { small: true });
    },
    anotar,
    apagado: apagado.signal,
    ...resto,
  });
}

async function listarGrupos(sesion, autorizados) {
  await conectar({
    sesion,
    grupos: autorizados,
    async alAbrir(socket, recienVinculado) {
      const grupos = Object.values(await socket.groupFetchAllParticipating());
      console.log(grupos.length ? '\nGrupos de esta cuenta:' : '\nEsta cuenta no está en ningún grupo.');
      for (const { id, subject } of grupos) console.log(`${autorizados.has(id) ? '✓' : ' '} ${subject}${autorizados.has(id) ? ` → ${autorizados.get(id)}` : ''}\n    ${id}`);
      if (recienVinculado) {
        console.log('\nTerminando de vincular. Espera unos segundos…');
        await esperar(25_000);
      }
      return true;
    },
  });
}

async function encender(carpeta, sesion, grupos, acceso) {
  if (!grupos.size) throw new Error('Todavía no hay grupos autorizados. Mira la lista con "grupos" y usa "autorizar ID".');
  // Sin límite, una lectura colgada dejaría esperando a todos los grupos.
  api.limitRequests(20_000);
  const interpretar = acceso && crearInterprete(acceso);
  const avisar = (error) => anotar(`Falla: ${error?.message ?? error}`);
  const datos = new Map([...new Set(grupos.values())].map((club) => [club, crearDatos(api, club)]));
  const bots = new Map([...datos].map(([club, suyos]) => [club, crearBot(suyos, avisar, interpretar)]));
  const responder = crearReconocedor({
    carpeta,
    anotar,
    responder: (texto, grupo) => bots.get(grupos.get(grupo))(texto),
    personasDe: (grupo) => datos.get(grupos.get(grupo)).nombres(),
  });
  await conectar({
    sesion,
    grupos,
    async alAbrir(socket) {
      anotar(`Versión ${NOVEDADES[0].version}. Conectado. Contesta en ${grupos.size} grupo(s) cuando lo mencionan. Agente: ${acceso ? 'sí' : 'no'}. Ctrl+C para apagar.`);
      try {
        if (await publicarNovedades({ carpeta, grupos, enviar: (grupo, text) => socket.sendMessage(grupo, { text }) })) anotar('Publicó las novedades.');
      } catch {
        anotar('No se pudieron publicar las novedades.');
      }
      return false;
    },
    ...crearContestador({
      preguntaDe: crearFiltro({ grupos, contestados: memoriaDeContestados(carpeta) }),
      responder,
      contenidoDe: normalizeMessageContent,
      anotar,
      crearId: () => generateMessageIDV2(),
    }),
  });
}

async function principal([orden = 'encender', id, ...argumentos]) {
  // Todo lo que se cree desde aquí lo lee solo su dueño, también lo que escribe Baileys.
  process.umask(0o077);
  const carpeta = carpetaDelBot();
  if (orden === 'autorizar' || orden === 'quitar') {
    prepararCarpeta(carpeta);
    const [club = CLUB] = argumentos;
    if (orden === 'autorizar') {
      const clubes = (await api.getClubs()).map((c) => c.name);
      if (!clubes.includes(club)) throw new Error(`No hay un club llamado "${club}". Los que hay: ${clubes.join(', ')}.`);
    }
    const grupos = cambiarGrupo(carpeta, id, orden === 'autorizar' ? club : null);
    console.log(`Grupos autorizados: ${grupos.size}. Si el bot está encendido, reinícialo.`);
  } else if (orden === 'novedades') {
    if (id === 'no') guardarAnuncio(carpeta, null);
    else if (id) {
      if (!leerGrupos(carpeta).has(id)) throw new Error('Ese grupo no está autorizado. Mira la lista con "grupos".');
      guardarAnuncio(carpeta, { grupo: id, ultima: leerAnuncio(carpeta)?.ultima ?? null });
    }
    const anuncio = leerAnuncio(carpeta);
    const texto = anuncio && textoNovedades(anuncio.ultima);
    console.log(!anuncio ? 'Las novedades no se publican en ningún grupo.' : texto ? `Al encender el bot se publicará en ${anuncio.grupo}:\n\n${texto}` : 'No hay novedades por publicar.');
  } else if (orden === 'vincular' || orden === 'desvincular') {
    const clubes = [...new Set(leerGrupos(carpeta).values())];
    const personas = new Map((await Promise.all(clubes.map((c) => crearDatos(api, c).nombres()))).flat().map((p) => [p.person_id, p]));
    const jugadores = [...personas.values()];
    // Solo una orden puede modificar los vínculos a la vez, incluso con el bot encendido.
    await reservarSesion(`${carpeta}/jugadores.json`, 'Hay otra orden cambiando los vínculos. Intenta de nuevo.');
    if (orden === 'vincular') console.log(`Listo: ${vincular(carpeta, id, argumentos.join(' '), jugadores)} quedó vinculado.`);
    else console.log(desvincular(carpeta, id, jugadores) ? 'Listo: ese jugador quedó sin cuenta.' : 'Ese jugador no tenía una cuenta vinculada.');
  } else if (orden === 'grupos' || orden === 'encender') {
    const sesion = prepararCarpeta(carpeta);
    await reservarSesion(carpeta);
    const grupos = leerGrupos(carpeta);
    await (orden === 'grupos' ? listarGrupos(sesion, grupos) : encender(carpeta, sesion, grupos, leerAcceso(carpeta)));
  } else console.log(USO);
}

try {
  await principal(process.argv.slice(2));
  // Baileys puede dejar temporizadores vivos.
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
