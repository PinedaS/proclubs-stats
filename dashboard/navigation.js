// Cinco áreas en el menú lateral y en la barra inferior del celular. Cada área agrupa vistas y
// cada vista puede tener secciones. Los anchos coinciden con «Navegación» en styles.css.
const PHONE = '(max-width: 700px)';
const WIDE = '(min-width: 1488px)';
const HOVER_DELAY_MS = 120;

/** Áreas en el orden del menú, con sus vistas. El asterisco marca lo experimental. */
export const AREAS = [
  { key: 'players', label: 'Jugadores', views: { ranking: 'Ranking', h2h: 'Cara a cara', compare: 'Comparar' } },
  { key: 'best', label: 'Mejor jugador', views: { best: 'Mejor jugador' } },
  { key: 'team', label: 'Equipo', views: { lineup: 'Alineación*', roles: 'Posiciones', pairs: 'Compañeros' } },
  { key: 'matches', label: 'Partidos', views: { matches: 'Partidos' } },
  { key: 'club', label: 'Club', views: { club: 'Temporada', progress: 'Evolución', findings: 'Hallazgos*' } },
];
const areaOf = (view) => AREAS.find((area) => Object.hasOwn(area.views, view));
const plainLabel = (label) => label.replaceAll('*', '');
/** Última vista abierta de cada área: al volver al área se retoma. */
const lastViews = new Map();
/** Secciones de cada vista: sus nombres, la abierta y cómo cambiarla. */
const viewSections = /** @type {Map<string, { labels: string[], current: string, select: (label: string) => void }>} */ (new Map());
/** Nombre de una sección en la dirección: «Tiros recibidos» es tiros-recibidos. */
const sectionKey = (label) => label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-');

export const isView = (view) => Boolean(view && areaOf(view));

/** Vistas y secciones para el buscador, en el orden del menú. */
export function searchTargets() {
  return AREAS.flatMap((area) => {
    const icon = document.querySelector(`.tab[data-area="${area.key}"] svg`);
    const several = Object.keys(area.views).length > 1;
    return Object.entries(area.views).flatMap(([view, label]) => {
      const name = several ? `${area.label} › ${label}` : area.label;
      const sections = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(`#view-${view} > .section-nav button`));
      return [null, ...sections].map((section) => ({ view, section, icon, label: section ? `${name} › ${section.textContent}` : name }));
    });
  });
}

/**
 * @param {(view: string) => void} onSelect Al elegir una vista.
 * @param {() => void} onSection Al elegir una sección de la vista abierta.
 */
export function setupNavigation(onSelect, onSection) {
  const nav = /** @type {HTMLElement} */ (document.querySelector('.tabs'));
  const list = document.getElementById('nav-views');
  const toggle = document.getElementById('toggle-nav');
  const phone = matchMedia(PHONE);
  const wide = matchMedia(WIDE);
  const activeTab = () => /** @type {HTMLElement} */ (list.querySelector('[aria-pressed="true"]'));
  const quickActive = () => /** @type {HTMLElement} */ (document.querySelector('.quick-views [aria-pressed="true"]') ?? document.querySelector('.quick-views button'));
  let pinned = false;
  let timer = 0;

  // En ventanas medianas el menú muestra iconos y se abre encima del contenido.
  function expand(open) {
    clearTimeout(timer);
    const show = open && !wide.matches && !phone.matches;
    if (!show) pinned = false;
    nav.classList.toggle('expanded', show);
    toggle.setAttribute('aria-expanded', String(show));
    toggle.setAttribute('aria-label', show ? 'Ocultar nombres de las áreas' : 'Mostrar nombres de las áreas');
  }
  function layout() {
    const focused = nav.contains(document.activeElement);
    // La guía y Novedades van al pie del menú; en el celular, al panel del club.
    (phone.matches ? document.querySelector('#club-panel .panel-actions') : nav).append(document.getElementById('nav-extras'));
    expand(false);
    if (focused) (phone.matches ? quickActive() : wide.matches ? (activeTab() ?? toggle) : toggle).focus({ preventScroll: true });
  }
  phone.addEventListener('change', layout);
  wide.addEventListener('change', layout);
  layout();

  toggle.onclick = () => {
    const open = !pinned;
    expand(open);
    pinned = open;
  };
  nav.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') timer = window.setTimeout(() => expand(true), HOVER_DELAY_MS);
  });
  nav.addEventListener('pointerleave', () => {
    clearTimeout(timer);
    if (!pinned && !nav.querySelector(':is(.tab, .nav-extra):focus-visible')) expand(false);
  });
  nav.addEventListener('focusin', (event) => {
    if (/** @type {HTMLElement} */ (event.target).matches(':is(.tab, .nav-extra):focus-visible')) expand(true);
  });
  nav.addEventListener('focusout', (event) => {
    if (!nav.contains(/** @type {Node} */ (event.relatedTarget))) expand(false);
  });
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !nav.classList.contains('expanded')) return;
    event.stopPropagation();
    expand(false);
    toggle.focus({ preventScroll: true });
  });
  document.addEventListener('pointerdown', (event) => {
    if (!nav.contains(/** @type {Node} */ (event.target))) expand(false);
  });

  for (const button of document.querySelectorAll('[data-area]')) {
    button.addEventListener('click', () => {
      expand(false);
      const area = AREAS.find(({ key }) => key === button.getAttribute('data-area'));
      const first = Object.keys(area.views)[0];
      // Tocar el área abierta vuelve a su primera vista.
      onSelect(button.getAttribute('aria-pressed') === 'true' ? first : (lastViews.get(area.key) ?? first));
    });
  }
  document.getElementById('area-nav').addEventListener('click', (event) => {
    const view = /** @type {HTMLElement} */ (event.target).closest('button')?.dataset.view;
    if (view) onSelect(view);
  });

  for (const view of document.querySelectorAll('main > .view')) {
    const panels = [...view.querySelectorAll(':scope > [data-section]')];
    if (!panels.length) continue;
    const nav = document.createElement('div');
    nav.className = 'section-nav';
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', 'Secciones de la vista');
    const notice = document.createElement('p');
    notice.className = 'charts-off muted';
    notice.textContent = 'Las gráficas están ocultas. Activa «Gráficas» en Filtros para ver esta sección.';
    view.prepend(nav, notice);
    const labels = [...new Set(panels.map((panel) => panel.getAttribute('data-section')))];
    const sections = { labels, current: labels[0], select };
    viewSections.set(view.id.replace('view-', ''), sections);
    function select(label) {
      sections.current = label;
      const selected = panels.filter((panel) => panel.getAttribute('data-section') === label);
      notice.hidden = !selected.every((panel) => panel.matches('.chart-card') || (panel.matches('.grid-2') && [...panel.children].every((child) => child.matches('.chart-card'))));
      for (const panel of panels) panel.classList.toggle('section-hidden', panel.getAttribute('data-section') !== label);
      for (const button of nav.children) button.setAttribute('aria-pressed', String(button.textContent === label));
    }
    for (const label of labels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => {
        select(label);
        onSection();
      };
      nav.append(button);
    }
    select(labels[0]);
  }
}

// También los enlaces desde otras vistas deben descubrir su destino.
export function revealSection(target) {
  const panel = target?.closest('[data-section]');
  if (!panel) return;
  viewSections.get(panel.parentElement.id.replace('view-', ''))?.select(panel.getAttribute('data-section'));
}

/** Sección abierta de una vista, como va en la dirección; null si es la primera o no tiene. */
export function sectionInLink(view) {
  const sections = viewSections.get(view);
  return sections && sections.current !== sections.labels[0] ? sectionKey(sections.current) : null;
}

/** Abre la sección que pide la dirección, o la primera si no la pide o no existe. */
export function openLinkedSection(view, key) {
  const sections = viewSections.get(view);
  sections?.select(sections.labels.find((label) => sectionKey(label) === key) ?? sections.labels[0]);
}

export function showView(view) {
  const area = areaOf(view);
  if (area) lastViews.set(area.key, view);
  for (const button of document.querySelectorAll('[data-area]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-area') === area?.key));
  }
  const views = Object.entries(area?.views ?? {});
  const bar = document.getElementById('area-nav');
  bar.hidden = views.length < 2;
  bar.setAttribute('aria-label', `Vistas de ${area?.label ?? ''}`);
  // Conserva los botones del área abierta para no perder el foco.
  if (bar.dataset.shown !== area?.key) {
    bar.dataset.shown = area?.key ?? '';
    bar.replaceChildren(
      ...views.map(([key, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.view = key;
        button.textContent = label;
        return button;
      }),
    );
  }
  for (const button of /** @type {HTMLCollectionOf<HTMLElement>} */ (bar.children)) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  document.getElementById('current-view').textContent = area ? plainLabel(area.views[view]) : 'Verificación';
  for (const panel of document.querySelectorAll('main > .view')) {
    panel.toggleAttribute('hidden', panel.id !== 'view-' + view);
  }
}
