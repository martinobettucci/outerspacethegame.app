/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_SYSTEM_APP.md §14.75 */
/** @verifies docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** A captain builds a second turret, sees it beside the colony and reaches it from the surface.
 * ATG_VIEW_OFF=1 plays the same career without 3D. ATG_SMALL_VIEW=1 uses the small desktop in French. */
import { expect, test } from '@playwright/test';
import { localRun } from '../localRun';
import { collectClipping } from '../tests/clipping';
import { aboard, button, key, shot } from './channelSteps';
import { confirmSpend } from './confirmUnlock';

const fr = process.env.ATG_SMALL_VIEW === '1';
const radar = process.env.ATG_VIEW_OFF === '1';
test.use({
  viewport: fr ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  ...(radar ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } } : {}),
});

test('Build a turret, find it on the ground and open its station from there', async ({ page }, proof) => {
  test.setTimeout(290_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const t = (en: string, french: string) => (fr ? french : en);
  const b = (name: string | RegExp) => button(page, name);
  const t2 = (en: RegExp, french: RegExp) => (fr ? french : en);
  await aboard(page, 'combat-1288');
  if (fr) {
    await b('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(page, 'Escape');
  }
  await page.getByRole('navigation').getByRole('button', { name: /Velix/ }).first().click();
  const units = page.locator(radar ? '.surface-guard' : '.planet-post:not(.planet-craft)');
  const ready = async (count: number) => {
    if (radar) await expect(page.locator('.surface-fallback')).toBeVisible({ timeout: 30_000 });
    else await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
    await expect(units).toHaveCount(count, { timeout: 30_000 });
    await page.waitForTimeout(1500);
  };
  await ready(1);
  await expect(units).toHaveAccessibleName(
    t('Garrison · G1 · Light turret L1 · Powered', 'Garnison · G1 · Tourelle légère N1 · Alimenté'));
  await shot(page, proof, '01-one-turret');

  await units.click();
  const cockpit = page.locator('.def-cockpit');
  await expect(cockpit.locator('.def-choice')).toHaveCount(1, { timeout: 20_000 });
  await b(t('Production', 'Production')).click();
  await cockpit.locator('.def-machine').filter({ hasText: t('Light turret', 'Tourelle légère') }).click();
  await b(t('Queue unit', 'Lancer la production')).click();
  await confirmSpend(page);
  await shot(page, proof, '02-ordered');
  await b(t('Reserves', 'Réserves')).click();
  const deploy = b(t2(/^Deploy ·/, /^Déployer ·/));
  const fresh = cockpit.locator('.def-choice').nth(1);
  await expect(fresh).toBeVisible({ timeout: 120_000 });
  await fresh.click();
  await expect(deploy).toBeEnabled({ timeout: 20_000 });
  await deploy.click();
  await expect(cockpit.locator('.def-choice').filter({ hasText: t('Powered', 'Alimenté') })).toHaveCount(2, { timeout: 60_000 });
  await b(t('Open colony', 'Ouvrir la colonie')).click();
  await ready(2);
  await shot(page, proof, '03-two-turrets');
  // The colony is full. The new unit took no plot.
  await expect(page.locator(radar ? '.surface-fallback button:not(.surface-guard)' : '.planet-tile-keyboard-layer button')).toHaveCount(12);
  expect(await page.locator('.planet-stage').evaluate(collectClipping)).toEqual([]);

  // Keyboard only from here.
  const target = units.nth(1);
  const name = (await target.getAttribute('aria-label'))!;
  for (let i = 0; i < 60 && !(await units.first().and(page.locator(':focus')).count()); i++) await key(page, 'Tab');
  await expect(units.first()).toBeFocused();
  await key(page, radar ? 'Tab' : 'ArrowRight');
  await expect(target).toBeFocused();
  await shot(page, proof, '04-keyboard');
  await key(page, 'Enter');
  await expect(cockpit.locator('.def-choice[aria-pressed=true]')).toContainText(name.split(' · ')[2]!.slice(0, -3), { timeout: 20_000 });
  await expect(cockpit.locator('.def-choice[aria-pressed=true]')).toHaveCount(1);
  await shot(page, proof, '05-station');
  expect(errors).toEqual([]);
});
