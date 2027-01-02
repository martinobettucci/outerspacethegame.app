/** @verifies docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
/**
 * Every reading of the colony takes longer than the 4 second timer that
 * starts the next one. The colony must still open and keep its figures current.
 */
import { expect, test } from '@playwright/test';
import { registerSovereign, shot } from './lib.js';

const SLOW_MS = 6_000;

test('a colony opens and stays current when each answer is slower than its timer', async ({ page }) => {
  const run = Date.now().toString(36);
  const planetId = await registerSovereign(page, `e2e-slow-${run}@test.local`, 'Patient');
  await page.route(/\/api\/planets\/[0-9a-f-]{36}$/, async (route) => {
    const answer = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    // The player may have left the screen while the answer was travelling.
    await route.fulfill({ response: answer }).catch(() => undefined);
  });
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  // The station module comes first, then the reading this test slows down.
  await expect(page.getByRole('main').getByText('Loading…')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 20_000 });

  // A later answer reaches the screen too: the stock received outside the bridge appears.
  await expect(page.getByRole('button', { name: /^Gold 0 T/ })).toBeVisible();
  const grant = await page.request.post('/api/test/grant', { data: { planetId, resource: 'gold', tons: 43 } });
  expect(grant.ok(), await grant.text()).toBe(true);
  await expect(page.getByRole('button', { name: /^Gold 43 T/ })).toBeVisible({ timeout: 25_000 });
  await shot(page, 'slow-answers-colony');
});
