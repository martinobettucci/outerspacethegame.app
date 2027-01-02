/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import { levelOf } from './sidePlan';

/** Metres for one unit of the building of the colony (`architecture/waterworks.ts`). */
export const UNIT = 18;
/** Where the model has its middle, and the height of its ground. */
const MIDDLE = 20.6, GROUND = 0.083, AXIS = -0.06;
/** A point of the model in the place. `deep` holds for the aqueduct and what is fixed to it. */
export const outside = (x: number) => MIDDLE + x * UNIT, tall = (y: number) => (y - GROUND) * UNIT, deep = (z: number) => CANAL.z + (z - AXIS) * UNIT;

/** The aqueduct: four pairs of piers, three vaults, the channel over them. */
export const CANAL = {
  z: -13.8, from: outside(-0.45), to: outside(0.45), under: tall(0.432), floor: tall(0.462), rim: tall(0.519), rail: tall(0.529), half: 0.091 * UNIT, inside: 0.081 * UNIT,
} as const;
export const PIERS = [-0.42, -0.14, 0.14, 0.42].map(outside);
export const VAULT = { spring: tall(0.3), radius: 0.124 * UNIT, deep: 0.188 * UNIT } as const;

/** Behind the canal the mast and the nets stand on masonry: from below, the canal would hide them. */
export const PLINTH = { y: 2.4, from: 14.4, to: 29, near: -18, far: -21.4 } as const;
export const MAST = { x: outside(-0.22), z: -19.2 } as const;
/** Top of the mast over the ground of the place: a stage of three sails more at each level. */
export const crownOf = (level: number) => PLINTH.y + tall(0.5 + 0.13 * levelOf(level));
export const NETS = { x: [0.1, 0.34].map(outside), half: 0.1 * UNIT, low: PLINTH.y + tall(0.34), high: PLINTH.y + tall(0.62), foot: -18.85, lean: -1.08, belly: 0.045 * UNIT } as const;

export const waterRoom = (level: number): Room => ({ length: 42.6, depth: 23, height: +(crownOf(level) + 1.3).toFixed(1) });
/** Middle of the loading bay. */
export const BAY = 36.4;

export const ROSTER = { x: 1.7, z: -6.25 } as const;
export const levelBoard = { x: 41.4, z: -6.2 } as const;
/** The valve board stands between the feeds. Its wheel lies on the right of it. */
export const VALVES = { x: 6.35, z: -6.35, post: { x: 8.05, z: -5.45, face: -Math.PI / 2 } } as const;
export const FEEDS = [{ x: 4.05, z: -9 }, { x: 8.55, z: -9 }] as const;
export const FEED = { width: 2.8, height: 5.7 } as const;
export const BENCH = { x: 11.1, z: -6.35, top: 1.02, front: 0.42 } as const;
/** Where a sample case waits: at the bench, then at the tap. */
export const STANDS = [{ x: 13, z: -6.55 }, { x: 16.7, z: -6.55 }] as const;
export const DESK = { x: 20, z: -5.95, top: 1.05, front: 0.46 } as const;
/** Small roofs on two posts: over the bench and over the pump desk. */
export const ROOFS = [{ x: BENCH.x, half: 1.35 }, { x: DESK.x, half: 1.5 }].map(({ x, half }) => ({ from: x - half, to: x + half, back: -7, front: -4.75, under: 2.78, over: 2.92, posts: -6.88 }));
/** The lamp that burns while the line stands: a post beside the desk, its arm over the way. */
export const SERVICE = { post: { x: 22.85, z: -6.2 }, lamp: { x: 21, y: 4.55, z: -3.7 } } as const;
/** The free ways along the room: by the posts, then at the front. */
export const AISLES = [-4, -1.3] as const;
/** Filter plates are washed on this rack. */
export const WASH = { post: { x: 28.05, z: -5.5, face: Math.PI / 2 }, rack: 30.7 } as const;
/** A leak, its repair and a refit all happen here, clear of the walks. */
export const TROUBLE = { x: 24.4, z: -6.55, hx: 1.25, hz: 0.8 } as const;

/** The round tanks of the new water: under the arches, then in front of them. `needs`: the level that brings each. */
export const REAR = { z: CANAL.z, radius: 0.092 * UNIT, height: 0.19 * UNIT, foot: tall(0.11) } as const;
export const FRONT = { z: -9, radius: 0.075 * UNIT, height: 0.11 * UNIT, foot: tall(0.11) } as const;
const WELLS = [{ x: outside(0), row: REAR, needs: 1 }, { x: outside(0.28), row: REAR, needs: 1 }, { x: outside(-0.28), row: REAR, needs: 2 }, { x: outside(-0.33), row: FRONT, needs: 2 }, { x: outside(-0.1), row: FRONT, needs: 3 }] as const;
export interface Tank { x: number; z: number; radius: number; height: number; foot: number; front: boolean }
const tankOf = ({ x, row }: (typeof WELLS)[number]): Tank => ({ x, ...row, front: row === FRONT });
/** The green lamp of a tank stands on its beam. In front it stands aside, clear of the hoop. */
export const lampOf = (t: Tank) => ({ x: t.x + (t.front ? 0.56 : 0), y: t.foot + t.height + (t.front ? 0.78 : 1.19), z: t.z });
export const tanksAt = (level: number) => WELLS.filter((w) => w.needs <= levelOf(level)).map(tankOf);
/** Wells in front of the arches that wait for their tank: a lid, and nothing that works. */
export const cappedAt = (level: number) => WELLS.filter((w) => w.row === FRONT && w.needs > levelOf(level)).map(tankOf);

/** The bronze main at the foot of the arches, and the riser at their left end. */
export const MAIN = { y: 0.95, z: -11.7, from: 14.2, to: BAY - 2.2 } as const;
export const RISER = { x: PIERS[0]!, y: tall(0.5) } as const;
/** The return for the second pass of the heavy line, between the front tanks and the arches. */
export const BEND = { x: outside(-0.036), z: -11.05, radius: 0.042 * UNIT, top: tall(0.311) } as const;
export const KIOSK = { x: outside(0.07), z: -9, width: 0.085 * UNIT, depth: 0.09 * UNIT, over: tall(0.217) } as const;
/** The pumps: two rotors in one housing, whose top leans to the viewer. */
export const PUMPS = { x: outside(0.29), wide: 0.25 * UNIT, z: -9, rotors: [0.225, 0.355].map(outside), y: 1.72, lean: 0.84, radius: 0.052 * UNIT } as const;
export const METER = { x: 30.8, y: 1.75, z: -9 } as const;

/** The walkway behind the canal, and its stair at the right end. */
export const WALK = { y: 7.75, from: 12.3, to: 29.2, near: -15.72, far: -17.55, line: -16.6 } as const;
const FLIGHT = { count: 37, run: 0.27, rise: WALK.y / 37 } as const;
export const STAIRS: Stairs = { x: WALK.to + FLIGHT.count * FLIGHT.run, z: WALK.line, yaw: -Math.PI / 2, ...FLIGHT, y: 0 };
/** The one lamp of the walkway while the line stands, over its floor. */
export const ALOFT = { post: { x: 21.7, z: -17.2 }, lamp: { x: 21, y: 2.75, z: -16.7 } } as const;
/** The screen of the canal, and the post of whoever rakes it. */
export const SCREEN = { from: 13.25, to: 14.75, y: WALK.y + 0.2, post: { x: 14.13, y: WALK.y, z: -16.74, face: 0 } } as const;

/** What stops a drop: a roof, the canal, the walkway, the cabin, the housing of the pumps. Nothing over the terrace. */
export function roofOver(x: number, z: number): number | null {
  for (const r of ROOFS) if (x >= r.from && x <= r.to && z >= r.back && z <= r.front) return r.over;
  if (x >= CANAL.from && x <= CANAL.to && Math.abs(z - CANAL.z) <= CANAL.half + 0.2) return CANAL.rail;
  if (x >= WALK.from && x <= WALK.to && z <= CANAL.z && z >= WALK.far) return WALK.y;
  if (Math.abs(x - KIOSK.x) <= KIOSK.width / 2 + 0.12 && Math.abs(z - KIOSK.z) <= KIOSK.depth / 2 + 0.12) return KIOSK.over;
  if (Math.abs(x - PUMPS.x) <= PUMPS.wide / 2 + 0.2 && Math.abs(z - PUMPS.z) <= 1.35) return 2.95;
  if (x >= PLINTH.from && x <= PLINTH.to && z <= PLINTH.near && z >= PLINTH.far) return PLINTH.y;
  return null;
}

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
/** Starts and stops with no speed and no jerk. */
export function ease(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * x * (10 + x * (6 * x - 15));
}

export const BRIDGE = { from: outside(-0.25), to: outside(0.25), lap: 48, dip: 0.03 * UNIT } as const;
/** The bridge crosses the canal, stops, takes its sample, and only then goes back. */
export function samplingAt(clock: number) {
  const t = turn(clock, BRIDGE.lap), way = ease(t, 6, 23.5) - ease(t, 30, 47.5);
  const down = Math.max(ease(t, 0.3, 1.9) - ease(t, 3.6, 5.2), ease(t, 24.3, 25.9) - ease(t, 27.6, 29.2));
  return { x: BRIDGE.from + (BRIDGE.to - BRIDGE.from) * way, down };
}
export const ARM = { lap: 16, up: 1.15 } as const;
/** The pipe comes down, closes on the wagon, lets a load through, then opens. */
export function loadingAt(clock: number) {
  const t = turn(clock, ARM.lap), down = ease(t, 1.5, 4.5) - ease(t, 12, 15);
  return { down, draw: ease(t, 5, 6) - ease(t, 10.5, 11.5) };
}
/** Share of the canal under water. A little stays in it when the line stands. */
export const canalShare = (pace: number) => 0.14 + 0.74 * Math.min(1, Math.max(0, pace));

/** The wind of the place, as over the colony. It does not depend on the line. */
export const vaneAt = (seconds: number, tier: number, i: number) => (Math.PI / 60) * Math.sin(Math.PI * 2 * (seconds / 6 + i / 3 + tier / 8));
export const netAt = (seconds: number, i: number) => 1 + 0.09 * Math.sin(Math.PI * 2 * (seconds / 5 + i * 0.24));
