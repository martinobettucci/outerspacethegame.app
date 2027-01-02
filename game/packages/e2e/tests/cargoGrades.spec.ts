/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { confirmSpend, confirmUnlock } from '../proof/confirmUnlock';
import { boardHelpers, ensurePort, pickEmailByDna, registerSovereign } from './lib.js';
import { blockOf, openBlock } from './panelBlocks';

test('Warehouse orders use the visible site and require its own level', async ({ page }, info) => {
  test.setTimeout(300_000);
  page.setDefaultTimeout(45_000);
  const email = pickEmailByDna('e2e-hold-' + Date.now().toString(36),
    (dna) => dna.available.has('mine') && dna.available.has('workshop') && dna.available.has('warehouse') && dna.available.has('gear_cargo_netting'), 0);
  const id = await registerSovereign(page, email, 'Dockmaster', 'Scientific');
  for (const [resource, tons] of [['ore', 400], ['steel_l', 200], ['silicon', 100]] as const) {
    const grant = await page.request.post('/api/test/grant', { data: { planetId: id, resource, tons } });
    expect(grant.ok()).toBe(true);
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().press('Enter');
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, id);
  // A click on a card still covered by its neighbour must fail before the helper's 30 s retry budget ends.
  page.setDefaultTimeout(6_000);
  for (const key of ['depot', 'mine', 'workshop', 'warehouse']) await board.unlockCard(key);
  page.setDefaultTimeout(45_000);
  await board.placeCard('warehouse', board.tilePx(0));
  const path = '/api/planets/' + id;
  const warehouse = async () => {
    const detail = await (await page.request.get(path)).json();
    return detail.buildings.find((b: { key: string }) => b.key === 'warehouse');
  };
  await expect.poll(async () => (await warehouse())?.status, { timeout: 90_000 }).toBe('active');
  await board.openPanel(board.tilePx(0), /warehouse · L1/i);
  await expect(blockOf(board.panel, 'gear')).toBeVisible({ timeout: 20_000 });
  const panel = await openBlock(board.panel, 'gear');
  await panel.getByRole('button', { name: 'Unlock cargo netting', exact: true }).first().click();
  await confirmUnlock(page);
  const order = panel.getByRole('button', { name: 'Fabricate cargo netting', exact: true });
  await expect(order).toBeEnabled();
  const recipes = panel.getByRole('article');
  const minText = (root: typeof recipes, selector: string) =>
    root.locator(selector).evaluateAll((nodes) =>
      nodes.length ? Math.min(...nodes.map((el) => parseFloat(getComputedStyle(el).fontSize))) : 0);
  expect.soft(await minText(recipes, '.cmd-fabrication-recipe__copy > small, .cmd-cost__token, .cmd-cost__token strong, button'))
    .toBeGreaterThanOrEqual(12);
  expect.soft(await minText(panel, '.cmd-fabrication-balance > header')).toBeGreaterThanOrEqual(12);
  await expect(panel.getByRole('button', { name: 'Fabricate cargo netting enhanced' })).toBeDisabled();
  await expect(panel.getByText('Requires warehouse L3').first()).toBeVisible();
  const hostId = (await warehouse()).id;
  const url = path + '/items';
  const badHost = await page.request.post(url, { data: { hostId: id, itemKey: 'cargo_netting' } });
  expect((await badHost.json()).error).toBe('not_available');
  const malformed = await page.request.post(url, { data: { hostId: 'not-a-uuid', itemKey: 'cargo_netting' } });
  expect(malformed.status()).toBe(400);
  const level = await page.request.post(url, { data: { hostId, itemKey: 'cargo_netting_enhanced' } });
  expect((await level.json()).error).toBe('not_available');
  await order.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('warehouse.png') });
  const sent = page.waitForRequest((req) => req.method() === 'POST' && req.url().endsWith(url));
  await order.click();
  await confirmSpend(page);
  expect((await sent).postDataJSON()).toEqual({ hostId, itemKey: 'cargo_netting' });
  const inventory = async () => (await page.request.get(url)).json();
  await expect.poll(async () => (await inventory()).fabricating).toContainEqual(
    expect.objectContaining({ hostId, itemKey: 'cargo_netting' }),
  );
  await expect.poll(async () => (await inventory()).items, { timeout: 50_000 }).toContainEqual({
    itemKey: 'cargo_netting', count: 1,
  });
  const hauler = async () => {
    const { ships } = await (await page.request.get('/api/fleet')).json();
    return ships.find((s: { name: string }) => s.name === 'First hauler');
  };
  const ship = await hauler();
  const base = ship.containers;
  await ensurePort(page, id);
  expect((await page.request.post('/api/ships/' + ship.id + '/warehouse')).ok()).toBe(true);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Fleet', exact: true }).click();
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await roster.getByRole('button', { name: /First hauler/i }).click();
  await page.getByRole('button', { name: 'Command ship' }).click();
  const helm = page.getByRole('complementary', { name: 'First hauler' });
  await helm.getByRole('button', { name: 'Open hull' }).press('Enter');
  const deck = page.getByRole('dialog', { name: /Open hull First hauler/ });
  const reserve = deck.getByRole('region', { name: 'Available fabricated items' });
  await reserve.getByRole('button', { name: /cargo netting/i }).click();
  await deck.getByRole('button', { name: 'Preview on hull' }).click();
  const installed = deck.getByRole('region', { name: 'Installed ship equipment' });
  await expect(installed.getByText(/\d+\/\d+ HP$/)).toBeInViewport({ ratio: 0.95 });
  const install = deck.getByRole('button', { name: 'Install in cargo bay' });
  await expect(install).toBeInViewport({ ratio: 0.95 });
  expect.soft(await minText(deck, '.cmd-ship-dossier > div > small, .cmd-ship-dossier .cmd-cost__token'))
    .toBeGreaterThanOrEqual(12);
  await page.screenshot({ path: info.outputPath('preview.png') });
  await install.click();
  await confirmSpend(page);
  await expect.poll(async () => (await hauler()).containers, { timeout: 40_000 }).toBe(base + 1);
  expect((await hauler()).accessories).toContain('cargo_netting');
  expect((await inventory()).items).toEqual([]);
});
