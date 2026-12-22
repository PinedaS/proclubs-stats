// Versión única del proyecto (SemVer, adoptado el 2026-12-01; ver CONTRIBUTING.md → "Versiones").
//   1. La primera entrada de dashboard/changelog.js es la versión actual; collector/package.json
//      (y su package-lock.json) deben decir lo mismo.
//   2. Todas las versiones de changelog.js son X.Y.Z válidas, sin repetir y de la más nueva a la
//      más vieja.
//   3. Con una rama base: si cambió algo que el equipo usa (dashboard/, collector/src/ o una
//      migración), la versión debe subir respecto a la base.
//   4. El bot tiene su propia versión, con las mismas reglas: la primera entrada de bot/novedades.js y
//      bot/package.json (y su lock) coinciden, y sube cuando cambia el código de bot/.
// Uso: node .github/scripts/check-version.mjs [rama-base]   (sale con 1 si algo falla)
// También: node .github/scripts/check-version.mjs --notes <versión> [ref]  → notas en Markdown de esa
//          versión, leídas del changelog.js de ref (por ejemplo la etiqueta). --top [ref] → versión actual en ref.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => {
  const x = parse(a),
    y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

async function listaEn(ref, archivo, nombre) {
  if (!ref) return (await import(pathToFileURL(path.join(ROOT, archivo)).href))[nombre];
  const src = execFileSync('git', ['show', `${ref}:${archivo}`], { cwd: ROOT, encoding: 'utf8' });
  const tmp = path.join(fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? '/tmp', 'cl-')), 'changelog.mjs');
  fs.writeFileSync(tmp, src);
  return (await import(pathToFileURL(tmp).href))[nombre];
}
const changelogAt = (ref) => listaEn(ref, 'dashboard/changelog.js', 'CHANGELOG');

// --- Versión actual en una ref (la usa release.yml) ---------------------------------------
if (process.argv[2] === '--top') {
  console.log((await changelogAt(process.argv[3] ?? null))[0].version);
  process.exit(0);
}

// --- Notas de una versión (las usa release.yml) -----------------------------------------
if (process.argv[2] === '--notes') {
  const want = (process.argv[3] ?? '').replace(/^v/, '');
  const e = (await changelogAt(process.argv[4] ?? null)).find((x) => x.version === want);
  if (!e) {
    console.error(`No hay una entrada ${want} en changelog.js`);
    process.exit(1);
  }
  const lines = [`## ${e.title}`, '', ...e.changes.map((c) => `- ${c}`), ''];
  if (e.formerly) lines.push(`_Antes del versionado semántico era la v${e.formerly}._`, '');
  lines.push('Dashboard: https://pinedas.github.io/proclubs-stats/');
  console.log(lines.join('\n'));
  process.exit(0);
}

const CHANGELOG = await changelogAt(null);
const BOT = await listaEn(null, 'bot/novedades.js', 'NOVEDADES');
const problems = [];
const current = CHANGELOG[0]?.version;

// --- 2. Formato y orden ---------------------------------------------------------------
function revisarOrden(lista, archivo) {
  const seen = new Set();
  lista.forEach((e, i) => {
    if (!SEMVER.test(e.version)) problems.push(`${archivo}: "${e.version}" no es una versión X.Y.Z válida`);
    if (seen.has(e.version)) problems.push(`${archivo}: la versión ${e.version} está repetida`);
    seen.add(e.version);
    const next = lista[i + 1];
    if (next && SEMVER.test(e.version) && SEMVER.test(next.version) && cmp(e.version, next.version) <= 0) {
      problems.push(`${archivo}: ${e.version} debería ser mayor que la siguiente (${next.version}); la más nueva va arriba`);
    }
  });
}
revisarOrden(CHANGELOG, 'changelog.js');
revisarOrden(BOT, 'novedades.js');

// --- 1. Colector con la misma versión -------------------------------------------------
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/package-lock.json'), 'utf8'));
if (pkg.version !== current) problems.push(`collector/package.json dice ${pkg.version}, pero la versión actual (changelog.js) es ${current}`);
if (lock.version !== current || lock.packages?.['']?.version !== current) problems.push(`collector/package-lock.json no dice ${current} (corre "npm install --package-lock-only" en collector/)`);

// --- 4. El bot, con su propia versión ---------------------------------------------------
const delBot = BOT[0]?.version;
const botPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'bot/package.json'), 'utf8'));
const botLock = JSON.parse(fs.readFileSync(path.join(ROOT, 'bot/package-lock.json'), 'utf8'));
if ([botPkg.version, botLock.version, botLock.packages?.['']?.version].some((v) => v !== delBot))
  problems.push(`bot/package.json y su package-lock.json deben decir ${delBot}, como novedades.js (corre "npm version ${delBot} --no-git-tag-version" en bot/)`);

// --- 3. ¿Hacía falta subir la versión? ----------------------------------------------------
const base = process.argv[2];
if (base) {
  try {
    const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    const product = changed.filter((f) => /^(dashboard\/|collector\/src\/|supabase\/migrations\/)/.test(f));
    const before = (await changelogAt(base))[0]?.version;
    if (product.length && before && cmp(current, before) <= 0) {
      problems.push(
        `Cambió algo que usa el equipo (${product.slice(0, 3).join(', ')}${product.length > 3 ? '…' : ''}), pero la versión sigue en ${current}. ` +
          'Agrega una entrada en dashboard/changelog.js con la versión siguiente (MENOR para funciones o cambios de la fórmula, PARCHE para arreglos) y súbela también en collector/package.json.',
      );
    }
    // Lo que carga el bot encendido; las pruebas, el README y la medición no cambian lo que hace.
    const bot = changed.filter((f) => /^bot\/[^/]+\.(js|mjs)$/.test(f) && f !== 'bot/evaluar.mjs');
    if (bot.length) {
      // En la primera versión la base todavía no tiene novedades.js.
      const existia = execFileSync('git', ['ls-tree', '--name-only', base, 'bot/novedades.js'], { cwd: ROOT, encoding: 'utf8' }).trim();
      const antes = existia ? (await listaEn(base, 'bot/novedades.js', 'NOVEDADES'))[0]?.version : null;
      if (antes && cmp(delBot, antes) <= 0)
        problems.push(
          `Cambió el bot (${bot.slice(0, 3).join(', ')}), pero su versión sigue en ${delBot}. Agrega una entrada en bot/novedades.js (con internal: true si el equipo no lo nota) y súbela en bot/package.json.`,
        );
    }
    console.log(`Versión: ${before} en ${base} → ${current} aquí; ${product.length} archivo(s) del producto cambiados.`);
  } catch (err) {
    console.log(`Aviso: no se pudo comparar con ${base}: ${err.message.split('\n')[0]}`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} problema(s) con la versión:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`Versión ${current}: correcta en el dashboard y en el colector. Bot ${delBot}: correcta.`);
