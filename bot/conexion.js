// Qué hacer cuando WhatsApp corta la conexión. Los números son los de DisconnectReason, de Baileys.

import { LIMITES } from './filtro.js';

const DETENER = {
  401: 'WhatsApp cerró la sesión. Borra la carpeta de la sesión y vuelve a vincular el bot.',
  403: 'WhatsApp bloqueó o restringió la cuenta. No insistas: revisa el aviso en el teléfono.',
  411: 'La cuenta no admite dispositivos vinculados. Actualiza WhatsApp en el teléfono.',
  440: 'Otra conexión está usando esta sesión. Deja encendido un solo bot.',
  500: 'La sesión está dañada. Borra la carpeta de la sesión y vuelve a vincular el bot.',
};

/**
 * @param {{ codigo?: number, intentos: number, vinculado: boolean }} corte
 * @returns {{ motivo: string } | { esperaMs: number }}
 */
export function trasCorte({ codigo, intentos, vinculado }) {
  if (codigo && DETENER[codigo]) return { motivo: DETENER[codigo] };
  // 515: WhatsApp pide reconectar justo después de vincular.
  if (codigo === 515) return { esperaMs: 0 };
  if (!vinculado) return { motivo: 'No se vinculó a tiempo o no hay conexión. Repite el comando para ver otro código.' };
  return { esperaMs: Math.min(2_000 * 2 ** intentos, 60_000) };
}

/** Pausa entre las respuestas atrasadas, para no enviarlas todas de golpe. */
const PAUSA_MS = 5_000;

const dormir = (ms) => new Promise((listo) => setTimeout(listo, ms));

/**
 * Mantiene la conexión hasta que alAbrir devuelva true, se pida apagar o WhatsApp la cierre del todo.
 * Recibe la forma de crear el socket para poder probarse sin red.
 * @param {{
 *   crear: () => any, guardar: () => Promise<void>, vinculado: () => boolean,
 *   alAbrir: (socket: any, recienVinculado: boolean) => Promise<boolean>,
 *   alRecibir?: (socket: any, mensaje: any) => Promise<void>, alRecibirAtrasados?: (socket: any, mensajes: any[]) => Promise<void>, alCodigo?: (qr: string) => void,
 *   alConectar?: (socket: any) => void, alDesconectar?: () => void,
 *   anotar?: (texto: string) => void, esperar?: (ms: number) => Promise<void>, apagado?: AbortSignal,
 * }} opciones
 */
export function mantener({
  crear,
  guardar,
  vinculado,
  alAbrir,
  alRecibir = async () => {},
  alRecibirAtrasados = async () => {},
  alConectar = () => {},
  alDesconectar = () => {},
  alCodigo = () => {},
  anotar = () => {},
  esperar = dormir,
  apagado,
}) {
  let guardado = Promise.resolve();
  let intentos = 0;
  let recienVinculado = false;
  let cerrando = false;
  let atrasados = [];
  let juntando = false;
  let abierto = false;
  let socket;

  return new Promise((terminar, fallar) => {
    async function cerrar(error) {
      if (cerrando) return;
      cerrando = true;
      alDesconectar();
      socket?.end(undefined);
      try {
        await guardado;
        if (error) fallar(error);
        else terminar(undefined);
      } catch (alGuardar) {
        fallar(alGuardar);
      }
    }

    async function alCambiar(actual, { connection, lastDisconnect, qr, isNewLogin }) {
      if (cerrando || socket !== actual) return;
      if (isNewLogin) recienVinculado = true;
      if (qr) alCodigo(qr);
      if (connection === 'open') {
        intentos = 0;
        abierto = true;
        if (await alAbrir(actual, recienVinculado)) await cerrar();
        else if (abierto && !cerrando && socket === actual) {
          alConectar(actual);
          void contestarAtrasados();
        }
      }
      if (connection !== 'close') return;
      abierto = false;
      alDesconectar();
      const siguiente = trasCorte({ codigo: lastDisconnect?.error?.output?.statusCode, intentos, vinculado: vinculado() });
      if ('motivo' in siguiente) return cerrar(new Error(siguiente.motivo));
      intentos++;
      if (siguiente.esperaMs) anotar(`Sin conexión. Reintento en ${siguiente.esperaMs / 1000} s.`);
      await esperar(siguiente.esperaMs);
      if (!cerrando && socket === actual) abrir();
    }

    /** Junta lo que llegó con el bot apagado: WhatsApp lo entrega por partes y sin avisar cuál es la última. */
    async function contestarAtrasados() {
      if (juntando || !atrasados.length) return;
      juntando = true;
      let antes;
      do {
        antes = atrasados.length;
        await esperar(PAUSA_MS);
      } while (atrasados.length !== antes);
      juntando = false;
      // Si se cortó mientras esperaba, quedan guardados hasta la próxima conexión.
      if (cerrando || !abierto) return;
      const juntos = atrasados;
      atrasados = [];
      await alRecibirAtrasados(socket, juntos);
    }

    function abrir() {
      const actual = crear();
      socket = actual;
      actual.ev.on('creds.update', () => {
        guardado = guardado.then(guardar);
        guardado.catch(cerrar);
      });
      actual.ev.on('messages.upsert', ({ messages, type }) => {
        if (cerrando || socket !== actual) return;
        if (type === 'notify') for (const mensaje of messages) void alRecibir(actual, mensaje);
        // "append" son los que llegaron con el bot apagado, y también los que envía él mismo.
        else if (type === 'append') {
          atrasados.push(...messages.filter((m) => !m.key?.fromMe));
          void contestarAtrasados();
        }
      });
      actual.ev.on('connection.update', (cambio) => void alCambiar(actual, cambio).catch(cerrar));
    }

    if (apagado?.aborted) return terminar(undefined);
    apagado?.addEventListener('abort', () => void cerrar(), { once: true });
    abrir();
  });
}

/**
 * Contesta los mensajes que el filtro acepta. Los avisos nunca llevan el texto ni el teléfono.
 * Si se corta la conexión al enviar, guarda la respuesta en memoria y la reintenta una sola vez al volver:
 * nunca salen más mensajes que preguntas aceptadas.
 */
export function crearContestador({ preguntaDe, responder, contenidoDe, anotar, esperar = dormir, ahora = Date.now, crearId = null }) {
  const leer = (socket, mensaje, atrasado) => preguntaDe(mensaje, contenidoDe(mensaje.message), [socket.user?.lid, socket.user?.id], atrasado);
  let conectado = null;
  /** @type {{ grupo: string, igual: string, fallo: number, datos: [string, any, any], nota: string }[]} */
  let pendientes = [];
  let reintentando = false;

  async function contestar(socket, mensaje, pregunta) {
    const { remoteJid: grupo, participant, participantAlt } = mensaje.key;
    let respuesta;
    try {
      respuesta =
        typeof pregunta === 'string'
          ? await responder({ texto: pregunta, grupo, autor: [participant, participantAlt], participantes: async () => (await socket.groupMetadata(grupo)).participants })
          : pregunta.aviso;
    } catch {
      return anotar('No se pudo preparar una respuesta.');
    }
    // Con el mismo identificador, si el primer envío sí llegó, WhatsApp no lo muestra dos veces.
    /** @type {[string, any, any]} */
    const datos = [grupo, typeof respuesta === 'string' ? { text: respuesta } : respuesta, { quoted: mensaje, ...(crearId && { messageId: crearId() }) }];
    const nota = respuesta?.mentions?.length ? 'Contestó con etiquetas.' : 'Contestó una pregunta.';
    try {
      await socket.sendMessage(...datos);
      anotar(nota);
    } catch {
      // Un aviso no vale un reintento.
      if (typeof pregunta !== 'string') return anotar('No se pudo enviar una respuesta.');
      anotar('No se pudo enviar una respuesta. Se reintentará una vez al volver la conexión.');
      const igual = `${grupo} ${participant} ${pregunta.toLowerCase()}`;
      pendientes = pendientes.filter((p) => p.igual !== igual);
      pendientes.push({ grupo, igual, fallo: ahora(), datos, nota });
      const delGrupo = pendientes.filter((p) => p.grupo === grupo);
      if (delGrupo.length > LIMITES.reintentosPorGrupo) pendientes.splice(pendientes.indexOf(delGrupo[0]), 1);
      // La conexión pudo volver mientras se preparaba la respuesta.
      if (conectado && conectado !== socket) void reintentar();
    }
  }

  /** De a una y con pausa. Si vuelve a cortarse, las que faltan esperan la próxima conexión. */
  async function reintentar() {
    if (reintentando) return;
    reintentando = true;
    while (conectado && pendientes.length) {
      const socket = conectado;
      await esperar(PAUSA_MS);
      if (conectado !== socket) continue;
      pendientes = pendientes.filter((p) => ahora() - p.fallo <= LIMITES.reintentoMs);
      // Gasta del mismo máximo por minuto que las respuestas nuevas: si no queda, espera otra pausa.
      if (!pendientes.length || preguntaDe.reservar?.() === false) continue;
      const pendiente = pendientes.shift();
      try {
        await socket.sendMessage(...pendiente.datos);
        anotar(`${pendiente.nota} Fue un reintento.`);
      } catch {
        anotar('El reintento también falló: esa respuesta se descarta.');
      }
    }
    reintentando = false;
  }

  return {
    alConectar(socket) {
      conectado = socket;
      void reintentar();
    },
    alDesconectar() {
      conectado = null;
    },

    async alRecibir(socket, mensaje) {
      const pregunta = leer(socket, mensaje, false);
      if (pregunta !== null) await contestar(socket, mensaje, pregunta);
    },

    /** De lo que llegó con el bot apagado contesta las últimas preguntas de cada grupo, sin repetir la misma. */
    async alRecibirAtrasados(socket, mensajes) {
      const grupos = new Map();
      // WhatsApp no asegura el orden de entrega.
      const enOrden = [...mensajes].sort((a, b) => Number(a.messageTimestamp) - Number(b.messageTimestamp));
      for (const mensaje of enOrden) {
        const pregunta = leer(socket, mensaje, true);
        if (pregunta === null) continue;
        const { remoteJid, participant } = mensaje.key;
        const suyas = grupos.get(remoteJid) ?? new Map();
        const igual = `${participant} ${typeof pregunta === 'string' ? pregunta.toLowerCase() : pregunta.aviso}`;
        suyas.delete(igual);
        grupos.set(remoteJid, suyas.set(igual, { mensaje, pregunta }));
      }
      const elegidas = [...grupos.values()].flatMap((suyas) => [...suyas.values()].slice(-LIMITES.atrasadosPorGrupo));
      for (const [i, { mensaje, pregunta }] of elegidas.entries()) {
        if (i) await esperar(PAUSA_MS);
        await contestar(socket, mensaje, pregunta);
      }
    },
  };
}
