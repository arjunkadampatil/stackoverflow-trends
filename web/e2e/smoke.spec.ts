import { expect, test, type Page } from '@playwright/test';

const choose = (page: Page, name: string) => page.locator('label', { has: page.getByRole('radio', { name, exact: true }) }).click();

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('compare three tags, switch to share and log scale, and keep it in the URL', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?tags=python');
  await expect(page.getByRole('heading', { level: 1, name: 'Compare tags' })).toBeVisible();
  await choose(page, 'Questions');

  for (const tag of ['rust', 'go']) {
    await page.getByRole('combobox', { name: 'Add a tag' }).fill(tag);
    await page.getByRole('option', { name: new RegExp(`^${tag.replace('.', '\\.')}\\b`) }).first().click();
  }
  const chips = page.getByRole('list', { name: 'Selected tags' }).getByRole('listitem');
  await expect(chips).toHaveCount(3);
  await expect(page).toHaveURL(/tags=python%2Crust%2Cgo|tags=python,rust,go/);
  await expect(page.getByRole('heading', { name: /Questions per month/ })).toBeVisible();

  await choose(page, 'Share');
  await expect(page.getByRole('heading', { name: /Share of all Stack Overflow questions/ })).toBeVisible();
  await expect(page).not.toHaveURL(/mode=count/);
  await choose(page, 'Log');
  await expect(page).toHaveURL(/scale=log/);
  await expect(page.locator('.recharts-line')).toHaveCount(3);

  await page.reload();
  await expect(chips).toHaveCount(3);
  await expect(page.getByRole('radio', { name: 'Log' })).toBeChecked();

  await page.getByRole('button', { name: 'Remove rust' }).click();
  await expect(chips).toHaveCount(2);
  expect(errors).toEqual([]);
});

const PAGES = [
  { nav: 'Leaderboard', heading: 'Rising and declining tags', check: (p: Page) => p.getByRole('heading', { name: /Rising share/ }) },
  { nav: 'Network', heading: 'Which tags are asked about together', check: (p: Page) => p.getByRole('img', { name: /Network of \d+ tags/ }) },
  { nav: 'Forecast', heading: '12-month forecast', check: (p: Page) => p.getByRole('heading', { name: 'How accurate has this been?' }) },
  { nav: 'Insights', heading: 'Insights', check: (p: Page) => p.getByRole('heading', { name: /What changed after ChatGPT/ }) },
  { nav: 'Methodology', heading: 'Methodology', check: (p: Page) => p.getByRole('heading', { name: 'Why share, not raw counts' }) },
];

test('every page opens from the navigation without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  for (const p of PAGES) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: p.nav }).click();
    await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible();
    await expect(p.check(page)).toBeVisible();
  }
  await page.goto('/network?tag=python');
  await expect(page.getByRole('heading', { name: /Tags most often asked alongside/ })).toBeVisible();
  await page.goto('/forecast?tag=rust');
  await expect(page.getByRole('heading', { name: /^rust: share/ })).toBeVisible();
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('pages fit a 360px screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of ['/', '/leaderboard', '/network', '/forecast', '/insights', '/methodology']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('dark mode toggle persists across a reload of the prerendered page', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/leaderboard');
  const html = page.locator('html');
  const wasDark = await html.evaluate((el) => el.classList.contains('dark'));
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click();
  await expect(html).toHaveClass(wasDark ? /^(?!.*dark)/ : /dark/);
  await page.reload();
  await expect(html).toHaveClass(wasDark ? /^(?!.*dark)/ : /dark/);
  await expect(page.getByRole('heading', { name: /Rising share/ })).toBeVisible();
  expect(errors).toEqual([]);
});
