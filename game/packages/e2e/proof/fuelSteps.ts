/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
import { expect, type Locator } from '@playwright/test';
import { wheelTo } from './wheelTo';

/** An immediate purchase on a short tank can need a decision. A whole
 * port bill must be read again after choosing the last line's fuel. */
export async function acceptFuelException(scope: Locator, touch = false) {
  const warnings = scope.locator('.fuel-tender__exception');
  for (const warning of await warnings.all()) {
    await expect(warning.getByRole('alert')).toBeVisible();
    const box = warning.getByRole('checkbox');
    await expect(box).toBeVisible();
    if (await box.isChecked()) continue;
    await wheelTo(box);
    if (touch) await box.tap();
    else await box.click();
    await expect(box).toBeChecked();
  }
}
