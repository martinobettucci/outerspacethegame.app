/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';

test.use({ viewport: { width: 1280, height: 800 } });

test('Inspect and transfer tonnes between a dock and partially filled containers', async ({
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
  const rack = hull.getByRole('region', { name: 'Cargo containers' });
  const dock = hull.getByLabel('Inspect dock stock'),
    fader = hull.getByRole('slider', { name: 'Freight fader' }),
    tons = hull.getByLabel('Transfer tonnes');
  const meter = hull.getByRole('region', { name: 'Quayside transfer' });
  const peek = async (id: string) => {
    await dock.click();
    await page.keyboard.type(id);
    await key('Enter');
    await expect(inspect).toHaveAttribute('data-stock', id);
    await expect(meter).not.toContainText('Reading…');
  };
  const verify = async (cmd: string, n: number) => {
    await button(cmd, meter).click();
    await expect(meter.getByRole('status')).toContainText(cmd.includes('Unload') ? 'Unloaded' : 'Loaded');
    await expect(hull).toContainText(n + '/3 containers');
  };
  const shelf = hull.getByRole('region', { name: 'Supplies ashore' });
  await button(/Ore/i, shelf).first().click();
  await expect(inspect).toHaveAttribute('data-stock', 'ore');
  await wait(1400);
  await shot('quay');
  await fader.click();
  await key('Home');
  for (let i = 0; i < 6; i++) await key('ArrowRight');
  await expect(tons).toHaveValue('0.6');
  await verify('Load 0.6 T', 1);
  await wait(400);
  await shot('partial');
  for (const [what, n] of [
    ['water', 2],
    ['oxygen', 3],
  ] as const) {
    await button(new RegExp(what, 'i'), shelf).first().click();
    await expect(inspect).toHaveAttribute('data-stock', what);
    await verify('Load 1 T', n);
    await wait(500);
    await shot('rack-' + what);
  }
  await peek('hydrogen');
  await expect(button('Load 1 T', meter)).toBeDisabled();
  for (const what of ['ore', 'water', 'oxygen']) {
    await button(new RegExp(what, 'i'), rack).first().click();
    await expect(inspect).toHaveAttribute('data-stock', what);
    await wait(450);
    const glass = inspect.locator('canvas');
    await glass.click();
    await key('ArrowRight');
    await key('+');
    await button('Rotate left', inspect).click();
    await wait(550);
    await shot('close-' + what);
    await button('Reset object view', inspect).click();
    if (what === 'ore') {
      await button('Fit 0.4 T', meter).click();
      await verify('Load 0.4 T', 3);
      await shot('full');
    }
  }
  await tons.click();
  await key('Control+a');
  await page.keyboard.type('0.375');
  await verify('Unload 0.375 T', 3);
  await button('All 0.625 T', meter).click();
  await verify('Unload 0.625 T', 2);
  await expect(button(/^Unload/, meter)).toHaveCount(0);
  await shot('unloaded');
  await button('Close hull').click();
  await openTab(page, 'Hold');
  await expect(hold).toContainText('2/3 containers');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await key('f');
  await button('Command ship').click();
  await openTab(page, 'Hold');
  await expect(hold).toContainText('2/3 containers');
  await expect(hold).toContainText('ore · 1.0');
  await expect(hold).toContainText('water · 1.0');
  await shot('persist');
  await expect(failures).toEqual([]);
});
