// Aviso de revisión de la fórmula del mejor jugador (regla del dueño: cada 15 partidos nuevos de un club).
// Cuenta los partidos de cada club con la clave PÚBLICA y, si un club tiene 15 o más desde la última
// revisión, abre una tarea "Revisión de la fórmula: <club> llegó a N partidos". La última revisión de
// cada club es el N más alto entre las tareas con ese título (abiertas o cerradas).
// Después mide sola: escribe el resultado en la tarea abierta de cada club, lo actualiza con los partidos nuevos
// y avisa al dueño en un comentario aparte cuando aparece una alerta que todavía no se había avisado.
// No publica nombres de jugadores: solo clubes, posiciones, estados y número de partidos.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fetchCapture } from '../../tools/evaluate-formula/capture.mjs';
import { analyzeReview } from '../../tools/evaluate-formula/review.mjs';
import { assertNoPlayers, reviewStatus } from '../../tools/evaluate-formula/status.mjs';
import { REVIEW_EVERY_MATCHES, REVIEW_TOPICS } from '../../tools/evaluate-formula/topics.mjs';
import { publishResult } from './formula-review-lib.mjs';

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
const issues = JSON.parse(gh('issue', 'list', '--repo', repo, '--state', 'all', '--limit', '500', '--search', 'in:title "Revisión de la fórmula:"', '--json', 'number,title,state'));
const titles = issues.map((i) => i.title);
const matchesIn = (prefix, title) => (title.startsWith(prefix) ? Number(title.slice(prefix.length).match(/^\d+/)?.[0] ?? 0) : 0);
const tasks = new Map(); // club → su tarea de revisión más reciente

for (const c of clubs) {
  const n = await count(`matches?select=match_id&club_id=eq.${Number(c.club_id)}`);
  const prefix = `Revisión de la fórmula: ${c.name} llegó a `;
  const last = Math.max(0, ...titles.map((t) => matchesIn(prefix, t)));
  const latest = issues.find((i) => last && matchesIn(prefix, i.title) === last);
  if (latest) tasks.set(c.club_id, { number: latest.number, open: latest.state === 'OPEN' });
  console.log(`${c.name}: ${n} partidos; última revisión con ${last || 'ninguna'}`);
  if (!last || n - last < REVIEW_EVERY_MATCHES) continue; // sin revisión previa registrada: no se abre nada (la primera se registra a mano)
  const body = `Este club sumó ${n - last} partidos desde la última revisión (${last} → ${n}). Regla del dueño: todo el algoritmo del mejor jugador se evalúa cada ${REVIEW_EVERY_MATCHES} partidos nuevos de un club.

## Qué hacer

La medición de los cambios ya publicados sale sola en un comentario de esta tarea y se actualiza cada día. Lo que sigue es para decidir cambios nuevos.

1. Medir en detalle: \`node tools/evaluate-formula/data.mjs <carpeta>\` y \`node tools/evaluate-formula/measure.mjs <carpeta>\` (solo la clave pública; la salida lleva nombres: no publicarla).
2. Simular en una copia del dashboard (\`tools/evaluate-formula/README.md\`): quitar, agregar o cambiar el peso de cada criterio y dato; margen de error del orden.
3. Aplicar la [regla de evidencia](https://github.com/${repo}/blob/main/tools/evaluate-formula/README.md#3-decidir-si-algo-cambia-la-regla-de-evidencia): un dato o criterio solo cambia si la señal se repite, aparece en los dos clubes, tiene un mecanismo creíble y no se explica al revés. Lo que no pasa queda como pista.
4. Proponer al dueño los cambios con sus efectos. **Nada se cambia sin su aprobación.**
5. Antes de cerrar, escribir aquí qué se decidió y por qué, sin nombres de jugadores.

## Temas en revisión periódica

Revisar cada criterio y dato. Comparar rendimiento, repetición de señales y estabilidad antes de proponer cambios.
Las propuestas las decide el dueño. Consultar el [historial de decisiones y mediciones](https://github.com/${repo}/blob/main/docs/decision-log.md) para contrastar los resultados.

${REVIEW_TOPICS.map(({ title, question, review }) => `- [ ] **${title}:** ${question}${review ? ` ${review}` : ''}`).join('\n')}`;
  if (dry) {
    console.log(`[prueba] abriría: ${prefix}${n} partidos`);
    continue;
  }
  const url = gh('issue', 'create', '--repo', repo, '--title', `${prefix}${n} partidos`, '--label', 'fórmula', '--body', body).trim();
  console.log(url);
  tasks.set(c.club_id, { number: Number(url.match(/\d+$/)[0]), open: true });
}

// Las tareas ya están abiertas: si la medición falla, el workflow queda en rojo y no se pierde el aviso.
const capture = await fetchCapture();
const status = reviewStatus(analyzeReview(capture));
const api = {
  comments: (number) => JSON.parse(gh('api', `repos/${repo}/issues/${number}/comments`, '--paginate', '--slurp')).flat(),
  create: (number, body) => gh('api', `repos/${repo}/issues/${number}/comments`, '-f', `body=${body}`),
  update: (id, body) => gh('api', '-X', 'PATCH', `repos/${repo}/issues/comments/${id}`, '-f', `body=${body}`),
};
for (const c of clubs) {
  const task = tasks.get(c.club_id);
  if (!task || !status.clubs.some(({ id, total }) => id === c.club_id && total)) continue;
  const done = publishResult({ task, status, clubId: c.club_id, owner: repo.split('/')[0], api, check: (text) => assertNoPlayers(text, capture.pms), dry });
  console.log(`${c.name} · tarea ${task.number}: ${done.join(', ') || 'sin novedades'}`);
}
