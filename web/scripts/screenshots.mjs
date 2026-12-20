// Captures README screenshots from the running preview build (npm run preview).
import { chromium } from '@playwright/test';

const OUT = new URL('../../docs/screenshots/', import.meta.url);
const BASE = process.env.BASE_URL ?? 'http://localhost:4179';

const browser = await chromium.launch({ channel: 'chrome' });
async function shoot(name, { path, theme = 'light', width = 1440, height = 900, full = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1, colorScheme: theme });
  await context.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const page = await context.newPage();
  await page.goto(`${BASE}${path}`);
  await page.locator('h1').first().waitFor();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await page.screenshot({ path: new URL(`${name}.png`, OUT).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: full });
  await context.close();
}

await shoot('compare', { path: '/?tags=python,javascript,java,c%23,rust' });
await shoot('compare-dark', { path: '/?tags=reactjs,angular,vue.js,next.js&from=2014', theme: 'dark' });
await shoot('leaderboard', { path: '/leaderboard' });
await shoot('network', { path: '/network?tag=python' });
await shoot('forecast', { path: '/forecast?tag=rust' });
await shoot('insights', { path: '/insights' });
await shoot('mobile-compare', { path: '/?tags=python,javascript,java', width: 360, height: 780 });
await shoot('mobile-network-dark', { path: '/network', width: 360, height: 780, theme: 'dark' });
await browser.close();
