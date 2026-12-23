// Decide qué mensajes de WhatsApp se contestan. Sin red y sin guardar textos: solo recuerda identificadores.

import { LARGA } from './respuestas.js';

export const LIMITES = {
  texto: 300,
  antiguedadMs: 2 * 60_000,
  // Contra el spam: entre todos los grupos, y de cada persona en cada grupo.
  porMinuto: 10,
  porPersona: 4,
  recordados: 500,
  atrasadoMs: 2 * 60 * 60_000,
  atrasadosPorGrupo: 3,
  // Respuestas que no salieron por un corte: cuánto se guardan y cuántas por grupo.
  reintentoMs: 10 * 60_000,
  reintentosPorGrupo: 3,
};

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
  /** Lo que preguntó cada persona en el último minuto. @type {Map<string, { momento: number, texto: string }[]>} */
  let personas = new Map();

  /** Aparta un envío del máximo por minuto, que comparten las respuestas nuevas y los reintentos. False si no queda. */
  function reservar() {
    const momento = ahora();
    respuestas = respuestas.filter((t) => momento - t < 60_000);
    if (respuestas.length >= LIMITES.porMinuto) return false;
    respuestas.push(momento);
    return true;
  }

  /**
   * @param {any} mensaje Mensaje de Baileys.
   * @param {any} contenido Su contenido ya desenvuelto (normalizeMessageContent).
   * @param {(string | null | undefined)[]} propios Las dos formas de identificar al bot: LID y número.
   * @param {boolean} [atrasado] Llegó con el bot apagado: admite más antigüedad y no gasta el máximo por minuto.
   */
  function preguntaDe(mensaje, contenido, propios, atrasado = false) {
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
    // Se anota antes de enviar, también lo que se ignora: ante un corte es mejor perder una respuesta que repetirla.
    vistos.add(id);
    if (vistos.size > LIMITES.recordados) vistos.delete(vistos.values().next().value);
    contestados?.guardar([...vistos]);

    const menciones = new Set([...bot].map((jid) => `@${jid.split('@')[0]}`));
    const pregunta = text
      .split(/\s+/)
      .filter((palabra) => !menciones.has(palabra.replace(/^[\p{P}\p{S}]+?(?=@)|(?<=\d)[\p{P}\p{S}]+$/gu, '')))
      .join(' ')
      .trim();
    if (!atrasado) {
      personas = new Map([...personas].map(([p, suyas]) => /** @type {const} */ ([p, suyas.filter((s) => momento - s.momento < 60_000)])).filter(([, suyas]) => suyas.length));
      const persona = `${remoteJid} ${cuenta(mensaje.key.participant)}`;
      const suyas = personas.get(persona) ?? [];
      const escrito = pregunta.toLowerCase();
      // La misma pregunta, repetida enseguida, ya tiene su respuesta. Los topes no se avisan: decirlos ayudaría a quien abusa.
      if (suyas.some((s) => s.texto === escrito) || suyas.length >= LIMITES.porPersona || !reservar()) return null;
      personas.set(persona, [...suyas, { momento, texto: escrito }]);
    }
    return text.length > LIMITES.texto ? { aviso: LARGA } : pregunta;
  }
  return Object.assign(preguntaDe, { reservar });
}
