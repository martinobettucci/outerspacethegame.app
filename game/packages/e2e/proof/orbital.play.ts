/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { expect, test, type Page, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';
import { blockOf, openBlock } from '../tests/panelBlocks';

test.use({ viewport: { width: 1280, height: 800 } });
test('Earn the final hull, depart through a reviewed manifest and revisit the moved gate', async ({
  page,
}, info) => {
  test.setTimeout(1_950_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  async function shot(name: string) {
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  }
  async function enter(label: string, value: string) {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  }
  async function pressTile(tile: Locator) {
    await expect(tile).toBeAttached();
    for (let i = 0; i < 100; i++) {
      if (await tile.and(page.locator(':focus')).count()) {
        await key('Enter');
        return;
      }
      await key('Tab');
    }
    throw Error('Surface cannot be reached by keyboard');
  }
  const nav = page.getByRole('navigation', { name: 'Main' });
  const canvas = page.getByTestId('planet-canvas').locator('canvas');
  async function surface(pattern: RegExp) {
    await button(pattern, nav).click();
    await expect(canvas).toBeVisible();
  }
  async function reconnect() {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible();
  }
  const works = blockOf(page, 'world');
  const account = page.getByRole('region', { name: 'Building settings' })
    .locator('.order-account[data-order="habitat"]').getByTestId('works-account');
  const site = button(/Tile \d+ — artificial planet yard L1/i);
  const ready = button('Prepare deployment', works);
  const dialog = (name: string) => page.getByRole('dialog', { name, exact: true });
  await page.goto('/');
  await enter('E-mail', 'atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await surface(/Rysh/);
  await wait(2400);
  await shot('01-rysh');
  await pressTile(site);
  await expect(works).toBeVisible();
  await openBlock(page, 'world');
  await wait(930);
  await shot('02-assembly');
  if (await button('Review assembly', works).isVisible()) {
    const ledger = dialog('Yard delivery · Habitat assembly');
    const deliver = button('Review assembly', works);
    await deliver.click();
    await expect(ledger).toContainText('14,975');
    await expect(ledger.getByRole('spinbutton', { name: 'Agree to Heavy steel' })).toHaveValue('25');
    await expect(ledger.getByRole('spinbutton', { name: 'Agree to Colonizers' })).toBeDisabled();
    await enter('Agree to Heavy steel', '26');
    await expect(button('Review assembly', ledger)).toBeDisabled();
    await enter('Agree to Heavy steel', '13');
    await button('Review assembly', ledger).click();
    await expect(ledger).toContainText('Part of the bill agreed.');
    await shot('03-partial');
    await key('Escape');
    await key('Escape');
    await expect(ledger).toHaveCount(0);
    await expect(deliver).toBeFocused();
    await key('Enter');
    await button('Review assembly', ledger).click();
    await expect(ledger).toContainText('Accepting the whole bill starts assembly.');
    await expect(ledger.getByTestId('works-short')).toBeVisible();
    await shot('04-authorize');
    await expect(button('Back', ledger)).toBeFocused();
    await key('Tab');
    await key('Enter');
    await expect(ledger).toHaveCount(0);
    await expect(account).toBeVisible();
    await expect(account.locator('li progress').first()).not.toHaveAttribute('value', '0');
    await shot('05-building');
    await reconnect();
    await surface(/Rysh/);
    await pressTile(site);
    await expect(account).toHaveAttribute('data-state', 'waiting', { timeout: 90_000 });
    await expect(account.locator('li[data-short]')).not.toHaveCount(0);
    await shot('06-supply');
    return;
  }
  await expect(ready).toBeEnabled();
  await ready.click();
  const launch = dialog('Commission habitat');
  await expect(launch).toBeVisible();
  await expect(button('Review deployment', launch)).toBeDisabled();
  await enter('Habitat name', 'Kepler Reach');
  const target = await launch.getByLabel('X', { exact: true }).inputValue();
  await enter('X', '-1');
  await expect(button('Review deployment', launch)).toBeDisabled();
  await enter('X', target);
  await wait(860);
  await shot('07-station');
  await button('Review deployment', launch).click();
  await expect(button('Back', launch)).toBeFocused();
  await key('Escape');
  await expect(button('Review deployment', launch)).toBeFocused();
  await key('Enter');
  await expect(button('Back', launch)).toBeFocused();
  await key('Tab');
  await expect(button('Commission world', launch)).toBeFocused();
  await key('Enter');
  await expect(button('Set course')).toBeVisible({ timeout: 11000 });
  await expect(canvas).toBeVisible();
  await expect(page.getByText('Sealed decks', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('article', { name: /^(mine|crystal extractor|terraformer) ·/i }),
  ).toHaveCount(0);
  await wait(1800);
  await shot('08-kepler');
  await canvas.click({ position: { x: 70, y: 140 } });
  await key('q');
  await key('PageDown');
  await key('-');
  await wait(1200);
  await shot('09-wide');
  await key('Home');

  async function transfer() {
    await button('Set course').click();
    const console = dialog('Orbital navigation');
    const bearing = console.getByRole('slider', { name: 'Bearing' });
    const length = console.getByRole('slider', { name: 'Distance in parsecs' });
    const review = button('Review course', console);
    await expect(console).toContainText('100 T');
    await bearing.click();
    await key('Home');
    await key('ArrowRight');
    await expect(bearing).toHaveValue('1');
    await key('Home');
    await length.click();
    await key('End');
    // A long route may also leave the surveyed area. Fuel alone allows
    // review and identifies the next stop before any cells leave.
    if (await review.isEnabled()) {
      await review.click();
      await expect(console.getByTestId('works-short')).toBeVisible();
      await expect(button('Engage drive', console)).toBeEnabled();
      await shot('10-limit');
      await key('Escape');
    }
    await length.click();
    await key('Home');
    await expect(console).toContainText('40 T');
    for (let i = 0; i < 3; i++) await key('ArrowRight');
    await expect(console).toContainText('100 T');
    await review.click();
    await shot('11-review');
    await key('Escape');
    await key('Escape');
    await expect(console).toHaveCount(0);
    await expect(button('Set course')).toBeFocused();
    await key('Enter');
    await review.click();
    await expect(button('Back', console)).toBeFocused();
    await key('Tab');
    await expect(button('Engage drive', console)).toBeFocused();
    const before = await console.locator('.orbit-fix b').first().innerText();
    const target = await console.locator('.orbit-fix b').last().innerText();
    await key('Enter');
    await expect(console).toContainText('Engaged');
    await wait(850);
    await expect(button('Return to deck', console)).toBeFocused();
    await shot('12-flight');
    await key('Escape');
    await wait(650);
    await expect(console).toHaveCount(0);
    await shot('13-engines');
    await reconnect();
    await surface(/Kepler Reach/);
    const track = button('Track course');
    if (await track.isVisible()) {
      await track.click();
      await expect(console).toContainText('Engaged');
      await shot('14-track');
      await key('Escape');
    }
    await expect(button('Set course')).toBeVisible({ timeout: 36_000 });
    await button('Set course').click();
    await expect(console.locator('.orbit-fix b').first()).toHaveText(target);
    expect(target).not.toEqual(before);
    await expect(console.locator('dt:has-text("Cells in store") + dd')).toHaveText('100 T');
    await shot('15-position');
    await key('Escape');
  }
  await transfer();
  await key('f');
  await button(/Sovereign/, page.getByRole('complementary', { name: 'Fleet roster' })).click();
  await button('Command ship').click();
  const gates = page.getByRole('region', { name: 'Available gates' });
  await openTab(page, 'Berth');
  await expect(gates).toContainText('Owner passage · no toll');
  await button('Inspect gate', gates).click();
  await wait(880);
  await shot('16-link');
  await button(/Traverse gate → Kepler Reach · No toll/i, gates).click();
  await expect(page.getByText(/Gate crossed/)).toBeVisible();
  await wait(1270);
  await shot('17-arrival');
  await button('Send ship').click();
  const index = page.getByRole('combobox', { name: 'Choose destination' });
  await index.click();
  await page.keyboard.type('Kepler Reach');
  await key('Enter');
  const launchAgain = dialog('Review course');
  await expect(launchAgain).toContainText('Kepler Reach');
  await button('Launch', launchAgain).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.');
  const land = button('Land');
  await openTab(page, 'Berth', { timeout: 45_000 });
  await expect(land).toBeVisible({ timeout: 45_000 });
  await land.click();
  await expect(page.locator('.galaxy-notice')).toContainText('Touchdown.');
  await shot('18-landed');
  await reconnect();
  await surface(/Kepler Reach/);
  await expect(button('Set course')).toBeVisible();
  await wait(1480);
  await shot('19-persistent');
  expect(errors).toEqual([]);
});
