// Qué hacer cuando WhatsApp corta la conexión. Los números son los de DisconnectReason, de Baileys.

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

const dormir = (ms) => new Promise((listo) => setTimeout(listo, ms));

/**
 * Mantiene la conexión hasta que alAbrir devuelva true, se pida apagar o WhatsApp la cierre del todo.
 * Recibe la forma de crear el socket para poder probarse sin red.
 * @param {{
 *   crear: () => any, guardar: () => Promise<void>, vinculado: () => boolean,
 *   alAbrir: (socket: any, recienVinculado: boolean) => Promise<boolean>,
 *   alRecibir?: (socket: any, mensaje: any) => Promise<void>, alCodigo?: (qr: string) => void,
 *   anotar?: (texto: string) => void, esperar?: (ms: number) => Promise<void>, apagado?: AbortSignal,
 * }} opciones
 */
export function mantener({ crear, guardar, vinculado, alAbrir, alRecibir = async () => {}, alCodigo = () => {}, anotar = () => {}, esperar = dormir, apagado }) {
  let guardado = Promise.resolve();
  let intentos = 0;
  let recienVinculado = false;
  let cerrando = false;
  let socket;

  return new Promise((terminar, fallar) => {
    async function cerrar(error) {
      if (cerrando) return;
      cerrando = true;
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
        if (await alAbrir(actual, recienVinculado)) await cerrar();
      }
      if (connection !== 'close') return;
      const siguiente = trasCorte({ codigo: lastDisconnect?.error?.output?.statusCode, intentos, vinculado: vinculado() });
      if ('motivo' in siguiente) return cerrar(new Error(siguiente.motivo));
      intentos++;
      if (siguiente.esperaMs) anotar(`Sin conexión. Reintento en ${siguiente.esperaMs / 1000} s.`);
      await esperar(siguiente.esperaMs);
      if (!cerrando) abrir();
    }

    function abrir() {
      const actual = crear();
      socket = actual;
      actual.ev.on('creds.update', () => {
        guardado = guardado.then(guardar);
        guardado.catch(cerrar);
      });
      actual.ev.on('messages.upsert', ({ messages, type }) => {
        // "append" son mensajes que llegaron con el bot apagado.
        if (type === 'notify') for (const mensaje of messages) void alRecibir(actual, mensaje);
      });
      actual.ev.on('connection.update', (cambio) => void alCambiar(actual, cambio).catch(cerrar));
    }

    apagado?.addEventListener('abort', () => void cerrar(), { once: true });
    abrir();
  });
}

/** Contesta un mensaje si el filtro lo acepta. Los avisos nunca llevan el texto ni el teléfono. */
export function crearContestador({ preguntaDe, responder, contenidoDe, anotar }) {
  return async (socket, mensaje) => {
    try {
      const pregunta = preguntaDe(mensaje, contenidoDe(mensaje.message), [socket.user?.lid, socket.user?.id]);
      if (pregunta === null) return;
      const { remoteJid: grupo, participant, participantAlt } = mensaje.key;
      const respuesta =
        typeof pregunta === 'string'
          ? await responder({ texto: pregunta, grupo, autor: [participant, participantAlt], participantes: async () => (await socket.groupMetadata(grupo)).participants })
          : pregunta.aviso;
      await socket.sendMessage(grupo, typeof respuesta === 'string' ? { text: respuesta } : respuesta, { quoted: mensaje });
      anotar(respuesta?.mentions?.length ? 'Contestó con etiquetas.' : 'Contestó una pregunta.');
    } catch {
      anotar('No se pudo enviar una respuesta.');
    }
  };
}
