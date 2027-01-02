/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141 */
/** @spec docs/BACKLOG.md#O2-41 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DAT.md §14.112 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** A world unlocks an accessory once, from its site or from Technology DNA, before it makes one. */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { TECH_NODES, accessoryNode, term, titleTerm, type TechNodeKey } from '@atg/shared';
import { boardHelpers, pickEmailByDna, raiseWorkshop, registerSovereign, shot } from './lib.js';
import { confirmSpend } from '../proof/confirmUnlock';
import { openBlock } from './panelBlocks';

const run = Date.now().toString(36);
const ITEM = 'repair_cassette';
const NODE = accessoryNode(ITEM)!;
/** Accessories of a workshop: one of them must be out of reach of the chosen world. */
const SHOP = Object.keys(TECH_NODES).filter(
  (key) => TECH_NODES[key as TechNodeKey].kind === 'accessory' && TECH_NODES[key as TechNodeKey].prerequisites.includes('workshop'),
) as TechNodeKey[];

interface World {
  stock: Record<string, { amount: number }>;
  tech: { unlocked: string[]; available: string[] };
  buildings: { id: string; key: string; status: string }[];
}
const read = async (page: Page, id: string) =>
  (await page.request.get('/api/planets/' + id).then((r) => r.json())) as World;
const refused = async (page: Page, path: string, data: unknown) => {
  const r = await page.request.post(path, { data });
  expect(r.ok()).toBe(false);
  return (await r.json()).error as string;
};
const review = (page: Page) => page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
const pay = (page: Page) => review(page).getByRole('button', { name: /^(Unlock|Débloquer) .+ · / });

/** A key of the accessory list by its whole name: "Electrolyzer" is part of "Electrolyzer L2". */
const listed = (tree: Locator, page: Page, item: string) => tree.locator('.tech-dossier__accessories')
  .getByRole('button').filter({ has: page.getByText(titleTerm('en', item), { exact: true }) });

/** A colony with an active workshop, enough goods, and one accessory its DNA lacks. */
async function colony(page: Page, tag: string) {
  const email = pickEmailByDna(
    `e2e-study-${tag}-${run}`,
    (dna) => (dna.maxLevel.get('workshop') ?? 0) >= 2 && dna.available.has(NODE) && SHOP.some((key) => !dna.available.has(key)),
    0,
  );
  const id = await registerSovereign(page, email, 'Tinker');
  for (const [resource, tons] of Object.entries({ ore: 300, silicon: 200, steel_l: 200, gold: 40 })) {
    const g = await page.request.post('/api/test/grant', { data: { planetId: id, resource, tons } });
    expect(g.ok(), await g.text()).toBe(true);
  }
  const root = '/api/planets/' + id;
  // The site comes first: its accessories stay out of reach until it is unlocked.
  expect(await refused(page, root + '/unlock', { node: NODE })).toBe('prereq_missing');
  const site = await page.request.post(root + '/unlock', { data: { node: 'workshop' } });
  expect(site.ok(), await site.text()).toBe(true);
  const built = await page.request.post(root + '/build', { data: { building: 'workshop', tileIndex: 0, recipe: null } });
  expect(built.ok(), await built.text()).toBe(true);
  const shop = async () => (await read(page, id)).buildings.find((b) => b.key === 'workshop');
  await expect.poll(async () => (await shop())?.status, { timeout: 90_000 }).toBe('active');
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
  await raiseWorkshop(page, id, 0);
  const { tech } = await read(page, id);
  return { id, root, hostId: (await shop())!.id, absent: SHOP.find((key) => !tech.available.includes(key))! };
}

test('the workshop asks for one unlock, then makes the accessory', async ({ page }) => {
  test.setTimeout(240_000);
  const { id, root, hostId, absent } = await colony(page, 'shop');

  // The server holds the rule by itself, and a refusal costs nothing. The colony
  // lives meanwhile and wears a few kilos: the exact price is an integration test.
  const before = (await read(page, id)).stock.steel_l!.amount;
  expect(await refused(page, root + '/items', { itemKey: ITEM, hostId })).toBe('not_unlocked');
  expect(await refused(page, root + '/items', { itemKey: absent.slice(5), hostId })).toBe('not_available');
  expect(await refused(page, root + '/unlock', { node: absent })).toBe('not_available');
  expect((await read(page, id)).stock.steel_l!.amount).toBeCloseTo(before, 0);

  const board = await boardHelpers(page, id);
  await board.openPanel(board.tilePx(0), /workshop · L2/);
  const shop = await openBlock(board.panel, 'gear');
  const name = term('en', ITEM);
  await expect(shop.getByRole('button', { name: 'Fabricate ' + name, exact: true })).toHaveCount(0);
  const missing = shop.locator('article').filter({ has: page.getByRole('button', { name: 'Fabricate ' + term('en', absent.slice(5)), exact: true }) });
  await expect(missing).toContainText('Absent from world DNA. This world cannot make it.');
  await expect(missing.getByRole('button')).toBeDisabled();
  const cost = TECH_NODES[NODE].unlockCost;
  await shop.getByRole('button', { name: 'Unlock ' + name, exact: true }).click();
  await expect(review(page)).toContainText('learns to make ' + titleTerm('en', ITEM));
  await expect(review(page)).toContainText('Still to pay for one copy');
  await expect(review(page)).toContainText('Workshop, level 2 or higher. Active here.');
  await expect(pay(page)).toHaveText(`Unlock ${titleTerm('en', ITEM)} · ${cost.steel_l} T Light steel, ${cost.silicon} T Silicon`);
  await shot(page, 'accessory-discovery-review');
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
  expect((await read(page, id)).tech.unlocked).not.toContain(NODE);

  await shop.getByRole('button', { name: 'Unlock ' + name, exact: true }).click();
  await pay(page).click();
  await expect(review(page)).toHaveCount(0);
  const paid = await read(page, id);
  expect(paid.tech.unlocked).toContain(NODE);
  expect(before - paid.stock.steel_l!.amount).toBeCloseTo(cost.steel_l!, 0);
  expect(await refused(page, root + '/unlock', { node: NODE })).toBe('already_unlocked');

  const make = shop.getByRole('button', { name: 'Fabricate ' + name, exact: true });
  await make.click();
  await confirmSpend(page);
  await expect(page.getByRole('status').filter({ hasText: 'Fabrication started' })).toBeVisible();
  await expect
    .poll(async () => {
      const inv = await page.request.get(root + '/items').then((r) => r.json());
      return inv.items.find((i: { itemKey: string }) => i.itemKey === ITEM)?.count ?? 0;
    }, { timeout: 90_000 })
    .toBe(1);
  // The unlock is paid once: a second copy only asks for its own goods.
  await expect(make).toBeEnabled();
  await shot(page, 'accessory-discovery-made');
});

test('Technology DNA lists the accessories in the file of their site', async ({ page }) => {
  test.setTimeout(240_000);
  const { id, absent } = await colony(page, 'tree');
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('button', { name: /Technology DNA/ }).click();
  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  await expect(tree.locator('.tech-tree-node')).toHaveCount(Object.keys(TECH_NODES).length);
  await tree.getByRole('button', { name: /^workshop, tier/i }).click();
  const list = tree.locator('.tech-dossier__accessories').getByRole('button');
  await expect(list).toHaveCount(SHOP.length);
  // What the world will never learn closes the list.
  const states = await list.evaluateAll((keys) => keys.map((key) => key.getAttribute('data-state')));
  expect(states).toEqual([...states].sort((a, b) => Number(a === 'dna-absent') - Number(b === 'dna-absent')));
  await listed(tree, page, absent.slice(5)).click();
  await expect(tree.locator('.tech-dossier__unlock')).toBeDisabled();
  await tree.getByRole('button', { name: /^workshop, tier/i }).click();
  await listed(tree, page, ITEM).click();
  await expect(tree.locator('.tech-dossier')).toContainText('Made at');
  await shot(page, 'accessory-discovery-dossier');
  await tree.getByRole('button', { name: 'Unlock', exact: true }).click();
  await pay(page).click();
  await expect(tree.getByRole('button', { name: 'Technology unlocked' })).toBeVisible();
  expect((await read(page, id)).tech.unlocked).toContain(NODE);
});

test.describe('phone', () => {
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
  test.use(phone);
  test('one finger unlocks an accessory from the file of its site', async ({ page }) => {
    test.setTimeout(240_000);
    const { id } = await colony(page, 'tap');
    await page.getByRole('button', { name: /Technology DNA/ }).tap();
    const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
    await tree.getByRole('button', { name: /^workshop, tier/i }).tap();
    const key = listed(tree, page, ITEM);
    expect((await key.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await key.tap();
    await tree.locator('.tech-dossier__unlock').tap();
    await expect(pay(page)).toBeInViewport({ ratio: 0.99 });
    await pay(page).tap();
    await expect(review(page)).toHaveCount(0);
    expect((await read(page, id)).tech.unlocked).toContain(NODE);
  });
});
