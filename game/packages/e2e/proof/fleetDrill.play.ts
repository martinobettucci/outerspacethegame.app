/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
import { test, expect } from '@playwright/test';
import { button, shot, key } from './channelSteps';
import { collectClipping } from '../tests/clipping';

test.use({
  viewport:
    process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
});
test('Operate the development fleet exercise without touching a career', async ({ page }, proof) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await page.goto('/studies/fleet/?lang=fr');
  const main = page.getByRole('main');
  const click = async (name: string | RegExp) => button(page, name).click();
  const record = async (tag: string) => {
    await page.mouse.move(3, 3);
    await expect(page.locator('.fleet-optics-off')).toHaveCount(0);
    await shot(page, proof, tag);
  };
  const inspect = async () => {
    expect(
      await main.evaluate((root) => [
        root.scrollWidth <= innerWidth + 1,
        root.scrollHeight <= innerHeight + 1,
      ]),
    ).toEqual([true, true]);
    expect(await main.evaluate(collectClipping)).toEqual([]);
  };
  await expect(button(page, 'Engager')).toBeVisible();
  await expect(main).toContainText('Tenax');
  const canvas = page.locator('canvas');
  await canvas.click({ position: { x: 14, y: 76 } });
  for (const code of ['q', 'e', 'PageUp', 'PageDown', '+', '-', 'Home']) await key(page, code);
  await click('Rotation à droite');
  await click('Recentrer');
  await click('Éloigner');
  await click('Rapprocher');
  await record('fr-formations');
  await inspect();
  await click(/A2.*Silex/);
  await expect(button(page, 'Bouclier')).toHaveAttribute('aria-disabled', 'true');
  await click(/A1.*Orphée/);
  await click('Bouclier');
  await click('Mémoriser');
  await click(/B1.*Caldera/);
  await expect(button(page, /B1.*Caldera/)).toHaveAttribute('aria-pressed', 'true');
  await click('Engager');
  await record('fr-interpose');
  await expect(button(page, /A1.*Orphée/)).toContainText('114/180', { timeout: 15000 });
  await expect(button(page, /A3.*Tenax/)).toContainText('80/80');
  await click('Réparation');
  await click('Laisser agir');
  await expect(button(page, 'Réparation')).toHaveAttribute('aria-pressed', 'true');
  await record('fr-engineer');
  await click('Reprendre');
  await click('01');
  await record('fr-replay');
  await click('Retour au direct');
  await expect(button(page, /A2.*Silex/)).toContainText('60/60', { timeout: 16500 });
  await expect(page.locator('.fd-end')).toHaveText('Transport dégagé', { timeout: 29000 });
  await expect(button(page, /A3.*Tenax/)).toContainText('56/80');
  await record('fr-rescue');
  await click('Recommencer');
  await click('Essaim');
  await click('Tir ventilé');
  await expect(button(page, /B5.*Vesper/)).toBeInViewport({ ratio: 0.99 });
  await inspect();
  await record('fr-fan');
  await click('Engager');
  await expect(page.locator('.fd-event')).toContainText('B5', { timeout: 14500 });
  await record('fr-spread');
  await expect(page.locator('.their .fd-count')).toHaveText([
    '40,2/60',
    '52,2/60',
    '44,2/60',
    '51,2/60',
    '34,2/60',
  ]);
  await click('Duel');
  await click('EN');
  await inspect();
  await click('Engage');
  await record('en-duel');
  await expect(page.locator('.fd-end')).toHaveText('Mutual loss', { timeout: 18000 });
  await record('en-losses');
  await click('Restart');
  await click('Convoy');
  await click('Reduced motion');
  await key(page, 'Tab');
  await key(page, 'Enter');
  await expect(button(page, 'Engager')).toBeVisible();
  await record('fr-reduced');
  expect(errors).toEqual([]);
});
