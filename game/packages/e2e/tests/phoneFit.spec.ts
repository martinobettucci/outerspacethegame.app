/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** Run on the ordinary technical stack at ×1 and ×3600. A paid pad can be
 * under construction or complete. Its identity and its pier never change. */
import { expect, test } from '@playwright/test';
import { awaken } from '../proof/views';
import { confirmSpend } from '../proof/confirmUnlock';
import { pickSite, plan } from '../proof/phoneReadings';

test.use({ hasTouch: true, isMobile: false });

test('the same colony stays pickable across a resize and a language change', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const nav = await awaken(page, 'pier-resize-' + Date.now() + '@atg.local', 'en');
  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const picture = page.getByTestId('planet-canvas').locator('canvas');
  await expect(picture).toBeVisible({ timeout: 60_000 });
  await plan(page, false, 'probe_pad', 'placeable');
  await confirmSpend(page, 'keyboard');
  const pier = page.getByRole('button', { name: /^(Service pier|Ponton de service) 1 —/ });
  await expect(pier).toHaveCount(1, { timeout: 30_000 });
  await expect(page.getByTestId('first-steps-hint')).toBeInViewport({ ratio: .99, timeout: 20_000 });
  const canvas = await picture.elementHandle();
  for (const [width, height] of [[1440, 900], [390, 844], [1152, 720], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    if (width === 1152) {
      await page.getByRole('button', { name: 'Bridge settings' }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    await expect.poll(() => picture.evaluate(node => node.clientWidth < 390)).toBe(width === 390);
    expect(await picture.evaluate((node, mounted) => node === mounted, canvas)).toBe(true);
    await pickSite(page, pier, width === 390);
    const sheet = page.locator('.ls-building-panel');
    await expect(sheet.locator('h3').first()).toHaveText(/probe pad|rampe de sondes/i);
    await expect(sheet.locator('h3').first()).toBeInViewport({ ratio: .99 });
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test.describe('a touch screen with motion held', () => {
  test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: 'reduce' } });

  test('the French ship controls fit with the explanation and after starting the picture', async ({ page }) => {
    test.setTimeout(120_000);
    const nav = await awaken(page, 'fleet-held-' + Date.now() + '@atg.local', 'fr');
    await nav.getByRole('button', { name: 'Flotte', exact: true }).tap();
    const fleet = page.locator('.atg-fleet');
    await fleet.locator('.fleet-choice').filter({ hasText: /Premier cargo/ }).tap();
    const stage = fleet.locator('.atg-vessel-stage');
    const hold = stage.locator('.motion-hold[data-held]');
    const turn = stage.locator('.atg-turn');
    await expect(hold).toBeVisible();
    await turn.getByRole('button').first().tap();
    await expect(hold).toBeInViewport({ ratio: .99 });
    await expect(turn).toBeInViewport({ ratio: .99 });
    const plate = (await hold.boundingBox())!, keys = (await turn.boundingBox())!;
    expect(plate.y + plate.height).toBeLessThanOrEqual(keys.y);
    const overhangs = () => fleet.locator('.atg-vessel, .atg-turn, .atg-turn button, .atg-hold, .motion-hold-key')
      .evaluateAll(nodes => nodes.filter(node => {
        const { left, right } = node.getBoundingClientRect();
        return left < 0 || right > innerWidth || node.scrollWidth > node.clientWidth + 1;
      }).map(node => node.className));
    expect(await overhangs()).toEqual([]);
    await hold.getByRole('button').tap();
    await expect(hold).toHaveCount(0);
    await expect(turn.locator('.atg-auto-spin')).toBeFocused();
    expect(await overhangs()).toEqual([]);
  });
});
