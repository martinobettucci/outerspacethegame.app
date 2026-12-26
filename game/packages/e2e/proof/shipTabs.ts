/** @spec docs/BACKLOG.md#O1-63 | docs/BACKLOG.md#O6-41 | docs/OVERHAUL.md §O6.41 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { expect, type Locator, type Page } from '@playwright/test';

/** The names a captain reads on the tabs of a ship, in both languages. */
const titles = {
  Flight: /^(Flight|Vol)$/,
  Berth: /^(Berth|Quai)$/,
  Hold: /^(Hold|Soute)$/,
  Cabin: /^(Cabin|Cabine)$/,
  Trade: /^(Trade|Commerce)$/,
  Systems: /^(Systems|Systèmes)$/,
};
export type ShipTab = keyof typeof titles;

export const shipTab = (panel: Page | Locator, name: ShipTab) =>
  panel
    .getByRole('tablist', { name: /^(Ship instruments|Instruments de bord)$/ })
    .getByRole('tab', { name: titles[name] });

/** Open the family that holds an order, as a captain would before giving it.
 * A ship with a single family has no tabs, and its orders are already in view. */
export async function openTab(
  panel: Page | Locator,
  name: ShipTab,
  { press = 'click', timeout = 30_000 }: { press?: 'click' | 'tap'; timeout?: number } = {},
) {
  const family = panel.locator('[data-bank="' + name + '"]');
  await expect(async () => {
    if (!(await family.isVisible())) await shipTab(panel, name)[press]({ timeout: 2_000 });
    await expect(family).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout });
  return family;
}
