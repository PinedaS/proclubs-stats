import { expect, test } from '@playwright/test';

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
  await page.locator('#clear-dates').press('Enter');
  await expect(page.locator('#last-n')).toHaveValue('');
  await page.locator('#club-select').selectOption('2');
  await expect(page.locator('#club-name')).toContainText('Sur');
  const tabs = page.locator('.tabs .tab');
  await expect(tabs).toHaveCount(9);
  for (const tab of await tabs.all()) {
    const view = await tab.getAttribute('data-view');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.view:visible')).toHaveAttribute('id', 'view-' + view);
    await expect(page.locator('#error')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), view).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});
