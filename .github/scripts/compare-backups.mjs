// Dice qué cambió en un partido cuya huella de contenido ya no coincide con la publicada
// (docs/fingerprints.md), comparando su JSON en dos respaldos cifrados de la rama `backups`.
//
// Se corre en la PC del dueño, en una terminal: gpg pide la contraseña directamente y este script
// nunca la recibe. Lo descifrado queda solo en memoria. No usa la red ni escribe en ninguna parte.
//
// Uso: node .github/scripts/compare-backups.mjs [opciones] <antes.gpg> <después.gpg> <match_id>...
//   --mostrar-nombres  muestra los nombres y los ID de cuenta (no pegar esa salida en una issue pública)
// Antes: git fetch origin backups huellas
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { contentOf, contentHash, jsonbText } from './fingerprint.mjs';
import { HEADER_CONTENT, contentFile, parseCsv } from './fingerprints-lib.mjs';

const isObject = (v) => v !== null && typeof v === 'object';
const COUNTERS = /^\d+:-?\d+(,\d+:-?\d+)*$/;

/** "12:3,40:1" -> Map { 12 => '3', 40 => '1' }, en su orden; null si no es una lista de contadores o repite códigos. */
function parseCounters(v) {
  if (typeof v !== 'string' || !COUNTERS.test(v)) return null;
  const pairs = v.split(',').map((p) => p.split(':'));
  const counters = new Map(pairs);
  return counters.size === pairs.length ? counters : null;
}

/** Diferencias por código. Si los códigos comunes cambiaron de orden, agrega los textos completos. */
function counterDifferences(before, after, keyPath) {
  const a = parseCounters(before);
  const b = parseCounters(after);
  if (!a || !b) return [{ keyPath, before, after }];
  const commonKeys = (x, y) => [...x.keys()].filter((k) => y.has(k)).join();
  const byCode = differences(Object.fromEntries(a), Object.fromEntries(b), keyPath);
  // Sin diferencias por código (p. ej. "1:0" y "1:00" sí la tienen), solo pudo cambiar el orden.
  return commonKeys(a, b) === commonKeys(b, a) && byCode.length ? byCode : [...byCode, { keyPath, before, after }];
}

/** Diferencias entre dos valores JSON: [{ keyPath, before, after }]. `undefined` = no existe. */
export function differences(before, after, keyPath = []) {
  if (isObject(before) && isObject(after) && Array.isArray(before) === Array.isArray(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    const getValue = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
    return keys.flatMap((k) => differences(getValue(before, k), getValue(after, k), [...keyPath, k]));
  }
  if (before === undefined || after === undefined) return before === after ? [] : [{ keyPath, before, after }];
  if (jsonbText(before) === jsonbText(after)) return [];
  // Solo estos campos traen contadores: un nombre de usuario podría tener el mismo formato.
  if (/^match_event_aggregate_/.test(keyPath.at(-1) ?? '')) return counterDifferences(before, after, keyPath);
  return [{ keyPath, before, after }];
}

/** El nombre de usuario de un jugador: players.<club>.<jugador>.playername. */
const isUsername = (keyPath) => keyPath.length === 4 && keyPath[0] === 'players' && keyPath[3] === 'playername';

/** Estado de un partido según la huella publicada y sus dos versiones guardadas. */
export function compare({ before, after, publishedHash }) {
  if (!publishedHash) return { outcome: 'sin-huella', changes: [] };
  if (!before || !after) return { outcome: 'falta', changes: [] };
  const hashBefore = contentHash(before);
  const hashAfter = contentHash(after);
  const base = { hashBefore, hashAfter, changes: differences(contentOf(before), contentOf(after)) };
  if (hashAfter === publishedHash) return { ...base, outcome: 'sin-cambio' };
  // Solo se sabe qué cambió si la versión de antes es, exactamente, la que se publicó.
  if (hashBefore !== publishedHash) return { ...base, outcome: hashBefore === hashAfter ? 'ya-cambiado' : 'intermedia' };
  return { ...base, outcome: base.changes.every((c) => isUsername(c.keyPath)) ? 'solo-nombres' : 'otros-datos' };
}

const CONCLUSION = {
  'sin-huella': 'No hay una huella de contenido publicada para este partido.',
  falta: 'El partido no está en uno de los dos respaldos: no se puede comparar.',
  'sin-cambio': 'El segundo respaldo coincide con la huella publicada.',
  'ya-cambiado': 'NO CONCLUYENTE: el primer respaldo ya tenía la versión cambiada. No sirve para saber qué cambió.',
  intermedia: 'NO CONCLUYENTE: el primer respaldo tiene otra versión, que tampoco es la publicada. Los cambios de abajo son parciales.',
  'solo-nombres': 'DEMOSTRADO: solo cambiaron nombres de usuario. Ningún dato del partido es distinto.',
  'otros-datos': 'DEMOSTRADO: cambiaron datos que no son nombres de usuario. Revisar la lista antes de decidir.',
};

/** Texto del resultado. Sin `showNames`, oculta los nombres y los ID de cuenta. */
export function report(matchId, clubId, r, { showNames = false } = {}) {
  const lines = [`Partido ${matchId}`, `  ${CONCLUSION[r.outcome]}`];
  if (r.hashBefore) lines.push(`  Huella en el primer respaldo:  ${r.hashBefore}`, `  Huella en el segundo respaldo: ${r.hashAfter}`);
  if (!r.changes.length) return lines.join('\n');
  const accountIds = [];
  const label = (keyPath) =>
    keyPath
      .map((part, i) => {
        if (i === 1 && ['players', 'clubs', 'aggregate'].includes(keyPath[0])) return part === String(clubId) ? 'nuestro-club' : 'rival';
        if (i !== 2 || keyPath[0] !== 'players' || showNames) return part;
        if (!accountIds.includes(part)) accountIds.push(part);
        return `jugador-${accountIds.indexOf(part) + 1}`;
      })
      .join('.');
  const text = (v, keyPath) => {
    if (v === undefined) return '(no existe)';
    if (showNames) return JSON.stringify(v);
    // Un objeto entero (p. ej. un jugador que aparece) puede traer nombres o ID adentro.
    if (isObject(v)) return '(objeto)';
    return /name|id$/i.test(keyPath.at(-1)) ? '(oculto)' : JSON.stringify(v);
  };
  lines.push(`  Diferencias entre los respaldos (${r.changes.length}):`);
  for (const { keyPath, before, after } of r.changes) lines.push(`    ${label(keyPath)}: ${text(before, keyPath)} -> ${text(after, keyPath)}`);
  return lines.join('\n');
}

/** Los JSON de los partidos pedidos, desde el texto de match_raw.jsonl. */
export function parseMatches(jsonl, ids) {
  const matches = new Map();
  for (const line of jsonl.split('\n')) {
    if (!line) continue;
    const row = JSON.parse(line);
    if (ids.includes(String(row.match_id))) matches.set(String(row.match_id), row.payload);
  }
  return matches;
}

function runCommand(command, args, input) {
  // Sin `input`, gpg conserva la terminal para pedir la contraseña.
  const r = spawnSync(command, args, { input, stdio: [input ? 'pipe' : 'inherit', 'pipe', 'inherit'], maxBuffer: 2 ** 30 });
  if (r.error) throw new Error(`No se pudo ejecutar ${command}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${command} terminó con un error (código ${r.status}).`);
  return r.stdout;
}

function readBackup(file, ids) {
  console.error(`\nDescifrando ${path.basename(file)} (gpg pide la contraseña)...`);
  const tar = runCommand('gpg', ['--quiet', '--no-symkey-cache', '--pinentry-mode', 'loopback', '--decrypt', '--', file]);
  return parseMatches(runCommand('tar', ['-xzO', '-f', '-', './match_raw.jsonl'], tar).toString('utf8'), ids);
}

function main(cliArgs) {
  const showNames = cliArgs.includes('--mostrar-nombres');
  const [before, after, ...ids] = cliArgs.filter((a) => a !== '--mostrar-nombres');
  if (!ids.length || ids.some((id) => !/^\d+$/.test(id))) {
    throw new Error('Uso: node .github/scripts/compare-backups.mjs [--mostrar-nombres] <antes.gpg> <después.gpg> <match_id>...');
  }
  const csv = runCommand('git', ['show', `origin/huellas:${contentFile()}`]).toString('utf8');
  const { published } = parseCsv(csv, HEADER_CONTENT);
  const oldMatches = readBackup(before, ids);
  const newMatches = readBackup(after, ids);
  console.log('');
  for (const id of ids) {
    const p = published.get(id);
    const r = compare({ before: oldMatches.get(id), after: newMatches.get(id), publishedHash: p?.sha });
    console.log(`${report(id, p?.club, r, { showNames })}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
