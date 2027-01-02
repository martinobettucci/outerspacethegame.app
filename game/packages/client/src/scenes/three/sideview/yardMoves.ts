/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 */
/** The clocks of the shipyard. Every curve starts and stops with no speed and no jerk. */
import { smooth } from './workshopPlan';

const wrap = (t: number, lap: number) => ((t % lap) + lap) % lap;
const go = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

/** Height of what lies under the weld head, from the near side of a hull to its middle. Values in steps of `CELL`. */
export const CELL = 0.1, HALF = 90;
export class Relief {
  readonly top = new Float32Array(HALF * 2).fill(-Infinity);
  /** One edge of the surface, seen along the hull. `z` is measured from the middle of the slip. */
  edge(z0: number, y0: number, z1: number, y1: number) {
    if (z0 > z1) [z0, y0, z1, y1] = [z1, y1, z0, y0];
    const a = Math.max(0, Math.floor(z0 / CELL) + HALF), b = Math.min(HALF * 2 - 1, Math.floor(z1 / CELL) + HALF);
    for (let i = a; i <= b; i++) {
      const lo = Math.max(z0, (i - HALF) * CELL), hi = Math.min(z1, (i - HALF + 1) * CELL), at = (z: number) => (z1 - z0 < 1e-6 ? Math.max(y0, y1) : y0 + ((y1 - y0) * (z - z0)) / (z1 - z0));
      this.top[i] = Math.max(this.top[i]!, at(lo), at(hi));
    }
  }
  /** The highest point within `reach` metres of `z`. */
  over(z: number, reach = 0) { let n = -Infinity; for (let i = Math.max(0, Math.floor((z - reach) / CELL) + HALF), end = Math.min(HALF * 2 - 1, Math.floor((z + reach) / CELL) + HALF); i <= end; i++) n = Math.max(n, this.top[i]!); return n; }
}
/** A point of the seam: from the middle of the slip towards the front, and its height. */
export type Point = readonly [z: number, y: number];
/** The seam that the head can follow: the longest run of the upper side of the hull with no step, nothing
 * above its tip, and heights that the mast reaches. It goes from the side towards the middle. */
export function seamOf(relief: Relief, { low, high }: { low: number; high: number }): Point[] {
  const runs: Point[][] = [[]];
  for (let i = HALF * 2 - 1; i >= HALF; i--) {
    const z = (i - HALF + 0.5) * CELL, y = relief.over(z, 0.05), clear = relief.over(z, 0.3) - y < 0.42 && y >= low && y <= high, run = runs.at(-1)!, last = run.at(-1);
    if (!clear || (last && Math.abs(y - last[1]) > 0.17)) { if (run.length) runs.push([]); if (!clear) continue; }
    runs.at(-1)!.push([z, y]);
  }
  const long = (run: readonly Point[]) => lengthOf(run);
  const best = runs.reduce((a, b) => (long(b) > long(a) ? b : a));
  // The tip rounds off what the cells have cut into small steps, and never goes under the surface.
  return best.map(([z, y], i) => { const near = best.slice(Math.max(0, i - 2), i + 3), mean = near.reduce((n, p) => n + p[1], 0) / near.length; return [z, Math.max(y, mean)] as const; });
}
/** Under this length there is no seam. Metres. */
export const SHORTEST = 0.25;
export const lengthOf = (run: readonly Point[]) => run.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - run[i - 1]![0], p[1] - run[i - 1]![1]) : 0), 0);
export function pointAt(run: readonly Point[], far: number): Point {
  let left = far;
  for (let i = 1; i < run.length; i++) {
    const [a, b] = [run[i - 1]!, run[i]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l) { const k = l ? left / l : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    left -= l;
  }
  return run.at(-1)!;
}

/** Metres that the head keeps over the surface between two passes. */
export const CLEAR = 0.5, SPEED = 0.17, BACK = 0.55;
export const passOf = (length: number) => { const weld = Math.max(3, length / SPEED), back = Math.max(2.5, length / BACK); return { down: 2.2, weld, up: 1.8, back, rest: 1.4, lap: 2.2 + weld + 1.8 + back + 1.4 }; };
/** One pass of the weld head at full pace: down, along the seam, up and back. `on`: the tip touches. */
export function weldAt(clock: number, length: number): { far: number; lift: number; on: boolean } {
  const { down, weld, up, back, lap } = passOf(length), t = wrap(clock, lap), a = down, b = a + weld, c = b + up, d = c + back;
  // The tip leaves and meets the surface on the spot: it moves along only between the two.
  const far = length * (go(t, a + 0.4, b - 0.4) - go(t, c, d));
  return { far, lift: CLEAR * (1 - go(t, 0.2, a) + go(t, b, c)), on: t >= a && t <= b };
}

/** The crane at full pace: a plate out of its bay, along the rail, into the holder of the portal, and back empty. */
export const TRAVEL = 0.95, HOIST = 4.4;
export const haulOf = (way: number) => { const travel = Math.max(4, way / TRAVEL); return { travel, lap: 4 * HOIST + 2 * travel + 5 }; };
export function haulAt(clock: number, way: number): { way: number; down: number; full: boolean } {
  const { travel, lap } = haulOf(way), t = wrap(clock, lap), a = HOIST, b = a + 1, c = b + HOIST, d = c + travel, e = d + HOIST, f = e + 1.5, g = f + HOIST, h = g + travel;
  return { way: go(t, c, d) - go(t, g, h), down: go(t, 0, a) - go(t, b, c) + go(t, d, e) - go(t, f, g), full: t >= a + 0.5 && t < e + 0.75 };
}

/** The rolls take a plate to and fro. Metres of its middle from the middle of the line. */
export const ROLL_LAP = 24;
export const rolledAt = (clock: number) => { const t = wrap(clock, ROLL_LAP); return 1.05 * (2 * (go(t, 0.6, 11) - go(t, 12.6, 23)) - 1); };
/** The gauge goes along the hull and back. From 0 to 1. */
export const gaugeAt = (clock: number, lap: number) => { const t = wrap(clock, lap) / lap; return smooth(t * 2.1 - 0.05) - smooth(t * 2.1 - 1.05); };
