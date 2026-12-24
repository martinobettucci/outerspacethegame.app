/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @verifies docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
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
  await button(desk.locator('.wing-pick'), /Comet Watch/).click();
  await b('New fleet').click();
  await expect(page.getByLabel('Fleet name')).toBeFocused();
  await page.keyboard.type('Cygnus');
  await b('Save fleet').click();
  await expect(desk.getByText('Fleet saved.')).toBeVisible();
  await b('Defense').click();
  await b(/Comet Watch/).click();
  await b(/^Surface/).click();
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
  await shot(page, proof, 'surface');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
