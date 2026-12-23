// Comandos con "/": una forma corta y exacta de pedir lo mismo que las frases. Nunca usan el modelo.
import { columnaPorNombre, mejorDe } from './bot.js';
import { limpiar, marcarNombres, datosDelTema } from './partes.js';
import { COMANDOS, NOMBRES_CORTOS, clave } from './respuestas.js';

/** Otras formas de escribir cada comando, sin tildes ni signos. */
const ALIAS = {
  ayuda: ['help', 'comandos', 'menu', 'start'],
  ultimo: ['ultimos', 'partido', 'partidos'],
  mejor: ['mvp', 'ranking', 'mejorjugador'],
  top: ['tabla'],
  jugador: ['stats'],
  comparar: ['compara', 'vs'],
  bienmal: ['bienymal', 'balance'],
  datos: ['dato'],
};
// Con el % aparte: "% entradas" no es "entradas".
const corto = (texto) => `${texto.includes('%') ? '%' : ''}${clave(texto)}`;
const CORTOS = new Map(Object.values(NOMBRES_CORTOS).flatMap((nombres) => Object.entries(nombres).map(([dato, nombre]) => [corto(nombre), dato])));
const ORDENES = { mas: 'mayor', mayor: 'mayor', menos: 'menor', menor: 'menor', mejor: 'mejor', peor: 'peor' };
const PARTES = /^\s*\/\s*([^\s/]+)\s*([^]*)$/;

export const esComando = (texto) => /^\s*\//.test(texto);
const comandoDe = (palabra) => COMANDOS.find(({ nombre }) => nombre === palabra || ALIAS[nombre].includes(palabra))?.nombre;

/** El número del final son los últimos partidos; el de "por 90" es parte del dato. */
function separarCantidad(texto) {
  const hallado = /(?:^|\s)(?:(?:en )?(?:los )?ultim[oa]s? )?(-?\d+(?:[.,]\d+)?)(?: (?:partidos?|juegos?))?$/.exec(texto);
  if (!hallado || /(?:^|\s)(?:por|x|cada|p)$/.test(texto.slice(0, hallado.index))) return { resto: texto, cantidad: null };
  const cantidad = Number(hallado[1].replace(',', '.'));
  return { resto: texto.slice(0, hallado.index).trim(), cantidad: Number.isInteger(cantidad) && cantidad > 0 ? Math.min(cantidad, Number.MAX_SAFE_INTEGER) : 0 };
}

/** Los nombres en el orden en que están. Lo que no es de nadie del club queda como un nombre, y la respuesta dirá que no lo encontró. */
function separarNombres(marcado, hallados) {
  const nombres = [];
  let suelto = [];
  const cerrar = () => {
    if (suelto.length) nombres.push(suelto.join(' '));
    suelto = [];
  };
  for (const palabra of marcado.split(' ').filter(Boolean)) {
    const marca = /^\ue000(\d+)\ue000$/.exec(palabra);
    if (marca || /^(?:y|con|vs|contra)$/.test(palabra)) cerrar();
    else suelto.push(palabra);
    if (marca) nombres.push(hallados[Number(marca[1])]);
  }
  cerrar();
  return nombres;
}

/** El dato y su orden: "goles", "menos faltas", "goles por 90". Null si no es exactamente un dato. */
function datoDe(texto) {
  const [primera, ...otras] = texto.split(' ');
  const conOrden = Object.hasOwn(ORDENES, primera) && otras.length > 0;
  const nombre = conOrden ? otras.join(' ') : texto;
  const orden = /** @type {import('./bot.js').Orden} */ (conOrden ? ORDENES[primera] : 'mayor');
  const exacto = CORTOS.get(corto(nombre));
  if (exacto) return { dato: exacto, orden };
  const columna = columnaPorNombre(nombre);
  if (columna) return { dato: columna.key, orden };
  const datos = datosDelTema(nombre);
  // El orden va delante del dato: "/top menos tiros".
  return datos?.length === 1 && !datos[0].orden ? { dato: datos[0].dato, orden } : null;
}

/**
 * @param {string} texto
 * @param {() => Promise<string[]>} leerNombres Los jugadores del club; solo se piden si el comando lleva nombres.
 * @returns {Promise<import('./bot.js').Pregunta>}
 */
export async function entenderComando(texto, leerNombres) {
  const partes = PARTES.exec(texto);
  const palabra = clave(partes?.[1] ?? '');
  const comando = comandoDe(palabra);
  const argumentos = limpiar(partes?.[2] ?? '');
  /** @type {import('./bot.js').Pregunta} */
  const uso = { tipo: 'uso', ...(comando && { comando }) };
  if (!comando) {
    // "/goles 5" es "/top goles 5".
    const { resto, cantidad } = separarCantidad(limpiar(`${partes?.[1] ?? ''} ${partes?.[2] ?? ''}`));
    const pedido = resto && datoDe(resto);
    if (!pedido) return uso;
    return cantidad === 0 ? { tipo: 'uso', comando: 'top' } : { tipo: 'dato', datos: [pedido], ...(cantidad && { cantidad }) };
  }
  if (comando === 'ayuda') return { tipo: 'ayuda', pedida: true };
  if (comando === 'datos') return argumentos ? uso : { tipo: 'nombres' };

  if (comando === 'top') {
    // Un dato puede llevar su propio número: "calificación media de sus últimos 5 partidos".
    const { resto, cantidad } = columnaPorNombre(argumentos.replace(/^(?:mas|menos|mayor|menor|mejor|peor) /, '')) ? { resto: argumentos, cantidad: null } : separarCantidad(argumentos);
    const pedido = resto && datoDe(resto);
    return pedido && cantidad !== 0 ? { tipo: 'dato', datos: [pedido], ...(cantidad && { cantidad }) } : uso;
  }
  if (comando === 'ultimo' || comando === 'mejor') {
    const { resto, cantidad } = separarCantidad(argumentos);
    if (resto || cantidad === 0) return uso;
    if (comando === 'mejor') return mejorDe(null, cantidad);
    return cantidad && cantidad > 1 ? { tipo: 'ultimos', cantidad } : { tipo: 'ultimo' };
  }

  // Los nombres van primero: el 7 de "Zorro 7" no es una cantidad.
  const { texto: marcado, hallados } = marcarNombres(argumentos, argumentos ? await leerNombres() : []);
  const { resto, cantidad } = separarCantidad(marcado);
  if (cantidad === 0) return uso;
  const nombres = separarNombres(resto, hallados);
  if (comando === 'bienmal') {
    if (resto && !nombres.length) return uso;
    const todos = nombres.length === 1 && /^(?:todos|cada uno|equipo|el equipo)$/.test(nombres[0]);
    return { tipo: 'balance', nombres: todos ? [] : nombres, cantidad: cantidad ?? 1 };
  }
  if (comando === 'jugador') {
    if (nombres.length !== 1) return uso;
    return cantidad ? { tipo: 'reciente', nombres, cantidad } : { tipo: 'jugador', nombres };
  }
  // Dos palabras sin reconocer, "/comparar a b", son dos nombres.
  const dos = nombres.length === 1 && !hallados.length && nombres[0].split(' ').length === 2 ? nombres[0].split(' ') : nombres;
  return dos.length === 2 ? { tipo: 'comparar', nombres: dos, ...(cantidad && { cantidad }) } : uso;
}
