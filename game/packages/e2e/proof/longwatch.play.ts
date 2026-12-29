/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-89 | docs/DESIGN_SYSTEM_APP.md §14.5 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @verifies docs/BACKLOG.md#O2-17 | docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
/** @spec docs/BACKLOG.md#O2-17 | docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
import { expect, test, type Locator } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Staff a medium combat hull and complete the two-leg patrol with people and fuel to spare', async ({
  page,
}, info) => {
  const { button, input, key, wait, shot, login, open, stop, desk } = bridgeOrders(page, info);
  test.setTimeout(480_000);
  await login('jump-17936@atg.local', 'OrbitStage-47');
  const shipName = 'Aldebaran';
  const nav = page.getByRole('navigation', { name: 'Main' });
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });
  const notice = page.locator('.galaxy-notice');
  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const focus = async (item: Locator) => {
    await expect(item).toBeAttached();
    for (let i = 0; i < 110; i++) {
      if (await item.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(item).toBeFocused();
  };
  await wait(1800);
  await focus(button(/Tile \d+ — shipyard L3/i));
  await key('Enter');
  const yard = await openBlock(page, 'hulls');
  for (const [field, seek, value] of [
    ['Category', 'End', 'combat'],
    ['Size', 'm', 'm'],
  ] as const) {
    const select = yard.getByLabel(field, { exact: true });
    await select.click();
    await key(seek);
    await key('Enter');
    await expect(select).toHaveValue(value);
  }
  await input(page.getByLabel('Ship name', { exact: true }), shipName);
  await shot('01-quote');
  await button('Lay the keel', yard).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Aldebaran' })).toBeVisible();
  await shot('02-order');
  await key('Escape');
  await button('Fleet', nav).click();
  await expect(button(/Aldebaran/, fleet)).toBeVisible({ timeout: 118000 });
  await button(/Aldebaran/, fleet).click();
  await shot('03-christened');
  await button(/Crew manifest/).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Aldebaran/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  await expect(ready.nth(2)).toBeVisible();
  const candidates = await ready.count();
  expect(candidates).toBeGreaterThanOrEqual(3);
  for (let i = 1; i <= 3; i++) {
    await ready.first().click();
    await button('Assign crew', crew).click();
    await expect(ready).toHaveCount(candidates - i);
  }
  await expect(crew).toContainText('All stations staffed');
  await shot('04-crew');
  await key('Escape');
  await button('Command ship').click();
  console.log('ALDEBARAN', (await helm(shipName).innerText()).slice(0, 800));
  await shot('05-helm');
  // No berth of its size is free when the hull is finished: it waits in the warehouse, and says how to come out.
  await expect(helm(shipName)).toContainText('In the warehouse · retrieve the ship from the Berth tab, then load its reserves.');
  await openTab(helm(shipName), 'Berth');
  await shot('06-stored');
  // A first-level port only takes small hulls: the captain raises it first.
  await button(/Ormir/, nav).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  await wait(1800);
  await focus(button(/Tile \d+ — spaceport L1/i));
  await key('Enter');
  await openBlock(page, 'change');
  await button(/^Level up → L2/).click();
  await confirmSpend(page);
  await key('Escape');
  await expect(button(/Tile \d+ — spaceport L2/i)).toBeAttached({ timeout: 110_000 });
  await button('Fleet', nav).click();
  await button(/Aldebaran/, fleet).click();
  await button('Command ship').click();
  await openTab(helm(shipName), 'Berth');
  await button('Retrieve', helm(shipName)).click();
  await button('Provision', helm(shipName)).click({ timeout: 90_000 });
  await expect(notice).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /);
  await button('Refuel', helm(shipName)).click();
  await expect(notice).toContainText('Tank refueled.');
  await shot('09-full');
  await openTab(helm(shipName), 'Flight');
  await open();
  await button('Patrol', desk).click();
  const waypoint = desk.getByRole('searchbox');
  await input(waypoint, 'Draliv');
  await key('Enter');
  await input(waypoint, 'Ormir');
  await key('Enter');
  await input(waypoint, '');
  await key('Backspace');
  await button('7 game days', desk).click();
  await shot('15-cadence');
  await desk.getByText('Return fire only', { exact: true }).click();
  await desk.getByText('Departure checks').click();
  await shot('16-conditions');
  const rack = desk.locator('.condition-rack');
  await button('Fuel', rack).click();
  const entry = rack.getByRole('textbox').first();
  await input(entry, '75');
  await key('Enter');
  await button('Add a condition', rack).click();
  await button('Hull', rack).click();
  await shot('16b-hull');
  await button('Add a condition', rack).click();
  await key('Tab');
  await key('Escape');
  await expect(button('Add a condition', rack)).toBeFocused();
  await desk.getByText('Departure checks').click();
  await button('Review patrol', desk).click();
  await shot('17-reviewed');
  console.log('PATROL', (await desk.innerText()).slice(-800));

  await expect(desk).not.toContainText('Fatal for the crew');
  await button('Sign programme', desk).click();
  await expect(button('Stop', desk)).toBeVisible();
  await shot('18-signed');
  await expect(desk.getByText('Leg 4 of 4')).toBeVisible({ timeout: 110000 });
  await shot('19-return');
  await expect(desk.getByText('1 completed circuit')).toBeVisible({ timeout: 90000 });
  const slips = desk.locator('.fd-roll summary').filter({ hasText: 'Last circuit' });
  await slips.click();
  const log = desk.locator('.fd-roll[open]');
  await expect(log.locator('li')).toHaveCount(4);
  await expect(log.getByText(/Flight paid/)).toHaveCount(2);
  await expect(log).toContainText('Draliv');
  await expect(log).toContainText('Ormir');
  await shot('20-safe');
  console.log('RETURNED', await log.innerText());
  await stop();
  await key('Escape');
  await expect(button(/Flight programmes/)).toBeFocused();
  await expect(button(/Crew manifest 3/)).toBeVisible();
  // The gas engine burns 0.988 of the cold one (ENGINE_TRAVEL): two legs leave 57.4 of the 90, not 57.0.
  await expect(helm(shipName)).toContainText('57.4/90');
  await shot('21-home');
});
