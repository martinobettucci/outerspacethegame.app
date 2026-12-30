/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import type { Gap, Room } from './frame';
import type { Stairs } from './gait';
import { levelOf } from './sidePlan';
import { WHEEL } from './tools';
import type { V3 } from './kit';

/** Metres. The plotting table, the great dish, its pointing desk, the bench, the plates: from what
 * the sky gives to what is kept of it. A level only adds to the right, and what was there never moves. */
export const telescopeRoom = (level: number): Room => ({ length: [34, 46, 57][levelOf(level) - 1]!, depth: 14, height: [13, 13.2, 13.4][levelOf(level) - 1]! });

export const DUTY = { x: 1.2, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: telescopeRoom(level).length - 1.3, z: -6.2 });

/** A round table that leans towards the hall, like the page of a book on a stand. */
const LEAN = (58 * Math.PI) / 180, FACE = 2.3, FOOT = { y: 0.75, z: -5.9 };
export const TABLE = { x: 6.4, y: FOOT.y + FACE * Math.sin(LEAN), z: FOOT.z - FACE * Math.cos(LEAN), radius: FACE, lean: LEAN, /** The drawing keeps this far from the rim. */ sky: 2.12 } as const;
/** A point of the table, `u` to the right and `v` down its face, `lift` over it. */
export const onTable = (u: number, v: number, lift = 0): V3 => [TABLE.x + u, TABLE.y - v * Math.sin(LEAN) + lift * Math.cos(LEAN), TABLE.z + v * Math.cos(LEAN) + lift * Math.sin(LEAN)];
/** A narrow desk on each side of the table, for the hands of whoever plots. `stands`: from their feet to the desk. */
export const PLOT = { z: -6.6, left: 3.85, right: 8.95, stands: 0.5, top: 0.98, deep: 0.62 } as const;

/** The great dish of the colony. `scale`: metres for one unit of its model. `deck`: top of the
 * fixed part, where the turntable lies. The model has its own deck at `from`. */
export const MOUNT = { x: 14.6, z: -8.3, scale: 10.5, deck: 4.35, from: 0.355, foot: 1.8, top: 1 } as const;
export const mounted = (y: number) => MOUNT.deck + (y - MOUNT.from) * MOUNT.scale;
/** What the turning part passes through: no head and no lamp may be in there. `sweepOf` measures it. */
export const SWEEP = { radius: 4.3, low: 4.3, high: 10.1 } as const;

/** Landing of the hand drive, on the right of the mount and under the lowest point of the dish. */
export const LANDING = { y: 2.4, from: MOUNT.x + 1.8, to: MOUNT.x + 3.35, half: 0.75, post: { x: MOUNT.x + 2.65, y: 2.4, z: MOUNT.z, face: -Math.PI / 2 } } as const;
const STEPS = { count: 12, run: 0.27, rise: 0.2 } as const;
export const STAIRS: Stairs = { x: LANDING.to + STEPS.count * STEPS.run, z: MOUNT.z, yaw: -Math.PI / 2, ...STEPS, y: 0 };
export const STAIR_HALF = 0.5;
export const HAND_WHEEL = { x: LANDING.post.x - WHEEL.ahead, y: LANDING.y + WHEEL.height, z: MOUNT.z } as const;

/** Whoever points the dish looks at it over the desk. */
export const POINTING = { x: 22.7, z: -6.4, stands: 0.5, top: 0.98, deep: 1.3 } as const;
export const stands = [{ x: 24.3, z: -11.4 }, { x: 25.8, z: -11.4 }] as const;
/** The bench of the workshop, with its arm: the same accessories are made there. */
export const BENCH_X = 27.6;
/** Where the plates are read, and where they are kept. */
export const LIGHT_TABLE = { x: 31.2, z: -8.3, width: 1.5, depth: 0.7, top: 0.98 } as const;
export const ARCHIVE = { from: 29.5, to: 32.7, z: -13, depth: 0.5, tiers: [0.5, 1.15, 1.8, 2.45] } as const;

/** Second level: the comparison dish with its desk, and the weather desk under its cupola. */
export const SIDE_DISHES = [{ x: 38.4, z: -8.6, yaw: 0.95 }, { x: 48.6, z: -8.6, yaw: 0.6 }] as const;
export const SIDE_DISH = { foot: 2.35, scale: 12.5 } as const;
export const COMPARE = { x: 36.4, z: -6.6, stands: 0.5, top: 0.98, deep: 0.62 } as const;
export const WEATHER = { x: 42.4, z: -8.6, top: 0.98, depth: 0.5, width: 1.7, cupola: 1.35 } as const;
/** Third level: the phase column, the cold tanks, the mast of the uplink. */
export const PHASE = { x: 51.2, z: -9, radius: 0.42, height: 3.4, desk: -7.9, top: 0.98, depth: 0.3 } as const;
export const TANKS = { x: [53.3, 54.6], z: -9.4, radius: 0.5, height: 3.1 } as const;
export const MAST = { x: 55.9, z: -11.8, height: 9.6 } as const;

/** The one opening: as wide as the dish turns. Its lower part is closed by a parapet. */
export const OPENING: Gap = { x: MOUNT.x, width: 9.2, height: 10.6 };
export const PARAPET = 2.6;
export const gapsOf = (_level: number): Gap[] => [OPENING];

/** Behind a barrier in the first view: a cracked petal of the dish, or the new one that comes with the works. */
export const TROUBLE = { x: 12.2, z: -4.6, hx: 0.95, hz: 0.45 } as const;
