/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** The board of the recruitment screen, played with a mouse or a finger. */
import { expect, type Locator, type Page } from '@playwright/test';

export const podTile = (page: Page, good: string) => page.locator(`.pod-tile[data-good="${good}"]`);
export const podKey = (page: Page) => page.locator('.recruit-open');

/** Press the tile of a good, after opening the fold that holds the goods not in store. */
export async function payWith(page: Page, good: string, press: (at: Locator) => Promise<void> = (at) => at.click()) {
  await expect(page.locator('.pod-tile').first()).toBeVisible({ timeout: 30_000 });
  const tile = podTile(page, good);
  if (!(await tile.count())) await press(page.locator('.pod-fold'));
  await press(tile);
  await expect(tile.getByRole('radio')).toBeChecked();
}
