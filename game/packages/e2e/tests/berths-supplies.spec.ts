/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/GAME_BOOK.md §19 */
/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O6-49 | docs/BACKLOG.md#O3-5 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DIPLOMACY.md §4 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O6-49 | docs/BACKLOG.md#O3-5 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DIPLOMACY.md §4 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { expect, test, type Page } from '@playwright/test';
import { COLONY_SEED_STOCK, DOCK_DWELL_HOURS_MAX, FREE_GROUND_BUFFER, HOME_RESERVE_WARNING_DAYS, foundingSupplies, spaceportDocks,
  FOOD_VALUE, type Residents } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, selectFleetShip, takeColonizer, transportCrew } from './lib';
import { confirmSpend } from '../proof/confirmUnlock';
import { openTab } from '../proof/shipTabs';
import { openBlock, panelTitle } from './panelBlocks';

test.use({ actionTimeout: 60_000, contextOptions: { reducedMotion: 'reduce' } });

type Ship = { id: string; name: string; status: string; foundingSupplies: Record<string, number> | null;
  settlerPeoples: Residents };
type World = {
  stock: Record<string, { amount: number; ratePerDay: number }>;
  buildings: { id: string; key: string; status: string; level: number }[];
  tech: { maxLevel: Record<string, number> };
};

function commands(page: Page) {
  const get = async <T>(url: string): Promise<T> => (await page.request.get('/api' + url)).json();
  const post = async (url: string, data?: object) => {
    const reply = await page.request.post('/api' + url, { data });
    expect(reply.ok(), url + ' · ' + reply.status() + ' ' + await reply.text()).toBe(true);
    return reply;
  };
  const world = (id: string) => get<World>('/planets/' + id);
  const ships = async () => (await get<{ ships: Ship[] }>('/fleet')).ships;
  const grant = async (planetId: string, goods: Record<string, number>) => {
    for (const [resource, tons] of Object.entries(goods)) await post('/test/grant', { planetId, resource, tons });
  };
  const raise = async (id: string, tiles: Record<string, number>) => {
    for (const node of ['depot', ...Object.keys(tiles)]) {
      const reply = await page.request.post('/api/planets/' + id + '/unlock', { data: { node } });
      if (!reply.ok()) expect((await reply.json()).error).toBe('already_unlocked');
    }
    for (const [building, tileIndex] of Object.entries(tiles)) {
      await post('/planets/' + id + '/build', { building, tileIndex, recipe: null });
      await expect.poll(async () => (await world(id)).buildings.find((b) => b.key === building)?.status,
        { timeout: 90_000 }).toBe('active');
    }
  };
  return { get, post, world, ships, grant, raise };
}

const main = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const failures = (page: Page) => {
  const seen: string[] = [];
  page.on('pageerror', (e) => seen.push(e.message));
  return seen;
};

test('the yard answers for a berth, and settlers leave with the stock of their future colony', async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors = failures(page);
  const { get, post, world, ships, grant, raise } = commands(page);
  type Contact = { id: string; name: string; bodyType: string; ownerId: string | null; climate: string };
  // Some neighbourhoods show no world to settle at the start. Take the next.
  const seed = Date.now().toString(36);
  let home = '', wild: Contact | undefined;
  for (let round = 0; round < 4 && !wild; round++) {
    if (round) {
      await page.getByRole('button', { name: 'Log out' }).click();
      await expect(page.getByLabel('E-mail')).toBeVisible();
    }
    const email = pickEmailByDna(`e2e-berths-${seed}-${round}`, (av) =>
      (['spaceport', 'shipyard'] as const).every((key) => av.available.has(key)), 0);
    home = await registerSovereign(page, email, 'Harbourmaster' + round);
    wild = (await get<{ bodies: Contact[] }>('/galaxy')).bodies
      .find((b) => b.bodyType === 'planet' && !b.ownerId && b.climate !== 'poison');
  }
  if (!wild) throw new Error('No world to settle in four neighbourhoods');
  await grant(home, { ore: 500, steel_l: 700, silicon: 60, fuel_cells: 550 });
  await post('/test/grant-population', { planetId: home, total: 1200 });
  await grant(home, { food_1: 100, water: 100 });
  await raise(home, { spaceport: 0, shipyard: 1 });

  await main(page).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const { tilePx, panel, openPanel } = await boardHelpers(page, home);
  await openPanel(tilePx(1), /shipyard · L1/);
  const yard = await openBlock(panel, 'hulls');
  const exit = yard.locator('.yard-exit');
  const keel = yard.getByRole('button', { name: 'Lay the keel' });
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('s');
  // The first hauler holds one berth of the port.
  await expect(exit).toHaveAttribute('data-exit', 'berth');
  await exit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('01-free-berth.png') });
  const order = (name: string) => post(`/planets/${home}/ships`, { category: 'cargo', size: 's', name });
  for (let taken = 1; taken < spaceportDocks(1).s; taken++) await order('Tender ' + taken);
  await expect(exit).toHaveAttribute('data-exit', 'vault', { timeout: 30_000 });
  await expect(exit).toContainText('private place');
  await exit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('02-private-place.png') });
  for (let stored = 0; stored < FREE_GROUND_BUFFER.s; stored++) await order('Spare ' + stored);
  await expect(exit).toHaveAttribute('data-exit', 'none', { timeout: 30_000 });
  await expect(exit).toContainText('takes nothing');
  await expect(keel).toBeDisabled();
  await exit.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('02-refused.png') });
  const before = (await world(home)).stock;
  const refused = await page.request.post(`/api/planets/${home}/ships`,
    { data: { category: 'cargo', size: 's', name: 'Stray' }, headers: { 'x-atg-language': 'fr' } });
  expect(refused.status()).toBe(409);
  expect(await refused.json()).toMatchObject({ error: 'not_available', message: expect.stringMatching(/quai/) });
  expect((await world(home)).stock.steel_l!.amount).toBeCloseTo(before.steel_l!.amount, 3);

  // The first departure of a medium colony ship needs no medium berth.
  await yard.getByLabel('Category').selectOption('civil');
  await yard.getByLabel('Size').selectOption('m');
  await expect(exit).toHaveAttribute('data-exit', 'deployment');
  await yard.getByLabel('Ship name').fill('Seedling');
  await keel.click();
  await confirmSpend(page);
  await expect.poll(async () => (await ships()).find((s) => s.name === 'Seedling')?.status, { timeout: 90_000 }).toBe('docked');
  const ark = (await ships()).find((s) => s.name === 'Seedling')!;
  await post(`/planets/${home}/unlock`, { node: 'colony_program' });
  await transportCrew(page, ark.id);
  await grant(home, { fuel_cold: 60, fuel_hot: 60, fuel_temperate: 60 });
  await post(`/ships/${ark.id}/refuel`);
  await takeColonizer(page, ark.id);
  // Humans only: their load is the full founding stock of the constants.
  await post(`/ships/${ark.id}/settlers`, { children: 40, actives: 140, seniors: 40, peoples: {}, direction: 'embark' });

  // The world keeps staple rations only: they weigh more than preserved food for the same meals.
  const load = { food_1: COLONY_SEED_STOCK.food_2! / FOOD_VALUE.food_1.human, water: COLONY_SEED_STOCK.water!, oxygen: COLONY_SEED_STOCK.oxygen! };
  const goods = ['food_1', 'water', 'oxygen'] as const;
  await main(page).getByRole('button', { name: 'Galaxy' }).click();
  await selectFleetShip(page, (s) => s.id === ark.id);
  const card = page.getByRole('complementary', { name: 'Seedling' });
  await openTab(card, 'Cabin');
  await expect(card.getByRole('region', { name: 'Founding supplies' })).toBeVisible();

  // An expedition that cannot pay stays in port with everything it had.
  const air = (await world(home)).stock.oxygen!.amount;
  await grant(home, { oxygen: 2 - air });
  expect((await world(home)).stock.oxygen!.amount).toBeLessThan(COLONY_SEED_STOCK.oxygen!);
  await card.getByRole('button', { name: 'Send ship' }).click();
  // A slow reading of the stock holds the launch and says so.
  let answer = () => {};
  const stalled = new Promise<void>((done) => { answer = done; });
  const reading = `**/api/planets/${home}`;
  await page.route(reading, async (route) => { await stalled; await route.continue(); });
  await page.getByLabel('Choose destination').selectOption('body:' + wild.id);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const bill = review.getByRole('region', { name: 'Founding supplies' });
  await expect(bill).toContainText('Reading the stock');
  await expect(review.getByRole('button', { name: 'Launch', exact: true })).toBeDisabled();
  answer();
  await page.unrouteAll({ behavior: 'wait' });
  await expect(bill.getByRole('row', { name: /Oxygen/ })).toContainText('missing', { timeout: 30_000 });
  // "Taken" is what would leave, the rest of the load is named as missing.
  const oxygen = bill.getByRole('row', { name: /Oxygen/ });
  await expect(oxygen.getByRole('cell').first()).toHaveText('2 T');
  await expect(oxygen).toContainText(COLONY_SEED_STOCK.oxygen! - 2 + ' T missing');
  await expect(review.getByRole('status')).toContainText('Founding supplies missing');
  await expect(review.getByRole('button', { name: 'Launch', exact: true })).toBeDisabled();
  await bill.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('03-missing.png') });
  const stopped = await page.request.post(`/api/ships/${ark.id}/move`, { data: { bodyId: wild.id } });
  expect(stopped.status()).toBe(409);
  expect((await ships()).find((s) => s.id === ark.id)).toMatchObject({ status: 'docked', foundingSupplies: null });

  // Enough to leave, too little for those who stay: a warning, never a refusal.
  const warning = review.getByRole('note').filter({ hasText: 'You can still launch' });
  await expect(warning).toHaveCount(0);
  // The three foods feed everyone: the world keeps staple rations only.
  const spare = (await world(home)).stock;
  await grant(home, Object.fromEntries((['food_2', 'food_3'] as const)
    .flatMap((key) => (spare[key]?.amount ? [[key, -spare[key].amount]] : []))));
  const meals = (await world(home)).stock.food_1!;
  expect(meals.ratePerDay).toBeLessThan(0);
  const kept = -meals.ratePerDay * (HOME_RESERVE_WARNING_DAYS - 2);
  await grant(home, { oxygen: air, food_1: load.food_1 + kept - meals.amount });
  await expect(bill.getByRole('row', { name: /Oxygen/ })).not.toContainText('missing', { timeout: 30_000 });
  await expect(warning).toContainText(/Real meals · \d+ d.*left/, { timeout: 30_000 });
  await expect(warning).not.toContainText(/Real meals: .* T/);
  await expect(warning).not.toContainText('Water');
  await expect(warning).toBeInViewport({ ratio: 1 });
  await expect(review.getByRole('button', { name: 'Launch', exact: true })).toHaveAccessibleDescription(/You can still launch/);
  await bill.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('04-debit.png') });
  const stocked = (await world(home)).stock;
  await review.getByRole('button', { name: 'Launch', exact: true }).click();
  await expect.poll(async () => (await ships()).find((s) => s.id === ark.id)?.foundingSupplies ?? null).not.toBeNull();
  const left = (await world(home)).stock;
  for (const key of goods) {
    // Residents may eat in between, and never get anything back.
    expect(stocked[key]!.amount - left[key]!.amount).toBeGreaterThan(load[key] - 0.01);
    expect(stocked[key]!.amount - left[key]!.amount).toBeLessThan(load[key] + 6);
  }

  await grant(home, { food_1: 100 });
  await expect.poll(async () => (await ships()).find((s) => s.id === ark.id)?.status, { timeout: 120_000 }).toBe('hovering');
  await expect(card.getByTestId('supplies-aboard')).toBeVisible();
  await card.getByTestId('supplies-aboard').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('05-aboard.png') });
  const held = (await get<{ planets: unknown[] }>('/me')).planets.length;
  await card.getByRole('button', { name: 'Colonize', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm establishment' }).click();
  await expect.poll(async () => (await get<{ planets: unknown[] }>('/me')).planets.length, { timeout: 120_000 }).toBe(held + 1);
  const colony = await world(wild.id);
  for (const key of goods) expect(colony.stock[key]!.amount).toBeGreaterThan(load[key] - 6);
  await main(page).getByRole('button', { name: wild.name }).click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  // The line follows the tree of this world and stays silent without a level 2.
  const next = page.getByRole('region', { name: 'Next berths' });
  if ((colony.tech.maxLevel.spaceport ?? 3) >= 2) {
    await expect(next).toContainText('Spaceport level 2');
    await next.getByRole('button', { name: 'Open the spaceport' }).click();
    expect(await panelTitle(page.getByRole('region', { name: 'Building settings' }))).toMatch(/^spaceport · L1$/i);
  } else await expect(next).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('06-colony.png') });
  expect(errors).toEqual([]);
});

test('the last residents are told what they take before they abandon their world', async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors = failures(page);
  const email = pickEmailByDna('e2e-last-' + Date.now().toString(36), (av) =>
    (['spaceport', 'shipyard'] as const).every((key) => av.available.has(key)), 0);
  const home = await registerSovereign(page, email, 'Lastwatch');
  const { post, world, ships, grant, raise } = commands(page);
  await grant(home, { ore: 500, steel_l: 700, silicon: 60, fuel_cells: 550, food_1: 100, water: 100 });
  await post('/test/grant-population', { planetId: home, total: 1200 });
  await raise(home, { spaceport: 0, shipyard: 1 });
  await post(`/planets/${home}/ships`, { category: 'civil', size: 'm', name: 'Farewell' });
  const ark = async () => (await ships()).find((s) => s.name === 'Farewell');
  await expect.poll(async () => (await ark())?.status, { timeout: 90_000 }).toBe('docked');
  const { id } = (await ark())!;
  await post(`/planets/${home}/unlock`, { node: 'colony_program' });
  await transportCrew(page, id);
  await grant(home, { oxygen: 2 - (await world(home)).stock.oxygen!.amount });

  await main(page).getByRole('button', { name: 'Galaxy' }).click();
  await selectFleetShip(page, (s) => s.id === id);
  const card = page.getByRole('complementary', { name: 'Farewell' });
  await openTab(card, 'Cabin');
  const dialog = page.getByRole('dialog', { name: 'Review abandonment' });
  const bill = dialog.getByRole('region', { name: 'Founding supplies' });
  // People age quickly on the test clock. Each review starts from a fresh census.
  const review = async () => {
    await expect(async () => {
      if (await dialog.count()) await dialog.getByRole('button', { name: 'Keep the colony' }).click();
      await post('/test/grant-population', { planetId: home, total: 206 });
      await expect(card).toContainText('Board · 206', { timeout: 8_000 });
      await card.getByRole('button', { name: 'Review departure' }).click({ timeout: 2_000 });
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 90_000 });
  };
  // Without its colonizer the ship is no expedition yet.
  await review();
  await expect(bill).toContainText('Load a colonizer');
  await dialog.getByRole('button', { name: 'Keep the colony' }).click();
  await takeColonizer(page, id);
  await expect(card).toContainText('Colonizer aboard', { timeout: 30_000 });
  await review();
  await expect(bill.getByRole('row', { name: /Oxygen/ })).toContainText('missing', { timeout: 30_000 });
  await expect(bill).toContainText('this expedition cannot found a colony');
  // The final warning has the colour of the missing amount.
  const amber = 'rgb(255, 183, 121)';
  await expect(bill.locator('[data-alert]')).toHaveCSS('color', amber);
  for (const [size, name] of [[{ width: 1440, height: 900 }, ''], [{ width: 1152, height: 720 }, '-small']] as const) {
    await page.setViewportSize(size);
    for (const act of ['Keep the colony', 'Abandon and embark'])
      await expect(dialog.getByRole('button', { name: act })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath(`09-last-short${name}.png`) });
  }
  await grant(home, { oxygen: 8 });
  // The open review follows the stock, not the reading that opened it.
  await expect(bill).toContainText('They board with the last residents', { timeout: 30_000 });
  await expect(bill.getByRole('row', { name: /Oxygen/ })).not.toHaveCSS('color', amber);
  await page.screenshot({ path: info.outputPath('10-last-load.png') });
  // The server refuses a manifest that aged since the review: review again.
  await expect(async () => {
    await review();
    await dialog.getByRole('button', { name: 'Abandon and embark' }).click({ timeout: 2_000 });
    await expect.poll(async () => (await ark())?.foundingSupplies ?? null, { timeout: 8_000 }).not.toBeNull();
  }).toPass({ timeout: 150_000 });
  // The load fits the peoples who left: only those who breathe count for air.
  const gone = (await ark())!;
  const air = foundingSupplies({}, [gone.settlerPeoples]).lines.find((line) => line.key === 'oxygen')!.tons;
  expect(air).toBeGreaterThan(0);
  expect(gone.foundingSupplies!.oxygen).toBeCloseTo(air, 6);
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a guest stores a hull in the room of an ally that accepts guests', async ({ page, browser }, info) => {
  test.setTimeout(400_000);
  const seed = Date.now().toString(36);
  const address = pickEmailByDna('e2e-host-' + seed, (av) =>
    (['spaceport', 'warehouse'] as const).every((key) => av.available.has(key)), 0);
  const world = await registerSovereign(page, address, 'Hostkeeper');
  const host = commands(page);
  await host.grant(world, { ore: 600, steel_l: 400, silicon: 100, carbon: 100, fuel_cells: 100 });
  await host.raise(world, { spaceport: 0, warehouse: 1 });
  const visit = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const guest = await visit.newPage(), errors = failures(guest);
    await registerSovereign(guest, `e2e-guest-${seed}@test.local`, 'Wayfarer');
    const own = commands(guest);
    const me = await own.get<{ player: { id: string } }>('/me');
    const guestId = me.player.id;
    const hull = (await own.ships()).find((s) => s.name === 'First hauler')!;
    const order = (settings: object) => host.post('/diplomacy/orders', { kind: 'access', bodyId: world, order: settings });
    await own.post('/test/ship-fuel', { shipId: hull.id, units: 40 });
    // The host has to see the visitor before it can grant anything.
    await own.post('/test/relocate-ship', { shipId: hull.id, bodyId: world });
    const buildings = (await host.world(world)).buildings;
    const port = buildings.find((b) => b.key === 'spaceport')!, room = buildings.find((b) => b.key === 'warehouse')!;
    await order({ kind: 'port', id: port.id, mode: 'everyone', allyReserved: 0, selfReserved: 0, dwellHours: DOCK_DWELL_HOURS_MAX });
    await own.post(`/ships/${hull.id}/land`);
    await order({ kind: 'permit', guestId, settings: { ally: true, banned: false, combat: false } });
    await main(guest).getByRole('button', { name: 'Galaxy' }).click();
    await selectFleetShip(guest, (s) => s.id === hull.id);
    const card = guest.getByRole('complementary', { name: 'First hauler' });
    await openTab(card, 'Berth');
    const store = card.getByRole('button', { name: 'Store at this ally' });
    // Parking alone opens no room.
    await order({ kind: 'facilities', settings: { parking: true, garrison: false, repairs: 'self' } });
    await expect(store).toHaveCount(0);
    expect((await guest.request.post(`/api/ships/${hull.id}/warehouse`)).ok()).toBe(false);
    await order({ kind: 'warehouse', id: room.id, accepts: true });
    await expect(store).toBeEnabled({ timeout: 30_000 });
    await store.scrollIntoViewIfNeeded();
    await guest.screenshot({ path: info.outputPath('07-offer.png') });
    await store.click();
    await expect.poll(async () => (await own.ships()).find((s) => s.id === hull.id)?.status).toBe('warehoused');
    await expect(store).toHaveCount(0);
    await guest.screenshot({ path: info.outputPath('08-stored.png') });
    expect(errors).toEqual([]);
  } finally {
    await visit.close();
  }
});
