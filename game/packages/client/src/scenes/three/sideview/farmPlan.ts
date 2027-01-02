/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 | docs/ANIMATION.md §37 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import type { Stairs } from './gait';
import type { LowHouse } from './houses';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres for one unit of the outside model, as for a shipyard. */
export const UNIT = 36;
/** The building that the colony shows, in units of its model. `podium`: top of the block under everything. */
export const OUTSIDE = {
  podium: 0.415, vault: { long: 0.62, radius: 0.215, ribs: 5 }, nursery: { radius: 0.16, bays: 3 }, side: { roof: 0.245, ground: 0.08 },
  terraces: { rows: 4, wide: 0.37 }, silos: { pearl: 0.07, dark: 0.048 },
} as const;

/** The food goes from left to right: the side house, the great vault, the low rooms of the lines,
 * dispatch. A level never moves what stands before the last line. */
export const WING = 10, BAY = 8.6;
const FIRST = 35, extra = (level: number) => levelOf(level) - 1;
/** Everything stands on the ground, under the sky. The height is that of the great vault. */
export const farmRoom = (level: number): Room => ({ length: FIRST + 8.8 + BAY + WING * extra(level), depth: 16.8, height: 15.2 });

/** The low side house, cut at the front. Its roof bears the open bed, then the small vault. */
export const SIDE_HOUSE: LowHouse = { from: 0.15, to: 11.6, back: -16.4, front: -0.4, under: 5.1, over: 5.5, wall: 0.2 };
/** The great vault: a half round along the room, on a wall at the back, open to the viewer under its eave. */
export const HALL = { from: 11.6, to: 34.2, z: -8.4, radius: 7.9, spring: 6.4, bays: 4, rib: 0.42, /** Angle over the spring where the front of the glass is cut. */ eave: 0.62, /** Low wall of concrete under the glass at the back. */ stem: 4.6 } as const;
/** A point of the arch: from the front spring (0) over the ridge to the back spring (π). */
export const archAt = (a: number, r: number = HALL.radius): [y: number, z: number] => [HALL.spring + Math.sin(a) * r, HALL.z + Math.cos(a) * r];
/** The low rooms of the lines and of dispatch, on the right of the vault. */
export const worksHouse = (level: number): LowHouse => ({ from: 34.2, to: farmRoom(level).length - 0.15, back: -16.4, front: -0.4, under: 6.5, over: 6.9, wall: 0.2 });
/** The bed on the roof of the side house: open to the sky, then under the small vault, which runs away from the viewer. */
export const BED = { from: 1.3, to: 10.4, near: -1.5, far: -5.2, high: 0.44 } as const;
export const SMALL = { x: 5.87, spring: 5.85, radius: 5.5, near: -1, far: -15.6, bays: 3, rib: 0.3 } as const;
/** Two silos outside, behind the low rooms: the dosing tanks of the third level. */
export const SILOS = [
  { x: 38.2, z: -19.4, radius: 1.73, top: 15 }, { x: 42.9, z: -20.6, radius: 2.52, top: 19.5 },
] as const;
export const gateOf = (level: number): Gap => ({ x: farmRoom(level).length - 4.3, width: 5.4, height: 5.9 });
/** What stops a drop over a place: the glass of a vault, a roof, a silo. The cut front of the great
 * vault still counts as glass. Nothing over the open land. */
export function roofOver(level: number, x: number, z: number): number | null {
  const n = levelOf(level), under = (h: LowHouse) => x >= h.from - 0.2 && x <= h.to + 0.2 && z >= h.back - 0.2;
  if (n > 2) for (const s of SILOS) if (Math.hypot(x - s.x, z - s.z) < s.radius + 0.1) return s.top;
  if (x >= HALL.from && x <= HALL.to && z >= HALL.z - HALL.radius) return HALL.spring + Math.sqrt(Math.max(0, HALL.radius ** 2 - (z - HALL.z) ** 2));
  if (n > 1 && Math.abs(x - SMALL.x) < SMALL.radius && z >= SMALL.far && z <= SMALL.near) return SMALL.spring + Math.sqrt(SMALL.radius ** 2 - (x - SMALL.x) ** 2);
  return under(SIDE_HOUSE) ? SIDE_HOUSE.over : under(worksHouse(level)) ? worksHouse(level).over : null;
}

export const ROSTER = { x: 1.7, z: -6.25 };
export const levelBoard = (level: number) => ({ x: farmRoom(level).length - BAY + 0.6, z: -6.2 });
/** The valve board, and its wheel on the right of it. The mixing tanks stand behind. */
export const VALVES = { x: 5.6, z: -6.35, post: { x: 7.3, z: -5.5, face: -Math.PI / 2 } } as const;
export const MIXERS = [{ x: 4.2, z: -9.4 }, { x: 7.4, z: -9.4 }] as const;

/** Four planted steps climb to the glass, with a walk behind each of the first three. `soil` is the
 * top of the earth under the rim, `lift` from a walk up to the rim behind it. */
export const TERRACE = { from: 12.8, to: 25.4, rows: 4, near: -6.55, deep: 1.5, back: 2.5, low: 0.75, rise: 1.3, soil: 0.12, lamp: 1.15, lift: 0.75 } as const;
export const rowAt = (i: number) => ({ rim: TERRACE.low + TERRACE.rise * i, z: TERRACE.near - TERRACE.deep / 2 - TERRACE.back * i });
/** The walk between the rows `i` and `i + 1`. */
export const walkAt = (i: number) => { const near = TERRACE.near - TERRACE.deep - TERRACE.back * i, far = near - (TERRACE.back - TERRACE.deep); return { y: rowAt(i + 1).rim - TERRACE.lift, near, far, z: (near + far) / 2 }; };
/** Three equal flights at the right end of the rows: from the floor to the first walk, then from walk to walk. */
const TREAD = { count: 6, run: 0.27, rise: TERRACE.rise / 6 } as const;
export const FLIGHT = { from: 25.6, to: 26.9, x: 26.25, long: TREAD.count * TREAD.run } as const;
export const flightAt = (i: number): Stairs => ({ x: FLIGHT.x, z: walkAt(i).near + 0.05 + FLIGHT.long, yaw: Math.PI, ...TREAD, y: i * TERRACE.rise });
/** The left end of the first step is bare: it is sown from the floor beside it. Its earth lies lower. */
export const SEEDBED = { row: 0, from: TERRACE.from, to: 15, soil: 0.59 } as const;
export const RAKE_POST = { x: 11.5, y: 0, z: rowAt(0).z, face: Math.PI / 2 } as const;
/** This stretch of the first step is being cut. */
export const STUBBLE = { from: 20.1, to: 21.9 } as const;
export const CAN_POST = { x: 17.4, z: -5.96, face: Math.PI } as const;
export const SICKLE_POST = { x: 21, z: -5.55, face: Math.PI } as const;
/** The water boom rolls along the steps, over their lamps and over whoever walks between them. */
export const BOOM = { from: 13.8, to: 24.4, lap: 40, rail: 8.4, z: -11.05, over: 2.5 } as const;
/** Where a harvest case waits: at the foot of the steps, then at the lift of the drum. */
export const STANDS = [{ x: 23.6, z: -6.2 }, { x: 27.75, z: -6.55 }] as const;
/** A split pipe and its repair happen here, clear of the walks. */
export const TROUBLE = { x: 29.2, z: -6.5, hx: 0.85, hz: 0.7 } as const;
export const DRUM = { from: 29.3, to: 32, y: 2.35, z: -11.6, radius: 0.78 } as const;
/** The closed lift that takes the harvest from the second stand up to the chute of the drum. */
export const LIFT = { x: 27.75, low: { y: 0.75, z: -7.5 }, high: { y: 3.55, z: DRUM.z } } as const;
export const DESK = { x: 31.9, z: -5.95, top: 1.05, front: 0.46 } as const;
/** The one lamp that burns while the farm stands: a post beside the desk, its arm over the way. */
export const SERVICE = { post: { x: 30.5, z: -6.2 }, lamp: { x: 31.6, y: 4.55, z: -3.7 } } as const;
/** Whoever works on the steps or on the roof when the farm stops waits up there: a small duty lamp for each place. */
export const WATCH = (level: number) => [{ x: 23.6, y: 8.9, z: -8.5 }, ...(levelOf(level) > 1 ? [{ x: SMALL.x, y: 10.7, z: -6.9 }] : [])];
/** The free ways along the room: by the posts, then at the front. */
export const AISLES = [-4, -1.36] as const;

/** One line, from its left end. Its belt goes to a hatch, its containers stand over it on a frame. */
export const LINE = {
  width: 8.8, belt: { y: 0.95, z: -7.15, wide: 0.42, from: 5, to: 7.4 }, hatch: 8.7,
  vessels: { at: [0.95, 2.65, 4.35], y: 2.45, z: -11.4, width: 1.5, height: 3.1 },
  console: { x: 2.9, z: -6.3 }, mast: { x: 4.75, z: -6.55, low: 1.7, step: 0.3 }, pot: { x: 0.6, z: -6.2 }, packer: 6.2,
} as const;
/** Each level brings a line, on the right of the others. */
export const linesAt = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => FIRST + i * WING);
/** Shelves of young plants under the small vault, on the roof of the side house: one wall for each level over the first. */
export const TOWER = { wide: 3.4, z: -9.6, deep: 1.3, shelves: 4, base: SIDE_HOUSE.over, low: 0.45, rise: 0.82, head: -8.4, lap: 40 } as const;
export const towersAt = (level: number) => [4.05, 7.69].slice(0, extra(level));
/** Whoever tends the shelves lives up there: a ladder at the back, and the free strip in front of the shelves. */
export const UPSTAIRS = { y: SIDE_HOUSE.over, z: -7.1, ladder: { x: 11.95, z: -15.2 } } as const;
export const DISPATCH = { back: 7.7, front: 0.9, y: 0.8, z: -8.4, wide: 0.52 } as const;
export const dispatchOf = (level: number) => { const L = farmRoom(level).length; return { from: L - DISPATCH.back, to: L - DISPATCH.front }; };
export const TUG = { z: -2.7, from: 7.8 } as const;
export const tugWay = (level: number) => farmRoom(level).length - 6 - TUG.from;

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
/** What stands on a belt keeps this distance. */
export const PITCH = 0.5, BEAT = 4;
/** The beat of every machine: the row moves on by one place, then stands while the tool comes down on it. */
export function beatAt(clock: number) {
  const t = turn(clock, BEAT), n = Math.floor(clock / BEAT);
  return { steps: n + ease(t, 0, 1.3), down: ease(t, 1.4, 2.3) - ease(t, 2.9, 3.8) };
}
/** Share of one place that a row has moved. The row is closed: both its ends are out of sight. */
export const shiftOf = (steps: number) => { const s = steps % 1; return s > 1 - 1e-9 ? 0 : s; };
/** The ring of jars turns by one jar at each beat. */
export const RING = { jars: 10, radius: 0.62, x: 2.3, z: -8.05 } as const;
export const VATS = { at: [0.95, 2.35, 3.75], z: -8.15, radius: 0.5, low: 0.55, high: 2.1, fill: 1.8 } as const;
/** The dosing arm goes from one vat to the next, and dips while it stands over it. */
export function dosingAt(clock: number) {
  const round = [0, 1, 2, 1], n = Math.floor(clock / BEAT), at = (i: number) => VATS.at[round[turn(i, 4)]!]!, t = turn(clock, BEAT);
  return { x: at(n) + (at(n + 1) - at(n)) * ease(t, 0, 1.4), down: ease(t, 1.4, 2.3) - ease(t, 2.9, 3.8) };
}
export function boomAt(clock: number) {
  const t = turn(clock, BOOM.lap), half = BOOM.lap / 2, way = ease(t, 0, half - 2) - ease(t, half, BOOM.lap - 2);
  return { x: BOOM.from + (BOOM.to - BOOM.from) * way, runs: t < half - 2 || (t > half && t < BOOM.lap - 2) };
}
/** The head of a nursery goes along each shelf, up to the next one, then down again. Shares of its way. */
export function headAt(clock: number) {
  const t = turn(clock, TOWER.lap);
  let x = 0, y = 0;
  for (let i = 0; i < TOWER.shelves; i++) {
    const from = i * 9;
    x += (i % 2 ? -1 : 1) * ease(t, from, from + 6.4);
    if (i < TOWER.shelves - 1) y += ease(t, from + 6.6, from + 8.8) / (TOWER.shelves - 1);
  }
  return { x, y: y - ease(t, 34, TOWER.lap) };
}
