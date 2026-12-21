// Reglas compartidas por el workflow de publicación y la auditoría independiente.
import { METODO_CONTENIDO, METODO_CONTENIDO_V2, METODO_PERFIL } from './huella.mjs';

export const ENCABEZADO_ORIGINAL = 'match_id,club_id,sha256,publicada';
// La huella original del momento enlaza ambas huellas desde la publicación del contenido.
export const ENCABEZADO_CONTENIDO = 'match_id,club_id,sha256,publicada,sha256_original';
export const archivoContenido = (metodo = METODO_CONTENIDO) => `huellas-${metodo}.csv`;
export const archivoPerfil = (metodo = METODO_PERFIL) => `huellas-${metodo}.csv`;

export const RPC_CAPTURAS = 'raw_match_capture_hashes_v2_page';
// Máximo de la RPC (042). Una consulta con todos los partidos superaría el límite de 3 s de la clave pública.
export const PARTIDOS_POR_PAGINA = 100;
export const ARCHIVO_CONTENIDO_V2 = archivoContenido(METODO_CONTENIDO_V2);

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
export function leerCsv(texto, encabezado, { historial = false, requerido = false } = {}) {
  if (texto == null) {
    if (requerido) throw new Error('Falta el CSV publicado.');
    texto = encabezado + '\n';
  }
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

/** Valida una página de la RPC y agrega sus capturas, con las cuatro huellas de cada una. */
async function leerPagina(res, capturas) {
  if (!res.ok) {
    const falta = res.status === 404 ? ' (falta aplicar la migración 042)' : '';
    throw new Error(`No se pudieron leer las huellas (${RPC_CAPTURAS}): HTTP ${res.status}${falta}.`);
  }
  const filas = await res.json();
  if (!Array.isArray(filas)) throw new Error('La RPC de huellas no devolvió una lista de capturas.');
  for (const fila of filas) {
    if (!esId(fila?.match_id) || !esClub(fila.club_id)) throw new Error('La RPC devolvió un match_id o club_id inválido.');
    const { match_id } = fila;
    if (capturas.has(match_id)) throw new Error(`match_id duplicado en la RPC: ${match_id}.`);
    const captura = { ...fila };
    for (const campo of ['sha256_original', 'sha256_contenido_v1', 'sha256_contenido_v2', 'sha256_perfil']) {
      if (!esHuella(fila[campo])) throw new Error(`${campo} inválido para el partido ${match_id}.`);
      captura[campo] = fila[campo].toLowerCase();
    }
    capturas.set(match_id, captura);
  }
  return filas.at(-1)?.match_id;
}

/**
 * Recorre todas las páginas de la RPC. Termina solo con una página vacía: así una página más corta
 * que la pedida no se confunde con la última. Una página repetida falla por match_id duplicado.
 * Las páginas no comparten instantánea: un partido guardado durante el recorrido puede quedar para la
 * siguiente ejecución, igual que si se hubiera guardado al terminar. Los ya publicados se comprueban todos.
 */
export async function leerCapturas(rpc) {
  const capturas = new Map();
  let ultimo = null;
  do {
    ultimo = await leerPagina(await rpc(RPC_CAPTURAS, { p_despues: ultimo, p_limite: PARTIDOS_POR_PAGINA }), capturas);
  } while (ultimo !== undefined);
  return capturas;
}

export function leerConciliacion(registro) {
  return new Map((registro?.partidos ?? []).map((p) => [p.match_id, p]));
}

const HUELLAS_EXCEPCION = ['sha256_contenido_v1_publicada', 'sha256_contenido_v1_al_conciliar', 'sha256_contenido_v2_al_conciliar'];

export function leerExcepcionesContenido(registro) {
  if (!esFecha(registro?.conciliado_en) || !Array.isArray(registro.partidos)) {
    throw new Error('Registro de excepciones de contenido inválido (fecha o lista de partidos).');
  }
  const excepciones = new Map();
  for (const p of registro.partidos) {
    if (
      typeof p?.match_id !== 'string' ||
      !/^\d+$/.test(p.match_id) ||
      excepciones.has(p.match_id) ||
      !['explicada', 'no-resuelta'].includes(p.estado) ||
      typeof p.causa !== 'string' ||
      !p.causa.trim() ||
      !HUELLAS_EXCEPCION.every((campo) => esHuella(p[campo]))
    ) {
      throw new Error(`Entrada inválida o duplicada en el registro de excepciones de contenido: ${p?.match_id}.`);
    }
    const entrada = { ...p };
    for (const campo of HUELLAS_EXCEPCION) entrada[campo] = p[campo].toLowerCase();
    excepciones.set(p.match_id, entrada);
  }
  return excepciones;
}

export function listarNoResueltas(conciliacion, excepciones) {
  return [...conciliacion.values(), ...excepciones.values()]
    .filter((p) => p.estado === 'no-resuelta')
    .map((p) => `Partido ${p.match_id}: discrepancia NO RESUELTA (registrada, ${p.sha256_original_publicada ? 'original' : 'contenido-v1'}). ${p.causa}`);
}

export const AVISO_PERFIL = 'cambió el perfil del club: nombre, equipación o escudo';
export const AVISO_NOMBRE = 'cambió, apareció o desapareció el nombre de usuario de un jugador';

/**
 * Compara las capturas validadas y propone líneas nuevas. Después del primer arranque de v2, todo partido
 * publicado tiene su línea v2: si falta, se perdió y no se puede volver a publicar como si fuera nueva.
 */
export function compararHuellas({ original, contenido, contenidoV2, perfil, capturas, fecha, conciliacion, excepciones, arranqueV2 = false }) {
  const fallas = [];
  const faltanLineas = [];
  const avisos = [];
  const publicados = new Set([...original.publicadas.keys(), ...contenido.publicadas.keys(), ...contenidoV2.publicadas.keys()]);
  for (const m of publicados) {
    const p = original.publicadas.get(m);
    const c = contenido.publicadas.get(m);
    const v2 = contenidoV2.publicadas.get(m);
    const h = capturas.get(m);
    if (!h) {
      fallas.push(`El partido publicado ${m} ya no está en la base.`);
      continue;
    }
    if (!p || !c) {
      faltanLineas.push(`Partido ${m}: falta su línea publicada de ${p ? 'contenido-v1' : 'original'}.`);
      continue;
    }

    if (!v2 && !arranqueV2) faltanLineas.push(`Partido ${m}: falta su línea publicada de contenido-v2. Recupérala de la historia de la rama huellas.`);

    const excepcion = excepciones.get(m);
    const excepcionValida = excepcion?.sha256_contenido_v1_publicada === c.sha && excepcion.sha256_contenido_v2_al_conciliar === h.sha256_contenido_v2;
    if (excepcion && !excepcionValida) {
      fallas.push(`Partido ${m}: la excepción de contenido registrada ya no coincide con la v1 publicada y la v2 de hoy.`);
    }
    if (v2 && v2.sha !== h.sha256_contenido_v2) {
      fallas.push(`El CONTENIDO del partido ${m} cambió después de publicarse su huella contenido-v2 el ${v2.fecha}.`);
      continue;
    }
    if (!v2 && h.sha256_contenido_v1 !== c.sha && !excepcionValida) {
      fallas.push(`El CONTENIDO del partido ${m} cambió después de publicarse su huella contenido-v1 el ${c.fecha}.`);
      continue;
    }

    // Una v2 estable mantiene la referencia de v1 que se comprobó antes de publicar v2.
    const referenciaV1 = excepcionValida ? excepcion.sha256_contenido_v1_al_conciliar : c.sha;
    if ((v2 || excepcionValida) && h.sha256_contenido_v1 !== referenciaV1) avisos.push(`Partido ${m}: ${AVISO_NOMBRE}.`);
    if (excepcionValida && excepcion.estado === 'explicada') avisos.push(`Partido ${m}: excepción de contenido-v1 explicada. ${excepcion.causa}`);

    const registro = conciliacion.get(m);
    const e = registro?.sha256_original_publicada === p.sha ? registro : undefined;
    if (e?.estado === 'no-resuelta') {
      if (c.sha !== e.sha256_contenido_al_conciliar) {
        fallas.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
      }
      continue;
    }
    if (h.sha256_original === p.sha) continue;
    const ancla = c.shaOriginal === p.sha ? c : e ? undefined : v2;
    if (ancla?.shaOriginal === p.sha) {
      if (!excepcionValida) avisos.push(`Partido ${m}: su JSON original cambió después del ${ancla.fecha}; el contenido coincide desde entonces (solo campos volátiles).`);
    } else if (!e) {
      fallas.push(`Partido ${m}: su JSON original cambió después de publicarse el ${p.fecha} y no hay evidencia que lo explique (DISCREPANCIA NO RESUELTA, sin registrar).`);
    } else if (e.estado === 'explicada' && c.sha === e.sha256_contenido_al_conciliar) {
      avisos.push(`Partido ${m}: su JSON original cambió (${e.causa}); demostrado en la conciliación y el contenido no cambió desde entonces.`);
    } else {
      fallas.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
    }
  }

  const nuevasOriginal = [];
  const nuevasContenido = [];
  const nuevasContenidoV2 = [];
  const nuevasPerfil = [];
  const fila = (h, sha) => `${h.match_id},${h.club_id},${sha},${fecha}`;
  for (const h of [...capturas.values()].sort((a, b) => a.match_id.localeCompare(b.match_id))) {
    if (!original.publicadas.has(h.match_id)) nuevasOriginal.push(fila(h, h.sha256_original));
    if (!contenido.publicadas.has(h.match_id)) nuevasContenido.push(`${fila(h, h.sha256_contenido_v1)},${h.sha256_original}`);
    if (!contenidoV2.publicadas.has(h.match_id)) nuevasContenidoV2.push(`${fila(h, h.sha256_contenido_v2)},${h.sha256_original}`);
    const publicada = perfil.publicadas.get(h.match_id);
    if (publicada?.sha !== h.sha256_perfil) {
      if (publicada) avisos.push(`Partido ${h.match_id}: ${AVISO_PERFIL}.`);
      nuevasPerfil.push(fila(h, h.sha256_perfil));
    }
  }
  return { nuevasOriginal, nuevasContenido, nuevasContenidoV2, nuevasPerfil, avisos, fallas, faltanLineas };
}

async function leerArchivoCsv(leerArchivo, nombre, encabezado, opciones) {
  try {
    return leerCsv(await leerArchivo(nombre), encabezado, opciones);
  } catch (err) {
    throw new Error(`${nombre}: ${err.message}`, { cause: err });
  }
}

/** Solo entrega archivos al escritor después de validar y comparar todo. */
export async function ejecutar({ leerArchivo, escribirArchivos, rpc, conciliacion, excepcionesContenido, fecha, arranqueV2 = false }) {
  const resultado = { codigo: 1, avisos: [], noResueltas: [], fallas: [], resumen: [] };
  try {
    const historicas = leerConciliacion(conciliacion);
    resultado.noResueltas = listarNoResueltas(historicas, new Map());
    const excepciones = leerExcepcionesContenido(excepcionesContenido);
    resultado.noResueltas = listarNoResueltas(historicas, excepciones);
    if (!esFecha(fecha)) throw new Error('Fecha de publicación inválida: se requiere una fecha real AAAA-MM-DD.');
    const leer = (nombre, encabezado, opciones) => leerArchivoCsv(leerArchivo, nombre, encabezado, opciones);
    const original = await leer('huellas.csv', ENCABEZADO_ORIGINAL);
    const contenido = await leer(archivoContenido(), ENCABEZADO_CONTENIDO);
    const contenidoV2 = await leer(ARCHIVO_CONTENIDO_V2, ENCABEZADO_CONTENIDO, { requerido: !arranqueV2 });
    const perfil = await leer(archivoPerfil(), ENCABEZADO_ORIGINAL, { historial: true });
    const capturas = await leerCapturas(rpc);
    const r = compararHuellas({ original, contenido, contenidoV2, perfil, capturas, fecha, conciliacion: historicas, excepciones, arranqueV2 });
    Object.assign(resultado, { avisos: r.avisos, fallas: [...r.fallas, ...r.faltanLineas] });
    if (resultado.fallas.length) return resultado;

    const archivos = new Map();
    const resumen = [];
    for (const [nombre, csv, nuevas] of [
      ['huellas.csv', original, r.nuevasOriginal],
      [archivoContenido(), contenido, r.nuevasContenido],
      [archivoPerfil(), perfil, r.nuevasPerfil],
      [ARCHIVO_CONTENIDO_V2, contenidoV2, r.nuevasContenidoV2],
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
