/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, enter, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Create and split a named formation, review a real independent flight and read radar history', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const check = async () => {
    await expect(page.locator('.fleet-optics-off')).toHaveCount(0);
    expect(await page.locator('.wing-desk').evaluate(collectClipping)).toEqual([]);
  };
  const click = (label: string | RegExp) => button(page, label).click();
  await aboard(page, 'combat-1288');
  await key(page, 'f');
  await click('Fleets and expeditions');
  const desk = page.getByRole('region', { name: 'Fleets and expeditions' });
  await expect(desk).toBeVisible();
  await expect(button(desk, 'New fleet')).toBeEnabled({ timeout: 18000 });
  await expect(desk.locator('.wing-pick button')).not.toHaveCount(0);
  await button(desk.locator('.wing-pick'), /Watchkeeper of the Eastern Approach/).click();
  await shot(page, proof, 'en-solo');
  await click('New fleet');
  await expect(page.getByLabel('Fleet name')).toBeFocused();
  await page.keyboard.type('Carina');
  const choices = desk.locator('.wing-edit .wing-checkbox');
  const total = await choices.count();
  if (total > 1) await desk.locator('.wing-edit .wing-checkbox[aria-pressed=false]').first().click();
  await shot(page, proof, 'en-assemble');
  await click('Save fleet');
  await expect(desk.getByText('Fleet saved.')).toBeVisible();
  await expect(desk.getByRole('heading', { name: 'Carina' })).toBeVisible();
  await check();
  await shot(page, proof, 'en-fleet');
  await click('Edit fleet');
  if (total > 1) {
    await button(desk, /^Promote /)
      .first()
      .click();
    await shot(page, proof, 'en-promote');
    await desk
      .locator('.wing-edit .wing-checkbox[aria-pressed=true]')
      .filter({ hasNotText: 'Watchkeeper' })
      .first()
      .click();
  }
  await click('Save fleet');
  await expect(desk.getByText('Fleet saved.')).toBeVisible();
  await click('Edit fleet');
  await click('Dissolve fleet');
  await expect(button(desk, 'Cancel')).toBeFocused();
  await key(page, 'Escape');
  await expect(desk.getByRole('heading', { name: 'Carina' })).toBeVisible();
  await click('Edit fleet');
  await click('Dissolve fleet');
  await click('Confirm release');
  await expect(desk.getByText('Ships released.')).toBeVisible();
  await button(desk.locator('.wing-pick'), /Watchkeeper/).click();
  await click('Point');
  const pair = (await desk.locator('.wing-source').innerText())
    .split('·')
    .pop()!
    .replace(/[\s,]|pc/g, '')
    .split('/')
    .map(Number);
  expect(pair.every(Number.isFinite)).toBe(true);
  await enter(desk.getByLabel('X · pc'), String(pair[0]! + 1));
  await enter(desk.getByLabel('Y · pc'), String(pair[1]!));
  await click('Review departure');
  await expect(button(desk, 'Dispatch fleet')).toBeEnabled();
  await shot(page, proof, 'en-check');
  await check();
  await key(page, 'Escape');
  await expect(button(desk, 'Review departure')).toBeFocused();
  await click('Review departure');
  await click('Dispatch fleet');
  await expect(desk.locator('.wing-journal')).toContainText('Under way');
  await shot(page, proof, 'en-signal');
  await check();
  await key(page, 'Escape');
  await key(page, 'Escape');
  await expect(page.getByRole('complementary', { name: 'Fleet roster' })).toBeVisible();
  await click('Bridge settings');
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key(page, 'Escape');
  await click('Flottes et expéditions');
  await click('Vengeance');
  await expect(page.getByText(/Sélectionnez un hostile/)).toBeVisible();
  await expect(button(page, 'Vérifier le départ')).toBeDisabled();
  await shot(page, proof, 'fr-station');
  await click(/Signaux/);
  await expect(page.locator('.wing-journal')).toContainText('Aucune attaque observée');
  await shot(page, proof, 'fr-history');
  await check();
  expect(errors).toEqual([]);
});
