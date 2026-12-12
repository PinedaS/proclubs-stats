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

  const mobile = matchMedia('(max-width: 700px)');
  const cards = document.querySelectorAll('#view-roles > .card:not(#lineup-card), #view-findings > .card:not(:first-child)');
  for (const card of cards) {
    const title = card.querySelector(':scope > .card-head > h2');
    if (!title) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card-toggle';
    let expanded = false;
    function update() {
      card.classList.toggle('collapsed-mobile', mobile.matches && !expanded);
      button.setAttribute('aria-expanded', String(expanded));
      if (mobile.matches && !button.parentNode) {
        // Compartir es un control independiente. Su observador lo repone al expandir.
        title.querySelector(':scope > .share-btn')?.remove();
        button.append(...title.childNodes);
        title.append(button);
      } else if (!mobile.matches && button.parentNode) {
        button.replaceWith(...button.childNodes);
      }
    }
    button.addEventListener('click', () => {
      expanded = !expanded;
      update();
    });
    mobile.addEventListener('change', update);
    update();
  }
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
