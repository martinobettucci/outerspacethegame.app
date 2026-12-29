/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { expect, type Locator } from '@playwright/test';
import { JUNK_HIT_MAX_HP } from '@atg/shared';

const figure = (text: string) => Number(text.replace(',', '.'));

/** The hull points on the gauge of a ship, in either language. */
export async function hullPoints(panel: Locator) {
  const gauge = panel.getByRole('region', { name: /^(Hull|Coque)$/ });
  await expect(gauge).toBeVisible({ timeout: 25_000 });
  return figure(/([\d.,]+)\s*\/\s*[\d.,]+/.exec(await gauge.innerText())![1]!);
}

/** The cost announced under the key of the next landing or take-off. */
export async function overhead(panel: Locator, order: string) {
  const line = panel.getByText(new RegExp('^(Debris overhead|Débris au-dessus du port) · ' + order));
  await expect(line).toBeVisible({ timeout: 25_000 });
  const hp = figure(/−([\d.,]+)/.exec(await line.innerText())![1]!);
  expect(hp).toBeGreaterThan(0);
  expect(hp).toBeLessThanOrEqual(JUNK_HIT_MAX_HP);
  return hp;
}
