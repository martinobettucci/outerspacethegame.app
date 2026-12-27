/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** A fresh seeded proof with flyingRadar.sql per view, at ×2400.
 * A scout spends 36 real seconds within reach of the world on its way home. */
import { devices, expect, test, type Locator } from '@playwright/test';
import { PROBE_SCAN_PC } from '@atg/shared';

const fr = process.env.ATG_PROOF_LANG === 'fr';
const phone = process.env.ATG_PHONE_VIEW === '1';
const { defaultBrowserType: _, ...mobile } = devices['Pixel 7 landscape'];
test.use(phone ? mobile : { viewport: { width: 1440, height: 900 } });

test('a simple probe charts a world in flight and loses it before arriving', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = (item: Locator) => phone ? item.tap() : item.click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const shot = (label: string) => page.screenshot({ path: info.outputPath(label + '.jpeg'), type: 'jpeg', quality: 92 });
  const index = page.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index', exact: true });
  const destination = page.getByRole('combobox', { name: fr ? 'Choisir la destination' : 'Choose destination', exact: true });
  const world = index.getByRole('option', { name: 'Aster Vale', exact: true });
  const turn = button(fr ? 'Changer de cap' : 'Change course');
  const frame = button(fr ? 'Cadrer la portée' : 'Frame range');
  async function choose(list: Locator, name: string) {
    const labels = await list.getByRole('option').allTextContents();
    const steps = labels.findIndex(text => text.trim().startsWith(name));
    expect(steps, name).toBeGreaterThan(0);
    await list.click();
    await page.keyboard.press('Home');
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }

  await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type('demo@atg.local');
  await press(page.getByLabel('Password', { exact: true }));
  await page.keyboard.type('demo-password-1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
  }
  const probe = fr ? 'Farwatch N1' : 'Farwatch L1';
  await expect(index.getByRole('option', { name: probe })).toHaveCount(1);
  await expect(world).toHaveCount(0);
  await choose(index, probe);
  await expect(frame).toHaveText(PROBE_SCAN_PC + ' pc');
  await shot('01-before');
  await press(button(fr ? 'Envoyer le vaisseau' : 'Send ship'));
  await choose(destination, 'Lowhaven');
  const review = page.getByRole('dialog', { name: fr ? 'Vérifier la route' : 'Review course' });
  await expect(review).toContainText('Lowhaven');
  await press(button(fr ? 'Lancer' : 'Launch'));
  await expect(turn).toBeVisible({ timeout: 20_000 });
  await press(frame);
  await expect(world).toHaveCount(1, { timeout: 60_000 });
  await expect(turn).toBeVisible();
  await expect(page.locator('.galaxy-label', { hasText: 'Aster Vale' })).toBeInViewport({ timeout: 18_000 });
  await shot('02-in-flight');
  await choose(index, 'Aster Vale');
  const card = page.getByRole('complementary', { name: 'Aster Vale', exact: true });
  await expect(card.getByRole('region', { name: fr ? 'Renseignement N4' : 'Intel L4' })).toBeVisible();
  await shot('03-close');
  await expect(world).toHaveCount(0, { timeout: 70_000 });
  await expect(card).toHaveCount(0);
  await expect(page.locator('.galaxy-notice')).toContainText(fr ? 'Aster Vale · Aucun instrument' : 'Aster Vale · No instrument');
  await shot('04-lost');
  await choose(index, probe);
  await expect(turn).toBeVisible();
  expect(errors).toEqual([]);
});
