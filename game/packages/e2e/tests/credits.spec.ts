/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
/** The credits, from the login screen and from Bridge settings, by mouse and keyboard. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { speak } from './frenchTour.js';
import { registerSovereign, shot } from './lib.js';

const run = Date.now().toString(36);
const phone = (name: string) => {
  const { defaultBrowserType: _, ...device } = devices[name]!;
  return device;
};
const sizes = {
  wide: { viewport: { width: 1440, height: 900 } },
  compact: { viewport: { width: 1152, height: 720 } },
  'phone-landscape': phone('Pixel 7 landscape'),
  'phone-portrait': phone('Pixel 7'),
};

/** The window stays on the screen, its list scrolls inside and nothing spills sideways. */
async function fits(page: Page, window: Locator) {
  await expect(window).toBeVisible();
  const summaries = window.locator('summary');
  await expect(summaries.first()).toBeVisible();
  for (let i = 0; i < (await summaries.count()); i++) await summaries.nth(i).click();
  const reading = await window.evaluate((dialog) => {
    const box = dialog.querySelector('.hw-window')!.getBoundingClientRect();
    const glass = dialog.querySelector('.credits-glass')!;
    return {
      inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
      scrolls: glass.scrollHeight > glass.clientHeight,
      sideways: glass.scrollWidth - glass.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(reading).toEqual({ inside: true, scrolls: true, sideways: 0, page: 0 });
  await summaries.last().scrollIntoViewIfNeeded();
  await expect(summaries.last()).toBeInViewport();
}

async function open(page: Page, key: Locator, name: string, close: string, capture: string) {
  const window = page.getByRole('dialog', { name, exact: true });
  await key.click();
  await expect(window).toBeVisible();
  await shot(page, `${capture}-top`);
  await fits(page, window);
  await shot(page, capture);
  await window.getByRole('button', { name: close, exact: true }).click();
  await expect(window).toHaveCount(0);
  await expect(key).toBeFocused();

  await key.press('Enter');
  await expect(window.getByRole('button', { name: close, exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);
  await expect(key).toBeFocused();
}

for (const [size, device] of Object.entries(sizes)) {
  test.describe(size, () => {
    test.use(device);
    test('the credits open from the login screen and from Bridge settings', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('/');
      const entrance = page.locator('.ls-auth').getByRole('button', { name: 'Credits', exact: true });
      await expect(entrance).toBeVisible({ timeout: 45_000 });
      await open(page, entrance, 'Credits', 'Close credits', `credits-${size}-login`);

      await registerSovereign(page, `e2e-credits-${size}-${run}@atg.local`, 'Ansa');
      for (const lang of ['en', 'fr'] as const) {
        const fr = lang === 'fr';
        await speak(page, lang);
        const settings = page.locator('.cab-opt');
        const key = settings.getByRole('button', { name: fr ? 'Crédits' : 'Credits', exact: true });
        await open(page, key, fr ? 'Crédits' : 'Credits', fr ? 'Fermer les crédits' : 'Close credits', `credits-${size}-${lang}`);
        // Escape closed the credits only: the settings are still there.
        await expect(settings).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(settings).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });
  });
}
