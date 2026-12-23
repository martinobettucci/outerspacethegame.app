/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import {
  HARVEST_D_MAX_PC,
  HARVEST_D_SAFE_PC,
  harvestYieldPerDay,
  harvestHullDamagePerDay,
} from '@atg/shared';

type Point = { x: number; y: number };
export const COLLECTOR_STEP = 0.25;
export const WORK_MAX = HARVEST_D_MAX_PC - COLLECTOR_STEP;
export const WORK_DEFAULT = HARVEST_D_SAFE_PC;

// Point on the near side of the star. Rounding the navigation target to
// two decimals can inadvertently put the ship inside the heat limit.
export function collectorFix(from: Point, star: Point, radius: number) {
  const dx = from.x - star.x,
    dy = from.y - star.y;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || !Number.isFinite(radius) || radius < COLLECTOR_STEP || radius > WORK_MAX)
    throw RangeError('Outside the working envelope');
  // Apply a tiny outward allowance at the exact limit, well below a
  // coordinate display increment. This keeps the server and preview aligned.
  const r = radius === WORK_DEFAULT ? radius + 1e-8 : radius;
  return { x: star.x + r * (length ? dx / length : 1), y: star.y + r * (length ? dy / length : 0) };
}
export function approachRates(d: number) {
  return { yieldPerDay: harvestYieldPerDay(d), wear: harvestHullDamagePerDay(d) };
}
