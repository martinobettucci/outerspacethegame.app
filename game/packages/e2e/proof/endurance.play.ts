/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 } });

test('Repeat twenty complete bridge, surface, hull and stock inspection circuits', async ({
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
  test.setTimeout(525_000);
  page.on('console', (message) => {
    if (
      /Too many active WebGL|CONTEXT_LOST_WEBGL|context is lost|shader error|Maximum update depth|context lost/i.test(
        message.text(),
      )
    )
      failures.push(message.text());
  });
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'watch-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Oren');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  const nav = page.getByRole('navigation', { name: 'Main' });
  const home = nav.getByRole('group',{name:'Planets'}).getByRole('button').first();
  const ships = page.getByRole('complementary', { name: 'Fleet roster' });
  const chart = page.locator('.galaxy-label--owned').first();
  const telemetry = page.getByRole('region', { name: 'Hull inspection' });
  await expect(chart).toBeVisible();
  for (let cycle = 1; cycle <= 20; cycle++) {
    const capture = [1, 10, 20].includes(cycle);
    await home.click();
    const terrain = page.getByTestId('planet-canvas').locator('canvas');
    await expect(terrain).toBeVisible();
    if (capture) {
      await wait(1050);
      await shot(cycle + '-coast');
    }
    await button('Fleet', nav).click();
    await expect(telemetry.locator('canvas')).toBeVisible();
    await button(/Sovereign/, ships).click();
    await expect(telemetry).toHaveAttribute('data-hull-sprite', /^personal/);
    await button(/First hauler/, ships).click();
    await expect(telemetry).toHaveAttribute('data-hull-sprite', /^cargo/);
    await button('Reset ship view', telemetry).click();
    if (capture) {
      await wait(1000);
      await shot(cycle + '-hangar');
    }
    await button('Command ship').click();
    await expect(chart).toBeVisible();
    await expect(button(/Backup radar/)).toHaveCount(0);
    await button(/^Open hull/).click();
    const hull = page.getByRole('dialog', { name: /Open hull/ });
    const dock = hull.getByLabel('Inspect dock stock');
    const inspect = page.getByRole('region', { name: 'Object inspection' });
    for (const item of ['ore', 'water', 'oxygen']) {
      await dock.click();
      await page.keyboard.type(item);
      await key('Enter');
      await expect(inspect).toHaveAttribute('data-stock', item);
      await expect(inspect.locator('canvas')).toBeVisible();
    }
    if (capture) {
      await wait(700);
      await shot(cycle + '-oxygen');
    }
    await key('Escape');
    await expect(inspect).toHaveCount(0);
    await expect(dock).toBeFocused();
    await key('Escape');
    await expect(hull).toHaveCount(0);
    await key('Escape');
    await expect(page.getByRole('complementary', { name: 'First hauler' })).toHaveCount(0);
    await expect(chart).toBeVisible();
    if (capture) {
      await wait(1300);
      await shot(cycle + '-galaxy');
    }
    expect(failures).toEqual([]);
  }
  await expect(failures).toEqual([]);
});
