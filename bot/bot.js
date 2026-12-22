// Entiende la pregunta y devuelve la respuesta. No sabe por dónde llegó: la consola o un chat.
import { DECENAS, JUEGOS, N, NUMEROS } from './numeros.js';
import { entenderComando, esComando } from './comandos.js';
import { POR_90, entenderPorPartes, limpiar, repetirNombre, sacarDatos } from './partes.js';
import {
  AVISOS,
  AYUDA,
  ERROR,
  MAX_FILTRO,
  SIN_AGENTE,
  SIN_CUOTA,
  TARDA,
  buscarJugador,
  columnaDe,
  minimoDe,
  COLUMNAS,
  nombreDe,
  sentido,
  textoBalance,
  textoComparar,
  textoDato,
  textoJugador,
  textoJugadorReciente,
  textoMejorJugador,
  textoNombres,
  textoUltimoPartido,
  textoUltimosPartidos,
  textoUso,
} from './respuestas.js';

/** Cuántos partidos son "los últimos" cuando no dicen el número. */
export const ULTIMOS = 5;

/** @typedef {'mayor' | 'menor' | 'mejor' | 'peor'} Orden */
/** @typedef {{ dato: string, orden: Orden }} Pedido */
/**
 * "aproximada": la frase nombra el último partido o al mejor jugador pero dice algo más; si hay agente, la interpreta él.
 * @typedef {{ tipo: 'ultimo', aproximada?: boolean } | { tipo: 'ayuda', pedida?: boolean, falla?: boolean | 'cuota' } | { tipo: 'aviso', motivo: keyof typeof AVISOS } | { tipo: 'mejor', orden?: Orden, cantidad?: number, aproximada?: boolean } | { tipo: 'ultimos', cantidad: number }
 *   | { tipo: 'dato', datos: Pedido[], cantidad?: number | null } | { tipo: 'comparar', nombres: string[], cantidad?: number, datos?: Pedido[] }
 *   | { tipo: 'jugador', nombres: string[], datos?: Pedido[] } | { tipo: 'reciente', nombres: string[], cantidad: number, datos?: Pedido[] }
 *   | { tipo: 'balance', nombres: string[], cantidad: number, lado?: 'bien' | 'mal' }
 *   | { tipo: 'uso', comando?: string } | { tipo: 'nombres' }} Pregunta
 */

const ORDENES = { mas: 'mayor', mayor: 'mayor', menos: 'menor', menor: 'menor', mejor: 'mejor', peor: 'peor' };
const CANTIDAD_INVALIDA = /(?<![\p{L}\p{N}])[uú]ltim[oa]s?\s+(?:-\d+(?:[.,]\d+)?|\d+[.,]\d+)(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])(?:-\d+|\d+[.,]\d+) [uú]ltim[oa]s?(?![\p{L}\p{N}])/iu;
const RECIENTES = new RegExp(String.raw`\bultim[oa]s? (${N})\b(?: (?:${JUEGOS})\b|(?= (?:en|de|y|con|por)\b|$))|\b(${N}) ultim[oa]s\b|\bultim([oa]s?) (?:${JUEGOS})\b`);
const COLA = new RegExp(
  String.raw`(?:\s+(?:(?:en|de|durante)\s+(?:el\s+|los\s+|las\s+)?|del\s+)|[,;]\s+(?:los\s+|las\s+)?)(?:ultim[oa]s?(?:\s+(?:${N}))?|(?:${N})\s+ultim[oa]s)(?:\s+(?:${JUEGOS}))?$`,
  'u',
);
const RESUMEN = new RegExp(String.raw`^(?:datos de )?(?:los )?(?:(?:${N}) ultimos|ultimos(?: (?:${N}))?)(?: (?:${JUEGOS}))?$`);
const FECHA =
  /\b(?:hoy|ayer|anteayer|(?:esta|este|pasad[oa]|ultim[oa]) (?:semana|mes|temporada)|(?:mes|semana|temporada) pasad[oa]|temporadas? \d+|ultim[oa]s (?:\S+ )?(?:semanas|meses|temporadas))\b/;
const MES =
  /\b(?:en|durante|desde|hasta|de|del) (?:(?:el |la )?(?:mes|temporada|semana)|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|20\d\d|\d{1,2}\/\d{1,2})\b/;
const POSICION = 'delanteros?|defensor(?:es)?|defensas?(?: centrales?)?|mediocampistas?|volantes?|porteros?|arqueros?|lateral(?:es)?|central(?:es)?';
const FILTRO = new RegExp(
  String.raw`\b(?:partidos? (?:amistosos?|de (?:liga|play ?-?offs?)|ganados?|perdidos?|empatados?)|(?<!(?:porcenta[jg]e|cuantas|numero) )(?<!% )(?:en|de|solo) (?:(?:los|las|la) )?(?:amistosos?|liga|play ?-?offs?|victorias|derrotas)|primer(?:os|as)? (?:(?:${N}) )?(?:${JUEGOS})|(?:minimo|al menos|mas de|menos de) (?:de )?(?:${N}) (?:${JUEGOS}|pj)|(?:mejor|peor|como|de) (?:${POSICION})|de (?:local|visitante)|(?<!\ben )contra \S+)\b`,
);

const simplificar = (texto) =>
  String(texto)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[¿?¡!,;:.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Cuántos partidos recientes dice la frase; null si no habla de ellos. */
export function cantidadDe(texto) {
  if (CANTIDAD_INVALIDA.test(String(texto).normalize('NFC'))) return 0;
  const simple = simplificar(texto);
  const hallado = RECIENTES.exec(simple);
  if (!hallado && /\bultim[oa]s$/.test(simple)) return ULTIMOS;
  if (!hallado && /\bultim[oa]$/.test(simple)) return 1;
  // "El juego de ahorita" o "el partido pasado" es el último.
  if (!hallado && new RegExp(String.raw`\b(?:partido|juego|encuentro) (?:(?:de )?(?:ahorita|ahora|recien)|pasado|anterior)\b`).test(simple)) return 1;
  if (!hallado) return null;
  const numero = hallado[1] ?? hallado[2];
  if (!numero) return hallado[3].endsWith('s') ? ULTIMOS : 1;
  if (/^un[oa]?$/.test(numero)) return 1;
  if (/^\d+$/.test(numero)) return Math.min(Number(numero), Number.MAX_SAFE_INTEGER);
  if (numero === 'cien' || numero.startsWith('ciento ')) return numero === 'cien' ? 100 : 101;
  if (numero.startsWith('veinti')) return 20 + Math.max(1, NUMEROS.indexOf(numero.slice(6)));
  const [decena, unidad] = numero.split(' y ');
  return DECENAS.includes(decena) ? (DECENAS.indexOf(decena) + 2) * 10 + (unidad ? NUMEROS.indexOf(unidad) : 0) : NUMEROS.indexOf(numero);
}

/** De un solo partido no sale un puntaje de Mejor jugador: responden el MVP y las calificaciones. @returns {Pregunta} */
export function mejorDe(orden, cantidad) {
  if (cantidad === 1) return orden ? { tipo: 'dato', datos: [{ dato: 'avg_rating', orden }], cantidad } : { tipo: 'ultimo' };
  return { tipo: 'mejor', ...(orden && { orden }), ...(cantidad && { cantidad }) };
}

/** @returns {Pregunta} */
export function entender(texto) {
  const completa = String(texto)
    .normalize('NFC')
    .replace(/[¿?¡!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^por favor[,;:]?\s+|(?<!\b(?:de|con|contra|vs|y|a))[,;:]?\s+por favor[,;:.]*$/giu, '')
    .replace(/ (partido|juego|encuentro) (?:(?:de )?(?:ahorita|ahora|reci[eé]n)|pasado|anterior)(?=[,;:.]*$)/iu, ' último $1');
  // "… en los últimos 8 partidos" vale para cualquier consulta: se separa y se conserva la cantidad.
  const limpia = completa.replace(/[,;:.]+$/, '');
  const simple = simplificar(limpia);
  if (CANTIDAD_INVALIDA.test(limpia)) return { tipo: 'aviso', motivo: 'periodo' };
  const final = /^compar/iu.test(limpia) ? separarDato(limpia) : null;
  const conPeriodo = final?.texto ?? limpia;
  // Quita tildes solo para encontrar el periodo, sin alterar el nombre del jugador.
  const sinTildes = conPeriodo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const cola = COLA.exec(sinTildes);
  const original = cola ? conPeriodo.split(' ').slice(0, sinTildes.slice(0, cola.index).trim().split(' ').length).join(' ').replace(/[,;]$/, '') : conPeriodo;
  const cantidad = cola ? cantidadDe(cola[0]) : null;
  const jugador = /^(?:datos|estad[ií]sticas|stats) de (?!.*[uú]ltim)(.+)$/iu.exec(original);
  const comparar = /^compar\S*\s+(?:a\s+)?(.+?)\s+(?:con|contra|vs\.?|y)\s+(?:a\s+)?(.+)$/iu.exec(original);
  // Para los nombres, la preposición «de» introduce al jugador, no al filtro.
  const filtros = jugador ? simplificar(jugador[1]) : comparar ? comparar.slice(1).map(simplificar).join(' / ') : simple;
  if (/^contra quien (?:jugamos|fue) (?:la ultima vez|el ultimo partido)(?: y como quedo)?$/.test(simple)) return { tipo: 'ultimo' };
  if (FECHA.test(filtros) || MES.test(filtros)) return { tipo: 'aviso', motivo: 'periodo' };
  // "Uno contra Dos en goles" compara a dos personas; "goleadores contra Rival" pide un filtro que no hay.
  const frente = /^(\S+) contra (\S+) (?:en|por) (.+)$/iu.exec(original);
  const enDato = frente && !/^(?:goleador|todos|equipo)/i.test(frente[1]) && !columnaPorNombre(frente[1]) && columnaPorNombre(frente[3]);
  if (enDato && cantidad === 0) return { tipo: 'aviso', motivo: 'periodo' };
  if (enDato) return { tipo: 'comparar', nombres: [frente[1], frente[2]], ...(cantidad && { cantidad }), datos: [{ dato: enDato.key, orden: 'mayor' }] };
  if (FILTRO.test(filtros)) return { tipo: 'aviso', motivo: 'filtro' };
  if (cantidad === 0 || (RESUMEN.test(simple) && cantidadDe(simple) === 0)) return { tipo: 'aviso', motivo: 'periodo' };
  const recientes = cantidad ? { cantidad } : {};
  if (comparar) {
    const [, a, b] = comparar;
    if ([a, b].some((nombre) => /, | (?:y|con|vs[.]?) /iu.test(nombre))) return { tipo: 'aviso', motivo: 'varios' };
    const pedido = final ?? separarDato(b);
    const datos = pedido ? [{ dato: pedido.dato, orden: /** @type {Orden} */ ('mayor') }] : undefined;
    return { tipo: 'comparar', nombres: [a, final ? b : (pedido?.texto ?? b)], ...recientes, ...(datos && { datos }) };
  }
  if (!simple || /^(?:ayuda|help|menu|comandos|que (?:puedes hacer|sabes hacer|te puedo preguntar))$/.test(simple)) return { tipo: 'ayuda', pedida: true };
  if (/^(?:hola|buenas|buenos dias|buenas (?:tardes|noches)|hey|que mas)$/.test(simple)) return { tipo: 'aviso', motivo: 'saludo' };
  if (/^(?:muchas |mil )?gracias(?: crack| amigo| bot)?$/.test(simple)) return { tipo: 'aviso', motivo: 'gracias' };
  if (RESUMEN.test(simple)) return { tipo: 'ultimos', cantidad: cantidadDe(simple) ?? ULTIMOS };
  if (/^(?:el |datos del |resultado del |como quedo el |como nos fue en el )?ultimo (?:partido|juego|encuentro)$/.test(simple)) return { tipo: 'ultimo' };
  if (/^(?:(?:el|la) )?ultim[oa] (?:0*1|un[oa]?) (?:partido|juego|encuentro)$/.test(simple)) return { tipo: 'ultimo' };
  if (jugador) return cantidad ? { tipo: 'reciente', nombres: [jugador[1]], cantidad } : { tipo: 'jugador', nombres: [jugador[1]] };

  const base = simplificar(original);
  if (
    /^(?:quien (?:va|esta) (?:de )?primero en el ranking|(?:como va )?(?:el |la )?(?:tabla|ranking|clasificacion|top)(?: (?:de(?: los| las)?|del) (?:mejores(?: jugadores)?|mejor jugador))?)$/.test(
      base,
    )
  )
    return mejorDe(null, cantidad);
  if (/^quien (?:va|esta|quedo|es) (?:(?:de|el) )?ultimo(?: en (?:el |la )?(?:ranking|tabla|clasificacion|mejor jugador)(?: de (?:mejor jugador|mejores|jugadores))?)?$/.test(base))
    return mejorDe('peor', cantidad);
  const forma = /^c[oó]mo (?:le (?:est[aá] yendo|ha ido|va) a|jug[oó]) (.+)$/iu.exec(original);
  const tarjetas = /^cu[aá]ntas (?:tarjetas )?(rojas|amarillas) (?:tiene|lleva) (?!cada |todos)(.+)$/iu.exec(original);
  if (tarjetas) {
    const datos = [{ dato: tarjetas[1].toLowerCase() === 'rojas' ? 'red_cards' : 'yellow_cards_exp', orden: /** @type {Orden} */ ('mayor') }];
    return cantidad ? { tipo: 'reciente', nombres: [tarjetas[2]], cantidad, datos } : { tipo: 'jugador', nombres: [tarjetas[2]], datos };
  }
  if (forma) return { tipo: 'reciente', nombres: [forma[1]], cantidad: cantidad ?? ULTIMOS };
  const cuantos = /^cu[aá]nt[oa]s? (.+?) (?:ha (?:hecho|dado|metido|tenido|cometido)|hizo|tiene|tuvo|lleva|dio|meti[oó]|cometi[oó]) (?:(?:el|la|ese|esa) )?(?:(?:man|parcero|parce) )?(\S+)$/iu.exec(
    original,
  );
  const contado = cuantos && !/^(?:equipo|club|cada|todos|total|rival)$/i.test(cuantos[2]) && columnaPorNombre(cuantos[1]);
  if (contado) {
    const pedido = { nombres: [cuantos[2]], datos: [{ dato: contado.key, orden: /** @type {Orden} */ ('mayor') }] };
    return cantidad ? { tipo: 'reciente', cantidad, ...pedido } : { tipo: 'jugador', ...pedido };
  }
  // EA no dice quién le pasa a quién.
  if (/^quien(?:es)? (?:mas )?recib(?:e|en|io|ieron) .*\b(?:pases?|asistencias?|balon(?:es)?)\b/.test(base)) return { tipo: 'aviso', motivo: 'sin_dato' };
  if (/\b(?:a )?quien(?:es)? (?:mas )?(?:le|les) (?:da|dan|dio|dieron|pasa|pasan|paso|asiste|asisten|asistio)\b.*\b(?:pases?|asistencias?|balon(?:es)?|goles)\b/.test(base))
    return { tipo: 'aviso', motivo: 'sin_dato' };
  if (
    cantidad &&
    /^(?:cuantos )?goles (?:en contra|recibidos|que nos (?:han hecho|han metido|hicieron|metieron)|del equipo|del club)(?: (?:del|tiene el) (?:club|equipo))?$/.test(
      base.replace(PEDIR, '').replace(/^los /, ''),
    )
  )
    return cantidad === 1 ? { tipo: 'ultimo' } : { tipo: 'ultimos', cantidad };
  const nombrados = soloDatos(base);
  if (nombrados) {
    // "Goles y asistencias por 90": el "por 90" del final vale para todos.
    const por90 = nombrados.length > 1 && / (?:por|cada|x|p) ?90(?: min\w*)?(?: de todos| de cada uno)?$/.test(base) ? nombrados.map((d) => ({ ...d, dato: POR_90[d.dato] ?? d.dato })) : nombrados;
    return { tipo: 'dato', datos: new Set(por90.map((d) => d.dato)).size === por90.length ? por90 : nombrados, ...recientes };
  }
  if (cantidad) {
    // Desde el final: en "precisión de pase de Uno", el nombre va tras el último «de».
    for (const de of [...original.matchAll(/ de /giu)].reverse()) {
      const metrica = columnaPorNombre(original.slice(0, de.index));
      const nombre = original.slice(de.index + de[0].length);
      if (metrica && nombre && !/ (?:o|y|vs) /iu.test(nombre)) return { tipo: 'reciente', nombres: [nombre], cantidad, datos: [{ dato: metrica.key, orden: 'mayor' }] };
    }
  }
  // El MVP sin decir de qué partido es el primero de Mejor jugador, no quien suma más MVP de EA.
  if (/^(?:quien (?:es|fue|ha sido|va de) )?(?:el )?(?:mejor(?: jugador)?|mvp)(?: del equipo)?$/.test(base)) return mejorDe(null, cantidad);
  if (/^(?:quien (?:es|fue|ha sido) )?(?:el )?peor(?: jugador)?(?: del equipo)?$/.test(base)) return mejorDe('peor', cantidad);
  if (/^(?:los )?goleadores$/.test(base)) return { tipo: 'dato', datos: [{ dato: 'goals', orden: 'mayor' }], ...recientes };
  const dato = /^(?:quien (?:tiene|tuvo|hizo|es el de|lleva) )?(?:el |la )?(mas|menos|mayor|menor|mejor|peor) (.+)$/.exec(base);
  const columna = dato && columnaPorNombre(dato[2]);
  if (columna) return { tipo: 'dato', datos: [{ dato: columna.key, orden: ORDENES[dato[1]] }], ...recientes };
  if (/\bultimo partido\b/.test(simple)) return { tipo: 'ultimo', aproximada: true };
  if (/\bmejor jugador\b/.test(simple)) return { tipo: 'mejor', aproximada: true, ...(cantidadDe(simple) && { cantidad: cantidadDe(simple) }) };
  return { tipo: 'ayuda' };
}

/** Otras formas de decir un dato, escritas como las deja claveDato(). */
const TAMBIEN = {
  precision: 'pass_accuracy_pct',
  'efectividad pase': 'pass_accuracy_pct',
  'acierto pase': 'pass_accuracy_pct',
  calificacion: 'avg_rating',
  nota: 'avg_rating',
  rating: 'avg_rating',
  recuperacion: 'possession_won_exp',
  'balon recuperado': 'possession_won_exp',
  // Sin esto, "remates" se corrige a "regates", que está a una letra.
  remate: 'shots',
  disparo: 'shots',
  gambeta: 'dribbles_exp',
  tapada: 'saves',
  'gol fallado': 'shots_missed',
  'tiro fallado': 'shots_missed',
  '% victoria': 'win_pct',
  '% asistencia a partido': 'attendance_pct',
  forma: 'form_rating',
  'nota forma': 'form_rating',
};

/** Compara nombres de datos sin importar tildes, plurales ni artículos: "precisión de los pases" es "precision pase". */
function claveDato(texto) {
  return simplificar(texto)
    .replace(/\bporcenta[jg]es?\b/g, '%')
    .replace(/\b(?:por|cada|x|p) ?90\b(?: min\w*)?/g, 'por 90 min')
    .split(/[^\p{L}\p{N}%+]+/u)
    .filter((p) => p && !/^(?:de|del|el|la|los|las|en)$/.test(p))
    .map((p) => p.replace(/(?<=[lnrd])es$|(?<=[^s])s$/, '').replace(/^minuto$/, 'min'))
    .join(' ');
}
// Las abreviaturas de una o dos letras ("G", "A") no son una pregunta. Si dos datos comparten nombre, queda el primero.
const POR_NOMBRE = new Map(Object.entries(TAMBIEN).map(([nombre, dato]) => [nombre, columnaDe(dato)]));
for (const columna of COLUMNAS)
  for (const nombre of [columna.title, columna.label, columna.pick]) if (nombre && nombre.length > 2 && !POR_NOMBRE.has(claveDato(nombre))) POR_NOMBRE.set(claveDato(nombre), columna);
/** Cuántas letras hay que cambiar, quitar o poner para pasar de una palabra a otra. */
export function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}
const numerosDe = (texto) => (texto.match(/\d+/g) ?? []).join();
/** El dato que se llama así. Perdona una letra equivocada ("asistensias") o dos en los nombres largos, si no hay duda de cuál es. */
export function columnaPorNombre(texto) {
  const buscada = claveDato(texto);
  const exacta = POR_NOMBRE.get(buscada);
  if (exacta || buscada.length < 6) return exacta;
  const permitidas = buscada.length < 10 ? 1 : 2;
  const cercanas = new Set();
  for (const [nombre, columna] of POR_NOMBRE)
    if (
      Math.abs(nombre.length - buscada.length) <= permitidas &&
      !nombre.includes('+') &&
      numerosDe(nombre) === numerosDe(buscada) &&
      nombre.includes('%') === buscada.includes('%') &&
      distancia(nombre, buscada) <= permitidas
    )
      cercanas.add(columna);
  return cercanas.size === 1 ? [...cercanas][0] : undefined;
}

const PEDIR = /^(?:(?:dame|muestrame|pasame|quiero|ver|cual (?:es|fue)|cuales (?:son|fueron)|como (?:va|van|estuvo|estuvieron)|(?:la |el )?(?:tabla|ranking|clasificacion|lista|top)) )+/;
/** Los datos de una frase que solo los nombra, como "goles y precisión de pases"; null si dice algo más. */
function soloDatos(base) {
  const nombres = base.replace(PEDIR, '').replace(/ (?:de todos|de cada uno)$/, '');
  const entera = columnaPorNombre(nombres);
  const columnas = entera ? [entera] : nombres.split(/ y (?:de )?/).map(columnaPorNombre);
  if (columnas.length > 3 || columnas.some((c) => !c)) return null;
  return [...new Set(columnas)].map((c) => ({ dato: c.key, orden: /** @type {Orden} */ ('mayor') }));
}

function separarDato(texto) {
  for (const separador of texto.matchAll(/\s+(?:en|por)\s+/giu)) {
    const columna = columnaPorNombre(texto.slice(separador.index + separador[0].length));
    if (columna) return { texto: texto.slice(0, separador.index).replace(/[,;:]$/, ''), dato: columna.key };
  }
  return null;
}

/**
 * La consulta de una frase: primero las formas fijas, luego por partes y, si no alcanzan, el agente.
 * @param {string} texto
 * @param {((texto: string) => Promise<Pregunta | null>) | null} interpretar
 * @param {(error: Error) => void} avisar
 * @param {() => Promise<string[]>} leerNombres Los jugadores del club, para reconocerlos en la frase.
 * @returns {Promise<Pregunta>}
 */
export async function resolver(texto, interpretar, avisar = () => {}, leerNombres = async () => []) {
  const nombresDelClub = async () => {
    try {
      return await leerNombres();
    } catch (error) {
      avisar(error);
      return [];
    }
  };
  if (esComando(texto)) return entenderComando(texto, nombresDelClub);
  const pregunta = entender(texto);
  // "Estadísticas de pases" nombra un dato, salvo que alguien del club se llame así.
  if ((pregunta.tipo === 'jugador' || pregunta.tipo === 'reciente') && !pregunta.datos && /^\W*(?:datos|estadisticas|stats) de /.test(limpiar(texto))) {
    const nombre = limpiar(pregunta.nombres[0]);
    const tema = sacarDatos(repetirNombre(nombre));
    if (
      tema?.datos.length &&
      /^(?:(?:y|e|los|las|el|la)(?: |$))*$/.test(tema.resto) &&
      !buscarJugador(
        nombre,
        (await nombresDelClub()).map((person_name) => ({ person_name })),
      ).length
    )
      return { tipo: 'dato', datos: tema.datos.map(({ dato, orden }) => ({ dato, orden: orden ?? 'mayor' })), ...(pregunta.cantidad && { cantidad: pregunta.cantidad }) };
  }
  if (!(pregunta.tipo === 'ayuda' ? !pregunta.pedida : 'aproximada' in pregunta)) return pregunta;
  const cantidad = cantidadDe(texto);
  const sinConsulta = cantidad != null || 'aproximada' in pregunta ? { tipo: 'aviso', motivo: cantidad === 0 ? 'periodo' : 'filtro' } : pregunta;
  if (cantidad === 0) return sinConsulta;
  const porPartes = entenderPorPartes(texto, await nombresDelClub());
  if (porPartes) return porPartes;
  if (!interpretar) return sinConsulta;
  try {
    return (await interpretar(texto)) ?? sinConsulta;
  } catch (error) {
    avisar(new Error(`el agente no respondió (${error instanceof Error ? error.message : 'error desconocido'})`));
    // Decir que no hay ese filtro sería falso: lo que falló fue entender la pregunta.
    return { tipo: 'ayuda', falla: error?.sinCuota ? 'cuota' : true };
  }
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
  /** Agrega el enlace al lugar del dashboard donde está ese dato. */
  const conEnlace = (texto, destino) => `${texto}\n\n${datos.enlace(destino)}`;
  /** La persona, si el nombre corresponde a una sola; si no, la respuesta explica el problema y no lleva enlace. */
  const unica = (nombre, jugadores) => {
    const encontrados = buscarJugador(nombre, jugadores);
    return encontrados.length === 1 ? encontrados[0].person_id : null;
  };
  const valoresDe = (filas, id, pedidos) => {
    const fila = filas.find((f) => f.person_id === id);
    return fila ? [...new Set(pedidos.map(({ dato }) => nombreDe(fila, columnaDe(dato))))] : [];
  };
  const datoUnico = (pedidos) => (pedidos.length === 1 ? pedidos[0].dato : null);

  const recorte = (cantidad) => (cantidad ? Math.min(cantidad, MAX_FILTRO) : null);

  const RESPUESTAS = {
    ayuda: async ({ falla }) => (falla === 'cuota' ? SIN_CUOTA : falla ? SIN_AGENTE : AYUDA),
    uso: async ({ comando }) => textoUso(comando),
    nombres: async () => textoNombres(),
    async aviso({ motivo }) {
      if (motivo !== 'periodo' && motivo !== 'filtro') return AVISOS[motivo];
      // El enlace necesita saber de qué club es el grupo, y eso se sabe al leer.
      try {
        await datos.nombres();
        return conEnlace(AVISOS[motivo], { view: 'best' });
      } catch (error) {
        avisar(error);
        return AVISOS[motivo];
      }
    },

    async ultimo() {
      const ultimo = await datos.ultimoPartido();
      const texto = textoUltimoPartido(ultimo);
      return ultimo ? conEnlace(texto, { partido: ultimo.partido.match_id }) : texto;
    },

    async ultimos({ cantidad }) {
      const recientes = await datos.ultimosPartidos(Math.min(cantidad, MAX_FILTRO));
      const texto = textoUltimosPartidos(recientes, cantidad);
      return recientes.partidos.length ? conEnlace(texto, { view: 'matches', ultimos: recientes.partidos.length }) : texto;
    },

    async mejor({ orden, cantidad }) {
      const ultimos = recorte(cantidad);
      const mejor = await datos.mejorJugador(ultimos);
      const texto = textoMejorJugador(mejor, mejor.puestos.length ? await datos.liderato(mejor) : null, { alReves: orden === 'peor', ultimos, pedidos: cantidad });
      return conEnlace(texto, { view: 'best', ultimos });
    },

    async dato({ datos: pedidos, cantidad }) {
      const ultimos = recorte(cantidad);
      const jugadores = await datos.jugadores(ultimos);
      const partes = pedidos.map(({ dato, orden }) => {
        const columna = columnaDe(dato);
        const minimo = minimoDe(columna, orden, jugadores);
        const destino = { dato, orden: sentido(columna, orden) > 0 ? 'asc' : 'desc', ultimos, minimo: minimo > 1 ? minimo : null };
        return conEnlace(textoDato(columna, orden, jugadores, ultimos, cantidad), destino);
      });
      return partes.join('\n\n\n');
    },

    async jugador({ nombres: [nombre], datos: pedidos = [] }) {
      const mejor = await datos.mejorJugador();
      const id = unica(nombre, mejor.jugadores);
      const texto = textoJugador(nombre, mejor, valoresDe(mejor.jugadores, id, pedidos));
      return id == null ? texto : conEnlace(texto, { jugador: id, dato: datoUnico(pedidos) });
    },

    async reciente({ nombres: [nombre], cantidad, datos: pedidos = [] }) {
      const ultimos = recorte(cantidad);
      const recientes = await datos.ultimosPartidos(ultimos);
      const jugadores = await datos.nombres();
      const id = unica(nombre, jugadores);
      const valores = pedidos.length && id != null ? valoresDe(await datos.jugadores(ultimos), id, pedidos) : [];
      const texto = textoJugadorReciente(nombre, recientes, jugadores, cantidad, valores);
      if (id == null || !recientes.partidos.length) return texto;
      const dato = datoUnico(pedidos);
      return conEnlace(texto, ultimos === 1 ? { partido: recientes.partidos[0].match_id, dato } : { jugador: id, ultimos, dato });
    },

    async balance({ nombres, cantidad, lado }) {
      const ultimos = recorte(cantidad);
      const balance = await datos.balance(ultimos);
      const jugadores = await datos.nombres();
      const texto = textoBalance(nombres, balance, jugadores, { lado, pedidos: cantidad });
      const ids = nombres.map((nombre) => unica(nombre, jugadores));
      if (!balance.partidos.length || ids.includes(null)) return texto;
      if (ultimos === 1) return conEnlace(texto, { partido: balance.partidos[0].match_id });
      return conEnlace(texto, ids.length === 1 ? { jugador: ids[0], ultimos } : { view: 'matches', ultimos });
    },

    async comparar({ nombres, cantidad, datos: pedidos = [] }) {
      const ultimos = recorte(cantidad);
      // Quien no jugó en esos partidos no sale en el recorte, pero sí existe.
      const todos = ultimos ? await datos.nombres() : null;
      const mejor = await datos.mejorJugador(ultimos);
      const [a, b] = nombres.map((nombre) => unica(nombre, todos ?? mejor.jugadores));
      const texto = textoComparar(nombres, { ...mejor, todos }, { ultimos, pedidos: cantidad, columnas: [...new Set(pedidos.map((p) => columnaDe(p.dato)))] });
      if (a == null || b == null || a === b) return texto;
      const aviso = ultimos || pedidos.length ? '\n\n_El enlace abre la comparación completa._' : '';
      return conEnlace(texto + aviso, { a, b, ultimos, dato: datoUnico(pedidos) });
    },
  };

  async function atender(texto) {
    const pregunta = await resolver(texto, interpretar, avisar, async () => (await datos.nombres()).map((j) => j.person_name));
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
