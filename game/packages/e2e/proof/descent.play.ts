/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { test, expect } from '@playwright/test';
import { button, shot, key } from './channelSteps';
import { collectClipping } from '../tests/clipping';
import { localRun } from '../localRun';
const small = process.env.ATG_SMALL_VIEW === '1',
  backup = process.env.ATG_VIEW_OFF === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
  ...(backup
    ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } }
    : {}),
});
test('Compare an intact garrison, a lost craft and a safe landing in the exercise', async ({
  page,
}, proof) => {
  test.setTimeout(260000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  page.on('request', (r) => {
    if (!['GET', 'HEAD'].includes(r.method()) || new URL(r.url()).pathname.startsWith('/api/'))
      errors.push(r.method() + ' ' + r.url());
  });
  await page.goto('/studies/descent/?lang=fr');
  const main = page.getByRole('main'),
    report = page.getByRole('status');
  const click = async (name: string) => button(page, name).click();
  const record = async (tag: string) => {
    await page.mouse.move(3, 3);
    await page.waitForTimeout(backup ? 100 : 1050);
    await expect(page.locator('canvas')).toHaveCount(backup ? 0 : 1);
    await shot(page, proof, tag);
    expect(await main.evaluate(collectClipping)).toEqual([]);
    expect(await main.evaluate((r) => r.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  };
  const detent = page.getByRole('slider', { name: 'Vue de la démonstration' });
  const advance = async () => click('Étape suivante');
  await expect(report).toContainText('L’intercepteur');
  if (backup) await expect(main).toContainText('Vue 3D indisponible');
  else {
    await page.locator('canvas').click({ position: { x: 50, y: 98 } });
    for (const k of ['e', 'q', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', '-', '+', '0'])
      await key(page, k);
    const canvas = page.locator('canvas');
    await page.waitForTimeout(1250);
    const first = await canvas.screenshot();
    await key(page, 'e');
    await page.waitForTimeout(370);
    expect((await canvas.screenshot()).equals(first)).toBe(false);
    await key(page, '0');
    await page.waitForTimeout(520);
    if (small) expect((await canvas.screenshot()).equals(first)).toBe(true);
    await click('Rotation droite');
    await click('Recentrer');
  }
  await record('fr-orbit');
  await expect(main).toContainText('Portée du canon · ≤ 1 pc');
  await click('Lecture');
  await expect(report).toContainText('riposte', { timeout: 15000 });
  await click('Pause');
  await click('Revenir au début');
  await page.getByText('Survol', { exact: true }).first().click();
  await expect(detent).toHaveValue('1');
  await record('fr-hover');
  await key(page, 'ArrowRight');
  await expect(report).toContainText('Descente interdite');
  await record('fr-locked');
  await key(page, 'End');
  await expect(main).toContainText('Aperçu seul');
  await expect(report).toContainText('Descente interdite');
  await click('Variante');
  await page.getByText('Descente', { exact: true }).first().click();
  await expect(report).toContainText('Un char');
  await record('fr-descent');
  await advance();
  await advance();
  await expect(report).toContainText('Transport perdu');
  await record('fr-loss');
  await click('Journal');
  await record('fr-record');
  await page.getByRole('switch', { name: 'Canon en priorité' }).click();
  await click('Escouade');
  await page.getByText('Sol', { exact: true }).first().click();
  await expect(report).toContainText('Rampe ouverte');
  await record('fr-ramp');
  await click('Lecture');
  await expect(report).toContainText('Exposition 1 / 2');
  await click('Pause');
  await advance();
  await advance();
  await expect(report).toContainText('Périmètre sécurisé');
  await record('fr-cover');
  await page.getByRole('radio', { name: 'Neutraliser le relais' }).click();
  for (let i = 0; i < 4; i++) await advance();
  await expect(report).toContainText('Relais neutralisé');
  await record('fr-relay');
  await page.getByRole('radio', { name: 'Abriter les habitants' }).click();
  await page.getByRole('switch', { name: 'Vétéran dans l’escouade' }).click();
  await expect(main).toContainText('Lieutenante Mara');
  await advance();
  await record('fr-evac');
  for (let i = 0; i < 3; i++) await advance();
  await expect(report).toContainText('Six habitants à l’abri');
  await record('fr-shelter');
  await click('Switch to English');
  await page.getByRole('switch', { name: 'Protection screen' }).click();
  await click('Ranges');
  await page.getByText('Flyover', { exact: true }).first().click();
  await record('en-flyover');
  await click('Still');
  await click('Next step');
  await click('Previous step');
  await click('Restart');
  await click('Play');
  await expect(report).toContainText('Six residents sheltered', { timeout: 85000 });
  await expect(button(page, 'Replay')).toBeVisible({ timeout: 15000 });
  await click('Log');
  await record('en-result');
  await click('Replay');
  await expect(report).toContainText('Interceptor inbound');
  await click('Pause');
  await click('Current rule');
  await click('Squad');
  await record('en-crew');
  expect(errors).toEqual([]);
});
