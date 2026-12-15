import { expect, test } from '@playwright/test';
import { makeFixture, rankingOf } from '../dashboard/test/fixture.mjs';

async function chooseView(page, view) {
  const trigger = page.locator('#open-views');
  if (await trigger.isVisible()) await trigger.click();
  await page.locator('[data-view=' + view + ']').click();
  await expect(page.locator('#view-drawer')).toBeHidden();
}

const clubs = [
  { club_id: 1, name: 'Norte', season: 'FC27' },
  { club_id: 2, name: 'Sur', season: 'FC27' },
];

test('navegación, fechas y cambio de club sin partidos', async ({ page, baseURL }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    return route.fulfill({ json: url.pathname === '/rest/v1/clubs' ? clubs : [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('#club-name')).toContainText('Norte');
  console.log('Cabecera visible (ms)', await page.evaluate(() => Math.round(performance.now())));
  await page.locator('#dates-pop summary').click();
  await page.locator('#last-n').selectOption('5');
  await expect(page.locator('#dates-value')).toContainText('5');
  await page.locator('#clear-dates').click();
  await expect(page.locator('#last-n')).toHaveValue('');
  await page.locator('#club-select').selectOption('2');
  await expect(page.locator('#club-name')).toContainText('Sur');
  const tabs = page.locator('.tabs .tab');
  await expect(tabs).toHaveCount(9);
  for (const tab of await tabs.all()) {
    const view = await tab.getAttribute('data-view');
    await chooseView(page, view);
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.view:visible')).toHaveAttribute('id', 'view-' + view);
    await expect(page.locator('#error')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), view).toBeLessThanOrEqual(1);
  }
  const trigger = page.locator('#open-views');
  const drawer = page.locator('#view-drawer');
  await page.setViewportSize({ width: 375, height: 480 });
  await expect(trigger).toContainText('Hallazgos');
  await expect(trigger).toContainText('9 / 9');
  await trigger.click();
  await expect(drawer).toBeVisible();
  await expect(tabs.last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('#close-views').click();
  await expect(drawer).toBeHidden();
  await trigger.click();
  await page.mouse.click(370, 180);
  await expect(drawer).toBeHidden();
  await trigger.click();
  await page.setViewportSize({ width: 720, height: 812 });
  await expect(drawer).toBeHidden();
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
  await expect(tabs.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(trigger).toBeHidden();
  expect(errors).toEqual([]);
});

test('resumen bajo demanda, dos períodos y fallos de comparación al cambiar de club', async ({ page, baseURL }) => {
  const games = Array.from({ length: 10 }, (_, i) => ({
    match_id: String(100 - i),
    played_at: new Date(Date.UTC(2026, 9, 20 - i, 2)).toISOString(),
    match_type: 'leagueMatch',
    opponent_name: 'Rival ' + i,
    outcome: i < 5 ? 'win' : 'draw',
    goals_for: 1,
    goals_against: i < 5 ? 0 : 1,
  }));
  let requests = 0;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const first = url.searchParams.get('club_id') === 'eq.1';
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs });
    if (url.pathname.endsWith('/matches') && url.searchParams.get('limit') === '30') {
      requests++;
      return route.fulfill({ json: first ? games : [] });
    }
    if (url.pathname.endsWith('/v_reconciliation'))
      return first ? route.fulfill({ json: ['ok', 'faltan', 'extra', 'sin_datos'].map((status) => ({ status })) }) : route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const toggle = page.locator('#recent-summary summary');
  const rows = page.locator('#recent-games li');
  await expect(toggle).toBeVisible();
  await expect(rows).toHaveCount(0);
  await toggle.click();
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('Rival 0');
  await expect(rows.first()).toContainText('19');
  await expect(page.locator('#recent-games')).toContainText('5 V · 0 E · 0 D');
  await expect(page.locator('#recent-games')).toContainText('0 V · 5 E · 0 D');
  await expect(page.locator('#summary-quality')).toContainText('Coinciden (1) · Posibles faltantes (1) · Más datos guardados (1) · Sin comparar (1)');
  expect(requests).toBe(1);
  await page.locator('#club-select').selectOption('2');
  await expect(page.locator('#club-name')).toContainText('Sur');
  await toggle.click();
  await expect(page.locator('#recent-games')).toContainText('Todavía no hay partidos');
  await expect(page.locator('#summary-quality')).toContainText('No se pudo consultar');
  await expect(page.locator('#recon-alert')).toBeHidden();
  await expect(rows).toHaveCount(0);
});

test('la comparación solo habilita posiciones compartidas con suficientes partidos', async ({ page, baseURL }) => {
  const timeline = makeFixture({ matches: 20 })
    .timeline.filter((t) => t.person_id <= 3)
    .map((t) => ({ ...t, position: t.person_id === 3 ? 'defender' : 'midfielder' }));
  for (const id of [1, 2]) timeline.find((t) => t.person_id === id).position = 'forward';
  const ranking = rankingOf(timeline);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const data = { clubs, person_stats: ranking, v_player_match_stats: timeline };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'best');
  const box = page
    .locator('details')
    .filter({ has: page.locator('.compare-tools') })
    .last();
  await box.locator('summary').first().click();
  const picks = box.locator('.compare-tools select');
  await picks.nth(0).selectOption({ label: 'Jugador A' });
  await picks.nth(1).selectOption({ label: 'Jugador B' });
  const group = box.getByRole('group', { name: 'Posición para comparar' });
  await expect(group.getByText('Delantero')).toBeDisabled();
  await expect(group.getByText('Defensa')).toBeHidden();
  await group.getByText('Mediocampista').click();
  await expect(group.getByText('Mediocampista')).toHaveAttribute('aria-pressed', 'true');
  await picks.nth(1).selectOption({ label: 'Jugador C' });
  await expect(group.getByText('Todas')).toHaveAttribute('aria-pressed', 'true');
  await expect(group.getByRole('button')).toHaveCount(1);
  await expect(box.locator('.compare-sample')).toContainText('No han jugado');
});

test('Compañeros alterna desde el debut y todo el período en tabla y gráfica', async ({ page, baseURL }) => {
  const sample = makeFixture().timeline[0];
  const timeline = Array.from({ length: 20 }, (_, i) =>
    (i < 5 || i >= 15 ? [1] : [1, 2]).map((id) => ({
      ...sample,
      person_id: id,
      person_name: 'Jugador ' + id,
      match_id: String(i + 1),
      played_at: new Date(1794000000000 + i * 60000).toISOString(),
      outcome: i < 5 ? 'win' : 'loss',
    })),
  ).flat();
  const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'pairs');
  const row = page.locator('#impact-table tbody tr').last();
  await expect(row).toContainText('10 / 5');
  await expect(page.locator('#impact-chart .dbar-val')).toHaveText('0 pp');
  await page.getByRole('button', { name: 'Todo el período', exact: true }).click();
  await expect(row).toContainText('10 / 10');
  await expect(page.locator('#impact-chart .dbar-val')).toHaveText('-50 pp');
  await page.getByRole('button', { name: 'Desde su debut' }).click();
  await expect(row).toContainText('10 / 5');
});

test('resultados por alineación, grupo y aporte con los partidos filtrados', async ({ page, baseURL }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const sample = makeFixture().timeline[0];
  const timeline = Array.from({ length: 12 }, (_, i) =>
    (i < 4 ? [1, 2, 3] : [1, 2]).map((id) => ({
      ...sample,
      person_id: id,
      person_name: 'Jugador ' + id,
      match_id: 'resultado-' + i,
      played_at: new Date(Date.UTC(2026, 10, i + 1, 20)).toISOString(),
      position: id === 1 ? (i < 9 ? 'midfielder' : 'forward') : id === 2 ? 'defender' : 'goalkeeper',
      seconds_played: i === 11 && id === 2 ? 3599 : 5400,
      archetype_id: id === 1 ? (i < 3 ? 7 : 8) : id === 2 ? 4 : 1,
      rating: i < 6 ? 8 : 6,
      goals: i < 2 ? 1 : 0,
      assists: i % 2,
      incomplete: false,
      outcome: i < 6 ? 'win' : 'loss',
      goals_for: i < 6 ? 2 : 0,
      goals_against: 1,
      opponent_skill_rating: 1200 + 50 * i,
      team_size: i < 4 ? 3 : 2,
    })),
  ).flat();
  const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const endpoint = url.pathname.split('/').pop();
    const person = url.searchParams.get('person_id');
    if (endpoint === 'v_player_match_stats' && person) return route.fulfill({ json: timeline.filter((t) => person === 'eq.' + t.person_id) });
    return route.fulfill({ json: data[endpoint] ?? [] });
  });
  const checkWidth = async (section) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), section).toBeLessThanOrEqual(1);
  };

  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'roles');
  const lineup = page.getByRole('region', { name: 'Cómo nos fue con esta alineación' });
  await expect(lineup.locator('dd')).toHaveText(['4', '4-0-0', /±/, /2.*–.*1/]);
  await expect(lineup).toContainText('menos de 5 PJ con esta alineación exacta');
  const pair = lineup.getByRole('listitem');
  await expect(pair).toHaveCount(1);
  await expect(pair).toContainText('Jugador 1 (MED)');
  await expect(pair).toContainText('Jugador 2 (DEF)');
  await expect(pair).toContainText(/9 PJ.*±/);
  await expect(page.locator('.lineup-why li.muted').filter({ hasText: /De delantero.*3 PJ.*±/ })).toBeVisible();
  await checkWidth('Alineación con parejas');
  await page.getByRole('group', { name: 'Quiénes juegan' }).getByRole('button', { name: 'Jugador 3' }).click();
  await expect(lineup.locator('dd')).toHaveText(['5', '2-0-3', /±/, /–/]);
  await expect(pair).toHaveCount(0);
  await page.getByLabel('Arquetipo de Jugador 1').selectOption('12');
  await expect(lineup.locator('dd')).toHaveText(['3', '0-0-3', /±/, /–/]);

  await chooseView(page, 'pairs');
  await page.locator('#view-pairs .section-nav').getByText('Grupos').click();
  const combos = page.locator('#pairs-combos');
  const withPositions = combos.getByRole('button', { name: 'Con posiciones' });
  const withoutPositions = combos.getByRole('button', { name: 'Sin posiciones' });
  const groups = combos.locator('tbody tr');
  await expect(withoutPositions).toHaveAttribute('aria-pressed', 'true');
  await expect(groups.nth(1).locator('td').nth(1)).toHaveText('7');
  await withPositions.click();
  await expect(withPositions).toHaveAttribute('aria-pressed', 'true');
  await expect(withPositions).toBeFocused();
  await expect(groups.nth(0)).toContainText('Jugador 3 (POR)');
  await expect(groups.nth(1).locator('td').nth(1)).toHaveText('5');
  await expect(groups.nth(1).locator('td').last()).toContainText('±');
  await checkWidth('Compañeros con posiciones');
  await page.reload();
  await chooseView(page, 'pairs');
  await page.locator('#view-pairs .section-nav').getByText('Grupos').click();
  await expect(withPositions).toHaveAttribute('aria-pressed', 'true');

  await chooseView(page, 'ranking');
  await page
    .locator('#ranking-table:visible .person, #ranking-cards:visible .person')
    .filter({ hasText: /^Jugador 1$/ })
    .click();
  const contribution = page.getByRole('region', { name: 'Su aporte' });
  const total = contribution.getByRole('table', { name: 'Su aporte en total' });
  await expect(total.locator('tbody tr')).toHaveCount(3);
  const goal = total.getByRole('row', { name: /^Marca/ });
  await expect(goal.locator('td').nth(0)).toHaveClass('muted');
  await expect(goal.locator('td').nth(0)).toContainText(/2 PJ.*±/);
  await expect(goal.locator('td').nth(1)).toContainText(/10 PJ.*±/);
  await expect(contribution.getByText('Reciclador', { exact: true })).toBeHidden();
  await contribution.getByText('Por arquetipo', { exact: true }).click();
  const archetype = contribution.getByRole('table', { name: 'Su aporte con Reciclador' });
  await expect(archetype.locator('tbody tr')).toHaveCount(3);
  await expect(
    archetype
      .getByRole('row', { name: /^Supera/ })
      .locator('td')
      .nth(1),
  ).toHaveText('0 PJ—');
  await checkWidth('Su aporte por arquetipo');
  const byPosition = contribution.locator('details').filter({ has: page.getByText('Por posición', { exact: true }) });
  await byPosition.getByText('Por posición', { exact: true }).click();
  const positionTable = byPosition.getByRole('table', { name: /^Su aporte de / }).first();
  await expect(positionTable.locator('tbody tr')).toHaveCount(3);
  await expect(positionTable.locator('td').first()).toContainText(/PJ/);
  await checkWidth('Su aporte por posición');
  expect(errors).toEqual([]);
});

test('secciones, enlaces internos y navegación del historial individual', async ({ page, baseURL }) => {
  const timeline = makeFixture({ matches: 55 }).timeline;
  const data = { clubs, person_stats: rankingOf(timeline).map((row) => ({ ...row, goals_per90: 1, ga_per90: row.person_id })), v_player_match_stats: timeline };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const id = url.searchParams.get('person_id');
    const rows = data[url.pathname.split('/').pop()] ?? [];
    return route.fulfill({ json: id && rows === timeline ? rows.filter((t) => id === 'eq.' + t.person_id) : rows });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const tab = (view) => chooseView(page, view);
  const nav = page.locator('.view:visible .section-nav');
  for (const view of ['ranking', 'roles', 'pairs', 'matches', 'club', 'findings']) {
    await tab(view);
    if (view === 'matches') await expect(nav.locator('[aria-pressed=true]')).toHaveText('Historial');
    for (const button of await nav.locator('button').all()) {
      await button.click();
      if ((await button.innerText()) === 'Dispersión') {
        await expect.poll(() => page.locator('#rk-scatter').evaluate((box) => Number(box.querySelector('svg')?.getAttribute('width')) - box.clientWidth)).toBe(0);
      }
      await expect(nav.locator('[aria-pressed=true]')).toHaveCount(1);
      const visible = page.locator('.view:visible > [data-section]:not(.section-hidden)');
      expect(await visible.evaluateAll((nodes) => [...new Set(nodes.map((n) => n.getAttribute('data-section')))])).toEqual([await button.innerText()]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    }
  }
  await page.evaluate(() => (location.hash = 'con-y-sin'));
  await expect(page.locator('#con-y-sin')).toBeVisible();
  await tab('ranking');
  await nav.getByText('Tabla').click();
  const first = page.locator('#ranking-table tbody tr.clickable:visible,.rank-card:visible').first();
  await first.click();
  await page.locator('#detail-tab-partidos').click();
  const rows = page.locator('#panel-partidos tbody tr:visible');
  await expect(rows).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver 20 más' }).click();
  await expect(rows).toHaveCount(40);
  await page.locator('.history-tools').getByText('Ver todos').click();
  expect(await rows.count()).toBeGreaterThan(40);
  await page.getByLabel('Cerrar detalle del jugador').click();
  await expect(first).toBeFocused();
  if (await page.locator('#open-views').isVisible()) {
    await first.click();
    await expect(page.locator('#person-detail')).toBeVisible();
    await nav.getByText('Dispersión').click();
    await page.getByLabel('Cerrar detalle del jugador').click();
    await expect(page.locator('#open-views')).toBeFocused();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  }
  await tab('h2h');
  if (await page.locator('#open-views').isVisible()) {
    await expect.poll(() => page.locator('main').evaluate((main) => Math.round(main.getBoundingClientRect().top))).toBeCloseTo(56, -1);
  }
  await page.locator('.duel-jumps').getByText('Ataque', { exact: true }).click();
  await expect(page.locator('[data-group="Ataque"]')).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});
