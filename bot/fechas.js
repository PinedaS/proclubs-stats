// Separa la fecha de una pregunta: "goles de ayer" es "goles" y el rango de ayer. Los días son los de Colombia.
import { N } from './numeros.js';

const HORA = 3_600_000;
/** Colombia no cambia la hora: siempre UTC−5. */
const DESFASE = 5;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DIAS_ESCRITOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** De qué hora a qué hora va cada parte del día; la noche sigue hasta las 6 a. m. */
const FRANJAS = { manana: [6, 12, 'en la mañana'], tarde: [12, 18, 'en la tarde'], noche: [18, 30, 'en la noche'] };

/**
 * Desde y hasta en ISO; "hasta" no se incluye y es null si llega hasta ahora. Una temporada se busca por su número: 0 es la actual y −1 la anterior.
 * @typedef {{ desde: string | null, hasta: string | null, nombre: string, temporada?: number }} Rango
 */

const iso = (ms) => new Date(ms).toISOString();
/** La medianoche de Colombia de esa fecha. Un día 0 o 32 pasa al mes que le toca. */
const medianoche = (ano, mes, dia) => Date.UTC(ano, mes, dia, DESFASE);

function calendario(ahora) {
  const local = new Date(ahora - DESFASE * HORA);
  const [ano, mes, dia, semana] = [local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), local.getUTCDay()];
  const haceDias = (n) => medianoche(ano, mes, dia - n);
  const corta = (ms) => {
    const f = new Date(ms - DESFASE * HORA);
    return `${f.getUTCDate()}/${f.getUTCMonth() + 1}${f.getUTCFullYear() === ano ? '' : `/${f.getUTCFullYear()}`}`;
  };
  return { ano, mes, dia, semana, haceDias, corta, lunes: (semana + 6) % 7 };
}

/** @returns {Rango | null} Null si la fecha no existe. */
function diaExacto(c, ahora, dia, mes, anoEscrito) {
  let ano = anoEscrito ? Number(anoEscrito) + (anoEscrito.length === 2 ? 2000 : 0) : c.ano;
  // Sin año, es la última vez que pasó.
  if (!anoEscrito && medianoche(ano, mes, dia) > ahora) ano--;
  const inicio = medianoche(ano, mes, dia);
  if (mes < 0 || mes > 11 || dia < 1 || new Date(inicio).getUTCMonth() !== mes) return null;
  return { desde: iso(inicio), hasta: iso(inicio + 24 * HORA), nombre: c.corta(inicio) };
}

/** Un día, completo o solo una parte. */
function unDia(c, dias, nombre, parte) {
  const inicio = c.haceDias(dias);
  const franja = FRANJAS[parte];
  const [de, a] = franja ?? [0, 24];
  return { desde: iso(inicio + de * HORA), hasta: iso(inicio + a * HORA), nombre: `${nombre}${franja ? ` ${franja[2]}` : ''} (${c.corta(inicio)})` };
}

const PARTE = String.raw`(?:\s+(?:(?:en|por|a) la|de la)\s+(manana|tarde|noche))?`;
const DIA_DE = String.raw`(?:(?:dia|fecha|jornada)\s+de(?:l)?\s+)?`;
const ANO = String.raw`(?:\s+(?:del?\s+)?(20\d\d))?`;
const MES = `(${MESES.join('|')})`;

/** Cada forma de decir una fecha y su rango. @type {[string, (m: string[], c: ReturnType<typeof calendario>, ahora: number) => Rango | null][]} */
const FORMAS = [
  [String.raw`(\d{1,2})\s*[/-]\s*(\d{1,2})(?:\s*[/-]\s*(20\d\d|\d\d))?(?![\d/])`, ([, d, m, a], c, ahora) => diaExacto(c, ahora, Number(d), Number(m) - 1, a)],
  [String.raw`(?:dia\s+)?(\d{1,2}|primero)\s+de\s+${MES}${ANO}`, ([, d, m, a], c, ahora) => diaExacto(c, ahora, d === 'primero' ? 1 : Number(d), MESES.indexOf(m), a)],
  [`${DIA_DE}hoy${PARTE}`, ([, parte], c) => unDia(c, 0, 'hoy', parte)],
  [String.raw`esta\s+(manana|tarde|noche)`, ([, parte], c) => unDia(c, 0, 'hoy', parte)],
  [`${DIA_DE}(?:anteayer|antier|antes de ayer)${PARTE}`, ([, parte], c) => unDia(c, 2, 'anteayer', parte)],
  [`${DIA_DE}ayer${PARTE}`, ([, parte], c) => unDia(c, 1, 'ayer', parte)],
  ['anoche', (_, c) => ({ ...unDia(c, 1, 'anoche', 'noche'), nombre: `anoche (${c.corta(c.haceDias(1))})` })],
  [
    String.raw`(?:(?:este|ultimo|pasado)\s+)?(?:fin de semana|finde)(?:\s+pasado)?`,
    (_, c) => {
      // El que está en curso o el último que pasó.
      const sabado = c.haceDias((c.semana + 1) % 7);
      return { desde: iso(sabado), hasta: iso(sabado + 48 * HORA), nombre: `fin de semana (${c.corta(sabado)} y ${c.corta(sabado + 24 * HORA)})` };
    },
  ],
  [
    String.raw`(?:dia\s+)?(?:(este|pasado)\s+)?(${DIAS.join('|')})(\s+pasado)?${PARTE}`,
    ([, antes, dia, despues, parte], c) => {
      const hace = (c.semana - DIAS.indexOf(dia) + 7) % 7;
      const n = hace === 0 && (antes === 'pasado' || despues) ? 7 : hace;
      return unDia(c, n, DIAS_ESCRITOS[DIAS.indexOf(dia)], parte);
    },
  ],
  [String.raw`(?:semana\s+(?:pasada|anterior)|pasada\s+semana)`, (_, c) => ({ desde: iso(c.haceDias(c.lunes + 7)), hasta: iso(c.haceDias(c.lunes)), nombre: 'semana pasada' })],
  [
    String.raw`(?:mes\s+(?:pasado|anterior)|pasado\s+mes)`,
    (_, c) => ({ desde: iso(medianoche(c.ano, c.mes - 1, 1)), hasta: iso(medianoche(c.ano, c.mes, 1)), nombre: `mes pasado (${MESES[(c.mes + 11) % 12]})` }),
  ],
  [
    String.raw`ultim[oa]s?\s+(?:(${N})\s+)?(dias?|semanas?|mes(?:es)?)`,
    ([, numero, unidad], c) => {
      const n = numero ? cuantos(numero) : /s$/.test(unidad) && unidad !== 'mes' ? null : 1;
      if (!n || n > 400) return null;
      const dias = n * (unidad.startsWith('dia') ? 1 : unidad.startsWith('semana') ? 7 : 30);
      return { desde: iso(c.haceDias(dias - 1)), hasta: null, nombre: dias === 1 ? `hoy (${c.corta(c.haceDias(0))})` : `últimos ${dias} días` };
    },
  ],
  [String.raw`(?:(?:esta|presente)\s+)?semana(?:\s+actual)?`, (_, c) => ({ desde: iso(c.haceDias(c.lunes)), hasta: null, nombre: 'esta semana' })],
  [
    String.raw`(?:mes\s+de\s+)?${MES}${ANO}`,
    ([, m, a], c) => {
      const mes = MESES.indexOf(m);
      const ano = a ? Number(a) : mes > c.mes ? c.ano - 1 : c.ano;
      return { desde: iso(medianoche(ano, mes, 1)), hasta: iso(medianoche(ano, mes + 1, 1)), nombre: `${m}${ano === c.ano ? '' : ` de ${ano}`}` };
    },
  ],
  [String.raw`(?:(?:este|presente)\s+)?mes(?:\s+actual)?`, (_, c) => ({ desde: iso(medianoche(c.ano, c.mes, 1)), hasta: null, nombre: 'este mes' })],
  [String.raw`(?:(?:este|presente)\s+ano|ano\s+actual)`, (_, c) => ({ desde: iso(medianoche(c.ano, 0, 1)), hasta: null, nombre: 'este año' })],
  [String.raw`(?:ano\s+pasado|pasado\s+ano)`, (_, c) => ({ desde: iso(medianoche(c.ano - 1, 0, 1)), hasta: iso(medianoche(c.ano, 0, 1)), nombre: `${c.ano - 1}` })],
  [String.raw`(?:ano\s+)?(20\d\d)`, ([, a]) => ({ desde: iso(medianoche(Number(a), 0, 1)), hasta: iso(medianoche(Number(a) + 1, 0, 1)), nombre: a })],
  [String.raw`temporada\s+(?:pasada|anterior)|pasada\s+temporada`, () => ({ desde: null, hasta: null, nombre: 'temporada pasada', temporada: -1 })],
  [String.raw`temporada\s+(\d{1,2})`, ([, n]) => ({ desde: null, hasta: null, nombre: `temporada ${n}`, temporada: Number(n) })],
  [String.raw`(?:(?:esta|presente|ultima)\s+)?temporada(?:\s+actual)?`, () => ({ desde: null, hasta: null, nombre: 'esta temporada', temporada: 0 })],
];

const cuantos = (numero) =>
  /^\d+$/.test(numero)
    ? Number(numero)
    : /^un[oa]?$/.test(numero)
      ? 1
      : ({ dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, treinta: 30 }[numero] ?? null);

const ANTES = String.raw`(?:^|[\s,;(¿¡]+)(?:(desde|a partir|hasta|antes|despues|entre)\s+(?:del?\s+)?)?(?:(?:en|de|del|durante|para|por|solo|solamente)\s+)?(?:lo\s+que\s+(?:va|llevamos)\s+(?:del?\s+)?)?(?:(?:el|la|los|las)\s+)?`;
const DESPUES = String.raw`(?![\p{L}\p{N}_])`;
const BUSCAR = FORMAS.map(([forma, rango]) => /** @type {const} */ ([new RegExp(`${ANTES}(?:${forma})${DESPUES}`, 'u'), rango]));
/** "Hoy en día" no es una fecha. */
const NO_ES = /\s*(?<![\p{L}\p{N}])(?:hoy en dia|hoy por hoy|hasta (?:hoy|ahora|el momento)|(?:de|en) toda la temporada)(?![\p{L}\p{N}])/gu;

/** Quita lo que suena a fecha y no limita nada: "el mejor hoy en día". */
export function sinMuletillas(pregunta) {
  let texto = String(pregunta).normalize('NFC');
  for (const { index, 0: frase } of [...plano(texto).matchAll(NO_ES)].reverse()) texto = texto.slice(0, index) + texto.slice(index + frase.length);
  return texto;
}

/** El nombre como lo escribe la gente, "Sabado 10" o "sabado_10". Después de "en", "desde" o "el" sí es la fecha: "goles en julio". */
const comoNombre = (nombre) => {
  const letras = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s_.-]*');
  return new RegExp(`(?<!(?:^|\\s)(?:en|desde|durante|hasta|este|pasado|el|mes de) )(?<![\\p{L}\\p{N}_])${letras}(?![\\p{L}\\p{N}_])`, 'gu');
};

/** El mismo texto sin tildes ni mayúsculas, letra por letra: las posiciones no cambian. */
const plano = (texto) =>
  texto
    .split('')
    .map((letra) => {
      const base = letra.normalize('NFD')[0].toLowerCase();
      return base.length === 1 ? base : letra;
    })
    .join('');

/**
 * @param {string} pregunta
 * @param {number} ahora
 * @param {string[]} [nombres] Los jugadores del club: quien se llama Julio o Domingo no es una fecha.
 * @returns {{ texto: string, rango: Rango | null } | null} Null si no hay fecha. Sin rango, la hay pero no se puede usar.
 */
export function separarFecha(pregunta, ahora, nombres = []) {
  const completo = String(pregunta).normalize('NFC').replace(/\s+/g, ' ').trim();
  let texto = plano(completo);
  // Se tapan los nombres del club que contienen una fecha, como "Julio" o "Sabado_10".
  for (const nombre of nombres) {
    const buscado = plano(nombre.normalize('NFC'))
      .replace(/[_.\s-]+/g, ' ')
      .trim();
    if (buscado && BUSCAR.some(([forma]) => forma.test(buscado))) texto = texto.replace(comoNombre(buscado), (escrito) => '\ue002'.repeat(escrito.length));
  }
  const c = calendario(ahora);
  for (const [forma, leer] of BUSCAR) {
    const m = forma.exec(texto);
    if (!m) continue;
    const [, limite, ...grupos] = m;
    const antes = completo.slice(0, m.index);
    const despues = completo.slice(m.index + m[0].length);
    const resto = `${antes} ${despues}`
      .replace(/\s+/g, ' ')
      .replace(/^[\s,;:.]+|[\s,;:.?!]+$/g, '')
      .trim();
    let rango = leer(['', ...grupos], c, ahora);
    if (rango && (limite === 'desde' || limite === 'a partir') && !rango.temporada) rango = { ...rango, hasta: null, nombre: `desde ${rango.nombre}` };
    else if (limite) rango = null;
    // Dos fechas, o una hora, piden algo que no se puede separar.
    const sobra = texto.slice(0, m.index) + ' ' + texto.slice(m.index + m[0].length);
    if (BUSCAR.some(([otra]) => otra.test(sobra)) || /\ba las? \d/.test(sobra)) rango = null;
    return { texto: resto, rango };
  }
  return null;
}
