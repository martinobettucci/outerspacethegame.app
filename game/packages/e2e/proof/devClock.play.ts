/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** Fresh migrated world, development dial enabled, base ×60. A waterworks
 * takes six game hours. Start it, stop time, deliver at ×3600 and reset. */
import { expect as check, test, type Locator } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { pickSite, plan } from './phoneReadings';
import { awaken, LANGUAGES, VIEWS } from './views';
import { blockOf } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 25_000 });

function address(visit: string) {
  const tag = 'pace-' + visit.replace(' ', '-') + '-' + Date.now();
  for (let i = 0; i < 800; i++) {
    const email = tag + '-' + i + '@atg.local';
    const world = planetTechAvailability('atg-dev-universe-0001:starter:' + email);
    if ((world.maxLevel.get('waterworks') ?? 0) >= 2) return email;
  }
  throw Error('No starter with a waterworks');
}

for (const phone of [false, true]) test.describe(phone ? 'Touch' : 'Mouse and keys', () => {
  const viewport = phone ? { width: 390, height: 844 } : VIEWS[0][1].viewport;
  test.use({ viewport, hasTouch: phone, isMobile: false, actionTimeout: 40_000 });
  for (const lang of LANGUAGES) {
    const visit = (phone ? 'phone ' : 'wide ') + lang;
    test(visit + ' · change the pace of a live construction', async ({ page }, info) => {
      test.setTimeout(240_000);
      const fr = lang === 'fr', errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const shot = (step: string) => page.screenshot({
        path: info.outputPath(visit.replace(' ', '-') + '-' + step + '.jpeg'), type: 'jpeg', quality: 93,
      });
      const press = (key: Locator) => phone ? key.tap() : key.click();
      const nav = await awaken(page, address(visit), lang);
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true })
        .getByRole('button').first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      await plan(page, phone, 'waterworks', 'unlockable');
      await confirmUnlock(page, 'keyboard');
      await plan(page, phone, 'waterworks', 'placeable');
      await press(page.getByRole('dialog').getByRole('button', { name: fr ? /^eau/i : /^water/i }).first());
      const plot = page.getByRole('button', { name: /^\S+ 7 —/ });
      await pickSite(page, plot, phone);
      await confirmSpend(page);
      await page.mouse.move(2, 2);
      await expect(plot).toHaveAttribute('data-occupied', 'true');
      await pickSite(page, plot, phone);
      const sheet = page.locator('.ls-building-panel'), stage = sheet.locator('.site-stage');
      const timer = sheet.getByRole('timer').filter({ has: page.locator('.ls-operation-timer__game') }).first();
      const wait = timer.locator('.ls-operation-timer__value > span:last-child');
      await expect(stage.locator('strong')).toContainText(fr ? 'Terrassement' : 'Groundworks');
      await expect(wait).toHaveText(/^00:0[3-6]:\d\d (real|réel)$/);
      await shot('01-site');

      const title = fr ? 'Durées' : 'Durations';
      const open = () => press(page.getByRole('button', { name: title, exact: true }));
      const panel = page.getByRole('dialog', { name: title, exact: true });
      const dial = panel.getByRole('slider', { name: fr ? 'Rythme commun' : 'Shared pace' });
      const reset = panel.getByRole('button', { name: fr ? 'Rétablir ×60' : 'Reset ×60' });
      const day = panel.locator('.duration-face tbody tr').nth(1).locator('td .duration-face__spoken');
      const paused = fr ? 'En pause' : 'Paused';
      const read = async (label: string) => {
        await expect(dial).toHaveAttribute('aria-valuetext', label);
        await expect(panel.locator('.dev-dial')).toHaveAttribute('aria-busy', 'false');
        await expect(panel.locator('output')).toHaveText(label);
        await expect(panel.getByRole('alert')).toHaveCount(0);
      };
      const turn = async (high: boolean) => {
        const box = (await dial.boundingBox())!;
        const position = { x: box.width * (high ? .8 : .2), y: box.height * .8 };
        if (phone) await dial.tap({ position });
        else await dial.click({ position });
      };

      await open();
      await read('×60');
      await expect(reset).toHaveAttribute('aria-disabled', 'true');
      await expect(day).toHaveText('24 minutes');
      await expect(dial).toBeInViewport({ ratio: .99 });
      await expect(reset).toBeInViewport({ ratio: .99 });
      await shot('02-time');
      if (phone) await turn(false);
      else {
        await dial.hover();
        await page.mouse.wheel(0, -100);
        await read('×240');
        await page.keyboard.press('Tab');
        await expect(dial).toBeFocused();
        await page.keyboard.press('Home');
      }
      await read(paused + ' · ×0');
      await expect(wait).toHaveText(paused);
      await expect(timer.locator('time')).toHaveCount(0);
      const still = await stage.innerText();
      await page.waitForTimeout(1400);
      await expect(stage).toHaveText(still, { useInnerText: true });
      await shot('03-stop');

      const start = Date.now();
      await turn(true);
      await read('×3600');
      await expect(day).toHaveText(fr ? '24 secondes' : '24 seconds');
      await expect(wait).toHaveText(/^00:00:0[1-7] (real|réel)$/);
      await shot('04-fast');
      await press(panel.getByRole('button', { name: fr ? 'Fermer les durées' : 'Close durations' }));
      await expect(panel).toHaveCount(0);
      await expect(stage).toHaveCount(0, { timeout: 40_000 });
      await expect(blockOf(sheet, 'change')).toBeVisible();
      await expect(plot).toHaveAttribute('data-occupied', 'true');
      expect(Date.now() - start).toBeLessThan(60_000);
      await shot('05-delivered');
      await open();
      await read('×3600');
      await press(reset);
      await read('×60');
      await expect(day).toHaveText('24 minutes');
      await expect(reset).toHaveAttribute('aria-disabled', 'true');
      await shot('06-reset');
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});
