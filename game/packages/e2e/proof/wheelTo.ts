/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_SYSTEM_APP.md §14.106 */
/** @spec docs/BACKLOG.md#O2-29 | docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 | docs/MANUAL_PLAN.md §5 */
import { expect, type Locator } from '@playwright/test';

/** Bring a reading into its panel with the mouse wheel alone, as a captain would. */
export async function wheelTo(target: Locator) {
  const page = target.page();
  // A phone shows the page zoomed out: the window is taller than the glass.
  const middle = (await page.evaluate(() => window.innerHeight)) / 2;
  let settled = false;
  let nudge = 80;
  await expect(async () => {
    const box = (await target.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, middle);
    if (Math.abs(y - middle) > 60) await page.mouse.wheel(0, Math.max(-240, Math.min(240, y - middle)));
    else if (settled) {
      // At the middle of the glass and still cut by its panel: small turns, down then up.
      await page.mouse.wheel(0, nudge);
      nudge = -nudge;
    } else settled = true;
    await expect(target).toBeInViewport({ ratio: 0.99, timeout: 500 });
  }).toPass({ timeout: 20_000 });
}
