/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** On a low screen the camera keys are one bar while a panel is open: a player
 * presses it once before using a key. Elsewhere nothing has to be done. */
import type { Locator, Page } from '@playwright/test';

export async function cameraKeys(root: Page | Locator, press = (bar: Locator) => bar.click()) {
  const bar = root.locator('.console-line[aria-expanded="false"]').filter({ visible: true }).first();
  if (await bar.count()) await press(bar);
}
