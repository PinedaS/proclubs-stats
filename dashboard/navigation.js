// Los botones siguen siendo la fuente de las vistas y sus nombres.
export function setupNavigation(onSelect) {
  const tabs = document.querySelectorAll('.tabs .tab');
  const menu = document.createElement('select');
  menu.className = 'view-menu';
  menu.setAttribute('aria-label', 'Todas las vistas');
  menu.add(new Option('Vistas', ''));
  for (const tab of tabs) {
    const view = tab.getAttribute('data-view');
    menu.add(new Option(tab.textContent.trim(), view));
    tab.addEventListener('click', () => onSelect(view));
  }
  menu.addEventListener('change', () => {
    const view = menu.value;
    menu.value = '';
    if (view) onSelect(view);
  });
  document.querySelector('.tabs').append(menu);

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

export function showView(view) {
  for (const tab of document.querySelectorAll('.tabs .tab')) {
    const active = tab.getAttribute('data-view') === view;
    tab.setAttribute('aria-pressed', String(active));
    if (active) tab.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  for (const panel of document.querySelectorAll('main > .view')) {
    panel.toggleAttribute('hidden', panel.id !== 'view-' + view);
  }
}
