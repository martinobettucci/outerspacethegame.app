/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/MANUAL_PLAN.md §10.126 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import {localRun} from '../localRun';
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { tabTo } from './tabTo';
import { confirmSpend } from './confirmUnlock';

test.use({ launchOptions: { executablePath:localRun('played').executablePath, args: ['--disable-webgl'] }, viewport: { width: 1280, height: 800 } });

test('With GPU disabled retain manual flight, surface commands and re-entry', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.text().includes('401 (Unauthorized)') &&
      !/THREE.WebGLRenderer: Error creating WebGL context|THREE.WebGLRenderer: A WebGL context could not be created/i.test(
        message.text(),
      )
    )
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
  const broadcast = button(/Backup radar/),
    screen = page.locator('canvas[aria-label*="Backup display"]');
  await expect(broadcast).toBeVisible();
  await broadcast.click();
  await expect(screen).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await shot('01-signals');
  await key('p');
  await expect(page.getByText('Surface video offline.', { exact: false })).toBeVisible();
  await button('Restore surface video').click();
  const dish = page.getByRole('article', { name: /^telescope · placeable/i });
  await dish.hover({ position: { x: 16, y: 70 } });
  await wait(300);
  await button('Place', dish).click();
  await button(/^Tile 1 · Build telescope/i).click();
  await confirmSpend(page);
  await expect(button(/^Tile 1 · telescope/i)).toBeVisible();
  await button(/^Tile 1 · telescope/i).click();
  await expect(button('Abandon the works')).toBeVisible();
  await shot('02-planet');
  await key('Escape');
  await key('f');
  await expect(page.getByRole('region', { name: 'Hull inspection' }).locator('img')).toBeVisible();
  await shot('03-fallback');
  await button('Command ship').click();
  await button('Send ship').click();
  await expect(screen).toBeFocused();
  await key('Shift+ArrowLeft');
  await key('ArrowDown');
  await key('Enter');
  await expect(button('Adjust course')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Review course' })).toBeFocused();
  await key('Escape');
  await key('Escape');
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
  await expect(broadcast).toBeVisible();

  await expect(failures).toEqual([]);
});
