/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
/** A level of a depot takes its goods as it goes. A quarter of its steel starts
 * it, then it waits. Nobody else can give it up. Its Sovereign abandons it from
 * the keyboard and gets half back, orders it again, and the steel that arrives
 * finishes it. The test endpoint only brings steel. */
import { expect, test, type Page } from '@playwright/test';
import { BUILDINGS } from '@atg/shared';
import { confirmSpend } from '../proof/confirmUnlock';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { openBlock } from './panelBlocks';

const run = Date.now().toString(36);
const PRICE = BUILDINGS.depot.levelUpCost[0]!;

interface World {
  stock: Record<string, { amount: number } | undefined>;
  buildings: { id: string; key: string; status: string; level: number; works: { id: string; waitingFor: string[]; taken: Record<string, number> } | null }[];
}

test('a level waits for its steel, is given up for half, then ends when the steel comes', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna('e2e-paced-works-' + run, (dna) => (dna.maxLevel.get('depot') ?? 0) >= 2, 0);
  const planetId = await registerSovereign(page, email, 'Mason');
  const url = '/api/planets/' + planetId;
  const read = (): Promise<World> => page.request.get(url).then((r) => r.json());
  const depot = async () => (await read()).buildings.find((b) => b.key === 'depot')!;
  const stock = async (good: string) => (await read()).stock[good]?.amount ?? 0;
  const steel = async (tons: number) => {
    const r = await page.request.post('/api/test/grant', { data: { planetId, resource: 'steel_l', tons } });
    expect(r.ok(), await r.text()).toBe(true);
  };

  await page.getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
  const board = await boardHelpers(page, planetId);
  await board.placeCard('depot', board.tilePx(0));
  await expect.poll(async () => (await depot()).status, { timeout: 60_000 }).toBe('active');
  expect(await stock('steel_l')).toBe(0);
  const quarter = PRICE.steel_l! / 4, before = await stock('ore');
  await steel(quarter);

  // 1. A quarter of the steel is enough to start, and the review says it runs short.
  await board.openPanel(board.tilePx(0), /^depot · L1$/i);
  const raise = board.panel.getByRole('button', { name: 'Level up → L2' });
  await openBlock(board.panel, 'change');
  await raise.click();
  const review = page.getByTestId('spend-review');
  await expect(review).toContainText('Nothing is paid now.');
  await expect(review.getByTestId('works-short')).toContainText('no end can be foreseen');
  await confirmSpend(page);
  const plate = page.getByTestId('works-account');
  await expect(plate).toHaveAttribute('data-state', 'waiting', { timeout: 60_000 });
  await expect(plate).toContainText(/Starts at .* of light steel/);
  const waiting = (await depot()).works!;
  expect(waiting.waitingFor).toEqual(['steel_l']);
  expect(waiting.taken.steel_l).toBeCloseTo(quarter, 1);
  // Every good stops with the missing one.
  expect(waiting.taken.ore).toBeCloseTo(PRICE.ore! / 4, 1);
  await shot(page, 'paced-works-01-waiting');

  // 2. Another Sovereign cannot give it up, neither can an order without its number.
  const other = await browser.newContext();
  const visitor = await other.newPage();
  await registerSovereign(visitor, `e2e-paced-other-${run}@test.local`, 'Passer-by');
  const foreign = await visitor.request.post(`${url}/works/${waiting.id}/abandon`);
  expect([403, 404]).toContain(foreign.status());
  await other.close();
  const unknown = await page.request.post(`${url}/works/00000000-0000-4000-8000-000000000000/abandon`);
  expect(unknown.status()).toBeGreaterThanOrEqual(400);
  expect((await depot()).works!.id).toBe(waiting.id);

  // 3. Given up from the keyboard: half of each good comes back, the depot works again.
  const abandon = board.panel.getByRole('button', { name: 'Abandon the works' });
  await abandon.press('Enter');
  await expect(review.locator('.unlock-cancel')).toBeFocused();
  await shot(page, 'paced-works-02-abandon');
  await confirmSpend(page, 'keyboard');
  await expect.poll(async () => (await depot()).status).toBe('active');
  const after = await depot();
  expect([after.level, after.works]).toEqual([1, null]);
  // Cut to the hundredth of a tonne, with the last grams that the works had left in the store.
  const kept = await stock('steel_l');
  expect(kept).toBeCloseTo(quarter / 2, 1);
  expect(await stock('ore')).toBeCloseTo(before - PRICE.ore! / 8, 1);
  // The same request again gives nothing more.
  const again = await page.request.post(`${url}/works/${waiting.id}/abandon`);
  expect(again.status()).toBeLessThan(500);
  expect(await stock('steel_l')).toBeCloseTo(kept, 3);

  // 4. Ordered again, it starts by itself when the steel arrives, and takes its price once.
  await openBlock(board.panel, 'change');
  await raise.click();
  await confirmSpend(page);
  await expect(plate).toHaveAttribute('data-state', 'waiting', { timeout: 60_000 });
  await steel(PRICE.steel_l!);
  await expect.poll(async () => (await depot()).level, { timeout: 90_000 }).toBe(2);
  expect((await depot()).works).toBeNull();
  expect(await stock('steel_l')).toBeCloseTo(kept, 3);
  expect(await stock('ore')).toBeCloseTo(before - PRICE.ore! / 8 - PRICE.ore!, 1);
  await shot(page, 'paced-works-03-finished');
});
