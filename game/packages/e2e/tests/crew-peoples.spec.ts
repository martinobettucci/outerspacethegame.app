/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.90 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.90 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/**
 * A crew draws what its people need. The Forged pilot of a first hauler lives
 * on coolant and fuel cells, cannot leave port without them even by a direct
 * request, and goes on standby when they run out in flight.
 * The Vess pilot eats cultured meals first, then any food at its own value.
 */
import { expect, test, type Page } from '@playwright/test';
import type { People, SupplyKey } from '@atg/shared';
import { pickEmailByPilot, registerSovereign, selectFleetShip, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';

const run = Date.now().toString(36);

async function firstHauler(page: Page, people: People, name: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const planetId = await registerSovereign(page, pickEmailByPilot(`e2e-${people}-${run}`, people), name);
  const ship = await selectFleetShip(page, (hull) => hull.name === 'First hauler');
  const panel = page.getByRole('complementary', { name: 'First hauler' });
  const life = panel.getByRole('region', { name: 'Crew survival' });
  const read = async () => {
    const { ships } = await (await page.request.get('/api/fleet')).json() as {
      ships: { id: string; x: number; y: number; status: string; survival: Record<SupplyKey, number> & { standby: boolean } }[];
    };
    return ships.find((hull) => hull.id === ship.id)!;
  };
  return {
    errors, panel, life, read, id: ship.id,
    photo: async (name: string) => {
      await life.getByRole('list').scrollIntoViewIfNeeded();
      await shot(page, name);
    },
    row: (supply: 'food' | SupplyKey) => life.locator(`[data-supply="${supply}"]`),
    stock: async (stores: Partial<Record<SupplyKey, number>>) => {
      const answer = await page.request.post('/api/test/ship-survival', { data: { shipId: ship.id, stores } });
      expect(answer.ok()).toBe(true);
    },
    grant: async (resource: string, tons: number) => {
      const answer = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
      expect(answer.ok()).toBe(true);
    },
  };
}

test('a Forged pilot without cells holds the hull in port until its reserve is filled', async ({ page }) => {
  test.setTimeout(300_000);
  const hull = await firstHauler(page, 'forged', 'Anvil');
  await openTab(hull.panel, 'Flight');
  // The crew key counts the people aboard; this block says who they are.
  await expect(hull.panel.getByRole('button', { name: /Crew manifest 1\// })).toBeVisible();
  await expect(hull.life).toContainText('Forged × 1');
  await expect(hull.row('water')).toContainText('60 kg');
  await expect(hull.row('cells')).toContainText('50 kg');
  await expect(hull.row('cells')).toContainText('200 d');
  await expect(hull.row('food')).toHaveCount(0);
  await expect(hull.row('oxygen')).toHaveCount(0);
  await expect(hull.life).toContainText('First loss: the Forged go on standby');
  await hull.photo('cp-01-forged-stocked');

  await hull.stock({ cells: 0 });
  // The port still feeds this pilot, who is awake. The empty reserve only keeps the ship here.
  await expect(hull.life).toContainText('Not ready to leave · no fuel cells', { timeout: 15_000 });
  await expect(hull.row('cells')).toHaveAttribute('data-empty', 'true');
  expect((await hull.read()).survival.standby).toBe(false);
  await hull.photo('cp-02-forged-unready');

  // The service refuses by itself: this request never saw the screen.
  const { x, y } = await hull.read();
  const refused = await page.request.post(`/api/ships/${hull.id}/move`, { data: { x: x + 120, y } });
  expect(refused.status()).toBeGreaterThanOrEqual(400);
  expect(JSON.stringify(await refused.json())).toContain('would go on standby');
  expect((await hull.read()).status).toBe('docked');

  // Cells in the planet's stock do nothing until the captain loads them.
  await hull.grant('fuel_cells', 20);
  await expect(hull.row('cells')).toHaveAttribute('data-empty', 'true');
  await openTab(hull.panel, 'Berth');
  await hull.panel.getByRole('button', { name: 'Provision' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Fuel cells 3.5 kg');
  await openTab(hull.panel, 'Flight');
  await expect(hull.row('cells')).toContainText('3.5 kg', { timeout: 15_000 });
  await expect(hull.life).not.toContainText('Not ready to leave');
  const accepted = await page.request.post(`/api/ships/${hull.id}/move`, { data: { x: x + 120, y } });
  expect(accepted.ok(), await accepted.text()).toBe(true);

  // Out there the pilot lives on the hull alone. Without cells it stops, and the flight goes on.
  await expect(hull.life).toContainText('draining while the crew lives aboard', { timeout: 15_000 });
  await hull.stock({ cells: 0 });
  await expect(hull.life).toContainText('Forged on standby · no fuel cells', { timeout: 15_000 });
  expect((await hull.read()).survival.standby).toBe(true);
  expect((await hull.read()).status).toBe('transit');
  await openTab(hull.panel, 'Flight');
  await hull.photo('cp-05-forged-standby-in-flight');
  expect(hull.errors).toEqual([]);
});

test('a Vess pilot eats cultured meals and lives on any other food at its value', async ({ page }) => {
  test.setTimeout(300_000);
  const hull = await firstHauler(page, 'vess', 'Tidal');
  await openTab(hull.panel, 'Flight');
  await expect(hull.life).toContainText('Vess × 1');
  await expect(hull.row('food')).toContainText('Cultured meals 160 kg');
  await expect(hull.row('food')).toContainText('200 d');
  await expect(hull.row('cells')).toHaveCount(0);
  await hull.photo('cp-03-vess-stocked');

  // 8 kg of staple rations are 6 kg of real meals, 8 kg of preserved food are 4: 12.5 days of 0.8 kg.
  await hull.stock({ food_3: 0, food_1: 0.008, food_2: 0.008 });
  await expect(hull.row('food')).toContainText('Staple rations 8 kg', { timeout: 15_000 });
  await expect(hull.row('food')).toContainText('Preserved food 8 kg');
  await expect(hull.row('food')).toContainText('12 d');
  await expect(hull.life).not.toContainText(/silicon/i);
  await hull.photo('cp-04-vess-other-foods');

  // Nothing left to eat keeps the ship here. The service says so to a direct request too.
  await hull.stock({ food_1: 0, food_2: 0 });
  await expect(hull.life).toContainText('Not ready to leave', { timeout: 15_000 });
  await expect(hull.row('food')).toHaveAttribute('data-empty', 'true');
  const { x, y } = await hull.read();
  const refused = await page.request.post(`/api/ships/${hull.id}/move`, { data: { x: x + 120, y } });
  expect(refused.status()).toBeGreaterThanOrEqual(400);
  expect(JSON.stringify(await refused.json())).toContain('The crew has no food aboard');
  expect(hull.errors).toEqual([]);
});
