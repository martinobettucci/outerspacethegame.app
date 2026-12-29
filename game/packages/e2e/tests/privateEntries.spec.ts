/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { FREE_GROUND_BUFFER, WAREHOUSE_L1_CAPACITY, type ExchangeBoard } from '@atg/shared';
import { boardHelpers, pickEmailByDna, raiseWorkshop, registerSovereign } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { blockOf, openBlock } from './panelBlocks';

test('a public-only warehouse cannot take a paid delivery, reopening private space releases it once', async ({ page }, proof) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(`storage-${Date.now().toString(36)}`,
    ({ available, maxLevel }) => (maxLevel.get('workshop') ?? 0) >= 2 &&
      (['mine', 'workshop', 'warehouse', 'gear_hull_patch_kit'] as const).every(k => available.has(k)), 0);
  const planetId = await registerSovereign(page, email, 'Quartermaster', 'Scientific');
  const api = page.request, world = `/api/planets/${planetId}`;
  const detail = async () => (await (await api.get(world)).json()) as {
    buildings: { id: string; key: string; status: string; visibility: string | null }[];
  };
  const room = async () => (await detail()).buildings.find(b => b.key === 'warehouse');
  const goods = async () => {
    const current = await api.get(`/api/exchange?bodyId=${planetId}`);
    expect(current.ok()).toBe(true);
    const exchange: ExchangeBoard = await current.json();
    return exchange.selected!.assets.filter(a => a.kind === 'item');
  };
  for (const [resource, tons] of [['ore', 400], ['silicon', 120], ['steel_l', 200], ['gold', 40]] as const) {
    expect((await api.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  }
  for (const node of ['depot', 'mine', 'workshop', 'warehouse', 'gear_hull_patch_kit']) {
    const result = await api.post(`${world}/unlock`, { data: { node } });
    if (!result.ok()) expect((await result.json()).error).toBe('already_unlocked');
  }
  for (const [tileIndex, building] of ['workshop', 'warehouse'].entries()) {
    const result = await api.post(`${world}/build`, { data: { building, tileIndex, recipe: null } });
    expect(result.ok(), await result.text()).toBe(true);
  }
  for (let n = 0; n < FREE_GROUND_BUFFER.items; n++) {
    expect((await api.post('/api/test/grant-item', { data: { planetId, itemKey: 'claim_rig' } })).ok()).toBe(true);
  }
  await expect.poll(async () => (await detail()).buildings
    .filter(b => ['warehouse', 'workshop'].includes(b.key) && b.status === 'active').length, { timeout: 90_000 }).toBe(2);
  const store = (await room())!;
  const open = async () => {
    const change = await api.patch(`${world}/buildings/${store.id}`, { data: { visibility: 'public' } });
    expect(change.ok()).toBe(true);
  };
  await open();
  const rail = page.getByRole('navigation', { name: 'Main' });
  await rail.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  await raiseWorkshop(page, planetId, 0);
  const workshop = async () => {
    await board.openPanel(board.tilePx(0), /workshop · L2/);
    await openBlock(board.panel, 'gear');
  };
  const gear = blockOf(board.panel, 'gear');
  const button = gear.getByRole('button', { name: 'Fabricate hull patch kit', exact: true });
  const makePrivate = async () => {
    await board.openPanel(board.tilePx(1), /warehouse · L1/);
    await openBlock(board.panel, 'store');
    const visibility = board.panel.getByRole('combobox', { name: 'Who may look' });
    await expect(visibility).toHaveValue('public', { timeout: 15_000 });
    await visibility.selectOption('private');
    await expect.poll(async () => (await room())?.visibility).toBe('private');
    await expect(visibility).toHaveValue('private');
  };
  await workshop();
  await expect(gear).toContainText('Move an item or make a warehouse private.');
  await expect(button).toBeDisabled();
  await gear.getByRole('status').filter({ hasText: 'Private storage' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: proof.outputPath('full-buffer.png') });
  await makePrivate();
  await workshop();
  await expect(gear).toContainText(`Private places free · ${WAREHOUSE_L1_CAPACITY.items}`, { timeout: 12_000 });
  await expect(button).toBeEnabled();
  await button.click();
  await confirmSpend(page);
  await expect(page.getByRole('status').filter({ hasText: 'Fabrication started' })).toBeVisible();
  await open();
  await expect(gear).toContainText('Waiting for private space', { timeout: 48_000 });
  expect((await goods()).some(a => a.key === 'hull_patch_kit')).toBe(false);
  await page.screenshot({ path: proof.outputPath('paid-and-waiting.png') });
  await makePrivate();
  await expect.poll(async () => (await goods()).filter(a => a.key === 'hull_patch_kit'), { timeout: 15_000 })
    .toMatchObject([{ public: false, warehouseId: store.id }]);
  await workshop();
  await expect(gear).toContainText(`Private places free · ${WAREHOUSE_L1_CAPACITY.items - 1}`, { timeout: 12_000 });
  await expect(gear).not.toContainText('Waiting for private space');
  await gear.getByText('Private places free', { exact: false }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: proof.outputPath('released.png') });
});
