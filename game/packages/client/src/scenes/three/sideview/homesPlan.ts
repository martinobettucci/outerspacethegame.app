/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import { SEAT_BACK } from './rounds';

/** The house in metres. x goes along the cut, z is 0 at the cut and negative to the back. Three
 * floors, and three bodies side by side: the atrium, the glazed wing, the terrace wing. What a
 * level has stays in its place on the next one. */
export const STOREY = 3.3, FLOORS = [0, STOREY, STOREY * 2] as const, HOUSE = { height: 12.6, depth: 9, slab: 0.24 } as const;
/** Where each body ends. */
export const ENDS = [20, 31, 42] as const;
export const homesRoom = (level: number): Room => ({ length: ENDS[level - 1]!, height: HOUSE.height, depth: HOUSE.depth });
/** Corners of the roofs, seen from the side: the steep one of the atrium, then the long one of the wing. */
export const ROOFS: readonly (readonly (readonly [number, number])[])[] = [[[0, 4.2], [10, 12.6], [20, 4.2]], [[20, 6.6], [23.4, 9.2], [31, 5.9]]];
/** Height under the roof. The last wing has a terrace instead. */
export function roofAt(x: number) {
  const line = ROOFS[x <= ENDS[0] ? 0 : 1]!;
  if (x > ENDS[1]) return FLOORS[2] - HOUSE.slab;
  const i = line.findIndex(([at], k) => k > 0 && x <= at), [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!;
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

/** Every flight goes up to the left, in one lane across the depth, with eighteen steps. */
export const LANE = { z: -5.1, half: 0.5 } as const;
export const STEP = { count: 18, run: 0.27, rise: STOREY / 18 } as const, RUN = STEP.count * STEP.run;
export interface Flight { id: string; x: number; floor: 0 | 1; level: number }
export const FLIGHTS: readonly Flight[] = [
  { id: 'one', x: 11.6, floor: 0, level: 1 }, { id: 'two', x: 14.4, floor: 1, level: 1 },
  { id: 'three', x: 26.4, floor: 0, level: 2 }, { id: 'four', x: 37.4, floor: 0, level: 3 }, { id: 'five', x: 40.9, floor: 1, level: 3 },
];
export const flightsAt = (level: number) => FLIGHTS.filter((f) => f.level <= level);
export const stairsOf = (f: Flight): Stairs => ({ x: f.x, z: LANE.z, yaw: -Math.PI / 2, count: STEP.count, run: STEP.run, rise: STEP.rise, y: FLOORS[f.floor] });
/** Glass lift at the back of the atrium: its cabin, its shaft, and the place in front of its doors. */
export const LIFT_AT = { x: 11.9, z: -8.1, half: 0.7, deep: 0.8, front: -7.3, wait: -6.55 } as const;

/** A piece of floor. */
export interface Slab { x0: number; x1: number; z0: number; z1: number; floor: 1 | 2; level: number }
const D = -HOUSE.depth, [near, far] = [LANE.z + 0.58, LANE.z - 0.58], shaft = [LIFT_AT.x - LIFT_AT.half, LIFT_AT.x + LIFT_AT.half] as const;
const open = (floor: 1 | 2, level: number, x0: number, x1: number, a: number, b: number): Slab[] => [
  { x0, x1: a, z0: D, z1: 0, floor, level }, { x0: b, x1, z0: D, z1: 0, floor, level }, { x0: a, x1: b, z0: near, z1: 0, floor, level }, { x0: a, x1: b, z0: D, z1: far, floor, level },
];
const top = (id: string) => FLIGHTS.find((f) => f.id === id)!.x - RUN, foot = (id: string) => FLIGHTS.find((f) => f.id === id)!.x;
export const SLABS: readonly Slab[] = [
  // Atrium: a home on each side, a gallery behind the void.
  { x0: 0, x1: top('one'), z0: D, z1: 0, floor: 1, level: 1 }, { x0: 13.4, x1: 20, z0: D, z1: 0, floor: 1, level: 1 },
  { x0: top('one'), x1: shaft[0], z0: D, z1: far, floor: 1, level: 1 }, { x0: shaft[0], x1: shaft[1], z0: LIFT_AT.front, z1: far, floor: 1, level: 1 }, { x0: shaft[1], x1: 13.4, z0: D, z1: far, floor: 1, level: 1 },
  // Children's floor, under the ridge.
  { x0: 4.2, x1: top('two'), z0: D, z1: 0, floor: 2, level: 1 }, { x0: top('two'), x1: shaft[0], z0: D, z1: far, floor: 2, level: 1 }, { x0: shaft[0], x1: shaft[1] + 0.2, z0: LIFT_AT.front, z1: far, floor: 2, level: 1 },
  ...open(1, 2, 20.2, 30, top('three'), foot('three')),
  ...open(1, 3, 31, 42, top('four'), foot('four')),
  ...open(2, 3, 31, 42, top('five'), foot('five')),
];

export type SeatKind = 'chair' | 'armchair' | 'bench' | 'stool';
/** Middle of a seat and where it looks. */
export interface SeatAt { x: number; z: number; face: number; floor: 0 | 1 | 2; kind: SeatKind }
export const SEAT = { chair: 0.45, armchair: 0.43, bench: 0.44, stool: 0.28 } as const;
/** Seat of a child over their feet: on a seat of the adults a step brings the floor up to them. */
export const CHILD_STEP = SEAT.chair - SEAT.stool;
/** Where the feet of a body of `size` are, in front of the seat. */
export const feetOf = (s: SeatAt, size: number) => ({ x: s.x + Math.sin(s.face) * SEAT_BACK * size, z: s.z + Math.cos(s.face) * SEAT_BACK * size });

/** Long table of the kitchen. A seat stands `reach` from its edge. */
export const TABLE = { x0: 1.25, x1: 5.15, z0: -4.1, z1: -3.2, top: 0.74, reach: 0.25 } as const;
export const HEARTH = { x: 9.3, z: -2.5, radius: 0.45, ring: 1.65 } as const;
/** Low table of the children. */
export const PLAY = { x0: 4.8, x1: 7.7, z0: -2.3, z1: -1.55, top: 0.47, reach: 0.17 } as const;
/** Round table of the common room. */
export const GAMES = { x: 34.4, z: -2.6, radius: 0.62, top: 0.74 } as const;
const around = (x: number, z: number, r: number, turn: number, floor: 0, kind: SeatKind): SeatAt => ({ x: x + Math.sin(turn) * r, z: z + Math.cos(turn) * r, face: turn - Math.PI, floor, kind });
const pairAt = (x: number, floor: 1 | 0, z = -2.6): SeatAt[] => [{ x, z, face: 0.3, floor, kind: 'armchair' }, { x: x + 1.7, z, face: -0.3, floor, kind: 'armchair' }];
export type Group = 'table' | 'circle' | 'corner' | 'home' | 'play' | 'garden' | 'common' | 'terrace';
/** Every seat, the most used first. The last one of the circle and the first one of the corner belong to somebody who comes and goes. */
export const SEATS: Record<Group, readonly (readonly [level: number, seats: readonly SeatAt[]])[]> = {
  table: [[1, [
    ...[1.75, 2.65, 3.55, 4.45].map((x): SeatAt => ({ x, z: TABLE.z0 - TABLE.reach, face: 0, floor: 0, kind: 'chair' })),
    ...[2.2, 3.1, 4].map((x): SeatAt => ({ x, z: TABLE.z1 + TABLE.reach, face: Math.PI, floor: 0, kind: 'chair' })),
  ]]],
  circle: [[1, [0, 0.62, 1.24, -0.62].map((a) => around(HEARTH.x, HEARTH.z, HEARTH.ring, Math.PI + a, 0, 'armchair'))]],
  corner: [[1, [{ x: 16.9, z: -2.75, face: 0, floor: 0, kind: 'armchair' }, { x: 18.4, z: -2.5, face: -0.45, floor: 0, kind: 'armchair' }]]],
  home: [[1, [...pairAt(16.2, 1), ...pairAt(2.9, 1)]], [2, [...pairAt(22, 1), ...pairAt(26.8, 1)]], [3, [...pairAt(33, 1), ...pairAt(37.4, 1)]]],
  play: [[1, [6.55, 5.15, 7.25, 5.85].map((x): SeatAt => ({ x, z: PLAY.z0 - PLAY.reach, face: 0, floor: 2, kind: 'stool' }))]],
  garden: [[2, [{ x: 23, z: -3, face: 0.15, floor: 0, kind: 'bench' }, { x: 23.75, z: -3, face: -0.05, floor: 0, kind: 'bench' }, { x: 25.4, z: -2.6, face: -0.3, floor: 0, kind: 'armchair' }]]],
  common: [[3, [0, 0.95, -0.95].map((a) => around(GAMES.x, GAMES.z, GAMES.radius + 0.38, Math.PI + a, 0, 'chair'))]],
  terrace: [[3, [{ x: 33, z: -3, face: 0.1, floor: 2, kind: 'bench' }, { x: 33.75, z: -3, face: -0.1, floor: 2, kind: 'bench' }]]],
};
export const seatsAt = (group: Group, level: number) => SEATS[group].flatMap(([from, seats]) => (from <= level ? seats : []));
/** Seats of the people who come and go: at the end of the circle, by the window, and on the gallery. */
export const VISITS = {
  circle: around(HEARTH.x, HEARTH.z, HEARTH.ring - 0.2, Math.PI - 1.24, 0, 'armchair'),
  corner: { x: 15.4, z: -2.5, face: 0.4, floor: 0, kind: 'armchair' } as SeatAt,
  gallery: { x: 9.3, z: -8.35, face: 0, floor: 1, kind: 'bench' } as SeatAt,
} as const;

/** Bunks at the back of the homes, two beds each: middle of the bunk. */
export const BUNK = { length: 2.05, width: 0.96, z: -8.3, beds: [0.42, 1.62], post: 1.95 } as const;
export const BUNKS: readonly (readonly [level: number, x: readonly number[]])[] = [[1, [14.95, 2.65, 17.4, 5.1]], [2, [21.75, 26.4, 24.1, 28.7]], [3, [32.35, 37.65, 34.65, 39.95]]];
export interface Bed { x: number; y: number; z: number }
/** Low beds first, one home after the other. */
export const bedsAt = (level: number): Bed[] => BUNK.beds.flatMap((up) => BUNKS.flatMap(([from, xs]) => (from <= level ? xs.map((x) => ({ x, y: FLOORS[1] + up, z: BUNK.z })) : [])));

/** Kitchen against the back wall: stove, counter and sink, shelves over them, and the water tank. */
export const KITCHEN = { x0: 0.5, x1: 5.95, front: -8.35, top: 0.92, stove: 2, board: 3.5, sink: 5, stand: -8.02 } as const;
export const SHELVES = { x0: 0.55, x1: 5.4, y: [1.62, 2.16], z: -8.72, deep: 0.36, share: 15 } as const;
export const WATER_TANK = { x: 6.75, z: -8.35, radius: 0.42, low: 0.35, height: 2 } as const;
/** Cradles in a row, and where somebody bends over them, facing the cut. */
export const CRADLES = { x: [5.3, 6.35, 7.4], z: -4.65, half: 0.3, rim: 0.84, stand: -5.24 } as const;
export const LINEN = { x: 6.4, z: -8.55 } as const;
/** Planters with a place to water them. */
export interface Planter { x: number; z: number; floor: 0 | 2; level: number; wide: number }
export const PLANTER = { deep: 0.5, top: 0.62, reach: 0.34 } as const;
export const PLANTERS: readonly Planter[] = [
  { x: 15, z: -8.5, floor: 0, level: 1, wide: 1.5 },
  { x: 22.6, z: -8.5, floor: 0, level: 2, wide: 2 }, { x: 25, z: -8.5, floor: 0, level: 2, wide: 2 }, { x: 28, z: -8.5, floor: 0, level: 2, wide: 2.4 },
  { x: 33, z: -8.5, floor: 2, level: 3, wide: 2.2 }, { x: 35.8, z: -8.5, floor: 2, level: 3, wide: 2.2 }, { x: 39, z: -8.5, floor: 2, level: 3, wide: 2.2 },
];
/** Cupboard of the services: somebody repairs there. */
export const SERVICES = { x: 18, z: -8.62, front: -8.3 } as const;
export const LAUNDRY = { x: [36.4, 37.6, 38.8], front: -8.2, table: { x: 40.4, front: -8.2 } } as const;
export const CHESTS = [{ x: 3.88, z: -6.6, level: 1 }, { x: 16.18, z: -6.6, level: 1 }] as const;
/** Boards of the captain, on the back wall, on each side of the lift. */
export const BOARDS = { shift: { x: 13.55, z: -8.72 }, level: { x: 10.25, z: -8.72 } } as const;
/** What is broken falls here, off every way. */
export const TROUBLE = { x: 12.75, z: -1.45, hx: 0.55, hz: 0.45 } as const;
