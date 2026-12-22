// Decide qué mensajes de WhatsApp se contestan. Sin red y sin guardar textos: solo recuerda identificadores.

import { LARGA } from './respuestas.js';

export const LIMITES = { texto: 300, antiguedadMs: 2 * 60_000, porMinuto: 10, recordados: 500 };

/** Quita el dispositivo: "123:4@lid" y "123@lid" son la misma cuenta. */
export const cuenta = (jid) => String(jid ?? '').replace(/:\d+@/, '@');

/**
 * @param {{ grupos: { has(id: string): boolean }, ahora?: () => number }} opciones
 * @returns Función que da la pregunta, sin la mención, null si no hay que contestar o el aviso que corresponde.
 */
export function crearFiltro({ grupos, ahora = Date.now }) {
  const vistos = new Set();
  let respuestas = [];

  /**
   * @param {any} mensaje Mensaje de Baileys.
   * @param {any} contenido Su contenido ya desenvuelto (normalizeMessageContent).
   * @param {(string | null | undefined)[]} propios Las dos formas de identificar al bot: LID y número.
   */
  return function preguntaDe(mensaje, contenido, propios) {
    const { remoteJid, fromMe, id } = mensaje.key ?? {};
    if (fromMe || !id || !grupos.has(remoteJid)) return null;

    // Las menciones viajan en este tipo de texto o en lo escrito al pie de una foto, un video o un archivo.
    const parte = contenido?.extendedTextMessage ?? contenido?.imageMessage ?? contenido?.videoMessage ?? contenido?.documentMessage;
    const text = parte?.text ?? parte?.caption;
    const contextInfo = parte?.contextInfo;
    if (!text) return null;
    const bot = new Set(propios.filter(Boolean).map(cuenta));
    if (!contextInfo?.mentionedJid?.some((jid) => bot.has(cuenta(jid)))) return null;

    const momento = ahora();
    // Un mensaje sin hora da NaN y tampoco se contesta.
    if (!(momento - Number(mensaje.messageTimestamp) * 1000 <= LIMITES.antiguedadMs)) return null;
    if (vistos.has(id)) return null;
    respuestas = respuestas.filter((t) => momento - t < 60_000);
    if (respuestas.length >= LIMITES.porMinuto) return null;

    respuestas.push(momento);
    vistos.add(id);
    if (vistos.size > LIMITES.recordados) vistos.delete(vistos.values().next().value);

    if (text.length > LIMITES.texto) return { aviso: LARGA };
    const menciones = new Set([...bot].map((jid) => `@${jid.split('@')[0]}`));
    return text
      .split(/\s+/)
      .filter((palabra) => !menciones.has(palabra.replace(/[^\d@]+$/, '')))
      .join(' ')
      .trim();
  };
}
