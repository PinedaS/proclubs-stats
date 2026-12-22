// Entiende la pregunta y devuelve la respuesta. No sabe por dónde llegó: la consola o un chat.
import {
  AVISOS,
  AYUDA,
  ERROR,
  MAX_ULTIMOS,
  SIN_AGENTE,
  TARDA,
  buscarJugador,
  clave,
  columnaDe,
  minimoDe,
  COLUMNAS,
  nombreDe,
  sentido,
  textoComparar,
  textoDato,
  textoJugador,
  textoJugadorReciente,
  textoMejorJugador,
  textoUltimoPartido,
  textoUltimosPartidos,
} from './respuestas.js';

/** Cuántos partidos son "los últimos" cuando no dicen el número. */
export const ULTIMOS = 5;

/** @typedef {'mayor' | 'menor' | 'mejor' | 'peor'} Orden */
/** @typedef {{ dato: string, orden: Orden }} Pedido */
/**
 * "aproximada": la frase nombra el último partido o al mejor jugador pero dice algo más; si hay agente, la interpreta él.
 * @typedef {{ tipo: 'ultimo', aproximada?: boolean } | { tipo: 'ayuda', pedida?: boolean, falla?: boolean } | { tipo: 'aviso', motivo: keyof typeof AVISOS } | { tipo: 'mejor', orden?: Orden, aproximada?: boolean } | { tipo: 'ultimos', cantidad: number }
 *   | { tipo: 'dato', datos: Pedido[], cantidad?: number | null } | { tipo: 'comparar', nombres: string[] }
 *   | { tipo: 'jugador', nombres: string[], datos?: Pedido[] } | { tipo: 'reciente', nombres: string[], cantidad: number, datos?: Pedido[] }} Pregunta
 */

const PERIODO = /\b(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|hoy|ayer|semana|mes|temporada|20\d\d)\b/;
const ORDENES = { mas: 'mayor', mayor: 'mayor', menos: 'menor', menor: 'menor', mejor: 'mejor', peor: 'peor' };

/** @returns {Pregunta} */
export function entender(texto) {
  const original = String(texto)
    .normalize('NFC')
    .replace(/[¿?¡!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const comparar = /^compar\S*\s+(?:a\s+)?(.+?)\s+(?:con|contra|vs\.?|y)\s+(?:a\s+)?(.+)$/iu.exec(original);
  if (comparar) return { tipo: 'comparar', nombres: [comparar[1], comparar[2]] };
  const reciente = /^(?:datos|estad[ií]sticas|stats) de (.+?) en (?:el [uú]ltimo partido|los [uú]ltimos(?: (\d{1,3}))? partidos)$/iu.exec(original);
  if (reciente) return { tipo: 'reciente', nombres: [reciente[1]], cantidad: /[uú]ltimo partido$/iu.test(original) ? 1 : Number(reciente[2]) || ULTIMOS };
  const simple = original.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (!simple || /^(?:ayuda|help|menu|comandos|que (?:puedes hacer|sabes hacer|te puedo preguntar))$/.test(simple)) return { tipo: 'ayuda', pedida: true };
  if (/^(?:hola|buenas|buenos dias|buenas (?:tardes|noches)|hey|que mas)$/.test(simple)) return { tipo: 'aviso', motivo: 'saludo' };
  if (/^(?:muchas |mil )?gracias$/.test(simple)) return { tipo: 'aviso', motivo: 'gracias' };
  const ultimos = /^(?:datos de )?(?:los )?ultimos(?: (\d{1,3}))? partidos$/.exec(simple);
  if (ultimos) return { tipo: 'ultimos', cantidad: Number(ultimos[1]) || ULTIMOS };
  const jugador = /^(?:datos|estad[ií]sticas|stats) de (.+)$/iu.exec(original);
  if (jugador) return { tipo: 'jugador', nombres: [jugador[1]] };
  if (/^(?:el |datos del )?ultimo partido$/.test(simple)) return { tipo: 'ultimo' };
  if (/\bultimo partido\b/.test(simple)) return { tipo: 'ultimo', aproximada: true };
  // El MVP sin decir de qué partido es el primero de Mejor jugador, no quien suma más MVP de EA.
  if (/^(?:quien (?:es|va de) )?(?:el )?(?:mejor jugador|mvp)(?: del equipo)?$/.test(simple)) return { tipo: 'mejor' };
  if (/\bmejor jugador\b/.test(simple)) return PERIODO.test(simple) ? { tipo: 'aviso', motivo: 'periodo' } : { tipo: 'mejor', aproximada: true };
  if (/^(?:quien es )?(?:el )?peor jugador$/.test(simple)) return { tipo: 'mejor', orden: 'peor' };
  if (/^(?:los )?goleadores$/.test(simple)) return { tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }] };
  const dato = /^(?:quien (?:tiene|hizo|es el de|lleva) )?(?:el |la )?(mas|menos|mayor|menor|mejor|peor) (.+)$/.exec(simple);
  const columna = dato && COLUMNAS.find((c) => [c.title, c.label, c.pick].some((nombre) => nombre && clave(nombre) === clave(dato[2])));
  if (columna) return { tipo: 'dato', datos: [{ dato: columna.key, orden: ORDENES[dato[1]] }] };
  return { tipo: 'ayuda' };
}

// De a una, también entre clubes: el cálculo comparte estado, y dos preguntas a la vez podrían mezclar sus datos.
let turno = Promise.resolve('');

/**
 * @param {ReturnType<typeof import('./datos.js').crearDatos>} datos
 * @param {(error: unknown) => void} avisar Recibe el detalle técnico, que nunca va en la respuesta.
 * @param {((texto: string) => Promise<Pregunta | null>) | null} interpretar Agente opcional para lo que entender() no reconoce.
 * @param {number} esperaMs Cuánto puede tardar una respuesta, contando las que van antes en la fila.
 */
export function crearBot(datos, avisar = () => {}, interpretar = null, esperaMs = 45_000) {
  async function preguntaDe(texto) {
    const pregunta = entender(texto);
    if (!interpretar || !(pregunta.tipo === 'ayuda' ? !pregunta.pedida : 'aproximada' in pregunta)) return pregunta;
    try {
      return (await interpretar(texto)) ?? pregunta;
    } catch (error) {
      avisar(new Error(`el agente no respondió (${error.message})`));
      return pregunta.tipo === 'ayuda' ? { ...pregunta, falla: true } : pregunta;
    }
  }

  /** Agrega el enlace al lugar del dashboard donde está ese dato. */
  const conEnlace = (texto, destino) => `${texto}\n${datos.enlace(destino)}`;
  /** La persona, si el nombre corresponde a una sola; si no, la respuesta explica el problema y no lleva enlace. */
  const unica = (nombre, jugadores) => {
    const encontrados = buscarJugador(nombre, jugadores);
    return encontrados.length === 1 ? encontrados[0].person_id : null;
  };
  const valoresDe = (filas, id, pedidos) => {
    const fila = filas.find((f) => f.person_id === id);
    return fila ? [...new Set(pedidos.map(({ dato }) => nombreDe(fila, columnaDe(dato))))] : [];
  };

  const RESPUESTAS = {
    ayuda: async ({ falla }) => (falla ? SIN_AGENTE : AYUDA),
    aviso: async ({ motivo }) => AVISOS[motivo],

    async ultimo() {
      const ultimo = await datos.ultimoPartido();
      const texto = textoUltimoPartido(ultimo);
      return ultimo ? conEnlace(texto, { partido: ultimo.partido.match_id }) : texto;
    },

    async ultimos({ cantidad }) {
      const recientes = await datos.ultimosPartidos(Math.min(cantidad, MAX_ULTIMOS));
      const texto = textoUltimosPartidos(recientes, cantidad);
      return recientes.partidos.length ? conEnlace(texto, { view: 'matches', ultimos: recientes.partidos.length }) : texto;
    },

    async mejor({ orden }) {
      const mejor = await datos.mejorJugador();
      const texto = textoMejorJugador(mejor, mejor.puestos.length ? await datos.liderato(mejor) : null, orden === 'peor');
      return conEnlace(texto, { view: 'best' });
    },

    async dato({ datos: pedidos, cantidad }) {
      const ultimos = cantidad ? Math.min(cantidad, MAX_ULTIMOS) : null;
      const jugadores = await datos.jugadores(ultimos);
      const partes = pedidos.map(({ dato, orden }) => {
        const columna = columnaDe(dato);
        const minimo = minimoDe(columna, orden, jugadores);
        const destino = { dato, orden: sentido(columna, orden) > 0 ? 'asc' : 'desc', ultimos, minimo: minimo > 1 ? minimo : null };
        return conEnlace(textoDato(columna, orden, jugadores, ultimos, cantidad), destino);
      });
      return partes.join('\n\n');
    },

    async jugador({ nombres: [nombre], datos: pedidos = [] }) {
      const mejor = await datos.mejorJugador();
      const id = unica(nombre, mejor.jugadores);
      const texto = textoJugador(nombre, mejor, valoresDe(mejor.jugadores, id, pedidos));
      return id == null ? texto : conEnlace(texto, { jugador: id });
    },

    async reciente({ nombres: [nombre], cantidad, datos: pedidos = [] }) {
      const ultimos = Math.min(cantidad, MAX_ULTIMOS);
      const recientes = await datos.ultimosPartidos(ultimos);
      const jugadores = await datos.nombres();
      const id = unica(nombre, jugadores);
      const valores = pedidos.length && id != null ? valoresDe(await datos.jugadores(ultimos), id, pedidos) : [];
      const texto = textoJugadorReciente(nombre, recientes, jugadores, cantidad, valores);
      if (id == null || !recientes.partidos.length) return texto;
      return conEnlace(texto, ultimos === 1 ? { partido: recientes.partidos[0].match_id } : { jugador: id, ultimos });
    },

    async comparar({ nombres }) {
      const mejor = await datos.mejorJugador();
      const [a, b] = nombres.map((nombre) => unica(nombre, mejor.jugadores));
      const texto = textoComparar(nombres, mejor);
      return a == null || b == null || a === b ? texto : conEnlace(texto, { a, b });
    },
  };

  async function atender(texto) {
    const pregunta = await preguntaDe(texto);
    try {
      return await RESPUESTAS[pregunta.tipo](/** @type {any} */ (pregunta));
    } catch (error) {
      avisar(error);
      return ERROR;
    }
  }

  return async (texto) => {
    let reloj;
    let vencida = false;
    const limite = new Promise((listo) => {
      reloj = setTimeout(() => {
        vencida = true;
        listo(TARDA);
      }, esperaMs);
    });
    // La que tarda conserva su turno hasta terminar, para no cruzarse con la siguiente. Las que vencieron esperando ya no se calculan.
    turno = turno.then(() => (vencida ? TARDA : atender(texto)));
    const respuesta = await Promise.race([turno, limite]);
    clearTimeout(reloj);
    return respuesta;
  };
}
