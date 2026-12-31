/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/VEHICLE_FREIGHT.md | docs/SCHEMA.md §121 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/**
 * Technical proof on a fixture carrier (/test/spawn-crusader). One captain
 * prints a plan, builds a vehicle, moves it into a docked hold and back,
 * then builds the five probes of the day. The refusals are direct requests.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { crusaderVehicleCapacity, PROBE } from '@atg/shared';
import { E2E_PASSWORD, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { helpMark, readsPart } from './helpMark.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';

const runId = Date.now().toString(36);
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const places = crusaderVehicleCapacity();
type Craft = {
  id: string; name: string; status: string; hullCategory: string; followShipId: string | null; x: number; y: number;
  crusader: { items: Record<string, number>; vehicles: { count: number }[]; probes: { built: number } } | null;
};
const fleet = async (page: Page) =>
  ((await (await page.request.get('/api/fleet')).json()) as { ships: Craft[] }).ships;

async function openShip(page: Page, id: string, name: string, lang: 'en' | 'fr' = 'en') {
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const chart = nav.getByRole('button', { name: lang === 'fr' ? 'Galaxie' : 'Galaxy' });
  if (await chart.getAttribute('aria-current') !== 'page') await chart.click();
  const panel = page.getByRole('complementary', { name });
  await expect(async () => {
    await page.locator('select').filter({ has: page.locator(`option[value="ship:${id}"]`) }).first().selectOption('ship:' + id);
    await expect(panel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  return panel;
}
/** The pictures of a bill load late: a capture or a reading waits for them. */
async function drawn(view: Locator) {
  const art = view.locator('.carrier-bill img').first();
  await art.scrollIntoViewIfNeeded();
  await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
}
const colony = (panel: Locator) => panel.getByRole('region', { name: /^(Crusader — flying colony|Crusader — colonie volante)$/ });

test('Crusader: plans, ground vehicles and probes are built aboard', async ({ page, browser }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna(`e2e-crb-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Shipwright', 'Civic');
  const spawn = await page.request.post('/api/test/spawn-crusader', { data: { planetId, name: 'Ark Royal' } });
  expect(spawn.ok()).toBe(true);
  const { crusaderId } = (await spawn.json()) as { crusaderId: string };
  const ark = async () => (await fleet(page)).find((s) => s.id === crusaderId)!;
  const haulerId = (await fleet(page)).find((s) => s.name === 'First hauler')!.id;

  // --- A plan, from the same list as the articles -------------------------
  const panel = await openShip(page, crusaderId, 'Ark Royal');
  await openTab(panel, 'Systems');
  const desk = colony(panel);
  const articles = desk.getByRole('combobox', { name: 'Fabricate aboard (auto work-order)' });
  await expect(articles.locator('option[value="colonizer"]')).toHaveCount(0);
  await articles.selectOption('plan_depot');
  await expect(desk.locator('.carrier-bill img').first()).toHaveAttribute('src', /gear-plan_depot\.webp$/);
  await drawn(desk);
  await articles.scrollIntoViewIfNeeded();
  await shot(page, 'crb-01-plan-bill');
  await desk.getByRole('button', { name: 'Fabricate' }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Crusader order accepted');
  await expect.poll(async () => (await ark()).crusader!.items.plan_depot ?? 0, { timeout: 60_000 }).toBe(1);

  // --- One ground vehicle: its place is taken from the order on -----------
  await desk.getByRole('combobox', { name: 'Ground vehicle', exact: true }).selectOption('tank_ground');
  const rooms = desk.getByRole('group', { name: 'Places taken or on order' });
  await expect(rooms).toContainText(`M · 0/${places.m}`);
  const build = desk.getByRole('button', { name: 'Build vehicle' });
  await build.scrollIntoViewIfNeeded();
  await shot(page, 'crb-02-vehicle-bill');
  await build.click();
  await confirmSpend(page);
  await expect(rooms).toContainText(`M · 1/${places.m}`);
  await expect.poll(async () => (await ark()).crusader!.vehicles.length, { timeout: 60_000 }).toBe(1);
  await expect(desk).toContainText('Open the hold of a docked ship to load a vehicle.', { timeout: 15_000 });
  await rooms.scrollIntoViewIfNeeded();
  await shot(page, 'crb-03-vehicle-stored');
  await helpMark(desk, 'Plans, vehicles and probes on board').first().click();
  await readsPart(page, 'Plans, vehicles and probes on board');
  await shot(page, 'crb-04-codex');
  await page.keyboard.press('Escape');

  // --- A docked hold takes it, and gives it back --------------------------
  expect((await page.request.post(`/api/ships/${haulerId}/undock`, { data: {} })).ok()).toBe(true);
  const hauler = await openShip(page, haulerId, 'First hauler');
  await openTab(hauler, 'Berth');
  await hauler.getByRole('button', { name: 'Dock at Crusader' }).click();
  await expect(hauler).toContainText('Aboard the Crusader', { timeout: 30_000 });
  await openTab(hauler, 'Flight');
  await hauler.getByRole('button', { name: /Open hull/ }).first().click();
  const hold = page.getByRole('dialog', { name: /Open hull/ });
  const shelf = hold.getByRole('region', { name: 'Onboard warehouses' });
  await shelf.getByRole('button', { name: /Stored/ }).click();
  await shot(page, 'crb-05-hold');
  await hold.getByRole('button', { name: 'Load vehicle' }).click();
  await expect.poll(async () => (await ark()).crusader!.vehicles.length).toBe(0);
  await hold.getByRole('button', { name: /Aboard/ }).click();
  await hold.getByRole('button', { name: 'Unload vehicle' }).click();
  await expect.poll(async () => (await ark()).crusader!.vehicles.length).toBe(1);
  await shot(page, 'crb-06-hold-returned');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // --- Direct requests: what stays refused, and a stranger ----------------
  const order = (path: string, data: object, from = page) => from.request.post(`/api/ships/${crusaderId}${path}`, { data });
  const colonizer = await order('/fabricate', { itemKey: 'colonizer' });
  expect([colonizer.status(), (await colonizer.json()).message]).toEqual([409, 'Colonizers are built at a planetary spaceport.']);
  const second = await order('/build-ship', { category: 'combat', size: 'l', name: 'Second Ark', engine: 'cold' });
  expect(second.status()).toBe(409);
  const guest = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const stranger = await guest.newPage();
  await registerSovereign(stranger, `e2e-crb-guest-${runId}@test.local`, 'Stranger');
  for (const [path, data] of [
    ['/probes', { level: 1 }], ['/units', { unit: 'tank_ground', level: 1 }], ['/fabricate', { itemKey: 'plan_depot' }],
  ] as const) expect((await order(path, data, stranger)).status(), path).toBe(403);
  expect((await ark()).crusader!.probes.built).toBe(0);
  await guest.close();

  // --- Five probes a day, from the stores of the ship ---------------------
  await openShip(page, crusaderId, 'Ark Royal');
  await openTab(panel, 'Systems');
  const rack = desk.locator('.probe-rack');
  await rack.getByRole('button', { name: 'Probe level 1' }).click();
  for (let n = 1; n <= PROBE.startsPerDay.crusader; n++) {
    await rack.getByRole('button', { name: 'Build probe' }).click();
    await confirmSpend(page);
    await expect.poll(async () => (await ark()).crusader!.probes.built).toBe(n);
    await expect(rack).toContainText(`${PROBE.startsPerDay.crusader - n} / ${PROBE.startsPerDay.crusader}`);
    if (n === 1) {
      await expect(rack).toContainText('1 beside the ship');
      await rack.scrollIntoViewIfNeeded();
      await shot(page, 'crb-07-probe-born');
    }
  }
  await expect(rack.getByRole('button', { name: 'Build probe' })).toBeDisabled();
  await shot(page, 'crb-08-probe-limit');
  expect((await order('/probes', { level: 1 })).status()).toBe(409);
  const born = (await fleet(page)).filter((s) => s.hullCategory === 'probe');
  expect(born).toHaveLength(PROBE.startsPerDay.crusader);
  const { x, y } = await ark();
  for (const probe of born) expect([probe.x, probe.y, probe.status, probe.followShipId]).toEqual([x, y, 'idle', null]);
  await rack.getByRole('button', { name: 'Send probe' }).click();
  await shot(page, 'crb-09-probe-course');
  await page.keyboard.press('Escape');

  // --- The same desk on the other screens and in French -------------------
  await page.setViewportSize({ width: 1152, height: 720 });
  for (const lang of ['en', 'fr'] as const) {
    const context = await browser.newContext({ ...phone, baseURL: new URL(page.url()).origin });
    const hand = await context.newPage();
    for (const screen of [hand, page]) {
      const size = screen === hand ? 'phone' : 'small';
      if (screen === hand) {
        await screen.goto('/');
        await screen.getByLabel('E-mail').fill(email);
        await screen.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
        await screen.keyboard.press('Enter');
        await expect(screen.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 45_000 });
      }
      if (lang === 'fr') {
        const press = (at: Locator) => (screen === hand ? at.tap() : at.click());
        await press(screen.getByRole('button', { name: 'Bridge settings' }));
        await press(screen.getByRole('radio', { name: 'Français', exact: true }));
        await screen.keyboard.press('Escape');
      }
      const side = await openShip(screen, crusaderId, 'Ark Royal', lang);
      await openTab(side, 'Systems');
      const view = colony(side);
      for (const [name, part] of [
        ['plans', view.locator('select').first()],
        ['vehicles', view.getByRole('button', { name: lang === 'fr' ? 'Construire le véhicule' : 'Build vehicle' })],
        ['probes', view.locator('.probe-rack .probe-cost')],
      ] as const) {
        if (name === 'plans') await drawn(view);
        await part.scrollIntoViewIfNeeded();
        await shot(screen, `crb-10-${name}-${size}-${lang}`);
      }
      expect(await view.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    }
    await context.close();
  }
  expect(errors).toEqual([]);
});
