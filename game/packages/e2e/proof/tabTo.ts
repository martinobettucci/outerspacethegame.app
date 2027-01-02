/** @spec docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
import { expect, type Locator } from '@playwright/test';

/** Tab until the control holds the focus, as a captain without a pointer would. */
export async function tabTo(target: Locator) {
  const page = target.page();
  await expect(target).toBeAttached();
  for (let i = 0; i < 260 && !(await target.and(page.locator(':focus')).count()); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}
