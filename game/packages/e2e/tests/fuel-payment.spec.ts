/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.5–11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.5–11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** An owner sets a rate. A captain short of the asked good then pays a pair,
 * hospitality, a sale at a fixed price and a gate toll in fuel. The port is
 * prepared by ordinary orders and by the test grants of the technical suite. */
import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createPool } from '../../server/src/db/pool.js';
import { pickEmailByDna, pickEmailByPilot, registerSovereign } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { acceptFuelException } from '../proof/fuelSteps.js';

const run = Date.now().toString(36);
const button = (root: Page | Locator, name: string | RegExp) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });
const field = (root: Page | Locator, name: string) => root.getByRole('spinbutton', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const plate = (page: Page) => page.locator('.fuel-tender');

test('a port sets its fuel rates and a captain short of the asked good pays in fuel', async ({ browser }, info) => {
  test.setTimeout(300_000);
  const faults: string[] = [];
  const seat = async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => faults.push(e.message));
    const post = async (path: string, data: object) => {
      const r = await page.request.post('/api' + path, { data });
      if (!r.ok()) throw Error(`${path} ${r.status()} ${await r.text()}`);
      return r.json();
    };
    const get = async (path: string) => (await page.request.get('/api' + path)).json();
    const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
    return { page, post, get, shot };
  };
  const host = await seat(), guest = await seat(), third = await seat();

  // The port: a berth, a market with one pair, hospitality and one sale.
  const email = pickEmailByDna(`e2e-fuel-host-${run}`, (dna) => dna.available.has('market') && dna.available.has('warehouse'), 0);
  const world = await registerSovereign(host.page, email, 'Portmaster', 'Mercantile');
  const root = '/planets/' + world;
  for (const [resource, tons] of Object.entries({ ore: 900, steel_l: 500, carbon: 200, silicon: 300, water: 120, fuel_cells: 300 })) {
    await host.post('/test/grant', { planetId: world, resource, tons });
  }
  const sites = ['market', 'spaceport', 'warehouse'];
  for (const node of ['depot', ...sites]) {
    const r = await host.page.request.post('/api' + root + '/unlock', { data: { node } });
    if (!r.ok()) expect((await r.json()).error).toBe('already_unlocked');
  }
  const built: Record<string, string> = {};
  for (const [tileIndex, building] of sites.entries()) {
    built[building] = (await host.post(root + '/build', { building, tileIndex, recipe: null })).buildingId;
  }
  await expect.poll(async () => (await host.get(root)).buildings
    .filter((b: { key: string; status: string }) => sites.includes(b.key) && b.status === 'active').length, { timeout: 90_000 }).toBe(3);
  const patch = await host.page.request.patch(`/api${root}/buildings/${built.spaceport}`, { data: { landing: 'everyone', dwellHours: 720, reservedForSelf: 0 } });
  expect(patch.ok(), await patch.text()).toBe(true);
  await host.post(`${root}/buildings/${built.market}/market-slot`,
    { slotIndex: 0, give: 'ore', get: 'carbon', rate: 0.5, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] });

  // The captain: a crewed hauler alongside with 1 T of ore and 30 units in the tank.
  const home = await registerSovereign(guest.page, pickEmailByPilot(`e2e-fuel-guest-${run}`, 'human'), 'Outbound');
  await guest.post('/test/grant', { planetId: home, resource: 'ore', tons: 20 });
  const fleet = async () => (await guest.get('/fleet')).ships;
  const hauler = (await fleet()).find((s: { name: string }) => s.name === 'First hauler');
  await guest.post(`/ships/${hauler.id}/cargo`, { resource: 'ore', tons: 1, direction: 'load' });
  await guest.post('/test/ship-fuel', { shipId: hauler.id, units: 30 });
  await guest.post('/test/relocate-ship', { shipId: hauler.id, bodyId: world });
  await guest.post(`/ships/${hauler.id}/land`, {});
  await expect.poll(async () => (await fleet()).find((s: { id: string }) => s.id === hauler.id).status, { timeout: 30_000 }).toBe('docked');
  const tank = async () => {
    const ship = (await fleet()).find((s: { id: string }) => s.id === hauler.id);
    return Number(ship.fuel[ship.fuelType]);
  };
  const fuel = 'fuel_' + hauler.fuelType;
  const fuelName = { fuel_cold: 'Cold star-fuel', fuel_hot: 'Hot star-fuel', fuel_gas: 'Gas star-fuel' }[fuel]!;

  // The owner reads a proposal, sets a rate and finds it again.
  const h = host.page;
  await button(h.getByRole('navigation', { name: 'Main', exact: true }), /^Market/).click();
  await button(h.getByRole('navigation', { name: 'Market', exact: true }), 'Trading').click();
  await h.getByRole('tab', { name: 'Fuel rates' }).click();
  const panel = h.getByRole('tabpanel');
  await expect(panel.getByText('Follows the proposal', { exact: true })).toHaveCount(3);
  await expect(panel.getByText('Every rate follows the proposal.')).toBeVisible();
  await expect(button(panel, 'Review rates')).toBeDisabled();
  const rate = panel.locator('.fuel-rates__types > div').filter({ hasText: fuelName }).getByRole('spinbutton');
  await rate.fill('0');
  await expect(panel.getByRole('status')).toContainText('Enter a rate from 0.001 to 1,000 T.');
  await rate.fill('0.5');
  await host.shot('01-owner-rates');
  await button(panel, 'Review rates').click();
  await button(dialog(h), 'Save rates').click();
  await expect(h.getByRole('status').filter({ hasText: 'Fuel rates saved.' })).toBeVisible();
  await expect(panel.getByText('Set by you', { exact: true })).toHaveCount(1);
  await expect(panel.getByText('Goods with your own rates')).toBeVisible();
  // Another owner may not set them, whatever their screen says.
  const forbidden = await guest.page.request.post(`/api/bodies/${world}/fuel-rates`, { data: { resource: 'ore', rates: { [fuel]: 0.001 } } });
  expect(forbidden.status()).toBe(403);
  expect(JSON.stringify(await (await third.page.request.get(`/api/bodies/${world}/fuel-rates`)).json())).not.toContain('rates');

  // The captain reads the rate, then pays a pair with 1 T of ore and the rest in fuel.
  const g = guest.page;
  await button(g.getByRole('navigation', { name: 'Main', exact: true }), /^Market/).click();
  await button(g.getByRole('navigation', { name: 'Market', exact: true }), 'Trading').click();
  await g.getByRole('combobox', { name: 'Trading port', exact: true }).selectOption(world);
  await g.getByRole('tab', { name: 'Fuel rates' }).click();
  await expect(g.getByRole('tabpanel').getByText('0.5 T', { exact: true })).toBeVisible();
  await expect(g.getByRole('tabpanel')).not.toContainText(/Proposal|Set by you/);
  await guest.shot('02-visitor-rates');
  await g.getByRole('tab', { name: 'Pairs' }).click();
  await button(g, 'Swap').click();
  const d = dialog(g);
  await field(d, 'You pay · Ore (T)').fill('1');
  await expect(plate(g)).toHaveCount(0);
  await field(d, 'You pay · Ore (T)').fill('4');
  await expect(plate(g)).toContainText('Missing · 3 T Ore');
  await expect(button(d, 'Review swap')).toBeDisabled();
  await expect(d.getByRole('status').last()).toContainText('Choose a type of fuel for the missing part.');
  const before = await tank();
  await plate(g).getByRole('radio', { name: new RegExp(fuelName) }).click();
  await acceptFuelException(plate(g));
  await expect(plate(g)).toContainText('From the tank1.5 T');
  await guest.shot('03-pair-in-fuel');
  await button(d, 'Review swap').click();
  await expect(d.locator('.ex-receipt')).toContainText(`Most taken in fuel1.5 T ${fuelName}`);
  await guest.shot('04-pair-receipt');
  // The owner raises the rate before the signature: the port refuses and takes nothing.
  await host.post(`/bodies/${world}/fuel-rates`, { resource: 'ore', rates: { [fuel]: 0.9 } });
  await button(d, 'Confirm swap').click();
  await expect(d.getByRole('alert')).toContainText('The cost in fuel has risen. Review it before signing.');
  expect(await tank()).toBeCloseTo(before, 1);
  await button(d, 'Back to terms').click();
  await expect(plate(g)).toContainText('From the tank2.7 T');
  await acceptFuelException(plate(g));
  await host.post(`/bodies/${world}/fuel-rates`, { resource: 'ore', rates: { [fuel]: 0.5 } });
  await button(d, 'Review swap').click();
  await button(d, 'Confirm swap').click();
  await expect(d).toBeHidden();
  // Signed for 2.7 T, charged at the rate of the moment.
  expect(before - await tank()).toBeCloseTo(1.5, 1);
  const cargo = async () => (await fleet()).find((s: { id: string }) => s.id === hauler.id).cargo;
  expect(await cargo()).toMatchObject({ carbon: 2 });
  expect((await cargo()).ore ?? 0).toBe(0);

  // Hospitality, a sale at a fixed price, then the gate, all three from the tank.
  await host.post(`${root}/innate-offers`, { offers: [{ sell: 'water', want: 'ore', price: 2, keepFloorT: 0 }] });
  await button(g, 'Refresh exchange').click();
  await g.getByRole('tab', { name: 'Hospitality' }).click();
  await button(g.getByRole('tabpanel'), /^Buy/).click();
  await field(d, 'You receive · Water (T)').fill('0.5');
  await plate(g).getByRole('radio', { name: new RegExp(fuelName) }).click();
  await acceptFuelException(plate(g));
  await expect(plate(g)).toContainText('From the tank0.5 T');
  await guest.shot('05-hospitality-in-fuel');
  await button(d, 'Review transfer').click();
  await button(d, 'Buy').click();
  await expect(d).toBeHidden();
  expect(await cargo()).toMatchObject({ water: 0.5 });

  await host.post('/test/grant-item', { planetId: world, itemKey: 'hull_patch_kit' });
  await host.page.request.patch(`/api${root}/buildings/${built.warehouse}`, { data: { visibility: 'public' } });
  const kitNow = async () => (await host.get('/exchange?bodyId=' + world)).selected.assets
    .find((a: { key: string }) => a.key === 'hull_patch_kit');
  const kit = await kitNow();
  await host.post('/exchange/display', { bodyId: world, kind: 'item', assetId: kit.id, warehouseId: built.warehouse });
  // A first level market has one slot: the pair leaves it to the sale.
  await host.post('/exchange/terms', { bodyId: world, marketId: built.market, slotIndex: 0, action: 'close' });
  // The appraisal moves with the census, which runs fast here: read it again before each signature.
  await expect(async () => {
    await host.post('/exchange/list', { bodyId: world, marketId: built.market, slotIndex: 0, assetId: kit.id, kind: 'item',
      resource: 'ore', reserveT: 3, bond: (await kitNow()).bond });
  }).toPass({ timeout: 20_000 });
  await button(g, 'Refresh exchange').click();
  await button(g.getByRole('navigation', { name: 'Market', exact: true }), 'Auctions').click();
  await button(g.getByRole('tabpanel'), 'Buy now').click();
  await plate(g).getByRole('radio', { name: new RegExp(fuelName) }).click();
  await acceptFuelException(plate(g));
  await expect(plate(g)).toContainText('From the tank1.5 T');
  await guest.shot('06-sale-in-fuel');
  await button(d, 'Review purchase').click();
  await button(d, 'Buy now').click();
  await expect(d).toBeHidden();
  // The seller finds the fuel in Claims, never tonnes of a good that did not arrive.
  const claims = (await host.get('/exchange?bodyId=' + world)).claims as { parcel: { resource?: string; tons?: number } }[];
  expect(claims.filter((c) => c.parcel.resource).map((c) => [c.parcel.resource, c.parcel.tons])).toEqual([[fuel, 1.5]]);

  // A gate toward a third world. The yard has its own journey: the passage alone is inserted here.
  const far = await registerSovereign(third.page, `e2e-fuel-far-${run}@test.local`, 'Farhold');
  const pool = createPool();
  try {
    await pool.query(
      `INSERT INTO stargates(id,a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount)
       SELECT $1,$2,$3,owner_id,'active','ore',4 FROM bodies WHERE id=$2`, [randomUUID(), world, far]);
  } finally { await pool.end(); }
  await button(g.getByRole('navigation', { name: 'Main', exact: true }), 'Galaxy').click();
  const helm = g.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await g.getByLabel('Galaxy contact index').selectOption(`ship:${hauler.id}`);
    await expect(helm).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await openTab(helm, 'Berth');
  const passage = helm.getByRole('region', { name: 'Available gates' });
  const crossing = button(passage, /^Traverse gate →/);
  await expect(crossing).toBeDisabled({ timeout: 20_000 });
  await expect(crossing).toContainText('Load 4 T more Ore');
  await passage.getByRole('radio', { name: new RegExp(fuelName) }).click();
  await acceptFuelException(passage);
  await expect(crossing).toBeEnabled();
  await expect(crossing).toContainText(`With 2 T ${fuelName}`);
  await crossing.scrollIntoViewIfNeeded();
  await guest.shot('07-gate-in-fuel');
  await crossing.click();
  await expect(g.getByRole('status').and(g.locator(':not(.radar-announcement)'))).toContainText('Gate crossed');
  const stock = (await host.get(root)).stock as Record<string, { amountT?: number } | number>;
  expect(JSON.stringify(stock)).toContain(fuel);
  expect(faults).toEqual([]);
});
