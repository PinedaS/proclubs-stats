import { expect, test } from '@playwright/test';
import { makeFixture, rankingOf } from '../dashboard/test/fixture.mjs';

const AREAS = { players: ['ranking', 'h2h', 'compare'], best: ['best'], team: ['lineup', 'roles', 'pairs'], matches: ['matches'], club: ['club', 'progress', 'findings'] };
const VIEWS = Object.values(AREAS).flat();

/** Abre el área en la barra o en el menú y, si tiene varias vistas, la vista. */
async function chooseView(page, view) {
  const [area, views] = Object.entries(AREAS).find(([, list]) => list.includes(view));
  await page.locator(`[data-area="${area}"]:visible`).click();
  if (views.length > 1) await page.locator(`#area-nav [data-view="${view}"]`).click();
  await expect(page.locator('#view-' + view)).toHaveCount(1);
}

async function chooseClub(page, id) {
  await page.locator('#open-club').click();
  await clubChoice(page, Number(id)).click();
  await page.locator('#club-panel').getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.locator('#club-panel')).toBeHidden();
}

const clubs = [
  { club_id: 1, name: 'Norte', season: 'FC27' },
  { club_id: 2, name: 'Sur', season: 'FC27' },
];

const clubChoice = (page, id) => page.locator('#club-choices').getByRole('button', { name: clubs.find((club) => club.club_id === id).name });

const panelGames = Array.from({ length: 10 }, (_, i) => ({
  match_id: String(100 - i),
  played_at: new Date(Date.UTC(2026, 9, 20 - i, 2)).toISOString(),
  match_type: i === 0 ? 'friendlyMatch' : i === 1 ? 'playoffMatch' : 'leagueMatch',
  opponent_name: 'Rival ' + i,
  outcome: i === 0 ? 'loss' : i === 1 ? 'draw' : 'win',
  goals_for: 2,
  goals_against: i === 0 ? 3 : i === 1 ? 2 : 1,
}));

const panelSeason = { season_no: 2, started_at: '2026-10-01T10:00:00Z', ended_at: null, expected_end_at: '2026-10-31T10:00:00Z' };

const panelSnapshots = [4, 12, 16, 19].map((day, i) => ({
  snapshot_date: `2026-10-${String(day).padStart(2, '0')}`,
  captured_at: new Date(Date.UTC(2026, 9, day, 19)).toISOString(),
  skill_rating: [950, 1000, 1040, 1080][i],
  current_division: 5,
  season_games: 8,
  season_wins: 7,
  season_draws: 0,
  season_losses: 1,
  season_goals: 17,
  season_goals_against: 9,
}));

const recentRequest = (url) => url.pathname.endsWith('/matches') && url.searchParams.get('limit') === '30' && !url.searchParams.get('select').includes('player_match_stats');
const snapshotRequest = (url) => url.pathname.endsWith('/club_snapshots') && url.searchParams.get('select')?.includes('season_games');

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
  await page.locator('#open-filters').click();
  await page.locator('#last-n').selectOption('5');
  await page.locator('.chip').getByText('Amistoso').click();
  await expect(page.locator('#filters-summary')).toContainText('5');
  await expect(page.locator('#filters-count')).toHaveText('2');
  await page.locator('#clear-dates').click();
  await expect(page.locator('#last-n')).toHaveValue('');
  await expect(page.locator('#filters-count')).toHaveText('1');
  await page.locator('#reset-filters').click();
  await expect(page.locator('#filters-count')).toBeHidden();
  await expect(page.locator('#filters-summary')).toHaveText('Todos los partidos');
  await page.keyboard.press('Escape');
  await expect(page.locator('#filters-panel')).toBeHidden();
  await chooseClub(page, '2');
  await expect(page.locator('#club-name')).toContainText('Sur');
  await expect(page.locator('.tab')).toHaveCount(5);
  await expect(page.locator('.quick-views button')).toHaveCount(5);
  for (const view of VIEWS) {
    await chooseView(page, view);
    await expect(page.locator('[data-area]:visible[aria-pressed=true]')).toHaveCount(1);
    await expect(page).toHaveURL(view === 'ranking' ? /^(?!.*view=)/ : new RegExp('[?&]view=' + view + '(&|$)'));
    await expect(page.locator('.view:visible')).toHaveAttribute('id', 'view-' + view);
    await expect(page.locator('#error')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), view).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('sin la lista de clubes no pide estadísticas y permite reintentar', async ({ page, baseURL }) => {
  const failures = [
    { status: 503, json: { message: 'sin servicio' } },
    { status: 200, json: [] },
  ];
  const paths = [];
  await page.setViewportSize({ width: 375, height: 700 });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname !== '/rest/v1/clubs') {
      paths.push(url.pathname + url.search + (route.request().postData() ?? ''));
      return route.fulfill({ json: [] });
    }
    return route.fulfill(failures.shift() ?? { json: clubs });
  });
  await page.goto('/?club=2');
  const error = page.locator('#error');
  const retry = error.getByRole('button', { name: 'Reintentar' });
  await expect(error).toContainText('No pudimos cargar los clubes');
  await expect(page.locator('#view-ranking')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await retry.click();
  await expect.poll(() => failures.length).toBe(0);
  await expect(retry).toBeVisible();
  // Solo se adelanta lo que depende del club del enlace, y nunca sin filtrar por él.
  expect(paths.filter((path) => !path.includes('club_id=eq.2') || /person_stats|player_stats/.test(path))).toEqual([]);
  await retry.click();
  await expect(page.locator('#club-name')).toContainText('Sur');
  await expect(error).toBeHidden();
  await expect(page.locator('#view-ranking')).toBeVisible();
  await expect.poll(() => paths.some((path) => path.includes('club_id=eq.2'))).toBe(true);
  expect(paths.filter((path) => path.includes('"p_club_id":null'))).toEqual([]);
});

test('si falla el corte de «Últimos N», lo dice y permite reintentar', async ({ page, baseURL }) => {
  let failing = true;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname === '/rest/v1/clubs') return route.fulfill({ json: clubs });
    if (url.pathname === '/rest/v1/matches' && url.searchParams.get('select') === 'played_at') {
      if (failing) return route.fulfill({ status: 503, json: { message: 'sin servicio' } });
      return route.fulfill({ json: Array.from({ length: 5 }, (_, i) => ({ played_at: `2026-10-0${5 - i}T00:00:00Z` })) });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const notice = page.locator('#last-n-failed');
  await expect(page.locator('#club-name')).toContainText('Norte');
  await expect(notice).toBeHidden();
  await page.locator('#open-filters').click();
  await page.locator('#last-n').selectOption('5');
  await page.keyboard.press('Escape');
  await expect(notice).toContainText('No pudimos aplicar «Últimos 5»');
  await expect(page.locator('#active-filters-list')).toContainText('Últimos 5 (sin aplicar)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  failing = false;
  await notice.getByRole('button', { name: 'Reintentar' }).click();
  await expect(notice).toBeHidden();
  await expect(page.locator('#filters-summary')).toHaveText('Últimos 5');
});

test('si falla una recarga, dice que los datos son anteriores y se puede seguir usando', async ({ page, baseURL }) => {
  const ranking = rankingOf(makeFixture().timeline);
  const failing = new Set();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').at(-1);
    if (failing.has(name)) return route.fulfill({ status: 400, json: { message: 'falla' } });
    return route.fulfill({ json: name === 'clubs' ? clubs : name === 'person_stats' ? ranking : [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const rows = page.locator('#view-ranking').locator('tr.clickable:visible, .rank-card:visible');
  await expect(rows.first()).toBeVisible();
  const error = page.locator('#error');
  const rivals = page.locator('#rivals-failed');
  await expect(rivals).toBeHidden();

  failing.add('person_stats');
  await page.locator('#open-filters').click();
  await page.locator('.chip').getByText('Amistoso').click();
  await page.keyboard.press('Escape');
  await expect(error).toContainText('Ves los de la carga anterior');
  await expect(rows.first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await rows.first().click();
  await expect(page.locator('#person-detail h2')).toBeVisible();
  await page.locator('#person-detail').getByRole('button', { name: 'Cerrar detalle del jugador' }).click();

  failing.clear();
  await error.getByRole('button', { name: 'Reintentar' }).click();
  await expect(error).toBeHidden();
  failing.add('v_opponent_player_stats');
  await page.locator('#open-filters').click();
  await page.locator('.chip').getByText('Play-off').click();
  await page.keyboard.press('Escape');
  // El ranking no usa a los rivales: el aviso sale al abrir una ficha, que sí los pide.
  await expect(page.locator('body')).not.toHaveClass(/is-loading/);
  await expect(rivals).toBeHidden();
  await rows.first().click();
  await expect(rivals).toContainText('No pudimos cargar los datos de los rivales');
  failing.clear();
  await rivals.getByRole('button', { name: 'Reintentar' }).click();
  await expect(rivals).toBeHidden();

  // Mejor jugador los usa de referencia: si faltan, avisa y sigue con los compañeros.
  failing.add('rival_daily_totals');
  await page.goto('/?view=best');
  await expect(rivals).toContainText('usan solo a los jugadores del equipo');
  await expect(page.locator('.best-item').first()).toBeVisible();
  failing.clear();
  await rivals.getByRole('button', { name: 'Reintentar' }).click();
  await expect(rivals).toBeHidden();
});

test('los jugadores rivales se piden solo donde se usan, y las primeras lecturas van a la vez', async ({ page, baseURL }) => {
  const { timeline } = makeFixture();
  const ranking = rankingOf(timeline);
  const requested = [];
  let release = () => {};
  const held = new Promise((resolve) => (release = resolve));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').at(-1);
    requested.push(name);
    if (name === 'clubs') await held;
    return route.fulfill({ json: name === 'clubs' ? clubs : name === 'person_stats' ? ranking : name === 'v_player_match_stats' ? timeline : [] });
  });
  const rivalReads = () => requested.filter((name) => name === 'v_opponent_player_stats').length;
  const idle = () => expect(page.locator('body')).not.toHaveClass(/is-loading/);
  await page.goto('/?club=' + clubs[0].club_id);
  // Con un club en el enlace, sus temporadas y su contexto no esperan a la lista de clubes.
  await expect.poll(() => requested).toEqual(expect.arrayContaining(['clubs', 'club_seasons', 'club_snapshots', 'v_opponent_snapshots']));
  expect(requested).not.toContain('person_stats');
  release();
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('#view-ranking').locator('tr.clickable:visible, .rank-card:visible').first()).toBeVisible();
  await idle();
  expect(rivalReads()).toBe(0);
  for (const name of ['clubs', 'club_seasons', 'v_opponent_snapshots'])
    expect(
      requested.filter((item) => item === name),
      name,
    ).toHaveLength(1);

  await page.goto('/?club=' + clubs[0].club_id + '&view=best');
  await expect(page.locator('body')).not.toHaveClass(/is-loading/);
  await expect(page.locator('#best-body > *').first()).toBeAttached();
  // Solo los totales, que son la referencia de quien juega solo en su posición: una lectura, aunque se adelante.
  expect(rivalReads()).toBe(0);
  expect(requested.filter((name) => name === 'rival_daily_totals')).toHaveLength(1);
  await page.goto('/?club=' + clubs[0].club_id + '&view=roles');
  await expect.poll(rivalReads).toBe(1);
});

test('el perfil es siempre el del último jugador elegido y avisa si no carga', async ({ page, baseURL }) => {
  const { timeline } = makeFixture();
  const ranking = rankingOf(timeline);
  const [first, second] = ranking;
  let failing = false;
  let release = () => {};
  const held = new Promise((resolve) => (release = resolve));
  let sentFirst = false;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').at(-1);
    const person = url.searchParams.get('person_id');
    if (name === 'v_player_match_stats' && person) {
      if (failing) return route.fulfill({ status: 400, json: { message: 'falla' } });
      if (person === 'eq.' + first.person_id) {
        await held;
        sentFirst = true;
      }
      return route.fulfill({ json: timeline.filter((row) => 'eq.' + row.person_id === person) });
    }
    return route.fulfill({ json: name === 'clubs' ? clubs : name === 'person_stats' ? ranking : [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const row = (person) => page.locator('#view-ranking').locator('tr.clickable:visible, .rank-card:visible').filter({ hasText: person.person_name }).first();
  const detail = page.locator('#person-detail');
  const played = (person) => timeline.filter((r) => r.person_id === person.person_id).length;
  await row(first).click();
  await row(second).click();
  await expect(detail.locator('h2')).toHaveText(second.person_name);
  release();
  await expect.poll(() => sentFirst).toBe(true);
  await expect(page.locator('body')).not.toHaveClass(/is-loading/);
  await expect(detail.locator('h2')).toHaveText(second.person_name);
  await expect(detail.getByRole('tab', { name: 'Partidos' })).toHaveText('Partidos (' + played(second) + ')');

  await detail.getByRole('button', { name: 'Cerrar detalle del jugador' }).click();
  failing = true;
  const third = ranking[2];
  await row(third).click();
  await expect(detail.getByRole('alert')).toContainText('No pudimos cargar el perfil de ' + third.person_name);
  failing = false;
  await detail.getByRole('button', { name: 'Reintentar' }).click();
  await expect(detail.locator('h2')).toHaveText(third.person_name);
});

test.describe('con el aparato en otra zona horaria', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });
  test('los filtros de fecha usan el día de Colombia y avisan si están invertidos', async ({ page, baseURL }) => {
    const starts = [];
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === baseURL) return route.continue();
      if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
      if (url.pathname.endsWith('/person_stats')) starts.push(route.request().postDataJSON() ?? Object.fromEntries(url.searchParams));
      return route.fulfill({ json: url.pathname === '/rest/v1/clubs' ? clubs : [] });
    });
    await page.goto('/');
    await page.locator('#dismiss-release-update').click();
    await expect(page.locator('#club-name')).toContainText('Norte');
    await page.locator('#open-filters').click();
    const inverted = page.locator('#dates-inverted');
    await page.locator('#from').fill('2026-11-10');
    await expect.poll(() => starts.at(-1)?.p_from).toBe('2026-11-10T05:00:00.000Z');
    await expect(inverted).toBeHidden();
    await page.locator('#to').fill('2026-11-01');
    await expect.poll(() => starts.at(-1)?.p_to).toBe('2026-11-02T05:00:00.000Z');
    await expect(inverted).toBeVisible();
    await expect(page.locator('#filters-summary')).toContainText('10');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.locator('#clear-dates').click();
    await expect(inverted).toBeHidden();
  });
});

test('el menú se adapta al ancho y conserva la vista y la sección', async ({ page, baseURL }) => {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    return route.fulfill({ json: url.pathname === '/rest/v1/clubs' ? clubs : [] });
  });
  await page.goto('/');
  // La tarjeta de Novedades no tapa la barra inferior.
  await page.setViewportSize({ width: 375, height: 700 });
  const notice = await page.locator('#release-update').boundingBox();
  const bar = await page.locator('.quick-views').boundingBox();
  expect(notice.y + notice.height).toBeLessThanOrEqual(bar.y);
  await page.locator('#dismiss-release-update').click();
  // La guía y Novedades cambian de lugar, no de función.
  const extras = page.locator('#nav-extras');
  for (const size of [375, 1366]) {
    await page.setViewportSize({ width: size, height: 700 });
    for (const [button, dialog] of [
      ['#open-guide', '#guide'],
      ['#open-changelog', '#changelog'],
    ]) {
      if (size === 375) await page.locator('#open-club').click();
      await expect(extras).toBeVisible();
      await page.locator(button).click();
      await expect(page.locator(dialog)).toBeVisible();
      await page.locator(dialog).getByRole('button', { name: 'Cerrar' }).first().click();
      await expect(page.locator(dialog)).toBeHidden();
    }
  }
  await page.setViewportSize({ width: 375, height: 700 });
  const nav = page.locator('.tabs');
  const toggle = page.locator('#toggle-nav');
  const bar5 = page.locator('.quick-views button');
  const views = page.locator('#area-nav');
  const width = () => nav.evaluate((node) => node.getBoundingClientRect().width);
  const section = page.locator('.view:visible .section-nav [aria-pressed=true]');

  // Celular: las cinco áreas caben en la barra y cada una recuerda su última vista.
  await expect(nav).toBeHidden();
  await expect(bar5).toHaveText(['Jugadores', 'Mejor', 'Equipo', 'Partidos', 'Club']);
  await chooseView(page, 'findings');
  await expect(views.locator('button')).toHaveText(['Temporada', 'Evolución', 'Hallazgos*']);
  await page.locator('#view-findings .section-nav').getByText('Rivales').click();
  await bar5.nth(3).click();
  await expect(views).toBeHidden();
  await bar5.nth(4).click();
  await expect(page.locator('#current-view')).toHaveText('Hallazgos');
  await bar5.nth(4).click();
  await expect(page.locator('#current-view')).toHaveText('Temporada');
  await views.getByRole('button', { name: 'Hallazgos' }).click();
  // Al recargar se conserva la vista.
  await page.reload();
  await expect(page.locator('#current-view')).toHaveText('Hallazgos');
  await page.locator('#view-findings .section-nav').getByText('Rivales').click();

  // Portátil: iconos; se abre encima del contenido, sin moverlo.
  await page.setViewportSize({ width: 1366, height: 700 });
  await expect(page.locator('.quick-views')).toBeHidden();
  await expect(page.locator('#current-view')).toHaveText('Hallazgos');
  await expect(section).toHaveText('Rivales');
  await expect.poll(width).toBe(52);
  const left = await page.locator('main').evaluate((node) => node.getBoundingClientRect().left);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(width).toBe(232);
  expect(await page.locator('main').evaluate((node) => node.getBoundingClientRect().left)).toBe(left);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect.poll(width).toBe(52);
  await page.locator('.tab[data-area=team]').hover();
  await expect.poll(width).toBe(232);
  await page.locator('.tab[data-area=team]').click();
  await expect.poll(width).toBe(52);
  await expect(page.locator('#current-view')).toHaveText('Alineación');
  await page.locator('.tab[data-area=club]').click();

  // Monitor: abierto y con el ancho completo para el contenido.
  for (const size of [1488, 1920, 2560]) {
    await page.setViewportSize({ width: size, height: 900 });
    await expect(toggle).toBeHidden();
    await expect.poll(width).toBe(232);
    await expect(section).toHaveText('Rivales');
    if (size === 1488) expect(await page.locator('main').evaluate((node) => node.offsetWidth)).toBeGreaterThanOrEqual(1223);
    // Centrados en el espacio que deja libre el menú, no en la ventana.
    for (const block of ['.topbar-inner', 'main', '.foot']) {
      const offset = await page.locator(block).evaluate((node) => {
        const { left, right } = node.getBoundingClientRect();
        return Math.abs(left - 232 - (document.documentElement.clientWidth - right));
      });
      expect(offset).toBeLessThanOrEqual(1);
      // Desde 1920 px conserva la proporción del espacio junto al menú.
      if (size > 1488) expect(await page.locator(block).evaluate((node) => node.offsetWidth)).toBe(size === 1920 ? 1440 : 1979);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('buscador de vistas y avisos por club', async ({ page, baseURL }) => {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs });
    if (url.pathname.endsWith('/v_reconciliation')) return route.fulfill({ json: url.searchParams.get('club_id') === 'eq.1' ? [{ status: 'faltan' }] : [] });
    if (url.pathname.endsWith('/rpc/collector_status')) return route.fulfill({ json: [{ last_success_at: new Date().toISOString(), consecutive_failures: 0 }] });
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const search = page.locator('#view-search');
  const input = page.locator('#view-search-input');
  await page.keyboard.press('Control+k');
  await expect(input).toBeFocused();
  await input.fill('rotacion');
  await expect(search.getByRole('option')).toHaveText(['Equipo › Posiciones › Rotación']);
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(page.locator('#current-view')).toHaveText('Posiciones');
  await expect(page.locator('#current-view')).toBeFocused();
  await expect(page.locator('.view:visible .section-nav [aria-pressed=true]')).toHaveText('Rotación');
  await page.locator('#open-search').click();
  await input.fill('club');
  await page.keyboard.press('ArrowDown');
  await expect(search.getByRole('option', { selected: true })).toHaveText('Club › Evolución');
  await input.fill('hallazgos');
  await expect(search.getByRole('option').first()).toHaveText('Club › Hallazgos*');
  await input.fill('zzz');
  await expect(page.locator('#view-search-empty')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(search).toBeVisible();
  await page.locator('#close-search').click();

  const count = page.locator('#notices-count');
  const bell = page.locator('#open-notices');
  const pending = Number(await count.textContent());
  await expect(count).toBeVisible();
  await bell.click();
  await expect(page.locator('#recon-alert')).toContainText('Posibles datos sin guardar');
  await page.locator('#read-notices').click();
  await expect(count).toBeHidden();
  await expect(page.locator('#recon-alert')).toBeVisible();
  await page.reload();
  await expect(page.locator('#club-name')).toContainText('Norte');
  await expect(page.locator('#recon-alert')).not.toHaveAttribute('hidden', '');
  await expect(count).toBeHidden();
  expect(pending).toBeGreaterThan(0);
  await chooseClub(page, '2');
  await expect(page.locator('#recon-alert')).toHaveAttribute('hidden', '');
  await chooseClub(page, '1');
  await bell.click();
  await page.locator('#notices-panel').getByRole('button', { name: 'Cerrar' }).click();
  await chooseView(page, 'compare');
  await bell.click();
  await page.locator('#recon-alert').click();
  await expect(page.locator('#notices-panel')).toBeHidden();
  await expect(page.locator('#current-view')).toHaveText('Verificación');
  await page.goBack();
  await expect(page.locator('#current-view')).toHaveText('Comparar');
});

test('el panel reutiliza los últimos partidos y permite cambiar de club sin perder el foco', async ({ page, baseURL }) => {
  const ranking = rankingOf(makeFixture({ matches: 10 }).timeline);
  let requests = 0;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const first = url.searchParams.get('club_id') === 'eq.1';
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs.map((club) => ({ ...club, crest_asset_id: club.club_id })) });
    if (recentRequest(url)) {
      requests++;
      return route.fulfill({ json: first ? panelGames : [] });
    }
    if (snapshotRequest(url)) return route.fulfill({ json: first ? panelSnapshots : [] });
    if (url.pathname.endsWith('/club_seasons')) return route.fulfill({ json: first ? [panelSeason] : [] });
    if (url.pathname.endsWith('/rpc/person_stats')) {
      const { p_club_id, p_from, p_match_types } = route.request().postDataJSON();
      const count = p_match_types.length < 3 ? 1 : p_from ? 5 : panelGames.length;
      return route.fulfill({ json: p_club_id === 1 ? ranking.map((row) => ({ ...row, club_matches: count })) : [] });
    }
    if (url.pathname.endsWith('/v_reconciliation')) {
      return first ? route.fulfill({ json: ['ok', 'faltan', 'extra', 'sin_datos'].map((status) => ({ status })) }) : route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const subtitle = page.locator('#club-season');
  await expect(subtitle).toHaveText('FC 27 · Temporada 2 · 10 partidos en total');
  await expect(subtitle).toBeVisible();
  const glance = page.locator('#club-glance');
  const wide = page.viewportSize().width > 1100;
  await expect(glance).toBeVisible({ visible: wide });
  await expect(glance.locator('.result')).toHaveText(['V', 'V', 'V', 'E', 'D']);

  await page.locator('#open-club').click();
  const panel = page.getByRole('dialog', { name: 'Tus clubes' });
  await expect(panel.locator('#club-mobile-status')).toBeVisible({ visible: !wide });
  const north = clubChoice(page, 1);
  const south = clubChoice(page, 2);
  await expect(north).toHaveAttribute('aria-pressed', 'true');
  await expect(south).toHaveAttribute('aria-pressed', 'false');
  await expect(south.locator('.crest')).not.toHaveClass(/has-img/);
  await expect(south.locator('.crest span')).toBeVisible();
  expect((await south.boundingBox()).height).toBeGreaterThanOrEqual(44);

  const rows = panel.locator('#recent-games li');
  await expect(rows).toHaveCount(3);
  await expect(rows.locator('.result')).toHaveText(['D', 'E', 'V']);
  await expect(rows.first()).toContainText('Rival 0');
  await expect(rows.first().locator('small')).toContainText('19');
  await expect(rows.first()).toContainText('Amistoso');
  await expect(rows.nth(1)).toContainText('Play-off');
  await expect(rows.last()).not.toContainText('Liga');
  await expect(rows.first().locator('.club-score')).toHaveText('2–3');
  await expect(panel.locator('#club-league-count')).toHaveText('8 partidos de liga');
  await expect(panel.locator('#club-panel-season')).toContainText('Goles: 17 a favor, 9 en contra (+8)');
  await expect(panel.locator('#club-panel-season')).toContainText('termina ~');
  await expect(panel.locator('#club-level')).toContainText('+80 en 7 días');
  await expect(panel.getByRole('img', { name: /Nivel del club en 7 días/ })).toBeVisible();
  expect(requests).toBe(1);

  for (const box of [panel, page.locator('.topbar')]) {
    expect(await box.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

  await south.click();
  await expect(south).toBeFocused();
  await expect(south).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(subtitle).toHaveText('FC 27 · 0 partidos en total');
  await expect(panel.locator('#recent-games')).toContainText('Todavía no hay partidos');
  await expect(panel.locator('#club-panel-season')).toContainText('No hay una temporada en curso registrada');
  await expect(glance).toBeHidden();

  await page.keyboard.press('Shift+Tab');
  await expect(north).toBeFocused();
  await page.keyboard.press('Space');
  await expect(north).toBeFocused();
  await expect(north).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toBeVisible();
  await expect(rows).toHaveCount(3);
  await panel.getByRole('button', { name: 'Ver todos' }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#view-matches')).toBeVisible();
  await expect(page.locator('#current-view')).toBeFocused();

  await page.locator('#open-filters').click();
  await page.locator('#season-select').selectOption('2');
  await expect(subtitle).toHaveText('FC 27 · Temporada 2 · 5 partidos');
  await page.locator('.chip').getByText('Amistoso').click();
  await expect(subtitle).toHaveText('FC 27 · Temporada 2 · 1 partido con filtros');
  await page.keyboard.press('Escape');
  await page.locator('#open-notices').click();
  await expect(page.locator('#summary-quality')).toContainText('Coinciden (1) · Posibles faltantes (1) · Más datos guardados (1) · Sin comparar (1)');
});

test('un solo club omite las filas y distingue el error de partidos y la comparación secundaria', async ({ page, baseURL }) => {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs.slice(0, 1) });
    if (url.pathname.endsWith('/club_seasons')) return route.fulfill({ json: [panelSeason] });
    if (snapshotRequest(url)) return route.fulfill({ json: [{ ...panelSnapshots[0], snapshot_date: '2026-09-30', captured_at: '2026-09-30T19:00:00Z' }] });
    if (recentRequest(url) || url.pathname.endsWith('/v_reconciliation')) return route.fulfill({ status: 503, json: {} });
    if (url.pathname.endsWith('/v_collector_status')) return route.fulfill({ json: [{ last_success_at: new Date().toISOString(), consecutive_failures: 0 }] });
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await page.locator('#open-club').click();
  await expect(page.locator('#club-choices button')).toHaveCount(0);
  await expect(page.locator('#recent-games')).toContainText('No se pudieron consultar los partidos');
  await expect(page.locator('#club-panel-season')).toContainText('Todavía no hay datos de EA para esta temporada');
  await expect(page.locator('#club-league-count')).toBeEmpty();
  await expect(page.locator('#club-level svg')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.locator('#open-notices').click();
  await expect(page.locator('#summary-quality')).toContainText('No se pudo consultar la comparación con EA');
  await expect(page.locator('#no-notices')).toBeVisible();
  await expect(page.locator('#notices-count')).toBeHidden();
});

test('si falla la carga al cambiar de club, no quedan datos del club anterior', async ({ page, baseURL }) => {
  const ranking = rankingOf(makeFixture({ matches: 10 }).timeline);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs });
    if (url.pathname.endsWith('/rpc/person_stats')) {
      return route.request().postDataJSON().p_club_id === 1 ? route.fulfill({ json: ranking }) : route.fulfill({ status: 500, json: {} });
    }
    const second = url.searchParams.get('club_id') === 'eq.2';
    if (recentRequest(url)) return route.fulfill({ json: second ? panelGames : [] });
    if (snapshotRequest(url)) return route.fulfill({ json: second ? panelSnapshots : [] });
    if (url.pathname.endsWith('/club_seasons')) return route.fulfill({ json: second ? [panelSeason] : [] });
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('#club-season')).toContainText('en total');
  await expect(page.locator('#view-ranking')).toBeVisible();
  await page.locator('#open-club').click();
  await clubChoice(page, 2).click();
  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#view-ranking')).toBeHidden();
  await expect(page.locator('#club-name')).toHaveText(clubs[1].name);
  await expect(page.locator('#club-season')).not.toContainText('partido');
  await expect(page.locator('#recent-games')).toContainText('Rival 0');
  await expect(page.locator('#club-level')).toContainText('1.080');
  // El buscador tampoco ofrece jugadores del club anterior.
  await page.keyboard.press('Control+k');
  await page.locator('#view-search-input').fill(ranking[0].person_name);
  await expect(
    page
      .locator('#view-search')
      .getByRole('option')
      .filter({ has: page.getByText('Jugador', { exact: true }) }),
  ).toHaveCount(0);
  await page.locator('#close-search').click();
  await page.locator('#open-club').click();
  await clubChoice(page, 1).click();
  await expect(page.locator('#club-season')).toContainText('en total');
  await expect(page.locator('#view-ranking')).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();
});

test('las respuestas del club anterior no reemplazan el resumen ni sus avisos', async ({ page, baseURL }) => {
  const stale = (url) => url.searchParams.get('club_id') === 'eq.1' && (recentRequest(url) || snapshotRequest(url) || url.pathname.endsWith('/v_reconciliation'));
  const { promise: release, resolve } = Promise.withResolvers();
  let pending = 0;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs });
    if (stale(url)) {
      pending++;
      await release;
      const data = recentRequest(url) ? panelGames : snapshotRequest(url) ? panelSnapshots : [{ status: 'faltan' }];
      return route.fulfill({ json: data });
    }
    return route.fulfill({ json: [] });
  });
  try {
    await page.goto('/');
    await page.locator('#dismiss-release-update').click();
    await expect.poll(() => pending).toBe(3);
    await page.locator('#open-club').click();
    await clubChoice(page, 2).click();
    await expect(page.locator('#recent-games')).toContainText('Todavía no hay partidos');
    const oldResponses = [recentRequest, snapshotRequest, (url) => url.pathname.endsWith('/v_reconciliation')].map((matches) =>
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return stale(url) && matches(url);
      }),
    );
    resolve();
    await Promise.all(oldResponses.map(async (response) => (await response).finished()));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(page.locator('#club-name')).toHaveText(clubs[1].name);
    await expect(page.locator('#recent-games')).toContainText('Todavía no hay partidos');
    await expect(page.locator('#club-level')).toContainText('Todavía no hay registros de nivel');
    await expect(page.locator('#summary-quality')).toContainText('Todavía no hay registros para comparar con EA');
    await expect(page.locator('#recon-alert')).toHaveAttribute('hidden', '');
  } finally {
    resolve();
  }
});

test('buscar jugadores, datos añadidos, ficha abierta y controles sin efecto', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 20 });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  const idle = () => expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  await idle();
  const mobile = page.viewportSize().width < 760;

  // Datos añadidos: en la tarjeta o en la tabla, y se quitan desde el menú.
  const picker = page.locator('#col-picker');
  await picker.locator('summary').first().click();
  // Los temas vienen plegados; la búsqueda no distingue tildes y abre los que coinciden.
  const options = picker.locator('.picker-option:visible');
  await expect(options).toHaveCount(0);
  const search = page.locator('#col-picker-search');
  await search.fill('aereos');
  await expect(options.first()).toContainText('Duelos aéreos');
  await search.fill('zzz');
  await expect(picker).toContainText('Ningún dato coincide');
  await search.fill('');
  await expect(options).toHaveCount(0);
  await picker.locator('.picker-theme > summary').first().click();
  await expect(options).not.toHaveCount(0);
  await picker.locator('[data-kind="abs"]').click();
  await expect(page.locator('#col-picker-count')).toHaveText('filtrados');
  await picker.locator('[data-kind="abs"]').click();
  await expect(page.locator('#col-picker-count')).toHaveText('');
  await options.first().locator('.picker-item').click();
  await expect(picker.locator('.picker-added')).toHaveCount(1);
  await expect(page.locator('#col-picker-count')).toHaveText('+1');
  const stats = page.locator('.rank-card').first().locator('.rank-card-stats > div');
  if (mobile) await expect(stats).toHaveCount(5);
  await picker.locator('.picker-added').click();
  await expect(picker.locator('.picker-added')).toHaveCount(0);
  if (mobile) await expect(stats).toHaveCount(4);
  await picker.locator('summary').first().click();

  // El buscador encuentra jugadores y abre su ficha.
  await page.locator('#open-search').click();
  await page.locator('#view-search-input').fill('jugador b');
  await expect(
    page
      .locator('#view-search')
      .getByRole('option')
      .filter({ hasText: /Jugador B.*Jugador$/ }),
  ).toHaveCount(1);
  await page.keyboard.press('Enter');
  const person = page.locator('#person-detail');
  await expect(person.getByRole('heading', { name: 'Jugador B' })).toBeVisible();
  await expect(person).toBeInViewport();
  await idle();

  // Una recarga con la ficha abierta no mueve la pantalla.
  await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await chooseView(page, 'club');
  await idle();
  await expect(person).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);

  // Sin gráficas, la tabla semanal del club sigue a la vista.
  await page.locator('#open-filters').click();
  await page.locator('#filters-panel').getByText('Gráficas', { exact: true }).click();
  await page.locator('#filters-panel .primary-btn').click();
  await chooseView(page, 'progress');
  await expect(page.locator('#club-trends')).toBeVisible();

  // Intercambiar no aplica al promedio del equipo.
  await chooseView(page, 'h2h');
  await expect(page.locator('#h2h-swap')).toBeEnabled();
  await page.locator('#h2h-b').selectOption({ index: 0 });
  await expect(page.locator('#h2h-swap')).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('si no cargan las actuaciones, lo dice y no anuncia los datos como actualizados', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  let failing = false;
  let latest = { match_id: '10', first_collected_at: '2026-12-01T10:00:00Z' };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/matches') && url.searchParams.get('select')?.includes('player_match_stats!inner')) return route.fulfill({ json: [latest] });
    if (failing && url.pathname.endsWith('/v_player_match_stats')) return route.fulfill({ status: 500, json: {} });
    return route.fulfill({ json: { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline }[url.pathname.split('/').pop()] ?? [] });
  });
  const check = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const error = page.locator('#error');
  await page.goto('/?view=lineup');
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  await expect(error).toBeHidden();
  failing = true;
  latest = { match_id: '11', first_collected_at: '2026-12-01T10:15:00Z' };
  await check();
  await expect(error).toContainText('No cargaron las actuaciones');
  await expect(page.locator('#lineup')).not.toContainText('Hace falta que alguien');
  await expect(page.locator('#new-matches')).toBeHidden();
  // La siguiente revisión vuelve a intentar sin que nadie toque nada.
  failing = false;
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  await check();
  await expect(page.locator('#new-matches')).toContainText('Datos actualizados con partidos nuevos');
  await expect(error).toBeHidden();
  // Si falla al cambiar un filtro, también se reintenta sin partidos nuevos.
  failing = true;
  await page.locator('#open-filters').click();
  await page.locator('.chip').getByText('Amistoso').click();
  await expect(error).toContainText('No cargaron las actuaciones');
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  failing = false;
  await check();
  await expect(error).toBeHidden();
});

test('volver a un club ya visitado detecta sus partidos nuevos', async ({ page, baseURL }) => {
  const latest = { 1: { match_id: '10', first_collected_at: '2026-12-01T10:00:00Z' }, 2: { match_id: '20', first_collected_at: '2026-12-01T10:00:00Z' } };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname.endsWith('/clubs')) return route.fulfill({ json: clubs });
    // Solo cuentan los partidos que ya tienen estadísticas de jugadores.
    if (url.pathname.endsWith('/matches') && url.searchParams.get('select')?.includes('player_match_stats!inner')) return route.fulfill({ json: [latest[url.searchParams.get('club_id').slice(3)]] });
    return route.fulfill({ json: [] });
  });
  const check = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  await chooseClub(page, 2);
  await expect(page.locator('#club-name')).toHaveText('Sur');
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  latest[1] = { match_id: '11', first_collected_at: '2026-12-01T10:15:00Z' };
  await chooseClub(page, 1);
  await expect(page.locator('#club-name')).toHaveText('Norte');
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  await check();
  await expect(page.locator('#new-matches')).toContainText('Datos actualizados con partidos nuevos');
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

test('Mejor jugador avisa de los partidos sin guardar y enlaza a su detalle', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const recon = [
    { status: 'faltan', person_id: 1, member_name: 'JugadorA', first_date: '2026-11-16', diff_games: -2 },
    { status: 'faltan', person_id: 2, member_name: 'JugadorB', first_date: '2026-11-16', diff_games: -1 },
    { status: 'ok', person_id: 3, member_name: 'JugadorC', first_date: '2026-11-16', diff_games: 0 },
  ];
  let mode = 'missing';
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').pop();
    if (name === 'v_reconciliation') {
      if (mode === 'error') return route.fulfill({ status: 503, json: {} });
      return route.fulfill({ json: mode === 'missing' && url.searchParams.get('club_id') === 'eq.1' ? recon : [] });
    }
    return route.fulfill({ json: { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline }[name] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'best');
  const item = (name) => page.locator('.best-item').filter({ hasText: name });
  await expect(item('Jugador A').locator('.best-row')).toContainText('2 posibles partidos sin guardar');
  await expect(item('Jugador B').locator('.best-row')).toContainText('1 posible partido sin guardar');
  await expect(page.locator('.best-row .best-missing')).toHaveCount(2);
  await expect(page.locator('#best-leader-note')).not.toContainText('Comprobando');
  const scores = await page.locator('.best-score').allTextContents();

  await item('Jugador A').locator('.best-row').click();
  const note = item('Jugador A').locator('.best-detail .best-missing');
  await expect(note).toContainText('EA cuenta 2 partidos más');
  await expect(note).toContainText('No cuentan en el puntaje');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await note.getByRole('link').click();
  await expect(page.locator('#current-view')).toHaveText('Verificación');
  const heading = page.locator('#partidos-sin-guardar');
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  // Visible de verdad: debajo de la cabecera fija.
  const top = (locator) => locator.evaluate((node) => node.getBoundingClientRect());
  await expect.poll(async () => (await top(heading)).top - (await top(page.locator('.topbar'))).bottom).toBeGreaterThanOrEqual(0);
  await page.goBack();
  await expect(page.locator('#current-view')).toHaveText('Mejor jugador');

  // El enlace también funciona al abrirlo directamente.
  await page.goto('/#partidos-sin-guardar');
  await page.reload();
  await expect(heading).toBeFocused();

  // Tocar a un jugador en la tabla abre su ficha en Ranking, sin saltar a Mejor jugador.
  await page.locator('#recon-table tbody tr').first().click();
  await expect(page.locator('#person-detail')).toBeVisible();
  await expect(page).not.toHaveURL(/#/);
  await expect(page.locator('#current-view')).toHaveText('Ranking');

  // Sin faltantes o sin respuesta, el ranking es el mismo y no hay nota.
  for (mode of ['none', 'error']) {
    await page.goto('/');
    await page.reload();
    await chooseView(page, 'best');
    await expect(page.locator('#best-leader-note')).not.toContainText('Comprobando');
    await expect(page.locator('.best-missing')).toHaveCount(0);
    expect(await page.locator('.best-score').allTextContents()).toEqual(scores);
  }
});

test('Mejor jugador enmarca los empates técnicos en cualquier puesto', async ({ page, baseURL }) => {
  // Un doble con las mismas actuaciones empata siempre con el original.
  let timeline;
  const withDouble = (id) => {
    const base = makeFixture({ matches: 40 }).timeline.filter((t) => t.person_id !== 6);
    return base.flatMap((t) => (t.person_id === id ? [t, { ...t, person_id: 7, person_name: 'Jugador Doble', playername: 'JugadorDoble' }] : [t]));
  };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  for (const [id, original, leads] of [
    [4, 'Jugador D', false],
    [1, 'Jugador A', true],
  ]) {
    timeline = withDouble(id);
    await page.goto('/');
    const notice = page.locator('#dismiss-release-update');
    if (await notice.isVisible()) await notice.click();
    await chooseView(page, 'best');
    await expect(page.locator('.best-sure > summary').first()).toContainText('Empates técnicos');
    const group = page.locator('.best-tie-group').filter({ hasText: 'Jugador Doble' });
    await expect(group.locator('.best-item')).toHaveCount(2);
    await expect(group).toContainText(new RegExp(original + '(?!oble)'));
    await expect(group.locator('.best-place.m1, .best-place.m2, .best-place.m3')).toHaveCount(0);
    if (leads) {
      await expect(page.locator('#best-leader-note')).toContainText('Empate técnico entre');
      await expect(group.locator('.best-tie')).toHaveCount(0);
      await expect(group).toContainText('Al frente en el');
    } else {
      await expect(page.locator('#best-leader-note')).not.toContainText('Empate técnico');
      await expect(group.locator('.best-tie')).toHaveText(/^Empate técnico · Puestos \d\.º [ya] \d\.º$/);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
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
  await chooseView(page, 'lineup');
  const lineup = page.getByRole('region', { name: 'Cómo nos fue con esta alineación' });
  await expect(lineup.locator('dd')).toHaveText(['4', '4-0-0', /±/, /2.*–.*1/]);
  await expect(lineup).toContainText('menos de 5 PJ con esta alineación exacta');
  const pair = lineup.getByRole('listitem');
  await expect(pair).toHaveCount(1);
  await expect(pair).toContainText(/Jugador 1\s*MED/);
  await expect(pair).toContainText(/Jugador 2\s*DEF/);
  await expect(pair).toContainText(/9 PJ.*±/);
  // Los resultados por posición están en «Todos los datos».
  await expect(page.locator('.lineup-why .why-more li.muted').filter({ hasText: /De delantero.*3 PJ.*±/ })).toHaveCount(1);
  const scale = lineup.locator('.pair-scale');
  expect(await scale.evaluate((el) => el.lastElementChild.getBoundingClientRect().left - el.firstElementChild.getBoundingClientRect().right)).toBeGreaterThanOrEqual(4);
  await checkWidth('Alineación con parejas');
  await page.getByRole('group', { name: 'Quiénes juegan' }).getByRole('button', { name: 'Jugador 3' }).click();
  await expect(lineup.locator('dd')).toHaveText(['5', '2-0-3', /±/, /–/]);
  await expect(pair).toHaveCount(0);
  // Las formaciones señaladas se aclaran, y la elegida no cambia sola.
  const formation = page.locator('#lineup-formation');
  await expect(page.locator('.lineup-formation-note')).toHaveText(/No predice el resultado|no se señala ninguna|Ninguna formación/);
  await expect(formation).toHaveValue('4-3-3-holding');
  await expect(formation.locator('option')).toHaveCount(29);
  // En una columna se abre una ficha; en el computador, todas.
  const reasons = page.getByLabel('Motivos por jugador');
  const cards = page.locator('.lineup-why[data-person]');
  const phone = page.viewportSize().width <= 760;
  // En una columna, las fichas van entre la cancha y los resultados.
  const [field, side, outcomes] = await Promise.all(['.pitch', '.lineup-side', '.lineup-outcomes'].map((block) => page.locator(block).boundingBox()));
  expect(outcomes.y).toBeGreaterThanOrEqual(phone ? side.y + side.height : field.y + field.height);
  if (phone) expect(side.y).toBeGreaterThanOrEqual(field.y + field.height);
  else {
    expect(side.x).toBeGreaterThanOrEqual(field.x + field.width);
    expect(outcomes.y - field.y - field.height).toBeLessThanOrEqual(13);
  }
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ visible: true })).toHaveCount(phone ? 1 : 2);
  if (!phone) {
    // En un monitor 1440p, las fichas van en dos columnas.
    const size = page.viewportSize();
    await page.setViewportSize({ width: 2560, height: 1300 });
    const [first, second] = await Promise.all([0, 1].map((i) => cards.nth(i).boundingBox()));
    expect(second.y).toBe(first.y);
    expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
    await page.setViewportSize(size);
  }
  await page.locator('.pitch-spot.human').filter({ hasText: 'Jugador 2' }).click();
  await expect(cards.filter({ hasText: 'Jugador 2' })).toBeVisible();
  await expect(cards.filter({ visible: true })).toHaveCount(phone ? 1 : 2);
  // La elección en el menú se recuerda al recargar.
  await reasons.selectOption(phone ? 'all' : '1');
  await page.reload();
  await chooseView(page, 'lineup');
  await expect(reasons).toHaveValue(phone ? 'all' : '1');
  await expect(cards.filter({ visible: true })).toHaveCount(phone ? 3 : 1);
  // Si la persona elegida sale un momento, su ficha vuelve con ella.
  await reasons.selectOption('1');
  const player = page.getByRole('group', { name: 'Quiénes juegan' }).getByRole('button', { name: 'Jugador 1' });
  await player.click();
  await expect(reasons).toHaveValue(phone ? '2' : 'all');
  await player.click();
  await expect(reasons).toHaveValue('1');
  await reasons.selectOption('all');
  await page.getByRole('group', { name: 'Quiénes juegan' }).getByRole('button', { name: 'Jugador 3' }).click();
  // El menú Puesto está en todas las fichas, también con el arquetipo en Automático.
  const slot = page.getByLabel('Puesto de Jugador 1');
  await expect(page.locator('.lineup-why')).toHaveCount(await page.locator('[id^=lineup-slot-]:not([id$=-note])').count());
  await expect(slot.locator('option[value=cb]')).toBeDisabled();
  const before = await slot.locator('option').allTextContents();
  await slot.selectOption('st');
  await expect(page.locator('.pitch-spot.human').filter({ hasText: 'Jugador 1' })).toContainText('DC');
  await expect(page.locator('#lineup-slot-1-note')).toContainText(/Elegido a mano|Puesto sin confirmar/);
  await expect(slot).toBeFocused();
  await checkWidth('Alineación con un puesto elegido');
  await slot.selectOption('');
  expect(await slot.locator('option').allTextContents()).toEqual(before);
  await page.getByLabel('Arquetipo de Jugador 1').selectOption('12');
  await expect(lineup.locator('dd')).toHaveText(['3', '0-0-3', /±/, /–/]);
  // El plan de equipo viene apagado, respeta el presupuesto y se recuerda al recargar.
  const planSwitch = page.getByRole('checkbox', { name: 'Plan de equipo*' });
  const plan = page.getByRole('region', { name: 'Plan de equipo' });
  const planLine = page.locator('.pitch-line-tag');
  await expect(planSwitch).not.toBeChecked();
  await expect(plan).toHaveCount(0);
  await expect(planLine).toHaveCount(0);
  const cardCount = await page.locator('.lineup-why').count();
  await page.locator('label.switch').filter({ has: planSwitch }).click();
  await expect(planSwitch).toBeChecked();
  await expect(planLine).toHaveText(/^Línea \d+$/);
  await expect(page.locator('.lineup-why')).toHaveCount(cardCount);
  const facilities = plan.locator('.team-plan-list li');
  await expect(facilities.first()).toBeVisible();
  const reputation = plan.getByLabel('Reputación del club');
  const spent = plan.locator('.team-plan-sum');
  await expect(spent).toHaveText(/ por (1,0 M|\d+ mil)$/);
  await reputation.selectOption('10');
  await expect(reputation).toBeFocused();
  await expect(spent).toHaveText(/ por 2,[0-5] M$/);
  await checkWidth('Alineación con el plan de equipo');
  await page.reload();
  await chooseView(page, 'lineup');
  await expect(planSwitch).toBeChecked();
  await expect(reputation).toHaveValue('10');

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
  await page.addInitScript(() => {
    localStorage.setItem('proclubs-stats:prefs', JSON.stringify({ hiddenCharts: ['rk-scatter', 'compare-chart', 'impact-chart'] }));
  });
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
  const toggles = page.locator('.chart-toggle');
  await expect(toggles).toHaveCount(4);
  await expect(page.locator('.chart-card .chart-toggle')).toHaveCount(0);
  expect(await toggles.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-controls')))).toEqual(['impact-chart', 'pairs-matrix', 'matches-chart', 'club-weekly']);
  await expect(toggles.and(page.locator('[aria-controls="impact-chart"]'))).toHaveAttribute('aria-expanded', 'false');
  const tab = (view) => chooseView(page, view);
  const nav = page.locator('.view:visible .section-nav');
  for (const view of ['ranking', 'best', 'roles', 'pairs', 'matches', 'findings']) {
    await tab(view);
    if (view === 'matches') await expect(nav.locator('[aria-pressed=true]')).toHaveText('Historial');
    for (const button of await nav.locator('button').all()) {
      await button.click();
      if ((await button.innerText()) === 'Dispersión') {
        await expect(page.locator('#rk-scatter svg')).toBeVisible();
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
  if (await page.locator('.quick-views').isVisible()) {
    await first.click();
    await expect(page.locator('#person-detail')).toBeVisible();
    await nav.getByText('Dispersión').click();
    await page.getByLabel('Cerrar detalle del jugador').click();
    await expect(page.locator('.quick-views [data-area=players]')).toBeFocused();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  }
  await tab('h2h');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.locator('main').evaluate((main) => main.getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom)).toBe(0);
  await page.locator('.duel-jumps').getByText('Ataque', { exact: true }).click();
  await expect(page.locator('[data-group="Ataque"]')).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

test('Partidos muestra el marcador y los jugadores sin deslizar', async ({ page, baseURL }) => {
  const played_at = new Date(Date.UTC(2026, 10, 20, 4, 46)).toISOString();
  const game = {
    match_id: '900',
    played_at,
    match_type: 'friendlyMatch',
    opponent_club_id: 77,
    opponent_name: 'Deportivo Rival De Nombre Larguísimo',
    opponent_skill_rating: 1689,
    opponent_division: null,
    outcome: 'win',
    goals_for: 14,
    goals_against: 10,
    winner_by_dnf: false,
  };
  const people = ['Jugador_De_Nombre_Largo_1', 'Jugador_De_Nombre_Largo_2'].map((person_name, i) => ({
    ...makeFixture().timeline[0],
    ...game,
    person_id: i + 1,
    player_id: i + 1,
    person_name,
    playername: person_name,
    position: 'midfielder',
    rating: 9.4,
    goals: 7,
    assists: 5,
    shots: 12,
    saves: 2,
    passes_made: 20,
    pass_attempts: 25,
    is_mom: i === 0,
    incomplete: true,
    team_size: 2,
    club_division: 3,
    dribbles_exp: 8,
    interceptions_exp: 3,
  }));
  const data = { clubs, matches: [game], person_stats: rankingOf(people), v_player_match_stats: people };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'matches');
  const phone = page.viewportSize().width < 641;
  const table = page.locator('#matches-table');
  const extra = () => table.evaluate((node) => node.parentElement.scrollWidth - node.parentElement.clientWidth);
  const row = table.locator(':scope > tbody > tr').first();
  await expect(row).toContainText('Abandonado');
  await expect(row.locator('.score-cell strong')).toHaveText('14 – 10');
  if (phone) expect(await extra(), 'lista cerrada').toBeLessThanOrEqual(0);
  await row.click();
  const open = table.locator('.match-players');
  const headers = open.locator('th:visible');
  await expect(headers).toHaveText(
    phone ? ['Jugador', 'Pos.', 'Calif.', 'G', 'A'] : ['Jugador', 'Pos.', 'Calif.', 'G', 'A', 'Tiros', 'Pases', 'Entradas', 'Atajadas', 'MVP', 'Regates*', 'Intercep.*'],
  );
  // Lo que se oculta en la lista se ve al abrir el partido; en el computador ya tiene columna.
  const hidden = open.getByText('jugadores del club 2');
  await expect(hidden).toBeVisible({ visible: phone });
  if (phone) {
    await expect(hidden).toContainText('división del club');
    await expect(hidden).toContainText('nivel del rival 1.689');
    expect(await extra(), 'partido abierto').toBeLessThanOrEqual(0);
  }
  await open.locator('tr.clickable').first().click();
  const detail = open.locator('.match-player-detail');
  for (const label of ['Tiros', 'Atajadas', 'Regates*', 'Intercepciones*', 'MVP del partido']) await expect(detail.getByText(label, { exact: true })).toBeVisible();
  if (phone) expect(await extra(), 'jugador abierto').toBeLessThanOrEqual(0);
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(open).toHaveCount(0);
  await expect(row).toHaveAttribute('aria-expanded', 'false');
});

test('Ranking se filtra por posición y arquetipo en todas sus secciones', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 30 });
  const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  const ready = Promise.withResolvers();
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    await ready.promise;
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  // El navegador abre el panel incluso antes de que se inicialice la cabecera.
  await page.locator('#open-filters').click();
  await expect(page.locator('#filters-panel .primary-btn')).toBeInViewport({ ratio: 1 });
  ready.resolve();
  const mobile = page.viewportSize().width <= 700;
  const people = page.locator(mobile ? '#ranking-cards .rank-card' : '#ranking-table tbody tr');
  await expect(people).toHaveCount(6);
  const played = (position, arch) => timeline.filter((t) => t.position === position && (arch == null || t.archetype_id === arch));
  const ids = (rows) => new Set(rows.map((t) => t.person_id)).size;

  const panel = page.locator('#filters-panel');
  const pick = (name) => panel.getByRole('button', { name, exact: true }).click();
  await expect(panel.locator('.primary-btn')).toBeInViewport({ ratio: 1 });
  await pick('Mediocampista');
  await expect(people).toHaveCount(ids(played('midfielder')));
  // C es delantero y a veces juega de medio: solo cuentan esos partidos.
  const games = played('midfielder').filter((t) => t.person_id === 3).length;
  const c = people.filter({ hasText: 'Jugador C' });
  if (mobile) await expect(c.locator('.rank-card-stats > div').last().locator('.v')).toHaveText(String(games));
  else await expect(c.locator('td').nth(4)).toHaveText(String(games));

  await pick('Reciclador');
  await expect(people).toHaveCount(1);
  await expect(page.locator('#rank-role-note')).toContainText(': ' + new Set(played('midfielder', 7).map((t) => t.match_id)).size + '.');
  // Nadie usó ese arquetipo de delantero: se quita solo en vez de dejar la tabla vacía.
  await expect(page.locator('#filters-count')).toHaveText('2');
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await pick('Delantero');
  await expect(panel.getByRole('button', { name: 'Todos', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#filters-count')).toHaveText('1');
  await page.locator('#filters-panel .primary-btn').click();
  await expect(people).toHaveCount(ids(played('forward')));

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Quitar filtro: Ranking: Delantero', exact: true }).click();
  await expect(people).toHaveCount(6);
  await expect(page.locator('#filters-count')).toBeHidden();
  await page.locator('#open-filters').click();
  await pick('Defensa');
  await page.locator('#filters-panel .primary-btn').click();
  await chooseView(page, 'matches');
  await page.locator('#open-filters').click();
  await expect(page.locator('#rank-role')).toBeHidden();
  await expect(page.locator('#filters-count')).toBeHidden();
  await page.locator('#filters-panel .primary-btn').click();
  await chooseView(page, 'ranking');
  await page.locator('#open-filters').click();
  await expect(panel.getByRole('button', { name: 'Defensa', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await pick('Restablecer filtros');
  await expect(panel.getByRole('button', { name: 'Todas', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('Compartir crea la imagen de una sola parte, sin controles ni instrucciones', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const ids = [...new Set(timeline.map((t) => t.match_id))].slice(0, 2);
  const matches = ids.map((match_id, i) => ({
    match_id,
    played_at: new Date(Date.UTC(2026, 10, 20 - i, 4)).toISOString(),
    match_type: 'leagueMatch',
    opponent_club_id: 70 + i,
    opponent_name: 'Rival número ' + (i + 1),
    outcome: 'win',
    goals_for: 3,
    goals_against: 1,
  }));
  const data = { clubs, matches, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // La imagen sale de este texto: así se comprueba qué lleva sin comparar píxeles.
  await page.addInitScript(() => {
    const original = XMLSerializer.prototype.serializeToString;
    XMLSerializer.prototype.serializeToString = function (node) {
      window['sharedText'] = node.textContent;
      return original.call(this, node);
    };
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const rows = data[url.pathname.split('/').pop()] ?? [];
    const keep = (key) => (row) => !url.searchParams.get(key)?.startsWith('eq.') || url.searchParams.get(key) === 'eq.' + row[key];
    return route.fulfill({ json: rows === timeline ? rows.filter(keep('person_id')).filter(keep('match_id')) : rows });
  });
  const share = async (button) => {
    const download = page.waitForEvent('download');
    await button.click();
    const file = (await download).suggestedFilename();
    await expect(button).toBeEnabled();
    await expect(page.locator('.share-piece')).toHaveCount(0);
    const text = await page.evaluate(() => window['sharedText']);
    expect(text).not.toMatch(/Compartir|Toca |¿Cómo se calcula\?/);
    return { file, text };
  };
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'matches');
  await page.locator('#matches-table > tbody > tr').first().click();
  const match = await share(page.locator('.match-players').getByRole('button', { name: 'Compartir' }));
  expect(match.file).toContain('Rival número 1');
  expect(match.text).toContain('Rival número 1');
  expect(match.text).not.toContain('Rival número 2');
  expect(match.text).not.toContain('Todas las fechas');
  await noOverflow();

  await chooseView(page, 'best');
  const items = page.locator('.best-item');
  await expect(items.nth(1)).toBeVisible();
  const [first, second] = await items.locator('.best-row').evaluateAll((rows) => rows.map((row) => row.querySelector('.best-name').firstChild.textContent));
  await items.first().locator('.best-row').click();
  const best = await share(items.first().getByRole('button', { name: 'Compartir' }));
  expect(best.text).toContain('Mejor jugador*');
  expect(best.text).toContain(first);
  expect(best.text).not.toContain(second);
  expect(best.text).toContain('Todas las fechas');

  await chooseView(page, 'ranking');
  await page.locator('#ranking-table tbody tr.clickable:visible,.rank-card:visible').first().click();
  const person = page.locator('#person-detail');
  const name = await person.locator('.detail-head h2').innerText();
  const card = await share(person.locator('.detail-actions .share-btn'));
  expect(card.text).toContain(name);
  expect(card.text).toContain('V-E-D');
  expect(card.text).not.toContain('Su aporte');
  const contribution = person.locator('.contribution .share-btn');
  await expect(contribution).toHaveCount(1);
  const block = await share(contribution);
  expect(block.file).toContain(name + ' - Su aporte');
  expect(block.text).toContain(name);
  expect(block.text).not.toContain('V-E-D');
  await person.locator('#detail-tab-rendimiento').click();
  await expect(person.locator('#panel-rendimiento .chart .share-btn').first()).toBeVisible();
  // El ícono conserva su tamaño también dentro de las gráficas.
  expect(await person.locator('.share-btn svg').evaluateAll((icons) => icons.every((icon) => icon.getBoundingClientRect().width <= 14))).toBe(true);
  await noOverflow();
  expect(errors).toEqual([]);
});

test('Compartir deja elegir partes, partidos y columnas', async ({ page, baseURL }, testInfo) => {
  const { timeline } = makeFixture({ matches: 40 });
  const ids = [...new Set(timeline.map((t) => t.match_id))].slice(0, 12);
  const matches = ids.map((match_id, i) => ({
    match_id,
    played_at: new Date(Date.UTC(2026, 10, 20 - i, 4)).toISOString(),
    match_type: 'leagueMatch',
    opponent_club_id: 70 + i,
    opponent_name: 'Rival número ' + (i + 1) + '.',
    outcome: 'win',
    goals_for: 3,
    goals_against: 1,
    opponent_skill_rating: 1000 + 10 * i,
  }));
  const data = { clubs, matches, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const original = XMLSerializer.prototype.serializeToString;
    XMLSerializer.prototype.serializeToString = function (node) {
      window['sharedText'] = node.textContent;
      return original.call(this, node);
    };
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    // El nivel del club llega en su propia consulta, como en la API.
    if (url.searchParams.get('select') === 'match_id,first_collected_at,club_skill_rating')
      return route.fulfill({ json: matches.map(({ match_id }) => ({ match_id, first_collected_at: '2026-01-01T00:00:00Z', club_skill_rating: 1050 })) });
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  const dialog = page.locator('#share-image');
  const option = (name) => dialog.locator('#share-options').getByRole('button', { name, exact: true });
  const text = async () => {
    await expect(dialog.locator('#share-preview')).toHaveAttribute('aria-busy', 'false');
    return page.evaluate(() => window['sharedText']);
  };
  const close = async (button) => {
    await dialog.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  };

  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await chooseView(page, 'matches');
  await expect(page.locator('#matches-table > tbody > tr.clickable')).toHaveCount(12);
  const shareMatches = page.locator('#view-matches [data-section="Historial"] .card-head .share-btn');
  await shareMatches.click();
  await expect(dialog).toBeVisible();
  // Empieza solo con la lista, que es la última parte marcada y no se puede quitar.
  await expect(option('Lista')).toHaveAttribute('aria-pressed', 'true');
  await expect(option('Lista')).toBeDisabled();
  await expect(option('Gráfica')).toHaveAttribute('aria-pressed', 'false');
  let shared = await text();
  expect(shared).toContain('Últimos 5 de 12 partidos.');
  expect(shared).toContain('Rival número 5.');
  expect(shared).not.toContain('Rival número 6.');
  expect(shared).not.toContain('Nivel del rival menos el nuestro');
  // Toques seguidos: vale la última selección.
  await page.evaluate(() => {
    const buttons = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('#share-options button')]);
    for (const label of ['Últimos 10', 'Los 12 de la lista', 'Últimos 10', 'Gráfica']) buttons.find((button) => button.textContent === label).click();
  });
  shared = await text();
  expect(shared).toContain('Últimos 10 de 12 partidos.');
  expect(shared).toContain('Rival número 10.');
  expect(shared).not.toContain('LigaRival número 11.');
  expect(shared).toContain('Nivel del rival menos el nuestro');
  await option('Lista').click();
  await expect(dialog.getByRole('group', { name: 'Partidos' })).toBeHidden();
  shared = await text();
  expect(shared).not.toContain('LigaRival número 1.');
  const download = page.waitForEvent('download');
  await dialog.getByRole('link', { name: 'Descargar imagen' }).click();
  expect((await download).suggestedFilename()).toMatch(/^Partidos - .*\.png$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await close(shareMatches);

  if (testInfo.project.name === '1280') {
    await chooseView(page, 'ranking');
    const shareRanking = page.locator('#view-ranking .table-card .card-head .share-btn').first();
    await shareRanking.click();
    await expect(dialog).toBeVisible();
    const summary = dialog.locator('.share-cols > summary');
    await expect(summary).toHaveText(/^Columnas · 8 de \d+$/);
    expect(await text()).toMatch(/Hay \d+ columnas más en el tablero\./);
    await summary.click();
    // La columna que ordena la tabla sale siempre: no aparece entre las opciones.
    await expect(option('Calif.')).toHaveCount(0);
    expect(await text()).toContain('Calif.');
    await expect(option('PJ')).toHaveAttribute('aria-pressed', 'true');
    await option('Marcar todas').click();
    expect(await text()).not.toContain('en el tablero.');
    await close(shareRanking);
  }
  expect(errors).toEqual([]);
});

test('un enlace abre el dato, la ficha, el partido o los últimos partidos', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const old = { ...timeline[0], match_id: 'viejo', played_at: '2026-09-25T02:00:00Z', opponent_name: 'Rival viejo' };
  const games = [...new Map(timeline.map((t) => [t.match_id, { ...t, opponent_name: 'Rival ' + t.match_id }])).values()].sort((a, b) => b.played_at.localeCompare(a.played_at));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').pop();
    if (name === 'matches') {
      if (url.searchParams.get('match_id') === 'eq.viejo') return route.fulfill({ json: [old] });
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 1000);
      return route.fulfill({ json: games.slice(offset, offset + limit) });
    }
    const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
    return route.fulfill({ json: data[name] ?? [] });
  });
  const open = async (query) => {
    await page.goto('/' + query);
    const news = page.locator('#dismiss-release-update');
    if (await news.isVisible()) await news.click();
    await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
    // El destino ya se abrió: no queda en la dirección, para que recargar no lo repita.
    await expect(page).not.toHaveURL(/dato=|jugador=|partido=/);
    await expect(page).toHaveURL(/club=2/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  };
  const mobile = page.viewportSize().width < 760;

  // Un dato que no se muestra por defecto, de menos a más.
  await open('?club=2&dato=possession_lost_exp&orden=asc&ultimos=7&minimo=3');
  await expect(page.locator('#view-ranking')).toBeVisible();
  if (mobile) await expect(page.locator('#ranking-cards .rank-card').first().locator('.sorted')).toBeInViewport();
  else {
    await expect(page.locator('#ranking-table th[aria-sort]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.locator('#ranking-table th[aria-sort]')).toBeInViewport();
  }
  await expect(page.locator('#last-n')).toHaveValue('7');
  await expect(page.locator('#min-matches')).toHaveValue('3');

  await open('?club=2&jugador=' + timeline[0].person_id);
  await expect(page.locator('#person-detail')).toContainText(timeline[0].person_name);

  // Un partido más viejo que los que se ven al entrar.
  await open('?club=2&partido=' + games[30].match_id);
  await expect(page.locator('#view-matches')).toBeVisible();
  const row = page.locator('tr.clickable', { hasText: 'Rival ' + games[30].match_id });
  await expect(row).toBeInViewport();
  await expect(row).toHaveAttribute('aria-expanded', 'true');

  // Uno que ya no entra en la lista se pide aparte.
  await open('?club=2&partido=viejo');
  await expect(page.locator('tr.clickable', { hasText: 'Rival viejo' })).toBeInViewport();

  // Un destino que no existe deja el dashboard normal.
  await open('?club=2&dato=nada&jugador=999999');
  await expect(page.locator('#view-ranking')).toBeVisible();
  expect(errors).toEqual([]);
});

test('cambiar de sección no espera la revisión de partidos nuevos, y Partidos pide todo a la vez', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const ids = [...new Set(timeline.map((t) => t.match_id))];
  const matches = ids.map((id) => ({ ...timeline.find((t) => t.match_id === id), match_type: 'leagueMatch', opponent_name: 'Rival' }));
  const data = { clubs, matches, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  let hold = false;
  const waiting = [];
  const asked = new Set();
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').pop();
    const latest = name === 'matches' && url.searchParams.get('select')?.includes('player_match_stats!inner');
    if (hold) {
      asked.add(latest ? 'latest' : name);
      await new Promise((resolve) => waiting.push({ latest, resolve }));
    }
    return route.fulfill({ json: latest ? [{ match_id: ids.at(-1), first_collected_at: '2026-12-01T10:00:00Z' }] : (data[name] ?? []) });
  });
  await page.goto('/');
  await page.locator('#dismiss-release-update').click();
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
  hold = true;
  await chooseView(page, 'matches');
  // Ninguna ha respondido y ya están todas pedidas.
  await expect.poll(() => [...asked].sort()).toEqual(['latest', 'matches', 'v_opponent_snapshots', 'v_player_match_stats']);
  waiting.filter((w) => !w.latest).forEach((w) => w.resolve());
  hold = false;
  await expect(page.locator('#matches-table > tbody > tr.clickable').first()).toContainText('Rival');
  waiting.forEach((w) => w.resolve());
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
});

for (const blocked of [false, true])
  test(`las pruebas del orden terminan ${blocked ? 'en la página si el worker no abre' : 'en un worker'}`, async ({ page, baseURL }) => {
    const { timeline } = makeFixture({ matches: 40 });
    const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (blocked && url.pathname.endsWith('/uncertainty-worker.js')) return route.abort();
      if (url.origin === baseURL) return route.continue();
      if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
      return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
    });
    await page.goto('/');
    await page.locator('#dismiss-release-update').click();
    const opened = blocked ? null : page.waitForEvent('worker');
    await chooseView(page, 'best');
    if (opened) expect((await opened).url()).toContain('uncertainty-worker.js');
    await expect(page.locator('#best-leader-note')).not.toContainText('Comprobando');
    await expect(page.locator('#best-leader-note')).toHaveText(/Empate técnico entre|Mejor jugador —|Liderazgo por confirmar/);
  });

test('las gráficas de Partidos y Comparar se dibujan a su tamaño al abrir por enlace', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const ids = [...new Set(timeline.map((t) => t.match_id))];
  const matches = ids.map((id, i) => ({ ...timeline.find((t) => t.match_id === id), match_type: 'leagueMatch', opponent_name: 'Rival', opponent_skill_rating: 1500 + 20 * i }));
  const snapshots = [{ club_id: 101, snapshot_date: '2026-01-01', captured_at: '2026-01-01T00:00:00Z', skill_rating: 1600 }];
  const data = { clubs, matches, person_stats: rankingOf(timeline), v_player_match_stats: timeline, club_snapshots: snapshots };
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  for (const view of ['matches', 'compare']) {
    await page.goto('/?view=' + view);
    const chart = page.locator('#' + view + '-chart');
    await expect(chart.locator('svg')).toBeVisible();
    const [drawn, box] = await chart.evaluate((node) => [node.querySelector('svg').viewBox.baseVal.width, node.clientWidth]);
    expect(drawn, view).toBe(Math.max(280, box));
  }
});

test('Comparar muestra los valores y los partidos sin cursor e incluye a quien jugó en un solo grupo', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 12 });
  const [first, second, third] = rankingOf(timeline);
  const row = (person, bucket, order, matches, rating) => ({ person_id: person.person_id, person_name: person.person_name, bucket, bucket_order: order, matches, avg_rating: rating });
  let split = [row(first, 'Liga', 1, 9, 7.25), row(first, 'Play-off', 2, 3, 8.5), row(second, 'Liga', 1, 4, 6.75), row(second, 'Play-off', 2, 2, 7), row(third, 'Play-off', 2, 5, 9.1)];
  const data = { clubs, person_stats: rankingOf(timeline), v_player_match_stats: timeline };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('proclubs-stats:prefs', JSON.stringify({ hiddenCharts: ['compare-chart'] })));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const name = url.pathname.split('/').pop();
    return route.fulfill({ json: name === 'person_split_stats' ? split : (data[name] ?? []) });
  });
  await page.goto('/?view=compare');
  await page.locator('#split-buttons').getByRole('button', { name: 'Tipo de partido' }).click();
  const box = page.locator('#compare-chart');
  const people = box.locator('.compare-people button');
  const values = box.locator('.compare-values li');
  await expect(people).toHaveCount(3);
  await expect(box.locator('.compare-who strong')).toHaveText(first.person_name);
  await expect(values).toHaveText([/^Liga\s*7,25\s*9 PJ$/, /^Play-off\s*8,50\s*3 PJ$/]);
  await people.filter({ hasText: third.person_name }).click();
  await expect(people.filter({ hasText: third.person_name })).toBeFocused();
  await expect(values).toHaveText([/^Liga\s*—\s*Sin partidos$/, /^Play-off\s*9,10\s*5 PJ$/]);
  await box.locator('.race-line').filter({ hasText: second.person_name }).locator('circle').first().click();
  await expect(box.locator('.compare-who strong')).toHaveText(second.person_name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  // Quien jugó sin tener el dato no se dibuja, pero conserva sus partidos.
  split = [row(first, 'Liga', 1, 9, 7.25), row(first, 'Play-off', 2, 3, 8.5), row(second, 'Liga', 1, 6, null)];
  await page.reload();
  await page.locator('#split-buttons').getByRole('button', { name: 'Tipo de partido' }).click();
  await expect(box.locator('.race-line')).toHaveCount(1);
  await people.filter({ hasText: second.person_name }).click();
  await expect(values).toHaveText([/^Liga\s*—\s*6 PJ$/, /^Play-off\s*—\s*Sin partidos$/]);
  split = [row(second, 'Liga', 1, 6, null)];
  await page.reload();
  await page.locator('#split-buttons').getByRole('button', { name: 'Tipo de partido' }).click();
  await expect(box).toContainText('Nadie tiene este dato');
  await expect(values).toHaveText([/^Liga\s*—\s*6 PJ$/]);
  // Los nombres del eje no se pisan, aunque haya muchos grupos.
  split = [2, 3, 4, 5, 6, 7, 8, 9].map((n) => row(first, n + ' jugadores', n, n, 7));
  await page.reload();
  await page.locator('#split-buttons').getByRole('button', { name: 'Jugadores del club en cancha' }).click();
  await expect(values).toHaveCount(8);
  const overlaps = await box.locator('svg').evaluate((node) => {
    const labels = [...node.querySelectorAll('.axis')].filter((t) => /^\d+( jugadores)?$/.test(t.textContent)).map((t) => t.getBoundingClientRect());
    return labels.length === 8 ? labels.filter((r, i) => i && r.left < labels[i - 1].right).length : -1;
  });
  expect(overlaps).toBe(0);
  // Con un solo grupo también se ven los valores.
  split = [row(first, 'Liga', 1, 9, 7.25), row(second, 'Liga', 1, 4, 6.75)];
  await page.reload();
  await page.locator('#split-buttons').getByRole('button', { name: 'Tipo de partido' }).click();
  await expect(people).toHaveCount(2);
  await expect(values).toHaveText([/^Liga\s*7,25\s*9 PJ$/]);
  await page.evaluate(() => document.body.classList.add('no-charts'));
  await expect(page.locator('#view-compare .charts-off')).toBeVisible();
  await expect(box).toBeHidden();
  await page.evaluate(() => document.body.classList.remove('no-charts'));
  await expect(page.locator('#view-compare .charts-off')).toBeHidden();
  await box.getByRole('button', { name: 'Ver su ficha' }).click();
  await expect(page.locator('#person-detail')).toBeVisible();
  expect(errors).toEqual([]);
});

test('la dirección conserva los filtros al recargar, compartir y comparar', async ({ page, context, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const [first, second, third] = [...new Set(timeline.map((t) => t.person_id))];
  const seasons = [
    { club_id: 1, season_no: 2, started_at: '2026-10-01T00:00:00Z', ended_at: null },
    { club_id: 1, season_no: 1, started_at: '2026-09-01T00:00:00Z', ended_at: '2026-10-01T00:00:00Z' },
  ];
  const games = [...new Map(timeline.map((t) => [t.match_id, t])).values()].sort((a, b) => b.played_at.localeCompare(a.played_at));
  const errors = [];
  let absent = null;
  let seasonsFail = false;
  const route = (r) => {
    const url = new URL(r.request().url());
    if (url.origin === baseURL) return r.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return r.abort();
    const name = url.pathname.split('/').pop();
    if (name === 'club_seasons' && seasonsFail) return r.fulfill({ status: 500, json: {} });
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const data = {
      clubs,
      club_seasons: seasons,
      matches: games.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000)),
      person_stats: rankingOf(timeline).filter((r) => r.person_id !== absent),
      v_player_match_stats: timeline,
    };
    return r.fulfill({ json: data[name] ?? [] });
  };
  await context.route('**/*', route);
  page.on('pageerror', (error) => errors.push(error.message));
  const ready = async (p) => {
    await expect(p.locator('main')).not.toHaveAttribute('aria-busy', 'true');
    const news = p.locator('#dismiss-release-update');
    if (await news.isVisible()) await news.click();
  };
  await page.goto('/?club=1');
  await ready(page);
  await expect(page).not.toHaveURL(/tipos|temporada|desde|hasta|ultimos|minimo|abandonos/);

  await page.locator('#open-filters').click();
  await page.locator('label.chip', { hasText: 'Amistoso' }).click();
  await page.locator('#season-select').selectOption('2');
  await page.locator('#last-n').selectOption('10');
  await page.locator('#min-matches').fill('2');
  await page.locator('label.switch', { hasText: 'Excluir partidos abandonados' }).click();
  await expect(page).toHaveURL(/tipos=liga%2Cplayoff&temporada=2&ultimos=10&minimo=2&abandonos=no/);
  const summary = await page.locator('#filters-summary').textContent();

  // Recargar y abrir la dirección en otra pestaña muestran los mismos filtros.
  await page.reload();
  const other = await context.newPage();
  await other.goto(page.url());
  for (const p of [page, other]) {
    await ready(p);
    await expect(p.locator('#filters-summary')).toHaveText(summary);
    await expect(p.locator('#last-n')).toHaveValue('10');
    await expect(p.locator('#season-select')).toHaveValue('2');
    await expect(p.locator('#from')).toBeDisabled();
    await expect(p.locator('input[value="friendlyMatch"]')).not.toBeChecked();
  }
  await other.close();
  // No quedan como preferencia.
  await page.goto('/?club=1');
  await ready(page);
  await expect(page.locator('#filters-summary')).toHaveText('Todos los partidos');

  await page.goto('/?club=1&desde=2026-10-05&hasta=2026-10-20&ultimos=7');
  await ready(page);
  await expect(page.locator('#from')).toHaveValue('2026-10-05');
  await page.locator('#clear-all-filters').click();
  await expect(page).not.toHaveURL(/desde|hasta|ultimos/);

  await page.goto('/?club=1&temporada=9&minimo=2');
  await ready(page);
  await expect(page.locator('#link-season-missing')).toContainText('temporada 9');
  await expect(page).toHaveURL(/minimo=2/);
  await expect(page).not.toHaveURL(/temporada/);

  // Si las temporadas no cargan, la del enlace no se pierde.
  seasonsFail = true;
  await page.goto('/?club=1&temporada=2');
  await ready(page);
  await expect(page.locator('#link-season-missing')).toBeVisible();
  await expect(page).toHaveURL(/temporada=2/);
  seasonsFail = false;
  await page.locator('#link-season-missing button').click();
  await expect(page.locator('#season-select')).toHaveValue('2');
  await expect(page.locator('#link-season-missing')).toBeHidden();
  await expect(page).toHaveURL(/temporada=2/);

  // Una fecha a mano la reemplaza, y borrar la fecha no la trae de vuelta.
  seasonsFail = true;
  await page.goto('/?club=1&temporada=2');
  await ready(page);
  await page.locator('#open-filters').click();
  await page.locator('#from').fill('2026-10-05');
  await expect(page.locator('#link-season-missing')).toBeHidden();
  await page.locator('#from').fill('');
  await expect(page).not.toHaveURL(/temporada|desde/);
  seasonsFail = false;

  await page.goto('/?club=1&minimo=10000');
  await ready(page);
  await page.locator('#open-filters').click();
  await page.locator('#min-matches').fill('10001');
  await expect(page).toHaveURL(/minimo=10000$/);
  await page.locator('#min-matches').blur();
  await expect(page.locator('#min-matches')).toHaveValue('10000');

  // Cara a cara lleva los filtros y no cambia a quien falta.
  const pair = '/?club=1&a=' + first + '&b=' + second + '&ultimos=8&dato=goals';
  await page.goto(pair);
  await ready(page);
  await expect(page.locator('#h2h-body details').first()).toBeVisible();
  await expect(page.locator('#last-n')).toHaveValue('8');
  await expect(page).toHaveURL(new RegExp('a=' + first + '&b=' + second));
  await expect(page).not.toHaveURL(/dato=/);
  // Un filtro que deja fuera a la pareja tampoco la cambia, y al quitarlo vuelve.
  await page.locator('#open-filters').click();
  await page.locator('#min-matches').fill('9000');
  await expect(page.locator('#h2h-body details')).toHaveCount(0);
  await page.locator('#min-matches').fill('1');
  await expect(page.locator('#h2h-body details').first()).toBeVisible();
  await expect(page).toHaveURL(new RegExp('a=' + first + '&b=' + second));
  absent = second;
  await page.goto(pair);
  await ready(page);
  await expect(page.locator('#h2h-body')).toContainText('alguien que no aparece');
  await expect(page).toHaveURL(new RegExp('a=' + first + '&b=' + second));
  // Con el aviso en pantalla, la dirección sigue a lo elegido.
  await page.locator('#h2h-a').selectOption(String(third));
  await expect(page).toHaveURL(new RegExp('a=' + third + '&b=' + second));
  await page.locator('#h2h-b').selectOption(String(first));
  await expect(page.locator('#h2h-body details').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('Partidos y Plan de equipo se cargan aparte y se pueden reintentar si fallan', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const games = [...new Map(timeline.map((t) => [t.match_id, t])).values()].sort((a, b) => b.played_at.localeCompare(a.played_at));
  const errors = [];
  const requested = [];
  let blocked = true;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) {
      if (!/views\/(matches|team-plan)\.js$/.test(url.pathname)) return route.continue();
      requested.push({ file: url.pathname.split('/').pop(), firstLoad: await page.evaluate(() => document.body.classList.contains('first-load')) });
      return blocked ? route.abort() : route.continue();
    }
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const data = {
      clubs,
      matches: games.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000)),
      person_stats: rankingOf(timeline),
      v_player_match_stats: timeline,
    };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  await page.goto('/?club=1');
  await expect(page.locator('#ranking-cards')).not.toBeEmpty();
  await page.locator('#dismiss-release-update').click();
  // La primera pantalla no espera este código: se pide después, y si falla no molesta.
  await expect.poll(() => requested.map(({ file }) => file).sort()).toEqual(['matches.js', 'team-plan.js']);
  expect(requested.every(({ firstLoad }) => !firstLoad)).toBe(true);
  await expect(page.locator('#error')).toBeHidden();

  await chooseView(page, 'matches');
  await expect(page.locator('#error')).toContainText('Una parte de esta sección no cargó');
  blocked = false;
  await page.locator('#error').getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('#matches-table tr.clickable').first()).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();

  // Sin el código del plan, la alineación se ve igual.
  blocked = true;
  await chooseView(page, 'lineup');
  await page.locator('label.switch', { hasText: 'Plan de equipo' }).click();
  const missing = page.locator('#lineup .few-data', { hasText: 'No pudimos cargar el Plan de equipo' });
  await expect(missing).toBeVisible();
  await expect(page.locator('.lineup-why').first()).toBeVisible();
  blocked = false;
  await missing.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('region', { name: 'Plan de equipo' })).toBeVisible();
  await expect(missing).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('conteo de vistas en el sitio publicado, y cómo desactivarlo', async ({ page, baseURL }) => {
  const visits = [];
  // El sitio publicado, servido desde los archivos locales.
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'pinedas.github.io') return route.fulfill({ response: await route.fetch({ url: baseURL + url.pathname }) });
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    if (url.pathname === '/rest/v1/rpc/count_view') {
      if (route.request().method() === 'POST') visits.push(route.request().postDataJSON());
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return route.fulfill({ json: url.pathname === '/rest/v1/clubs' ? clubs : [] });
  });
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  // Una fecha dentro del plazo del conteo.
  await page.clock.setFixedTime('2027-01-10T12:00:00Z');
  await page.goto('https://pinedas.github.io/?club=1&view=compare');
  await expect.poll(() => visits, { timeout: 10_000 }).toEqual([{ p_club_id: 1, p_view: 'compare' }]);

  await page.locator('#dismiss-release-update').click();
  if (page.viewportSize().width === 375) await page.locator('#open-club').click();
  await page.locator('#open-guide').click();
  const box = page.getByLabel('Contar mis visitas en este navegador');
  await expect(box).toBeChecked();
  await page.locator('label', { has: page.locator('#count-views') }).click();
  await expect(box).not.toBeChecked();
  // Sin salir de la página, otra vista ya no cuenta.
  await page.locator('#guide').getByRole('button', { name: 'Cerrar' }).first().click();
  if (page.viewportSize().width === 375 && (await page.locator('#club-panel').isVisible())) await page.locator('#club-panel').getByRole('button', { name: 'Cerrar' }).click();
  await chooseView(page, 'findings');
  await page.waitForTimeout(4000);
  expect(visits).toHaveLength(1);
  await page.goto('https://pinedas.github.io/?club=1&view=best');
  await expect(page.locator('#club-name')).toContainText('Norte');
  await page.waitForTimeout(4000);
  expect(visits).toHaveLength(1);
});

test('la dirección conserva la sección abierta de cada vista', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const games = [...new Map(timeline.map((t) => [t.match_id, t])).values()].sort((a, b) => b.played_at.localeCompare(a.played_at));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const data = {
      clubs,
      matches: games.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000)),
      person_stats: rankingOf(timeline),
      v_player_match_stats: timeline,
    };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  const open = async (url) => {
    await page.goto(url);
    await expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');
    const news = page.locator('#dismiss-release-update');
    if (await news.isVisible()) await news.click();
  };
  const nav = page.locator('.view:visible .section-nav');
  const section = nav.locator('[aria-pressed=true]');
  const params = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));

  await open('/?club=1&ultimos=10');
  for (const view of ['ranking', 'best', 'roles', 'pairs', 'matches', 'findings']) {
    await chooseView(page, view);
    expect(await params()).not.toHaveProperty('seccion');
    const names = await nav.locator('button').allInnerTexts();
    await nav.getByRole('button', { name: names.at(-1), exact: true }).click();
    const chosen = await params();
    expect(chosen.seccion).toMatch(/^[a-z-]+$/);
    expect(chosen.ultimos).toBe('10');
    await page.reload();
    await expect(section).toHaveText(names.at(-1));
    expect(await params()).toEqual(chosen);
    // La primera no se escribe.
    await nav.locator('button').first().click();
    expect(await params()).not.toHaveProperty('seccion');
  }

  // Cada vista recuerda la suya, y la dirección sigue a la que se ve.
  await open('/?club=1&view=findings&seccion=tiros-recibidos');
  await expect(section).toHaveText('Tiros recibidos');
  await chooseView(page, 'matches');
  expect(await params()).not.toHaveProperty('seccion');
  await chooseView(page, 'findings');
  expect((await params()).seccion).toBe('tiros-recibidos');

  // Una sección que no existe, o el destino de un enlace, abren la primera.
  await open('/?club=1&view=findings&seccion=otra');
  await expect(section).toHaveText('Resultados');
  expect(await params()).not.toHaveProperty('seccion');
  await open('/?club=1&view=matches&seccion=rivales-repetidos&partido=' + games[0].match_id);
  await expect(section).toHaveText('Historial');
  await open('/?club=1&dato=goals&seccion=dispersion');
  await expect(section).toHaveText('Tabla');

  // Un enlace con # abre su sección; al volver se recupera la de origen y al elegir otra se sale de él.
  await open('/?club=1&view=pairs&seccion=grupos');
  await page.evaluate(() => (location.hash = 'con-y-sin'));
  await expect(section).toHaveText('Impacto individual');
  await page.goBack();
  await expect(section).toHaveText('Grupos');
  expect((await params()).seccion).toBe('grupos');
  await page.evaluate(() => (location.hash = 'con-y-sin'));
  await expect(section).toHaveText('Impacto individual');
  await nav.getByRole('button', { name: 'Parejas' }).click();
  await expect(page).toHaveURL(/view=pairs&seccion=parejas$/);
  expect(errors).toEqual([]);
});

test('Atrás y Adelante recorren las vistas abiertas sin cambiar los filtros ni el club', async ({ page, baseURL }) => {
  const { timeline } = makeFixture({ matches: 40 });
  const games = [...new Map(timeline.map((t) => [t.match_id, t])).values()].sort((a, b) => b.played_at.localeCompare(a.played_at));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort();
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const data = {
      clubs,
      matches: games.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000)),
      person_stats: rankingOf(timeline),
      v_player_match_stats: timeline,
    };
    return route.fulfill({ json: data[url.pathname.split('/').pop()] ?? [] });
  });
  const current = page.locator('#current-view');
  const section = page.locator('.view:visible .section-nav [aria-pressed=true]');
  const params = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
  const loaded = () => expect(page.locator('main')).not.toHaveAttribute('aria-busy', 'true');

  await page.goto('/?club=1&ultimos=10');
  await loaded();
  const news = page.locator('#dismiss-release-update');
  if (await news.isVisible()) await news.click();

  // Vuelve al punto donde se dejó la vista. Las secciones no agregan pasos.
  const left = await page.evaluate(() => {
    scrollTo({ top: 150, behavior: 'instant' });
    return scrollY;
  });
  expect(left).toBeGreaterThan(0);
  await chooseView(page, 'findings');
  await page.locator('.view:visible .section-nav').getByRole('button', { name: 'Rivales', exact: true }).click();
  await page.locator('.view:visible .section-nav').getByRole('button', { name: 'Tiros recibidos', exact: true }).click();
  await chooseView(page, 'matches');
  await expect(current).toHaveText('Partidos');
  await page.goBack();
  await expect(current).toHaveText('Hallazgos');
  await expect(section).toHaveText('Tiros recibidos');
  expect((await params()).seccion).toBe('tiros-recibidos');
  // El menú del área abre antes su última vista: Temporada.
  await page.goBack();
  await expect(current).toHaveText('Temporada');
  await page.goBack();
  await expect(current).toHaveText('Ranking');
  await loaded();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(left);
  await page.goForward();
  await expect(current).toHaveText('Temporada');

  // Los filtros cambiados después se conservan, y la dirección los lleva.
  await page.evaluate(() => {
    const last = /** @type {HTMLSelectElement} */ (document.querySelector('#last-n'));
    last.value = '20';
    last.dispatchEvent(new Event('change'));
  });
  await page.goBack();
  await expect(current).toHaveText('Ranking');
  expect(await params()).toEqual({ club: '1', ultimos: '20' });
  await loaded();

  // El club actual tampoco cambia.
  await chooseView(page, 'best');
  await chooseClub(page, '2');
  await loaded();
  await page.goBack();
  await expect(current).toHaveText('Ranking');
  await expect(page.locator('#club-name')).toContainText('Sur');
  expect((await params()).club).toBe('2');

  // Cada comparación de Cara a cara vuelve con su pareja.
  await chooseView(page, 'h2h');
  await loaded();
  const [a, b] = [page.locator('#h2h-a'), page.locator('#h2h-b')];
  const options = await a.locator('option').evaluateAll((list) => list.map((option) => /** @type {HTMLOptionElement} */ (option).value));
  await a.selectOption(options[0]);
  await b.selectOption(options[1]);
  await loaded();
  await chooseView(page, 'matches');
  await page.goBack();
  await expect(current).toHaveText('Cara a cara');
  await expect(a).toHaveValue(options[0]);
  await expect(b).toHaveValue(options[1]);

  // La guía abierta se cierra, y un enlace con # sigue siendo un paso.
  await chooseView(page, 'pairs');
  await page.evaluate(() => (location.hash = 'con-y-sin'));
  await expect(section).toHaveText('Impacto individual');
  await chooseView(page, 'matches');
  await expect(page).not.toHaveURL(/#/);
  await page.evaluate(() => /** @type {HTMLDialogElement} */ (document.querySelector('#guide')).showModal());
  await page.goBack();
  await expect(page.locator('#guide')).toBeHidden();
  await expect(section).toHaveText('Impacto individual');
  await expect(page).toHaveURL(/#con-y-sin$/);
  expect(errors).toEqual([]);
});
