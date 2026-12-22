// Entiende la pregunta y devuelve la respuesta. No sabe por dónde llegó: consola hoy, un chat después.
import { AYUDA, ERROR, textoComparar, textoMejorJugador, textoUltimoPartido } from './respuestas.js';

/** @returns {{ tipo: 'ultimo' | 'mejor' | 'ayuda' } | { tipo: 'comparar', nombres: string[] }} */
export function entender(texto) {
  const original = String(texto)
    .normalize('NFC')
    .replace(/[¿?¡!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const comparar = /^compar\S*\s+(?:a\s+)?(.+?)\s+(?:con|contra|vs\.?|y)\s+(?:a\s+)?(.+)$/iu.exec(original);
  if (comparar) return { tipo: 'comparar', nombres: [comparar[1], comparar[2]] };
  const simple = original.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (/\bultimo partido\b/.test(simple)) return { tipo: 'ultimo' };
  if (/\bmejor jugador\b/.test(simple)) return { tipo: 'mejor' };
  return { tipo: 'ayuda' };
}

/**
 * @param {ReturnType<typeof import('./datos.js').crearDatos>} datos
 * @param {(error: unknown) => void} avisar Recibe el detalle técnico, que nunca va en la respuesta.
 */
export function crearBot(datos, avisar = () => {}) {
  async function atender(texto) {
    const pregunta = entender(texto);
    try {
      if (pregunta.tipo === 'ultimo') return textoUltimoPartido(await datos.ultimoPartido());
      if (pregunta.tipo === 'ayuda') return AYUDA;
      const mejor = await datos.mejorJugador();
      if (pregunta.tipo === 'comparar') return textoComparar(pregunta.nombres, mejor);
      return textoMejorJugador(mejor, mejor.puestos.length ? await datos.liderato(mejor) : null);
    } catch (error) {
      avisar(error);
      return ERROR;
    }
  }

  // De a una: el cálculo comparte estado, y dos preguntas a la vez podrían mezclar sus datos.
  let turno = Promise.resolve('');
  return (texto) => (turno = turno.then(() => atender(texto)));
}
