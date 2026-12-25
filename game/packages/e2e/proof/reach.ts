/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | CLAUDE.md §16 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** What a player does to read further down a panel or to reach a control
 * without the mouse. */
import { expect, type Locator, type Page } from '@playwright/test';

/** Turn the wheel over the panel until the target is well in view. */
export async function reveal(page: Page, target: Locator) {
  const { height } = page.viewportSize()!;
  let before = Number.NaN;
  for (let turn = 0; turn < 30; turn++) {
    const box = (await target.boundingBox())!;
    const offset = box.y + box.height / 2 - height * 0.53;
    // Stop when it stands in the middle, or when the panel is at its end.
    if (Math.abs(offset) < height * 0.12 || box.y === before) break;
    before = box.y;
    await page.mouse.move(box.x + box.width / 2, height * 0.5);
    await page.mouse.wheel(0, Math.min(260, Math.max(-260, offset)));
    await page.waitForTimeout(180);
  }
  await expect(target).toBeInViewport({ ratio: 0.9 });
}

/** Walk with Tab from wherever the focus is. */
export async function tabTo(page: Page, target: Locator) {
  for (let step = 0; step < 90; step++) {
    if (await target.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}
