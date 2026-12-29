/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O6-22 | docs/OVERHAUL.md §O6.22 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P4 “Markets” and “Cells-star routing”; docs/GAME_BOOK.md §13; docs/DESIGN_GUIDE.md §11.2. */
/**
 * E2E — routage cells-étoile & nudge triade (GB §13, DG §11.2) : deux
 * pools ore/cells + cells/water SANS pool direct ore/water ; le nudge
 * triade (aucune paire FOOD au télescope) est VISIBLE sur le panneau
 * marché ; le formulaire « Route swap » exécute ore→water via cells
 * (double frais annoncé en notice) ; seeder une paire food/cells éteint
 * le nudge. État vérifié par l'API (soute, notice avec « via »).
 */
import { term } from '@atg/shared';
import { expect, test } from '@playwright/test';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('route ore→water via cells (double frais) + nudge triade', async ({
  page,
}) => {
  test.setTimeout(420_000);

  const email = pickEmailByDna(
    `e2e-route-${runId}`,
    (av) => av.available.has('market') && (av.maxLevel.get('market') ?? 0) >= 2,
    0,
  );
  const planetId = await registerSovereign(page, email, 'Routara', 'Mercantile');
  for (const [resource, tons] of [
    ['ore', 300],
    ['carbon', 60],
    ['fuel_cells', 130],
    ['water', 55],
    ['food_1', 25],
  ] as const) {
    const g = await page.request.post('/api/test/grant', {
      data: { planetId, resource, tons },
    });
    expect(g.ok()).toBe(true);
  }

  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'market']) {
    await board.unlockCard(key);
  }
  await board.placeCard('market', board.tilePx(0));
  // Depot posé : +200 T de cap — le roll de TAILLE du starter varie et un
  // S (800 T de franchise) sur-doté refuserait les swaps à entrée nette.
  await board.placeCard('depot', board.tilePx(1));
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string }[];
        };
        return d.buildings.find((b) => b.key === 'market')?.status;
      },
      { timeout: 60_000 },
    )
    .toBe('active');
  await board.openPanel(board.tilePx(0), /market · L1/);
  await openBlock(board.panel, 'change');
  await board.panel.getByRole('button', { name: 'Level up → L2' }).click();
  await confirmSpend(page);
  await expect
    .poll(
      async () => {
        const d = (await page.request
          .get(`/api/planets/${planetId}`)
          .then((r) => r.json())) as {
          buildings: { key: string; status: string; level: number }[];
        };
        const mkt = d.buildings.find((b) => b.key === 'market');
        return `${mkt?.level}:${mkt?.status}`;
      },
      { timeout: 60_000 },
    )
    .toBe('2:active');

  // Étoile-cellules : ore/cells puis cells/water — jamais d'ore/water.
  await board.openPanel(board.tilePx(0), /market · L2/);
  const amm = await openBlock(board.panel, 'pool');
  await expect(amm.getByTestId('triad-nudge')).toBeVisible();
  for (const [x, y, dx, dy] of [
    ['ore', 'fuel_cells', '60', '40'],
    ['fuel_cells', 'water', '40', '40'],
  ] as const) {
    await amm.getByLabel('First good').selectOption(x);
    await amm.getByLabel('Second good').selectOption(y);
    await amm.getByLabel('First deposit (T)').fill(dx);
    await amm.getByLabel('Second deposit (T)').fill(dy);
    await amm.getByRole('button', { name: 'Seed pool' }).click();
    await confirmSpend(page);
    await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Pool seeded');
    await expect(
      amm.getByTestId('amm-pool-line').filter({
        hasText: new RegExp(`${term('en', x)}.*${term('en', y)}`, 'i'),
      }),
    ).toBeVisible();
  }
  // Le nudge reste : cells n'est pas de la nourriture.
  await expect(amm.getByTestId('triad-nudge')).toBeVisible();
  await shot(page, 'route-01-pools-nudge');

  // Route ore→water à quai : via cells, DEUX prises de frais.
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  const fleet = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const haulerId = fleet.ships.find((s) => s.name === 'First hauler')!.id;
  const haulerPanel = page.getByRole('complementary', { name: 'First hauler' });
  await expect(async () => {
    await page
      .getByLabel('Galaxy contact index')
      .selectOption(`ship:${haulerId}`);
    await expect(haulerPanel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await openTab(page, 'Hold');
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill('3');
  await hold.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(hold.getByText(/ore · 3\.0 T/)).toBeVisible();

  const offers = page.getByRole('region', { name: 'Market offers' });
  const routeBox = offers.getByText('Route swap (best execution)');
  await openTab(page, 'Trade');
  await expect(routeBox).toBeVisible({ timeout: 10_000 });
  await offers.getByLabel('Give leg', { exact: true }).selectOption('ore');
  await offers.getByLabel('Route to', { exact: true }).selectOption('water');
  await offers.getByLabel('Route T', { exact: true }).fill('3');
  await offers.getByRole('button', { name: 'Route', exact: true }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('via fuel cells');
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('fee charged 2 times');
  await openTab(page, 'Hold');
  await expect(hold.getByText(/water · /)).toBeVisible();
  await shot(page, 'route-02-routed');
  // Vérité backend : l'intermédiaire n'est jamais monté à bord.
  const fleetNow = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; cargo: Record<string, number> }[];
  };
  const cargo = fleetNow.ships.find((s) => s.id === haulerId)!.cargo;
  expect(cargo.fuel_cells).toBeUndefined();
  expect(cargo.ore).toBeUndefined();
  expect(cargo.water).toBeGreaterThan(0);

  // Triade : retirer cells/water, seeder food/cells — le nudge s'éteint.
  await rail
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await board.openPanel(board.tilePx(0), /market · L2/);
  await openBlock(board.panel, 'pool');
  const cellsWater = amm.locator('.panel-pool').filter({ hasText: /fuel cells.*water/i });
  await cellsWater.getByLabel('Share to withdraw (%)').fill('100');
  await cellsWater.getByRole('button', { name: 'Withdraw' }).click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('liquidity updated');
  await amm.getByLabel('First good').selectOption('food_1');
  await amm.getByLabel('Second good').selectOption('fuel_cells');
  await amm.getByLabel('First deposit (T)').fill('20');
  await amm.getByLabel('Second deposit (T)').fill('20');
  await amm.getByRole('button', { name: 'Seed pool' }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Pool seeded');
  await expect(amm.getByTestId('triad-nudge')).not.toBeVisible();
  await shot(page, 'route-03-triad-satisfied');
});
