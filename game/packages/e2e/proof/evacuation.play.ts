/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @verifies docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { expect, test, type Page, type Locator } from '@playwright/test';
import { people } from '@atg/shared';
import { openTab } from './shipTabs';
import { partyOf, partyTotal } from './statsTabs';

test.use({ viewport: { width: 1280, height: 800 } });
/** A head count as the screen writes it, and back to the simulation's number. */
const heads = (count: number) => people(count, 'en');
const count = (text: string) => Number(text.replace(/[k,]/g, ''));
test('Protect residual residents or review and commit the last sailing from Draxath', async ({
  page,
}, info) => {
  test.setTimeout(110_000);
  const errors: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400 && response.status() !== 401)
      errors.push(response.status() + ' ' + new URL(response.url()).pathname);
  });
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

  const nav = page.getByRole('navigation', { name: 'Main' });
  const home = button(/Draxath/, nav);
  const aboard = page.getByRole('complementary', { name: 'Steel Dawn' });
  const cabin = aboard.getByRole('region', { name: 'Settlers' });
  const slider = cabin.getByRole('slider', { name: 'People to embark' });
  const ledger = page.getByRole('dialog', { name: 'Review abandonment' });
  const leave = button('Review departure', cabin);
  async function command() {
    await key('f');
    await button(/Steel Dawn/, page.getByRole('complementary', { name: 'Fleet roster' })).click();
    await button('Command ship').click();
    await openTab(aboard, 'Cabin');
    await expect(cabin).toBeVisible();
  }
  async function reconnect() {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible();
  }
  let lastCount = 0;
  const staying = cabin.locator('b').filter({ hasText: /stay home$/ });
  async function plan() {
    await command();
    await expect(cabin).toContainText('0/800k');
    await expect(slider).toBeEnabled();
    await slider.click();
    await key('End');
    const capacity = Number(await slider.getAttribute('max'));
    expect(capacity).toBeGreaterThan(0);
    expect(capacity).toBeLessThanOrEqual(800);
    if (!lastCount) lastCount = capacity;
    await expect(slider).toHaveValue(String(lastCount));
    await expect(staying).toHaveText(/^(0|\d[\d,]*k) stay home$/);
  }
  await page.goto('/');
  await enter('E-mail', 'atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(home).toBeVisible();
  await home.click();
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 30_000 });
  await wait(1350);
  await shot('01-origin');
  await plan();
  const remaining = count((await staying.innerText()).match(/^(0|\d[\d,]*k) stay home$/)![1]!);
  if (remaining > 0) {
    // At most two whole residents can remain after flooring three classes.
    expect(remaining).toBeLessThanOrEqual(2);
    console.info('Protected remainder', remaining, 'maximum travellers', lastCount);
    await expect(leave).toHaveCount(0);
    await expect(button('Embark', cabin)).toBeEnabled();
    await key('ArrowLeft');
    await expect(cabin).toContainText(heads(remaining + 1) + ' stay home');
    await key('End');
    await expect(cabin).toContainText(heads(remaining) + ' stay home');
    await expect(leave).toHaveCount(0);
    await shot('02-protected');
    await reconnect();
    await expect(home).toBeVisible();
    await plan();
    await expect(cabin).toContainText(heads(remaining) + ' stay home');
    await expect(leave).toHaveCount(0);
    await expect(ledger).toHaveCount(0);
    await shot('03-kept');
    expect(errors).toEqual([]);
    return;
  }
  await expect(leave).toBeEnabled();
  await key('ArrowLeft');
  await expect(cabin).toContainText('1k stay home');
  await expect(button('Embark', cabin)).toBeEnabled();
  await expect(leave).toHaveCount(0);
  await key('End');
  await expect(cabin).toContainText('0 stay home');
  await shot('02-last-seat');
  await leave.click();
  await expect(ledger).toContainText('Leave Draxath unclaimed?');
  // One line for each people, and together everyone who leaves.
  const party = ledger.getByRole('list', { name: 'Who travels' });
  await expect(party).toHaveCount(1);
  expect(await partyTotal(party)).toBeCloseTo(lastCount, 1);
  const manifest = await partyOf(party);
  console.info('Passenger list', lastCount, manifest.join(' '));
  await expect(button('Keep the colony', ledger)).toBeFocused();
  // The order is final, so the review names what the settlers take or lack.
  await expect(ledger.getByRole('region', { name: 'Founding supplies' })).toBeInViewport({ ratio: 0.9 });
  await wait(670);
  await shot('03-cabins');
  await key('Escape');
  await expect(ledger).toHaveCount(0);
  await expect(leave).toBeFocused();
  await expect(home).toBeVisible();
  await reconnect();
  await expect(home).toBeVisible();
  await plan();
  await leave.click();
  await key('Tab');
  await expect(button('Abandon and embark', ledger)).toBeFocused();
  await key('Enter');
  await expect(ledger).toHaveCount(0);
  await expect(home).toHaveCount(0);
  await expect(cabin).toContainText(heads(lastCount) + '/800k');
  await expect.poll(() => partyOf(cabin.getByRole('list', { name: 'Who travels' }))).toEqual(manifest);
  await expect(slider).toHaveCount(0);
  await shot('04-exodus');
  await reconnect();
  await expect(home).toHaveCount(0);
  await command();
  await expect(cabin).toContainText(heads(lastCount) + '/800k');
  await expect(slider).toHaveCount(0);
  await expect.poll(() => partyOf(cabin.getByRole('list', { name: 'Who travels' }))).toEqual(manifest);
  await shot('05-aboard');
  await key('Escape');
  const index = page.getByLabel('Galaxy contact index');
  await index.click();
  await page.keyboard.type('Draxath');
  await key('Enter');
  const released = page.getByRole('complementary', { name: 'Draxath' });
  await expect(released).toBeVisible();
  await expect(released).toContainText('Wild world — colonizable');
  await shot('06-unclaimed');
  expect(errors).toEqual([]);
});
