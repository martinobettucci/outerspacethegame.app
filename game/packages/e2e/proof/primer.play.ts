/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { primerWorld } from '../../server/src/db/primerWorld';

/** Prepared `primer` career. Only the rendered controls, mouse and keyboard. */
test('Charge the primer, read a two-speed trip, launch, turn on the way and dock', async ({ page }, info) => {
  test.setTimeout(500_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const key = (name: string) => page.keyboard.press(name);
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  const enter = async (label: string | RegExp, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };
  await page.goto('/');
  await enter('E-mail', primerWorld().email);
  await enter('Password', 'OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeVisible();
  const home = (await nav.getByRole('group', { name: 'Planets' }).getByRole('button').first().innerText()).trim().split('\n')[0]!;
  const command = async () => {
    await button('Fleet').first().click();
    await page.getByRole('button', { name: /First hauler/i }).click();
    await button('Command ship').click();
  };
  await command();
  const gear = page.getByRole('region', { name: /Active gear — jump primer/ });
  await openTab(page, 'Systems');
  await wheelTo(gear.getByRole('spinbutton'));
  await enter(/Duration \(game-hours\) jump_primer/, '8');
  await shot('01-charge');
  await button('Start process and hold the ship').click();
  await confirmSpend(page);
  await expect(gear).toContainText(/Process/);
  await shot('02-charging');
  const left = gear.getByText(/Jump boost left/);
  await expect(left).toBeVisible({ timeout: 60_000 });
  console.log('Boost', await left.innerText());
  await shot('03-boost');

  const review = page.getByRole('dialog', { name: 'Review course' });
  const boost = review.getByText('Primer boost', { exact: true }).locator('+ dd');
  await button('Send ship').click();
  for (let i = 0; i < 22; i++) await key('ArrowDown');
  await key('Enter');
  await expect(boost).toContainText(/ends after|covers the whole trip/);
  console.log('Review', (await review.innerText()).replace(/\s+/g, ' '));
  await shot('04-two-speeds');
  await button('Launch').click();
  await expect(button('Change course')).toBeVisible({ timeout: 15_000 });
  await shot('05-under-way');

  // The new course is taken where the ship really is.
  const list = page.getByRole('combobox', { name: 'Choose destination', exact: true });
  await button('Change course').click();
  const options = (await list.getByRole('option').allTextContents()).map((s) => s.trim());
  const steps = options.indexOf(home);
  expect(steps).toBeGreaterThan(0);
  await list.click();
  await key('Home');
  for (let i = 0; i < steps; i++) await key('ArrowDown');
  await key('Enter');
  await expect(review).toContainText('Turn position');
  console.log('Turn', (await review.innerText()).replace(/\s+/g, ' '));
  await shot('06-turn');
  await button('Launch').click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course changed');
  await expect(page.getByRole('complementary', { name: /First hauler/i })).toContainText('in orbit', { timeout: 90_000 });
  await shot('07-home');

  await nav.getByRole('button', { name: 'Codex' }).click();
  const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
  await reader.getByRole('button', { name: 'Flight & settlement', exact: true }).click();
  const heading = reader.getByRole('heading', { name: 'Jump primer' });
  await reader.getByRole('article').hover();
  await expect(async () => {
    await page.mouse.wheel(0, 240);
    await expect(heading).toBeInViewport({ timeout: 700 });
  }).toPass({ timeout: 25_000 });
  await shot('08-codex');
  await key('Escape');

  // The same charge and review in French on a compact screen.
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  const ordre = page.getByRole('dialog', { name: 'Vérifier la route' });
  const amorce = ordre.getByText('Accélération de l’amorce', { exact: true }).locator('+ dd');
  const equipement = page.getByRole('region', { name: /Équipement actif/ });
  await expect(equipement).toBeVisible();
  // The first boost runs out before the next charge begins.
  await expect(equipement.getByText(/Accélération restante/)).toHaveCount(0, { timeout: 60_000 });
  await wheelTo(equipement.getByRole('spinbutton'));
  await equipement.getByRole('spinbutton').click();
  await key('Control+a');
  await page.keyboard.type('6');
  await equipement.getByRole('button', { name: /Lancer le procédé et immobiliser le vaisseau/ }).click();
  await confirmSpend(page);
  await expect(equipement.getByText(/Accélération restante/)).toBeVisible({ timeout: 60_000 });
  await wheelTo(equipement.getByText(/Accélération restante/));
  await shot('09-acceleration');
  await button('Envoyer le vaisseau').click();
  for (let i = 0; i < 22; i++) await key('ArrowRight');
  await key('Enter');
  await expect(amorce).toContainText(/s’arrête après|couvre tout le trajet/);
  console.log('Route', (await ordre.innerText()).replace(/\s+/g, ' '));
  await shot('10-route');
  expect(errors).toEqual([]);
});
