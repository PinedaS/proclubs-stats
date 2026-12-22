// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import * as api from '../api.js?v=__V__';
import {
  shortDay,
  shortTime,
  archetypeName,
  archetypeTitle,
  coverage,
  divisionTitle,
  fmtSigned,
  gameDivision,
  levelWithGap,
  niceRange,
  opponentSnapshot,
  platformLabel,
  playerTimeFlags,
  POS_LABEL,
  skillGap,
  // @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
} from '../calc.js?v=__V__';
import {
  $,
  TYPE_LABEL,
  OUTCOME,
  el,
  svg,
  posBadge,
  divisionIcon,
  resultBadge,
  emptyRow,
  onActivate,
  timeBadges,
  spinner,
  tile,
  svgText,
  svgTitle,
  widthOf,
  fmtDate,
  fmtNum,
  fmtPct,
  // @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
} from '../ui.js?v=__V__';

// ---------------------------------------------------------------------------
// Partidos
// ---------------------------------------------------------------------------

/**
 * @param {object} deps
 * @param {{requestId: number, clubId: any, clubs: any[], timeline: any[], oppSnaps: any[], matchById: Map<any, any>, linkedMatch: string | null, showExp: boolean}} deps.state
 * @param {(personId: any) => void} deps.openPerson
 * @param {(name: string, sub?: string) => HTMLElement} deps.playerCell
 * @param {(options: any) => HTMLElement} deps.pieceShareButton
 * @param {(box: HTMLElement, draw: () => void) => boolean} deps.measureSection
 */
export function initMatchesView({ state, openPerson, playerCell, pieceShareButton, measureSection }) {
  /** Etiqueta "Parcial": el dato falta en algunos partidos porque empezamos a guardarlo después. */
  const partialBadge = (cov) => (cov?.partial ? el('span', { class: 'badge partial', title: `Disponible en ${cov.have} de ${cov.total} partidos.` }, 'Parcial') : null);

  const MATCHES_PAGE = 20;
  /** Nivel del rival y su diferencia con el nuestro en ese partido. */
  const rivalLevel = (m) => levelWithGap(m.opponent_skill_rating, skillGap(m), m.club_skill_approx);

  /** Fila "Ver más" de Partidos: muestra los siguientes MATCHES_PAGE partidos ocultos. */
  function moreMatchesRow(body, cols) {
    const left = () => [...body.querySelectorAll(':scope > tr.clickable[hidden]')];
    if (!left().length) return null;
    const row = el(
      'tr',
      { class: 'more-row' },
      el(
        'td',
        { colspan: String(cols) },
        el(
          'button',
          {
            type: 'button',
            class: 'link-btn',
            onclick: () => {
              left()
                .slice(0, MATCHES_PAGE)
                .forEach((r) => {
                  r.hidden = false;
                });
              const n = left().length;
              if (n) row.querySelector('button').textContent = `Ver ${Math.min(n, MATCHES_PAGE)} más (quedan ${n})`;
              else row.remove();
            },
          },
          `Ver ${Math.min(left().length, MATCHES_PAGE)} más (quedan ${left().length})`,
        ),
      ),
    );
    return row;
  }

  async function renderMatches(filters, requestId) {
    const any = filters.types.length > 0;
    const [matches, appearances, oppSnaps] = await Promise.all([
      any ? api.getMatches(filters) : [],
      any ? api.getMatchAppearances(filters) : [],
      api.getOpponentSnapshots(state.clubId).catch(() => []),
    ]);
    // Lo común del partido (humanos, abandono, división) viene repetido en cada actuación.
    const flags = new Map(appearances.map((r) => [r.match_id, r]));
    // Un enlace puede pedir un partido más viejo que los de la lista.
    if (state.linkedMatch && filters.types.length && !matches.some((m) => m.match_id === state.linkedMatch)) matches.push(...(await api.getMatches(filters, state.linkedMatch).catch(() => [])));
    if (requestId !== state.requestId) return;
    const shown = filters.excludeIncomplete ? matches.filter((m) => !flags.get(m.match_id)?.incomplete) : matches;
    const tflags = playerTimeFlags(shown.flatMap((m) => (m.player_match_stats ?? []).map((t) => ({ ...t, match_id: m.match_id }))));
    state.oppSnaps = oppSnaps;
    state.matchById = new Map(shown.map((m) => [m.match_id, m]));
    renderRivalScatter(shown, flags);
    renderRepeatRivals($('#rivals-repeat'), shown, flags);
    // Goleadores y MVP de cada partido, para verlos sin abrirlo.
    const byMatch = new Map();
    for (const h of appearances) {
      if (!byMatch.has(h.match_id)) byMatch.set(h.match_id, { scorers: new Map(), mvp: [], humanGoals: 0, players: [] });
      const e = byMatch.get(h.match_id);
      if (h.goals > 0) e.scorers.set(h.person_name, (e.scorers.get(h.person_name) ?? 0) + h.goals);
      if (h.is_mom) e.mvp.push(h.person_name);
      e.humanGoals += h.goals ?? 0;
      e.players.push(h);
    }
    const highlights = (m, incomplete) => {
      const e = byMatch.get(m.match_id);
      if (!e) return null;
      const goals = [...e.scorers].map(([n, g]) => (g > 1 ? `${n} (${g})` : n)).join(', ');
      // Goles de la IA = marcador del equipo menos los goles de los jugadores humanos.
      // En un abandono el marcador lo asigna EA (p. ej. 0-3), así que no se calcula.
      const ai = incomplete ? 0 : m.goals_for - e.humanGoals;
      // Quién entró desde la banca o salió antes (etiquetas; no cambia ningún número).
      const moves = e.players.map((p) => [p.person_name, tflags.get(`${m.match_id}|${p.player_id}`)]).filter(([, f]) => f);
      return el(
        'div',
        { class: 'match-hl muted small' },
        goals ? el('span', {}, el('span', { class: 'hl-tag' }, 'Goles'), ` ${goals}`) : null,
        ai > 0
          ? el(
              'span',
              { title: 'Goles de los jugadores controlados por la IA de nuestro equipo (marcador menos goles de los jugadores humanos)' },
              el('span', { class: 'hl-tag' }, 'IA'),
              ` ${ai} gol${ai === 1 ? '' : 'es'}`,
            )
          : null,
        e.mvp.length ? el('span', {}, el('span', { class: 'hl-tag mvp' }, '★ MVP'), ` ${e.mvp.join(', ')}`) : null,
        moves.map(([name, f]) => el('span', { class: 'hl-move' }, `${name} `, timeBadges(f))),
      );
    };
    // Datos que empezamos a guardar más tarde: etiqueta "Parcial" o, si faltan en más
    // de la mitad de los partidos, la columna no se muestra (sigue en la base).
    const covSkill = coverage(shown, (m) => m.opponent_skill_rating);
    const covDiv = coverage(shown, (m) => flags.get(m.match_id)?.club_division);
    // División del rival: se guarda desde el 2026-11-16 (migración 019), solo en partidos nuevos.
    const covOppDiv = coverage(shown, (m) => m.opponent_division);
    const cols = [
      'Fecha',
      'Tipo',
      'Rival',
      covSkill.show && ['Nivel del rival', covSkill],
      covOppDiv.show && ['División del rival', covOppDiv],
      covDiv.show && ['División del club', covDiv],
      'Jugadores del club',
      'Marcador',
      'Resultado',
    ].filter(Boolean);
    const body = el('tbody');
    if (!shown.length) body.append(emptyRow(cols.length, 'Sin partidos para estos filtros.'));
    // Se ven los últimos MATCHES_PAGE; el resto con "Ver más".
    let idx = 0;
    let openLinked = null;
    for (const m of shown) {
      const f = flags.get(m.match_id);
      const linked = m.match_id === state.linkedMatch;
      const row = el(
        'tr',
        { class: 'clickable', 'aria-expanded': 'false', hidden: idx++ >= MATCHES_PAGE && !linked ? true : null },
        // Fecha en dos líneas (día y hora); en el celular también lleva el tipo, porque esa columna se oculta.
        el(
          'td',
          { class: 'left date-cell' },
          el('span', {}, shortDay(m.played_at)),
          el('span', { class: 'muted small' }, shortTime(m.played_at)),
          el('span', { class: 'badge m-only' }, TYPE_LABEL[m.match_type] ?? 'Tipo de partido sin identificar'),
        ),
        el('td', { class: 'left m-hide' }, el('span', { class: 'badge' }, TYPE_LABEL[m.match_type] ?? 'Tipo de partido sin identificar')),
        el(
          'td',
          { class: 'left' },
          m.opponent_name ?? '—',
          f?.incomplete
            ? [' ', el('span', { class: 'badge warn', title: 'EA registró una victoria por abandono o nadie del club jugó al menos el 90 % del tiempo. Se muestra el marcador de EA.' }, 'Abandonado')]
            : null,
          highlights(m, f?.incomplete),
        ),
        covSkill.show ? el('td', { class: 'm-hide' }, rivalLevel(m)) : null,
        covOppDiv.show
          ? el(
              'td',
              { class: 'm-hide', title: m.opponent_division != null ? `División del rival al jugar. ${divisionTitle(m.opponent_division)}` : 'División del rival sin confirmar para este partido.' },
              m.opponent_division != null ? el('span', { class: 'div-value' }, divisionIcon(m.opponent_division), gameDivision(m.opponent_division)) : '—',
            )
          : null,
        covDiv.show
          ? el(
              'td',
              { class: 'm-hide', title: f?.club_division != null ? `División del club ese día. ${divisionTitle(f.club_division)}` : 'Sin dato de división' },
              f?.club_division != null ? el('span', { class: 'div-value' }, divisionIcon(f.club_division), gameDivision(f.club_division)) : '—',
            )
          : null,
        el('td', { class: 'm-hide', title: 'Jugadores del club en cancha' }, fmtNum(f?.team_size)),
        // Marcador tal cual EA (en un abandono es el que asigna EA; la etiqueta "Abandonado" lo avisa).
        el('td', { class: 'score-cell' }, el('strong', {}, `${m.goals_for} – ${m.goals_against}`), el('span', { class: 'm-only' }, resultBadge(m.outcome, m.winner_by_dnf))),
        el('td', { class: 'm-hide' }, resultBadge(m.outcome, m.winner_by_dnf)),
      );
      const toggle = () => toggleMatchPlayers(row, m.match_id, cols.length, f);
      Object.entries(onActivate(toggle)).forEach(([k, v]) => (k.startsWith('on') ? row.addEventListener(k.slice(2), v) : row.setAttribute(k, v)));
      body.append(row);
      if (linked) openLinked = toggle;
    }
    state.linkedMatch = null;
    // En el celular se ocultan las columnas secundarias (m-hide): quedan fecha, rival, marcador y resultado.
    const mobileHidden = new Set(['Tipo', 'Nivel del rival', 'División del rival', 'División del club', 'Jugadores del club', 'Resultado']);
    {
      const more = moreMatchesRow(body, cols.length);
      if (more) body.append(more);
    }
    $('#matches-table').replaceChildren(
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          cols.map((h, i) =>
            Array.isArray(h)
              ? el('th', { scope: 'col', class: mobileHidden.has(/** @type {any} */ (h[0])) ? 'm-hide' : null }, h[0], partialBadge(/** @type {any} */ (h[1])))
              : el('th', { scope: 'col', class: [i < 3 ? 'left' : '', mobileHidden.has(h) ? 'm-hide' : ''].join(' ').trim() || null }, h),
          ),
        ),
      ),
      body,
    );
    openLinked?.();
  }

  /**
   * Rivales enfrentados 2+ veces. Se agrupan por el ID del
   * club rival (el nombre puede cambiar). Cada uno se despliega con sus partidos y con el
   * rendimiento de cada jugador contra ese rival frente a su promedio en el rango.
   */
  function renderRepeatRivals(box, matches, flags) {
    const groups = new Map();
    for (const m of matches) {
      const k = m.opponent_club_id ?? `n:${m.opponent_name}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(m);
    }
    const reps = [...groups.values()]
      .filter((a) => a.length >= 2)
      .map((a) => a.sort((x, y) => x.played_at.localeCompare(y.played_at)))
      .sort((a, b) => b.length - a.length || b.at(-1).played_at.localeCompare(a.at(-1).played_at));
    if (!reps.length) {
      box.replaceChildren(el('p', { class: 'muted small', style: 'padding: 0 18px 18px' }, 'Todavía no enfrentamos a ningún rival 2 veces o más con estos filtros.'));
      return;
    }
    // Promedio general de cada persona en el rango (para comparar contra este rival).
    const general = new Map();
    for (const t of state.timeline) {
      const g = general.get(t.person_id) ?? { r: 0, n: 0 };
      if (t.rating != null) {
        g.r += Number(t.rating);
        g.n++;
      }
      general.set(t.person_id, g);
    }
    const count = (list, o) => list.filter((m) => m.outcome === o).length;
    box.replaceChildren(
      ...reps.map((list) => {
        const last = list.at(-1);
        const gf = list.reduce((a, m) => a + m.goals_for, 0),
          ga = list.reduce((a, m) => a + m.goals_against, 0);
        const names = [...new Set(list.map((m) => m.opponent_name).filter(Boolean))];
        const ids = new Set(list.map((m) => m.match_id));
        // Partidos contra este rival.
        const matchRows = el(
          'table',
          { class: 'data rival-matches' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              ['Fecha', 'Tipo', 'Marcador', 'Resultado', 'Nivel del rival', 'Jugadores humanos (club / rival)', 'División del club'].map((h, i) =>
                el('th', { scope: 'col', class: [i < 2 ? 'left' : '', i >= 4 ? 'm-hide' : ''].join(' ').trim() || null }, h),
              ),
            ),
          ),
          el(
            'tbody',
            {},
            list.map((m) => {
              const f = flags.get(m.match_id);
              return el(
                'tr',
                {},
                el('td', { class: 'left' }, fmtDate(m.played_at, true)),
                el('td', { class: 'left' }, el('span', { class: 'badge' }, TYPE_LABEL[m.match_type] ?? 'Tipo de partido sin identificar')),
                el('td', {}, el('strong', {}, `${m.goals_for} – ${m.goals_against}`), f?.incomplete ? [' ', el('span', { class: 'badge warn' }, 'Abandonado')] : null),
                el('td', {}, resultBadge(m.outcome, m.winner_by_dnf)),
                el('td', { class: 'm-hide' }, rivalLevel(m)),
                el('td', { class: 'm-hide' }, `${f?.team_size ?? '—'} / ${m.opponent_humans ?? '—'}`),
                el('td', { class: 'm-hide' }, f?.club_division != null ? gameDivision(f.club_division) : '—'),
              );
            }),
          ),
        );
        // Jugadores contra este rival.
        const per = new Map();
        for (const t of state.timeline) {
          if (!ids.has(t.match_id)) continue;
          const p = per.get(t.person_id) ?? { name: t.person_name, ids: new Set(), r: 0, rn: 0, ga: 0, mom: 0 };
          p.ids.add(t.match_id);
          if (t.rating != null) {
            p.r += Number(t.rating);
            p.rn++;
          }
          p.ga += Number(t.goals ?? 0) + Number(t.assists ?? 0);
          if (t.is_mom) p.mom++;
          per.set(t.person_id, p);
        }
        const playerRows = [...per]
          .sort((a, b) => b[1].ids.size - a[1].ids.size || b[1].r / (b[1].rn || 1) - a[1].r / (a[1].rn || 1))
          .map(([id, p]) => {
            const avg = p.rn ? p.r / p.rn : null;
            const g = general.get(id);
            const gen = g?.n ? g.r / g.n : null;
            const d = avg != null && gen != null ? avg - gen : null;
            return el(
              'tr',
              { class: 'clickable', ...onActivate(() => openPerson(id)) },
              el('td', { class: 'left' }, playerCell(p.name)),
              el('td', {}, fmtNum(p.ids.size)),
              el('td', {}, fmtNum(avg, 2)),
              el(
                'td',
                {
                  class: d == null ? 'muted' : d > 0.05 ? 'delta-up' : d < -0.05 ? 'delta-down' : null,
                  title: gen != null ? `Su calificación media en todos los partidos del rango: ${fmtNum(gen, 2)}` : null,
                },
                d == null ? '—' : `${d > 0 ? '+' : ''}${fmtNum(d, 2)}`,
              ),
              el('td', {}, fmtNum(p.ga)),
              el('td', {}, fmtNum(p.mom)),
            );
          });
        const playersTable = el(
          'table',
          { class: 'data' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              ['Jugador', 'PJ', 'Calif.', 'Diferencia frente a su calificación media', 'G+A', 'MVP'].map((h, i) =>
                el(
                  'th',
                  {
                    scope: 'col',
                    class: i === 0 ? 'left' : null,
                    title: h === 'Diferencia frente a su calificación media' ? 'Su calificación contra este rival menos su calificación media en todos los partidos del rango' : null,
                  },
                  h,
                ),
              ),
            ),
          ),
          el('tbody', {}, playerRows),
        );
        return el(
          'details',
          { class: 'rival-item' },
          el(
            'summary',
            {},
            el('span', { class: 'rival-name' }, names.join(' / ') || '—'),
            el(
              'span',
              { class: 'rival-record' },
              `${list.length} PJ · `,
              el('span', { class: 'rec-w' }, `${count(list, 'win')} V`),
              ' ',
              el('span', { class: 'rec-d' }, `${count(list, 'draw')} E`),
              ' ',
              el('span', { class: 'rec-l' }, `${count(list, 'loss')} D`),
              ` · goles ${gf}–${ga}`,
            ),
            el('span', { class: 'muted small' }, `último: ${fmtDate(last.played_at, false)}`),
          ),
          el(
            'div',
            { class: 'rival-body' },
            opponentLine(opponentSnapshot(last.opponent_club_id), 'Último registro del rival') ?? el('p', { class: 'muted small opp-line' }, 'Aún no hay un registro de este rival.'),
            el('p', { class: 'section-title' }, 'Partidos'),
            el('div', { class: 'table-wrap' }, matchRows),
            el('p', { class: 'section-title' }, 'Nuestros jugadores contra este rival'),
            el('div', { class: 'table-wrap' }, playersTable),
            el('p', { class: 'muted small' }, 'Con pocos partidos contra un mismo rival, las diferencias pueden ser casualidad.'),
          ),
        );
      }),
    );
  }

  /** Línea con los datos de EA del rival: nivel, división, récord en el juego y puntos de la temporada. */
  function opponentLine(s, prefix) {
    if (!s) return null;
    const parts = [];
    if (s.skill_rating != null) parts.push(`nivel ${fmtNum(s.skill_rating)}`);
    if (s.current_division != null) parts.push(el('span', { class: 'div-value', title: divisionTitle(s.current_division) }, divisionIcon(s.current_division), gameDivision(s.current_division)));
    if (s.games_played != null) {
      const game = state.clubs.find((c) => c.club_id === state.clubId)?.season?.replace(/^FC\s*(\d+)$/i, 'FC $1');
      parts.push(`${fmtNum(s.games_played)} partidos en ${game || 'este juego'} · ${fmtNum(s.wins)} victorias · ${fmtNum(s.ties)} empates · ${fmtNum(s.losses)} derrotas`);
    }
    if (s.goals != null) parts.push(`goles ${fmtNum(s.goals)}–${fmtNum(s.goals_against)}`);
    if (s.season_points != null) parts.push(`${fmtNum(s.season_points)} pts en la temporada`);
    if (s.promotions != null || s.relegations != null) parts.push(`${fmtNum(s.promotions ?? 0)} ascensos · ${fmtNum(s.relegations ?? 0)} descensos`);
    if (!parts.length) return null;
    return el(
      'p',
      { class: 'muted small opp-line', title: 'Datos del rival que se guardaron al enfrentarlo' },
      el('span', { class: 'hl-tag' }, prefix),
      ' ',
      parts.flatMap((p, i) => (i ? [' · ', p] : [p])),
      ` (registro del ${fmtDate(`${s.snapshot_date}T12:00:00Z`, false)})`,
    );
  }

  /** Solo celular: los datos del partido cuyas columnas se ocultan en la lista. */
  function hiddenMatchData(m, f, hasSnapshot) {
    const parts = [
      hasSnapshot || m.opponent_skill_rating == null ? null : `nivel del rival ${rivalLevel(m)}`,
      hasSnapshot || m.opponent_division == null ? null : `división del rival ${gameDivision(m.opponent_division)}`,
      f?.club_division == null ? null : `división del club ${gameDivision(f.club_division)}`,
      f?.team_size == null ? null : `jugadores del club ${fmtNum(f.team_size)}`,
    ].filter(Boolean);
    return parts.length ? el('p', { class: 'm-only-block muted small opp-line' }, el('span', { class: 'hl-tag' }, 'Ese día'), ` ${parts.join(' · ')}`) : null;
  }

  /** Datos del partido abierto que en el celular solo se ven al tocar a cada jugador. */
  const PLAYER_DETAIL_COLS = new Set(['Tiros', 'Pases', 'Entradas', 'Atajadas', 'MVP']);

  /** Compartir solo este partido: la tabla con su encabezado, su fila y el detalle abierto. */
  function shareMatchButton(row, m) {
    return pieceShareButton({
      title: `Partido contra ${m?.opponent_name ?? 'rival'} ${m ? shortDay(m.played_at) : ''}`.trim(),
      hint: 'Compartir solo este partido',
      origin: () => row.closest('table'),
      filters: false, // un partido es el mismo con cualquier filtro
      content: () => {
        const table = row.closest('table');
        const copy = table.cloneNode(false);
        copy.append(table.tHead.cloneNode(true), el('tbody', {}, row.cloneNode(true), row.nextElementSibling.cloneNode(true)));
        return [copy];
      },
    });
  }

  async function toggleMatchPlayers(row, matchId, colspan, flags) {
    const next = row.nextElementSibling;
    if (next?.classList.contains('match-players')) {
      next.remove();
      row.setAttribute('aria-expanded', 'false');
      return;
    }
    row.setAttribute('aria-expanded', 'true');
    const cell = el('td', { colspan }, spinner('Cargando jugadores…'));
    row.after(el('tr', { class: 'match-players' }, cell));
    try {
      const [players, times] = await Promise.all([api.getMatchPlayers(matchId), api.getPlayerTimes([matchId]).catch(() => [])]);
      const tf = playerTimeFlags(times);
      const m = state.matchById?.get(matchId);
      const rival = m ? opponentLine(opponentSnapshot(m.opponent_club_id, m.played_at), 'Rival según EA') : null;
      cell.replaceChildren(
        el('div', { class: 'share-tools' }, shareMatchButton(row, m)),
        rival ?? '',
        (m && hiddenMatchData(m, flags, Boolean(rival))) ?? '',
        el(
          'table',
          { class: 'data' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              ['Jugador', 'Pos.', 'Calif.', 'G', 'A', 'Tiros', 'Pases', 'Entradas', 'Atajadas', 'MVP'].map((h, i) =>
                el('th', { scope: 'col', class: i < 2 ? 'left' : PLAYER_DETAIL_COLS.has(h) ? 'm-hide' : null }, h),
              ),
              state.showExp ? ['Regates*', 'Intercep.*'].map((h) => el('th', { scope: 'col', class: 'exp m-hide' }, h)) : null,
            ),
          ),
          el(
            'tbody',
            {},
            players.map((p) =>
              el(
                'tr',
                {
                  class: 'clickable',
                  'aria-expanded': 'false',
                  title: 'Toca para ver sus datos de este partido',
                  ...onActivate((e) => toggleMatchPlayerDetail(e.currentTarget, matchId, p, state.showExp ? 12 : 10)),
                },
                el('td', {}, playerCell(p.person_name, p.platform ? platformLabel(p.platform) : null)),
                el('td', { class: 'left' }, posBadge(p.position), ' ', timeBadges(tf.get(`${matchId}|${p.player_id}`))),
                el('td', {}, el('strong', {}, fmtNum(p.rating, 1))),
                el('td', {}, fmtNum(p.goals)),
                el('td', {}, fmtNum(p.assists)),
                el('td', { class: 'm-hide' }, fmtNum(p.shots)),
                el('td', { class: 'm-hide' }, `${p.passes_made}/${p.pass_attempts}`),
                el('td', { class: 'm-hide' }, fmtNum(p.tackles_made)),
                el('td', { class: 'm-hide' }, fmtNum(p.saves)),
                el('td', { class: 'm-hide' }, p.is_mom ? '★' : ''),
                state.showExp ? [el('td', { class: 'exp m-hide' }, fmtNum(p.dribbles_exp)), el('td', { class: 'exp m-hide' }, fmtNum(p.interceptions_exp))] : null,
              ),
            ),
          ),
        ),
      );
    } catch {
      cell.replaceChildren(el('span', { class: 'muted' }, 'No se pudieron cargar los jugadores de este partido.'));
    }
  }

  /**
   * Al tocar un jugador dentro de un partido se ven SUS datos
   * DE ESE PARTIDO (no su historial). El historial sigue a un toque, con "Ver su historial".
   * Los datos van tal cual los da EA; los experimentales llevan *.
   */
  async function toggleMatchPlayerDetail(row, matchId, p, colspan) {
    const next = row.nextElementSibling;
    if (next?.classList.contains('match-player-detail')) {
      next.remove();
      row.setAttribute('aria-expanded', 'false');
      return;
    }
    row.setAttribute('aria-expanded', 'true');
    const cell = el('td', { colspan }, spinner('Cargando sus datos del partido…'));
    row.after(el('tr', { class: 'match-player-detail' }, cell));
    try {
      const d = await api.getMatchPlayerDetail(matchId, p.player_id);
      if (!d) {
        cell.replaceChildren(el('span', { class: 'muted' }, 'Sin datos de este jugador en el partido.'));
        return;
      }
      cell.replaceChildren(matchPlayerDetail(d));
    } catch {
      cell.replaceChildren(el('span', { class: 'muted' }, 'No se pudieron cargar los datos de este jugador en el partido.'));
    }
  }

  function matchPlayerDetail(d) {
    const v = (k) => (d[k] == null ? null : Number(d[k]));
    const num = (k, dg = 0) => fmtNum(v(k), dg);
    const ratio = (ok, tot) => (tot ? `${fmtNum(ok)}/${fmtNum(tot)} (${fmtPct((100 * ok) / tot, 0)})` : '—');
    const sumK = (...ks) => ks.reduce((a, k) => a + (v(k) ?? 0), 0);
    const has = (...ks) => ks.some((k) => d[k] != null);
    const exp = state.showExp;
    const mins = d.seconds_played != null ? Math.round(Number(d.seconds_played) / 60) : null;
    const shotsZone = sumK('box_shots_on_exp', 'box_shots_off_exp', 'outside_shots_on_exp', 'outside_shots_off_exp');
    const fwdTot = sumK('forward_passes_ok_exp', 'forward_passes_failed_exp');
    const longTot = sumK('long_passes_ok_exp', 'long_passes_failed_exp');
    const crossTot = sumK('crosses_ok_exp', 'crosses_failed_exp');
    const group = (title, tiles) => {
      const shown = tiles.filter(Boolean);
      return shown.length ? el('div', { class: 'mpd-group' }, el('p', { class: 'section-title' }, title), el('div', { class: 'tiles' }, shown)) : null;
    };
    const xt = (label, value) => (exp ? tile(`${label}*`, value, 'exp') : null);
    const isGk = d.position === 'goalkeeper';
    return el(
      'div',
      { class: 'mpd' },
      group('En este partido', [
        tile('Calificación', num('rating', 1)),
        tile('Minutos', mins != null ? `${mins}'` : '—'),
        tile('Posición', POS_LABEL[d.position] ?? (d.position == null ? '—' : 'Posición sin identificar')),
        d.archetype_id != null ? Object.assign(tile('Arquetipo', archetypeName(d.archetype_id)), { title: archetypeTitle(d.archetype_id) ?? '' }) : null,
        tile('Goles', num('goals')),
        tile('Asistencias', num('assists')),
        tile('MVP del partido', d.is_mom ? '★ Sí' : 'No'),
      ]),
      isGk || v('saves')
        ? group('Portería', [
            tile('Atajadas', num('saves')),
            isGk ? tile('Goles recibidos', num('goals_conceded')) : null,
            isGk ? tile('Valla invicta', Number(d.clean_sheets_gk) > 0 ? 'Sí' : 'No') : null,
          ])
        : null,
      group('Ataque', [
        tile('Tiros', num('shots')),
        exp && shotsZone ? tile('% de tiros a puerta*', ratio(sumK('box_shots_on_exp', 'outside_shots_on_exp'), shotsZone), 'exp') : null,
        exp && shotsZone ? tile('% de tiros desde el área*', ratio(sumK('box_shots_on_exp', 'box_shots_off_exp'), shotsZone), 'exp') : null,
        has('dribbles_exp') ? xt('Regates', num('dribbles_exp')) : null,
        has('beats_exp') ? xt('Rivales superados', num('beats_exp')) : null,
        has('second_assists_exp') ? xt('2ª asistencias', num('second_assists_exp')) : null,
        has('carries_exp') ? xt('Conducciones', num('carries_exp')) : null,
        exp && crossTot ? tile('% de centros completados*', ratio(v('crosses_ok_exp') ?? 0, crossTot), 'exp') : null,
        has('fouls_won_exp') ? xt('Faltas recibidas', num('fouls_won_exp')) : null,
        has('aerial_won_att_exp') ? xt('Duelos aéreos ganados en ataque', num('aerial_won_att_exp')) : null,
      ]),
      group('Pase', [
        tile('Precisión de pase', ratio(v('passes_made') ?? 0, v('pass_attempts') ?? 0)),
        exp && fwdTot ? tile('% de acierto en pases hacia adelante*', ratio(v('forward_passes_ok_exp') ?? 0, fwdTot), 'exp') : null,
        exp && longTot ? tile('% de acierto en pases largos*', ratio(v('long_passes_ok_exp') ?? 0, longTot), 'exp') : null,
        has('through_passes_exp') ? xt('Filtrados', num('through_passes_exp')) : null,
        has('possession_lost_exp') ? xt('Balones perdidos', num('possession_lost_exp')) : null,
      ]),
      group('Defensa', [
        tile('% de entradas ganadas', ratio(v('tackles_made') ?? 0, v('tackle_attempts') ?? 0)),
        has('interceptions_exp') ? xt('Intercepciones', num('interceptions_exp')) : null,
        has('possession_won_exp') ? xt('Balones recuperados', num('possession_won_exp')) : null,
        v('possession_won_exp') && has('possession_won_def_exp')
          ? xt('Recuperados en zona defensiva · media · de ataque', ['possession_won_def_exp', 'possession_won_mid_exp', 'possession_won_att_exp'].map((k) => num(k)).join(' · '))
          : null,
        has('aerial_won_def_exp') ? xt('Duelos aéreos ganados en defensa', num('aerial_won_def_exp')) : null,
        exp && has('in_position_exp') && sumK('in_position_exp', 'out_of_position_exp')
          ? tile('% de avisos fuera de posición*', ratio(v('out_of_position_exp') ?? 0, sumK('in_position_exp', 'out_of_position_exp')), 'exp')
          : null,
        has('out_of_position_sev3_exp') ? xt('Avisos del nivel más grave por estar fuera de posición', num('out_of_position_sev3_exp')) : null,
      ]),
      group('Disciplina', [has('fouls_exp') ? xt('Faltas', num('fouls_exp')) : null, has('yellow_cards_exp') ? xt('Amarillas', num('yellow_cards_exp')) : null, tile('Rojas', num('red_cards'))]),
      el(
        'p',
        { class: 'muted small mpd-foot' },
        exp ? 'Estadísticas del partido a partir de los datos de EA. * indica una estimación. ' : 'Estadísticas del partido a partir de los datos de EA. ',
        el('button', { type: 'button', class: 'link-btn', onclick: () => openPerson(d.person_id) }, 'Ver su historial →'),
      ),
    );
  }

  /** 8. Diferencia de nivel con el rival contra diferencia de goles: un punto por partido y la tendencia. */
  function renderRivalScatter(matches, flags) {
    const box = $('#matches-chart');
    // Al abrir por enlace, la sección aún está oculta y no tiene ancho.
    if (!measureSection(box, () => renderRivalScatter(matches, flags))) return;
    const pts = matches.filter((m) => skillGap(m) != null).map((m) => ({ m, x: skillGap(m), y: m.goals_for - m.goals_against, inc: flags.get(m.match_id)?.incomplete }));
    if (pts.length < 3) {
      box.replaceChildren(el('p', { class: 'muted small' }, 'Hacen falta al menos 3 partidos con el nivel de los dos equipos.'));
      return;
    }
    const W = widthOf(box),
      H = 240,
      L = 36,
      R = 14,
      T = 12,
      B = 32;
    const [x0, x1] = niceRange(pts.map((p) => p.x)),
      yMax = Math.max(1, ...pts.map((p) => Math.abs(p.y))) + 0.5;
    const sx = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R),
      sy = (v) => T + (1 - (v + yMax) / (2 * yMax)) * (H - T - B);
    const s = svg('svg', {
      viewBox: `0 0 ${W} ${H}`,
      width: W,
      height: H,
      class: 'pchart-svg',
      role: 'img',
      'aria-label': 'Diferencia de goles de cada partido según la diferencia de nivel con el rival',
    });
    for (const v of [-Math.floor(yMax), 0, Math.floor(yMax)])
      s.append(
        svg('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), class: v === 0 ? 'axis-line' : 'grid-line' }),
        svgText(L - 6, sy(v) + 4, v > 0 ? `+${v}` : String(v), { class: 'axis', 'text-anchor': 'end' }),
      );
    if (x0 < 0 && x1 > 0) s.append(svg('line', { x1: sx(0), x2: sx(0), y1: T, y2: H - B, class: 'axis-line' })); // mismo nivel
    s.append(
      svgText(L, H - 8, fmtSigned(Math.round(x0)), { class: 'axis' }),
      svgText(W - R, H - 8, fmtSigned(Math.round(x1)), { class: 'axis', 'text-anchor': 'end' }),
      svgText((L + W - R) / 2, H - 8, 'Nivel del rival menos el nuestro →', { class: 'axis', 'text-anchor': 'middle' }),
    );
    const xs = pts.map((p) => p.x),
      ys = pts.map((p) => p.y),
      mx = xs.reduce((a, b) => a + b, 0) / xs.length,
      my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    let note = 'Cada punto es un partido.';
    if (den > 0) {
      const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den,
        a = my - b * mx;
      s.append(svg('line', { x1: sx(x0), y1: sy(a + b * x0), x2: sx(x1), y2: sy(a + b * x1), class: 'trend-line' }));
      note =
        Math.abs(b * 100) < 0.1
          ? 'El resultado casi no cambia con la diferencia de nivel.'
          : `Por cada 100 puntos más de diferencia a favor del rival, la diferencia de goles ${b < 0 ? 'baja' : 'sube'} ${fmtNum(Math.abs(b * 100), 2)} en promedio.`;
    }
    for (const p of pts) {
      const c = svg('circle', { cx: sx(p.x), cy: sy(p.y), r: 6, class: `rv-dot ${p.m.outcome}${p.inc ? ' abandoned' : ''}` });
      s.append(svgTitle(c, `${fmtDate(p.m.played_at, false)} · ${p.m.opponent_name ?? 'Rival'} · nivel ${rivalLevel(p.m)} · ${p.m.goals_for}–${p.m.goals_against}${p.inc ? ' · Abandonado' : ''}`));
    }
    box.replaceChildren(
      s,
      el(
        'p',
        { class: 'chart-legend muted small' },
        ['win', 'draw', 'loss'].map((o) => el('span', {}, el('span', { class: `sw seg-${o}` }), ` ${OUTCOME[o].label}  `)),
        el('span', {}, el('span', { class: 'sw hollow' }), ' Abandonado'),
        ` · ${note}`,
      ),
    );
  }

  return renderMatches;
}
