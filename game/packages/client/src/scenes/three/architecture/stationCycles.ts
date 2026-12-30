/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { medicine } from '../../../tradeSites';
import { hold, passage } from './factoryCycles';

/** The plot, the section and their microphone read these strokes on the
 * same sixteen seconds of process time. Positions are fractions of travel. */
const packHeight = { med_1: .012, med_2: .029, med_3: .04 } as const;
const shoeTravel = { med_1: .047, med_2: .041, med_3: .037 } as const;
export const dosing = {
  drop: (recipe?: string | null) => .251 - (.166 + (medicine(recipe) ? packHeight[recipe] : 0)),
  shoe: (recipe?: string | null) => medicine(recipe) ? shoeTravel[recipe] : 0,
  head: (t: number) => hold(t, .5, 2, 4, 5),
  lift: (t: number) => hold(t, 2, 5, 9.5, 13),
  gate: (t: number) => hold(t, 5, 6, 14.5, 15.5),
  tray: (t: number) => hold(t, 6.25, 9.25, 11.25, 14.25),
};
export const study = {
  turn: (t: number) => (Math.floor(t / 4) + passage(t % 4, .15, 1.65)) / 4,
  lens: (t: number) => hold(t % 4, 1.8, 2.45, 3.15, 3.85),
  file: (t: number) => hold(t, 1, 4, 9, 12),
  scan: (t: number) => hold(t, 0, 7, 8, 16),
};
export const care = {
  scan: (t: number) => hold(t, .5, 6.5, 8.5, 14.5),
  lift: (t: number) => hold(t, 2.5, 6.5, 10.5, 14.5),
};
/** Centre when the local reading reports no price or pool. A listing may
 * still be using this slot. A mark is never proof of a trade or a bid. */
export function priceMark(bits: number | undefined, index: number) {
  const value = ((bits ?? 0) >> (2 * index)) & 3;
  return value === 1 ? -1 : value === 2 ? 1 : 0;
}
export const quote = {
  tilt: (t: number) => hold(t, .25, 2, 4, 6) - hold(t, 8.25, 10, 12, 14),
  flap: (t: number) => hold(t, 6, 7.5, 8.5, 10),
};
export const limits = {
  read: (t: number) => hold(t, 0, 6, 8, 14),
  check: (t: number) => hold(t, 1.5, 7.5, 9.5, 15.5),
  lift: (t: number) => hold(t, 2, 6, 10, 14),
  total: (t: number) => passage(t, 6.25, 7.75) + passage(t, 14.25, 15.75),
};
