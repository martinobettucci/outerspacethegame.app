/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';

test.use({ viewport: { width: 1280, height: 800 } });

test('Decant freight into the tank by hand and verify the balance after reconnecting', async ({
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
  await enter('E-mail', 'watch-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Oren');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await key('f');
  await button('Command ship').click();
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await openTab(page, 'Hold');
  await expect(hold).toContainText('Hold empty');
  await openTab(page, 'Flight');
  await button(/^Open hull/).click();
  const hull = page.getByRole('dialog', { name: /Open hull/ });
  await expect(hull).toBeVisible();
  const inspect = page.getByRole('region', { name: 'Object inspection' });
  const meter = hull.getByRole('region', { name: 'Quayside transfer' });
  const verify = async (cmd: string, n: number) => {
    await button(cmd, meter).click();
    await expect(meter.getByRole('status')).toContainText(cmd.includes('Unload') ? 'Unloaded' : 'Loaded');
    await expect(hull).toContainText(n + '/3 containers');
  };
  const shelf = hull.getByRole('region', { name: 'Supplies ashore' });
  await button(/star-fuel/i, shelf)
    .first()
    .click();
  await verify('Load 1 T', 1);
  await wait(640);
  await shot('canister');
  await key('Escape');
  await expect(inspect).toHaveCount(0);
  await key('Escape');
  await expect(hull).toHaveCount(0);
  const vessel = page.getByRole('complementary', { name: /First hauler/i });
  await openTab(vessel, 'Hold');
  const lines = vessel.getByRole('region', { name: 'Supply line' });
  await expect(lines).toBeVisible();
  const knob = lines.getByRole('slider', { name: 'Supply amount fader' });
  await knob.click();
  await key('Home');
  for (let i = 0; i < 5; i++) await key('ArrowRight');
  const quantity = lines.getByRole('spinbutton', { name: 'Supply amount' });
  await expect(quantity).toHaveValue('0.05');
  await wait(900);
  await shot('supply');
  await button('Pump into fuel tank', lines).click();
  await expect(lines).toContainText('0.95 T');
  await button('Fit 0.95 T', lines).click();
  await expect(quantity).toHaveValue('0.95');
  await wait(600);
  await shot('last');
  await button('Pump into fuel tank', lines).click();
  await expect(hold).toContainText('Hold empty');
  await openTab(vessel, 'Flight');
  const gauge = vessel.getByRole('progressbar', { name: 'Fuel', exact: true });
  await expect(gauge).toHaveAttribute('aria-valuenow', '1');
  await wait(1000);
  await shot('one');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await key('f');
  await button('Command ship').click();
  await expect(gauge).toHaveAttribute('aria-valuenow', '1');
  await openTab(vessel, 'Hold');
  await expect(hold).toContainText('Hold empty');
  await wait(1000);
  await shot('saved');
  await expect(failures).toEqual([]);
});
