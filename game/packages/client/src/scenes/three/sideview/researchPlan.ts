/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** Where everything of a research center stands, in metres. No drawing here: the crew, the picture and
 * the checks read the same places. */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';

/** A level only adds to the right. What was there never moves and never grows. */
export const researchRoom = (level: number): Room => ({ length: [32, 44, 56][levelOf(level) - 1]!, depth: 14, height: 14.2 });
export const DUTY = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: researchRoom(level).length - 1.3, z: -6.2 });

/** The axis of the building: table, beam and pyramid stand on it. */
export const CENTER = { x: 15, z: -7.5 } as const;
/** The pyramid of the colony, point down: `scale` metres for one unit of its model. */
export const PYRAMID = { scale: 18, tip: 5.4, low: 0.32, high: 0.71, slope: 0.4 } as const;
/** Metres over the floor of a height of the model, and the half width of the pyramid there. */
export const heightAt = (y: number) => PYRAMID.tip + PYRAMID.scale * (y - PYRAMID.low);
export const halfAt = (y: number) => PYRAMID.scale * (0.02 + PYRAMID.slope * (y - PYRAMID.low));
/** Where a blue band is on its slope, `u` from 0 to 1: the way of the colony model. */
export const bandAt = (u: number) => { const y = 0.403 + 0.275 * u; return { y: heightAt(y), out: halfAt(0.403) + PYRAMID.scale * (0.011 + 0.11 * u) }; };

/** The reading table. Its carousel carries four samples, and the lens comes down over the one in front. */
export const TABLE = { radius: 1.6, top: 0.95, plate: 1.3, samples: 0.94, sample: 1.06 } as const;
export const LENS = { z: CENTER.z + TABLE.samples, post: 1.92, beam: 2.7, low: 1.98, travel: 0.46 } as const;
/** The index of the table: a narrow desk in front of it. */
export const INDEX = { z: -5.68, depth: 0.3, width: 1.1, top: 0.98 } as const;
/** Hands on a top of `depth`, the person this far behind its near edge. */
export const STANDS = 0.36;

/** The wall is the crescent: piers and windows by turns, lower towards both ends. */
export const WALL = { pitch: 2.3, scale: 26, front: -13.1, pier: 2.4, window: 1.8, sill: 0.9 } as const;
export const wallHigh = (k: number) => WALL.scale * (0.33 - 0.16 * (k / 6) ** 2);
export const piers = [-6, -4, -2, 0, 2, 4, 6].map((k) => ({ x: CENTER.x + k * WALL.pitch, height: wallHigh(k) }));
const bays: readonly Gap[] = [-5, -3, -1, 1, 3, 5].map((k) => ({ x: CENTER.x + k * WALL.pitch, width: WALL.window, height: Math.round((wallHigh(k) - 1.05) * 10) / 10 }));
/** Every window: `height` is its top, its foot is at `WALL.sill`. */
export const windowsAt = (level: number): Gap[] => [...bays, ...(levelOf(level) > 1 ? [{ x: 40, width: 2.4, height: 4.6 }] : [])];

/** The accessory bench stands as in the observation station, under the same tool. */
export { BENCH } from './obsPlan';
/** Two low stands: a case of samples goes from one to the other. */
export const SAMPLES = [{ x: 8.4, z: -9.7 }, { x: 11.2, z: -9.7 }] as const;
export const DRAWING = { x: 21, z: -6.5, width: 1.9, depth: 1.1, top: 0.95 } as const;
export const SEAT = { z: -8.8, height: 0.45, x: [23.9, 25.2] } as const;
export const POLISH = { x: 27.8, z: -7.5, width: 1.7, depth: 0.7, top: 0.95 } as const;

/** Level two: a second tier of drawers with its walkways, towers of moving drawers, two cold stores. */
export const TIER = { over: [2, 3, 4], height: 1.7, front: -13.3 } as const;
export const WALKWAY = { x: [10.4, 19.6], y: 5.75, from: -13.1, to: -9.9, width: 0.9 } as const;
export const TOWER = { x: [33.8, 36.1], z: -10.2, width: 1.7, depth: 1.1, height: 4.92, rows: 6, pitch: 0.72, foot: 0.3, drawer: { row: 1, travel: 0.62 } } as const;
export const COLD = { x: [39.2, 41.5], z: -9.6, radius: 0.78, height: 2.9 } as const;
/** Level three: heads that compare, over the table, the arc round the pyramid, dark monoliths and their desk. */
export const HEADS = { count: 3, reach: 1.14, y: 4.15, low: 3.05, post: -9.72 } as const;
export const ARC = { y: heightAt(0.6), radius: 0.27 * PYRAMID.scale, half: 1.9 } as const;
export const MONOLITHS = [-2, -1, 0, 1, 2].map((k) => ({ x: 50 + k * 1.9, z: -12.6, height: 8.4 - 0.55 * Math.abs(k) }));
export const COMPARE = { x: 49.9, z: -7.6, width: 3, depth: 0.8, top: 1, screens: [-0.95, 0, 0.95], radius: 0.38 } as const;
/** A point of the arc, `o` radians from the back of the hall. */
export const onArc = (o: number): [number, number, number] => [CENTER.x + Math.sin(o) * ARC.radius, ARC.y, CENTER.z - Math.cos(o) * ARC.radius];

/** The broken or the new pane lies here, in the first view, away from every way. */
export const TROUBLE = { x: 9.9, z: -4.3, hx: 1.05, hz: 0.6 } as const;
export const SCAFFOLDS = [{ x: 12.5, z: -11.2 }, { x: 17.5, z: -11.2 }] as const;
/** Lamps of the hall. None over the table: its light is that of the beam and of the pyramid. */
export const lampsAt = (level: number) => [3.2, 8.2, 22.6, 27.6, ...(levelOf(level) > 1 ? [34.9, 40.3] : []), ...(levelOf(level) > 2 ? [46, 52.6] : [])];
/** Desk lamps that burn: the share of the service, one at least while somebody serves. */
export const litOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.floor(all * Math.min(1, share) + 1e-6)));
