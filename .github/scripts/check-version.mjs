// Versión única del proyecto (SemVer, adoptado el 2026-12-01; ver CONTRIBUTING.md → "Versiones").
//   1. La primera entrada de dashboard/changelog.js es la versión actual; collector/package.json
//      (y su package-lock.json) deben decir lo mismo.
//   2. Todas las versiones de changelog.js son X.Y.Z válidas, sin repetir y de la más nueva a la
//      más vieja.
//   3. Con una rama base: si cambió algo que el equipo usa (dashboard/, collector/src/ o una
//      migración), la versión debe subir respecto a la base.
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

async function changelogAt(ref) {
  if (!ref) return (await import(pathToFileURL(path.join(ROOT, 'dashboard/changelog.js')).href)).CHANGELOG;
  const src = execFileSync('git', ['show', `${ref}:dashboard/changelog.js`], { cwd: ROOT, encoding: 'utf8' });
  const tmp = path.join(fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? '/tmp', 'cl-')), 'changelog.mjs');
  fs.writeFileSync(tmp, src);
  return (await import(pathToFileURL(tmp).href)).CHANGELOG;
}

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
const problems = [];
const current = CHANGELOG[0]?.version;

// --- 2. Formato y orden ---------------------------------------------------------------
const seen = new Set();
CHANGELOG.forEach((e, i) => {
  if (!SEMVER.test(e.version)) problems.push(`changelog.js: "${e.version}" no es una versión X.Y.Z válida`);
  if (seen.has(e.version)) problems.push(`changelog.js: la versión ${e.version} está repetida`);
  seen.add(e.version);
  const next = CHANGELOG[i + 1];
  if (next && SEMVER.test(e.version) && SEMVER.test(next.version) && cmp(e.version, next.version) <= 0) {
    problems.push(`changelog.js: ${e.version} debería ser mayor que la siguiente (${next.version}); la más nueva va arriba`);
  }
});

// --- 1. Colector con la misma versión -------------------------------------------------
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/package-lock.json'), 'utf8'));
if (pkg.version !== current) problems.push(`collector/package.json dice ${pkg.version}, pero la versión actual (changelog.js) es ${current}`);
if (lock.version !== current || lock.packages?.['']?.version !== current) problems.push(`collector/package-lock.json no dice ${current} (corre "npm install --package-lock-only" en collector/)`);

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
console.log(`Versión ${current}: correcta en el dashboard y en el colector.`);
