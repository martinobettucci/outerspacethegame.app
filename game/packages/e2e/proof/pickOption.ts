/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 */
import { expect, type Locator } from '@playwright/test';

/** A native list as a captain uses it: click it, walk down with the arrows, Enter.
 * `wanted` is the value of an entry, or its rank in the list. */
export async function pickOption(list: Locator, wanted: string | number) {
  const page = list.page();
  const entry = typeof wanted === 'number'
    ? list.locator('option').nth(wanted)
    : list.locator(`option[value="${wanted}"]`);
  await expect(entry).toBeEnabled();
  const value = await entry.evaluate((o) => (o as HTMLOptionElement).value);
  // The arrows skip the entries that cannot be chosen.
  const steps = await list
    .locator('option:not([disabled])')
    .evaluateAll((all, v) => all.findIndex((o) => (o as HTMLOptionElement).value === v), value);
  await list.click();
  await page.keyboard.press('Home');
  for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list).toHaveValue(value);
}
