/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { tabTo } from './tabTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

test.use({ viewport: { width: 1280, height: 800 } });

/** Join a fresh pocket and order every job from the visible hand.
 * No tax on the tiles from off-shore infrastructure. At ×2400 even a
 * day-long rebuild needs real wait time. */
async function startColony(page: Page, info: TestInfo) {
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
  const world = () => page.getByRole('navigation', { name: 'Main' }).getByRole('group',{name:'Planets'}).getByRole('button').first();
  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', 'watch-' + Date.now() + '@atg.local');
  await key('Tab');
  await page.keyboard.type('Watch-bridge-47');
  await enter('Sovereign name', 'Lior');
  await button('Awaken').click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  await world().click();
  const field = page.getByTestId('planet-canvas');
  await field.waitFor();
  await wait(5500);
  await shot('coast');
  const canvas = field.locator('canvas');
  await canvas.waitFor();
  const bounds = (await canvas.boundingBox())!,
    x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2 - 20;
  const hand = page.locator('.ls-card-dock');
  const choose = async (key: string, action = 'Place') => {
    await page.mouse.move(2, 2);
    const card = hand.getByRole('article', { name: new RegExp('^' + key, 'i') }).first();
    await card.hover({ position: { x: 16, y: 70 } });
    await wait(280);
    await shot('card-' + key);
    await button(action, card).click();
  };

  const tag = (i: number) => button(new RegExp('^Tile ' + i + ' —', 'i'));
  const plot = async (i: number) => {
    const box = (await tag(i).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const insert = async (name: string, i: number, recipe?: RegExp) => {
    await choose(name);
    if (recipe) await button(recipe, page.getByRole('dialog')).first().click();
    await tag(i).waitFor();
    await plot(i);
    await confirmSpend(page);
    await expect(tag(i)).toHaveAttribute('data-occupied', 'true', { timeout: 8500 });
  };
  const unlock = async (name: string) => {
    await choose(name, 'Unlock');
    await confirmUnlock(page);
    await expect(
      hand.getByRole('article', { name: new RegExp('^' + name + ' · placeable', 'i') }),
    ).toBeVisible({ timeout: 8000 });
  };
  await insert('mine', 2, /Extract ore/i);
  await insert('depot', 6);
  await insert('telescope', 3);

  return { x, y, tag, plot, insert, unlock, key, button, world, wait, shot, choose, failures };
}

test('Keep the colony supplied, inspect its pier, tilt the camera and recover saved shifts', async ({
  page,
}, info) => {
  const { x, y, tag, plot, insert, unlock, key, button, world, wait, shot, choose, failures } =
    await startColony(page, info);
  await unlock('waterworks');
  await insert('waterworks', 7, /^water/i);
  await unlock('farm');
  await insert('farm', 5, /^cultured meals/i);
  await choose('probe pad');
  await confirmSpend(page);
  await wait(850);
  await shot('building');
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 65000 });
  await page.mouse.move(2, 2);
  await wait(1500);
  await shot('settled');
  const station = page.getByRole('region', { name: 'Building settings' });
  const tune = async (i: number, pct: number, crew?: number) => {
    await plot(i);
    const analog = station.getByRole('slider', { name: 'Run at' });
    await analog.click();
    await key('Home');
    for (let n = 0; n < pct / 5; n++) await key('ArrowRight');
    await expect(analog).toHaveValue(String(pct));
    if (crew !== undefined) {
      const edit = station.getByRole('spinbutton', { name: /Workforce/ });
      await edit.click();
      await key('Control+a');
      await page.keyboard.type(String(crew));
    }
    await wait(340);
    await shot('adjust-' + i);
    await button('Apply', station).click();
    await expect(station.locator('button[data-preview=false]')).toBeVisible({ timeout: 6000 });
    await key('Escape');
    await plot(i);
    await expect(analog).toHaveValue(String(pct));
    await wait(300);
    await shot('saved-' + i);
    await key('Escape');
  };
  await tune(7, 15);
  await tune(5, 15, 20);
  await insert('mine', 8, /Extract hydrogen/i);
  await insert('mine', 4, /Extract oxygen/i);
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 65000 });
  await tune(8, 50, 24);
  await tune(4, 45, 20);
  await page.mouse.move(1, 1);
  await wait(2100);
  await shot('supply');
  const berth = button(/^Service pier 1/);
  await expect(berth).toHaveCount(1);
  const pier = (await berth.boundingBox())!;
  await page.mouse.click(pier.x + pier.width / 2, pier.y + pier.height / 2);
  await openBlock(station, 'probes');
  await expect(station).toContainText('Started in the last game day');
  await shot('pier');
  await key('Escape');
  await tune(2, 100, 21);
  await insert('mine', 9, /Extract carbon/i);
  await insert('mine', 10, /Extract silicon/i);
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 65000 });
  await tune(9, 65, 17);
  await tune(10, 65, 17);
  await wait(500);
  await shot('supplied');
  await plot(2);
  const panel = page.getByRole('region', { name: 'Building settings' });
  await expect(blockOf(panel, 'make')).toHaveAttribute('open', '');
  await expect(panel.locator('.ls-status-pill').first()).toHaveText('active');
  await shot('control');
  await key('Escape');
  await expect(panel).toHaveCount(0);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 92, y + 24, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await key('=');
  await key('=');
  await key('=');
  await wait(850);
  await shot('diorama');
  await key('Home');
  // The craft and the signs of the port come before the tiles.
  await tabTo(tag(2));
  await key('Enter');
  await expect(panel).toContainText('Extracting ore');
  await key('Escape');
  await expect(tag(2)).toBeFocused();
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await world().click();
  await expect(tag(2)).toHaveAttribute('data-occupied', 'true');
  await expect(tag(7)).toHaveAttribute('data-occupied', 'true');
  await wait(3400);
  await shot('persist');

  await plot(7);
  await expect(station.getByRole('slider', { name: 'Run at' })).toHaveValue('15');
  await shot('saved-persist');
  expect(failures).toEqual([]);
});

test('Level, retool, cancel a demolition, confirm and settle on the vacated parcel', async ({
  page,
}, info) => {
  const { tag, plot, insert, key, button, wait, shot, failures } = await startColony(page, info);
  await wait(2000);
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 65000 });
  const station = page.getByRole('region', { name: 'Building settings' });
  const promote = async (i: number) => {
    await plot(i);
    await openBlock(station, 'change');
    await button('Level up → L2', station).click();
    await confirmSpend(page);
    await expect(
      blockOf(station, 'works'),
    ).toBeVisible({ timeout: 4200 });
    await shot('upgrade');
    await expect(station.locator('.ls-status-pill').first()).toHaveText('active', { timeout: 44000 });
    await expect(tag(i)).toHaveAccessibleName(/ L2/);
    await key('Escape');
    await wait(800);
    await shot('grown');
  };
  await promote(2);
  await plot(2);
  await openBlock(station, 'change');
  await button('Retool', station).click();
  await button(/Extract lithium/i, page.getByRole('dialog')).click();
  await confirmSpend(page);
  await expect(station).toContainText('Extracting lithium');
  await wait(1400);
  await shot('lithium');
  await key('Escape');
  await plot(6);
  await openBlock(station, 'change');
  await button('Demolish', station).click();
  await expect(page.getByTestId('spend-review')).toContainText('Comes back');
  await shot('confirm');
  await key('Escape');
  await plot(6);
  await openBlock(station, 'change');
  await button('Demolish', station).click();
  await confirmSpend(page);
  await expect(station).toHaveCount(0);
  await shot('down');
  await expect(tag(6)).toHaveCount(0, { timeout: 65000 });
  await insert('mine', 6, /Extract ore/);
  await wait(1100);
  await shot('replace');

  expect(failures).toEqual([]);
});
