/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§14, 17 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import type { HullSize } from '@atg/shared';
import { portBerths } from '../berthPlan';

/** The front apron of the port, in its own axes: r runs along the terminal,
 * f leaves it. One tile is one unit. The model, the docked hulls and any
 * later interior read the same table. */
export interface BerthSpot {
  index: number;
  size: HullSize;
  radius: number;
  r: number;
  f: number;
  x: number;
  z: number;
  /** Bow outwards, half turned towards the camera. */
  yaw: number;
}
export const BERTH_DECK = 0.122;
const slots: Record<HullSize, { r: number; f: number; radius: number }> = {
  s: { r: 0.1, f: 0.42, radius: 0.075 },
  m: { r: 0.36, f: 0.12, radius: 0.095 },
  l: { r: 0.125, f: 0.17, radius: 0.12 },
};

export function berthSpots(level: number): BerthSpot[] {
  const seen: Record<HullSize, number> = { s: 0, m: 0, l: 0 };
  return portBerths(level).map((size, index) => {
    const slot = slots[size];
    const side = seen[size]++ % 2 ? 1 : -1;
    const r = side * slot.r;
    return {
      index,
      size,
      radius: slot.radius,
      r,
      f: slot.f,
      x: (r + slot.f) * Math.SQRT1_2,
      z: (slot.f - r) * Math.SQRT1_2,
      yaw: -Math.PI / 4 + side * 0.6,
    };
  });
}
