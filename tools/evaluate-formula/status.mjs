// Resumen público de la revisión: qué pasó con cada cambio de la fórmula y qué alertas hay.
// Lo publica .github/scripts/formula-review.mjs en la tarea de cada club. No lleva nombres de jugadores.
import { POS_LABEL } from '../../dashboard/calc.js';
import { REVIEW_DAMAGE_FALL, REVIEW_DAMAGE_MATCHES, REVIEW_DAMAGE_T, REVIEW_EVERY_MATCHES, REVIEW_TOPICS } from './topics.mjs';

const METRICS = { rating: 'la calificación', points: 'los puntos' };
const metricNames = (keys) => keys.map((key) => METRICS[key]).join(' y ');

/** Estado de un cambio en un club: 'pending', 'unknown', 'fall', 'worse', 'better' o 'same'. */
export function changeState({ left, damage }) {
  if (left > 0) return { state: 'pending', left };
  if (!damage) return { state: 'unknown' };
  const { positions, repeatedFalls, forecast } = damage;
  if (repeatedFalls.length) return { state: 'fall', positions: repeatedFalls };
  const metrics = (test) => Object.keys(METRICS).filter((key) => test(forecast[key]));
  const worse = metrics(({ worsens }) => worsens);
  if (worse.length) return { state: 'worse', metrics: worse };
  // Con una sola persona por posición no hay margen de error: una caída no se puede juzgar.
  const judged = Object.keys(POS_LABEL).some((position) => positions.every((block) => block[position].se != null));
  if (!judged || !metrics(({ n }) => n > 1).length) return { state: 'unknown' };
  const better = metrics(({ mean, t }) => mean < 0 && t <= -REVIEW_DAMAGE_T);
  return better.length ? { state: 'better', metrics: better } : { state: 'same' };
}

function stateText(result) {
  switch (result.state) {
    case 'pending':
      return `Faltan ${result.left} partido${result.left === 1 ? '' : 's'}`;
    case 'fall':
      return `⚠ Baja el puntaje de ${result.positions.map((position) => POS_LABEL[position]).join(', ')}`;
    case 'worse':
      return `Predice peor ${metricNames(result.metrics)}`;
    case 'better':
      return `Sin daños. Predice mejor ${metricNames(result.metrics)}`;
    case 'same':
      return 'Sin daños. Predice igual';
    default:
      return 'Sin datos suficientes';
  }
}

/** Une los clubes: la regla de daños pide una caída en cualquiera o peor predicción en todos. */
export function reviewStatus(review) {
  const clubs = review.clubs.map(({ id, name, total, published, signals }) => ({
    id,
    name,
    total,
    changes: published.map((change) => ({ ...change, ...changeState(change) })),
    signals: signals.items.filter(({ alert }) => alert).map(({ id: topic, alert }) => ({ topic, title: REVIEW_TOPICS.find((t) => t.id === topic)?.title ?? topic, alert })),
  }));
  const changes = (clubs[0]?.changes ?? []).map(({ label, version }, i) => {
    const states = clubs.map((club) => club.changes[i]);
    const falls = states.flatMap(({ state, positions }, k) => (state === 'fall' ? [`baja el puntaje de ${positions.map((position) => POS_LABEL[position]).join(', ')} en ${clubs[k].name}`] : []));
    const worse = clubs.length > 1 ? Object.keys(METRICS).filter((key) => states.every(({ damage }) => damage?.forecast[key].worsens)) : [];
    return { label, version, states, alerts: [...falls, ...(worse.length ? [`predice peor ${metricNames(worse)} en todos los clubes`] : [])] };
  });
  return { clubs, changes };
}

/** Alertas que ve un club: las de los cambios publicados y las señales de sus propios datos. */
export function clubAlerts(status, clubId) {
  return [
    ...status.changes.flatMap(({ label, version, alerts }) => alerts.map((text) => ({ key: `${version} ${label}: ${text}`, text: `**${label} (${version}):** ${text}.` }))),
    ...status.clubs.find(({ id }) => id === clubId).signals.map(({ topic, title, alert }) => ({ key: `${topic}: ${alert}`, text: `**${title}:** ${alert}` })),
  ];
}

export function statusText(status, clubId) {
  const club = status.clubs.find(({ id }) => id === clubId);
  const alerts = clubAlerts(status, clubId);
  const cells = status.changes.flatMap(({ states }) => states);
  const count = (state) => cells.filter((cell) => cell.state === state).length;
  const judged = cells.length - count('pending') - count('unknown');
  return `## Resultado automático

**${alerts.length ? `⚠ ${alerts.length} alerta${alerts.length === 1 ? '' : 's'}` : 'Sin alertas'}.** Medido con ${club.total} partidos de este club. Hay resultado en ${judged} de ${cells.length} comprobaciones; en las que se pudieron medir, predice mejor en ${count('better')} y peor en ${count('worse')}.

| Cambio | ${status.clubs.map(({ name }) => name).join(' | ')} |
|---|${status.clubs.map(() => '---').join('|')}|
${status.changes.map(({ label, version, states }) => `| ${label} (${version}) | ${states.map(stateText).join(' | ')} |`).join('\n')}

### Alertas

${alerts.length ? alerts.map(({ text }) => `- ${text}`).join('\n') : 'Ninguna.'}

<details><summary>Cómo leerlo</summary>

- Cada cambio se compara con la fórmula sin ese cambio, en los ${REVIEW_DAMAGE_MATCHES} partidos siguientes a su publicación, en dos bloques de ${REVIEW_EVERY_MATCHES}.
- **Baja el puntaje:** en los dos bloques, el puntaje medio de una posición cae al menos ${REVIEW_DAMAGE_FALL} punto y más de ${REVIEW_DAMAGE_T} errores típicos.
- **Predice mejor o peor:** cambia con claridad el error al anticipar la calificación o los puntos. En un solo club se vigila; en todos es una alerta.
- **Predice igual:** no se nota diferencia. Con tan pocos jugadores, una diferencia pequeña no se detecta.
- Una alerta pide revisar. La fórmula solo cambia con la aprobación del dueño.

</details>`;
}

/** El repo es público: si el texto llevara el nombre de alguien, no se publica. */
export function assertNoPlayers(text, pms) {
  const names = new Set(pms.flatMap(({ person_name, playername }) => [person_name, playername]).filter((name) => name?.trim().length > 2));
  const lower = text.toLowerCase();
  if ([...names].some((name) => lower.includes(name.trim().toLowerCase()))) throw new Error('El resumen contiene el nombre de un jugador: no se publica.');
  return text;
}
