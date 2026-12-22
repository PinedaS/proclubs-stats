// Relaciona cada cuenta de WhatsApp con su jugador: lo reconoce en las preguntas y lo etiqueta en las respuestas.
// El administrador crea los vínculos desde la terminal y quedan en la carpeta privada del bot.
import fs from 'node:fs';
import path from 'node:path';
import { cuenta } from './filtro.js';
import { ERROR, buscarJugador, elegir } from './respuestas.js';

const archivo = (carpeta) => path.join(carpeta, 'jugadores.json');

/** @returns {Map<string, number>} La persona del dashboard de cada cuenta. */
export function leerVinculos(carpeta) {
  try {
    return new Map(Object.entries(JSON.parse(fs.readFileSync(archivo(carpeta), 'utf8'))));
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    // Sin el detalle: el error de JSON.parse cita parte del archivo.
    // eslint-disable-next-line preserve-caught-error -- el original cita parte del archivo
    throw new Error('No se pudo leer el archivo de jugadores vinculados');
  }
}

export function guardarVinculos(carpeta, vinculos) {
  // Se reemplaza de una vez: un corte a mitad de la escritura no lo daña.
  const nuevo = `${archivo(carpeta)}.nuevo`;
  fs.rmSync(nuevo, { force: true });
  fs.writeFileSync(nuevo, JSON.stringify(Object.fromEntries(vinculos), null, 2), { mode: 0o600 });
  fs.renameSync(nuevo, archivo(carpeta));
}

const SIN_VINCULO = 'Todavía no sé quién eres en el juego. Pídele al administrador que te vincule.';
const OTRO_SIN_VINCULO = 'Todavía no sé quién es esa persona en el juego. El administrador puede vincularla.';

const TELEFONO = /@\d{5,}|(?<![\p{L}\p{N}_])\+?\d(?:[\s().-]*\d){6,}(?![\p{L}\p{N}_])/u;

const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cambia "mis datos", "conmigo", "compararme" y el "yo" de un comando por el nombre de quien pregunta; null si no habla de sí. */
function enTercera(texto, nombre) {
  for (const [forma, cambio] of [
    [/^¿?\s*(?:mis|dame mis|muéstrame mis) (?:datos|estad[ií]sticas|stats|n[uú]meros)(?![\p{L}\p{N}])/iu, () => `datos de ${nombre}`],
    [/(?<![\p{L}\p{N}])conmigo(?![\p{L}\p{N}])/iu, () => `con ${nombre}`],
    [/(?<=^\s*\/\s*(?:jugador|stats|comparar?|vs|bien-?_?y?-?_?mal|balance)\s(?:.*\s)?)yo(?=\s|$)/iu, () => nombre],
    [/^comp[aá]ra(?:r)?me con /iu, () => `comparar ${nombre} con `],
  ])
    if (forma.test(texto)) return texto.replace(forma, cambio);
  return null;
}

/**
 * Cambia los nombres por etiquetas. No toca el nombre de un rival ni el enlace.
 * @param {Map<string, string>} etiquetas La cuenta de cada nombre.
 */
export function etiquetar(texto, etiquetas) {
  // Los nombres largos van primero: uno puede ser el comienzo de otro.
  const nombres = [...etiquetas.keys()].sort((a, b) => b.length - a.length).map(escapar);
  if (!nombres.length) return { text: texto, mentions: [] };
  const mentions = new Set();
  const patron = new RegExp(`(?<![\\p{L}\\p{N}_@.-])(?:${nombres.join('|')})(?![\\p{L}\\p{N}_-]|\\.[\\p{L}\\p{N}])`, 'gu');
  const lineas = texto.split('\n').map((linea) => {
    if (/^https?:/.test(linea)) return linea;
    if (/^(?:• )?(?:(?:\d+\/\d+|—) )?\*?(?:Victoria|Empate|Derrota|Partido) [\de+—]+-[\de+—]+\*? contra /.test(linea)) return linea;
    return linea.replace(patron, (nombre) => {
      const id = etiquetas.get(nombre);
      mentions.add(id);
      return `@${id.split('@')[0]}`;
    });
  });
  return { text: lineas.join('\n'), mentions: [...mentions] };
}

/**
 * @param {{
 *   carpeta: string, anotar?: (texto: string) => void,
 *   responder: (texto: string, grupo: string) => Promise<string>,
 *   personasDe: (grupo: string) => Promise<{ person_id: number, person_name: string }[]>,
 * }} opciones
 */
export function crearReconocedor({ carpeta, responder, personasDe, anotar = () => {} }) {
  /** @param {{ texto: string, grupo: string, autor: string[], participantes: () => Promise<any[]> }} mensaje */
  return async ({ texto, grupo, autor, participantes }) => {
    const cuentas = autor.filter(Boolean).map(cuenta);
    const orden = texto.replace(/^[¿¡\s]+|[?!.\s]+$/g, '');

    let vinculos = new Map();
    let personas = [];
    let fallo = false;
    try {
      vinculos = leerVinculos(carpeta);
      if (vinculos.size) personas = await personasDe(grupo);
    } catch {
      fallo = true;
      anotar('No se pudo reconocer a los jugadores.');
    }
    const nombreDe = (ids) => {
      const persona = ids.map((id) => vinculos.get(id)).find((id) => id != null);
      return personas.find((p) => p.person_id === persona)?.person_name ?? null;
    };
    const yo = nombreDe(cuentas);
    if (/^qui[eé]n soy(?: yo)?$/iu.test(orden)) return fallo ? ERROR : yo ? `Eres ${yo}.` : SIN_VINCULO;

    const propiaPregunta = enTercera(texto, yo ?? '');
    if (propiaPregunta && !yo) return fallo ? ERROR : SIN_VINCULO;
    let pregunta = propiaPregunta ?? texto;
    let miembros = null;
    const leerMiembros = async () => {
      try {
        miembros ??= (await participantes()).map((p) => ({ id: p.id, ids: [p.id, p.lid, p.phoneNumber].filter(Boolean).map(cuenta) }));
      } catch {
        anotar('No se pudo leer quién está en el grupo.');
        fallo = true;
        miembros = [];
      }
      return miembros;
    };

    const mencionados = [...new Set(pregunta.match(/@\d{5,}/g) ?? [])];
    for (const mencion of mencionados) {
      const digitos = mencion.slice(1);
      const ids = (await leerMiembros()).find((m) => m.ids.some((id) => id.split('@')[0] === digitos))?.ids ?? [];
      const nombre = nombreDe(ids);
      if (!nombre) return fallo ? ERROR : OTRO_SIN_VINCULO;
      pregunta = pregunta.replace(new RegExp(`${mencion}(?!\\d)`, 'g'), () => nombre);
    }

    if (TELEFONO.test(pregunta)) return 'Escribe el nombre de jugador o etiquétalo en el grupo.';
    const respuesta = await responder(pregunta, grupo);

    // Solo las respuestas con datos llevan enlace; la ayuda y los avisos listan nombres sin hablar de nadie.
    if (!vinculos.size || !/\nhttps:/.test(respuesta)) return respuesta;
    const etiquetas = new Map();
    const conCuenta = personas.filter((p) => [...vinculos.values()].includes(p.person_id) && respuesta.includes(p.person_name));
    if (!conCuenta.length) return respuesta;
    // Quien no está en el grupo sale con su nombre: su etiqueta se vería como un número.
    for (const { id, ids } of await leerMiembros()) {
      const nombre = nombreDe(ids);
      if (nombre) etiquetas.set(nombre, cuenta(id));
    }
    return etiquetar(respuesta, etiquetas);
  };
}

/** Vincula un LID con un jugador desde la terminal. */
export function vincular(carpeta, id, nombre, personas) {
  const propia = cuenta(id);
  if (!/^\d+@lid$/.test(propia)) throw new Error('Escribe el identificador de WhatsApp terminado en @lid.');
  if (!nombre?.trim()) throw new Error('Escribe el nombre del jugador.');
  const { aviso, elegidos } = elegir([nombre], personas);
  if (aviso) throw new Error(aviso);

  const [jugador] = elegidos;
  const vinculos = leerVinculos(carpeta);
  if ([...vinculos].some(([otra, persona]) => persona === jugador.person_id && otra !== propia)) {
    throw new Error(`${jugador.person_name} ya está vinculado a otra cuenta. Usa "desvincular" primero.`);
  }
  guardarVinculos(carpeta, vinculos.set(propia, jugador.person_id));
  return jugador.person_name;
}

/** Quita el vínculo de un jugador desde la terminal. */
export function desvincular(carpeta, nombre, personas) {
  const encontrados = buscarJugador(nombre ?? '', personas);
  if (encontrados.length !== 1) throw new Error('Escribe el nombre completo de un jugador.');
  const vinculos = leerVinculos(carpeta);
  const antes = vinculos.size;
  for (const [id, persona] of vinculos) if (persona === encontrados[0].person_id) vinculos.delete(id);
  if (vinculos.size !== antes) guardarVinculos(carpeta, vinculos);
  return antes - vinculos.size;
}
