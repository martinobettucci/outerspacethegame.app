/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 (the notice names each food) */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { COLONY_SEED_STOCK } from '@atg/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { payWith } from './podBoard';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { reveal } from './reach';
import { openTab } from './shipTabs';
import { blockOf, openBlock } from '../tests/panelBlocks';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });

test('Research, crew, embark and convert a transport into a surviving second colony', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.location().url + ' ' + message.text());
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

  test.setTimeout(500_000);
  await page.goto('/');
  await enter('E-mail', 'flight-2628@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeVisible();
  const contacts = page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)');
  await expect(contacts.first()).toBeVisible({ timeout: 30_000 });
  await shot('01-home');
  let planet = '',
    poison = '';
  for (const target of await contacts.allTextContents()) {
    const name = target.trim();
    await button('Inspect ' + name).click();
    const file = page.getByRole('complementary', { name, exact: true });
    await expect(file).toBeVisible();
    if ((await file.innerText()).includes('Wild world — colonizable')) planet = name;
    if ((await file.innerText()).includes('Poison world')) poison = name;
    await shot('01-scan-' + name);
    await button('Close contact', file).click();
  }
  expect(planet).not.toBe('');
  const pick = async (field: Locator, name: string, id = name) => {
    await field.click();
    await page.keyboard.type(name);
    await key('Enter');
    await expect(field).toHaveValue(id);
  };
  const reach = async (item: Locator) => {
    for (let i = 0; i < 80; i++) {
      if (await item.and(page.locator(':focus')).count()) return;
      await key('Tab');
    }
    await expect(item).toBeFocused();
  };
  const desktop = page.getByTestId('planet-canvas');
  const surface = page.getByRole('group', { name: 'Planet surface tiles' });
  const dock = button(/Tile .*shipyard/i, surface);
  const plan = page.getByRole('region', { name: 'Programs' });
  const assay = blockOf(page, 'hulls');
  await nav.getByRole('group',{name:'Planets'}).getByRole('button').first().click();
  await dock.waitFor();
  await wait(2500);
  await shot('02-old-port');
  if (await button('Unlock colony program', plan).isVisible()) {
    await button('Unlock colony program', plan).click();
    await confirmUnlock(page);
  }
  await expect(plan).toContainText('This world has issued its free colonizer.');
  await expect(plan).toContainText('Colonizers in stock 1');
  await shot('03-charter');
  await desktop.locator('canvas').click();
  await key('Escape');
  await reach(dock);
  await key('Enter');
  await openBlock(page, 'hulls');
  const exit = assay.locator('.yard-exit');
  await pick(assay.getByLabel('Category'), 'cargo');
  await pick(assay.getByLabel('Size'), 's');
  await expect(exit).toContainText('A berth is free.');
  await shot('03-free-berth');
  await pick(assay.getByLabel('Category'), 'civil');
  await pick(assay.getByLabel('Size'), 'm');
  await expect(exit).toContainText('The first departure is allowed from the yard');
  await enter('Ship name', 'Calyptra');
  await shot('04-keel');
  await button('Lay the keel', assay).click();
  await confirmSpend(page);
  await expect(page.getByRole('region', { name: 'Hull · Calyptra' })).toBeVisible();
  await shot('05-build');
  await key('Escape');
  await button('Market', nav).click();
  await button('Recruitment').click();
  const people = page.getByRole('region', { name: 'Your characters' }).getByRole('article');
  await expect(page.getByRole('radiogroup', { name: 'Pay with' })).toBeVisible();
  await expect(page.getByTestId('recruit-age-lock')).toHaveCount(0);
  for (const [i, what] of ['ore', 'ore', 'carbon'].entries()) {
    await payWith(page, what);
    await button(/^Open a pod/).click();
    await expect(people).toHaveCount(i + 2, { timeout: 8500 });
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Pod opened');
    await shot('06-paid-' + String(i));
  }
  await button('Fleet', nav).click();
  const boat = button(/Calyptra/);
  await expect(boat).toBeVisible({ timeout: 56000 });
  await boat.click();
  await shot('07-vessel');
  await button(/Crew manifest/).click();
  const crew = page.getByRole('dialog', { name: /Crew manifest.*Calyptra/ });
  const ready = crew.locator('.crew-list').getByRole('button');
  for (let i = 3; i > 0; i--) {
    await expect(ready).toHaveCount(i);
    await ready.first().click();
    await button('Assign crew', crew).click();
    await expect(ready).toHaveCount(i - 1);
  }
  await expect(crew).toContainText('All stations staffed');
  await shot('08-crewed');
  await key('Escape');
  await button('Command ship').click();
  const ship = page.getByRole('complementary', { name: 'Calyptra' });
  const settlers = ship.getByRole('region', { name: 'Settlers' });
  const notice = page.locator('.galaxy-notice');
  await openTab(ship, 'Berth');
  await button('Refuel', ship).click();
  await expect(notice).toContainText('Tank refueled.');
  await button('Provision', ship).click();
  await expect(notice).toContainText(/Loaded · .*(Staple rations|Preserved food|Cultured meals|Fuel cells) /);
  await openTab(ship, 'Cabin');
  await button('Load colonizer', settlers).click();
  await expect(settlers).toContainText('Colonizer aboard');
  await expect(settlers).toContainText('Board · 211k');
  await openTab(ship, 'Flight');
  await button(/^Open hull/, ship).click();
  const hull = page.getByRole('dialog', { name: /Open hull/ });
  const supplies = hull.getByRole('region', { name: 'Supplies ashore' });
  await button(/^Ore\b/i, supplies)
    .first()
    .click();
  const transfer = hull.getByRole('region', { name: 'Quayside transfer' });
  await expect(button('Load 1 T', transfer)).toBeEnabled();
  await button('Load 1 T', transfer).click();
  await expect(transfer.getByRole('status')).toContainText('Loaded');
  await expect(hull).toContainText('2/2 containers');
  await shot('08-supplies');
  await button('Close hull').click();
  await openTab(ship, 'Cabin');
  const passengerFader = settlers.getByRole('slider', { name: 'People to embark' });
  await passengerFader.click();
  await key('Home');
  for (let i = 0; i < 20; i++) await key('ArrowRight');
  await expect(settlers).toContainText('Board · 20k');
  await shot('09-adjust');
  await button('Plan 211k', settlers).click();
  await expect(settlers).toContainText('Board · 211k');
  await shot('10-manifest');
  await button('Embark', settlers).click();
  await expect(settlers).toContainText('211k/800k');
  await button('All aboard', settlers).click();
  await button('Disembark', settlers).click();
  await expect(settlers).toContainText('0/800k');
  await button('Plan 211k', settlers).click();
  await button('Embark', settlers).click();
  await expect(settlers).toContainText('211k/800k');
  await shot('11-passengers');
  const pantry = ship.getByRole('region', { name: 'Founding supplies' });
  // The group has three peoples: meals, fuel cells for the Forged, water and oxygen.
  await expect(pantry.getByRole('row')).toHaveCount(5);
  await reveal(page, pantry);
  await shot('11-supplies-in-port');
  await button('Send ship', ship).click();
  const review = page.getByRole('dialog', { name: 'Review course' });
  if (poison) {
    await button('Target ' + poison).click();
    await expect(review).toContainText('Poison world');
    await shot('11-hazard');
    await key('Escape');
  }
  await button('Target ' + planet).click();
  await expect(review).toContainText('Wild world — colonizable');
  await expect(review).toContainText('Required at arrival');
  const bill = review.getByRole('region', { name: 'Founding supplies' });
  await expect(bill).toContainText('They travel with the settlers and are lost with them.');
  /* What the bill takes, fitted to the peoples of the group. The world grows
   * cultured meals only: they weigh more than the real meals they give Humans. */
  const taken = async (good: string, figure: RegExp) => {
    const text = await bill.getByRole('row', { name: good }).innerText();
    const [, tons] = text.match(figure) ?? [];
    expect(tons, text).toBeDefined();
    return Number(tons);
  };
  const food = await taken('Real meals', /Cultured meals\s+([\d.]+)\sT/);
  expect(food).toBeGreaterThan(await taken('Real meals', /Cultured meals\s+[\d.]+\sT\s+([\d.]+)\sT/));
  const loaded = [['Cultured meals', food], ['Water', await taken('Water', /Water\s+([\d.]+)\sT/)],
    ['Oxygen', await taken('Oxygen', /Oxygen\s+([\d.]+)\sT/)]] as const;
  expect(loaded[1][1]).toBeLessThanOrEqual(COLONY_SEED_STOCK.water!);
  expect(loaded[2][1]).toBeLessThanOrEqual(COLONY_SEED_STOCK.oxygen!);
  await expect(bill).not.toContainText('missing');
  await expect(button('Launch', review)).toBeEnabled();
  await reveal(page, bill);
  await shot('12-voyage');
  await button('Launch', review).click();
  await expect(notice).toContainText('Course plotted.');
  await shot('13-flight');
  await openTab(ship, 'Cabin', { timeout: 140_000 });
  await expect(button('Colonize', settlers)).toBeEnabled({ timeout: 140000 });
  await expect(settlers).toContainText('Required at arrival');
  await expect(settlers).toContainText('They become the first stock of the colony.');
  await button('Colonize', settlers).click();
  const founding = page.getByTestId('spend-review');
  await expect(founding).toContainText('This consumes the ship');
  await shot('14-settle');
  await button('Keep ship', founding).click();
  await expect(button('Confirm establishment')).toHaveCount(0);
  await button('Colonize', settlers).click();
  await confirmSpend(page);
  // The head of the panel counts the days, and nothing repeats them below.
  await expect(ship.getByRole('timer')).toHaveCount(1);
  await expect(ship.getByRole('timer', { name: /^Colony establishment/ })).toBeVisible();
  await shot('15-establishing');
  const colony = button(new RegExp(planet, 'i'), nav);
  await expect(colony).toBeVisible({ timeout: 140000 });
  await expect(ship).toHaveCount(0);
  await colony.click();
  await expect(page.getByText(/Colony grace until/)).toBeVisible({ timeout: 30_000 });
  await expect(button(/Tile .*spaceport/i, surface)).toBeAttached();
  await expect(button(/Tile .*depot/i, surface)).toBeAttached();
  const ore = page.locator('.cmd-resource-cell').filter({ hasText: /^Ore/ });
  await expect(ore).toContainText('1 T');
  // The colony starts with what left the home world, less what was eaten since.
  for (const [good, tons] of loaded) {
    const held = page.locator('.cmd-resource-cell').filter({ hasText: new RegExp('^' + good) });
    expect(parseFloat((await held.locator('strong').innerText()).replace(',', ''))).toBeGreaterThan(tons - 3);
  }
  const berths = page.getByRole('region', { name: 'Next berths' });
  await expect(berths).toContainText('Spaceport level 2');
  await reveal(page, berths);
  await shot('15-next-berths');
  await button('Open the spaceport', berths).click();
  await expect(page.getByRole('region', { name: 'Building settings' })).toContainText(/spaceport/i);
  await key('Escape');
  await wait(2700);
  await shot('16-planet');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await colony.click();
  await expect(page.getByText(/Colony grace until/)).toBeVisible({ timeout: 30_000 });
  await expect(button(/Tile .*spaceport/i, surface)).toBeAttached({ timeout: 30_000 });
  await expect(ore).toContainText('1 T');
  await wait(1800);
  await shot('17-inherited');
  await button('Bridge settings').click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await key('Escape');
  const quais = page.getByRole('region', { name: 'Prochains quais' });
  await expect(quais).toContainText('Le spatioport de niveau 2');
  await reveal(page, quais);
  await shot('18-prochains-quais');
  await button('Réglages de passerelle').click();
  await page.getByRole('radio', { name: 'English', exact: true }).click();
  await key('Escape');
  await button('Fleet', nav).click();
  await expect(button(/First hauler/i)).toBeVisible();
  await expect(boat).toHaveCount(0);
  await expect(failures).toEqual([]);
});
