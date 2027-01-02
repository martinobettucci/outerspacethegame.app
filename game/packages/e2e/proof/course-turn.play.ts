/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @verifies docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @verifies docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §20 | docs/DAT.md §14.57 | docs/MANUAL_PLAN.md §10.56 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';

test('Turn the first hauler back to its home world from free flight', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const key = (name: string) => page.keyboard.press(name);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const shot = (name: string) => page.screenshot({
    path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94,
  });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'turn-' + Date.now() + '@atg.local');
  await enter('Password', 'Turn-' + Date.now() + '-helm');
  await enter('Sovereign name', 'Ankaa');
  await button('Awaken').click();
  const label = page.locator('.galaxy-label--owned span').first();
  await expect(label).toBeVisible({ timeout: 25_000 });
  const home = (await label.innerText()).trim();
  await key('f');
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  await fleet.getByRole('button', { name: /First hauler/i }).click();
  await button('Command ship').click();
  await button('Send ship').click();
  for (let i = 0; i < 12; i++) await key('ArrowDown');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Deep space');
  await expect(button('Launch')).toBeEnabled();
  console.log('Outbound', await review.innerText());
  await shot('01-outbound');
  await button('Launch').click();
  await expect(button('Change course')).toBeVisible({ timeout: 15_000 });
  await shot('02-under-way');

  // Open the native list before walking it. Changing a closed selector
  // with the arrow keys would immediately plot the neighbouring planet.
  const chooseHome = async (name: string) => {
    const list = page.getByRole('combobox', { name, exact: true });
    const options = (await list.getByRole('option').allTextContents()).map(s => s.trim());
    const steps = options.indexOf(home);
    expect(steps).toBeGreaterThan(0);
    await list.click();
    await expect(list).toBeFocused();
    await key('Home');
    for (let i = 0; i < steps; i++) await key('ArrowDown');
    await key('Enter');
  };
  const aimHome = async () => {
    await button('Change course').click();
    await chooseHome('Choose destination');
    await expect(review).toContainText(home);
    await expect(review).toContainText('Turn position');
    await expect(review).toContainText('Not burned yet');
  };
  await aimHome();
  await key('Escape');
  await expect(review).toBeHidden();
  await key('Escape');
  await expect(button('Change course')).toBeFocused();
  await aimHome();
  const fix = review.getByText('Turn position', { exact: true }).locator('+ dd');
  const initial = await fix.innerText();
  await expect(fix).not.toHaveText(initial);
  await expect(button('Launch')).toBeEnabled();
  console.log('Return', await review.innerText());
  await shot('03-turn');
  await button('Launch').click();
  const confirmation = page.locator('.galaxy-notice');
  await expect(confirmation).toContainText('Course changed');
  console.log('Turn accepted', await confirmation.innerText());
  await shot('04-confirmed');
  const instrument = page.getByRole('complementary', { name: /First hauler/i });
  await expect(instrument).toContainText('in orbit', { timeout: 75_000 });
  await expect(instrument).toContainText(home);
  await expect(button('Send ship')).toBeVisible();
  await shot('05-home');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Codex' }).click();
  const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
  await expect(reader).toBeVisible();
  await key('/');
  await expect(reader.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('Change course');
  await expect(reader.getByRole('option').first()).toContainText('Flight & settlement');
  await key('Enter');
  const article = reader.getByRole('article');
  const heading = article.getByRole('heading', { name: 'Change course in flight' });
  await expect(heading).toBeVisible();
  await article.hover();
  const limit = article.getByText(/Minimum ordinary flight distance · [\d.]+ pc/);
  await expect(async () => {
    await page.mouse.wheel(0, 240);
    await expect(limit).toBeInViewport({ ratio: 0.99, timeout: 700 });
  }).toPass({ timeout: 30_000 });
  await expect(heading).toBeInViewport();
  await shot('06-codex');

  // The same order in French, on a compact screen.
  await key('Escape');
  await expect(reader).toBeHidden();
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  const ordre = page.getByRole('dialog', { name: 'Vérifier la route' });
  await button('Envoyer le vaisseau').click();
  for (let i = 0; i < 12; i++) await key('ArrowRight');
  await key('Enter');
  await button('Lancer').click();
  await button('Changer de cap').click({ timeout: 15_000 });
  await chooseHome('Choisir la destination');
  await expect(ordre).toContainText(home);
  await expect(ordre).toContainText('Premier cargo');
  await expect(ordre).not.toContainText('First hauler');
  await expect(ordre).toContainText('Point de virage');
  await expect(ordre).toContainText('Pas encore brûlé');
  await expect(ordre).toContainText(/\d+,\d{2} u (?:chaud|froid|gaz)/);
  await expect(button('Lancer')).toBeEnabled();
  await shot('07-virage');
  await button('Lancer').click();
  await expect(confirmation).toContainText('Cap modifié à');
  await shot('08-confirme');
  expect(errors).toEqual([]);
});
