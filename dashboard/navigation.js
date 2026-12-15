// Una sola lista de botones sirve para el menú lateral y para la hoja «Más» del celular.
// Los anchos coinciden con las reglas de «Navegación» en styles.css.
const PHONE = '(max-width: 700px)';
const WIDE = '(min-width: 1488px)';
const HOVER_DELAY_MS = 120;

/** Nombre de la vista sin la marca de experimental. */
export const tabLabel = (tab) => tab.textContent.replaceAll('*', '').trim();

export function setupNavigation(onSelect) {
  const nav = /** @type {HTMLElement} */ (document.querySelector('.tabs'));
  const list = document.getElementById('nav-views');
  const toggle = document.getElementById('toggle-nav');
  const drawer = /** @type {HTMLDialogElement} */ (document.getElementById('view-drawer'));
  const trigger = document.getElementById('open-views');
  const phone = matchMedia(PHONE);
  const wide = matchMedia(WIDE);
  const activeTab = () => /** @type {HTMLElement} */ (list.querySelector('[aria-pressed="true"]'));
  let pinned = false;
  let timer = 0;

  // En ventanas medianas el menú muestra iconos y se abre encima del contenido.
  function expand(open) {
    clearTimeout(timer);
    const show = open && !wide.matches && !phone.matches;
    if (!show) pinned = false;
    nav.classList.toggle('expanded', show);
    toggle.setAttribute('aria-expanded', String(show));
    toggle.setAttribute('aria-label', show ? 'Ocultar nombres de las vistas' : 'Mostrar nombres de las vistas');
  }
  function layout() {
    const focused = nav.contains(document.activeElement) || drawer.contains(document.activeElement);
    if (drawer.open) drawer.close();
    (phone.matches ? drawer : nav).append(list);
    // La guía y Novedades van al pie del menú; en el celular, al panel del club.
    (phone.matches ? document.querySelector('#club-panel .panel-actions') : nav).append(document.getElementById('nav-extras'));
    expand(false);
    if (focused) (phone.matches ? trigger : wide.matches ? (activeTab() ?? toggle) : toggle).focus({ preventScroll: true });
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

  trigger.onclick = () => {
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    const active = activeTab();
    if (active?.offsetWidth) active.focus();
  };
  drawer.onclose = () => trigger.setAttribute('aria-expanded', 'false');
  document.getElementById('close-views').onclick = () => drawer.close();
  drawer.onclick = (event) => {
    if (event.target === drawer && event.clientY < drawer.getBoundingClientRect().top) drawer.close();
  };

  for (const tab of list.querySelectorAll('.tab')) {
    tab.addEventListener('click', () => {
      if (drawer.open) {
        drawer.close();
        trigger.focus({ preventScroll: true });
      }
      expand(false);
      onSelect(tab.getAttribute('data-view'));
    });
  }
  for (const button of document.querySelectorAll('[data-quick]')) {
    button.addEventListener('click', () => onSelect(button.getAttribute('data-quick')));
  }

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
    const labels = new Set(panels.map((panel) => panel.getAttribute('data-section')));
    function select(label) {
      const selected = panels.filter((panel) => panel.getAttribute('data-section') === label);
      notice.hidden = !selected.every((panel) => panel.matches('.chart-card') || (panel.matches('.grid-2') && [...panel.children].every((child) => child.matches('.chart-card'))));
      for (const panel of panels) panel.classList.toggle('section-hidden', panel.getAttribute('data-section') !== label);
      for (const button of nav.children) button.setAttribute('aria-pressed', String(button.textContent === label));
    }
    for (const label of labels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => select(label);
      nav.append(button);
    }
    select(panels[0].getAttribute('data-section'));
  }
}

// También los enlaces desde otras vistas deben descubrir su destino.
export function revealSection(target) {
  const panel = target?.closest('[data-section]');
  if (!panel) return;
  const buttons = panel.parentElement.querySelectorAll(':scope > .section-nav button');
  for (const button of buttons) if (button.textContent === panel.getAttribute('data-section')) button.click();
}

export function showView(view) {
  let label = 'Verificación';
  let more = false;
  for (const tab of document.querySelectorAll('.tab[data-view]')) {
    const active = tab.getAttribute('data-view') === view;
    tab.setAttribute('aria-pressed', String(active));
    if (!active) continue;
    label = tabLabel(tab);
    more = !document.querySelector(`[data-quick="${view}"]`);
  }
  for (const button of document.querySelectorAll('[data-quick]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-quick') === view));
  }
  const trigger = document.getElementById('open-views');
  trigger.classList.toggle('active', more);
  trigger.setAttribute('aria-label', more ? 'Más vistas. Vista actual: ' + label : 'Más vistas');
  document.getElementById('current-view').textContent = label;
  for (const panel of document.querySelectorAll('main > .view')) {
    panel.toggleAttribute('hidden', panel.id !== 'view-' + view);
  }
}
