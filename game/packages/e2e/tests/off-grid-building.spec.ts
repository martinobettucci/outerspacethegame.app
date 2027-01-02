/** @spec docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 | docs/DESIGN_SYSTEM_APP.md §14.75 */
/**
 * A building recorded outside the grid of its world is left out of the picture.
 * The rest of the colony stays. The server never records such a plot: the same
 * captain is refused by direct request.
 *
 * Only written data can hold such a record, so it is added to the real answer
 * of the planet route.
 */
import { expect, test } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);
interface Building { id: string; key: string; status: string; tileIndex: number | null }
interface World { tiles: number; buildings: Building[] }

test('a building off the grid leaves the colony on screen', async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const planetId = await registerSovereign(page, `e2e-offgrid-${runId}@test.local`, 'Surveyor', 'Civic');
  const url = `/api/planets/${planetId}`;
  const read = async () => (await (await page.request.get(url)).json()) as World;

  // The authoritative rule: no plot before the first one or past the last one.
  const { tiles } = await read();
  for (const tileIndex of [-1, tiles, tiles + 40]) {
    const refused = await page.request.post(`${url}/build`, { data: { building: 'mine', tileIndex, recipe: 'extract:ore' } });
    expect(refused.status(), `tile ${tileIndex}`).toBe(400);
    expect((await refused.json()).error).toBe('tile_invalid');
  }
  expect((await read()).buildings).toEqual([]);
  const placed = await page.request.post(`${url}/build`, { data: { building: 'mine', tileIndex: 0, recipe: 'extract:ore' } });
  expect(placed.ok(), await placed.text()).toBe(true);

  let reads = 0;
  await page.route('**' + url, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const answer = await route.fetch();
    const world = (await answer.json()) as World;
    const mine = world.buildings.find((b) => b.key === 'mine')!;
    [-1, tiles, tiles + 40].forEach((tileIndex, i) =>
      world.buildings.push({ ...mine, id: `00000000-0000-4000-8000-00000000000${i + 1}`, tileIndex }));
    reads++;
    await route.fulfill({ response: answer, json: world });
  });
  await page.reload();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  const picture = page.getByTestId('planet-canvas');
  await expect(picture).toHaveAttribute('data-surface', /geology|fallback/, { timeout: 60_000 });
  // The picture lives through a second reading of the world.
  await expect.poll(() => reads, { timeout: 60_000 }).toBeGreaterThan(1);
  const plots = page.getByRole('group', { name: 'Planet surface tiles' });
  await expect(plots.getByRole('button', { name: /^Tile 1 — mine/i })).toBeVisible();
  await expect(plots.getByRole('button', { name: /^Service pier/ })).toHaveCount(0);
  // Only the mine takes a lot: the records off the grid take none.
  await expect(page.locator('.planet-plaque')).toContainText(`${tiles - 1} free tiles`);
  await plots.getByRole('button', { name: /^Tile 1 — mine/i }).press('Enter');
  await expect(page.getByRole('region', { name: 'Building settings' })).toBeVisible();
  await shot(page, 'offgrid-01-colony');
  expect(errors).toEqual([]);
});
