/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @verifies docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, shot, dialog } from './channelSteps';
import { collectClipping } from '../tests/clipping';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Choose a local group, switch to a named attack and break away together', async ({ page }, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const b = (name: string | RegExp) => button(page, name);
  const inspect = async (frame: string) => {
    await shot(page, proof, frame);
    expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  };
  await aboard(page, 'flight-2628');
  await key(page, 'f');
  await b('Fleets and expeditions').click();
  const desk = page.getByRole('region', { name: 'Fleets and expeditions' });
  await expect(desk.locator('.wing-pick button')).not.toHaveCount(0);
  if (!(await button(desk.locator('.wing-pick'), /Carina/).count())) {
    await button(desk.locator('.wing-pick'), /Polar Guard/).click();
    await b('New fleet').click();
    await expect(page.getByLabel('Fleet name')).toBeFocused();
    await page.keyboard.type('Carina');
    await button(desk.locator('.wing-edit'), /Saffron Wing/).click();
    await b('Save fleet').click();
    await expect(desk.getByText('Fleet saved.')).toBeVisible();
  } else await button(desk.locator('.wing-pick'), /Carina/).click();
  await shot(page, proof, 'two');
  if (!compact) {
    await b('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(page, 'Escape');
    await expect(page.locator('.cab-opt')).toHaveCount(0);
    await expect(page.locator('.wing-desk')).toContainText('Carina');
  }
  const t = (en: string, fr: string) => (compact ? en : fr);
  await b(t('Defense', 'Défense')).click();
  await b(/Polar Guard/).click();
  await button(page.locator('.def-index'), /Comet Watch/).click();
  await expect(b(t('Local group', 'Groupe local'))).toHaveAttribute('aria-pressed', 'true');
  await b(t('Engage', 'Engager')).click();
  await expect(dialog(page)).not.toContainText('Saffron Wing');
  await b(t('Cancel', 'Annuler')).click();
  await b('Carina').click();
  await expect(page.locator('.def-right')).toContainText('Saffron Wing');
  await expect(b('Carina')).toHaveAttribute('aria-pressed', 'true');
  await inspect('group');
  await b(t('Engage', 'Engager')).click();
  for (const name of ['Carina', 'Saffron Wing', 'Polar Guard', 'Comet Watch'])
    await expect(dialog(page)).toContainText(name);
  await expect(dialog(page)).not.toContainText('Peregrine');
  await shot(page, proof, 'attack');
  await b(t('Confirm order', 'Confirmer l’ordre')).click();
  await b(compact ? /^Battles\s*1/ : /^Combats\s*1/).click();
  const bank = page.getByRole('region', { name: t('Our ships', 'Nos coques') });
  await expect(bank).toContainText('Saffron Wing');
  await expect(bank).toContainText('Polar Guard');
  await expect(bank).not.toContainText('Peregrine');
  await expect(b(t('Withdraw formation', 'Repli de la formation') + ' · Carina · 2')).toBeEnabled();
  await inspect('battle');
  await b(t('Withdraw formation', 'Repli de la formation') + ' · Carina · 2').click();
  await expect(dialog(page)).toContainText('Saffron Wing');
  await expect(dialog(page)).toContainText('Polar Guard');
  await shot(page, proof, 'leave');
  if (compact) {
    await b(t('Cancel', 'Annuler')).click();
    await b('Withdraw').click();
    await expect(b(t('Withdraw formation', 'Repli de la formation') + ' · Carina · 1')).toBeEnabled();
    await b(t('Withdraw formation', 'Repli de la formation') + ' · Carina · 1').click();
    await expect(dialog(page)).toContainText('Already leaving');
    await shot(page, proof, 'one');
  }
  await b(t('Confirm order', 'Confirmer l’ordre')).click();
  await expect(b(t('Withdraw formation', 'Repli de la formation') + ' · Carina · 0')).toBeDisabled();
  await expect(b(t('Withdrawing', 'En repli'))).toBeVisible();
  await inspect('depart');
  expect(errors).toEqual([]);
});
