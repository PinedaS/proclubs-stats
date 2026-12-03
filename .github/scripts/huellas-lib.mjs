// Reglas compartidas por el workflow de publicación y la auditoría independiente.
import { METODO_CONTENIDO, METODO_PERFIL } from './huella.mjs';

export const ENCABEZADO_ORIGINAL = 'match_id,club_id,sha256,publicada';
// La huella original del momento enlaza ambas huellas desde la publicación del contenido.
export const ENCABEZADO_CONTENIDO = 'match_id,club_id,sha256,publicada,sha256_original';
export const archivoContenido = (metodo = METODO_CONTENIDO) => `huellas-${metodo}.csv`;
export const archivoPerfil = (metodo = METODO_PERFIL) => `huellas-${metodo}.csv`;

export const RPC_CAPTURAS = 'raw_match_capture_hashes';
export const PARAMETROS_CAPTURAS = Object.freeze({
  p_metodo_contenido: METODO_CONTENIDO,
  p_metodo_perfil: METODO_PERFIL,
});

const HEX = /^[0-9a-f]{64}$/i;
const esHuella = (valor) => typeof valor === 'string' && valor.length === 64 && HEX.test(valor);
const esId = (valor) => typeof valor === 'string' && valor.trim() !== '' && !/[",\r\n]/.test(valor);
function esFecha(fecha) {
  if (typeof fecha !== 'string' || fecha.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha.startsWith('0000')) return false;
  const ms = Date.parse(fecha + 'T00:00:00.000Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === fecha;
}

const esClub = (valor) => (typeof valor === 'number' ? Number.isSafeInteger(valor) : typeof valor === 'string' && /^-?\d+$/.test(valor) && esId(valor));

/** Solo un archivo ausente comienza con su encabezado. Conserva el texto publicado tal cual. */
export function leerCsv(texto, encabezado, { historial = false } = {}) {
  if (texto == null) texto = encabezado + '\n';
  const lineas = texto.split(/\r?\n/);
  if (lineas.at(-1) === '') lineas.pop();
  if (lineas.shift() !== encabezado) throw new Error(`Encabezado inesperado (se esperaba "${encabezado}").`);
  const conAncla = encabezado === ENCABEZADO_CONTENIDO;
  const publicadas = new Map();
  for (const linea of lineas) {
    const campos = linea.split(',');
    const [match, club, sha, fecha, shaOriginal] = campos;
    if (campos.length !== (conAncla ? 5 : 4) || !esId(match) || !esClub(club) || !esHuella(sha) || !esFecha(fecha)) {
      throw new Error(`Línea de huellas inválida para el partido "${match}".`);
    }
    if (conAncla && !esHuella(shaOriginal)) throw new Error(`sha256_original inválido para el partido ${match}.`);
    if (!historial && publicadas.has(match)) throw new Error(`match_id duplicado en el CSV: ${match}.`);
    publicadas.set(match, { club, sha: sha.toLowerCase(), fecha, shaOriginal: shaOriginal?.toLowerCase() });
  }
  return { texto, publicadas };
}

/** Valida la respuesta completa de la RPC y conserva juntas las tres huellas de cada captura. */
export async function leerCapturas(res) {
  if (!res.ok) {
    const falta = res.status === 404 ? ' (falta aplicar la migración 037)' : '';
    throw new Error(`No se pudieron leer las huellas (${RPC_CAPTURAS}): HTTP ${res.status}${falta}.`);
  }
  const filas = await res.json();
  if (!Array.isArray(filas)) throw new Error('La RPC de huellas no devolvió una lista de capturas.');
  const capturas = new Map();
  for (const fila of filas) {
    if (!esId(fila?.match_id) || !esClub(fila.club_id)) throw new Error('La RPC devolvió un match_id o club_id inválido.');
    const { match_id, metodo_contenido, metodo_perfil } = fila;
    if (capturas.has(match_id)) throw new Error(`match_id duplicado en la RPC: ${match_id}.`);
    if (metodo_contenido !== METODO_CONTENIDO || metodo_perfil !== METODO_PERFIL) {
      throw new Error(`Métodos inesperados para el partido ${match_id}: contenido "${metodo_contenido}", perfil "${metodo_perfil}".`);
    }
    const captura = { ...fila };
    for (const campo of ['sha256_original', 'sha256_contenido', 'sha256_perfil']) {
      if (!esHuella(fila[campo])) throw new Error(`${campo} inválido para el partido ${match_id}.`);
      captura[campo] = fila[campo].toLowerCase();
    }
    capturas.set(match_id, captura);
  }
  return capturas;
}

export function leerConciliacion(registro) {
  return new Map((registro?.partidos ?? []).map((p) => [p.match_id, p]));
}

export const AVISO_PERFIL = 'cambió el perfil del club: nombre, equipación o escudo';

/** Compara las capturas validadas y propone líneas nuevas. */
export function compararHuellas({ original, contenido, perfil, capturas, fecha, conciliacion }) {
  const fallas = [];
  const avisos = [];
  const noResueltas = [];

  for (const [m, c] of contenido.publicadas) {
    const h = capturas.get(m);
    if (!h) fallas.push(`El partido ${m} (contenido publicado el ${c.fecha}) ya no está en la base.`);
    else if (h.sha256_contenido !== c.sha) fallas.push(`El CONTENIDO del partido ${m} cambió después de publicarse su huella el ${c.fecha}.`);
  }
  for (const [m, p] of original.publicadas) {
    const h = capturas.get(m);
    const c = contenido.publicadas.get(m);
    const registro = conciliacion.get(m);
    const e = registro?.sha256_original_publicada === p.sha ? registro : undefined;
    if (e?.estado === 'no-resuelta') {
      noResueltas.push(`Partido ${m}: discrepancia NO RESUELTA (registrada) respecto de la huella del ${p.fecha}: ${e.causa}`);
    }
    if (!h) {
      fallas.push(`El partido ${m} (original publicado el ${p.fecha}) ya no está en la base.`);
      continue;
    }
    const hoyC = h.sha256_contenido;
    if (c && hoyC !== c.sha) continue; // Ya se informó la falla de contenido.
    if (e?.estado === 'no-resuelta') {
      if (hoyC !== e.sha256_contenido_al_conciliar) {
        fallas.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
      }
      continue;
    }
    if (h.sha256_original === p.sha) continue;
    if (c?.shaOriginal === p.sha) {
      avisos.push(`Partido ${m}: su JSON original cambió después del ${c.fecha}; el contenido coincide desde entonces (solo campos volátiles).`);
    } else if (!e) {
      fallas.push(`Partido ${m}: su JSON original cambió después de publicarse el ${p.fecha} y no hay evidencia que lo explique (DISCREPANCIA NO RESUELTA, sin registrar).`);
    } else if (e.estado === 'explicada' && hoyC === e.sha256_contenido_al_conciliar) {
      avisos.push(`Partido ${m}: su JSON original cambió (${e.causa}); demostrado en la conciliación y el contenido no cambió desde entonces.`);
    } else {
      fallas.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
    }
  }

  const nuevasOriginal = [];
  const nuevasContenido = [];
  const nuevasPerfil = [];
  const fila = (h, sha) => `${h.match_id},${h.club_id},${sha},${fecha}`;
  for (const h of [...capturas.values()].sort((a, b) => a.match_id.localeCompare(b.match_id))) {
    if (!original.publicadas.has(h.match_id)) nuevasOriginal.push(fila(h, h.sha256_original));
    if (!contenido.publicadas.has(h.match_id)) nuevasContenido.push(`${fila(h, h.sha256_contenido)},${h.sha256_original}`);
    const publicada = perfil.publicadas.get(h.match_id);
    if (publicada?.sha !== h.sha256_perfil) {
      if (publicada) avisos.push(`Partido ${h.match_id}: ${AVISO_PERFIL}.`);
      nuevasPerfil.push(fila(h, h.sha256_perfil));
    }
  }
  return { nuevasOriginal, nuevasContenido, nuevasPerfil, avisos, noResueltas, fallas };
}

async function leerArchivoCsv(leerArchivo, nombre, encabezado, opciones) {
  try {
    return leerCsv(await leerArchivo(nombre), encabezado, opciones);
  } catch (err) {
    throw new Error(`${nombre}: ${err.message}`, { cause: err });
  }
}

/** Solo entrega archivos al escritor después de validar y comparar todo. */
export async function ejecutar({ leerArchivo, escribirArchivos, rpc, conciliacion, fecha }) {
  const resultado = { codigo: 1, avisos: [], noResueltas: [], fallas: [], resumen: [] };
  try {
    if (!esFecha(fecha)) throw new Error('Fecha de publicación inválida: se requiere una fecha real AAAA-MM-DD.');
    const leer = (nombre, encabezado, opciones) => leerArchivoCsv(leerArchivo, nombre, encabezado, opciones);
    const original = await leer('huellas.csv', ENCABEZADO_ORIGINAL);
    const contenido = await leer(archivoContenido(), ENCABEZADO_CONTENIDO);
    const perfil = await leer(archivoPerfil(), ENCABEZADO_ORIGINAL, { historial: true });
    const capturas = await leerCapturas(await rpc(RPC_CAPTURAS, PARAMETROS_CAPTURAS));
    const r = compararHuellas({ original, contenido, perfil, capturas, fecha, conciliacion: leerConciliacion(conciliacion) });
    Object.assign(resultado, { avisos: r.avisos, noResueltas: r.noResueltas, fallas: r.fallas });
    if (r.fallas.length) return resultado;

    const archivos = new Map();
    const resumen = [];
    for (const [nombre, csv, nuevas] of [
      ['huellas.csv', original, r.nuevasOriginal],
      [archivoContenido(), contenido, r.nuevasContenido],
      [archivoPerfil(), perfil, r.nuevasPerfil],
    ]) {
      const separador = csv.texto.endsWith('\n') ? '' : '\n';
      const texto = nuevas.length ? csv.texto + separador + nuevas.join('\n') + '\n' : csv.texto;
      archivos.set(nombre, texto);
      resumen.push(`${nombre}: ${nuevas.length} línea(s) nueva(s).`);
    }
    await escribirArchivos(archivos);
    resultado.resumen = resumen;
    resultado.codigo = 0;
  } catch (err) {
    resultado.fallas.push(err.message);
  }
  return resultado;
}
