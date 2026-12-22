// Decide qué mensajes de WhatsApp se contestan. Sin red y sin guardar textos: solo recuerda identificadores.

import { LARGA } from './respuestas.js';

export const LIMITES = { texto: 300, antiguedadMs: 2 * 60_000, porMinuto: 10, recordados: 500, atrasadoMs: 2 * 60 * 60_000, atrasadosPorGrupo: 3 };

/** Quita el dispositivo: "123:4@lid" y "123@lid" son la misma cuenta. */
export const cuenta = (jid) => String(jid ?? '').replace(/:\d+@/, '@');

/**
 * @param {{ grupos: { has(id: string): boolean }, ahora?: () => number, contestados?: { leer(): string[], guardar(ids: string[]): void } }} opciones
 *   contestados recuerda los identificadores entre un encendido y otro.
 * @returns Función que da la pregunta, sin la mención, null si no hay que contestar o el aviso que corresponde.
 */
export function crearFiltro({ grupos, ahora = Date.now, contestados }) {
  const vistos = new Set(contestados?.leer());
  let respuestas = [];

  /**
   * @param {any} mensaje Mensaje de Baileys.
   * @param {any} contenido Su contenido ya desenvuelto (normalizeMessageContent).
   * @param {(string | null | undefined)[]} propios Las dos formas de identificar al bot: LID y número.
   * @param {boolean} [atrasado] Llegó con el bot apagado: admite más antigüedad y no gasta el máximo por minuto.
   */
  return function preguntaDe(mensaje, contenido, propios, atrasado = false) {
    const { remoteJid, fromMe, id } = mensaje.key ?? {};
    if (fromMe || !id || !grupos.has(remoteJid)) return null;

    // Las menciones viajan en este tipo de texto o en lo escrito al pie de una foto, un video o un archivo.
    const parte = contenido?.extendedTextMessage ?? contenido?.imageMessage ?? contenido?.videoMessage ?? contenido?.documentMessage;
    const text = parte?.text ?? parte?.caption;
    const contextInfo = parte?.contextInfo;
    if (typeof text !== 'string' || !text) return null;
    const bot = new Set(propios.filter(Boolean).map(cuenta));
    const mencionados = contextInfo?.mentionedJid;
    if (!Array.isArray(mencionados) || !mencionados.some((jid) => bot.has(cuenta(jid)))) return null;

    const momento = ahora();
    // Un mensaje sin hora da NaN y tampoco se contesta.
    if (!(momento - Number(mensaje.messageTimestamp) * 1000 <= (atrasado ? LIMITES.atrasadoMs : LIMITES.antiguedadMs))) return null;
    if (vistos.has(id)) return null;
    if (!atrasado) {
      respuestas = respuestas.filter((t) => momento - t < 60_000);
      if (respuestas.length >= LIMITES.porMinuto) return null;
      respuestas.push(momento);
    }
    vistos.add(id);
    if (vistos.size > LIMITES.recordados) vistos.delete(vistos.values().next().value);
    // Se anota antes de enviar: ante un corte es mejor perder una respuesta que repetirla.
    contestados?.guardar([...vistos]);

    if (text.length > LIMITES.texto) return { aviso: LARGA };
    const menciones = new Set([...bot].map((jid) => `@${jid.split('@')[0]}`));
    return text
      .split(/\s+/)
      .filter((palabra) => !menciones.has(palabra.replace(/^[\p{P}\p{S}]+?(?=@)|(?<=\d)[\p{P}\p{S}]+$/gu, '')))
      .join(' ')
      .trim();
  };
}
