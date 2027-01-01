/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @verifies docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** Prepared commerce career. The phone offers 862 CSS pixels here so the
 * actual narrow ribbon is measured. The scaled desktop page has its own test. */
import { expect as check, test, type Locator } from '@playwright/test';
import { bridgeNav } from '../../client/src/access/instrument';
import { screenLabels } from '../../client/src/i18n/screenLabels';

const expect = check.configure({ timeout: 30_000 });
const views = {
  wide: { width: 1440, height: 900 },
  small: { width: 1152, height: 720 },
  phone: { width: 862, height: 390 },
};

for (const view of ['wide', 'small', 'phone'] as const) test.describe(view, () => {
  const phone = view === 'phone', viewport = views[view];
  test.use({ viewport, hasTouch: phone, isMobile: false, actionTimeout: 40_000 });

  for (const lang of ['en', 'fr'] as const) test('Full screen ' + view + ' ' + lang, async ({ page }, info) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const press = (key: Locator) => phone ? key.tap() : key.click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const shot = (name: string) => page.screenshot({
      path: info.outputPath(view + '-' + lang + '-' + name + '.jpeg'), type: 'jpeg', quality: 92, scale: 'css',
    });
    const state = async (full: boolean, words: typeof screenLabels.en) => {
      await expect(button(full ? words.leave : words.enter)).toHaveAttribute('aria-pressed', String(full));
      await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(full);
    };

    await page.goto('/');
    const email = page.getByLabel('E-mail');
    await expect(email).toBeVisible();
    await shot('01-login');
    await press(button(screenLabels.en.enter));
    await state(true, screenLabels.en);
    await shot('02-login-full');
    await press(button(screenLabels.en.leave));
    await state(false, screenLabels.en);
    await press(email);
    await page.keyboard.type('exchange-176@atg.local');
    await press(page.getByLabel('Password', { exact: true }));
    await page.keyboard.type('OrbitStage-47');
    await page.keyboard.press('Enter');

    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    await expect(nav).toBeVisible({ timeout: 45_000 });
    if (lang === 'fr') {
      await press(button('Bridge settings'));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    const names = bridgeNav[lang], words = screenLabels[lang];
    await press(nav.getByRole('group', { name: names.planets, exact: true }).getByRole('button').first());
    const ground = page.getByTestId('planet-canvas').locator('canvas');
    await expect(ground).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(4000);
    const bar = page.locator('.ls-ribbon');
    const measure = async (name: string) => {
      await expect(ground).toBeVisible();
      await expect(bar.locator('.screen-key + .ls-ribbon__logout')).toHaveAccessibleName(names.logout);
      const sizes = await bar.evaluate(async (ribbon) => {
        await document.fonts.ready;
        const row = ribbon.getBoundingClientRect();
        const keys = [...ribbon.querySelectorAll('button, a, .ls-ribbon__pilot, .ls-ribbon__location')]
          .filter((key) => key.getClientRects().length > 0).map((key) => {
            const box = key.getBoundingClientRect();
            return { name: key.getAttribute('aria-label') ?? key.className, left: box.left, right: box.right,
              centre: box.top + box.height / 2, width: box.width, height: box.height };
          });
        return { width: innerWidth, height: row.height, centre: row.top + row.height / 2,
          overflow: ribbon.scrollWidth - ribbon.clientWidth, keys };
      });
      await info.attach(name + '.json', { contentType: 'application/json', body: JSON.stringify(sizes, null, 2) });
      await shot(name);
      expect(sizes.width).toBe(viewport.width);
      expect(sizes.overflow).toBeLessThanOrEqual(1);
      expect(sizes.keys.length).toBeGreaterThan(6);
      expect(sizes.keys.filter((key, index) => !key.width || !key.height || key.left < -1 ||
        key.right > sizes.width + 1 || Math.abs(key.centre - sizes.centre) > 2 ||
        (index > 0 && key.left < sizes.keys[index - 1]!.right - 1))).toEqual([]);
    };

    await measure('03-colony');
    await press(button(words.enter));
    await state(true, words);
    await measure('04-colony-full');
    await press(page.getByTestId('audio-open'));
    await expect(page.locator('.ls-audio__panel')).toBeInViewport();
    await shot('05-mixer');
    await press(page.getByTestId('audio-open'));
    const stats = lang === 'fr' ? 'Bilan planétaire' : 'Planet stats';
    await press(button(stats));
    const dialog = page.getByRole('dialog', { name: stats });
    await expect(dialog).toBeInViewport({ ratio: 0.99 });
    await shot('06-stats');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await state(true, words);
    await press(button(words.leave));
    await state(false, words);
    await measure('07-return');
    expect(errors).toEqual([]);
  });
});
