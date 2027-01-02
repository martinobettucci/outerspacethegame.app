/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { test, expect, type Page, type Locator } from '@playwright/test';
test('Fly one hauler from a cold berth to a hovering stop', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  test.setTimeout(110_000);
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'thermal-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Ordan');
  await button('Awaken').click();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const selected = button(/First hauler/i, fleet);
  const telemetry = page.getByRole('region', { name: 'Fleet telemetry' });
  await key('f');
  await selected.click();
  await expect(telemetry).toContainText('on the ground');
  await wait(1450);
  const phase = page.locator('.drive-indicator span');
  await expect(phase).toHaveText('idle');
  await shot('01-berth');
  await button('Command ship').click();
  await button('Send ship').click();
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Deep space');
  console.log(await review.innerText());
  await shot('02-plot');
  const launch = Date.now();
  await button('Launch').click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course plotted.');
  await shot('03-ignition');
  await key('f');
  await expect(telemetry).toContainText('in flight');
  const orders = telemetry.locator('.fleet-orders');
  await expect(orders.getByRole('progressbar')).toBeVisible();
  await expect(orders).toContainText('Game');
  await expect(orders).toContainText('Real');
  await expect(orders.locator('time')).toBeVisible();
  await expect(telemetry).toContainText('Drawing from stores');
  await page.mouse.move(8, 8);
  console.log('Inspecting', Date.now() - launch);
  await shot('04-launch');
  await expect(phase).toHaveText('launch');
  await wait(2150);
  await shot('05-cruise');
  await expect(phase).toHaveText('cruise');
  await shot('06-track');
  await expect(phase).toHaveText('brake', { timeout: 14000 });
  await shot('07-brake');
  await wait(1900);
  await shot('08-flare');
  await expect(phase).toHaveText('Cooling');
  await shot('08a-shutdown');
  await expect(telemetry).toContainText(/idle|in orbit/i, { timeout: 49000 });
  console.log('Stopped', Date.now() - launch);
  await shot('09-cutoff');
  await wait(5500);
  await expect(phase).toHaveText('hover');
  await shot('10-hover');
  await button('Galaxy chart').click();
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toHaveCount(0);
  await wait(650);
  await shot('11-map');
  expect(failures).toEqual([]);
});
