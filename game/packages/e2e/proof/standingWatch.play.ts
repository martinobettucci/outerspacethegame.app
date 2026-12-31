/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @verifies docs/BACKLOG.md#O6-38 | docs/OVERHAUL.md §§O6.32, O6.38 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–7 | docs/FLIGHT.md §1/5/8 | docs/GAME_BOOK.md §12/15 | docs/DESIGN_SYSTEM_APP.md §5/6/14 | docs/MANUAL_PLAN.md §6–7 */
import { expect, test, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  actionTimeout: 45000,
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Carry civilian standing orders through storage, crew release and a return to the bridge', async ({
  page,
}, info) => {
  test.setTimeout(600000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  const reconnect = async () => {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible({ timeout: 60000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60000 });
  };
  const input = async (field: Locator, text: string) => {
    await field.click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  await page.goto('/');
  // Prepared `flight` career: storing needs a world with an active spaceport,
  // which a new Sovereign does not have yet. Prepare a new database per run.
  await input(page.getByLabel('E-mail', { exact: true }), 'flight-2628@atg.local');
  await input(page.getByLabel('Password', { exact: true }), 'OrbitStage-47');
  await key('Enter');
  await expect(nav).toBeVisible({ timeout: 60000 });
  const index = page.getByRole('combobox', { name: 'Galaxy contact index' });
  await expect(index.getByRole('option', { name: 'First hauler', exact: true })).toHaveCount(1, {
    timeout: 60000,
  });
  await index.click();
  await page.keyboard.type('First hauler');
  await key('Enter');
  const deck = page.getByRole('complementary', { name: 'First hauler', exact: true });
  const phase = deck.locator('.helm-signal strong');
  const defense = page.getByRole('region', { name: 'Defense', exact: true });
  const selected = defense.getByRole('region', { name: 'Selected ship' });
  const orders = button('Orders', selected);
  const escape = selected.getByRole('checkbox', { name: 'Escape when attacked' });
  const apply = button('Apply orders', selected);
  const lock = 'Launch from storage before setting orders.';
  const visit = async () => {
    await expect(selected.getByRole('heading', { name: 'First hauler' })).toBeVisible({ timeout: 45000 });
    await orders.click();
    await expect(selected).toContainText('Unarmed hull. Choose whether to evade incoming fire.');
    await expect(button('Hold fire', selected)).toHaveCount(0);
    await expect(apply).toBeDisabled();
  };
  const change = async () => {
    await key('Tab');
    await key('Tab');
    await expect(escape).toBeFocused();
    await key('Space');
  };
  const save = async () => {
    await expect(apply).toBeEnabled();
    await key('Tab');
    await expect(apply).toBeFocused();
    await key('Enter');
    await expect(defense.getByText('Standing orders saved.')).toBeVisible();
    await expect(apply).toBeDisabled();
  };
  const command = async () => {
    await button('Open fleet', selected).click();
    const roster = page.getByRole('complementary', { name: 'Fleet roster' });
    await expect(button(/First hauler/, roster)).toHaveAttribute('aria-pressed', 'true');
    await button('Command ship').click();
    await expect(deck).toBeVisible({ timeout: 45000 });
  };
  await expect(phase).toHaveText('at the dock');
  await button('Defense orders', deck).click();
  await visit();
  await expect(escape).toBeChecked();
  await change();
  await expect(escape).not.toBeChecked();
  await save();
  await shot('01-manual-escape');

  await command();
  await openTab(deck, 'Berth');
  await button('Warehouse', deck).click();
  await expect(page.locator('.galaxy-notice')).toContainText(
    'Hull warehoused — crew released to your hand.',
  );
  await expect(phase).toHaveText('in the warehouse');
  await expect(button('Send ship', deck)).toHaveCount(0);
  await openTab(deck, 'Flight');
  await button('Defense orders', deck).click();
  await visit();
  await expect(selected).toContainText(lock);
  await expect(escape).not.toBeChecked();
  await change();
  await expect(escape).toBeChecked();
  await expect(apply).toBeDisabled();
  await shot('02-locked-draft');

  // Discard the unsaved draft. An explicit return must show the last accepted policy.
  await reconnect();
  await button('Defense', nav).click();
  await visit();
  await expect(selected).toContainText(lock);
  await expect(escape).not.toBeChecked();
  await shot('03-still-manual');
  await command();
  await expect(phase).toHaveText('in the warehouse');
  await openTab(deck, 'Berth');
  await button('Retrieve', deck).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Redeployment under way.');
  await expect(phase).toHaveText('at the dock', { timeout: 90000 });
  const manifest = button(/Crew manifest/, deck);
  await openTab(deck, 'Flight');
  await expect(manifest).toContainText('0/1');
  const surface = page.getByLabel(/^Interactive galaxy map/);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const plot = async () => {
    await button('Send ship', deck).click();
    await expect(surface).toBeFocused();
    await key('ArrowDown');
    await key('ArrowDown');
    await key('Enter');
    await expect(review).toContainText('Deep space');
    return review.locator('dt').filter({ hasText: 'Target' }).locator('+ dd').innerText();
  };
  const cancel = async () => {
    await key('Escape');
    await expect(surface).toBeFocused();
    await key('Escape');
    await expect(phase).toHaveText('at the dock');
  };
  const fix = await plot();
  await expect(review).toContainText('Fill the crew manifest before launch.');
  await expect(button('Launch', review)).toBeDisabled();
  await shot('04-no-pilot');
  await cancel();

  await manifest.click();
  const crew = page.getByRole('dialog', { name: 'Crew manifest for First hauler' });
  await expect(crew).toContainText('Seat 1 vacant');
  await button(/pilot/i, crew).click();
  await button('Assign crew', crew).click();
  await expect(crew).toContainText('All stations staffed');
  await button('Return to ship', crew).click();
  await expect(manifest).toContainText('1/1');
  expect(await plot()).toBe(fix);
  await expect(button('Launch', review)).toBeEnabled();
  await expect(review).not.toContainText('Fill the crew manifest');
  await shot('05-cleared');
  await cancel();

  await button('Defense orders', deck).click();
  await visit();
  await expect(selected).not.toContainText(lock);
  await expect(escape).not.toBeChecked();
  await change();
  await expect(escape).toBeChecked();
  await save();
  await reconnect();
  await key('d');
  await visit();
  await expect(escape).toBeChecked();
  await expect(selected).not.toContainText(lock);
  await shot('06-automatic-again');
  expect(errors).toEqual([]);
});
