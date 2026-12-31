/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import type { V3 } from './kit';
import { levelOf } from './sidePlan';
import { WHEEL } from './tools';

/** Metres for one unit of the outside model, as for the tools of the colony. `ground`: its deck. */
export const UNIT = 15;
const GROUND = 0.083;
/** Height over the deck of a height of the model. */
export const tall = (y: number) => (y - GROUND) * UNIT;

/** The control house, the great dish in the open, the bench house. A level adds instruments round
 * them, and a stretch to the bench house at the third. What was there never moves. */
export const telescopeRoom = (level: number): Room => ({ length: [41.5, 41.5, 45][levelOf(level) - 1]!, depth: 14, height: 13 });

/** The great dish. `deck`: top of the brass ring, where the turntable lies, `from` in the model. */
export const MOUNT = { x: 20, z: -7, from: 0.3545, deck: tall(0.3545), foot: 0.17 * UNIT, top: 0.095 * UNIT, neck: tall(0.33) } as const;
/** What the turning part passes through: no head, no roof and no lamp may be in there. */
export const SWEEP = { radius: 5.75, low: 4.35, high: 12.75 } as const;
/** Two swings of the bowl in its fork and in front of its receiver, as on the colony. */
export const PITCH = 0.065, FOCUS = 0.004 * UNIT;

/** A paraboloid: its middle, its right, its up, the way it looks, four times its focal length. */
export interface Bowl { c: V3; u: V3; v: V3; n: V3; f: number }
export function bowl(c: V3, yaw: number, el: number, f: number): Bowl {
  const s = Math.sin(yaw), k = Math.cos(yaw), S = Math.sin(el), C = Math.cos(el);
  return { c, u: [k, 0, -s], v: [-S * s, C, -S * k], n: [C * s, S, C * k], f };
}
/** The bowl of the great dish, in metres from the middle of its turntable, and the pin it tilts on. */
export const DISH = { yaw: Math.PI / 4, el: 0.838, rim: 0.36 * UNIT, f: 0.8938 * UNIT, c: [-0.0212 * UNIT, (0.54 - MOUNT.from) * UNIT, -0.0212 * UNIT] as V3, pin: -0.075 * UNIT } as const;
/** Height of the mirror over a point of the ground, `x` and `z` from the axis of the mount, at one
 * bearing and one tilt. Nothing over whoever stands beside the bowl. */
export function mirrorOver(x: number, z: number, bearing: number, pitch = 0): number | null {
  const yaw = DISH.yaw + bearing, el = DISH.el - pitch, s = Math.sin(yaw), k = Math.cos(yaw), still = bowl([0, 0, 0], 0, DISH.el, 1).n, now = bowl([0, 0, 0], 0, el, 1).n;
  // The middle of the mirror goes round the pin.
  const back = Math.hypot(DISH.c[0], DISH.c[2]), ahead = -back + DISH.pin * (still[2] - now[2]), high = DISH.c[1] + DISH.pin * (still[1] - now[1]);
  const a = x * k - z * s, w = x * s + z * k - ahead, S = Math.sin(el), C = Math.cos(el), q = C / DISH.f, under = S * S - 4 * q * (q * a * a - w);
  if (under < 0) return null;
  const b = (S - Math.sqrt(under)) / (2 * q);
  return Math.hypot(a, b) > DISH.rim ? null : MOUNT.deck + high + C * b + (S * (a * a + b * b)) / DISH.f;
}

/** Two low houses, open to the viewer. `under` and `over`: both faces of the roof. The bench house is
 * a step higher: the arm of its bench folds under the ceiling. */
export const HOUSE = { back: -12.9, front: -0.75, wall: 0.2, under: 3.86, over: 4.14 } as const;
export interface House { from: number; to: number; under: number; over: number }
export const CONTROL: House = { from: 0.15, to: 13.75, under: HOUSE.under, over: HOUSE.over };
export const benchHouse = (level: number): House => ({ from: 28.6, to: levelOf(level) > 2 ? 42.6 : 39.1, under: 4.21, over: 4.49 });
/** A roof without walls over the foot of the stairs, against the bench house. */
export const PORCH = { from: 26.2, to: 28.6, back: -9.2, front: -4.6 } as const;
/** Height of the roof over a place, nothing in the open. */
export function roofOver(level: number, x: number, z: number): number | null {
  const inside = ({ from, to }: Pick<House, 'from' | 'to'>) => x >= from && x <= to, house = [CONTROL, benchHouse(level)].find(inside);
  if (z >= HOUSE.back && z <= HOUSE.front && house) return house.over;
  return inside(PORCH) && z >= PORCH.back && z <= PORCH.front ? HOUSE.over : null;
}

export const DUTY = { x: 1.25, z: -4.2 } as const;
/** The square plate of the level stands in the open, at the right end of the deck. */
export const levelBoard = (level: number) => ({ x: telescopeRoom(level).length - 1.2, z: -5 });

/** A round table that leans towards the viewer, like the page of a book on a stand, under the roof. */
const LEAN = (38 * Math.PI) / 180, FACE = 2.3, FOOT = { y: 0.74, z: -5.6 };
export const TABLE = { x: 7.3, y: FOOT.y + FACE * Math.sin(LEAN), z: FOOT.z - FACE * Math.cos(LEAN), radius: FACE, lean: LEAN, /** The drawing keeps this far from the rim. */ sky: 2.12 } as const;
/** A point of the table, `u` to the right and `v` down its face, `lift` over it. */
export const onTable = (u: number, v: number, lift = 0): V3 => [TABLE.x + u, TABLE.y - v * Math.sin(LEAN) + lift * Math.cos(LEAN), TABLE.z + v * Math.cos(LEAN) + lift * Math.sin(LEAN)];
/** A narrow desk on each side of the table, for the hands of whoever plots. `stands`: from their feet to the desk. */
export const PLOT = { z: -6.3, left: TABLE.x - 2.62, right: TABLE.x + 2.62, stands: 0.5, top: 0.98, deep: 0.62 } as const;
/** Whoever points the dish looks at it over the desk, through the glass end of the house. */
export const POINTING = { x: 12.85, z: -8.4, stands: 0.5, top: 0.98, deep: 1.3 } as const;

/** Landing of the hand drive, on the right of the mount. Its post is under the bowl at every bearing and
 * every tilt: the cover ends 2.62 m from the axis. The stairs end where those of the model do. */
const REACH = 2.4;
export const LANDING = { y: tall(0.2223), from: MOUNT.x + 2.1, to: MOUNT.x + 3.6, half: 0.72, post: { x: MOUNT.x + REACH, y: tall(0.2223), z: MOUNT.z, face: -Math.PI / 2 } } as const;
const STEPS = { count: 11, run: 0.27, rise: LANDING.y / 11 } as const;
export const STAIRS: Stairs = { x: LANDING.to + STEPS.count * STEPS.run, z: MOUNT.z, yaw: -Math.PI / 2, ...STEPS, y: 0 };
export const STAIR_HALF = 0.5;
export const HAND_WHEEL = { x: LANDING.post.x - WHEEL.ahead, y: LANDING.y + WHEEL.height, z: MOUNT.z } as const;

export const stands = [{ x: 29.9, z: -11.2 }, { x: 31.4, z: -11.2 }] as const;
/** The bench of the workshop, with its arm: the same accessories are made there. */
export const BENCH_X = 32.8;
/** Where the plates are read, and where they are kept. */
export const LIGHT_TABLE = { x: 36.4, z: -8.3, width: 1.5, depth: 0.7, top: 0.98 } as const;
export const ARCHIVE = { from: 34.7, to: 37.9, z: -12.35, depth: 0.5, tiers: [0.5, 1.15, 1.8, 2.45] } as const;

/** Beside the great dish, in the open, at the size of the model: one from the second level, on the
 * right behind the stairs, one from the third, on the left. `swing`: how far each one turns. */
export const SIDE_DISHES = [{ x: 24.9, z: -11.6, yaw: -0.35 }, { x: 15.75, z: -10.6, yaw: 0.35 }] as const;
export const SIDE_DISH = { rim: 0.099 * UNIT, pivot: tall(0.204), centre: tall(0.251), el: 0.75, f: 0.32 * UNIT, swing: 0.48 } as const;
/** Second level: the comparison desk looks at its dish, the weather desk stands under its cupola. */
export const COMPARE = { x: 29.35, z: -5.2, stands: 0.5, top: 0.98, deep: 0.62 } as const;
export const WEATHER = { x: 3.3, z: -10.6, top: 0.98, depth: 0.5, width: 1.7 } as const;
/** Third level: the phase column in the longer house, the cold tanks behind the mount, the mast of the uplink. */
export const PHASE = { x: 40.7, z: -9, radius: 0.42, height: 3.3, desk: -7.9, top: 0.98, depth: 0.3 } as const;
export const TANKS = { x: [17.95, 22.05], z: -12.75, radius: 0.052 * UNIT, height: tall(0.335) } as const;
export const MAST = { x: 12.4, z: -13.35, height: tall(0.489) } as const;

/** Behind a barrier at the foot of the dish, in the first view: a cracked petal, or the new one that comes with the works. */
export const TROUBLE = { x: 15.35, z: -3.4, hx: 1.05, hz: 0.55 } as const;
