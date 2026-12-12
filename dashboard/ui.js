// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { DIVISION_ICON, initials, POS_LABEL, POS_SHORT } from './calc.js?v=__V__';
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
export { fmtDate, fmtNum, fmtPct } from './calc.js?v=__V__';

// ---------------------------------------------------------------------------
// Utilidades de DOM y formato
// ---------------------------------------------------------------------------

const TYPE_LABEL = { leagueMatch: 'Liga', playoffMatch: 'Play-off', friendlyMatch: 'Amistoso' };

const OUTCOME = {
  win: { letter: 'V', label: 'Victoria' },
  draw: { letter: 'E', label: 'Empate' },
  loss: { letter: 'D', label: 'Derrota' },
};

const $ = (sel) => document.querySelector(sel);

/** Crea un elemento. Los hijos de tipo string se agregan como nodos de texto. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style') node.setAttribute('style', v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    // 0.64.1: "25 %" no se parte en dos líneas (espacio duro antes de %).
    node.append(c instanceof Node ? c : String(c).replace(/ %/g, '\u00a0%'));
  }
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Insignia de posición: texto completo en escritorio, abreviado en el celular (CSS). */
const posBadge = (pos) =>
  pos
    ? el(
        'span',
        { class: `badge pos-${pos}`, title: POS_LABEL[pos] ?? 'Posición sin identificar' },
        el('span', { class: 'pos-long' }, POS_LABEL[pos] ?? 'Posición sin identificar'),
        el('span', { class: 'pos-short' }, POS_SHORT[pos] ?? 'Sin identificar'),
      )
    : null;

function divisionIcon(apiDiv, size = 'sm') {
  const n = Number(apiDiv);
  if (!Number.isInteger(n) || n < 1 || n > 6) return null;
  return el('img', { class: `div-icon ${size}`, src: DIVISION_ICON(n), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() });
}

function resultBadge(outcome, dnf) {
  const o = OUTCOME[outcome];
  if (!o) return el('span', { class: 'muted' }, '—');
  return el('span', { class: `result ${outcome}`, title: o.label + (dnf ? ' (por abandono)' : '') }, o.letter);
}

// El mensaje va en un bloque fijo al borde izquierdo: en tablas más anchas que la
// pantalla (celular) se lee completo sin desplazar.
const emptyRow = (cols, text = 'Sin datos para estos filtros.') => el('tr', {}, el('td', { class: 'empty', colspan: cols }, el('span', { class: 'empty-msg' }, text)));

function onActivate(fn) {
  return {
    tabindex: '0',
    onclick: fn,
    onkeydown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn(e);
      }
    },
  };
}

/** Etiquetas visuales "Entró 45'" / "Salió 19'" (vacío si jugó todo el partido). */
function timeBadges(f) {
  if (!f) return null;
  const note = ' (deducido de los tiempos de EA)';
  return [
    f.in != null ? el('span', { class: 'badge sub-in', title: `Entró desde la banca en el minuto ${f.in}${note}` }, `↑ Entró ${f.in}'`) : null,
    f.out != null ? el('span', { class: 'badge sub-out', title: `Salió del partido en el minuto ${f.out}${note}` }, `↓ Salió ${f.out}'`) : null,
  ];
}

/** Indicador pequeño de carga dentro de una tarjeta o fila. */
const spinner = (text = 'Cargando…') => el('span', { class: 'loading-inline', role: 'status' }, el('span', { class: 'spin', 'aria-hidden': 'true' }), text);

function tile(label, value, cls = '') {
  return el('div', { class: `tile ${cls}`.trim() }, el('div', { class: 'label' }, label), el('div', { class: 'value' }, value));
}

const svgText = (x, y, text, attrs = {}) => {
  const t = svg('text', { x, y, ...attrs });
  t.textContent = text;
  return t;
};

const svgTitle = (node, text) => {
  const t = document.createElementNS(SVG_NS, 'title');
  t.textContent = text;
  node.prepend(t);
  return node;
};

/** Ancho real del contenedor para dibujar a escala (texto legible en el celular). */
const widthOf = (box, min = 280) => Math.max(min, Math.floor(box.clientWidth || 600));

/** @param {{photoByName: Map<string, string>}} state */
function createPlayerCells(state) {
  /** Avatar: la foto del jugador si tiene (state.photoByName), si no sus iniciales. */
  const avatar = (name, big = false) => {
    const url = state.photoByName.get(name);
    return el(
      'span',
      { class: `${big ? 'avatar lg' : 'avatar'}${url ? ' has-photo' : ''}`, 'aria-hidden': 'true' },
      url ? el('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' }) : initials(name),
    );
  };

  function playerCell(name, sub) {
    return el('span', { class: 'player-cell' }, avatar(name), el('span', {}, el('span', { class: 'person' }, name), sub ? el('span', { class: 'muted small' }, ` ${sub}`) : null));
  }

  return { avatar, playerCell };
}

export { $, TYPE_LABEL, OUTCOME, el, SVG_NS, svg, posBadge, divisionIcon, resultBadge, emptyRow, onActivate, timeBadges, spinner, tile, svgText, svgTitle, widthOf, createPlayerCells };
