/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { evalJunkAmount, JUNK_CELL_PC, junkWearHpPerDay } from '@atg/shared'
import { createPool } from '../../server/src/db/pool.js'
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/**
 * E2E, junk fields (GB §22, DG §10.4). A real collector and a real load of ore
 * leave for deep space. The ore thrown out leaves nothing behind. Only battles
 * leave debris, so the field of this test is laid in its own database: the
 * tonnage and the slow wear show, then the scoop takes the field aboard and
 * the wear stops. Every step is checked on the server too.
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, installRigViaPipeline, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);

test('jettisoned ore leaves nothing, and the collector clears a field', async ({ page }) => {
  test.skip(!ownDatabase, 'The field of this test needs its own local atg_dev_e2e_* database.');
  test.setTimeout(420_000);

  const email = pickEmailByDna(
    `e2e-jk-${runId}`,
    (av) =>
      av.available.has('mine') &&
      av.available.has('workshop') &&
      (av.maxLevel.get('workshop') ?? 0) >= 2,
    0,
  );
  const planetId = await registerSovereign(page, email, 'Scrapmaster');
  for (const [resource, tons] of [
    ['ore', 300],
    ['silicon', 60],
    ['steel_l', 60],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  // 1. Workshop L2 actif (unlock → place → level up).
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  await board.unlockCard('mine');
  await board.unlockCard('workshop');
  await board.placeCard('workshop', board.tilePx(0));
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        return d.buildings.find((b) => b.key === 'workshop')?.status ?? '?';
      },
      { timeout: 60_000 },
    )
    .toBe('active');
  await board.openPanel(board.tilePx(0), /workshop · L1/);
  await openBlock(board.panel, 'change');
  await board.panel.getByRole('button', { name: /Level up → L2/ }).click();
  await confirmSpend(page);
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string; level: number }[];
        };
        const w = d.buildings.find((b) => b.key === 'workshop');
        return `${w?.level}-${w?.status}`;
      },
      { timeout: 90_000 },
    )
    .toBe('2-active');

  // 2. Collecteur monté + 3 T d'ore en soute (vraies commandes API).
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet.ships.find((s) => s.name === 'First hauler')!.id;
  // Erratum 2026-07-22 : rig = accessoire du pipeline.
  await installRigViaPipeline(page, planetId, haulerId, 'junk_collector');
  const load = await page.request.post(`/api/ships/${haulerId}/cargo`, {
    data: { resource: 'ore', tons: 3, direction: 'load' },
  });
  expect(load.ok()).toBe(true);

  // 3. Vol dans le VIDE à 60 pc du starter.
  const me = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
    bodies: { id: string; x: number; y: number }[];
  };
  const home = me.bodies.find((b) => b.id === planetId)!;
  const sf = await page.request.post('/api/test/ship-fuel', {
    data: { shipId: haulerId, units: 40 },
  });
  expect(sf.ok()).toBe(true);
  const mv = await page.request.post(`/api/ships/${haulerId}/move`, {
    data: { x: home.x + 60, y: home.y },
  });
  expect(mv.ok()).toBe(true);
  await expect
    .poll(
      async () => {
        const f = (await page.request.get('/api/fleet').then((r) => r.json())) as {
          ships: { id: string; status: string }[];
        };
        return f.ships.find((s) => s.id === haulerId)?.status;
      },
      { timeout: 90_000 },
    )
    .toBe('idle');

  // 4. The ore scatters. No field, no wear.
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await openTab(haulerPanel, 'Hold');
  await haulerPanel.getByLabel('Dump tons').fill('2');
  await haulerPanel.getByRole('button', { name: 'Dump' }).click();
  await confirmSpend(page);
  await expect(page.locator('.galaxy-notice')).toContainText('Cargo jettisoned.');
  await expect(haulerPanel).toContainText(/ore · 1\.0/);
  type Sky = { junkFields: { x: number }[] };
  const here = async () => ((await page.request.get('/api/galaxy').then((r) => r.json())) as Sky)
    .junkFields.some((f) => Math.abs(f.x - (home.x + 60)) < 1);
  expect(await here()).toBe(false);

  // The remains of a battle, 2 T, in the same cell.
  const { timeScale } = await page.request.get('/api/me').then((r) => r.json());
  const spot = { x: home.x + 60, y: home.y };
  const laid = Date.now();
  const pool = createPool();
  try {
    const cell = [Math.floor(spot.x / JUNK_CELL_PC), Math.floor(spot.y / JUNK_CELL_PC)] as const;
    await pool.query('INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of) VALUES($1,$2,$3,$4,2,to_timestamp($5/1000.0))',
      [...cell, (cell[0] + 0.5) * JUNK_CELL_PC, (cell[1] + 0.5) * JUNK_CELL_PC, laid]);
  } finally {
    await pool.end();
  }
  const debris = haulerPanel.getByText(/Junk field here/);
  await openTab(haulerPanel, 'Systems');
  await expect(debris).toBeVisible({ timeout: 45_000 });
  // The slip gives the tonnage and nothing else.
  await expect(debris).toHaveText(/^Junk field here — \d(\.\d+)? T$/);
  const amount = Number(/([\d.]+) T/.exec(await debris.innerText())![1]);
  expect(amount).toBeGreaterThanOrEqual(evalJunkAmount(2, laid, Date.now(), timeScale) - 0.05);
  expect(amount).toBeLessThanOrEqual(2);
  expect(junkWearHpPerDay(2)).toBeLessThan(0.01);
  await shot(page, 'jk-01-field');

  // 5. The scoop takes the field aboard and the wear stops.
  // O2.31. The load is announced beside the order.
  await openTab(page, 'Systems');
  await expect(haulerPanel.locator('#junk-intake')).toHaveText(/^Loads \d(\.\d+)? T\.$/);
  await haulerPanel.getByRole('button', { name: 'Collect junk' }).click();
  const afterScoop=Date.now()
  await expect(page.locator('.galaxy-notice')).toContainText(
    'Scoop complete — junk aboard.',
  );
  await openTab(haulerPanel, 'Hold');
  await expect(haulerPanel.getByText(/junk · [12]\.\d+ T/i)).toBeVisible({timeout:15000})
  await expect(haulerPanel.getByText(/Junk field here/)).toHaveCount(0, {
    timeout: 15_000,
  });
  const after = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: {
      id: string;
      cargo: Record<string, number>;
      hull: { wearPerDay: number };
    }[];
  };
  const h = after.ships.find((s) => s.id === haulerId)!;
  expect(h.cargo.junk).toBeGreaterThanOrEqual(evalJunkAmount(2, laid, afterScoop, timeScale) - 1e-6);
  expect(h.cargo.junk).toBeLessThanOrEqual(2);
  expect(h.hull.wearPerDay).toBe(0);
  expect(await here()).toBe(false);
  await shot(page, 'jk-02-collected-clean');
});
