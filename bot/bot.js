// Entiende la pregunta y devuelve la respuesta. No sabe por dónde llegó: consola hoy, un chat después.
import { AYUDA, ERROR, textoComparar, textoGoleadores, textoJugador, textoMejorJugador, textoUltimoPartido } from './respuestas.js';

/** @returns {{ tipo: 'ultimo' | 'mejor' | 'goleadores' | 'ayuda' } | { tipo: 'jugador' | 'comparar', nombres: string[] }} */
export function entender(texto) {
  const original = String(texto)
    .normalize('NFC')
    .replace(/[¿?¡!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const comparar = /^compar\S*\s+(?:a\s+)?(.+?)\s+(?:con|contra|vs\.?|y)\s+(?:a\s+)?(.+)$/iu.exec(original);
  if (comparar) return { tipo: 'comparar', nombres: [comparar[1], comparar[2]] };
  const jugador = /^(?:datos|estad[ií]sticas|stats) de (.+)$/iu.exec(original);
  if (jugador) return { tipo: 'jugador', nombres: [jugador[1]] };
  const simple = original.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (/\bultimo partido\b/.test(simple)) return { tipo: 'ultimo' };
  if (/\bmejor jugador\b/.test(simple)) return { tipo: 'mejor' };
  if (/^(?:los )?goleadores$/.test(simple)) return { tipo: 'goleadores' };
  return { tipo: 'ayuda' };
}

/**
 * @param {ReturnType<typeof import('./datos.js').crearDatos>} datos
 * @param {(error: unknown) => void} avisar Recibe el detalle técnico, que nunca va en la respuesta.
 * @param {ReturnType<typeof import('./interprete.js').crearInterprete> | null} interpretar Agente opcional para lo que entender() no reconoce.
 */
export function crearBot(datos, avisar = () => {}, interpretar = null) {
  async function preguntaDe(texto) {
    const pregunta = entender(texto);
    if (pregunta.tipo !== 'ayuda' || !interpretar) return pregunta;
    try {
      return (await interpretar(texto)) ?? pregunta;
    } catch (error) {
      avisar(new Error(`el agente no respondió (${error.message})`));
      return pregunta;
    }
  }

  async function atender(texto) {
    const pregunta = await preguntaDe(texto);
    try {
      if (pregunta.tipo === 'ultimo') return textoUltimoPartido(await datos.ultimoPartido());
      if (pregunta.tipo === 'ayuda') return AYUDA;
      if (pregunta.tipo === 'goleadores') return textoGoleadores(await datos.jugadores());
      const mejor = await datos.mejorJugador();
      if (pregunta.tipo === 'comparar') return textoComparar(pregunta.nombres, mejor);
      if (pregunta.tipo === 'jugador') return textoJugador(pregunta.nombres[0], mejor);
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
