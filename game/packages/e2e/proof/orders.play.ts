/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';

test.use({ viewport: { width: 1280, height: 800 } });

test('Draft a bridge order, restore its signed terms, then disarm from the market', async ({
  page,
}, info) => {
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
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'clerk-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Oren');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  const d = page.getByRole('dialog');
  const vessel = page.getByRole('complementary', { name: /First hauler/i });
  const orders = button('Automatic orders', vessel);
  const number = (name: string) => d.getByRole('spinbutton', { name, exact: true });
  const helm = async () => {
    await key('f');
    await button('Command ship').click();
    await openTab(vessel, 'Trade');
    await orders.click();
    await expect(d).toContainText('First hauler');
  };
  const returnToBridge = async () => {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await helm();
  await expect(button('Review orders', d)).toBeDisabled();
  await button('Add order', d).click();
  const level = number('When below (T)'),
    lot = number('Buy up to (T)');
  const slider = d.getByRole('slider', { name: /Order 1 · When below/ });
  await slider.press('Home');
  await expect(button('Review orders', d)).toBeDisabled();
  await slider.press('ArrowRight');
  await expect(level).toHaveValue('0.01');
  await slider.press('End');
  await slider.press('ArrowLeft');
  await expect(level).toHaveValue('9.99');
  const volume = d.getByRole('slider', { name: /Order 1 · Buy up to/ });
  const zone = await volume.boundingBox();
  if (!zone) throw Error('Missing order fader');
  await page.mouse.move(zone.x + zone.width * 0.2, zone.y + zone.height / 2);
  await page.mouse.down();
  await page.mouse.move(zone.x + zone.width * 0.74, zone.y + zone.height / 2, { steps: 10 });
  await page.mouse.up();
  expect(Number(await lot.inputValue())).toBeGreaterThan(6);
  await lot.click();
  await key('Control+a');
  await page.keyboard.type('0.375');
  await wait(660);
  await shot('01-orders');
  await button('Review orders', d).click();
  await expect(d).toContainText('0.375 T');
  await expect(d).toContainText('9.99 T');
  await expect(d).toContainText('Water stores');
  await expect(d).toContainText('spend cargo');
  await expect(d).toContainText('initial protection');
  await shot('02-terms');
  await key('Escape');
  await expect(lot).toHaveValue('0.375');
  await button('Review orders', d).click();
  await button('Save orders', d).click();
  await expect(d).toHaveCount(0);
  await expect(orders).toBeFocused();
  await expect(orders).toContainText(/1\s*\/\s*3/);
  await shot('03-armed');
  await returnToBridge();
  await helm();
  await expect(level).toHaveValue('9.99');
  await expect(lot).toHaveValue('0.375');
  await button('Remove order 1', d).click();
  await button('Review orders', d).click();
  await expect(button('Disable automatic orders', d)).toBeVisible();
  await key('Escape');
  await key('Escape');
  await expect(d).toHaveCount(0);
  await expect(orders).toContainText(/1\s*\/\s*3/);
  await button('Market', page.getByRole('navigation', { name: 'Main' })).click();
  await button('Trading', page.getByRole('navigation', { name: 'Market' })).click();
  await button('Automatic orders').click();
  await expect(level).toHaveValue('9.99');
  await expect(lot).toHaveValue('0.375');
  await shot('04-port');
  await button('Remove order 1', d).click();
  await button('Review orders', d).click();
  await button('Disable automatic orders', d).click();
  await expect(page.getByText('Automatic orders disabled.', { exact: true })).toBeVisible();
  await returnToBridge();
  await helm();
  await expect(button('Review orders', d)).toBeDisabled();
  await expect(d).toContainText('No automatic purchases are armed.');
  await key('Escape');
  await expect(orders).toContainText(/0\s*\/\s*3/);
  await shot('05-cleared');
  expect(failures).toEqual([]);
});
