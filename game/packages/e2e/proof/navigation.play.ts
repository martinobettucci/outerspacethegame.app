/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test } from '@playwright/test';
import { tabTo } from './tabTo';

test.use({ viewport: { width: 1280, height: 800 } });
test('Turn, pan, back out, compare a real flight receipt, reconnect and track it', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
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
  await wait(1300);
  await shot('origin');
  const surface = page.locator('.galaxy-canvas canvas');
  const box = (await surface.boundingBox())!;
  const area = (x: number, y: number) => ({ x: box.x + x * box.width, y: box.y + y * box.height });
  const drag = async (
    a: { x: number; y: number },
    b: { x: number; y: number },
    type: 'left' | 'right' = 'left',
  ) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down({ button: type });
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up({ button: type });
    await wait(350);
  };
  const home = page.locator('.galaxy-label--owned').first();
  const start = (await home.boundingBox())!;
  await drag(area(0.2, 0.29), area(0.27, 0.32));
  await expect(page.locator('.galaxy-panel')).toHaveCount(0);
  const here = (await home.boundingBox())!;
  expect(Math.abs(here.x - start.x - box.width * 0.07)).toBeLessThan(3);
  await drag(area(0.55, 0.38), area(0.4, 0.6), 'right');
  await shot('tilt');
  await expect(page.locator('.galaxy-panel')).toHaveCount(0);
  await key('Home');
  await wait(450);
  const p = (await home.boundingBox())!;
  expect(Math.abs(p.x - start.x)).toBeLessThan(1);
  await key('f');
  await button('Command ship').click();
  await button('Send ship').click();
  await expect(surface).toBeFocused();
  await drag(area(0.54, 0.42), area(0.63, 0.48));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await key('ArrowDown');
  await key('Enter');
  await button('Adjust course').waitFor();
  await expect(button('Adjust course')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Review course' })).toBeFocused();
  await key('Escape');
  await expect(surface).toBeFocused();
  await key('Escape');
  await expect(button('Send ship')).toBeVisible();
  await button('Reset view').click();
  await button('Send ship').click();
  const target = page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)').first();
  await target.waitFor();
  const destination = (await target.innerText()).trim();
  await target.click();
  await expect(button('Launch')).toBeEnabled();
  await wait(500);
  await shot('invoice');
  const review = page.getByRole('dialog', { name: 'Review course' });
  const read = async (label: string) =>
    parseFloat(await review.locator('dt').filter({ hasText: label }).locator('+dd').innerText());
  const burn = await read('Trip burn');
  const tank = await read('Fuel at launch');
  const left = await read('At the arrival');
  expect(Math.abs(tank - burn - left)).toBeLessThan(0.011);
  await tabTo(button('Launch'));
  await key('Enter');
  const receipt = page.locator('.galaxy-notice');
  await expect(receipt).toContainText('Course plotted.');
  await expect(receipt).toContainText(String(burn) + ' u');
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toContainText(destination);
  // The tank empties along the way: the panel already says what stays at the arrival.
  const kept = page.locator('dt').filter({ hasText: 'Left at the arrival' }).locator('+dd');
  await expect.poll(async () => Math.abs(parseFloat(await kept.innerText()) - left)).toBeLessThan(0.06);
  await wait(850);
  await shot('underway');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toContainText(destination);
  await wait(700);
  await shot('track');
  await button('Expand fleet telemetry').click();
  await expect(button('Collapse fleet telemetry')).toBeVisible();
  await button('Collapse fleet telemetry').click();
  await button('Log out').click();
  await expect(button('Enter the Silence')).toBeVisible();
  expect(failures).toEqual([]);
});
