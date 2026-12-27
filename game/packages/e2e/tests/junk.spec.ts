/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import {evalJunkAmount} from '@atg/shared'
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies This test file verifies: docs/BACKLOG.md §P3 “Junk fields” and “Salvage claims”; docs/GAME_BOOK.md §6/§22; docs/DESIGN_GUIDE.md §8.8/§10.4. */
/**
 * E2E — champs de junk (GB §22, DG §10.4) : collecteur monté à l'atelier
 * L2 (vraies commandes), fret chargé, vol dans le VIDE (> 50 pc des
 * starters), LARGAGE — le champ naît dans la cellule, la ligne de champ
 * et l'usure de présence s'affichent ; puis COLLECTE (scoop) — le junk
 * embarque en soute (tier salvage), le champ se dissipe, l'usure cesse.
 * Effets backend vérifiés à chaque pas.
 */
import { expect, test } from '@playwright/test';
import { boardHelpers, installRigViaPipeline, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';

const runId = Date.now().toString(36);

test('junk : larguer crée le champ, collecter le résorbe', async ({ page }) => {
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

  // 3. Vol dans le VIDE à 60 pc du starter (hors zone protégée).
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

  // 4. LARGAGE de 2 T via l'UI : champ né, ligne + usure visibles.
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
  const {timeScale}=await page.request.get('/api/me').then(r=>r.json())
  const beforeDump=Date.now()
  await haulerPanel.getByRole('button', { name: 'Dump' }).click();
  await confirmSpend(page);
  const afterDump=Date.now()
  await expect(page.getByRole('status')).toContainText(
    'Cargo jettisoned — a junk field spreads here.',
  );
  const debris=haulerPanel.getByText(/Junk field here/)
  await openTab(haulerPanel, 'Systems');
  await expect(debris).toBeVisible({timeout:15000})
  const [amount,rate]=((await debris.innerText()).match(/\d+\.\d+/g)??[]).map(Number)
  expect(amount!).toBeGreaterThanOrEqual(evalJunkAmount(2,beforeDump,Date.now(),timeScale)-.05)
  expect(amount!).toBeLessThanOrEqual(2)
  expect(Math.abs(rate!-amount!/2)).toBeLessThanOrEqual(.076)
  // Two tonnes thin out long before they could take this hull. The gauge
  // follows the field instead of keeping the rate of the first instant.
  const wear=haulerPanel.getByText(/-[01]\.\d\d HP\/day · Debris is wearing this hull/)
  await openTab(haulerPanel, 'Flight');
  await expect(wear).toBeVisible()
  const gauge=async()=>Number((await wear.innerText()).match(/-(\d\.\d\d)/)![1])
  const first=await gauge()
  expect(first).toBeLessThanOrEqual(1)
  await expect.poll(gauge,{timeout:20_000}).toBeLessThan(first)
  await shot(page, 'jk-01-field-born-hazard');

  // 5. COLLECTE : le junk embarque, le champ se dissipe, l'usure cesse.
  const beforeScoop=Date.now()
  // O2.31. The load is announced beside the order.
  await openTab(page, 'Systems');
  await expect(haulerPanel.locator('#junk-intake')).toHaveText(/^Loads \d(\.\d+)? T\.$/);
  await haulerPanel.getByRole('button', { name: 'Collect junk' }).click();
  const afterScoop=Date.now()
  await expect(page.getByRole('status')).toContainText(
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
  expect(h.cargo.junk).toBeGreaterThanOrEqual(evalJunkAmount(2,beforeDump,afterScoop,timeScale)-1e-6)
  expect(h.cargo.junk).toBeLessThanOrEqual(evalJunkAmount(2,afterDump,beforeScoop,timeScale)+1e-6)
  expect(h.hull.wearPerDay).toBe(0);
  const gal = (await page.request.get('/api/galaxy').then((r) => r.json())) as {
    junkFields: { x: number }[];
  };
  expect(gal.junkFields.some((f) => Math.abs(f.x - (home.x + 60)) < 1)).toBe(
    false,
  );
  await shot(page, 'jk-02-collected-clean');
});
