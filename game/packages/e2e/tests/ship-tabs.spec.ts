/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 */
/** @verifies docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from './clipping';
import { ensurePort, registerSovereign, selectFleetShip, shot } from './lib.js';
import { openTab, shipTab, type ShipTab } from '../proof/shipTabs.js';

const families: ShipTab[] = ['Flight', 'Berth', 'Hold', 'Cabin', 'Trade', 'Systems'];

async function board(page: Page, name: string) {
  await registerSovereign(page, `e2e-tabs-${Date.now().toString(36)}@test.local`, name);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  const hauler = await selectFleetShip(page, (s) => s.name === 'First hauler');
  const ship = page.getByRole('complementary', { name: 'First hauler' });
  await expect(ship.getByRole('tablist')).toBeVisible();
  return { hauler, ship };
}

/** The open family is the only one that can be seen, reached by Tab or read out. */
async function onlyOpen(ship: Locator, name: ShipTab) {
  await expect(shipTab(ship, name)).toHaveAttribute('aria-selected', 'true');
  await expect(ship.getByRole('tab', { selected: true })).toHaveCount(1);
  await expect(ship.getByRole('tabpanel')).toHaveCount(1);
  await expect(ship.getByRole('tabpanel')).toHaveAttribute('data-bank', name);
  for (const other of families.filter((f) => f !== name)) {
    const family = ship.locator('[data-bank="' + other + '"]');
    await expect(family).toBeAttached();
    await expect(family).toBeHidden();
  }
}

test('each tab holds an order, opens by keyboard and keeps what was typed', async ({ page }) => {
  const { hauler, ship } = await board(page, 'Tabkeeper');
  const row = ship.getByRole('tablist', { name: 'Ship instruments' });
  const names = async () => (await row.getByRole('tab').allInnerTexts()).map((t) => t.trim());
  // The market offers of the port load after the ship: wait for a settled row.
  await expect.poll(names).toEqual(['Flight', 'Berth', 'Hold', 'Trade', 'Systems']);
  await onlyOpen(ship, 'Flight');
  for (const name of (await names()) as ShipTab[]) {
    const family = await openTab(ship, name);
    await onlyOpen(ship, name);
    expect(await shipTab(ship, name).getAttribute('aria-controls')).toBe(await family.getAttribute('id'));
    // No tab opens on nothing.
    await expect(family.locator('button:enabled,input:enabled,select:enabled').first()).toBeVisible();
    expect(await ship.evaluate(collectClipping)).toEqual([]);
  }

  // Name, state and launch key belong to the ship, not to a family.
  await expect(ship.getByRole('heading', { name: 'First hauler' })).toBeVisible();
  await expect(ship.locator('.helm-signal')).toContainText('on the ground');
  await expect(ship.getByRole('button', { name: 'Send ship' })).toBeVisible();

  const hold = await openTab(ship, 'Hold');
  const tons = hold.getByRole('spinbutton', { name: 'Tons', exact: true });
  await tons.fill('2.3');
  await openTab(ship, 'Trade');
  await openTab(ship, 'Hold');
  await expect(tons).toHaveValue('2.3');

  await shipTab(ship, 'Hold').focus();
  for (const [key, name] of [
    ['ArrowRight', 'Trade'], ['ArrowRight', 'Systems'], ['ArrowRight', 'Flight'], ['ArrowLeft', 'Systems'],
    ['Home', 'Flight'], ['End', 'Systems'], ['Home', 'Flight'], ['ArrowRight', 'Berth'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(shipTab(ship, name)).toBeFocused();
    await onlyOpen(ship, name);
  }
  // One stop for the whole row. The next stop is inside the open family.
  await page.keyboard.press('Tab');
  const inside = () =>
    page.evaluate(() => document.activeElement?.closest('[data-bank]')?.getAttribute('data-bank') ?? null);
  expect(await inside()).toBe('Berth');
  // Walk to the end of the family. No closed one takes the keyboard on the way.
  for (let i = 0; i < 30 && (await inside()); i++) {
    expect(await inside()).toBe('Berth');
    await page.keyboard.press('Tab');
  }
  await expect(ship.getByRole('button', { name: 'Send ship' })).toBeFocused();

  // The choice goes to the next ship that has the family, and comes back with this one.
  await selectFleetShip(page, (s) => s.hullCategory === 'personal');
  const craft = page.getByRole('complementary').filter({ has: page.locator('.helm-signal') });
  await expect(craft.locator('[data-bank="Berth"]')).toBeVisible();
  await selectFleetShip(page, (s) => s.id === hauler.id);
  await onlyOpen(ship, 'Berth');
  await openTab(ship, 'Systems');
  await selectFleetShip(page, (s) => s.hullCategory === 'personal');
  await expect(craft.locator('[data-bank="Flight"]')).toBeVisible();
  await selectFleetShip(page, (s) => s.id === hauler.id);
  await onlyOpen(ship, 'Systems');
  await shot(page, 'ship-tabs-01-systems');
});

test('a ship with one family has no tab row', async ({ page }) => {
  await board(page, 'Soloist');
  const { ships } = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; hullCategory: string }[];
  };
  const craftId = ships.find((s) => s.hullCategory === 'personal')!.id;
  const { bodies } = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
    bodies: { id: string; bodyType: string; ownerId: string | null }[];
  };
  // Over a world without an owner the craft has nothing but its flight instruments.
  const wild = bodies.find((b) => b.bodyType === 'planet' && !b.ownerId)!;
  const moved = await page.request.post('/api/test/relocate-ship', { data: { shipId: craftId, bodyId: wild.id } });
  expect(moved.ok()).toBe(true);
  await selectFleetShip(page, (s) => s.id === craftId);
  const craft = page.getByRole('complementary').filter({ has: page.locator('.helm-signal') });
  await expect(craft.getByRole('tablist')).toHaveCount(0);
  await expect(craft.getByRole('tabpanel')).toHaveCount(0);
  await expect(craft.getByRole('group', { name: 'Flight instruments' })).toBeVisible();
  await expect(craft.getByRole('button', { name: 'Send ship' })).toBeVisible();
  await shot(page, 'ship-tabs-02-single');
});

test('a closed tab shows a lamp and an order that removes its key keeps the keyboard', async ({ page }) => {
  const { hauler, ship } = await board(page, 'Lamplighter');
  const fuel = async (units: number) => {
    const set = await page.request.post('/api/test/ship-fuel', { data: { shipId: hauler.id, units } });
    expect(set.ok()).toBe(true);
  };
  await fuel(40);
  await expect(ship.locator('[data-lamp]')).toHaveCount(0, { timeout: 20_000 });
  await fuel(5);
  await openTab(ship, 'Berth');
  const flight = shipTab(ship, 'Flight');
  await expect(flight).toHaveAttribute('data-lamp', 'urgent', { timeout: 20_000 });
  await expect(flight).toHaveAttribute('title', 'Flight instruments · Needs attention');
  await expect(flight).toHaveAccessibleDescription('Flight instruments · Needs attention');
  await shot(page, 'ship-tabs-03-urgent');
  await ship.getByRole('button', { name: 'Refuel' }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Tank refueled.');
  await expect(flight).not.toHaveAttribute('data-lamp');

  // A stored hull comes out only into a berth.
  await ensurePort(page, hauler.dockedBodyId!);
  // Storage takes away every order of the berth, with the key that was pressed.
  const store = ship.getByRole('button', { name: 'Warehouse', exact: true });
  await expect(store).toBeEnabled({ timeout: 20_000 });
  await store.press('Enter');
  await expect(ship.locator('.helm-signal')).toContainText('in the warehouse');
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.closest('.helm') !== null && document.activeElement !== document.body))
    .toBe(true);
  // O1.89: the stored hull is retrieved from its Berth tab.
  await openTab(ship, 'Berth');
  await ship.getByRole('button', { name: 'Retrieve', exact: true }).press('Enter');
  const berthTab = shipTab(ship, 'Berth');
  await expect(berthTab).toHaveAttribute('data-lamp', 'active');
  await openTab(ship, 'Flight');
  await expect(berthTab).toHaveAttribute('data-lamp', 'active');
  await shot(page, 'ship-tabs-04-active');
  await expect(berthTab).not.toHaveAttribute('data-lamp', { timeout: 30_000 });
});

test('the French row fits on the smallest supported view', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 720 });
  await board(page, 'Traductrice');
  await page.getByRole('button', { name: 'Bridge settings' }).click();
  await page.getByRole('radio', { name: 'Français', exact: true }).click();
  await page.keyboard.press('Escape');
  const { ships } = (await page.request.get('/api/fleet').then((r) => r.json())) as { ships: { name: string }[] };
  expect(ships.length).toBeGreaterThan(0);
  const vessel = page.getByRole('complementary').filter({ has: page.locator('.helm-signal') });
  const row = vessel.getByRole('tablist', { name: 'Instruments de bord' });
  await expect(row).toBeVisible();
  await expect.poll(() => row.getByRole('tab').allInnerTexts().then((t) => t.map((x) => x.trim()))).toEqual(
    ['Vol', 'Quai', 'Soute', 'Commerce', 'Systèmes'],
  );
  for (const name of ['Berth', 'Hold', 'Trade', 'Systems', 'Flight'] as const) {
    await openTab(vessel, name);
    expect(await vessel.evaluate(collectClipping)).toEqual([]);
  }
  await shot(page, 'ship-tabs-05-fr');
});
