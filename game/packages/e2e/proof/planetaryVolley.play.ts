/** @spec docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @verifies docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @verifies docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
import { inspectMonitor } from './inspectMonitor';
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
test('Risk a raid under orbital cover and see the garrison and its fighter alternate', async ({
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
  await aboard(page, 'flight-2628');
  if (fr) {
    await b('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(page, 'Escape');
    await expect(page.locator('.cab-opt')).toHaveCount(0);
  }
  await b(t('Defense', 'Défense')).click();
  await b(/Comet Watch/).click();
  await b(/^Surface/).click();
  const pane = page.locator('.def-right');
  const hint = pane.getByText(t('Who opens fire?', 'Qui ouvre le feu ?'), { exact: true });
  await hint.click();
  await expect(pane).toContainText(
    t('Ships and batteries take turns', 'Vaisseaux et batteries se relaient'),
  );
  await expect(pane).toContainText(t('one exposed building', 'un seul bâtiment exposé'));
  await shot(page, proof, 'brief');
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  await key(page, 'Enter');
  await expect(pane.locator('details.def-approach')).not.toHaveAttribute('open', '');
  const strike = b(t('Strike surface', 'Bombarder'));
  await strike.click();
  await expect(dialog(page)).toContainText(t('No withdrawal', 'Aucun repli'));
  await expect(dialog(page)).toContainText('Velix');
  await shot(page, proof, 'warning');
  await key(page, 'Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(strike).toBeEnabled();
  await strike.click();
  await button(dialog(page), t('Confirm order', 'Confirmer l’ordre')).click();
  await expect(
    page.getByText(fr ? /Ordre de bombardement envoyé/ : /Surface strike ordered/),
  ).toBeVisible();
  await b(fr ? /^Combats\s*1/ : /^Battles\s*1/).click();
  await expect(page.locator('.fw-hull').filter({ hasText: 'Velix' })).toBeVisible();
  await expect(page.locator('.fw-hull').filter({ hasText: 'Polar Guard' })).toBeVisible();
  await shot(page, proof, 'approach');
  const optics = page.locator('.fleet-optics');
  await expect(optics).toHaveAttribute('data-theater', 'hover');
  const terrain = optics.locator('canvas');
  await expect(terrain).toHaveAccessibleName(fr ? /Champ de bataille au sol/ : /Ground battlefield/);
  await expect(optics.locator('.fleet-optics-off')).toHaveCount(0);
  await page.waitForTimeout(1400);
  const survey = process.env.ATG_PROOF_SURVEY === '1';
  await expect(optics.locator('.fleet-optics-plan')).toHaveText(
    survey
      ? t('Estimated layout · 12 buildings', 'Relevé estimé · 12 bâtiments')
      : t('Buildings masked', 'Bâtiments masqués'),
  );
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
  await page.waitForTimeout(200);
  // Keep the two actual monitor frames when the still control fails. A
  // changed turn can alter the battle, even with display motion disabled.
  const readMonitor = async (side: string) => {
    const turn = await page.locator('.fw-log').innerText();
    const image = await terrain.screenshot({ path: proof.outputPath('still-' + side + '.png') });
    return { image, turn };
  };
  const a = await readMonitor('first');
  await page.waitForTimeout(240);
  const bFrame = await readMonitor('second');
  expect(bFrame.turn, 'A volley landed during the still-frame check').toBe(a.turn);
  expect(bFrame.image.equals(a.image), 'Monitor changed within the same turn').toBe(true);
  await hold.click();
  const log = page.locator('.fw-log');
  const read: string[] = [];
  for (let n = 1; n <= 3; n++) {
    const replay = button(log, new RegExp(t('Replay', 'Revoir') + '\\s*' + n + '$'));
    await expect(replay).toBeEnabled({ timeout: 40000 });
    const line = (await log.locator(':scope > span').innerText()).trim();
    read.push(line);
    console.info(JSON.stringify({ n, line }));
    await shot(page, proof, 'salvo-' + n);
    expect(line.match(/→/g)).toHaveLength(2);
    expect(line).toContain('Comet Watch →');
    expect(line).toContain('→ Comet Watch');
    if (n === 1 || n === 2) {
      await replay.click();
      const id = page.locator('.fleet-optics-tags span').filter({ hasText: /^G$/ });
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
  expect(read.some((l) => l.includes('Polar Guard →'))).toBe(true);
  expect(read.some((l) => !l.includes('Polar Guard →'))).toBe(true);
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
