/** @verifies docs/BACKLOG.md#O6-72 | docs/GAME_BOOK.md §19 */
/** @verifies docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
import { expect, test } from '@playwright/test';
import { pickEmailByWorlds, registerSovereign } from './lib.js';

test('The authority refuses the personal craft the voyages that the bridge locks', async ({ page }) => {
  // With a second world the craft could go there: this proof needs a single one.
  await registerSovereign(page, pickEmailByWorlds('course-' + Date.now(), 1), 'Orin');
  const { ships } = await (await page.request.get('/api/fleet')).json();
  const { bodies } = await (await page.request.get('/api/galaxy')).json();
  const craft = ships.find((s: { hullCategory: string }) => s.hullCategory === 'personal');
  const wild = bodies.find((b: { owned: boolean }) => !b.owned);
  const from = { x: craft.x, y: craft.y };
  for (const to of [{ bodyId: wild.id, from, to: { x: wild.x, y: wild.y } }, { x: craft.x + 40, y: craft.y + 40, from }]) {
    const answer = await page.request.post('/api/ships/' + craft.id + '/move', { data: to });
    expect(answer.status()).toBe(403);
  }
  await page.getByLabel('Galaxy contact index').selectOption('ship:' + craft.id);
  const send = page.getByRole('button', { name: 'Send ship' });
  await expect(send).toBeDisabled();
  await expect(send).toHaveAccessibleDescription(/There is no other one to visit yet/);

  // A cargo keeps every destination, and its review can be left at once.
  await page.getByLabel('Galaxy contact index').selectOption('ship:' + ships.find((s: { hullCategory: string }) => s.hullCategory === 'cargo').id);
  await send.click();
  const goals = page.getByLabel('Choose destination');
  await goals.selectOption('body:' + wild.id);
  const review = page.getByRole('dialog', { name: 'Review course' });
  await review.getByRole('button', { name: 'Cancel course' }).click();
  await expect(review).toHaveCount(0);
  await expect(goals).toHaveCount(0);
  await expect(send).toBeEnabled();
});
