/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/ANIMATION.md §16 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { TAU } from './atelier';
import type { Footprint } from './chartTraffic';
import type { PanelRect } from './placeBadges';

/** One slow turn, in seconds. */
export const ORBIT_PERIOD = 90;
const clearance = 12;
const start = -0.64;

export type Plate = { x: number; y: number; w: number; h: number };
const smooth = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};

/** The path widens where the name plate of the world sits, so a hull never
 * slides under it. It is continuous: no jump at the edge of the plate. */
export function orbitReach(base: number, angle: number, hull: number, plate?: Plate) {
  if (!plate) return base;
  const dx = plate.x,
    dy = plate.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return base;
  const away = distance + plate.h / 2 + hull + 4;
  if (away <= base) return base;
  const bearing = Math.atan2(dy, dx);
  const half = Math.atan2(plate.w / 2 + hull, away);
  const off = Math.abs(((((angle - bearing) % TAU) + TAU * 1.5) % TAU) - Math.PI);
  // A straight run past the plate, then back to the ring.
  const run = away / Math.cos(Math.min(off, half));
  return base + (run - base) * (1 - smooth((off - half) / 0.7));
}

/** Evenly spaced places on one or more rings around the disc. Time zero is
 * the still picture that reduced motion keeps. */
export function orbitLane(
  disc: Footprint,
  index: number,
  count: number,
  hull: number,
  seconds: number,
  plate?: Plate,
): Footprint & { angle: number } {
  let first = 0,
    lane = 0,
    base = disc.r + hull + clearance;
  let seats = Math.max(1, Math.floor((TAU * base) / (hull * 2 + 8)));
  while (index - first >= seats) {
    first += seats;
    lane++;
    base += hull * 2 + 6;
    seats = Math.max(1, Math.floor((TAU * base) / (hull * 2 + 8)));
  }
  const share = Math.min(seats, count - first);
  const angle = start + (TAU * (index - first)) / share + lane * 0.4 + (seconds * TAU) / ORBIT_PERIOD;
  const reach = orbitReach(base, angle, hull, plate);
  return { x: disc.x + reach * Math.cos(angle), y: disc.y + reach * Math.sin(angle), r: hull, angle };
}

/** The outermost ring that `count` craft use around one world. A world
 * without any craft still keeps the room of its first ring.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export function outerRing(r: number, count: number, hull: number) {
  let base = r + hull + clearance,
    left = count;
  for (;;) {
    left -= Math.max(1, Math.floor((TAU * base) / (hull * 2 + 8)));
    if (left <= 0) return base;
    base += hull * 2 + 6;
  }
}

export type WorldMark = { id: string; count: number; x: number; y: number };
export const MARK = { w: 46, h: 36 };
/** The place of the marks, as discs that a debris field avoids.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export const markDiscs = (marks: readonly WorldMark[]): Footprint[] =>
  marks.map(({ x, y }) => ({ x, y, r: Math.hypot(MARK.w, MARK.h) / 2 }));
/** A mark sits on the shoulder of its world. It takes another shoulder when a
 * name plate, a panel or another mark is already there, and is never dropped. */
export function placeMarks(
  discs: readonly (Footprint & { id: string })[],
  held: ReadonlyMap<string, number>,
  taken: readonly PanelRect[],
  frame: { width: number; height: number },
): WorldMark[] {
  const used = [...taken];
  const marks: WorldMark[] = [];
  for (const disc of discs) {
    const count = held.get(disc.id);
    if (!count) continue;
    if (disc.x < -disc.r || disc.y < -disc.r) continue;
    if (disc.x > frame.width + disc.r || disc.y > frame.height + disc.r) continue;
    const reach = Math.max(0, disc.r - 9) * Math.SQRT1_2;
    // Beside a tiny symbol the mark must not cover the disc itself.
    const dx = reach + (disc.r < 26 ? MARK.w / 2 : 0),
      dy = reach + (disc.r < 26 ? MARK.h / 2 : 0);
    let best = Infinity,
      choice = { x: 0, y: 0, w: MARK.w, h: MARK.h };
    for (const [sx, sy] of [[1, -1], [1, 1], [-1, -1], [-1, 1]] as const) {
      const box = {
        x: disc.x + sx * dx - MARK.w / 2,
        y: disc.y + sy * dy - MARK.h / 2,
        w: MARK.w,
        h: MARK.h,
      };
      let covered = 0;
      for (const other of used) {
        const w = Math.min(box.x + box.w, other.x + other.w) - Math.max(box.x, other.x);
        const h = Math.min(box.y + box.h, other.y + other.h) - Math.max(box.y, other.y);
        if (w > 0 && h > 0) covered += w * h;
      }
      if (covered < best) {
        best = covered;
        choice = box;
      }
    }
    used.push(choice);
    marks.push({ id: disc.id, count, x: choice.x + MARK.w / 2, y: choice.y + MARK.h / 2 });
  }
  return marks;
}
