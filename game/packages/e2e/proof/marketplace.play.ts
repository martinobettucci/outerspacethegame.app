/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { bridgeOrders } from './bridgeOrders';
import { openTab } from './shipTabs';
import { openBlock } from '../tests/panelBlocks';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Make room at Rysh, build two markets, quote both trades and land at Kepler', async ({
  page,
}, info) => {
  const { button, input, pick, key, wait, shot, login, select, open, desk } = bridgeOrders(page, info);
  await login('atlas-30476766@atg.local', 'OrbitStage-47');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const notice = page.locator('.galaxy-notice');
  const hand = page.locator('.ls-card-dock');
  const card = (label: string) =>
    hand.getByRole('article', { name: new RegExp('^' + label, 'i') }).first();
  const choose = async (label: string, action = 'Place') => {
    await page.mouse.move(2, 2);
    await card(label).hover({ position: { x: 16, y: 70 } });
    await wait(350);
    await button(action, card(label)).click();
  };
  const market = page.getByRole('navigation', { name: 'Market', exact: true });
  const surface = async (pattern: RegExp) => {
    await button(pattern, nav).click();
    await page.getByTestId('planet-canvas').locator('canvas').waitFor();
    await wait(1800);
  };
  const tiles = () => page.getByRole('button', { name: /^Tile \d+ —/ });
  await surface(/Rysh/);
  const plot = (n: number) => button(new RegExp('^Tile ' + n + ' —', 'i'));
  const focus = async (item: Locator) => {
    await expect(item).toBeAttached();
    for (let i = 0; i < 120; i++) {
      if (await item.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(item).toBeFocused();
  };
  const unlock = button('Unlock', card('market'));
  if (await unlock.count()) {
    await choose('market', 'Unlock');
    await confirmUnlock(page);
    await expect(unlock).toHaveCount(0);
  }
  await shot('04-access');
  const station = page.getByRole('region', { name: 'Building settings' });
  // The planet yard takes a place that changes with the career. Each market
  // replaces the last depot of the city, read on the screen.
  for (let placed = 0; placed < 2; placed++) {
    const name = (await button(/^Tile \d+ — depot L3/i).last().getAttribute('aria-label'))!;
    const n = Number(/\d+/.exec(name)![0]);
    const tile = plot(n);
    await focus(tile);
    await key('Enter');
    await expect(station).toBeVisible();
    await openBlock(station, 'change');
    await button('Demolish', station).click();
    await shot('05-return-' + n);
    await confirmSpend(page);
    await expect(tile).toHaveCount(0, { timeout: 35000 });
    await choose('market');
    await focus(tile);
    await key('Enter');
    await confirmSpend(page);
    await expect(tile).toHaveAttribute('data-occupied', 'true', { timeout: 9500 });
    await shot('06-order-' + n);
  }
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 59000 });
  await expect(button(/^Tile \d+ — market L1/i)).toHaveCount(2);
  await shot('07-city');
  await button('Market', nav).click();
  await button('Trading', market).click();
  const deskPort = page.getByRole('complementary', { name: 'Port and vessel' });
  await pick(deskPort.getByRole('combobox', { name: 'Trading port' }), 'Rysh');
  await wait(1000);
  await shot('09-pricebook');
  const d = page.getByRole('dialog');
  const form = async () => {
    await button('Post price').first().click();
    await expect(d).toBeVisible();
  };
  const give = d.getByRole('combobox', { name: 'Visitor pays' });
  const get = d.getByRole('combobox', { name: 'Planet pays' });
  const rate = d.getByRole('spinbutton', { name: 'Output per input tonne' });
  const post = async (from: string, paid: string, value: string, suffix: string) => {
    await form();
    await pick(give, from);
    await pick(get, paid);
    await expect(give).toHaveValue(from === 'water' ? 'water' : 'fuel_cells');
    await expect(get).toHaveValue(paid === 'carbon' ? 'carbon' : 'fuel_cells');
    await input(rate, value);
    await shot('11-offer-' + suffix);
    await button('Post fixed price', d).click();
    await expect(button('Back to terms', d)).toBeVisible();
    await button('Post fixed price', d).click();
    await expect(d).not.toBeVisible({ timeout: 15500 });
    await expect(page.getByRole('status').filter({ hasText: 'Market terms updated.' })).toBeVisible();
    await expect(button('Refresh exchange', deskPort)).toBeEnabled();
  };
  await post('water', 'fuel', '0.5', 'a');
  await post('fuel', 'carbon', '4', 'b');
  await shot('12-public');
  await select(/First hauler/i);
  await button('Send ship').click();
  await pick(page.getByRole('combobox', { name: 'Choose destination' }), 'Kepler');
  const launch = page.getByRole('dialog', { name: 'Review course' });
  await expect(launch).toContainText('Kepler Reach');
  await shot('13-departure');
  await button('Launch', launch).click();
  await expect(notice).toContainText('Course plotted.');
  await openTab(page, 'Berth', { timeout: 55_000 });
  await expect(button('Land')).toBeVisible({ timeout: 55000 });
  await button('Land').click();
  await expect(notice).toContainText('Touchdown.');
  await shot('14-berth');
  await openTab(page, 'Flight');
  await open();
  await button('Trade circuit', desk).click();
  await wait(800);
  await shot('15-home');
  console.log('GOODS', (await desk.innerText()).slice(0, 1255));
});
