/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §§7, 14.129 */
/**
 * What will run out stands above the tabs on every screen: the supply, how long
 * is left and who suffers, on a phone held upright or sideways, in both languages.
 */
import { devices, expect, test } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';
import { shortWater } from './shortWater.js';

const runId = Date.now().toString(36);
const VIEWS = (['Pixel 7', 'Pixel 7 landscape'] as const).map((name) => {
  const { defaultBrowserType: _, ...use } = devices[name];
  return [name.endsWith('landscape') ? 'sideways' : 'upright', use] as const;
});

for (const [view, use] of VIEWS) {
  test.describe(view, () => {
    test.use(use);
    test(`each shortage says how long is left and who suffers, phone ${view}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const planetId = await registerSovereign(page, `e2e-alarm-${view}-${runId}@test.local`, 'Short Screen');
      await shortWater(page, planetId);

      for (const lang of ['en', 'fr'] as const) {
        const fr = lang === 'fr';
        if (fr) {
          await page.getByRole('button', { name: 'Bridge settings' }).click();
          await page.getByRole('radio', { name: 'Français', exact: true }).click();
          await page.keyboard.press('Escape');
        }
        await page.getByRole('navigation', { name: fr ? 'Navigation principale' : 'Main' })
          .getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true })
          .getByRole('button').first().click();
        const name = fr ? 'Bilan planétaire' : 'Planet stats';
        await page.getByRole('button', { name, exact: true }).click({ timeout: 90_000 });
        const ledger = page.getByRole('dialog', { name });
        const alarms = ledger.getByTestId('survival-alarms').locator('li');
        await expect(alarms).toHaveCount(1);
        await expect(alarms).toHaveAttribute('data-supply', 'water');

        for (const alarm of await alarms.all()) {
          const time = alarm.locator('.shortages__time');
          await expect(time, `${lang} time`).toBeVisible();
          await expect(time).toHaveText(fr ? /Reste |Réserve vide/ : / left/);
          await expect(alarm.locator('.shortages__who'), `${lang} who`).not.toBeEmpty();
          const spill = await alarm.evaluate((card) => {
            const outer = card.getBoundingClientRect();
            return [card, ...card.querySelectorAll('*')].reduce((worst, node) => {
              const box = node.getBoundingClientRect();
              return Math.max(worst, outer.left - box.left, box.right - outer.right, box.bottom - outer.bottom,
                node instanceof HTMLElement ? node.scrollWidth - node.clientWidth : 0);
            }, 0);
          });
          expect(spill, `${lang} spill px`).toBeLessThan(1.5);
        }
        const glass = ledger.locator('.hw-window__glass');
        expect(await glass.evaluate((node) => node.scrollWidth - node.clientWidth), `${lang} sideways`).toBeLessThan(2);
        // The first rows of the ledger stay in sight when the window opens.
        await expect(ledger.locator('.ledger-row').first(), `${lang} first row`).toBeInViewport({ ratio: 0.99 });
        await shot(page, `alarms-${view}-${lang}`);
        await page.keyboard.press('Escape');
      }
    });
  });
}
