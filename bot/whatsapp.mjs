// Conecta el bot a WhatsApp con Baileys, que no es oficial: usar solo una cuenta aparte. Ver README.md.
import makeWASocket, { normalizeMessageContent, useMultiFileAuthState } from 'baileys';
import qr from 'qrcode-terminal';
import * as api from '../dashboard/api.js';
import { crearBot } from './bot.js';
import { crearContestador, mantener } from './conexion.js';
import { CLUB, crearDatos } from './datos.js';
import { crearFiltro } from './filtro.js';
import { crearInterprete, leerAcceso } from './interprete.js';
import { cambiarGrupo, carpetaDelBot, leerGrupos, prepararCarpeta, reservarSesion } from './sesion.js';

const USO = `Uso: npm run whatsapp [-- orden]
  (sin orden)      enciende el bot; se apaga con Ctrl+C
  grupos           vincula la cuenta si falta y lista sus grupos
  autorizar ID [CLUB]  permite contestar en ese grupo con los datos de CLUB (nombre exacto)
  quitar ID        deja de contestar en ese grupo`;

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

async function encender(sesion, grupos, acceso) {
  if (!grupos.size) throw new Error('Todavía no hay grupos autorizados. Mira la lista con "grupos" y usa "autorizar ID".');
  // Sin límite, una lectura colgada dejaría esperando a todos los grupos.
  api.limitRequests(20_000);
  const interpretar = acceso && crearInterprete(acceso);
  const avisar = (error) => anotar(`Falla: ${error?.message ?? error}`);
  const bots = new Map([...new Set(grupos.values())].map((club) => [club, crearBot(crearDatos(api, club), avisar, interpretar)]));
  const responder = (texto, grupo) => bots.get(grupos.get(grupo))(texto);
  await conectar({
    sesion,
    grupos,
    async alAbrir() {
      anotar(`Conectado. Contesta en ${grupos.size} grupo(s) cuando lo mencionan. Agente: ${acceso ? 'sí' : 'no'}. Ctrl+C para apagar.`);
      return false;
    },
    alRecibir: crearContestador({ preguntaDe: crearFiltro({ grupos }), responder, contenidoDe: normalizeMessageContent, anotar }),
  });
}

async function principal([orden = 'encender', id, club = CLUB]) {
  // Todo lo que se cree desde aquí lo lee solo su dueño, también lo que escribe Baileys.
  process.umask(0o077);
  const carpeta = carpetaDelBot();
  if (orden === 'autorizar' || orden === 'quitar') {
    prepararCarpeta(carpeta);
    if (orden === 'autorizar') {
      const clubes = (await api.getClubs()).map((c) => c.name);
      if (!clubes.includes(club)) throw new Error(`No hay un club llamado "${club}". Los que hay: ${clubes.join(', ')}.`);
    }
    const grupos = cambiarGrupo(carpeta, id, orden === 'autorizar' ? club : null);
    console.log(`Grupos autorizados: ${grupos.size}. Si el bot está encendido, reinícialo.`);
  } else if (orden === 'grupos' || orden === 'encender') {
    const sesion = prepararCarpeta(carpeta);
    await reservarSesion(carpeta);
    const grupos = leerGrupos(carpeta);
    await (orden === 'grupos' ? listarGrupos(sesion, grupos) : encender(sesion, grupos, leerAcceso(carpeta)));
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
