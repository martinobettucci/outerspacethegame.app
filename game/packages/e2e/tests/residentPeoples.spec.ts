/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
/**
 * The peoples of a colony at ×7200: three peoples from the first minute, a workshop
 * that builds Forged from the stock, and the order of silicon. Only the materials
 * are granted. The same orders are refused to another captain by direct request.
 */
import { expect, test } from '@playwright/test';
import type { Residents } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);
interface Detail {
  population: number;
  pyramid: Record<'children' | 'actives' | 'seniors', number>;
  peoples: { counts: Residents; workshop: { capacity: number; order: number; hold: string | null };
    silicon: { order: string[]; estimates: unknown[] } | null };
}
const heads = (p: { children: number; actives: number; seniors: number }) => p.children + p.actives + p.seniors;

test('the peoples of a colony, their workshop and their silicon', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(`e2e-peoples-${runId}`, (av) => av.available.has('workshop'), 0);
  const planetId = await registerSovereign(page, email, 'Mixed Hands');
  const read = async () => (await page.request.get(`/api/planets/${planetId}`)).json() as Promise<Detail>;

  // Three peoples at once, and every one of them is in the totals.
  const first = await read();
  for (const people of ['human', 'forged', 'vess'] as const) expect(heads(first.peoples.counts[people])).toBeGreaterThan(20);
  for (const age of ['children', 'actives', 'seniors'] as const)
    expect(first.peoples.counts.human[age] + first.peoples.counts.forged[age] + first.peoples.counts.vess[age])
      .toBeCloseTo(first.pyramid[age], 6);

  for (const [resource, tons] of [['ore', 500], ['steel_l', 60], ['silicon', 60], ['fuel_cells', 60], ['steel_h', 20],
    ['food_1', 100], ['food_3', 100], ['water', 100]] as const)
    expect((await page.request.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  // The view of a world loads on demand: a busy machine takes more than the default wait.
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  for (const key of ['mine', 'workshop']) await board.unlockCard(key);

  // Without a workshop the page says what to do, and no order can leave.
  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  const peoples = stats.getByTestId('colony-peoples'), desk = stats.getByTestId('forged-workshop');
  await expect(peoples.locator('[data-people]')).toHaveCount(3);
  await expect(desk).toContainText('Build a workshop and assign a crew to it.');
  await expect(desk.getByRole('button', { name: 'Order', exact: true })).toBeDisabled();
  await shot(page, 'peoples-01-no-workshop');
  await page.keyboard.press('Escape');

  await board.placeCard('workshop', board.tilePx(0));
  await expect.poll(async () => (await read()).peoples.workshop.capacity, { timeout: 60_000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Planet stats' }).click();
  await desk.getByRole('spinbutton', { name: /Forged to build/ }).fill('6');
  const before = heads((await read()).peoples.counts.forged);
  await desk.getByRole('button', { name: 'Order', exact: true }).click();
  // Days pass: the Forged join the colony and the order empties itself.
  await expect.poll(async () => (await read()).peoples.workshop.order, { timeout: 90_000 }).toBe(0);
  expect(heads((await read()).peoples.counts.forged)).toBeCloseTo(before + 6, 3);

  // The order of silicon: an estimate first, then the order.
  const silicon = stats.getByTestId('silicon-order');
  await silicon.getByRole('button', { name: 'Move up · Meals for the Vess' }).click();
  await expect(silicon.getByRole('columnheader', { name: 'New order' })).toBeVisible();
  expect((await read()).peoples.silicon!.order).toEqual(['parts', 'meals', 'fleet']);
  await shot(page, 'peoples-02-silicon-draft');
  await silicon.getByRole('button', { name: 'Apply this order' }).click();
  await expect.poll(async () => (await read()).peoples.silicon!.order).toEqual(['meals', 'parts', 'fleet']);
  await expect(silicon.getByRole('columnheader', { name: 'New order' })).toHaveCount(0);

  // Another captain, by direct request, with a real session.
  const other = await browser.newPage();
  await registerSovereign(other, `e2e-peoples-other-${runId}@test.local`, 'Stranger');
  for (const [path, data] of [['silicon-order', { order: ['fleet', 'meals', 'parts'] }], ['chassis-order', { count: 3 }]] as const)
    expect((await other.request.post(`/api/planets/${planetId}/${path}`, { data })).status()).toBe(403);
  await other.close();
  for (const [path, data] of [['silicon-order', { order: ['fleet', 'fleet', 'parts'] }], ['chassis-order', { count: -1 }],
    ['chassis-order', { count: 1.5 }]] as const)
    expect((await page.request.post(`/api/planets/${planetId}/${path}`, { data })).status()).toBe(400);
  expect((await read()).peoples.silicon!.order).toEqual(['meals', 'parts', 'fleet']);
});
