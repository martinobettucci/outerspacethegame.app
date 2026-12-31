/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 */
/** @verifies docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.84 | docs/DESIGN_SYSTEM_APP.md §14.101 */
/**
 * Technical proof on a fixture carrier (/test/spawn-crusader): the departure
 * review lists the orbit, a key keeps a hull behind, and the list is private.
 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect, test } from '@playwright/test';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);

test('the orbit list of a flying colony, on screen and by direct request', async ({ page, browser, baseURL }) => {
  test.setTimeout(180_000);
  const email = pickEmailByDna(`e2e-co-${runId}`, () => true, 0);
  const planetId = await registerSovereign(page, email, 'Admiral', 'Industrialist');
  const spawn = await page.request.post('/api/test/spawn-crusader', { data: { planetId, name: 'Ark Royal' } });
  const { crusaderId } = (await spawn.json()) as { crusaderId: string };
  const { ships } = (await page.request.get('/api/fleet').then((r) => r.json())) as {
    ships: { id: string; name: string }[];
  };
  const hauler = ships.find((s) => s.name === 'First hauler')!.id;
  expect((await page.request.post(`/api/ships/${hauler}/undock`, { data: {} })).ok()).toBe(true);

  const company = `/api/ships/${crusaderId}/company`;
  const read = await page.request.get(`${company}?planet=0`);
  expect(read.status()).toBe(200);
  const listed = ((await read.json()) as { hulls: { id: string; follows: boolean }[] }).hulls;
  expect(listed.find((h) => h.id === hauler)).toMatchObject({ follows: true });
  expect((await page.request.get(`${company}?planet=2`)).status()).toBe(400);

  // Another sovereign, with a session of their own, learns nothing.
  const other = await browser.newContext({ baseURL });
  const stranger = await other.newPage();
  await registerSovereign(stranger, pickEmailByDna(`e2e-co2-${runId}`, () => true, 0), 'Stranger');
  expect((await stranger.request.get(`${company}?planet=0`)).status()).toBe(403);
  await other.close();
  const anonymous = await browser.newContext({ baseURL });
  expect((await anonymous.request.get(`${company}?planet=0`)).status()).toBe(401);
  await anonymous.close();

  const panel = page.getByRole('complementary', { name: 'Ark Royal' });
  await expect(async () => {
    await page.getByLabel('Galaxy contact index').selectOption(`ship:${crusaderId}`);
    await expect(panel).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await panel.getByRole('button', { name: 'Send ship', exact: true }).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  const orbit = review.getByRole('region', { name: 'Leaving with Ark Royal' });
  const row = orbit.getByRole('listitem').filter({ hasText: 'First hauler' });
  await expect(row).toContainText('Follows · in orbit here');
  await row.getByRole('button', { name: 'Keep behind: First hauler' }).click();
  await expect(row).toContainText('Kept behind by your order.');
  await shot(page, 'company-01-kept');
});
