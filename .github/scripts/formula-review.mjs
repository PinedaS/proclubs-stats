// Aviso de revisión de la fórmula del mejor jugador (regla del dueño: cada 15 partidos nuevos de un club).
// Cuenta los partidos de cada club con la clave PÚBLICA y, si un club tiene 15 o más desde la última
// revisión, abre una tarea "Revisión de la fórmula: <club> llegó a N partidos". La última revisión de
// cada club es el N más alto entre las tareas con ese título (abiertas o cerradas).
// No publica nombres de jugadores: solo el nombre del club y el número de partidos.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { REVIEW_EVERY_MATCHES, REVIEW_TOPICS } from '../../dashboard/review-topics.js';

const cfg = readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)/)[1];
const KEY = cfg.match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)/)[1];
const repo = process.env.GITHUB_REPOSITORY;
const dry = process.argv.includes('--dry-run');

async function count(path) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: 'count=exact', Range: '0-0' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return Number(r.headers.get('content-range')?.split('/')[1] ?? 0);
}
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });

const clubs = await (await fetch(`${URL_}/rest/v1/clubs?select=club_id,name`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })).json();
const snapshot = process.argv.includes('--snapshot');
const cuts = [];
const issues = JSON.parse(gh('issue', 'list', '--repo', repo, '--state', 'all', '--limit', '500', '--search', 'in:title "Revisión de la fórmula:"', '--json', 'title,number,state'));
const titles = issues.map((i) => i.title);

for (const c of clubs) {
  const n = await count(`matches?select=match_id&club_id=eq.${Number(c.club_id)}`);
  const prefix = `Revisión de la fórmula: ${c.name} llegó a `;
  const last = Math.max(0, ...titles.filter((t) => t.startsWith(prefix)).map((t) => Number(t.slice(prefix.length).match(/^\d+/)?.[0] ?? 0)));
  if (snapshot) {
    const issue = issues.find((i) => i.title.startsWith(prefix + last + ' '));
    if (last && issue) cuts.push({ club: c.club_id, last, count: n, number: issue.number, open: issue.state === 'OPEN' });
    continue;
  }
  console.log(`${c.name}: ${n} partidos; última revisión con ${last || 'ninguna'}`);
  if (!last || n - last < REVIEW_EVERY_MATCHES) continue; // sin revisión previa registrada: no se abre nada (la primera se registra a mano)
  const body = `Este club sumó ${n - last} partidos desde la última revisión (${last} → ${n}). Regla del dueño: todo el algoritmo del mejor jugador se evalúa cada ${REVIEW_EVERY_MATCHES} partidos nuevos de un club.

## Qué hacer

1. Medir: \`node tools/evaluate-formula/data.mjs <carpeta>\` y \`node tools/evaluate-formula/measure.mjs <carpeta>\` (solo la clave pública; la salida lleva nombres: no publicarla).
2. Simular en una copia del dashboard (\`tools/evaluate-formula/README.md\`): quitar, agregar o cambiar el peso de cada criterio y dato; margen de error del orden.
3. Aplicar la [regla de evidencia](https://github.com/${repo}/blob/main/tools/evaluate-formula/README.md#3-decidir-si-algo-cambia-la-regla-de-evidencia): un dato o criterio solo cambia si la señal se repite, aparece en los dos clubes, tiene un mecanismo creíble y no se explica al revés. Lo que no pasa queda como pista.
4. Proponer al dueño los cambios con sus efectos. **Nada se cambia sin su aprobación.**

## Temas en revisión periódica

Revisar cada criterio y dato. Comparar rendimiento, repetición de señales y estabilidad antes de proponer cambios.
Las propuestas las decide el dueño. Consultar el [historial de decisiones y mediciones](https://github.com/${repo}/blob/main/docs/historial-decisiones.md) para contrastar los resultados.

${REVIEW_TOPICS.map(({ title, question, review }) => `- [ ] **${title}:** ${question}${review ? ` ${review}` : ''}`).join('\n')}`;
  if (dry) {
    console.log(`[prueba] abriría: ${prefix}${n} partidos`);
    continue;
  }
  console.log(gh('issue', 'create', '--repo', repo, '--title', `${prefix}${n} partidos`, '--label', 'fórmula', '--body', body).trim());
}

if (snapshot) console.log(JSON.stringify(cuts));
