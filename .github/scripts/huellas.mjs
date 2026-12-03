// Publica las huellas SHA-256 del JSON original de cada partido (migración 032) en un archivo
// que solo crece: huellas.csv de la rama `huellas`. Una línea publicada NUNCA se cambia.
// Si la huella de hoy de un partido ya publicado es distinta, o el partido desapareció,
// lo reporta y sale con 1 (el workflow queda en rojo), sin tocar las líneas viejas.
// Solo usa la clave pública del dashboard: no necesita secretos.
// Uso: node .github/scripts/huellas.mjs <carpeta-de-la-rama-huellas>
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const dir = process.argv[2];
if (!dir) {
  console.error('Falta la carpeta de la rama huellas');
  process.exit(1);
}
const file = path.join(dir, 'huellas.csv');

const cfg = fs.readFileSync(path.join(ROOT, 'dashboard/config.js'), 'utf8');
const url = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
const key = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
const res = await fetch(`${url}/rest/v1/rpc/raw_match_hashes`, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: '{}',
});
if (!res.ok) {
  console.error(`No se pudieron leer las huellas: HTTP ${res.status}`);
  process.exit(1);
}
const now = new Map((await res.json()).map((h) => [h.match_id, h]));

const HEADER = 'match_id,club_id,sha256,publicada';
const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [HEADER];
if (lines[0] !== HEADER) {
  console.error('huellas.csv no tiene el encabezado esperado');
  process.exit(1);
}
const published = new Map(
  lines.slice(1).map((l) => {
    const [m, c, s, d] = l.split(',');
    return [m, { club: c, sha: s, date: d }];
  }),
);

const problems = [];
for (const [m, p] of published) {
  const h = now.get(m);
  if (!h) problems.push(`El partido ${m} (publicado el ${p.date}) ya no está en la base.`);
  else if (h.sha256 !== p.sha) problems.push(`El JSON original del partido ${m} CAMBIÓ después de publicarse su huella el ${p.date}.`);
}

const today = new Date().toISOString().slice(0, 10);
const added = [...now.values()].filter((h) => !published.has(h.match_id)).sort((a, b) => a.match_id.localeCompare(b.match_id));
for (const h of added) lines.push(`${h.match_id},${h.club_id},${h.sha256},${today}`);
fs.writeFileSync(file, lines.join('\n') + '\n');

console.log(`Huellas: ${published.size} ya publicadas, ${added.length} nuevas, ${now.size} partidos en la base.`);
if (problems.length) {
  console.error(`\n${problems.length} problema(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
