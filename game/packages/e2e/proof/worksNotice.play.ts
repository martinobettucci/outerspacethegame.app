/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** Three works under way and the notice of the third one: neither covers the
 * other. A new Sovereign from the home page, mouse and keyboard only, on the
 * wide desk, the small desk and a phone held sideways, in both languages.
 * TIME_SCALE=600 keeps the three sites open long enough to read them. */
import { devices, expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';
import { tabTo } from './tabTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = [
  { name: '1440', options: { viewport: { width: 1440, height: 900 } } },
  { name: '1152', options: { viewport: { width: 1152, height: 720 } } },
  { name: 'phone', options: phone },
];
const words = {
  en: { place: 'Place', works: 'Active works', notice: 'Construction started.', planets: 'Planets', nav: 'Main' },
  fr: { place: 'Placer', works: 'Chantiers en cours', notice: 'Construction lancée.', planets: 'Planètes', nav: 'Navigation principale' },
};

async function play(browser: Browser, info: TestInfo, view: (typeof views)[number], lang: 'en' | 'fr') {
  const w = words[lang], name = view.name + '-' + lang;
  const context = await browser.newContext({ ...view.options, baseURL: info.project.use.baseURL });
  const page: Page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).click();
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type(`works-${name}-${Date.now()}@atg.local`);
  await page.keyboard.press('Tab');
  await page.keyboard.type('Works-bridge-47');
  await page.getByLabel('Sovereign name').click();
  await page.keyboard.type('Ines');
  await page.getByRole('button', { name: 'Awaken' }).click();
  await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible({ timeout: 45_000 });
  if (lang === 'fr') {
    await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await page.keyboard.press('Escape');
  }
  await page.getByRole('navigation', { name: w.nav, exact: true })
    .getByRole('group', { name: w.planets, exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5000);

  const hand = page.locator('.ls-card-dock');
  const place = async (building: string, tile: number, recipe?: RegExp) => {
    await page.mouse.move(2, 2);
    const card = hand.locator(`article[data-plan="${building}"]`);
    await card.hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(300);
    await card.getByRole('button', { name: w.place, exact: true }).click();
    if (recipe) await page.getByRole('dialog').getByRole('button', { name: recipe }).first().click();
    const spot = page.getByRole('button', { name: new RegExp('^\\S+ ' + tile + ' —') }).first();
    await spot.waitFor();
    // By keyboard: the placement hint can lie over a plot on a short view.
    await tabTo(spot);
    await page.keyboard.press('Enter');
    await confirmSpend(page, 'keyboard');
    await expect(spot).toHaveAttribute('data-occupied', 'true', { timeout: 20_000 });
  };
  await place('mine', 2, /ore|minerai/i);
  await place('depot', 6);
  await place('telescope', 3);

  const works = page.locator('.planet-active-works');
  const notice = page.getByRole('status').filter({ hasText: w.notice });
  await expect(notice).toBeVisible();
  await expect(page.getByLabel(w.works)).toBeVisible();
  await expect(works.locator('.ls-operation-timer')).toHaveCount(3);
  const a = (await works.boundingBox())!, b = (await notice.boundingBox())!;
  await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const overlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  expect.soft(overlap, `${name}: list ${JSON.stringify(a)} and notice ${JSON.stringify(b)}`).toBe(0);
  expect(errors).toEqual([]);
  await context.close();
}

test('the works list and the notice never cover each other', async ({ browser }, info) => {
  test.setTimeout(420_000);
  for (const view of views) for (const lang of ['en', 'fr'] as const) {
    await test.step(view.name + ' ' + lang, () => play(browser, info, view, lang));
  }
});
