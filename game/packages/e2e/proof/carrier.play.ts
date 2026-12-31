/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';

test.use({ viewport: { width: 1500, height: 900 } });

test('exchanges light steel and spreads cargo netting at the flying colony', async ({ page }, info) => {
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

  test.setTimeout(640000);
  await expect(page.getByLabel('E-mail', { exact: true })).toBeVisible();
  await enter('E-mail', 'jump-17936@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const port = page.getByRole('region', { name: 'Carrier berth' });
  const mobile = page.getByRole('region', { name: 'Crusader — flying colony' });
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });
  const notice = page.locator('.galaxy-notice');
  const enterFleet = async (name: string) => {
    await button('Fleet', nav).click();
    const row = button(new RegExp(name, 'i'), fleet);
    await expect(row).toBeVisible({ timeout: 125000 });
    await row.click();
  };
  const command = async (name: string) => {
    await button('Command ship').click();
    await expect(helm(name)).toBeVisible({ timeout: 30_000 });
  };
  const ferry = 'First hauler',
    host = 'Northlight';
  const hull = page.getByRole('dialog', { name: /Open hull/ });
  const meter = hull.getByRole('region', { name: 'Quayside transfer' });
  const open = async (aboard: boolean) => {
    await openTab(helm(ferry), aboard ? 'Berth' : 'Flight');
    await button('Open hull', aboard ? port : helm(ferry))
      .first()
      .click();
    await expect(hull).toBeVisible();
  };
  const close = async () => {
    await button('Close hull').click();
    await expect(hull).toHaveCount(0);
  };
  const moveSteel = async (away: boolean, amount: number) => {
    await open(!away);
    const stock = away
      ? hull.getByRole('region', { name: 'Supplies ashore' })
      : hull.getByRole('region', { name: 'Cargo containers' });
    await button(/Light steel/i, stock)
      .first()
      .click();
    await expect(meter).not.toContainText('Reading…');
    if (away) {
      await button('Fit 3 T', meter).click();
    }
    if (!away) {
      await button('All ' + amount + ' T', meter).click();
    }
    if (away && amount < 3) await enter('Transfer tonnes', String(amount));
    await button((away ? 'Load ' : 'Unload ') + amount + ' T', meter).click();
    await expect(meter.getByRole('status')).toContainText(away ? 'Loaded' : 'Unloaded');
    await expect(hull).toContainText((away ? amount : 0) + '/3 containers');
  };
  await expect(button(/Ormir/, nav)).toBeVisible();

  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const focus = async (item: Locator) => {
    await expect(item).toBeAttached();
    for (let i = 0; i < 95; i++) {
      if (await item.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(item).toBeFocused();
  };
  await wait(2400);
  await shot('01-planet');
  await focus(button(/Tile \d+ — shipyard L3/i));
  await key('Enter');
  const yard = await openBlock(page, 'hulls');
  for (const [field, value] of [
    ['Category', 'combat'],
    ['Size', 'l'],
  ] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await key('End');
    await key('Enter');
    await expect(select).toHaveValue(value);
  }
  const forecast = yard.getByRole('region', { name: 'Launch estimate' });
  await expect(forecast).toContainText(/25% of residents/);
  await expect(forecast).toContainText(/8 crew/);
  console.log('Estimate', await forecast.innerText());
  await enter('Ship name', host);
  await shot('02-quote');
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Northlight' })).toBeVisible();
  await wait(4900);
  await shot('03-keel');
  await key('Escape');

  await enterFleet(ferry);
  await command(ferry);
  await openTab(helm(ferry), 'Berth');
  await button('Refuel', helm(ferry)).click();
  await expect(notice).toContainText('Tank refueled.');
  await moveSteel(true, 3);
  await shot('04-shuttle');
  await close();

  await enterFleet(host);
  await wait(3200);
  await shot('05-orbit');
  await button(/Crew manifest/).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Northlight/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  for (let i = 8; i > 0; i--) {
    await expect(ready).toHaveCount(i);
    await ready.first().click();
    await button('Assign crew', crew).click();
    await expect(ready).toHaveCount(i - 1);
  }
  await expect(crew).toContainText('All stations staffed');
  await shot('06-crew');
  await key('Escape');
  await command(host);
  await openTab(helm(host), 'Berth');
  await button('Provision', helm(host)).click();
  await expect(notice).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /);
  await openTab(helm(host), 'Systems');
  await expect(mobile).toContainText('0/6');
  await expect(mobile).toContainText('Cultured meals');
  await wait(350);
  await shot('07-stores');
  await button('Fabricate', mobile).click();
  await confirmSpend(page);
  const works = mobile.getByTestId('works-account');
  await expect(works).toHaveAttribute('data-state', 'waiting', { timeout: 15500 });
  await expect(works).toContainText(/Starts at .* of light steel/i);
  await expect(mobile.getByTestId('work-toggle')).toBeEnabled();
  await shot('08-starved');

  await enterFleet(ferry);
  await command(ferry);
  const quay = helm(ferry);
  const berth = async () => {
    await openTab(quay, 'Berth');
    await button('Undock', quay).click();
    await expect(button('Dock at Crusader', port)).toBeVisible();
    await button('Dock at Crusader', port).click();
    await expect(port).toContainText('Aboard the Crusader');
    await expect(port).toContainText('1/6 aboard');
  };
  const shore = async () => {
    await openTab(quay, 'Berth');
    await button(/Return to orbit · Ormir/i, port).click();
    await expect(button('Land', quay)).toBeVisible();
    await button('Land', quay).click();
    await expect(button('Undock', quay)).toBeVisible();
  };
  for (let i = 0; i < 7; i++) {
    const amount = i === 6 ? 2 : 3;
    if (i > 0) {
      await shore();
      await moveSteel(true, amount);
      await close();
    }
    await berth();
    if (!i) {
      await wait(370);
      await shot('09-dock');
    }
    await moveSteel(false, amount);
    if (!i || i === 6) {
      await wait(800);
      await shot(!i ? '10-delivered' : '11-net');
    }
    await close();
    console.log('Shipped', amount, 'T of light steel to', host, 'cumulative', 3 * i + amount);
  }
  await openTab(helm(ferry), 'Berth');
  await expect(port.getByLabel('Install from Crusader hold', { exact: true })).toBeVisible({
    timeout: 38000,
  });
  await shot('12-overhaul');
  await button('Install aboard', port).click();
  await confirmSpend(page);
  await expect(notice).toContainText('Crusader order accepted');
  await expect(button('Leave Crusader', port)).toBeDisabled();
  await expect(button('Leave Crusader', port)).toBeEnabled({ timeout: 23500 });
  await open(true);
  await expect(hull).toContainText('0/4 containers');
  await wait(1400);
  await shot('13-rig');
  await close();

  await enterFleet(host);
  await button('Reset ship view').click();
  await wait(1800);
  await shot('14-clamps');
  await command(host);
  await expect(helm(host).getByRole('button', { name: 'Land', exact: true, includeHidden: true })).toHaveCount(0);
  await openTab(helm(host), 'Systems');
  await expect(mobile).toContainText('1/6');
  await expect(mobile).toContainText('First hauler');
  const meals = mobile.getByRole('button', { name: /Cultured meals/ });
  await expect(meals).toBeVisible();
  console.log('Colony supplied', await meals.innerText());
  await wait(600);
  await shot('15-berths');
  await button('Send ship', helm(host)).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Deep space');
  await expect(button('Launch')).toBeEnabled();
  await shot('16-tow');
  await button('Launch').click();
  const ops = page.getByRole('region', { name: 'Active fleet operations' });
  await expect(ops).toBeVisible();
  await expect(ops).toContainText(host);
  await wait(2200);
  await shot('17-flight');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 });
  // The bridge has just reloaded: the flight strip comes with the first fleet reading.
  await expect(ops).toBeVisible({ timeout: 30_000 });
  await enterFleet(ferry);
  await command(ferry);
  await openTab(helm(ferry), 'Berth');
  await expect(port).toContainText('Aboard the Crusader');
  await expect(port).toContainText('Under way');
  await expect(button(/Return to orbit/i, port)).toHaveCount(0);
  await wait(700);
  await shot('18-follower');
  await expect(ops).toHaveCount(0, { timeout: 85000 });
  await expect(port).toContainText('Station keeping');
  await expect(port).toContainText(host);
  await open(true);
  await expect(hull).toContainText('0/4 containers');
  await expect(hull).toContainText(/cargo netting/i);
  await wait(950);
  await shot('19-after');
  await close();
  await openTab(helm(ferry), 'Berth');
  await button('Leave Crusader', port).click();
  await expect(helm(ferry).locator('.helm-signal')).toContainText('idle');
  await expect(button('Escort Crusader', port)).toBeVisible();
  await button('Escort Crusader', port).click();
  await expect(port).toContainText('Escorting Crusader');
  await expect(port).toContainText('0/6 aboard');
  await shot('20-escort');
  await enterFleet(host);
  await command(host);
  await openTab(helm(host), 'Systems');
  await expect(mobile).toContainText('1 escorting');
  await expect(mobile).toContainText('0/6');
  await wait(460);
  await shot('21-no-berth');

  await expect(failures).toEqual([]);
});
