/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import { hold } from '../architecture/factoryCycles';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** The plinth of the map is our ground. Unfold the two drums along their line of centres,
 * then the tanks along their row. The line in front keeps its pitch and its place. */
export const UNIT = 24;
const tall = (y: number) => UNIT * (y - 0.08);
export const CABIN = { from: 0.65, to: 0.65 + 0.38 * UNIT, back: -7.65, front: -7.65 + 0.24 * UNIT, under: tall(0.23), over: tall(0.25), wall: 0.16 };
export const BENCH_X = 4.25;
export const ROOF_FAN = { x: CABIN.from + 0.32 * UNIT, y: tall(0.3055), z: CABIN.back + 0.15 * UNIT, radius: 0.036 * UNIT };
export const COLUMN_A = { x: 24.2, z: -15.5, radius: 0.06 * UNIT, top: tall(0.74), ring: 0.105 * UNIT, header: tall(0.81), beacon: tall(0.897) };
export const COLUMN_B = { x: COLUMN_A.x + Math.hypot(0.22, 0.18) * UNIT, z: COLUMN_A.z, radius: 0.048 * UNIT, top: tall(0.66), ring: 0.093 * UNIT, header: tall(0.72), beacon: tall(0.807) };
export const DECK = { y: tall(0.58), rail: 0.045 * UNIT, width: 0.06 * UNIT };
export const UPPER = { y: tall(0.7), ladder: 1.1 };
/** The map stair is too steep for a person's legs. Keep its radius, height and handrail,
 * and give it a landing halfway up at the inspection glass. */
const lap = 36, step = 2 * Math.PI / lap, r = 0.086 * UNIT, landing = Math.PI + 0.98;
export const STAIR = { inner: 1.59, outer: 0.11 * UNIT, from: landing + step, step, lap, gap: 15 * step, landing, mid: DECK.y / 2 };
export const STAIRS: Stairs = {
  x: COLUMN_A.x + r * Math.cos(STAIR.from), z: COLUMN_A.z + r * Math.sin(STAIR.from), yaw: -STAIR.from,
  count: 2 * lap - 1, run: r * step, rise: STAIR.mid / (lap - 1), bend: { r, way: -1, lap, floors: [0, STAIR.mid, DECK.y] },
};
export const BULB = { z: -13.1, y: tall(0.22), radius: 0.085 * UNIT, pitch: 0.22 * UNIT, first: 41 };
export const bulbsAt = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => BULB.first + i * BULB.pitch);
export const inletAt = (tank: number) => ({ x: tank - 2.59, y: BULB.y + 0.03 * UNIT, z: BULB.z - 0.46, radius: 0.02 * UNIT });
export const PUMP = { x: 40.45, y: tall(0.131), z: -7.9, radius: 0.028 * UNIT };
export const COOLERS = { from: 43, to: 43 + 0.28 * UNIT, z: -8.38, y: tall(0.14), radius: 0.033 * UNIT, rows: [-9.28, -7.48] };
export const FAN = { x: (COOLERS.from + COOLERS.to) / 2, y: tall(0.1955), z: COOLERS.z, radius: 0.044 * UNIT };
export const FLARE = { x: 35.8, z: -20.1, height: tall(0.8665), crown: tall(0.9135), brace: tall(0.72) };
export const pilot = (seconds: number, pace: number) => pace > 0 ? 0.5 + 0.5 * hold(seconds % 8, 4.6, 5.4, 6.6, 7.8) : 0;
/** Origin of the filling stations. They stay opposite the towers as the tank farm grows. */
export const FILL_LINE = 27.7;
export const refineryRoom = (level: number): Room => ({ length: 47.15 + (levelOf(level) - 1) * BULB.pitch, depth: 22.8, height: levelOf(level) === 3 ? 18.4 : 16.65, homeZ: BATH.z + BATH.depth / 2 });

export const ROSTER = { x: 1.78, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: refineryRoom(level).length - 1.52, z: -6.2 });
export const SILO = { x: 12.2, z: -9.3, width: 2.6, height: 5 } as const;
/** Open rack of the crystals: cradles in rows, one above the other. */
export const RACK = { x: 15.65, z: -9.6, width: 2.7, depth: 0.9, tiers: [0.42, 1.62, 2.82], across: 4, pitch: 0.62, top: 3.95 } as const;
export const cradles = RACK.tiers.flatMap((y) => Array.from({ length: RACK.across }, (_, i) => ({ x: RACK.x + (i - (RACK.across - 1) / 2) * RACK.pitch, y, z: RACK.z })));
/** The hopper hides the cup while it takes its crystal. */
export const LOADER = { x: 19.1, z: -9.2, rim: 2.2, half: 0.5 } as const;
export const BATH = { x: 22.1, z: -9.25, width: 2.4, depth: 1.7, low: 0.55, rim: 2.7, level: 2.42 } as const;
export const RAIL = { from: 18.2, to: 23.75, y: 4.6, z: -9.2, apart: 0.28 } as const;
/** Height of the floor of the cup, at rest and dipped, then of its yoke and of its rod. */
export const CUP = { up: 3, down: 1.15, yoke: 1.25, rod: 2.85, radius: 0.42 } as const;
export const CRYSTAL = { radius: 0.3, height: 0.95 } as const;
export const DESK = { x: 7.55, z: -5.3, front: 0.46, top: 1.05 } as const;
/** Behind a barrier in the first view: a split pipe, or the length of pipe of a change. */
export const TROUBLE = { x: 24.1, z: -5.1, hx: 1.15, hz: 0.6 } as const;

/** Cut at the front. Cover all ground posts. The rail carries the cup above the far eave. */
const covers = [1, 2, 3].map((level) => [
  { from: CABIN.to + 0.22, to: 18.85, back: -7.8, front: -1.73, under: 4.51, over: 4.64, posts: [10.26, 17.45] },
  { from: 18.85, to: 27.1, back: -6.63, front: -1.8, under: 4.89, over: 5.02, posts: [19.25, 26.91] },
  { from: 27.1, to: 38.88, back: -8.05, front: -1.68, under: 4.33, over: 4.46, posts: [27.44, 32.9, 35.72] },
  { from: 38.88, to: refineryRoom(level).length - 0.45, back: -6.5, front: -1.75, under: 3.75, over: 3.88, posts: [39.2, 42.89, ...(level > 1 ? [47.9] : []), ...(level > 2 ? [53.2] : [])] },
]);
export const coversAt = (level: number) => covers[levelOf(level) - 1]!;
const firstEave = Math.min(...covers.flat().map(c => c.back)), drums = [COLUMN_A, COLUMN_B];
/** The same edges that carry the roofs stop precipitation. */
export function roofOver(x: number, z: number, level: number, dx = 0, dz = 0): number | null {
  const left = x - dx, right = x + dx, back = z - dz, front = z + dz;
  let over = 0;
  if (right >= CABIN.from - 0.2 && left <= CABIN.to + 0.2 && front >= CABIN.back - 0.17 && back <= CABIN.front + 0.2) {
    over = right >= CABIN.from + 0.03 * UNIT && left <= CABIN.from + 0.25 * UNIT
      && front >= CABIN.back + 0.02 * UNIT && back <= CABIN.back + 0.18 * UNIT ? tall(0.332) : CABIN.over;
  }
  // At a joint the same snowflake can touch two roofs of different heights.
  if (front >= firstEave) for (const c of coversAt(level)) {
    if (right >= c.from && left <= c.to && front >= c.back && back <= c.front) over = Math.max(over, c.over);
  }
  if (over) return over;
  // Only test circles in their strip of the apron. The point of the drop nearest the axis reaches the shell first.
  if (front < COLUMN_A.z - COLUMN_A.ring || back > BULB.z + BULB.radius) return null;
  if (left <= COLUMN_B.x + COLUMN_B.ring) for (const c of drums) {
    const d2 = Math.max(0, Math.abs(x - c.x) - dx) ** 2 + Math.max(0, Math.abs(z - c.z) - dz) ** 2;
    if (d2 <= c.radius ** 2) return c.top + c.radius * 0.6;
    if (d2 <= c.ring ** 2 && (c === COLUMN_A || level > 1)) return c === COLUMN_A && level > 2 ? UPPER.y : DECK.y;
  }
  if (right < BULB.first - BULB.radius) return null;
  const side = BULB.radius ** 2 - Math.max(0, Math.abs(z - BULB.z) - dz) ** 2;
  for (let i = 0; i < level; i++) {
    const rr = side - Math.max(0, Math.abs(x - BULB.first - i * BULB.pitch) - dx) ** 2;
    if (rr > 0) return BULB.y + Math.sqrt(rr);
  }
  return null;
}

/** One belt under everything. A tray moves by one `pitch` at each lap. */
export const BELT = { z: -7.05, half: 0.35, y: 0.8, first: 13.5, pitch: 1.5 } as const;
export const TRAY = { width: 1.24, depth: 0.42, thick: 0.08 } as const;
export const CELL = { radius: 0.13, height: 0.5, pitch: 0.3, cap: 0.045 } as const;
/** Top of a sealed cell on the belt. */
export const CELL_TOP = BELT.y + TRAY.thick + CELL.height + CELL.cap;
export const stationsAt = (_level: number) => { const e = FILL_LINE; return { fill: e + 0.8, seal: e + 2.3, test: e + 3.8, racker: e + 6.8 }; };
/** Trays on the belt, both closed machines at its ends included. */
export const traysOn = (level: number) => Math.round((stationsAt(level).racker - BELT.first) / BELT.pitch);
/** Places of the cells on a tray, from its middle. */
export const seats = (cells: number) => Array.from({ length: cells }, (_, i) => (i - (cells - 1) / 2) * (cells > 2 ? CELL.pitch : 0.6));
export const HEADS = { up: 1.95, down: CELL_TOP + 0.03 } as const;
/** Rack of the finished cells. */
export const STORE = { dx: 9.35, z: -8.7, across: 9, deep: 2, tiers: [0.5, 1.35, 2.2, 3.05], pitch: 0.33, width: 3.2, depth: 0.86 } as const;
export const shelved = STORE.tiers.flatMap((y) => Array.from({ length: STORE.across * STORE.deep }, (_, i) => ({ x: ((i % STORE.across) - (STORE.across - 1) / 2) * STORE.pitch, y, z: STORE.z + (i < STORE.across ? 0.18 : -0.2) })));
export const BENCH = { dx: 12.2, z: -6.4, top: 0.95, width: 2.3, depth: 0.8 } as const;
/** Low consoles between the belt and the people who watch it. */
export const CONSOLE = { z: -6.45, depth: 0.34, top: 1, front: 0.17 } as const;
export const consolesAt = (level: number) => { const s = stationsAt(level); return [BELT.first, s.fill, ...(levelOf(level) > 1 ? [s.seal] : []), s.test + 1.2]; };
/** Low stands of the small cases: beside the crystals, then beside the finished cells. */
export const standsAt = (_level: number) => { const e = FILL_LINE; return [[{ x: 16.1, z: -6.15 }, { x: 18.3, z: -6.15 }], [{ x: e + 8.2, z: -6.3 }, { x: e + 10.2, z: -6.3 }]] as const; };
const BACK = Math.PI;
/** Wheels of the bath, of the first bulb and of the coolers. */
export const WHEELS = { bath: { x: 20, z: -5.6, face: BACK }, bulb: { x: 26.65, z: -5.6, face: BACK }, cooler: { x: 44.25, z: -5.6, face: BACK } } as const;
/** Duty lights stand over a waiting place on the same floor as the job. */
export const lampsAt = (level: number) => {
  const high = (x: number, z: number, floor = DECK.y) => ({ x, z, floor, y: 2.26 });
  const low = (x: number, y = 3.78) => ({ x, z: -3.2, floor: 0, y });
  return {
    cabin: low(5.85, 3.04), feeds: low(15.85), hall: low(24.25), line: low(32.4), pump: low(39.8, 3.24),
    deck: high(COLUMN_A.x - 1.13, COLUMN_A.z - 1.64),
    ...(level > 1 ? { aisle: low(46.6, 3.24), wing: high(COLUMN_B.x - 1.64, COLUMN_B.z + 0.33) } : {}),
    ...(level > 2 ? { upper: high(COLUMN_A.x - 0.7, COLUMN_A.z + 1.94, UPPER.y) } : {}),
  };
};

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
export const LAP = 12;
/** Seconds of the line in one second of the room, at full pace: the cup never swings. [TUNE] */
export const TEMPO = 0.75;
/** The whole line on one clock. One lap is one batch: one crystal in the bath, one tray filled. */
export function batchAt(clock: number) {
  const t = turn(clock, LAP);
  const way = ease(t, 3.2, 5) - ease(t, 10.2, 11.9);
  const dip = ease(t, 0.2, 1.4) - ease(t, 2, 3.1) + ease(t, 5.1, 6.4) - ease(t, 9.2, 10.2);
  return {
    x: LOADER.x + (BATH.x - LOADER.x) * way,
    y: CUP.up + (CUP.down - CUP.up) * dip,
    /** The crystal is put in deep in the hopper, and is gone before the cup comes out of the bath. */
    size: ease(t, 1.4, 2) - ease(t, 6.4, 9.2),
    /** Share of one pitch that the trays have done. */
    step: ease(t, 0.4, 2.4),
    head: ease(t, 2.8, 3.7) - ease(t, 7, 7.9),
    /** How full the cells under the heads are. The next tray comes empty. */
    fill: ease(t, 3.9, 6.8),
    press: ease(t, 2.9, 3.7) - ease(t, 4.6, 5.5),
    /** The cells under the press have their cap once it is down. */
    capped: t >= 3.9,
    test: ease(t, 3, 5) - ease(t, 6, 8),
  };
}
/** Tray `i` at this moment: its middle, how full its cells are, and whether they are sealed. */
export function trayAt(i: number, level: number, clock: number) {
  const { step, fill, capped } = batchAt(clock), s = stationsAt(level), x = BELT.first + (i + step) * BELT.pitch;
  // Before the step, the tray at a station is the one of the lap before: it is done.
  const near = (at: number) => step > 0.5 && Math.abs(x - at) < 0.01, done = (at: number) => x > at - 0.01;
  return { x, charge: near(s.fill) ? fill : done(s.fill) ? 1 : 0, sealed: near(s.seal) ? capped : done(s.seal) };
}
/** The tool goes along the article and back. It has its own clock: an order does not wait for the line. */
export const TOOL = { lap: 14, reach: 0.5, up: 1.95, down: 1.72 } as const;
export function toolAt(clock: number) {
  const t = turn(clock, TOOL.lap), down = ease(t, 0.5, 1.7) - ease(t, 11.6, 12.8);
  return { x: -TOOL.reach + 2 * TOOL.reach * (ease(t, 2, 6.4) - ease(t, 7, 11.3)), y: TOOL.up + (TOOL.down - TOOL.up) * down, down };
}
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));
