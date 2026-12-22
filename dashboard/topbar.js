// Cabecera compacta: paneles (club, filtros y avisos) y buscador de vistas y secciones.
// Los paneles usan la API popover del navegador: se cierran con Escape o al tocar fuera.
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { $, el } from './ui.js?v=__V__';
// @ts-ignore -- Pages reemplaza __V__ por el commit.
import { tabLabel } from './navigation.js?v=__V__';

const MARGIN = 12;

/** Ubica el panel bajo su botón sin salirse de la ventana. */
function place(panel, button) {
  const anchor = button.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const top = $('.topbar').getBoundingClientRect().bottom + 8;
  const left = anchor.left < width / 2 ? anchor.left : anchor.right - panel.offsetWidth;
  panel.style.left = `${Math.max(MARGIN, Math.min(left, width - panel.offsetWidth - MARGIN))}px`;
  panel.style.top = `${top}px`;
  panel.style.maxHeight = `${window.innerHeight - top - MARGIN}px`;
}

export function closePanels() {
  for (const panel of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.panel:popover-open'))) panel.hidePopover();
}

function setupPanels() {
  for (const panel of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.panel'))) {
    const button = document.querySelector(`.topbar [popovertarget="${panel.id}"]`);
    const move = () => place(panel, button);
    const sync = () => {
      if (panel.matches(':popover-open')) {
        move();
        window.addEventListener('resize', move);
      } else window.removeEventListener('resize', move);
    };
    panel.addEventListener('toggle', sync);
    // El botón nativo puede abrir el panel mientras llegan los clubes y las temporadas.
    sync();
  }
  window.addEventListener('hashchange', closePanels);
}

/**
 * Cuenta los avisos que el equipo no ha marcado como leídos. Un aviso vuelve a contar
 * si cambia su texto. La última captura solo cuenta cuando está atrasada o falló.
 */
function setupNotices(prefs, club) {
  const panel = $('#notices-panel');
  const button = $('#open-notices');
  const count = $('#notices-count');
  const mark = $('#read-notices');
  const status = $('#collector-status');

  const active = () => {
    const keys = [...panel.querySelectorAll('[data-notice]:not([hidden])')].map((notice) => notice.textContent.trim());
    const level = ['warning', 'critical'].find((name) => status.classList.contains(name));
    return level ? [...keys, 'captura:' + level] : keys;
  };
  const read = () => prefs.load().readNotices?.[club()] ?? [];
  const update = () => {
    const keys = active();
    const unread = keys.filter((key) => !read().includes(key)).length;
    count.textContent = String(unread);
    count.hidden = !unread;
    mark.hidden = !unread;
    $('#no-notices').hidden = keys.length > 0;
    button.setAttribute('aria-label', unread ? `Avisos, ${unread} sin leer` : 'Avisos');
  };
  mark.addEventListener('click', () => {
    prefs.save({ readNotices: { ...prefs.load().readNotices, [club()]: active() } });
    update();
    button.focus({ preventScroll: true });
  });
  new MutationObserver(update).observe(panel.querySelector('.notice-list'), { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  update();
  return update;
}

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Buscador (Ctrl + K): lista las vistas y sus secciones tal como aparecen en la página y, al escribir, los jugadores. */
function setupSearch(onSelect, players) {
  const dialog = /** @type {HTMLDialogElement} */ ($('#view-search'));
  const input = /** @type {HTMLInputElement} */ ($('#view-search-input'));
  const list = $('#view-search-results');
  let current = 0;

  const highlight = () => {
    [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === current)));
    const option = list.children[current];
    if (option) input.setAttribute('aria-activedescendant', option.id);
    else input.removeAttribute('aria-activedescendant');
    option?.scrollIntoView({ block: 'nearest' });
  };
  const go = (view, section) => {
    dialog.close();
    onSelect(view);
    section?.click();
  };
  const draw = () => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    const options = [];
    for (const tab of document.querySelectorAll('.tab[data-view]')) {
      const view = tab.getAttribute('data-view');
      const name = tabLabel(tab);
      for (const section of [null, .../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`#view-${view} > .section-nav button`))]) {
        const label = section ? `${name} › ${section.textContent}` : name;
        if (!words.every((word) => plain(label).includes(word))) continue;
        options.push(el('div', { id: `view-option-${options.length}`, role: 'option', class: 'search-option', onclick: () => go(view, section) }, tab.querySelector('svg').cloneNode(true), label));
      }
    }
    for (const player of words.length ? players() : []) {
      if (!words.every((word) => plain(player.name).includes(word))) continue;
      const open = () => {
        dialog.close();
        player.open();
      };
      options.push(
        el('div', { id: `view-option-${options.length}`, role: 'option', class: 'search-option', onclick: open }, player.icon, player.name, el('span', { class: 'muted small' }, 'Jugador')),
      );
    }
    list.replaceChildren(...options);
    $('#view-search-empty').hidden = options.length > 0;
    current = 0;
    highlight();
  };
  const open = () => {
    if (document.querySelector('dialog[open]')) return;
    closePanels();
    input.value = '';
    draw();
    dialog.showModal();
    input.focus();
  };

  $('#open-search').addEventListener('click', open);
  $('#close-search').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (event) => {
    const total = list.children.length;
    if (!total) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      current = (current + (event.key === 'ArrowDown' ? 1 : -1) + total) % total;
      highlight();
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      /** @type {HTMLElement} */ (list.children[current]).click();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    open();
  });
}

export function setupTopbar({ prefs, onSelect, club, players }) {
  setupPanels();
  setupSearch(onSelect, players);
  return setupNotices(prefs, club);
}
