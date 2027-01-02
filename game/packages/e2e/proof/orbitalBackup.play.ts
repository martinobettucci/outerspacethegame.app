/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @verifies docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, shot, dialog } from './channelSteps';
import { localRun } from '../localRun';
import { collectClipping } from '../tests/clipping';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] },
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
});
test('Keep the named orbital order with a labeled target when WebGL is unavailable', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !/THREE.WebGLRenderer:.*WebGL context/i.test(m.text())
    )
      errors.push(m.text());
  });
  const b = (name: string | RegExp) => button(page, name);
  await aboard(page, 'combat-1288');
  await key(page, 'f');
  await b('Fleets and expeditions').click();
  const desk = page.getByRole('region', { name: 'Fleets and expeditions' });
  await button(desk.locator('.wing-pick'), /Comet Watch/).click();
  await b('New fleet').click();
  await expect(page.getByLabel('Fleet name')).toBeFocused();
  await page.keyboard.type('Cygnus');
  await b('Save fleet').click();
  await expect(desk.getByText('Fleet saved.')).toBeVisible();
  await b('Defense').click();
  await b(/Comet Watch/).click();
  await b(/^Surface/).click();
  await expect(page.locator('.def-camera-still')).toBeVisible();
  await expect(page.locator('.def-camera-name').last()).toHaveText('Ornev');
  await b('Cygnus').click();
  await expect(page.locator('.def-right')).toContainText('Firing ships · 1');
  await shot(page, proof, 'strike');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  await b('Strike surface').click();
  for (const name of ['Cygnus', 'Comet Watch', 'Ornev']) await expect(dialog(page)).toContainText(name);
  await shot(page, proof, 'confirm');
  await b('Confirm order').click();
  await expect(page.getByText(/Surface strike ordered/)).toBeVisible();
  await b(/^Battles\s*1/).click();
  await expect(page.getByRole('region', { name: 'Our ships' })).toContainText('Cygnus');
  await expect(b(/^Withdraw formation/)).toHaveCount(0);
  await expect(b('Withdraw')).toHaveCount(0);
  await expect(page.locator('.fleet-optics-off')).toBeVisible();
  await expect(page.locator('.fleet-optics')).toHaveAttribute('data-theater', 'hover');
  await expect(page.locator('.fleet-optics-plan')).toHaveText('Buildings masked');
  await expect(button(page, 'Enlarge monitor')).toBeHidden();
  await expect(page.locator('.fw-hull').filter({ hasText: 'Ornev' })).toContainText('Planetary site');
  await shot(page, proof, 'surface');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
