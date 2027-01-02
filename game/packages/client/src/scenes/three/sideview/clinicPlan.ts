/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 */
import { bedCount, SEATS } from '../../../interior/clinic';
import type { Room } from './frame';
import type { Stairs } from './gait';
import type { V3 } from './kit';
import { levelOf } from './sidePlan';

/** Metres for one unit of the building on the colony. */
export const UNIT = 36;
/** The forecourt lies on the plinth. The plinth is cut open in front: the lane goes along under it. */
export const DECK = 0.08 * UNIT;
/** Everything is told from the hub, the middle of the garden: `u` to the right, `v` to the viewer. An angle
 * is 0 straight behind the garden and grows to the right. */
export const HUB_Z = -14.2;
export const hubOf = (level: number) => (levelOf(level) > 1 ? 19.8 : 13.4);
/** Edge of the forecourt over the lane, back wall of the lane, clear height between them. */
export const LIP = -4.9, LANE = { back: -8.2, clear: DECK - 0.3 } as const;
export const clinicRoom = (level: number): Room => ({ length: hubOf(level) + 21.4, depth: levelOf(level) > 2 ? 35 : 29, height: [14.2, 20.2, 33][levelOf(level) - 1]! });

const rad = (deg: number) => (deg * Math.PI) / 180;
/** A place that has its own front: `u`, `v` from the hub, `y` from the floor of the room, and where it looks. */
export interface Frame { u: number; v: number; y: number; yaw: number }
/** Heights of the floors: lane, forecourt with the first storey, second storey, third storey, lantern. */
export const FLOORS = [0, DECK, DECK + 0.13 * UNIT, DECK + 0.25 * UNIT, DECK + 0.548 * UNIT] as const;
/** On floor `floor`, `r` metres from the hub, at `deg` degrees. It looks at the garden. */
export const bayAt = (r: number, deg: number, floor: number): Frame => ({ u: r * Math.sin(rad(deg)), v: -r * Math.cos(rad(deg)), y: FLOORS[floor]!, yaw: -rad(deg) });
/** A point given from a place, in metres of the room. */
export function from(level: number, { u, v, y, yaw }: Frame, [a, b, c]: V3): [number, number, number] {
  return [hubOf(level) + u + a * Math.cos(yaw) + c * Math.sin(yaw), y + b, HUB_Z + v - a * Math.sin(yaw) + c * Math.cos(yaw)];
}

/** One storey: from `near` to `far` from the hub, `half` degrees to each side, in `bays`. The bays past `open` are closed. */
export interface Storey { near: number; far: number; y: number; high: number; half: number; bays: number; open: number }
export const STOREYS: readonly Storey[] = [
  { near: 0.2 * UNIT, far: 0.33 * UNIT, y: 0, high: 0.13 * UNIT, half: 100, bays: 9, open: 2 },
  { near: 0.232 * UNIT, far: 0.325 * UNIT, y: 0.13 * UNIT, high: 0.12 * UNIT, half: 75, bays: 7, open: 2 },
  { near: 0.262 * UNIT, far: 0.32 * UNIT, y: 0.25 * UNIT, high: 0.11 * UNIT, half: 50, bays: 5, open: 1 },
];
export const storeysOf = (level: number) => STOREYS.slice(0, levelOf(level) > 1 ? 3 : 2);
/** How far a storey reaches to the left, in degrees. From the second level on, the first one gives its last closed bay to the side ward. */
export const leftOf = (level: number, s: Storey) => (s === STOREYS[0] && levelOf(level) > 1 ? s.half - (2 * s.half) / s.bays : s.half);
/** The pearl band that is the roof of a storey and the floor of the next one. */
export const BAND = { high: 0.024 * UNIT, over: 0.14 } as const;
export const WALL = 0.16;

/** The garden in the middle of the forecourt, flush with it: people walk round the basin. */
export const GARDEN = { slate: 0.17 * UNIT, pearl: 0.142 * UNIT, basin: 0.085 * UNIT, mint: 0.077 * UNIT, rim: 0.42, walk: 4.35, lamps: 0.152 * UNIT, trees: 1.69, crown: { y: 0.098 * UNIT, r: 0.024 * UNIT, ry: 0.02 * UNIT } } as const;
export const ENTRANCE = { r: 0.178 * UNIT, deep: 0.07 * UNIT, width: 0.1 * UNIT, under: 3.17, door: 1.9 } as const;
export const MEDALLION = { r: 0.214 * UNIT, y: 0.1745 * UNIT, radius: 0.042 * UNIT } as const;
export const BOTTLES = { deg: 113, r: [0.2, 0.235, 0.27].map((r) => r * UNIT), radius: 0.013 * UNIT, high: 0.11 * UNIT } as const;
/** The landing round, level with the first roof. */
export const PAD = { u: 0.453 * UNIT, v: 0.028 * UNIT, radius: 0.112 * UNIT, under: 0.098 * UNIT, top: 0.132 * UNIT, column: 0.045 * UNIT } as const;

/** From the forecourt up to the first roof, at the end of the second storey. Its foot is towards the viewer. */
export const FLIGHT = { u: 10.4, foot: 8.05, count: 24, run: 0.26, rise: (0.13 * UNIT) / 24, half: 0.55 } as const;
export const flightHead = FLIGHT.foot - FLIGHT.count * FLIGHT.run;
/** From the lane up to the forecourt, to the left, through an opening of the plinth. */
export const WELL = { foot: -7.8, z: -7.35, count: 16, run: 0.27, rise: DECK / 16, half: 0.5 } as const;
export const wellHead = WELL.foot - WELL.count * WELL.run;
/** The hole in the forecourt: every head on that flight stays clear of its edge. */
export const HOLE = { from: wellHead, to: WELL.foot - 0.05, back: WELL.z - WELL.half - 0.12, front: WELL.z + WELL.half + 0.12 } as const;
export const flightStairs = (level: number): Stairs => ({ x: hubOf(level) + FLIGHT.u, z: HUB_Z + FLIGHT.foot, yaw: Math.PI, count: FLIGHT.count, run: FLIGHT.run, rise: FLIGHT.rise, y: DECK });
export const wellStairs = (level: number): Stairs => ({ x: hubOf(level) + WELL.foot, z: WELL.z, yaw: -Math.PI / 2, count: WELL.count, run: WELL.run, rise: WELL.rise, y: 0 });

/** Behind the storeys. At the third level its shaft goes up inside the tower. */
export const LIFT = { v: -12.95, half: 0.66, deep: 0.66, front: -12.29, wait: -11.2, top: -11.83 } as const;
/** The landings of the lift, by level. */
export const landingsOf = (level: number) => (levelOf(level) > 2 ? [1, 2, 3, 4] : levelOf(level) > 1 ? [1, 2, 3] : []);

/** The side ward of the second level and its dome. */
export const WARD = { u: -0.3677 * UNIT, v: 0.0848 * UNIT, near: 0.07 * UNIT, far: 0.15 * UNIT, high: 0.15 * UNIT, half: 80, bays: 4 } as const;
export const DOME = { radius: 0.0485 * UNIT, high: 0.059 * UNIT, foot: 0.014 * UNIT / 2 } as const;
export const wardAt = (r: number, deg: number): Frame => { const f = bayAt(r, deg, 1); return { ...f, u: WARD.u + f.u, v: WARD.v + f.v }; };

/** The analysis tower: a shaft, a collar, a lantern of glass where two people work, a cap, a dome and a turning aerial. */
export const TOWER = { v: -0.411 * UNIT, foot: 0.1 * UNIT, neck: 0.085 * UNIT, shoulder: 0.5 * UNIT, collar: 0.135 * UNIT, floor: 0.548 * UNIT, glass: 0.1 * UNIT, ceiling: 0.618 * UNIT, cap: 0.645 * UNIT, cupola: { y: 0.65 * UNIT, r: 0.058 * UNIT, ry: 0.048 * UNIT }, aerial: 0.722 * UNIT, tip: 0.81 * UNIT } as const;
export const towerAt = (u: number, v: number, yaw = 0): Frame => ({ u, v: TOWER.v + v, y: FLOORS[4], yaw });
export const ANALYSTS = [{ u: -2.05, v: 0.75 }, { u: 2.05, v: 0.75 }] as const;
export const DESK = { top: 0.98, depth: 0.34, width: 1.5, stands: 0.55 } as const;
export const SAMPLES = { v: -1.55, y: 0.004 } as const;

/** The small bay of the third level stands under the landing round. */
export const BAY = { u: PAD.u, back: 2.95, front: 8.1, half: 2.7, high: 3.32, rover: PAD.u - 0.75 } as const;

/** What each place holds, from its own middle. */
export const COUNTER = { at: bayAt(8.95, -22.2, 1), width: 2, depth: 0.56, top: 1.05, back: -2.32 } as const;
/** Seats of the reception: they look at the garden. */
export const SEAT = { height: 0.45, pitch: 0.92 } as const;
export const RECEPTION = bayAt(10.05, -44.4, 1);
export const seatsAt = Array.from({ length: SEATS }, (_, i) => (i - (SEATS - 1) / 2) * SEAT.pitch);
/** Patient to the left, doctor to the right, face to face. */
export const CONSULT = { at: bayAt(9.6, 22.2, 1), patient: -0.92, doctor: 0.92, back: -1.86 } as const;
/** A bed lies across its bay, the head to the left. `top`: of its mattress, before anybody lies on it. */
export const BED = { top: 0.66, half: 1.02, deep: 0.48 } as const;
const beside = (f: Frame, a: number): Frame => ({ ...f, u: f.u + a * Math.cos(f.yaw), v: f.v - a * Math.sin(f.yaw) });
/** First storey, second storey, dome, third storey: one bed for each place that a level brings. */
const BEDS: readonly Frame[] = [beside(bayAt(9.95, 44.4, 1), -0.55), beside(bayAt(10.1, 21.4, 2), -0.55), wardAt(0, 0), beside(bayAt(10.25, 20, 3), -0.72)];
export const bedsAt = (level: number) => BEDS.slice(0, bedCount(level));
/** The one under the glass has no desk at its foot: its nurse stands outside. */
export const DOMED = 2;
/** Small desk at the foot of a bed, where hands rest. Whoever cares stands behind it: nobody hides the patient. */
export const FOOT = { dx: 1.27, width: 0.28, deep: 0.62, top: 0.98, stands: 0.5, step: 0.22 } as const;
export const PREPARE = { at: bayAt(10.75, -21.4, 2), width: 2.6, depth: 0.6, top: 0.96 } as const;
export const LINEN = { at: bayAt(10.95, -42.9, 2), width: 2.6 } as const;
export const RECORDS = { at: bayAt(10.95, 42.9, 2), width: 2.6 } as const;
export const QUIET = bayAt(10.45, -20, 3);

/** The lane, from left to right, `u` from the hub. */
export const DUTY = { u: -5.95, z: -6.2 } as const;
export const WATCH = { u: -3.3, z: -7, width: 2.3, depth: 0.5, top: 0.98 } as const;
/** One set of shelves for each medicine. */
export const SHELF = { z: -7.75, width: 1.3, depth: 0.5, top: 2.25, from: 0.4, pitch: 1.55, tiers: [0.34, 0.92, 1.5], across: 4 } as const;
export const shelvesAt = [0, 1, 2].map((i) => SHELF.from + i * SHELF.pitch);
/** Places of the packs of one set, the lowest and nearest to the hand first. `x`: middle of the set. */
export const packs = (x: number) => [1, 0, 2].flatMap((t) => Array.from({ length: SHELF.across }, (_, i) => ({ x: x + (i - (SHELF.across - 1) / 2) * 0.29, y: SHELF.tiers[t]!, z: SHELF.z + 0.04 })));
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));
/** Two stands: a case of supplies goes from one to the other. */
export const stands = [{ u: 6.7, z: -7 }, { u: 8.3, z: -7 }] as const;
export const PACKING = { u: 12.6, z: -7.35, width: 2.4, depth: 0.6, top: 0.96 } as const;
export const PLATE = { u: 16.6, z: -6.2 } as const;
export const AIR = { u: -16.4, z: -7.3, radius: 0.55, high: 2.1 } as const;
export const CUPBOARD = { u: 19.2, z: -7.75, width: 1.9 } as const;
export const dutyBoard = (level: number) => ({ x: hubOf(level) + DUTY.u, z: DUTY.z });
export const levelBoard = (level: number) => ({ x: hubOf(level) + PLATE.u, z: PLATE.z });

/** Behind a barrier on the forecourt, on the side that no panel hides in the first view: a split air pipe, or the bed that comes with the works. */
export const TROUBLE = { u: -5.2, v: 7.25, hx: 0.95, hz: 0.5 } as const;

const within = (u: number, v: number, near: number, far: number, half: number, left = half) => { const r = Math.hypot(u, v), a = Math.atan2(u, -v); return r >= near && r <= far && a <= rad(half) && a >= -rad(left); };
/** Height of what stops a drop at a point, null in the open. */
export function roofOver(level: number, x: number, z: number): number | null {
  if (z > LIP) return null;
  const n = levelOf(level), u = x - hubOf(level), v = z - HUB_Z;
  if (n > 2 && Math.hypot(u, v - TOWER.v) <= TOWER.collar) return DECK + TOWER.cap;
  for (const s of storeysOf(n).slice().reverse()) if (within(u, v, s.near - BAND.over, s.far, s.half, leftOf(n, s))) return DECK + s.y + s.high;
  if (Math.hypot(u - PAD.u, v - PAD.v) <= PAD.radius) return DECK + PAD.top;
  if (n > 1) {
    if (Math.abs(u) <= LIFT.half + 0.1 && v >= LIFT.v - LIFT.deep - 0.1 && v <= -11) return DECK + STOREYS[2]!.y + STOREYS[2]!.high;
    if (within(u - WARD.u, v - WARD.v, WARD.near - BAND.over, WARD.far, WARD.half)) return DECK + WARD.high;
    if (Math.hypot(u - WARD.u, v - WARD.v) <= DOME.radius) return DECK + DOME.foot + DOME.high;
  }
  if (n > 2 && Math.abs(u - BAY.u) <= BAY.half && v >= BAY.back && v <= BAY.front + 0.2) return DECK + BAY.high;
  if (Math.abs(u) <= ENTRANCE.width / 2 && v <= -ENTRANCE.r + ENTRANCE.deep / 2 && v >= -STOREYS[0]!.near) return DECK + ENTRANCE.under + 0.43;
  return DECK;
}
