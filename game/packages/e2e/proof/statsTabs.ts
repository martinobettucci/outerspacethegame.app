/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** What the visits read in Planet stats. */
import { expect, type Locator } from '@playwright/test';

/** Go through the four tabs from their first line to their last with the wheel,
 * and take a picture at each turn. */
export async function readTabs(stats: Locator, press: (key: Locator) => Promise<void>, shot: (name: string) => Promise<void>) {
  const page = stats.page(), glass = stats.locator('.hw-window__glass');
  for (const [i, name] of ['population', 'work', 'industry', 'resources'].entries()) {
    await press(stats.getByRole('tab').nth(i));
    await expect(stats.locator(`[data-panel="${name}"]`)).toBeVisible();
    const box = (await glass.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -50_000);
    const at = () => glass.evaluate((node) => ({ top: Math.round(node.scrollTop), page: node.clientHeight,
      left: node.scrollHeight - node.clientHeight - node.scrollTop, wide: node.scrollWidth - node.clientWidth }));
    await expect.poll(async () => (await at()).top).toBe(0);
    for (let step = 1; ; step++) {
      await shot(`tab-${name}-${step}`);
      const now = await at();
      expect(now.wide, name).toBeLessThanOrEqual(1);
      if (now.left < 2) break;
      expect(step, 'the tab has an end').toBeLessThan(40);
      // The tabs stay above the page: each turn keeps a strip of the last picture.
      await page.mouse.wheel(0, Math.max(120, now.page - 160));
      await expect.poll(async () => (await at()).top).toBeGreaterThan(now.top);
    }
  }
}

/** The figures printed on a list of peoples: the totals, then the ages. */
export const partyOf = (list: Locator) =>
  list.locator('.people-flow__head strong, .people-flow__box b').allInnerTexts();
export const heads = (text: string) => Number(text.replace(/[k,\s]/g, ''));
/** Everyone on a list of peoples, by the totals of its lines. */
export const partyTotal = async (list: Locator) =>
  (await list.locator('.people-flow__head strong').allInnerTexts()).reduce((sum, text) => sum + heads(text), 0);
