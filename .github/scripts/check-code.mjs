// Revisión automática de cada PR (pedido del usuario, 2026-12-01): busca en el código
// señales típicas de un cambio que favorezca a un jugador concreto o meta algo sin avisar.
//   1. Nombres de jugadores o IDs de cuenta escritos a mano (en textos del código).
//   2. Comparaciones con un ID fijo: person_id === 9, playerId == '123'…
//   3. Dependencias nuevas del colector (las subidas de versión no cuentan).
// Los nombres NO se escriben en el repo (es público): se leen de la base con la clave
// pública del dashboard cada vez. Sin red, ese paso se salta con un aviso.
// Uso: node .github/scripts/check-code.mjs [rama-base]   (sale con 1 si encuentra algo)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const FILES = [
  ...fs
    .readdirSync(path.join(ROOT, 'dashboard'))
    .filter((f) => f.endsWith('.js') || f.endsWith('.html'))
    .map((f) => `dashboard/${f}`),
  ...fs
    .readdirSync(path.join(ROOT, 'dashboard/views'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => `dashboard/views/${f}`),
  ...fs
    .readdirSync(path.join(ROOT, 'collector/src'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `collector/src/${f}`),
  ...fs
    .readdirSync(path.join(ROOT, 'collector/scripts'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `collector/scripts/${f}`),
];
const problems = [];
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

// --- 1. Nombres e IDs de cuenta, leídos de la base con la clave pública ---------------
async function knownPlayers() {
  const cfg = fs.readFileSync(path.join(ROOT, 'dashboard/config.js'), 'utf8');
  const url = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const key = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/accounts?select=player_id,last_known_name`, { headers: { apikey: key } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Textos del código: '…', "…" y `…` (sin las partes ${…}). Los comentarios no cuentan.
function stringLiterals(src) {
  const out = [];
  const re = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, p) => p + ' '.repeat(m.length - p.length));
  for (const m of noComments.matchAll(re)) out.push({ text: m[0].replace(/\$\{[^}]*\}/g, ''), index: m.index });
  return out;
}

const players = await knownPlayers();
const sources = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
if (!players) {
  console.log('Aviso: no se pudo leer la lista de jugadores; se salta la búsqueda de nombres.');
} else {
  const names = [...new Set(players.map((p) => p.last_known_name).filter((n) => n && n.length >= 4))];
  const ids = [...new Set(players.map((p) => String(p.player_id)).filter((id) => id.length >= 5))];
  for (const [file, src] of Object.entries(sources)) {
    for (const lit of stringLiterals(src)) {
      const low = lit.text.toLowerCase();
      for (const n of names) if (low.includes(n.toLowerCase())) problems.push(`${file}:${lineOf(src, lit.index)}: nombre de un jugador escrito en el código`);
      for (const id of ids) if (lit.text.includes(id)) problems.push(`${file}:${lineOf(src, lit.index)}: ID de cuenta de un jugador escrito en el código`);
    }
  }
  console.log(`Nombres e IDs: revisados ${FILES.length} archivos contra ${names.length} jugadores.`);
}

// --- 2. Comparaciones con un ID fijo -------------------------------------------------
const ID_NAME = String.raw`(?:person_?id|personId|player_?id|playerId|account_?id)`;
const fixedId = new RegExp(String.raw`\b${ID_NAME}\b\s*(?:===?|!==?)\s*['"\x60]?\d+|\d+['"\x60]?\s*(?:===?|!==?)\s*[\w.]*\b${ID_NAME}\b`, 'g');
for (const [file, src] of Object.entries(sources)) {
  for (const m of src.matchAll(fixedId)) problems.push(`${file}:${lineOf(src, m.index)}: comparación con un ID fijo (${m[0].trim()})`);
}

// --- 3. Dependencias nuevas del colector -----------------------------------------------
const base = process.argv[2];
if (base) {
  const deps = (json) => {
    const p = JSON.parse(json);
    return new Set([...Object.keys(p.dependencies ?? {}), ...Object.keys(p.devDependencies ?? {})]);
  };
  try {
    const before = deps(execFileSync('git', ['show', `${base}:collector/package.json`], { cwd: ROOT, encoding: 'utf8' }));
    const now = deps(fs.readFileSync(path.join(ROOT, 'collector/package.json'), 'utf8'));
    for (const d of now) if (!before.has(d)) problems.push(`collector/package.json: dependencia nueva "${d}" (revisa que sea necesaria y confiable)`);
    console.log(`Dependencias: comparadas con ${base}.`);
  } catch (err) {
    console.log(`Aviso: no se pudo comparar con ${base}: ${err.message.split('\n')[0]}`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} punto(s) para revisar:`);
  for (const p of [...new Set(problems)]) console.error(`  - ${p}`);
  console.error('\nSi es intencional y está bien, explícalo en el PR: el dueño decide.');
  process.exit(1);
}
console.log('Revisión de código: nada sospechoso.');
