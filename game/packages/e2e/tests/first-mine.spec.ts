/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §§6.0, 17 | docs/DESIGN_SYSTEM_APP.md §14.79 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/**
 * A young colony spends its ore from the bridge. The notice appears only when
 * an order would eat into the ore of the first mine, and never stops the order.
 * The test endpoint only tops up the ore, so that the bill ends on an exact
 * figure. Every order comes from the interface.
 */
import { expect, test, type Page } from '@playwright/test';
import { confirmSpend, confirmUnlock } from '../proof/confirmUnlock';
import { BUILDINGS, probeBuildCost, TECH_NODES, term } from '@atg/shared';
import { boardHelpers, openCard, pickEmailByDna, registerSovereign, revealCard, selectFleetShip, shot } from './lib.js';
import { payWith } from '../proof/podBoard';
import { openTab } from '../proof/shipTabs.js';
import { openBlock } from './panelBlocks';

const MINE_T = BUILDINGS.mine!.placementCost.ore!;
const NOTES = 'first-mine-notice';
const run = Date.now().toString(36);

async function ore(page: Page, planetId: string): Promise<number> {
  const world = (await page.request.get('/api/planets/' + planetId).then((r) => r.json())) as {
    stock: Record<string, { amount: number }>;
  };
  return world.stock.ore?.amount ?? 0;
}

/** Tops the ore up to an exact figure, above any starting stock (100 to 130 T by world). */
async function topUp(page: Page, planetId: string, target: number) {
  const tons = target - (await ore(page, planetId));
  expect(tons, 'The starting stock must stay under the target').toBeGreaterThan(0);
  const r = await page.request.post('/api/test/grant', { data: { planetId, resource: 'ore', tons } });
  expect(r.ok(), await r.text()).toBe(true);
}

/** Works take their ore as they go: the bill is whole once they are finished. */
const settled = (page: Page, planetId: string, left: number) =>
  expect.poll(() => ore(page, planetId), { timeout: 60_000 }).toBeCloseTo(left, 3);

const RECIPES = /Choose what this industry will mint/;

/** Orders on a tile from the keyboard, as its map target allows. */
const pressTile = (page: Page, index: number) =>
  page.getByRole('button', { name: new RegExp(`^Tile ${index + 1} — `) }).press('Enter');

const rail = (page: Page) => page.getByRole('navigation', { name: 'Main' });

async function landOnStarter(page: Page) {
  await rail(page).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
}

test('spending the ore of the first mine is announced and stays possible', async ({ page }) => {
  test.setTimeout(240_000);
  const studies = ['market', 'residential', 'workshop'] as const;
  const email = pickEmailByDna(
    'e2e-first-mine-' + run,
    (dna) => [...studies, 'waterworks' as const].every((key) => dna.available.has(key)),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Prospector');

  // The bill of the opening leaves 15 T: enough for the mine, short of
  // the mine plus any other order.
  const depots = 3;
  const bill =
    studies.reduce((sum, key) => sum + TECH_NODES[key].unlockCost.ore!, 0) +
    BUILDINGS.telescope!.placementCost.ore! +
    BUILDINGS.probe_pad!.placementCost.ore! +
    depots * BUILDINGS.depot!.placementCost.ore!;
  const left = MINE_T + 7;
  await topUp(page, planetId, bill + left);
  await landOnStarter(page);

  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  const openTree = () => page.getByRole('button', { name: /Technology DNA/ }).click();
  const pick = (key: string) =>
    tree.getByRole('button', { name: new RegExp('^' + term('en', key) + ', tier', 'i') }).click();

  // 1. Research, with ore to spare: no notice.
  await openTree();
  for (const key of studies) {
    await pick(key);
    await expect(tree.getByRole('button', { name: 'Unlock', exact: true })).toBeEnabled();
    await expect(tree.getByTestId(NOTES)).toHaveCount(0);
    await tree.getByRole('button', { name: 'Unlock', exact: true }).click();
    await confirmUnlock(page);
    await expect(tree.getByRole('button', { name: 'Technology unlocked' })).toBeVisible();
  }
  const closeTree = () => tree.getByRole('button', { name: 'Close technology constellation' }).click();
  await closeTree();
  await expect(tree).toHaveCount(0);

  // 2. Construction down to the last ore.
  const board = await boardHelpers(page, planetId);
  const card = (name: RegExp) => board.hand.getByRole('article').filter({ hasText: name }).first();
  const depotCount = async () => {
    const d = (await page.request.get('/api/planets/' + planetId).then((r) => r.json())) as {
      buildings: { key: string }[];
    };
    return d.buildings.filter((b) => b.key === 'depot').length;
  };
  const placeDepot = async (tile: number) => {
    const before = await depotCount();
    await openCard(card(/^depot/));
    await card(/^depot/).getByRole('button', { name: 'Place' }).click();
    await pressTile(page, tile);
    await confirmSpend(page);
    await expect.poll(depotCount).toBe(before + 1);
  };
  await board.placeCard('telescope', board.tilePx(0));
  await revealCard(card(/^probe pad/));
  await card(/^probe pad/).getByRole('button', { name: 'Place' }).click();
  await confirmSpend(page);
  await expect.poll(() => board.hasBuilding('probe_pad')).toBe(true);
  for (let i = 1; i <= depots; i++) await placeDepot(i);
  await settled(page, planetId, left);

  // 3. The next order would leave less than the mine costs.
  const depot = card(/^depot/);
  const leaves = left - BUILDINGS.depot!.placementCost.ore!;
  const sentence = `Leaves ${leaves} T of ore. The first ore mine costs ${MINE_T} T and would have to wait.`;
  for (const [width, height] of [[1440, 900], [1280, 800], [1152, 720]] as const) {
    await page.setViewportSize({ width, height });
    await revealCard(depot);
    await expect(depot.getByRole('note')).toHaveText(sentence);
    await expect(depot.getByRole('button', { name: 'Place' })).toBeEnabled();
    await shot(page, `first-mine-01-card-${width}`);
    const [note, button, frame] = await Promise.all([
      depot.getByRole('note').boundingBox(),
      depot.getByRole('button', { name: 'Place' }).boundingBox(),
      depot.boundingBox(),
    ]);
    // The notice and its button both stay whole, inside the card and the window.
    expect(note!.y + note!.height).toBeLessThanOrEqual(button!.y + 0.5);
    expect(button!.y + button!.height).toBeLessThanOrEqual(Math.min(height, frame!.y + frame!.height) + 0.5);
    expect(note!.x).toBeGreaterThanOrEqual(frame!.x);
    expect(note!.x + note!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 0.5);
  }

  // Research says the same, in the same words.
  await page.mouse.move(2, 2);
  await openTree();
  await pick('waterworks');
  await expect(tree.getByRole('note')).toHaveText(
    `Leaves ${left - TECH_NODES.waterworks.unlockCost.ore!} T of ore. The first ore mine costs ${MINE_T} T and would have to wait.`,
  );
  await expect(tree.getByRole('button', { name: 'Unlock', exact: true })).toBeEnabled();
  await expect(tree.getByRole('button', { name: 'Unlock', exact: true })).toHaveAccessibleDescription(/first ore mine/);
  await shot(page, 'first-mine-02-research-1152');
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, 'first-mine-02-research-1440');
  await closeTree();

  // 4. The ore mine itself is never a warning. Another mine is.
  const mine = card(/^mine/);
  const chooseRecipe = async (name: RegExp) => {
    await revealCard(mine);
    await mine.getByRole('button', { name: 'Place' }).click();
    await page.getByRole('dialog', { name: RECIPES }).getByRole('button', { name }).first().click();
    await revealCard(mine);
  };
  await revealCard(mine);
  await expect(mine.getByRole('note')).toHaveCount(0);
  await chooseRecipe(/Extract carbon/);
  await expect(mine.getByRole('note')).toContainText(`Leaves ${left - MINE_T} T of ore.`);
  await shot(page, 'first-mine-03-carbon-mine');
  await mine.getByRole('button', { name: 'Place' }).click(); // Lets the card go.
  await expect(mine).toHaveAttribute('data-selected', 'false');
  await chooseRecipe(/Extract ore/);
  await expect(mine).toHaveAttribute('data-selected', 'true');
  await expect(mine.getByRole('note')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // 5. The same click still orders. No dialog, no refusal.
  await placeDepot(depots + 1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await settled(page, planetId, leaves);
});

test('an ore mine under way leaves the notice nothing to say', async ({ page }) => {
  test.setTimeout(240_000);
  const studies = ['market', 'residential', 'workshop'] as const;
  const email = pickEmailByDna(
    'e2e-first-mine-placed-' + run,
    (dna) => studies.every((key) => dna.available.has(key)),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Overseer');
  const depotT = BUILDINGS.depot!.placementCost.ore!;
  const left = MINE_T + depotT + 2;
  const depots = 6;
  // Setup only: real orders bring the ore down and leave free tiles.
  await topUp(page, planetId,
    studies.reduce((sum, key) => sum + TECH_NODES[key].unlockCost.ore!, 0) + depots * depotT + left);
  for (const node of studies) {
    const r = await page.request.post(`/api/planets/${planetId}/unlock`, { data: { node } });
    expect(r.ok(), await r.text()).toBe(true);
  }
  for (let tileIndex = 0; tileIndex < depots; tileIndex++) {
    const r = await page.request.post(`/api/planets/${planetId}/build`, {
      data: { building: 'depot', tileIndex, recipe: null },
    });
    expect(r.ok(), await r.text()).toBe(true);
  }
  await landOnStarter(page);
  const hand = page.getByRole('region', { name: 'Construction cards' });
  const mine = hand.getByRole('article').filter({ hasText: /^mine/ }).first();
  await revealCard(mine);
  await mine.getByRole('button', { name: 'Place' }).click();
  await page.getByRole('dialog', { name: RECIPES }).getByRole('button', { name: /Extract ore/ }).click();
  await pressTile(page, depots);
  await confirmSpend(page);
  await expect.poll(async () => {
    const world = (await page.request.get('/api/planets/' + planetId).then((r) => r.json())) as { buildings: { recipe: string | null }[] };
    return world.buildings.some((b) => b.recipe === 'extract:ore');
  }).toBe(true);
  // The next depot leaves 2 T. Without the mine under way, it would be announced.
  const depot = hand.getByRole('article').filter({ hasText: /^depot/ }).first();
  await openCard(depot);
  await expect(depot.getByRole('button', { name: 'Place' })).toBeEnabled();
  await expect(depot.getByRole('note')).toHaveCount(0);
  await shot(page, 'first-mine-04-mine-under-way');
});

test('panels away from the surface name the world, and a cargo bound for it lifts the notice', async ({ page }) => {
  test.setTimeout(240_000);
  const studies = ['market', 'residential', 'workshop'] as const;
  const email = pickEmailByDna(
    'e2e-first-mine-far-' + run,
    (dna) => studies.every((key) => dna.available.has(key)),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Quartermaster');
  const url = '/api/planets/' + planetId;
  const world = (await page.request.get(url).then((r) => r.json())) as { name: string };
  const post = async (path: string, data: object) => {
    const r = await page.request.post(path, { data });
    expect(r.ok(), path + ' · ' + (await r.text())).toBe(true);
  };

  // Setup only: real orders bring the ore just above the cost of the mine.
  // The small hold of the hauler then decides which side it falls.
  const left = MINE_T + 2;
  const load = 3;
  const depots = 6;
  const depotT = BUILDINGS.depot!.placementCost.ore!;
  await topUp(page, planetId,
    studies.reduce((sum, key) => sum + TECH_NODES[key].unlockCost.ore!, 0) + depots * depotT + left);
  for (const node of studies) await post(url + '/unlock', { node });
  for (let tileIndex = 0; tileIndex < depots; tileIndex++)
    await post(url + '/build', { building: 'depot', tileIndex, recipe: null });
  await settled(page, planetId, left);

  // 1. The exchange, before it loads the hauler.
  await rail(page).getByRole('button', { name: 'Market', exact: true }).click();
  await page.getByRole('button', { name: 'Trading' }).click();
  await page.getByRole('button', { name: 'Move cargo' }).click();
  const box = page.getByRole('dialog');
  await box.getByRole('combobox', { name: 'Cargo' }).selectOption('ore');
  await box.getByRole('spinbutton').fill(String(load));
  await box.getByRole('button', { name: 'Review transfer' }).click();
  await expect(box.getByRole('note')).toHaveText(
    `Loading leaves ${left - load} T of ore on ${world.name}. The first ore mine costs ${MINE_T} T and would have to wait.`,
  );
  await expect(box.getByRole('button', { name: 'Load cargo' })).toBeEnabled();
  await shot(page, 'first-mine-05-exchange-1440');
  await page.setViewportSize({ width: 1152, height: 720 });
  await shot(page, 'first-mine-05-exchange-1152');
  await page.setViewportSize({ width: 1440, height: 900 });
  await box.getByRole('button', { name: 'Back to terms' }).click();
  await box.getByRole('button', { name: 'Close' }).click();

  // 2. The helm, from the galaxy chart: same figure, then the same click loads.
  await rail(page).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible({ timeout: 30_000 });
  await selectFleetShip(page, (ship) => ship.name === 'First hauler');
  const hold = page.getByRole('region', { name: 'Cargo hold' });
  await openTab(page, 'Hold');
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill(String(load));
  await expect(hold.getByRole('note')).toContainText(`Loading leaves ${left - load} T of ore on ${world.name}.`);
  await hold.getByRole('note').scrollIntoViewIfNeeded();
  await shot(page, 'first-mine-06-helm');
  await hold.getByLabel('Tons').fill('1');
  await expect(hold.getByRole('note')).toHaveCount(0);
  await hold.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(hold.getByText(/ore · 1\.0 T/)).toBeVisible();

  // 3. That ore waits at the dock of the colony: it counts as bound for it.
  await topUp(page, planetId, depotT + 2);
  await landOnStarter(page);
  const board = await boardHelpers(page, planetId);
  const depot = board.hand.getByRole('article').filter({ hasText: /^depot/ }).first();
  await revealCard(depot);
  await expect(depot.getByRole('button', { name: 'Place' })).toBeEnabled();
  await page.waitForResponse('**/api/fleet');
  await expect(depot.getByRole('note')).toHaveCount(0);
  await shot(page, 'first-mine-07-cargo-bound');

  // 4. A recruitment pod paid in ore. The account is aged by the test endpoint.
  await post('/api/test/age-account', { days: 46 });
  await rail(page).getByRole('button', { name: 'Galaxy' }).click();
  await selectFleetShip(page, (ship) => ship.name === 'First hauler');
  await openTab(page, 'Hold');
  await hold.getByLabel('Resource').selectOption('ore');
  await hold.getByLabel('Tons').fill('1');
  await hold.getByRole('button', { name: 'Unload', exact: true }).click();
  await expect.poll(() => ore(page, planetId)).toBeCloseTo(depotT + 3, 3);
  await rail(page).getByRole('button', { name: 'Market', exact: true }).click();
  await expect(async () => {
    await page.getByRole('button', { name: 'Census', exact: true }).click();
    await page.getByRole('button', { name: 'Recruitment', exact: true }).click();
    await expect(page.getByRole('radiogroup', { name: 'Pay with' })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 40_000 });
  await payWith(page, 'ore');
  const { prices } = (await page.request.get('/api/pods/prices').then((r) => r.json())) as {
    prices: Record<string, number>;
  };
  await topUp(page, planetId, Math.max(depotT + 3, prices.ore!) + 3);
  const after = Math.max(depotT + 3, prices.ore!) + 3 - prices.ore!;
  if (after < MINE_T) {
    await expect(page.getByTestId(NOTES)).toContainText(`of ore on ${world.name}.`, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Open a pod/ })).toBeEnabled();
  }
  await shot(page, 'first-mine-08-pod');
});

test('the building panel, the infrastructure row and the probe rack say the same', async ({ page }) => {
  test.setTimeout(240_000);
  const depotT = BUILDINGS.depot!.placementCost.ore!;
  const upgrade = BUILDINGS.depot!.levelUpCost[0]!;
  const padUpgradeT = BUILDINGS.probe_pad!.levelUpCost[0]!.ore!;
  const left = upgrade.ore! + 1;
  const studies = ['market', 'residential', 'workshop'] as const;
  const email = pickEmailByDna(
    'e2e-first-mine-panel-' + run,
    (dna) => studies.every((key) => dna.available.has(key)),
    0,
  );
  const planetId = await registerSovereign(page, email, 'Foreman');
  const url = '/api/planets/' + planetId;
  const post = async (path: string, data: object) => {
    const r = await page.request.post(path, { data });
    expect(r.ok(), path + ' · ' + (await r.text())).toBe(true);
  };

  // Setup only: real orders bring the ore down to the cost of one level-up.
  const depots = 9;
  await topUp(page, planetId,
    studies.reduce((sum, key) => sum + TECH_NODES[key].unlockCost.ore!, 0) +
      BUILDINGS.probe_pad!.placementCost.ore! + depots * depotT + left);
  for (const node of studies) await post(url + '/unlock', { node });
  await post('/api/test/grant', { planetId, resource: 'steel_l', tons: upgrade.steel_l! });
  await post(url + '/build', { building: 'probe_pad', tileIndex: null, recipe: null });
  for (let tileIndex = 0; tileIndex < depots; tileIndex++)
    await post(url + '/build', { building: 'depot', tileIndex, recipe: null });
  await expect
    .poll(async () => {
      const d = (await page.request.get(url).then((r) => r.json())) as { buildings: { status: string }[] };
      return d.buildings.every((b) => b.status === 'active');
    }, { timeout: 60_000 })
    .toBe(true);
  await settled(page, planetId, left);

  // 1. Infrastructure without a tile.
  await landOnStarter(page);
  const text = (leaves: number) =>
    `Leaves ${leaves} T of ore. The first ore mine costs ${MINE_T} T and would have to wait.`;
  const row = page.getByRole('button', { name: 'Level up probe pad' });
  await row.scrollIntoViewIfNeeded();
  await expect(row).toHaveAccessibleDescription(text(left - padUpgradeT));
  await shot(page, 'first-mine-09-infrastructure');

  // 2. The panel of a building. The same click starts the work.
  const board = await boardHelpers(page, planetId);
  await board.openPanel(board.tilePx(0), /^depot · L1$/i);
  const upgradeButton = board.panel.getByRole('button', { name: 'Level up → L2' });
  await openBlock(board.panel, 'change');
  await expect(upgradeButton).toHaveAccessibleDescription(text(left - upgrade.ore!));
  for (const [width, height] of [[1440, 900], [1152, 720]] as const) {
    await page.setViewportSize({ width, height });
    await upgradeButton.scrollIntoViewIfNeeded();
    await shot(page, `first-mine-10-building-${width}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await upgradeButton.click();
  await confirmSpend(page);
  await settled(page, planetId, left - upgrade.ore!);

  // 3. The probe rack, from the galaxy chart.
  const probeT = probeBuildCost(1).ore!;
  await topUp(page, planetId, probeT + 2);
  await rail(page).getByRole('button', { name: 'Galaxy' }).click();
  await page.getByLabel('Galaxy contact index').selectOption(`body:${planetId}`);
  const note = page.getByTestId(NOTES);
  await expect(note).toContainText('Leaves 2 T of ore.', { timeout: 15_000 });
  await note.scrollIntoViewIfNeeded();
  await shot(page, 'first-mine-11-probe-rack');
});
