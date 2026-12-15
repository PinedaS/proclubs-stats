// Los botones siguen siendo la fuente de las vistas y sus nombres.
export function setupNavigation(onSelect) {
  const tabs = document.querySelectorAll('.tabs .tab');
  const nav = document.querySelector('.tabs');
  const list = nav.querySelector('.tabs-inner');
  const drawer = /** @type {HTMLDialogElement} */ (document.getElementById('view-drawer'));
  const trigger = document.getElementById('open-views');
  const mobile = matchMedia('(max-width: 700px)');
  function layout() {
    const focused = nav.contains(document.activeElement);
    if (drawer.open) drawer.close();
    (mobile.matches ? drawer : nav).append(list);
    const active = /** @type {HTMLElement} */ (list.querySelector('[aria-pressed="true"]'));
    if (!mobile.matches && active) {
      list.scrollLeft += active.getBoundingClientRect().left - list.getBoundingClientRect().left + (active.offsetWidth - list.clientWidth) / 2;
    }
    if (focused) (mobile.matches ? trigger : active)?.focus({ preventScroll: true });
  }
  mobile.addEventListener('change', layout);
  layout();
  updateTrigger();
  trigger.onclick = () => {
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    const active = /** @type {HTMLElement} */ (list.querySelector('[aria-pressed="true"]'));
    active?.focus();
  };
  drawer.onclose = () => trigger.setAttribute('aria-expanded', 'false');
  document.getElementById('close-views').onclick = () => drawer.close();
  drawer.onclick = (event) => {
    if (event.target === drawer && event.clientX >= drawer.getBoundingClientRect().right) drawer.close();
  };
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (drawer.open) {
        drawer.close();
        trigger.focus({ preventScroll: true });
        if (nav.getBoundingClientRect().top <= 0) document.querySelector('main').scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      onSelect(tab.getAttribute('data-view'));
    });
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
    notice.textContent = 'Las gráficas están ocultas. Activa «Gráficas» en Opciones para ver esta sección.';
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

function updateTrigger() {
  const tabs = [...document.querySelectorAll('.tabs .tab')];
  const index = tabs.findIndex((tab) => tab.getAttribute('aria-pressed') === 'true');
  const label = tabs[index]?.textContent.trim() ?? 'Verificación';
  document.getElementById('current-view').textContent = label;
  document.getElementById('view-count').textContent = index < 0 ? '' : index + 1 + ' / ' + tabs.length;
  document.getElementById('open-views').setAttribute('aria-label', 'Abrir menú de vistas. Vista actual: ' + label);
}

export function showView(view) {
  for (const tab of document.querySelectorAll('.tabs .tab')) {
    const active = tab.getAttribute('data-view') === view;
    tab.setAttribute('aria-pressed', String(active));
    if (active && !tab.closest('dialog')) tab.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  updateTrigger();
  for (const panel of document.querySelectorAll('main > .view')) {
    panel.toggleAttribute('hidden', panel.id !== 'view-' + view);
  }
}
