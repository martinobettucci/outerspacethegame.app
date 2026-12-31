/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres in one unit of the building outside, and the height of one of its places over the terrace. */
export const UNIT = 30;
export const tall = (y: number) => (y - 0.08) * UNIT;

/** The three pods, by the line that they hold: the lowest one, the middle one, the highest one. They stand
 * further apart than outside, so that the lowest one leaves the stair and the lift in sight. */
export const PODS = [{ x: 20.5, z: -8.8, floor: tall(0.17) }, { x: 6.1, z: -13.2, floor: tall(0.27) }, { x: 26, z: -13.2, floor: tall(0.37) }] as const;
/** Every size of a pod from its middle and its floor. `free` is the room inside its wall. */
export const POD = { radius: 0.138 * UNIT, belly: 0.11 * UNIT, slab: 0.03 * UNIT, glass: 0.132 * UNIT, free: 3.84, ring: 0.138 * UNIT, roof: 0.178 * UNIT, roofRadius: 0.085 * UNIT, foot: 0.1 * UNIT, column: 0.05 * UNIT, cut: 1.31 } as const;
/** The core: its foot, its shaft in pearl plates, its cap and what stands on it. */
export const CORE = { x: 15, z: -13.6, foot: 0.135 * UNIT, step: 0.115 * UNIT, wall: 0.09 * UNIT, open: 1.22, under: tall(0.44), cap: 0.139 * UNIT, top: tall(0.52), plate: tall(0.638), sample: tall(0.712), rise: 0.018 * UNIT, crown: tall(0.888), tip: tall(0.898) } as const;
export const FLOORS = [0, ...PODS.map((p) => p.floor)] as readonly number[];
/** Depth of a floor of the core, and the room in front of its stair and its lift. */
export const GALLERY = { from: 12.3, to: 17.7, back: -13, front: -11, thick: 0.2 } as const;
/** Ways from the core to the pods: one along the first one, then to the left and to the right. */
export const BRIDGE = { z: -11.5, half: 0.56, thick: 0.28, door: 1.7 } as const;
export const BALCONY = { from: 15.2, to: 16.2, front: -6.45, joint: -7.55 } as const;

/** The spiral stair behind the galleries: fourteen treads and a landing for each floor. */
const R = 0.91, LAP_TREADS = 16, FROM = -Math.PI / 2 - Math.PI / 8;
export const SPIRAL = { x: 13.85, z: -14.3, outer: 1.36, post: 0.1, line: R } as const;
export const stairOf = (): Stairs => ({
  x: SPIRAL.x + R * Math.cos(FROM), z: SPIRAL.z - R * Math.sin(FROM), yaw: FROM, count: LAP_TREADS * (FLOORS.length - 1) - 1, run: (2 * Math.PI * R) / LAP_TREADS, rise: 0.19, bend: { r: R, way: -1, lap: LAP_TREADS, floors: FLOORS },
});
export const LIFT = { x: 16.45, z: -14.3, half: 0.7, deep: 0.65, front: -13.65, wait: -12.75, high: 2.02 } as const;

/** The terrace is as long at every level: a level opens a pod. */
export const ROOM = { length: 32.8, depth: 18.2 } as const;
export const labRoom = (level: number): Room => ({ ...ROOM, height: [13.8, 22.2, 25.4][levelOf(level) - 1]! });
export const linesOf = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => i);
/** Pods where plants grow until their line is built. */
export const gardensOf = (level: number) => [0, 1, 2].filter((i) => i >= levelOf(level));

export const ROSTER = { x: 1.3, z: -5 } as const;
export const LEVEL_BOARD = { x: 31.7, z: -4.9 } as const;
export const TANK = { x: 2.4, z: -8.9, width: 2.4, height: 4.1 } as const;
/** The rack of the sealed jars. */
export const JARS = { x: 10.25, z: -5.2, width: 2.9, depth: 0.62, tiers: [0.42, 1.14, 1.86], across: 6, pitch: 0.455, top: 2.5 } as const;
export const jarred = JARS.tiers.flatMap((y) => Array.from({ length: JARS.across }, (_, i) => ({ x: JARS.x + (i - (JARS.across - 1) / 2) * JARS.pitch, y, z: JARS.z })));
/** Behind a barrier in the first view: a split pipe, or the reactor glass of a change. */
export const TROUBLE = { x: 14.2, z: -4.4, hx: 1.15, hz: 0.6 } as const;
export const DESK = { x: 3.6, z: -4.9, front: 0.46, top: 1.05 } as const;

/** In a pod, from its middle and its floor. Glass cabin where the ingredient is weighed: `cup` is the
 * column of the cup, `ledge` what hands rest on. */
export const DOSER = { from: -3.25, to: -2.05, cup: -2.4, z: -1.15, back: -1.75, front: -0.85, ledge: -0.5, top: 1.02, low: 1.14 } as const;
/** A closed glass on its own low deck. */
export const REACTOR = { x: -0.35, z: -2, radius: 0.92, deck: 1.14, foot: 0.42, glass: 2.1, lid: 0.42 + 2.55 } as const;
/** Where the cup is emptied: in the closed head over the lid. */
export const HEAD = REACTOR.lid + 0.55;
/** The round table of a line. It turns through a closed housing at its back. */
export const TABLE = { x: 2.25, z: -0.75, top: 1, radius: 0.92, ring: 0.7, places: 10, fill: 4, press: 6 } as const;
export const HOUSE = { half: 1.05, back: 1, face: 0.12, low: 1.42, top: 2.1 } as const;
const STEP = (Math.PI * 2) / TABLE.places;
/** A place of the table, from its middle: 0 at the back, then by the left to the front. */
export const placeAt = (n: number) => ({ x: -Math.sin(n * STEP) * TABLE.ring, z: -Math.cos(n * STEP) * TABLE.ring, turn: n * STEP - Math.PI });
export const NOZZLE = { up: 1.7, down: TABLE.top + 0.28 } as const;
/** From the frame of a pod to the place. */
export const inPod = (line: number, x: number, y: number, z: number) => { const p = PODS[line]!; return [p.x + x, p.floor + y, p.z + z] as const; };

/** Low consoles between a table, or the packing belt, and whoever watches it. */
export const CONSOLE = { z: 0.55, depth: 0.34, top: 0.92, front: 0.17 } as const;
export const CONTROL = { x: 6.9, z: -4.9, width: 2.8, depth: 0.76, top: 0.95 } as const;
/** The trays of packs come out of the packer and go into the closed joint of the rack, one `pitch` a lap. */
export const BELT = { x: 17, z: -3.95, half: 0.34, y: 0.8, pitch: 0.9, trays: 4, console: { x: 18.7, z: -2.8 } } as const;
export const TRAY = { width: 0.86, depth: 0.4, thick: 0.05, seats: [-0.28, 0, 0.28] } as const;
export const RACK = { x: 23.35, z: -3.95, across: 10, deep: 2, tiers: [0.36, 0.92, 1.48], pitch: 0.325, width: 3.4, depth: 0.86, top: 1.98 } as const;
export const shelved = RACK.tiers.flatMap((y) => Array.from({ length: RACK.across * RACK.deep }, (_, i) => ({ x: RACK.x + ((i % RACK.across) - (RACK.across - 1) / 2) * RACK.pitch, y, z: RACK.z + (i < RACK.across ? 0.2 : -0.18) })));
/** Low plinth of the accessory. The hoop runs along it, clear of the largest article. */
export const BENCH = { x: 28.1, z: -5, top: 0.34, width: 2.5, depth: 1.5, console: -3.65, rail: 0.93, high: 2.42, reach: 1.12, marks: 10 } as const;

export interface Stand { x: number; y: number; z: number; face: number }
/** The small case of jars waits by its rack, and in each pod beside its door. */
export const JAR_STAND: Stand = { x: 12.3, y: 0, z: -7.2, face: Math.PI };
/** The door of a pod is on the side of the core. */
export const doorOf = (line: number) => (line === 1 ? 1 : -1);
export const podStand = (line: number): Stand => { const [x, y, z] = inPod(line, 0.6 * doorOf(line), 0, 2.72); return { x, y, z, face: (-doorOf(line) * Math.PI) / 2 }; };
/** Two stands before the finished medicine. */
export const PACK_STANDS: readonly Stand[] = [22.35, 24.35].map((x) => ({ x, y: 0, z: -2.85, face: Math.PI }));
export const standsAt = (level: number): Stand[] => [JAR_STAND, ...linesOf(level).map(podStand), ...PACK_STANDS];

const BACK = Math.PI;
/** One wheel for the water, and one for each line under its reactor. */
export const wheelsAt = (level: number) => [{ x: 5.2, y: 0, z: -6.95, face: BACK }, ...linesOf(level).map((i) => { const [x, y, z] = inPod(i, 0.55, 0, 0.15); return { x, y, z, face: BACK }; })];

/** Glass roofs over the work of the terrace: nobody works in the rain. `y` is their lower side. */
export const AWNINGS = [{ from: 0.4, to: 13.1, back: -7.5, front: -2.3, y: 2.98 }, { from: 16.1, to: 25.3, back: -4.42, front: -1.3, y: 2.72 }, { from: 26, to: 32.5, back: -6.7, front: -2, y: 3.62 }] as const;
/** Small glass roofs over the ways, where neither the cap nor a pod is over the head: nobody carries in the rain. Their posts
 * stand outside the rails, off the way of an arm. */
const HEADROOM = 2.3;
export const COVERS = [
  { from: 15.15, to: 16.3, back: -9.65, front: -7.4, y: FLOORS[1]! + HEADROOM, posts: [[15.16, -9.5], [15.16, -7.6]] }, { from: 15.15, to: 16.75, back: -7.4, front: -6.4, y: FLOORS[1]! + HEADROOM, posts: [[15.16, -6.42], [16.6, -6.42]] },
  { from: 10.02, to: 11.7, back: -11.9, front: -11, y: FLOORS[2]! + HEADROOM, posts: [[10.4, -12.09], [11.5, -12.09]] }, { from: 18.4, to: 22.25, back: -11.9, front: -11, y: FLOORS[3]! + HEADROOM, posts: [[18.6, -12.09], [20.1, -12.09], [21.6, -12.09]] },
] as const;
/** What stops a drop over a point: a pod, the cap of the core, a way between them or a glass roof. */
export function roofOver(x: number, z: number): number | null {
  let high = -1;
  for (const p of PODS) if (Math.hypot(x - p.x, z - p.z) < POD.radius) high = Math.max(high, p.floor + POD.roof);
  if (Math.hypot(x - CORE.x, z - CORE.z) < CORE.cap) high = Math.max(high, CORE.under);
  if (x > BALCONY.from && x < BALCONY.to && z > GALLERY.front && z < BALCONY.front) high = Math.max(high, FLOORS[1]!);
  if (Math.abs(z - BRIDGE.z) < BRIDGE.half) for (const [i, a, b] of [[1, PODS[1].x, GALLERY.from], [2, GALLERY.to, PODS[2].x]] as const) if (x > a && x < b) high = Math.max(high, PODS[i].floor);
  for (const a of [...AWNINGS, ...COVERS]) if (x > a.from && x < a.to && z > a.back && z < a.front) high = Math.max(high, a.y);
  return high < 0 ? null : high;
}

/** Lamps under which the crew waits. They hang from a glass roof, from the first gallery and from the roof of each pod. */
export const lampsAt = (level: number) => [
  { x: 5.1, y: 2.42, z: -3.3, hangs: AWNINGS[0].y }, { x: 10.6, y: 2.42, z: -3.5, hangs: AWNINGS[0].y }, { x: 15, y: 2.02, z: -11.7, hangs: FLOORS[1]! - GALLERY.thick }, { x: 20.8, y: 2.26, z: -2, hangs: AWNINGS[1].y }, { x: 28.4, y: 3.06, z: -2.7, hangs: AWNINGS[2].y },
  ...linesOf(level).map((i) => { const [x, y, z] = inPod(i, 0.1, 3.5, 1.35); return { x, y, z, hangs: PODS[i]!.floor + POD.roof - 0.26 }; }),
];

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
export const LAP = 16;
/** Seconds of the line in one second of the room, at full pace: nothing swings and nothing spills. [TUNE] */
export const TEMPO = 0.75;
/** The whole line on one clock. One lap is one batch: one dose in the reactor, one pack filled. */
export function batchAt(clock: number) {
  const t = turn(clock, LAP);
  return {
    laps: Math.floor(clock / LAP + 1e-9),
    /** Height of the cup, from the balance (0) to the head of the reactor (1). */
    cup: ease(t, 2.6, 7.6) - ease(t, 8.8, 13.6),
    /** What it holds. It empties inside the closed head. */
    dose: ease(t, 0.3, 2.3) - ease(t, 7.8, 8.6),
    weighs: t > 0.3 && t < 2.3,
    /** The liquor of the reactor, which the table draws and the water makes up. */
    level: 1 - 0.2 * ease(t, 5, 9.5) + 0.2 * ease(t, 10, 15.6),
    /** Share of one place that the table has turned. */
    step: ease(t, 0.4, 3),
    head: ease(t, 3.5, 4.6) - ease(t, 10, 11),
    fill: ease(t, 5, 9.5),
    press: ease(t, 3.5, 4.6) - ease(t, 6, 7),
    /** The pack under the press is closed once it is down. */
    capped: t >= 4.8,
  };
}
/** How far the table has turned: it never goes back. */
export const turnAt = (clock: number) => { const { laps, step } = batchAt(clock); return (laps + step) * STEP; };
/** Pack `i` of the table: its place, how full it is and whether it is closed. It changes at the back only. */
export function packAt(i: number, clock: number) {
  const { laps, step, fill, capped } = batchAt(clock), at = turn(i + laps + step, TABLE.places);
  // Before the step, the pack at a station is the one of the lap before: it is done.
  const near = (n: number) => step > 0.5 && Math.abs(at - n) < 0.01, done = (n: number) => at > n - 0.01;
  return { at, charge: near(TABLE.fill) ? fill : done(TABLE.fill) ? 1 : 0, sealed: near(TABLE.press) ? capped : done(TABLE.press) };
}
export const trayAt = (i: number, clock: number) => BELT.x + (i + batchAt(clock).step) * BELT.pitch;

type P3 = readonly [number, number, number];
/** The closed glass tube of each line, from its housing over the rail of its pod down to the packer. */
export const TUBE = { radius: 0.19, speed: 2.4, from: 3.2, y: 2.3 } as const;
const tubes: readonly (readonly P3[])[] = [0, 1, 2].map((line): P3[] => {
  const p = (x: number, y: number, z: number): P3 => inPod(line, x, y, z), y = TUBE.y, out = 4.19, top: P3[] = [p(1.45, HOUSE.top, -1.3), p(1.45, 2.95, -1.3), p(1.45, 2.95, out)], [x] = p(1.45, 0, 0), z = PODS[line]!.z + out, end = 1.9;
  if (line === 0) return [...top, [x, y, z], [x, y, -4.2], [17.4, y, -4.2], [17.4, end, -4.2]];
  if (line === 1) return [...top, [x, y, z], [14.9, y, z], [14.9, y, -3.95], [16.75, y, -3.95], [16.75, end, -3.95]];
  return [...top, [x, y, z], [25.6, y, z], [25.6, y, -3.7], [17.4, y, -3.7], [17.4, end, -3.7]];
});
export const tubeOf = (line: number) => tubes[line]!;
export const tubeLong = (line: number) => { const w = tubeOf(line); return w.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - w[i]![0], b[1] - w[i]![1], b[2] - w[i]![2]), 0); };
/** The capsule of a line, or nothing: one leaves each housing in each lap, and each line has a tube of its own. */
export function capsuleAt(line: number, clock: number): P3 | null {
  let left = turn(clock - TUBE.from, LAP) * TUBE.speed;
  const way = tubeOf(line);
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1]!, b = way[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (left <= l) { const k = left / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    left -= l;
  }
  return null;
}
/** The sample over the core rises, holds and comes back, as seen from the colony. */
export const HOVER = 13;
export const hoverAt = (clock: number) => { const t = turn(clock, HOVER); return ease(t, 0, 4) - ease(t, 6.5, 10.5); };
/** The hoop goes along the article and back. It has its own clock: an order does not wait for the lines. */
export const HOOP = 18;
export const hoopAt = (clock: number) => { const t = turn(clock, HOOP); return BENCH.reach * (2 * (ease(t, 0.6, 8.4) - ease(t, 9.6, 17.4)) - 1); };
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));
