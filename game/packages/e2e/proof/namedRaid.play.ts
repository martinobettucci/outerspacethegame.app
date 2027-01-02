/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @verifies docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, shot, dialog } from './channelSteps';
import { collectClipping } from '../tests/clipping';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Approve a named one-ship raid without a fleet escape from the ground screen', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const b = (name: string | RegExp) => button(page, name);
  await aboard(page, 'combat-1288');
  await key(page, 'f');
  await b('Fleets and expeditions').click();
  const desk = page.getByRole('region', { name: 'Fleets and expeditions' });
  await expect(desk.locator('.wing-pick button')).not.toHaveCount(0);
  if (!(await button(desk.locator('.wing-pick'), /Cygnus/).count())) {
    await button(desk.locator('.wing-pick'), /Comet Watch/).click();
    await b('New fleet').click();
    await expect(page.getByLabel('Fleet name')).toBeFocused();
    await page.keyboard.type('Cygnus');
    await b('Save fleet').click();
    await expect(desk.getByText('Fleet saved.')).toBeVisible();
  }
  await b('Defense').click();
  await b(/Comet Watch/).click();
  const caption = page.locator('.def-camera-name');
  await button(page.locator('.def-index'), /Polar Guard/).click();
  await expect(caption.last()).toHaveText('Polar Guard');
  await b(/^Surface/).click();
  await expect(caption.last()).toHaveText('Ornev');
  await b(/^Ships/).click();
  await expect(caption.last()).toHaveText('Polar Guard');
  await b(/^Surface/).click();
  await expect(caption.last()).toHaveText('Ornev');
  await expect(page.locator('.def-camera-still')).toHaveCount(0);
  await b('Cygnus').click();
  await expect(page.locator('.def-right')).toContainText('Firing ships · 1');
  await shot(page, proof, 'strike');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  await b('Expand encounter').click();
  const lens = page.locator('.def-camera canvas');
  await lens.click();
  await key(page, 'e');
  await key(page, 'PageUp');
  await b('Zoom in').click();
  await page.waitForTimeout(1200);
  const rolling = await lens.screenshot();
  await page.waitForTimeout(800);
  expect((await lens.screenshot()).equals(rolling)).toBe(false);
  await shot(page, proof, 'maneuver');
  await b('Pause animation').click();
  await page.waitForTimeout(550);
  const held = await lens.screenshot();
  await page.waitForTimeout(800);
  expect((await lens.screenshot()).equals(held)).toBe(true);
  await shot(page, proof, 'frozen');
  await b('Play animation').click();
  await b('Reset camera').click();
  await key(page, 'Escape');
  await expect(dialog(page)).toHaveCount(0);
  await b('Strike surface').click();
  for (const name of ['Cygnus', 'Comet Watch', 'Ornev']) await expect(dialog(page)).toContainText(name);
  await shot(page, proof, 'confirm');
  await b('Confirm order').click();
  await expect(page.getByText(/Surface strike ordered/)).toBeVisible();
  await b(/^Battles\s*1/).click();
  await expect(page.getByRole('region', { name: 'Our ships' })).toContainText('Cygnus');
  await expect(b(/^Withdraw formation/)).toHaveCount(0);
  await expect(b('Withdraw')).toHaveCount(0);
  await expect(page.locator('.fw-hull').filter({ hasText: 'Ornev' })).toContainText('Planetary site');
  await expect(page.locator('.fleet-optics-off')).toHaveCount(0);
  await page.waitForTimeout(680);
  const orbitalCard = page.locator('.fw-hull').filter({ hasText: 'Ornev' });
  await orbitalCard.hover();
  await page.mouse.wheel(0, 230);
  await page.waitForTimeout(260);
  await shot(page, proof, 'surface');
  await b('Still').click();
  await expect(b('Still')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
