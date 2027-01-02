/** @verifies docs/BACKLOG.md#O2-49 | docs/BALANCE_LOG.md Round 37 | docs/GAME_BOOK.md §22 */
import { expect, it } from 'vitest';
import { flareDaysLeft, flareFloorDays, SMALLEST_STAR_STOCK_U, starFlareStudy } from './starFlareRound.js';

it('measures the time left when the smallest star starts to flare', () => {
  // 1 % is 25,000 u: 208 days for one harvester at best yield, two for a hundred.
  expect(flareDaysLeft(SMALLEST_STAR_STOCK_U, 0.01, 1, 0)).toBeCloseTo(208.33, 2);
  expect(flareDaysLeft(SMALLEST_STAR_STOCK_U, 0.01, 100, 0)).toBeCloseTo(2.08, 2);
  expect(flareDaysLeft(SMALLEST_STAR_STOCK_U, 0.2, 1, 0)).toBeCloseTo(4166.67, 2);
  const [, , safe, beyond] = starFlareStudy();
  expect(safe!.yieldPerDay).toBeCloseTo(16.875, 3);
  expect(safe!.days[0]!.left.map(Math.round)).toEqual([1481, 7407, 29630]);
  expect(beyond!.yieldPerDay).toBeCloseTo(16.763, 3);
});

it('measures the wear of a hull that stays beside a long flare', () => {
  expect(flareFloorDays({ distancePc: 5, climateField: false })).toBeCloseTo(19.75, 2);
  expect(flareFloorDays({ distancePc: 5, climateField: true })).toBeCloseTo(9.875, 3);
  expect(flareFloorDays({ distancePc: 5, climateField: true, radiativeWearMult: 0.25 })).toBeCloseTo(39.5, 2);
  expect(flareFloorDays({ distancePc: 4, climateField: true, pumping: true })).toBeCloseTo(79 / 11.2, 2);
  // Just outside the hazard radius the flare costs nothing.
  expect(flareFloorDays({ distancePc: 5.01, climateField: false })).toBe(Infinity);
});
