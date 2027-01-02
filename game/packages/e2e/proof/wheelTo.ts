/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_SYSTEM_APP.md §14.106 */
/** @spec docs/BACKLOG.md#O2-29 | docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 | docs/MANUAL_PLAN.md §5 */
import { expect, type Locator } from '@playwright/test';

/** Bring a reading into its panel with the mouse wheel alone, as a captain would. */
export async function wheelTo(target: Locator, at?: number) {
  const page = target.page();
  // A phone shows the page zoomed out: the window is taller than the glass.
  // A panel that lies under the middle of a narrow window gives its own height.
  const middle = at ?? (await page.evaluate(() => window.innerHeight)) / 2;
  let settled = false;
  // Large turns first, then small ones: on a phone the panel may show less than two keys.
  const turns = [80, -80, 30, -60, 30];
  await expect(async () => {
    const box = (await target.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, middle);
    if (Math.abs(y - middle) > 60) await page.mouse.wheel(0, Math.max(-240, Math.min(240, y - middle)));
    else if (settled) {
      // At the middle of the glass and still cut by its panel: turns both ways.
      const turn = turns.shift()!;
      await page.mouse.wheel(0, turn);
      turns.push(turn);
    } else settled = true;
    await expect(target).toBeInViewport({ ratio: 0.99, timeout: 500 });
  }).toPass({ timeout: 40_000, intervals: [100] });
}
