// Publica el resultado de la revisión en su tarea. Sin red propia: recibe `api`, así se prueba sin GitHub.
import { clubAlerts, statusText } from '../../tools/evaluate-formula/status.mjs';

const BOT = 'github-actions[bot]';
export const RESULT_MARK = '<!-- formula-review-result -->';
const alertMark = (key) => `<!-- formula-review-alert:${Buffer.from(key).toString('base64url')} -->`;

/**
 * Con la tarea abierta, un solo comentario con el resultado, que se edita cuando cambia. Las alertas van en
 * un comentario nuevo que menciona al dueño, porque editar no avisa a nadie: una vez por alerta y tarea,
 * también si la tarea ya se cerró. Solo cuentan los comentarios del propio workflow.
 */
export function publishResult({ task, status, clubId, owner, api, check, dry = false }) {
  const own = api.comments(task.number).filter(({ user }) => user?.login === BOT);
  const done = [];
  const alerts = clubAlerts(status, clubId).filter(({ key }) => !own.some(({ body }) => body.includes(alertMark(key))));
  const result = check(`${RESULT_MARK}\n${statusText(status, clubId)}`);
  const notice =
    alerts.length &&
    check(
      `${alerts.map(({ key }) => alertMark(key)).join('\n')}\n@${owner} la revisión de la fórmula encontró algo que conviene mirar:\n\n${alerts.map(({ text }) => `- ${text}`).join('\n')}\n\nLa fórmula no cambia sola.`,
    );
  if (task.open) {
    const previous = own.find(({ body }) => body.startsWith(RESULT_MARK));
    // GitHub puede guardar los saltos de línea como \r\n.
    const changed = previous?.body.replaceAll('\r\n', '\n').trim() !== result.trim();
    if (changed) {
      if (dry) console.log(`\n${result}\n`);
      else if (previous) api.update(previous.id, result);
      else api.create(task.number, result);
      done.push(previous ? 'resultado actualizado' : 'resultado publicado');
    }
  }
  if (notice) {
    if (dry) console.log(`\n${notice}\n`);
    else api.create(task.number, notice);
    done.push(`${alerts.length} alerta(s) avisada(s)`);
  }
  return dry ? done.map((text) => `[prueba] ${text}`) : done;
}
