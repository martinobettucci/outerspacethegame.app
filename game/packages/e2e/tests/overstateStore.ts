/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
import type { Page } from '@playwright/test';

/** The screen reads more of a good than the store holds. Its key can then be
 * pressed, and the service answers with the real shortage. */
export async function overstateStore(page: Page, good: string) {
  await page.route(/\/api\/planets\/[^/?]+(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const world = await response.json();
    if (world.stock) world.stock[good] = { ...world.stock[good], amount: 100_000, ratePerDay: 0 };
    await route.fulfill({ response, json: world });
  });
}
