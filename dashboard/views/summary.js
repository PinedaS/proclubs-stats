// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { $, el, OUTCOME, TYPE_LABEL } from '../ui.js?v=__V__';

const date = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' });

function balance(games) {
  return ['win', 'draw', 'loss'].map((key) => games.filter((game) => game.outcome === key).length + ' ' + OUTCOME[key].letter).join(' · ');
}

// Se reutiliza la consulta de la cabecera. Solo se construye la lista al abrirla.
export function setupSummary() {
  const panel = $('#recent-summary');
  const body = $('#recent-games');
  let games;
  function draw() {
    if (!panel.open) return;
    if (!games?.length) {
      body.textContent = games == null ? 'No se pudieron consultar los resultados.' : 'Todavía no hay partidos guardados.';
      return;
    }
    const latest = games.slice(0, 5);
    const previous = games.slice(5, 10);
    body.replaceChildren(
      el('p', {}, 'Todos los tipos de partido, sin filtros. El marcador del club aparece primero.'),
      el('strong', {}, 'Más recientes · ' + balance(latest)),
      previous.length === 5 ? el('p', {}, 'Cinco anteriores · ' + balance(previous)) : null,
      el(
        'ul',
        {},
        latest.map((game) =>
          el(
            'li',
            {},
            el('span', {}, game.opponent_name || 'Rival sin identificar', el('small', {}, date.format(new Date(game.played_at)) + ' · ' + (TYPE_LABEL[game.match_type] ?? 'Partido'))),
            el('strong', {}, (OUTCOME[game.outcome]?.label ?? 'Resultado') + ' ' + (game.goals_for ?? '—') + '–' + (game.goals_against ?? '—')),
          ),
        ),
      ),
    );
  }
  panel.addEventListener('toggle', draw);
  return {
    reset() {
      panel.open = false;
      panel.hidden = true;
      games = undefined;
      body.replaceChildren();
      $('#club-kpis').replaceChildren();
      $('#club-glance').hidden = true;
      $('#recon-alert').hidden = true;
      $('#summary-quality').textContent = 'Consultando los registros…';
    },
    update(recent) {
      games = recent;
      panel.hidden = false;
      draw();
    },
  };
}

export function showCoverage(rows) {
  updateAlert(rows);

  const output = $('#summary-quality');
  if (!rows?.length) {
    output.textContent = rows == null ? 'No se pudo consultar la comparación con EA.' : 'Todavía no hay registros para comparar con EA.';
    return;
  }
  const count = (status) => rows.filter((row) => row.status === status).length;
  const ok = count('ok');
  const missing = count('faltan');
  const extra = count('extra');
  const unknown = rows.length - ok - missing - extra;
  output.textContent = [
    'Registros por jugador frente a EA',
    'Coinciden (' + ok + ')',
    missing && 'Posibles faltantes (' + missing + ')',
    extra && 'Más datos guardados (' + extra + ')',
    unknown && 'Sin comparar (' + unknown + ')',
  ]
    .filter(Boolean)
    .join(' · ');
}

function updateAlert(rows) {
  const missing = (rows ?? []).filter((r) => r.status === 'faltan');
  const link = $('#recon-alert');
  if (!missing.length) {
    link.hidden = true;
    return;
  }
  link.hidden = false;
  link.replaceChildren(el('span', { class: 'icon', 'aria-hidden': 'true' }, '⚠'), el('span', {}, `Posibles datos sin guardar · ${missing.length} jugador${missing.length === 1 ? '' : 'es'}`));
  link.title = 'EA contó más partidos, goles o asistencias de los que guardamos. Consulta la verificación.';
}

export function recentForm(recent) {
  return el(
    'div',
    {
      class: 'form-chips',
      role: 'img',
      'aria-label': `Últimos resultados: ${(recent ?? [])
        .slice(0, 5)
        .map((m) => OUTCOME[m.outcome]?.label ?? '—')
        .join(', ')}`,
    },
    recent?.length
      ? [...recent.slice(0, 5)].reverse().map((m) =>
          el(
            'span',
            {
              class: `result ${m.outcome}`,
              title: `${OUTCOME[m.outcome]?.label ?? ''} ${m.goals_for}–${m.goals_against}${m.opponent_name ? ` vs. ${m.opponent_name}` : ''} · ${date.format(new Date(m.played_at))}`,
            },
            OUTCOME[m.outcome]?.letter ?? '?',
          ),
        )
      : el('span', { class: 'muted' }, '—'),
  );
}
