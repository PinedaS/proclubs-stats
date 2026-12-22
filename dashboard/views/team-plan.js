// Bloque «Plan de equipo*» de Alineación sugerida.
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { el, fmtNum, fmtPct } from '../ui.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { REPUTATION_BUDGETS } from '../facilities.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { LINE_BASE, coverage, defensivePlan, facilityPlan, formationTradeoffs, humanGaps, reinforces } from '../team-plan.js?v=__V__';

const APPROACH = { Deep: 'Bajo (Deep)', Balanced: 'Equilibrado (Balanced)', High: 'Alto (High)' };
const LINE_NAME = { GK: ['arquero', 'arqueros'], DEF: ['defensa', 'defensas'], MID: ['mediocampista', 'mediocampistas'], FWD: ['delantero', 'delanteros'] };
const GROUP = { GK: 'Arquero', DEF: 'Defensas', MID: 'Mediocampistas', FWD: 'Delanteros' };
const ATTR = {
  acceleration: 'aceleración',
  sprintSpeed: 'velocidad',
  agility: 'agilidad',
  balance: 'equilibrio',
  reactions: 'reacciones',
  ballControl: 'control del balón',
  dribbling: 'regates',
  composure: 'compostura',
  attPosition: 'posición de ataque',
  finishing: 'remates',
  shotPower: 'potencia de tiro',
  longShots: 'tiros largos',
  volleys: 'voleas',
  penalties: 'penales',
  vision: 'visión',
  crossing: 'centros',
  fkAcc: 'tiros libres',
  shortPass: 'pase corto',
  longPass: 'pase largo',
  curve: 'efecto',
  interceptions: 'intercepciones',
  headingAcc: 'cabeceo',
  defAware: 'percepción defensiva',
  standTackle: 'entradas',
  slideTackle: 'barridas',
  jumping: 'salto',
  stamina: 'energía',
  strength: 'fuerza',
  aggression: 'agresividad',
  gkDiving: 'estirada',
  gkHandling: 'agarre',
  gkKicking: 'saque',
  gkPositioning: 'colocación',
  gkReflexes: 'reflejos',
};
const money = (v) => (v >= 1e6 ? `${fmtNum(v / 1e6, 1)} M` : `${fmtNum(v / 1000)} mil`);
const signed = (by) => `${by > 0 ? '+' : '−'}${Math.abs(by)}`;
const countLine = (n, line) => `${n} ${LINE_NAME[line][n === 1 ? 0 : 1]}`;
const boostText = (boosts) =>
  Object.entries(boosts)
    .map(([attr, by]) => `+${by} ${ATTR[attr] ?? attr}`)
    .join(' · ');

/**
 * Dibuja la línea y el espacio a la espalda en la cancha de la alineación, y mueve la defensa con
 * ella. Es orientativo: EA no dice a cuántos metros equivale cada altura, así que solo se conserva
 * el sentido. Los topes evitan que la defensa toque al pivote o al arquero.
 */
function markLine(pitch, formation, line) {
  const centreBack = Math.max(...formation.slots.filter((s) => s.profile === 'cb').map((s) => s.y));
  const midfield = Math.max(...formation.slots.filter((s) => ['cdm', 'cm'].includes(s.profile)).map((s) => s.y));
  const shift = Math.min(3, Math.max(-4, midfield + 17 - centreBack, (LINE_BASE - line) * 0.4 - 3));
  const spots = pitch.querySelectorAll('.pitch-spot');
  formation.slots.forEach((s, i) => {
    if (['cb', 'fb'].includes(s.profile)) spots[i].style.top = `${s.y + shift}%`;
  });
  const top = `${centreBack + shift + 7.5}%`;
  pitch
    .querySelector('.pitch-lines')
    .after(el('div', { class: 'pitch-behind', style: `top:${top}`, 'aria-hidden': 'true' }), el('span', { class: 'pitch-line-tag', style: `top:${top}` }, `Línea ${line}`));
}

/**
 * @param {{ formation: any, title: string, pitch: HTMLElement, placed: {personId: any, position: string}[], timeline: any[], rivals: any[],
 *   settings: {reputation: number}, onChange: (patch: object, focusId: string) => void }} options
 */
export function teamPlanSection({ formation, title, pitch, placed, timeline, rivals, settings, onChange }) {
  const { reputation } = settings;
  const budget = REPUTATION_BUDGETS[reputation - 1];
  const cover = coverage(formation, placed);
  const plan = defensivePlan(formation, timeline, rivals, placed);
  markLine(pitch, formation, plan.line);
  const gaps = humanGaps(timeline, rivals, placed);
  const { picks, spent } = facilityPlan(cover, gaps, budget, plan.line);
  const select = (id, label, value, options, change) => {
    const node = /** @type {HTMLSelectElement} */ (
      el(
        'select',
        { id, onchange: () => onChange(change(node.value), id) },
        options.map(([v, text]) => el('option', { value: v }, text)),
      )
    );
    node.value = String(value);
    return el('label', { class: 'field small muted', for: id }, label, node);
  };
  const shape = formationTradeoffs(formation);
  const moved = plan.shape.map((s) => [`Formación: ${s.text}`, s.by]);
  const ai = Object.entries(cover).filter(([, c]) => c.ai);
  const [lower, higher] = plan.changes;
  return el(
    'section',
    { class: 'team-plan', 'data-share-part': 'Plan de equipo', 'aria-labelledby': 'team-plan-title' },
    el(
      'header',
      {},
      el('h3', { id: 'team-plan-title' }, 'Plan de equipo ', el('span', { class: 'tag tag-exp' }, 'Experimental*')),
      el('p', { class: 'small muted' }, `Para ${title}. La IA cubre ${ai.map(([line, c]) => countLine(c.ai, line)).join(', ')}.`),
    ),
    el(
      'div',
      { class: 'team-plan-main' },
      el('div', { class: 'team-plan-height' }, el('h4', {}, 'Altura de línea'), el('strong', { class: 'team-plan-line' }, String(plan.line)), el('p', { class: 'muted' }, APPROACH[plan.approach])),
      el(
        'dl',
        { class: 'team-plan-notes' },
        [
          ['Lo mejor', shape.pros[0], 'why-good'],
          ['Cuidado', shape.cons[0], 'why-bad'],
          ['En el partido', `${higher.when}, suban a ${higher.line}. ${lower.when}, bajen a ${lower.line}.`, ''],
        ].map(([label, text, kind]) => el('div', {}, el('dt', { class: kind }, label), el('dd', {}, text))),
      ),
      el(
        'div',
        { class: 'team-plan-facilities' },
        el(
          'div',
          { class: 'team-plan-head' },
          el('div', {}, el('h4', {}, 'Instalaciones'), el('p', { class: 'team-plan-sum' }, `${picks.length} por ${money(spent)}`)),
          select(
            'plan-reputation',
            'Reputación del club',
            reputation,
            REPUTATION_BUDGETS.map((b, i) => [String(i + 1), `Nivel ${i + 1} · ${money(b)}`]),
            (v) => ({ reputation: Number(v) }),
          ),
        ),
        el(
          'ol',
          { class: 'team-plan-list' },
          picks.map((o) =>
            el(
              'li',
              {},
              el('strong', {}, o.f.name),
              el('span', { class: 'team-plan-cost' }, `Nv. ${o.level} · ${money(o.cost)}`),
              el('p', { class: 'muted' }, `${o.f.line ? `${GROUP[o.f.line]} de la IA` : 'Ustedes'}: ${boostText(o.boosts)}`),
            ),
          ),
        ),
      ),
    ),
    el(
      'details',
      { class: 'team-plan-more' },
      el(
        'summary',
        {},
        `Por qué ${plan.line}: `,
        el(
          'span',
          { class: 'muted' },
          moved.length ? [`base ${LINE_BASE}`, ...moved.map(([label, by]) => `${label.toLowerCase()} ${signed(by)}`)].join(' · ') : 'es la base; la formación no la mueve',
        ),
      ),
      el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'team-plan-table' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              ['Dato', 'Ustedes', 'Rivales', 'Altura'].map((h) => el('th', { scope: 'col' }, h)),
            ),
          ),
          el(
            'tbody',
            {},
            plan.factors.map((f) =>
              el(
                'tr',
                {},
                el('th', { scope: 'row' }, f.label, el('small', {}, f.text)),
                el('td', {}, f.percent ? fmtPct(100 * f.data.own) : fmtNum(f.data.own, 1)),
                el('td', {}, f.percent ? fmtPct(100 * f.data.ref) : fmtNum(f.data.ref, 1)),
                el('td', {}, '—'),
              ),
            ),
            plan.shape.map((s) => el('tr', {}, el('th', { scope: 'row' }, `Formación: ${s.text}`), el('td', {}, '—'), el('td', {}, '—'), el('td', {}, signed(s.by)))),
          ),
        ),
      ),
      el(
        'p',
        {},
        `${plan.tradeoffs.gain} ${plan.tradeoffs.risk} La base de ${LINE_BASE} es la mediana de las tácticas públicas revisadas con 2 a 4 humanos y la defensa a cargo de la IA. Solo la formación mueve la altura: los datos de la tabla son contexto y las instalaciones tampoco la cambian.`,
      ),
    ),
    el(
      'details',
      { class: 'team-plan-more' },
      el('summary', {}, '¿Cómo se calcula?'),
      el(
        'p',
        {},
        'La línea de la cancha es orientativa: EA no dice a cuántos metros equivale cada altura. Es un punto de partida: no se ha comprobado que cambiar la altura o las instalaciones mejore los resultados. EA no informa la táctica ni las instalaciones que usa cada equipo.',
      ),
      el(
        'p',
        {},
        'Los puntos a favor y en contra, el tamaño de cada paso y la prioridad extra de la velocidad son decisiones de fútbol, no efectos medidos. El peso de cada atributo por puesto viene de una tabla publicada para un FIFA anterior, porque EA no publica la actual. El próximo rival no se usa porque no se conoce antes de jugar.',
      ),
      gaps.length
        ? el(
            'p',
            {},
            `Los elegidos frente a los humanos rivales: ${gaps.map((g) => `${g.label}, ${g.perGame ? fmtNum(g.own, 1) : fmtPct(100 * g.own)} contra ${g.perGame ? fmtNum(g.ref, 1) : fmtPct(100 * g.ref)}${!g.weak ? '' : reinforces(picks, g) ? ' (claramente por debajo: se refuerza)' : ' (claramente por debajo; las instalaciones elegidas no lo refuerzan)'}`).join('; ')}.`,
          )
        : null,
      el(
        'p',
        {},
        'El catálogo y el presupuesto vienen de Pro Clubs HQ, no de EA, y casi todo está heredado de FC 26: hay que compararlo con el juego. Los nombres están en inglés porque no se han confirmado los oficiales en español de Latinoamérica. No se sabe si hay un máximo de instalaciones activas.',
      ),
    ),
  );
}
