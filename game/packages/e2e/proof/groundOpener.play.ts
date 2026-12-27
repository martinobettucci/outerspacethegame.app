/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @verifies docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
import { inspectMonitor } from './inspectMonitor';
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @verifies docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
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
  await page.getByRole('navigation').getByRole('button', { name: /Velix/ }).first().click();
  const map = page.getByTestId('planet-canvas');
  await expect(map).toHaveAttribute('data-surface', 'geology', { timeout: 35000 });
  const marker = page.locator('.planet-post:not(.planet-craft)');
  await expect(marker).toHaveCount(1);
  await expect(marker).toHaveAccessibleName(
    fr ? /Garnison · G1 · Tourelle légère/ : /Garrison · G1 · Light turret/,
  );
  await expect(page.locator('.planet-tile-keyboard-layer button')).toHaveCount(12);
  await page.waitForTimeout(1400);
  await shot(page, proof, 'shared');
  if (fr) {
    await map.locator('canvas').click({ button: 'right' });
    for (let i = 0; i < 36 && !(await marker.and(page.locator(':focus')).count()); i++)
      await key(page, 'Tab');
    await expect(marker).toBeFocused();
    await key(page, 'Enter');
  } else await marker.click();
  await expect(page.locator('.def-right .def-camera canvas')).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const gun = b(t('Fire from ground', 'Tir depuis le sol'));
  await expect(gun).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('.def-right')).toContainText('Comet Watch');
  await shot(page, proof, 'picket');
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
  const optics = page.locator('.fleet-optics');
  await expect(optics).toHaveAttribute('data-theater', 'hover');
  const terrain = optics.locator('canvas');
  await expect(terrain).toHaveAccessibleName(fr ? /Champ de bataille au sol/ : /Ground battlefield/);
  await expect(optics.locator('.fleet-optics-off')).toHaveCount(0);
  await page.waitForTimeout(1400);
  const survey = optics.locator('.fleet-optics-plan');
  await expect(survey).toHaveText(t('Local plan · 12 buildings', 'Plan local · 12 bâtiments'));
  const checkSignal = async () => {
    const [badge, control] = await Promise.all([
      survey.boundingBox(),
      page.locator('.fw-rec').boundingBox(),
    ]);
    expect(badge!.x).toBeGreaterThan(control!.x + control!.width);
  };
  await checkSignal();
  await shot(page, proof, 'land');
  await inspectMonitor(page, proof, fr, 'surface');
  await terrain.click();
  await key(page, 'q');
  await key(page, 'PageUp');
  await button(optics, t('Zoom in', 'Rapprocher')).click();
  await page.waitForTimeout(360);
  await shot(page, proof, 'ridge');
  await button(optics, t('Center', 'Recentrer')).click();
  const hold = button(page.locator('.fw-rec'), t('Still', 'Fixe'));
  await hold.click();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  // The view finishes centering, then every held image is the same.
  let held = await terrain.screenshot();
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(240);
        const next = await terrain.screenshot();
        const same = next.equals(held);
        held = next;
        return same;
      },
      { timeout: 5000 },
    )
    .toBe(true);
  await hold.click();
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
      if (n === 1) {
        const opener = b(t('Enlarge monitor', 'Agrandir le moniteur'));
        await opener.click();
        await expect(terrain).toBeFocused();
        await key(page, 'Shift+Tab');
        await key(page, 'Shift+Tab');
        const live = button(page.locator('.fw-rec'), t('Live', 'Direct'));
        await expect(live).toBeFocused();
        await shot(page, proof, 'strike-action');
        await expect(live).toBeHidden({ timeout: 7000 });
        await expect(terrain).toBeFocused();
        await key(page, 'Escape');
        await expect(opener).toBeFocused();
      } else await button(page.locator('.fw-rec'), t('Live', 'Direct')).click();
      await expect(page.locator('.fw-rec small')).toHaveText(t('Live', 'Direct'));
      await expect(id).toBeVisible();
    }
  }
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
