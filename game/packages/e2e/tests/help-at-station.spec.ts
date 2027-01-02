/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§6/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§6/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 */
/**
 * The `?` beside a control and the Codex button of the Market open the part
 * that explains the control or the tab. Focus and layout are read in a real
 * browser because the unit tests have neither.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { RETOOL_HOURS } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, revealCard, selectFleetShip, shot } from './lib.js';
import { collectClipping } from './clipping.js';
import { codex, expectRound, helpMark, readsPart, visit } from './helpMark.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { blockOf, openBlock } from './panelBlocks';

const runId = Date.now().toString(36);

test('production: every ? opens its part, before and during the stop', async ({ page }) => {
  test.setTimeout(300_000);
  const email = pickEmailByDna(`e2e-help-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Reader', 'Militarist');
  const grant = await page.request.post('/api/test/grant', { data: { planetId, resource: 'ore', tons: 60 } });
  expect(grant.ok()).toBe(true);
  await page.getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  const board = await boardHelpers(page, planetId);
  await board.unlockCard('mine');
  const card = board.hand.getByRole('article').filter({ hasText: /^mine/ }).first();
  await revealCard(card);
  await card.getByRole('button', { name: 'Place' }).click();
  const picker = page.getByRole('dialog');
  // A first choice of recipe stops nothing.
  await expect(picker).toBeVisible();
  await expect(picker.locator('.ls-help-mark')).toHaveCount(0);
  await picker.getByRole('button', { name: /Extract ore/ }).click();
  await expect(async () => {
    if (!(await board.hasBuilding('mine'))) await board.activateTile(board.tilePx(0));
    await confirmSpend(page);
    expect(await board.hasBuilding('mine')).toBe(true);
  }).toPass({ timeout: 40_000 });
  await expect
    .poll(async () => {
      const world = (await page.request.get(`/api/planets/${planetId}`).then((r) => r.json())) as {
        buildings: { key: string; status: string }[];
      };
      return world.buildings.find((b) => b.key === 'mine')?.status;
    }, { timeout: 60_000 })
    .toBe('active');
  await board.openPanel(board.tilePx(0), /mine · L1/);
  const { panel } = board;
  const mark = (name: string, root: Page | Locator = panel) => helpMark(root, name);
  await visit(page, mark('Staff and output'), 'Staff and output');
  await openBlock(panel, 'change');
  await expect(panel.getByRole('button', { name: 'Retool', exact: true })).toBeVisible();
  await mark('Change what a building makes').scrollIntoViewIfNeeded();
  await shot(page, 'help-01-production');
  await visit(page, mark('Change what a building makes'), 'Change what a building makes');

  // Escape closes the manual first and leaves the recipe list open.
  await panel.getByRole('button', { name: 'Retool', exact: true }).click();
  const recipes = page.getByRole('dialog', { name: /^Choose what this industry will mint/ });
  await expect(recipes).toBeVisible();
  await visit(page, mark('Change what a building makes', recipes), 'Change what a building makes');
  await expect(recipes).toBeVisible();
  await recipes.getByRole('button', { name: /Extract carbon/ }).click();
  await confirmSpend(page);
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('production paused until the timer ends');
  await board.openPanel(board.tilePx(0), /mine · L1/);
  await expect(blockOf(panel, 'works').getByRole('timer')).toBeVisible();
  await mark('Change what a building makes').click();
  await readsPart(page, 'Change what a building makes');
  await expect(codex(page).getByText(`normally takes ${RETOOL_HOURS} game hours`)).toBeVisible();
  await shot(page, 'help-02-stop');
  await page.keyboard.press('Escape');

  // The probe rack stands on the chart, beside the owned world.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
  const rack = page.getByRole('region', { name: 'Survey operations' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`body:${planetId}`);
    await expect(rack).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  const probes = mark('Order a probe', rack);
  await visit(page, probes, 'Order a probe');
  await probes.scrollIntoViewIfNeeded();
  await shot(page, 'help-04-probes');
});

test('Market: the Codex opens at the tab in use', async ({ page }) => {
  test.setTimeout(240_000);
  await registerSovereign(page, `e2e-help-market-${runId}@test.local`, 'Broker', 'Mercantile');
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('button', { name: 'Market' }).click();
  const market = page.getByRole('navigation', { name: 'Market', exact: true });
  const book = rail.getByRole('button', { name: 'Codex' });
  const parts = async (title: string) => {
    await visit(page, page.locator('.market-content').getByRole('button', { name: 'Codex: ' + title, exact: true }), title);
    await book.click();
    await readsPart(page, title);
    await page.keyboard.press('Escape');
    await expect(book).toBeFocused();
    expect(await page.locator('.market-content').evaluate(collectClipping)).toEqual([]);
  };
  await parts('Census');
  await market.getByRole('button', { name: 'Recruitment' }).click();
  await parts('Recruitment');
  const inner: Record<string, [string, string][]> = {
    Trading: [
      ['Pairs', 'Pairs and pools'], ['Warehouse', 'Warehouse'],
      ['Proposals', 'Barter proposals'], ['Hospitality', 'Hospitality'],
    ],
    Auctions: [
      ['Open sales', 'Listings and sealed bids'], ['Sell an asset', 'Listings and sealed bids'],
      ['Sale history', 'Listings and sealed bids'],
    ],
    Claims: [['Awaiting pickup', 'Collecting at the port'], ['Pool shares', 'Pool shares']],
  };
  for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    for (const [tab, list] of Object.entries(inner)) {
      await market.getByRole('button', { name: tab }).click();
      for (const [name, title] of list) {
        const inside = page.getByRole('tab', { name });
        await inside.click();
        await expect(inside).toHaveAttribute('aria-selected', 'true');
        await parts(title);
      }
    }
  }
  await shot(page, 'help-03-market');
  // The keyboard shortcut follows the same rule, and leaving forgets the tab.
  await page.locator('#ls-game-stage').focus();
  const shortcut = (await book.getAttribute('aria-keyshortcuts'))!;
  await page.keyboard.press(shortcut);
  await readsPart(page, 'Pool shares');
  await page.keyboard.press('Escape');
  await rail.getByRole('button', { name: 'Galaxy' }).click();
  await book.click();
  await expect(codex(page).getByRole('heading', { name: 'Cargo & the hold', exact: true })).toBeVisible();
});

test('touch screen: the marks take a finger and open their part', async ({ browser }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await registerSovereign(page, `e2e-help-touch-${runId}@test.local`, 'Toucher', 'Mercantile');
  await selectFleetShip(page, (ship) => ship.name === 'First hauler');
  const ship = page.getByRole('complementary', { name: 'First hauler' });
  await openTab(ship, 'Trade', { press: 'tap' });
  const orders = helpMark(ship, 'Automatic orders');
  await expectRound(orders, 44);
  await orders.scrollIntoViewIfNeeded();
  expect(await ship.evaluate(collectClipping)).toEqual([]);
  await shot(page, 'help-05-touch');
  await orders.tap();
  await readsPart(page, 'Automatic orders');
  await codex(page).getByRole('button', { name: 'Close the Codex' }).tap();
  await expect(codex(page)).toHaveCount(0);
  await expect(orders).toBeFocused();
  await context.close();
});
