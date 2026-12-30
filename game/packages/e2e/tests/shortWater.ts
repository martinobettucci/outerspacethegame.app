/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
import { expect, type Page } from '@playwright/test';

/** Instrumented ledger tests only. A new colony has months of supplies.
 * Leave a few days of water so these tests see a real warning. */
export async function shortWater(page: Page, planetId: string) {
  const view = await page.request.get(`/api/planets/${planetId}`);
  expect(view.ok()).toBe(true);
  const { stock } = await view.json() as { stock: { water: { amount: number } } };
  expect(stock.water.amount).toBeGreaterThan(3);
  const draw = await page.request.post('/api/test/grant', {
    data: { planetId, resource: 'water', tons: 3 - stock.water.amount },
  });
  expect(draw.ok()).toBe(true);
}
