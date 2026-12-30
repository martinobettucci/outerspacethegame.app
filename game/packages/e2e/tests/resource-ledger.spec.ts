/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §§14.5, 14.129 | docs/MANUAL_PLAN.md §§5/10.111 */
/**
 * A new colony builds a mine, then reads what makes and what uses its resources:
 * four tabs by keyboard, rows that open, the same figures in the supplies, and
 * nothing for another captain by direct request.
 */
import { expect, test } from '@playwright/test';
import type { ResourceLedger } from '@atg/shared';
import { boardHelpers, registerSovereign, revealCard, shot } from './lib.js';
import { shortWater } from './shortWater.js';

const runId = Date.now().toString(36);
interface Detail { stock: Record<string, { amount: number; ratePerDay: number }>; ledger: ResourceLedger; buildings: { key: string; status: string }[] }

test('the resources of a colony, their sources and their uses', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const planetId = await registerSovereign(page, `e2e-ledger-${runId}@test.local`, 'Open Books');
  await shortWater(page, planetId);
  const read = async () => (await page.request.get(`/api/planets/${planetId}`)).json() as Promise<Detail>;
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  // A mine asks what it will extract before its site.
  const mine = board.hand.getByRole('article').filter({ hasText: /^mine/i }).first();
  await revealCard(mine);
  await mine.getByRole('button', { name: 'Place' }).click();
  await page.getByRole('dialog', { name: /Choose what this industry will mint/ }).getByRole('button', { name: /Extract ore/ }).first().click();
  await board.placeCard('mine', board.tilePx(0));
  await expect.poll(async () => (await read()).buildings.some((b) => b.key === 'mine' && b.status === 'active'), { timeout: 60_000 }).toBe(true);

  // What the server explains is the rate that it serves, for every resource.
  const served = await read();
  const sum = (lines: { tPerDay: number }[]) => lines.reduce((total, line) => total + line.tPerDay, 0);
  expect(Object.keys(served.ledger)).toEqual(expect.arrayContaining(['ore', 'water']));
  for (const [resource, { ratePerDay }] of Object.entries(served.stock)) {
    const entry = served.ledger[resource as 'ore'];
    expect(Math.abs((entry ? sum(entry.made) - sum(entry.used) : 0) - ratePerDay), resource).toBeLessThan(0.0051);
  }

  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  const tabs = stats.getByRole('tab'), rows = stats.locator('.ledger-row');
  await expect(tabs).toHaveText([/Population/, /Work/, /Industry/, /Resources/]);
  await expect(rows.first()).toBeInViewport({ ratio: 0.99 });
  await expect(stats.getByTestId('survival-alarms').locator('[data-supply="water"]')).toBeInViewport();
  await shot(page, 'ledger-01-resources');

  // A row opens by keyboard on its sources and its uses.
  const ore = stats.locator('li[data-resource="ore"] > .ledger-row');
  await ore.focus();
  await page.keyboard.press('Enter');
  await expect(ore).toHaveAttribute('aria-expanded', 'true');
  const detail = stats.locator('li[data-resource="ore"]').getByTestId('resource-breakdown');
  await expect(detail.locator('[data-source="building"]')).toHaveCount(1);
  await expect(detail).toContainText(/mine L1 · ore/i);
  const water = stats.locator('li[data-resource="water"]');
  await water.locator('.ledger-row').click();
  await expect(water.getByTestId('resource-breakdown').locator('[data-source="people"]')).toHaveCount(3);
  await expect(stats.locator('[data-source="other"]')).toHaveCount(0);
  await shot(page, 'ledger-02-open');

  // One stop for the Tab key, arrows, Home and End.
  await tabs.last().focus();
  for (const [key, index, block] of [['ArrowLeft', 2, 'industry'], ['ArrowLeft', 1, 'work-adults'], ['Home', 0, 'residents'],
    ['ArrowLeft', 3, 'net-production'], ['ArrowRight', 0, 'needs'], ['End', 3, 'net-production']] as const) {
    await page.keyboard.press(key);
    await expect(tabs.nth(index)).toBeFocused();
    await expect(tabs.nth(index)).toHaveAttribute('aria-selected', 'true');
    await expect(stats.getByTestId(block)).toBeVisible();
    await expect(stats.getByRole('tabpanel')).toHaveCount(1);
    await expect(stats.getByTestId('survival-alarms')).toBeVisible();
  }
  // A window made very narrow keeps the name of each figure and never scrolls sideways.
  await page.setViewportSize({ width: 640, height: 900 });
  await expect(ore.locator('.ledger-figure small').first()).toBeVisible();
  expect(await stats.locator('.hw-window__glass').evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThan(2);
  await shot(page, 'ledger-03-narrow');
  await page.setViewportSize({ width: 1440, height: 900 });
  const figures = await ore.locator('.ledger-figure b').allTextContents();
  await page.keyboard.press('Escape');

  // Supplies opens the same figures and the same lines.
  await page.locator('.cmd-resource-cell[data-resource="ore"]').click();
  const viewer = page.getByRole('dialog', { name: 'Stock inspection' });
  await expect(viewer.getByTestId('resource-breakdown').locator('[data-source="building"]')).toHaveCount(1);
  const shown = await viewer.locator('.sample-readings dd').allTextContents();
  expect([shown[2], shown[3]].map((text) => text!.trim())).toEqual(figures.slice(1, 3).map((text) => text.trim()));
  await shot(page, 'ledger-04-supplies');
  await page.keyboard.press('Escape');

  // Another captain, by direct request, with a real session.
  const other = await browser.newPage();
  await registerSovereign(other, `e2e-ledger-other-${runId}@test.local`, 'Closed Books');
  const refused = await other.request.get(`/api/planets/${planetId}`);
  expect(refused.status()).toBe(403);
  expect(await refused.text()).not.toMatch(/ledger|tPerDay/);
  expect(await (await other.request.get('/api/galaxy')).text()).not.toMatch(/"ledger"|tPerDay/);
  await other.close();
});
