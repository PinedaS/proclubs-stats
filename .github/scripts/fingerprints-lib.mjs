// Reglas compartidas por el workflow de publicación y la auditoría independiente.
import { METHOD_CONTENT, METHOD_CONTENT_V2, METHOD_PROFILE } from './fingerprint.mjs';

export const HEADER_ORIGINAL = 'match_id,club_id,sha256,publicada';
// La huella original del momento enlaza ambas huellas desde la publicación del contenido.
export const HEADER_CONTENT = 'match_id,club_id,sha256,publicada,sha256_original';
export const contentFile = (method = METHOD_CONTENT) => `huellas-${method}.csv`;
export const profileFile = (method = METHOD_PROFILE) => `huellas-${method}.csv`;

export const RPC_CAPTURES = 'raw_match_capture_hashes_v2_page';
// Máximo de la RPC (042). Una consulta con todos los partidos superaría el límite de 3 s de la clave pública.
export const MATCHES_PER_PAGE = 100;
export const CONTENT_V2_FILE = contentFile(METHOD_CONTENT_V2);

const HEX = /^[0-9a-f]{64}$/i;
const isHash = (value) => typeof value === 'string' && value.length === 64 && HEX.test(value);
const isId = (value) => typeof value === 'string' && value.trim() !== '' && !/[",\r\n]/.test(value);
function isDate(date) {
  if (typeof date !== 'string' || date.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return false;
  const ms = Date.parse(date + 'T00:00:00.000Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}

const isClubId = (value) => (typeof value === 'number' ? Number.isSafeInteger(value) : typeof value === 'string' && /^-?\d+$/.test(value) && isId(value));

/** Solo un archivo ausente comienza con su encabezado. Conserva el texto publicado tal cual. */
export function parseCsv(text, header, { history = false, required = false } = {}) {
  if (text == null) {
    if (required) throw new Error('Falta el CSV publicado.');
    text = header + '\n';
  }
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  if (lines.shift() !== header) throw new Error(`Encabezado inesperado (se esperaba "${header}").`);
  const hasAnchor = header === HEADER_CONTENT;
  const published = new Map();
  for (const line of lines) {
    const fields = line.split(',');
    const [match, club, sha, date, originalSha] = fields;
    if (fields.length !== (hasAnchor ? 5 : 4) || !isId(match) || !isClubId(club) || !isHash(sha) || !isDate(date)) {
      throw new Error(`Línea de huellas inválida para el partido "${match}".`);
    }
    if (hasAnchor && !isHash(originalSha)) throw new Error(`sha256_original inválido para el partido ${match}.`);
    if (!history && published.has(match)) throw new Error(`match_id duplicado en el CSV: ${match}.`);
    published.set(match, { club, sha: sha.toLowerCase(), date, originalSha: originalSha?.toLowerCase() });
  }
  return { text, published };
}

/** Valida una página de la RPC y agrega sus capturas, con las cuatro huellas de cada una. */
async function readPage(res, captures) {
  if (!res.ok) {
    const missingHint = res.status === 404 ? ' (falta aplicar la migración 042)' : '';
    throw new Error(`No se pudieron leer las huellas (${RPC_CAPTURES}): HTTP ${res.status}${missingHint}.`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('La RPC de huellas no devolvió una lista de capturas.');
  for (const row of rows) {
    if (!isId(row?.match_id) || !isClubId(row.club_id)) throw new Error('La RPC devolvió un match_id o club_id inválido.');
    const { match_id } = row;
    if (captures.has(match_id)) throw new Error(`match_id duplicado en la RPC: ${match_id}.`);
    const capture = { ...row };
    for (const field of ['sha256_original', 'sha256_contenido_v1', 'sha256_contenido_v2', 'sha256_perfil']) {
      if (!isHash(row[field])) throw new Error(`${field} inválido para el partido ${match_id}.`);
      capture[field] = row[field].toLowerCase();
    }
    captures.set(match_id, capture);
  }
  return rows.at(-1)?.match_id;
}

/**
 * Recorre todas las páginas de la RPC. Termina solo con una página vacía: así una página más corta
 * que la pedida no se confunde con la última. Una página repetida falla por match_id duplicado.
 * Las páginas no comparten instantánea: un partido guardado durante el recorrido puede quedar para la
 * siguiente ejecución, igual que si se hubiera guardado al terminar. Los ya publicados se comprueban todos.
 */
export async function readCaptures(rpc) {
  const captures = new Map();
  let lastId = null;
  do {
    lastId = await readPage(await rpc(RPC_CAPTURES, { p_despues: lastId, p_limite: MATCHES_PER_PAGE }), captures);
  } while (lastId !== undefined);
  return captures;
}

export function parseReconciliation(record) {
  return new Map((record?.partidos ?? []).map((p) => [p.match_id, p]));
}

const EXCEPTION_HASHES = ['sha256_contenido_v1_publicada', 'sha256_contenido_v1_al_conciliar', 'sha256_contenido_v2_al_conciliar'];

export function parseContentExceptions(record) {
  if (!isDate(record?.conciliado_en) || !Array.isArray(record.partidos)) {
    throw new Error('Registro de excepciones de contenido inválido (fecha o lista de partidos).');
  }
  const exceptions = new Map();
  for (const p of record.partidos) {
    if (
      typeof p?.match_id !== 'string' ||
      !/^\d+$/.test(p.match_id) ||
      exceptions.has(p.match_id) ||
      !['explicada', 'no-resuelta'].includes(p.estado) ||
      typeof p.causa !== 'string' ||
      !p.causa.trim() ||
      !EXCEPTION_HASHES.every((field) => isHash(p[field]))
    ) {
      throw new Error(`Entrada inválida o duplicada en el registro de excepciones de contenido: ${p?.match_id}.`);
    }
    const entry = { ...p };
    for (const field of EXCEPTION_HASHES) entry[field] = p[field].toLowerCase();
    exceptions.set(p.match_id, entry);
  }
  return exceptions;
}

export function listUnresolved(reconciliation, exceptions) {
  return [...reconciliation.values(), ...exceptions.values()]
    .filter((p) => p.estado === 'no-resuelta')
    .map((p) => `Partido ${p.match_id}: discrepancia NO RESUELTA (registrada, ${p.sha256_original_publicada ? 'original' : 'contenido-v1'}). ${p.causa}`);
}

export const PROFILE_NOTICE = 'cambió el perfil del club: nombre, equipación o escudo';
export const NAME_NOTICE = 'cambió, apareció o desapareció el nombre de usuario de un jugador';

/**
 * Compara las capturas validadas y propone líneas nuevas. Después del primer arranque de v2, todo partido
 * publicado tiene su línea v2: si falta, se perdió y no se puede volver a publicar como si fuera nueva.
 */
export function compareHashes({ original, content, contentV2, profile, captures, date, reconciliation, exceptions, bootstrapV2 = false }) {
  const failures = [];
  const missingLines = [];
  const notices = [];
  const publishedIds = new Set([...original.published.keys(), ...content.published.keys(), ...contentV2.published.keys()]);
  for (const m of publishedIds) {
    const p = original.published.get(m);
    const c = content.published.get(m);
    const v2 = contentV2.published.get(m);
    const h = captures.get(m);
    if (!h) {
      failures.push(`El partido publicado ${m} ya no está en la base.`);
      continue;
    }
    if (!p || !c) {
      missingLines.push(`Partido ${m}: falta su línea publicada de ${p ? 'contenido-v1' : 'original'}.`);
      continue;
    }

    if (!v2 && !bootstrapV2) missingLines.push(`Partido ${m}: falta su línea publicada de contenido-v2. Recupérala de la historia de la rama huellas.`);

    const exception = exceptions.get(m);
    const validException = exception?.sha256_contenido_v1_publicada === c.sha && exception.sha256_contenido_v2_al_conciliar === h.sha256_contenido_v2;
    if (exception && !validException) {
      failures.push(`Partido ${m}: la excepción de contenido registrada ya no coincide con la v1 publicada y la v2 de hoy.`);
    }
    if (v2 && v2.sha !== h.sha256_contenido_v2) {
      failures.push(`El CONTENIDO del partido ${m} cambió después de publicarse su huella contenido-v2 el ${v2.date}.`);
      continue;
    }
    if (!v2 && h.sha256_contenido_v1 !== c.sha && !validException) {
      failures.push(`El CONTENIDO del partido ${m} cambió después de publicarse su huella contenido-v1 el ${c.date}.`);
      continue;
    }

    // Una v2 estable mantiene la referencia de v1 que se comprobó antes de publicar v2.
    const v1Reference = validException ? exception.sha256_contenido_v1_al_conciliar : c.sha;
    if ((v2 || validException) && h.sha256_contenido_v1 !== v1Reference) notices.push(`Partido ${m}: ${NAME_NOTICE}.`);
    if (validException && exception.estado === 'explicada') notices.push(`Partido ${m}: excepción de contenido-v1 explicada. ${exception.causa}`);

    const record = reconciliation.get(m);
    const e = record?.sha256_original_publicada === p.sha ? record : undefined;
    if (e?.estado === 'no-resuelta') {
      if (c.sha !== e.sha256_contenido_al_conciliar) {
        failures.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
      }
      continue;
    }
    if (h.sha256_original === p.sha) continue;
    const anchor = c.originalSha === p.sha ? c : e ? undefined : v2;
    if (anchor?.originalSha === p.sha) {
      if (!validException) notices.push(`Partido ${m}: su JSON original cambió después del ${anchor.date}; el contenido coincide desde entonces (solo campos volátiles).`);
    } else if (!e) {
      failures.push(`Partido ${m}: su JSON original cambió después de publicarse el ${p.date} y no hay evidencia que lo explique (DISCREPANCIA NO RESUELTA, sin registrar).`);
    } else if (e.estado === 'explicada' && c.sha === e.sha256_contenido_al_conciliar) {
      notices.push(`Partido ${m}: su JSON original cambió (${e.causa}); demostrado en la conciliación y el contenido no cambió desde entonces.`);
    } else {
      failures.push(`Partido ${m}: su conciliación ya no vale (el contenido cambió después de conciliarla).`);
    }
  }

  const newOriginal = [];
  const newContent = [];
  const newContentV2 = [];
  const newProfile = [];
  const row = (h, sha) => `${h.match_id},${h.club_id},${sha},${date}`;
  for (const h of [...captures.values()].sort((a, b) => a.match_id.localeCompare(b.match_id))) {
    if (!original.published.has(h.match_id)) newOriginal.push(row(h, h.sha256_original));
    if (!content.published.has(h.match_id)) newContent.push(`${row(h, h.sha256_contenido_v1)},${h.sha256_original}`);
    if (!contentV2.published.has(h.match_id)) newContentV2.push(`${row(h, h.sha256_contenido_v2)},${h.sha256_original}`);
    const publishedRow = profile.published.get(h.match_id);
    if (publishedRow?.sha !== h.sha256_perfil) {
      if (publishedRow) notices.push(`Partido ${h.match_id}: ${PROFILE_NOTICE}.`);
      newProfile.push(row(h, h.sha256_perfil));
    }
  }
  return { newOriginal, newContent, newContentV2, newProfile, notices, failures, missingLines };
}

async function readCsvFile(readFile, name, header, options) {
  try {
    return parseCsv(await readFile(name), header, options);
  } catch (err) {
    throw new Error(`${name}: ${err.message}`, { cause: err });
  }
}

/** Solo entrega archivos al escritor después de validar y comparar todo. */
export async function run({ readFile, writeFiles, rpc, reconciliation, contentExceptions, date, bootstrapV2 = false }) {
  const result = { exitCode: 1, notices: [], unresolved: [], failures: [], summary: [] };
  try {
    const historical = parseReconciliation(reconciliation);
    result.unresolved = listUnresolved(historical, new Map());
    const exceptions = parseContentExceptions(contentExceptions);
    result.unresolved = listUnresolved(historical, exceptions);
    if (!isDate(date)) throw new Error('Fecha de publicación inválida: se requiere una fecha real AAAA-MM-DD.');
    const read = (name, header, options) => readCsvFile(readFile, name, header, options);
    const original = await read('huellas.csv', HEADER_ORIGINAL);
    const content = await read(contentFile(), HEADER_CONTENT);
    const contentV2 = await read(CONTENT_V2_FILE, HEADER_CONTENT, { required: !bootstrapV2 });
    const profile = await read(profileFile(), HEADER_ORIGINAL, { history: true });
    const captures = await readCaptures(rpc);
    const r = compareHashes({ original, content, contentV2, profile, captures, date, reconciliation: historical, exceptions, bootstrapV2 });
    Object.assign(result, { notices: r.notices, failures: [...r.failures, ...r.missingLines] });
    if (result.failures.length) return result;

    const files = new Map();
    const summary = [];
    for (const [name, csv, newLines] of [
      ['huellas.csv', original, r.newOriginal],
      [contentFile(), content, r.newContent],
      [profileFile(), profile, r.newProfile],
      [CONTENT_V2_FILE, contentV2, r.newContentV2],
    ]) {
      const separator = csv.text.endsWith('\n') ? '' : '\n';
      const text = newLines.length ? csv.text + separator + newLines.join('\n') + '\n' : csv.text;
      files.set(name, text);
      summary.push(`${name}: ${newLines.length} línea(s) nueva(s).`);
    }
    await writeFiles(files);
    result.summary = summary;
    result.exitCode = 0;
  } catch (err) {
    result.failures.push(err.message);
  }
  return result;
}
