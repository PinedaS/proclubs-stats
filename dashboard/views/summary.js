// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { $, el, fmtNum, OUTCOME, resultBadge, svg, TYPE_LABEL } from '../ui.js?v=__V__';
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { clubLevelWeek, fmtSigned, streakText } from '../calc.js?v=__V__';

const date = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short' });
const message = (text) => el('p', { class: 'muted' }, text);

export function resetClubSummary() {
  $('#club-panel-season-title').textContent = 'Temporada';
  $('#club-league-count').textContent = '';
  $('#club-panel-season').replaceChildren(message('Consultando la temporada…'));
  $('#club-level').replaceChildren(message('Consultando el nivel…'));
  $('#recent-games').replaceChildren(message('Consultando los partidos…'));
  $('#club-mobile-status').hidden = true;
  $('#club-glance').hidden = true;
  $('#recon-alert').hidden = true;
  $('#summary-quality').textContent = 'Consultando la comparación con EA…';
}

function renderSeason(season, snapshot) {
  $('#club-panel-season-title').textContent = season ? `Temporada ${season.season_no}` : 'Temporada';
  const games = snapshot?.season_games;
  $('#club-league-count').textContent = games == null ? '' : `${fmtNum(games)} partido${Number(games) === 1 ? '' : 's'} de liga`;
  const body = $('#club-panel-season');
  const end = season?.expected_end_at ? message(`termina ~${shortDate.format(new Date(season.expected_end_at))}`) : null;
  if (!snapshot) {
    const text = season ? 'Todavía no hay datos de EA para esta temporada.' : 'No hay una temporada en curso registrada.';
    body.replaceChildren(...[message(text), end].filter(Boolean));
    return;
  }

  const results = [
    { count: snapshot.season_wins, label: 'Ganados', outcome: 'win' },
    { count: snapshot.season_draws, label: 'Empates', outcome: 'draw' },
    { count: snapshot.season_losses, label: 'Perdidos', outcome: 'loss' },
  ];
  const complete = results.every(({ count }) => count != null);
  const total = complete ? results.reduce((sum, { count }) => sum + Number(count), 0) : 0;
  const balance = el(
    'dl',
    { class: 'club-balance' },
    results.map(({ count, label }) => el('div', {}, el('dt', {}, label), el('dd', {}, fmtNum(count)))),
  );
  const bar =
    total > 0
      ? el(
          'div',
          { class: 'club-balance-bar', 'aria-hidden': 'true' },
          results.map(({ count, outcome }) => el('span', { class: outcome, style: `flex-grow: ${Number(count)}` })),
        )
      : null;
  const goals = snapshot.season_goals;
  const against = snapshot.season_goals_against;
  const diff = goals != null && against != null ? ` (${fmtSigned(goals - against)})` : '';
  const goalLine = goals != null || against != null ? el('p', {}, `Goles: ${fmtNum(goals)} a favor, ${fmtNum(against)} en contra${diff}`) : null;
  const missing = games == null || !complete || goals == null || against == null ? message('Faltan datos de EA para esta temporada.') : null;
  body.replaceChildren(...[balance, bar, goalLine, missing, end].filter(Boolean));
}

function renderLevel(snapshots) {
  const { last, change } = clubLevelWeek(snapshots);
  const body = $('#club-level');
  if (!last) {
    body.replaceChildren(message('Todavía no hay registros de nivel.'));
    return;
  }
  const value = el('strong', { class: 'club-level-value' }, fmtNum(last.value));
  if (!change) {
    body.replaceChildren(value);
    return;
  }

  const { delta, since, from, points } = change;
  const period = since == null ? 'en 7 días' : `desde ${date.format(new Date(since))}`;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const duration = last.at - from;
  const coords = points.map(({ at, value }) => [duration ? 4 + (112 * (at - from)) / duration : 116, range ? 30 - (24 * (value - min)) / range : 18]);
  const records = points.length === 1 ? `Un registro de ${fmtNum(min)}` : `${points.length} registros entre ${fmtNum(min)} y ${fmtNum(min + range)}`;
  const description = `Nivel del club ${period}. ${records}.`;
  const chart = svg('svg', { class: 'club-level-chart', viewBox: '0 0 120 36', role: 'img', 'aria-label': description });
  chart.append(
    svg('polyline', { points: coords.map((point) => point.join(',')).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }),
    ...coords.map(([cx, cy]) => svg('circle', { cx, cy, r: 2, fill: 'currentColor' })),
  );
  body.replaceChildren(el('div', {}, value, el('p', { class: 'muted' }, `${fmtSigned(delta)} ${period}`)), chart);
}

function renderRecent(recent) {
  const body = $('#recent-games');
  if (!recent?.length) {
    body.replaceChildren(message(recent == null ? 'No se pudieron consultar los partidos.' : 'Todavía no hay partidos guardados.'));
    return;
  }
  body.replaceChildren(
    el(
      'ul',
      { class: 'club-recent-list', role: 'list', 'aria-label': 'El marcador del club aparece primero' },
      recent.slice(0, 3).map((game) => {
        const type = game.match_type === 'leagueMatch' ? '' : (TYPE_LABEL[game.match_type] ?? '');
        return el(
          'li',
          {},
          resultBadge(game.outcome),
          el('div', {}, el('strong', {}, game.opponent_name || 'Rival sin identificar'), el('small', { class: 'muted' }, [date.format(new Date(game.played_at)), type].filter(Boolean).join(' · '))),
          el('strong', { class: 'club-score' }, `${game.goals_for ?? '—'}–${game.goals_against ?? '—'}`),
        );
      }),
    ),
  );
}

export function renderClubSummary(season, snapshot, snapshots, recent, division) {
  renderSeason(season, snapshot);
  renderLevel(snapshots);
  renderRecent(recent);
  const status = $('#club-mobile-status');
  const streak = streakText(recent ?? []);
  status.replaceChildren(...[division ? el('div', {}, el('h2', {}, 'División'), division) : null, streak ? el('div', {}, el('h2', {}, 'Racha'), streak) : null].filter(Boolean));
  status.hidden = !status.childElementCount;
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
  const results = recent.slice(0, 5).reverse();
  const labels = results.map((m) => OUTCOME[m.outcome]?.label ?? 'Sin resultado');
  const streak = streakText(recent);
  return el(
    'div',
    { class: 'form-chips', role: 'img', 'aria-label': `Últimos resultados: ${labels.join(', ')}. ${streak}.`, title: streak },
    results.map((m) =>
      Object.assign(resultBadge(m.outcome), {
        title: `${OUTCOME[m.outcome]?.label ?? 'Sin resultado'} ${m.goals_for ?? '—'}–${m.goals_against ?? '—'}${m.opponent_name ? ` vs. ${m.opponent_name}` : ''} · ${date.format(new Date(m.played_at))}`,
      }),
    ),
  );
}
