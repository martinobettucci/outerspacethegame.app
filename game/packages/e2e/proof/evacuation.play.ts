/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { expect, test, type Page, type Locator } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 } });
test('Refuse, recheck and commit the last sailing from Draxath', async ({ page }, info) => {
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
    await expect(cabin).toBeVisible();
  }
  async function reconnect() {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav).toBeVisible();
  }
  async function plan() {
    await command();
    await expect(cabin).toContainText('0/800');
    await expect(slider).toBeEnabled();
    await slider.click();
    await key('End');
    await expect(slider).toHaveValue('651');
    await expect(leave).toBeEnabled();
  }
  await page.goto('/');
  await enter('E-mail', 'atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(home).toBeVisible();
  await home.click();
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible();
  await wait(1350);
  await shot('01-origin');
  await plan();
  await key('ArrowLeft');
  await expect(cabin).toContainText('1 stay home');
  await expect(button('Embark', cabin)).toBeEnabled();
  await expect(leave).toHaveCount(0);
  await key('End');
  await expect(cabin).toContainText('0 stay home');
  await shot('02-last-seat');
  await leave.click();
  await expect(ledger).toContainText('Leave Draxath unclaimed?');
  await expect(ledger).toContainText('73 children · 393 working adults · 185 seniors');
  await expect(button('Keep the colony', ledger)).toBeFocused();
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
  await expect(cabin).toContainText('651/800');
  await expect(cabin.getByRole('group', { name: /C 73, A 393, S 185/ })).toBeVisible();
  await expect(slider).toHaveCount(0);
  await shot('04-exodus');
  await reconnect();
  await expect(home).toHaveCount(0);
  await command();
  await expect(cabin).toContainText('651/800');
  await expect(slider).toHaveCount(0);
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
