/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @verifies docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @verifies docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, shot, dialog } from './channelSteps';
import { collectClipping } from '../tests/clipping';
const fr = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: fr ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Open fire from an installed garrison and observe the visitor return fire in hover', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const b = (name: string | RegExp) => button(page, name),
    t = (en: string, f: string) => (fr ? f : en);
  await aboard(page, 'combat-1288');
  if (fr) {
    await b('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(page, 'Escape');
    await expect(page.locator('.cab-opt')).toHaveCount(0);
  }
  await b(t('Defense', 'Défense')).click();
  await b(t('Garrison', 'Garnison')).click();
  const gun = b(t('Fire from ground', 'Tir depuis le sol'));
  await expect(gun).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('.def-right')).toContainText('Comet Watch');
  await gun.hover();
  await shot(page, proof, 'armed');
  await gun.click();
  const turret = t('Light turret', 'Tourelle légère');
  await expect(dialog(page)).toContainText(turret);
  await expect(dialog(page)).toContainText('Comet Watch');
  await key(page, 'Escape');
  await expect(dialog(page)).toHaveCount(0);
  await gun.click();
  await button(dialog(page), t('Confirm order', 'Confirmer l’ordre')).click();
  await expect(
    page.getByText(t('Ground fire ordered.', 'Ordre de tir au sol envoyé.'), { exact: true }),
  ).toBeVisible();
  await b(fr ? /^Combats\s*1/ : /^Battles\s*1/).click();
  const watch = page.locator('.fw-hull');
  await expect(watch.filter({ hasText: turret })).toHaveCount(1);
  await expect(watch.filter({ hasText: 'Comet Watch' })).toHaveCount(1);
  await expect(watch.filter({ hasText: 'Polar Guard' })).toHaveCount(0);
  await shot(page, proof, 'opened');
  const log = page.locator('.fw-log');
  for (let n = 1; n <= 2; n++) {
    const replay = button(log, new RegExp(t('Replay', 'Revoir') + '\\s*' + n + '$'));
    await expect(replay).toBeEnabled({ timeout: 45000 });
    const line = (await log.locator(':scope > span').innerText()).trim();
    console.info(JSON.stringify({ n, line }));
    await shot(page, proof, 'return-' + n);
    expect(line.match(/→/g)).toHaveLength(2);
    expect(line).toContain(turret + ' → Comet Watch');
    expect(line).toContain('Comet Watch → ' + turret);
    if (n === 1 || n === 2) {
      await replay.click();
      const id = page.locator('.fleet-optics-tags span').filter({ hasText: /^G1$/ });
      await expect(button(page.locator('.fw-rec'), t('Live', 'Direct'))).toBeVisible();
      await expect(id).toHaveCount(1);
      await expect(id).toBeVisible();
      await page.waitForTimeout(300);
      await shot(page, proof, 'monitor-' + n);
      await button(page.locator('.fw-rec'), t('Live', 'Direct')).click();
      await expect(page.locator('.fw-rec small')).toHaveText(t('Live', 'Direct'));
      await expect(id).toBeVisible();
    }
  }
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
