/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres. The matter goes from left to right. Everything up to `JOIN` stands at the same place at
 * every level. A wing comes in there, and the filling line, the racks, the bench and the gate are
 * always at the right end. */
export const JOIN = 23.2, WINGS = [9, 7.5] as const, END = 18;
/** Where the right end starts. */
export const endOf = (level: number) => JOIN + WINGS.slice(0, levelOf(level) - 1).reduce((n, w) => n + w, 0);
export const refineryRoom = (level: number): Room => ({ length: endOf(level) + END, depth: 16.8, height: [11, 12, 13.2][levelOf(level) - 1]! });
export const gateOf = (level: number): Gap => ({ x: endOf(level) + 15.6, width: 3.8, height: 4.6 });
/** The glass behind the columns, and the one through which the flare is seen. */
export const glassOf = (level: number): Gap[] => [{ x: 18.7, width: 10, height: 8.9 }, ...(levelOf(level) > 2 ? [{ x: 36, width: 6, height: 8.9 }] : [])];

export const ROSTER = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: endOf(level) + 17.25, z: -6.2 });
export const SILO = { x: 3.2, z: -9.3, width: 2.6, height: 5 } as const;
/** Open rack of the crystals: cradles in rows, one above the other. */
export const RACK = { x: 6.65, z: -9.6, width: 2.7, depth: 0.9, tiers: [0.42, 1.62, 2.82], across: 4, pitch: 0.62, top: 3.95 } as const;
export const cradles = RACK.tiers.flatMap((y) => Array.from({ length: RACK.across }, (_, i) => ({ x: RACK.x + (i - (RACK.across - 1) / 2) * RACK.pitch, y, z: RACK.z })));
/** The hopper hides the cup while it takes its crystal. */
export const LOADER = { x: 9.2, z: -9.2, rim: 2.2, half: 0.5 } as const;
export const BATH = { x: 12.2, z: -9.25, width: 2.4, depth: 1.7, low: 0.55, rim: 2.7, level: 2.42 } as const;
export const RAIL = { from: 8.3, to: 13.85, y: 4.6, z: -9.2, apart: 0.28 } as const;
/** Height of the floor of the cup, at rest and dipped, then of its yoke and of its rod. */
export const CUP = { up: 3, down: 1.15, yoke: 1.25, rod: 2.85, radius: 0.42 } as const;
export const CRYSTAL = { radius: 0.3, height: 0.95 } as const;
export const DESK = { x: 13.9, z: -5.3, front: 0.46, top: 1.05 } as const;
/** Behind a barrier in the first view: a split pipe, or the length of pipe of a change. */
export const TROUBLE = { x: 17.45, z: -5.1, hx: 1.15, hz: 0.6 } as const;

export const COLUMN_A = { x: 16.4, z: -10.9, radius: 0.95, top: 8 } as const, COLUMN_B = { x: 21, z: -10.9, radius: 0.8, top: 6.9 } as const;
export const STAIR = { inner: 1.07, outer: 1.82, start: 0.63, turn: 7.23, steps: 21 } as const;
export const BULB = { z: -8.45, y: 2.4, radius: 0.95 } as const;
export const bulbsAt = (level: number) => [18.9, 27.7, 36].slice(0, levelOf(level));
export const DECK = { from: 15, y: 4.2, near: -7.4, far: -8.98 } as const;
export const deckEnd = (level: number) => (levelOf(level) > 1 ? endOf(level) - 0.35 : 22.4);
/** Around the first column, at the third level. */
export const UPPER = { from: 14.7, to: 18.1, y: 7, near: -8.3, far: -9.78 } as const;
export const COOLERS = { from: 24.2, to: 29.5, z: -10.9, radius: 0.55, rows: [5.65, 7.25], legs: [25.2, 28.6] } as const;
export const FAN = { x: 31.45, y: 6.4, z: -10.9, radius: 0.8 } as const;
export const FLARE = { x: 36, z: -34, height: 9.5 } as const;

/** One belt under everything. A tray moves by one `pitch` at each lap. */
export const BELT = { z: -7.05, half: 0.35, y: 0.8, first: 4.5, pitch: 1.5 } as const;
export const TRAY = { width: 1.24, depth: 0.42, thick: 0.08 } as const;
export const CELL = { radius: 0.13, height: 0.5, pitch: 0.3, cap: 0.045 } as const;
/** Top of a sealed cell on the belt. */
export const CELL_TOP = BELT.y + TRAY.thick + CELL.height + CELL.cap;
export const stationsAt = (level: number) => { const e = endOf(level); return { fill: e + 0.8, seal: e + 2.3, test: e + 3.8, racker: e + 6.8 }; };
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
export const consolesAt = (level: number) => { const s = stationsAt(level); return [4.5, s.fill, ...(levelOf(level) > 1 ? [s.seal] : []), s.test + 1.2]; };
/** Low stands of the small cases: beside the crystals, then beside the finished cells. */
export const standsAt = (level: number) => { const e = endOf(level); return [[{ x: 7.1, z: -6.15 }, { x: 9.3, z: -6.15 }], [{ x: e + 8.2, z: -6.3 }, { x: e + 10.2, z: -6.3 }]] as const; };
const BACK = Math.PI;
/** Wheels of the bath, of the first bulb and of the coolers. */
export const WHEELS = { bath: { x: 11, z: -5.6, face: BACK }, bulb: { x: 20.1, z: -5.6, face: BACK }, cooler: { x: 26, z: -5.6, face: BACK } } as const;
/** Lamps under which the crew waits. Heights are over their floor. */
export const lampsAt = (level: number) => {
  const e = endOf(level), n = levelOf(level);
  return { hall: { x: 13, z: -3.4, y: 4.4 }, line: { x: e + 4.9, z: -3.4, y: 4.4 }, deck: { x: 18.7, z: -8.1, y: 2.7 }, ...(n > 1 ? { aisle: { x: 26.4, z: -3.4, y: 4.4 }, wing: { x: 28, z: -8.1, y: 2.7 } } : {}) };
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
