/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import { levelOf } from './sidePlan';

/** Metres. The wing of the bench, the dome, then the guidance wings: one more at each level.
 * What was there never moves and never grows. */
export const obsRoom = (level: number): Room => ({ length: [32, 42, 52][levelOf(level) - 1]!, depth: 14, height: 10.4 });

export const DUTY = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: obsRoom(level).length - 1.3, z: -6.2 });

/** The dome on its drum. `track`: height of the brass ring on which the petals turn on the colony. */
export const DOME = { x: 14, z: -7.7, radius: 6.2, track: 3.6 } as const;
export const RAD = Math.PI / 180;
/** Seams of the petals behind the sight, in degrees: 0 looks at the hall, 90 to the right, 180 to the back. */
export const SEAMS = [90, 120, 150, 180, 210, 240, 270] as const;
/** The sector without petals: the sky of this world is seen through it. */
export const SLIT = 2;
/** The petal that breaks, right over the place of a trouble. */
export const LOST = 4;
/** Heights of the rows of petals over the track, in degrees. */
export const ROWS = [0, 26, 51, 75] as const;
/** The crown stays open under clear panes: only ribs go higher than the second row. */
export const PETALS = 2;
/** A point of the ball of the dome, seen from its middle. */
export const onDome = (deg: number, el: number, r: number = DOME.radius): [number, number, number] =>
  [DOME.x + Math.sin(deg * RAD) * Math.cos(el * RAD) * r, DOME.track + Math.sin(el * RAD) * r, DOME.z + Math.cos(deg * RAD) * Math.cos(el * RAD) * r];

/** The sight on its pier. `y`: its pivot. `eye` and `tail`: length before and behind it. Nobody goes inside `clear`. */
export const SIGHT = { x: DOME.x, z: DOME.z, y: 5.75, eye: 2, tail: 1.15, pier: 4.1, clear: 2.2 } as const;
/** Where it looks while nothing comes, as on the colony, and how it swings. Angles in radians. */
export const REST = { bearing: Math.PI - Math.atan2(0.26, 0.64), rise: Math.atan2(0.72, Math.hypot(0.26, 0.64)) } as const;
/** `rise`: for a target with a bearing. `over`: for one over the world itself. [TUNE] */
export const AIM = { rise: 52 * RAD, over: 84 * RAD, turn: 8 * RAD, turnFor: 32, nod: 3 * RAD, nodFor: 16 } as const;
/** Seconds of one turn of the sweep. [TUNE] */
export const SWEEP = 9;

/** The guidance table leans towards the hall. `y`: height of its middle. */
export const TABLE = { x: 14, z: -4.4, y: 1.14, radius: 1.55, lean: 0.5, edge: 1.42, inner: 0.34 } as const;
/** The narrow desks at both sides of the table, and where whoever plots stands. */
export const RAIL = { dx: 1.98, width: 0.28, deep: 1, top: 1, stands: 0.5 } as const;
/** A point of the table: `u` to the east, `v` to the south, in shares of its edge, `up` over the glass in metres. */
export function onTable(u: number, v: number, up = 0): [number, number, number] {
  const { x, y, z, edge, lean } = TABLE, s = Math.sin(lean), c = Math.cos(lean);
  return [x + u * edge, y - v * edge * s + up * c, z + v * edge * c + up * s];
}
/** Where a ship lies on the table. Over the world itself, it takes a place on the small ring in the middle: `rank` of `all`. */
export function shipAt({ dx, dy }: { dx: number; dy: number }, range: number, rank = 0): [number, number] {
  const u = dx / range, v = dy / range, r = Math.hypot(u, v);
  if (r >= TABLE.inner) return r > 1 ? [u / r, v / r] : [u, v];
  // Close to the world the numbers of the garrisons would hide it: it keeps its bearing and moves out to the ring.
  const way = r > 1e-3 ? Math.atan2(v, u) : -Math.PI / 2 + rank * 0.9;
  return [Math.cos(way) * TABLE.inner, Math.sin(way) * TABLE.inner];
}
/** The garrisons stand round the middle of the table, in the order of their numbers. */
export const postAt = (i: number, all: number, r = 0.2): [number, number] => (all < 2 ? [0, 0] : [Math.sin((i / all) * Math.PI * 2) * r, -Math.cos((i / all) * Math.PI * 2) * r]);

/** The bench of the two accessories. Its arm stands behind it, on the axis of the workshop. */
export const BENCH = { x: 4.9, z: -7.75, top: 0.45, width: 2.2, depth: 1.5 } as const;

/** Desks of the guidance wing, then of the second feed. One reads the chart on the wall behind them. */
export const DESK = { z: -8.4, top: 1.02, depth: 0.86, width: 2.3 } as const;
export const desksAt = (level: number) => [22.9, 26.3, ...(levelOf(level) > 1 ? [32.6, 35.9] : [])];
/** Desks that are lit: the share of the service, never none while somebody serves. */
export const litDesks = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.floor(all * Math.min(1, share) + 1e-6)));
export const CHART = { x: 24.6, y: 2.75, z: -13.945, width: 5.6, height: 2.5 } as const;

/** The second feed, from the second level: a receiver whose ring follows the sight. */
export const FEED = { x: 38.9, z: -9.9, radius: 0.85, ring: 2.5, height: 3.7 } as const;
/** The timing hall, at the third level: one column for each spire, and the lamp where they meet. */
export const TIMING = { x: [43.3, 45.9, 48.5], z: -9.9, radius: 0.42, height: 2.9, lamp: { x: 45.9, y: 4.15, z: -8.4 }, desk: { x: [44.6, 47.2], z: -6.9 } } as const;
/** Spires over the wings: where, and the height of their red tip. */
export const SPIRES = [{ x: 28, z: -10.6, tip: 8.6 }, { x: 37.4, z: -11.4, tip: 9.4 }, { x: 45.9, z: -11.4, tip: 10.2 }] as const;

/** Wings beside the dome: from, to, and the height under the roof. */
export const wingsAt = (level: number): [number, number, number][] => ([[0, DOME.x - DOME.radius, 4.7], [DOME.x + DOME.radius, 30.6, 4.7], [30.6, 41, 5.2], [41, 52, 5.8]] as [number, number, number][])
  .slice(0, levelOf(level) + 1).map(([a, b, h], i, all) => [a, i && i === all.length - 1 ? obsRoom(level).length : b, h]);

/** Behind a barrier in the first view: the broken petal under its gap. */
export const TROUBLE = { x: 9.2, z: -5.6, hx: 0.95, hz: 0.6 } as const;
