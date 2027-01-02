/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.114 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.114 | docs/MANUAL_PLAN.md §§5, 10.95 */
/** Nothing of the former interface is left at the entrance, in the stations, the settings and the Codex. */
import { devices, expect, test, type Page } from '@playwright/test';
import { readThrough } from './bridgeLook.js';
import { rail, speak } from './frenchTour.js';
import { registerSovereign } from './lib.js';

const run = Date.now().toString(36);
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

async function tour(page: Page, size: string) {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const entrance = page.locator('.ls-auth');
  const read = (name: string, sel: string, most?: number) =>
    readThrough(page, page.locator(sel).last(), `bridge-stations-${size}-${name}`, most);

  // The entrance: arrival, a refusal, then the register with its politics.
  await page.goto('/');
  await expect(page.getByLabel('E-mail', { exact: true })).toBeVisible({ timeout: 45_000 });
  await read('0-login', '.ls-auth');
  await page.getByLabel('E-mail', { exact: true }).fill('nobody@atg.local');
  await page.getByLabel('Password', { exact: true }).fill('no-such-password');
  await page.keyboard.press('Enter');
  await expect(entrance.getByRole('alert')).toBeVisible();
  await read('0-refused', '.ls-auth');
  await entrance.getByRole('button', { name: /^No account/ }).click();
  await read('0-register', '.ls-auth');
  await registerSovereign(page, `e2e-stations-${size}-${run}@atg.local`, 'Ansa');

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    await speak(page, lang);
    await page.keyboard.press('Escape');
    const station = (en: string, french: string) => rail(page).getByRole('button', { name: new RegExp('^' + (fr ? french : en)) }).click();
    /** Opens every key of a strip and reads what it shows. */
    const strip = async (name: string, keys: string, sel = 'main') => {
      const all = page.locator(keys);
      await expect(all.first()).toBeVisible({ timeout: 45_000 });
      const count = await all.count();
      expect(count, name).toBeGreaterThan(1);
      for (let i = 0; i < count; i++) {
        await all.nth(i).click();
        await expect(page.locator('.signal-state')).toHaveCount(0, { timeout: 30_000 });
        await read(`${lang}-${name}-${i}`, sel, 2);
      }
    };

    await page.getByRole('button', { name: fr ? 'Réglages de passerelle' : 'Bridge settings', exact: true }).click();
    await strip('1-settings', '.cab-opt [role=tab]', '.cab-opt');
    await page.keyboard.press('Escape');

    await station('Market', 'Marché');
    await strip('2-market', '.market-tabs button');
    await page.locator('.market-tabs button').nth(2).click();
    await page.getByRole('button', { name: fr ? 'Transférer' : 'Move cargo', exact: true }).click();
    await read(`${lang}-3-cargo`, '.ex-dialog');
    await page.keyboard.press('Escape');
    await expect(page.locator('.ex-dialog')).toHaveCount(0);

    await station('Exchange', 'Bourse');
    await strip('4-exchange', 'main [role=tablist] >> nth=0 >> [role=tab]');

    await station('Comm', 'Comm');
    await strip('5-comms', '.dip-tab');

    await station('Codex', 'Codex');
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    for (const i of [0, 7, 9, 11]) {
      await book.locator('.ls-codex-nav__item').nth(i).click();
      await read(`${lang}-6-codex-${i}`, '.ls-codex-shell', 2);
    }
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  }
  expect(errors).toEqual([]);
}

test('entrance, stations, settings and Codex on a wide desk', ({ page }) => tour(page, '1440'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('the same stations at 1152 × 720', ({ page }) => tour(page, '1152'));
});
test.describe('phone', () => {
  test.use(phone);
  test('the same stations on a phone held sideways', ({ page }) => tour(page, 'phone'));
});
