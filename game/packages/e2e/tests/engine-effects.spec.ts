/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/**
 * The yard compares the three engines before the keel is laid, follows its own
 * tooling, and the course review announces the same effect as the server.
 */
import { expect, test } from '@playwright/test';
import { ENGINE_TRAVEL, ENGINE_TYPES, HULLS, type EngineType } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, selectFleetShip } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';

interface ShipReading { id: string; name: string; x: number; y: number; status: string; engineType: EngineType; hullCategory: string }

test('Yard and course review show the engine effects the server applies', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna('engine-effects-' + Date.now(), (av) => av.available.has('shipyard'), 0);
  const planetId = await registerSovereign(page, email, 'Drivesmith', 'Scientific');
  for (const [resource, tons] of Object.entries({ ore: 500, silicon: 80, steel_l: 260, fuel_cells: 80 })) {
    const given = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
    expect(given.ok()).toBe(true);
  }
  const planet = async () => (await (await page.request.get('/api/planets/' + planetId)).json()) as {
    natalEngine: EngineType;
    buildings: { key: string; status: string; recipe: string | null }[];
  };
  const ships = async () =>
    ((await (await page.request.get('/api/fleet')).json()) as { ships: ShipReading[] }).ships;
  const natal = (await planet()).natalEngine;
  expect((await ships()).find((s) => s.hullCategory === 'cargo')!.engineType).toBe(natal);

  await page.getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'spaceport', 'shipyard']) await board.unlockCard(key);
  await board.placeCard('shipyard', board.tilePx(0));
  const state = async () => {
    const yard = (await planet()).buildings.find((b) => b.key === 'shipyard');
    return `${yard?.status}:${yard?.recipe}`;
  };
  await expect.poll(state, { timeout: 90_000 }).toBe('active:null');
  await board.openPanel(board.tilePx(0), /shipyard · L1/);
  const yard = board.panel.getByRole('region', { name: 'Shipyard — lay a keel' });
  const table = yard.getByRole('table', { name: 'Engine comparison for this hull' });
  const row = (type: EngineType) => table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: type }) });
  await yard.getByLabel('Category').selectOption('cargo');
  await yard.getByLabel('Size').selectOption('m');
  for (const type of ENGINE_TYPES) {
    await expect(row(type)).toContainText((HULLS.cargo_m.speedPcPerDay * ENGINE_TRAVEL[type].speed).toFixed(2));
    await expect(row(type)).toContainText((HULLS.cargo_m.burnUPerPc * ENGINE_TRAVEL[type].burn).toFixed(3));
  }
  await expect(row(natal)).toHaveAttribute('aria-current', 'true');
  await expect(row(natal)).toContainText('fitted by this yard');
  // Asking for the engine already fitted would only stop the yard for a day.
  await expect(yard.getByLabel('Retool engines')).toHaveValue(natal);
  await expect(yard.getByRole('button', { name: 'Retool engines' })).toBeDisabled();
  await table.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('yard-natal.png') });

  const other = ENGINE_TYPES.find((type) => type !== natal)!;
  await yard.getByLabel('Retool engines').selectOption(other);
  await yard.getByRole('button', { name: 'Retool engines' }).click();
  await confirmSpend(page);
  await expect.poll(state, { timeout: 60_000 }).toBe(`active:engine_${other}`);
  await board.openPanel(board.tilePx(0), /shipyard · L1/);
  await expect(row(other)).toHaveAttribute('aria-current', 'true');
  await expect(row(natal)).not.toHaveAttribute('aria-current', 'true');

  // The departure quote, the review and the arrival recorded by the server agree.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy', exact: true }).click();
  const hauler = await selectFleetShip(page, (s) => s.hullCategory === 'cargo');
  await page.getByRole('button', { name: 'Send ship', exact: true }).click();
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review.getByText('Engine effect', { exact: true }).locator('+ dd')).toContainText(natal);
  const quoted = parseFloat(await review.getByText('Speed · hold', { exact: true }).locator('+ dd').innerText());
  expect(quoted).toBeCloseTo(HULLS.cargo_s.speedPcPerDay * ENGINE_TRAVEL[natal].speed, 2);
  await page.screenshot({ path: info.outputPath('review.png') });
  const here = (await ships()).find((s) => s.id === hauler.id)!;
  const sent = await page.request.post(`/api/ships/${hauler.id}/move`, {
    data: { x: here.x + 40, y: here.y, from: { x: here.x, y: here.y } },
  });
  expect(sent.ok()).toBe(true);
  const quote = (await sent.json()) as { fuelBurned: number; distancePc: number };
  expect(quote.fuelBurned / quote.distancePc).toBeCloseTo(HULLS.cargo_s.burnUPerPc * ENGINE_TRAVEL[natal].burn, 6);
  expect(errors).toEqual([]);
});
