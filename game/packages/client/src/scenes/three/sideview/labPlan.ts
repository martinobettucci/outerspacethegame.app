/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres. Stocks, core, one bay for each line, then control, packing, rack, bench and gate. What
 * stands left of the last bay is at the same place at every level. */
export const START = 11.4, BAY = 7.6, TAIL = 21.2;
/** Where a line starts, and where the right end does. */
export const bayAt = (line: number) => START + BAY * line, endOf = (level: number) => bayAt(levelOf(level));
export const labRoom = (level: number): Room => ({ length: endOf(level) + TAIL, depth: 15.8, height: [9, 10.4, 11.8][levelOf(level) - 1]! });
export const linesOf = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => i);
export const gateOf = (level: number): Gap => ({ x: endOf(level) + 18.3, width: 3.4, height: 4.4 });
/** The window behind each reactor. */
export const glassOf = (level: number): Gap[] => linesOf(level).map((i) => ({ x: bayAt(i) + 3.4, width: 4.8, height: 7 }));

export const ROSTER = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: endOf(level) + 20.45, z: -6.2 });
export const TANK = { x: 3.3, z: -10.9, width: 2.6, height: 5 } as const;
/** The rack of the sealed jars. */
export const JARS = { x: 7.05, z: -11.1, width: 2.9, depth: 0.62, tiers: [0.42, 1.22, 2.02, 2.82], across: 6, pitch: 0.455, top: 3.55 } as const;
export const jarred = JARS.tiers.flatMap((y) => Array.from({ length: JARS.across }, (_, i) => ({ x: JARS.x + (i - (JARS.across - 1) / 2) * JARS.pitch, y, z: JARS.z })));
export const CORE = { x: 10, z: -12.2, foot: 1, armour: 0.72, top: 5.5, cradle: 6.7 } as const;
/** Behind a barrier in the first view: a split pipe, or the reactor glass of a change. */
export const TROUBLE = { x: 10.9, z: -5.2, hx: 1.15, hz: 0.6 } as const;
export const DESK = { x: 15.3, z: -5.3, front: 0.46, top: 1.05 } as const;

/** Glass cabin where the ingredient is weighed. `cup` is the column of the cup, `ledge` what hands rest on. */
export const DOSER = { from: 0.5, to: 1.7, cup: 1.35, z: -10.75, back: -11.35, front: -10.45, ledge: -10.1, top: 1.02, low: 1.14 } as const;
/** A closed glass on its own deck. Each line stands higher than the one before. */
export const REACTOR = { dx: 3.4, z: -11.6, radius: 0.92, deck: 1.14, decks: [1.5, 2.6, 3.7], glass: 2.1, lid: 2.55 } as const;
export const reactorAt = (line: number) => ({ x: bayAt(line) + REACTOR.dx, deck: REACTOR.decks[line]!, lid: REACTOR.decks[line]! + REACTOR.lid });
/** Where the cup is emptied: in the closed head over the lid. */
export const headAt = (line: number) => reactorAt(line).lid + 0.55;

/** The round table of a line. It turns through a closed housing at its back. */
export const TABLE = { dx: 6, z: -7.35, top: 1, radius: 0.92, ring: 0.7, places: 10, fill: 4, press: 6 } as const;
export const HOUSE = { half: 1.05, back: 1, face: 0.12, low: 1.42, top: 2.1 } as const;
const STEP = (Math.PI * 2) / TABLE.places;
/** A place of the table, from its middle: 0 at the back, then by the left to the front. */
export const placeAt = (n: number) => ({ x: -Math.sin(n * STEP) * TABLE.ring, z: -Math.cos(n * STEP) * TABLE.ring, turn: n * STEP - Math.PI });
export const NOZZLE = { up: 1.7, down: TABLE.top + 0.28 } as const;

/** Low consoles between a table, or the packing belt, and whoever watches it. */
export const CONSOLE = { z: -6.05, depth: 0.34, top: 0.92, front: 0.17 } as const;
export const consolesAt = (level: number) => [...linesOf(level).map((i) => bayAt(i) + TABLE.dx), endOf(level) + 6.4];
export const CONTROL = { dx: 1.9, z: -6.3, width: 2.8, depth: 0.76, top: 0.95 } as const;
/** The trays of packs come out of the packer and go into the lift of the rack, one `pitch` a lap. */
export const BELT = { dx: 4.7, z: -7.2, half: 0.34, y: 0.8, pitch: 0.9, trays: 4 } as const;
export const TRAY = { width: 0.86, depth: 0.4, thick: 0.05, seats: [-0.28, 0, 0.28] } as const;
export const RACK = { dx: 10.4, z: -9.2, across: 10, deep: 2, tiers: [0.45, 1.15, 1.85, 2.55], pitch: 0.325, width: 3.4, depth: 0.86, top: 3.25 } as const;
export const shelved = RACK.tiers.flatMap((y) => Array.from({ length: RACK.across * RACK.deep }, (_, i) => ({ x: ((i % RACK.across) - (RACK.across - 1) / 2) * RACK.pitch, y, z: RACK.z + (i < RACK.across ? 0.2 : -0.18) })));
/** Low plinth of the accessory. The hoop runs along it, clear of the largest article. */
export const BENCH = { dx: 14.6, z: -7.3, top: 0.34, width: 2.5, depth: 1.5, console: -5.95, rail: 0.93, high: 2.42, reach: 1.12, marks: 10 } as const;
/** Low stands of the small cases: by the jars, before each further line, and by the rack. */
export const standsAt = (level: number) => {
  const e = endOf(level), pair = (a: number, b: number) => [{ x: a, z: -6.3 }, { x: b, z: -6.3 }] as const;
  return [pair(5.9, 8.1), ...linesOf(level).slice(1).map((i) => pair(bayAt(i) + 1.6, bayAt(i) + 3.8)), pair(e + 9.4, e + 11.4)] as const;
};
const BACK = Math.PI;
/** One wheel for the water, and one for each line under its reactor. */
export const wheelsAt = (level: number) => [{ x: 5.2, z: -9.4, face: BACK }, ...linesOf(level).map((i) => ({ x: bayAt(i) + 5.3, z: -9.4, face: BACK }))];
/** Lamps under which the crew waits, before the machines and behind the tables. */
export const lampsAt = (level: number) => {
  const e = endOf(level), n = linesOf(level);
  return {
    front: [{ x: 11.2, z: -3.4, y: 4.4 }, ...n.slice(1).map((i) => ({ x: bayAt(i) + 3.4, z: -3.4, y: 4.4 })), { x: e + 8, z: -3.4, y: 4.4 }],
    back: [{ x: 7.6, z: -9.3, y: 4 }, ...n.map((i) => ({ x: bayAt(i) + 5.6, z: -9.3, y: 4 }))],
  };
};
export const postsAt = (level: number) => {
  const e = endOf(level), n = linesOf(level);
  return { front: [{ x: 12.6, z: -6.4 }, ...n.slice(1).map((i) => ({ x: bayAt(i) + 4.7, z: -6.4 })), { x: e + 8.7, z: -6.35 }], back: [{ x: 8.75, z: -10.2 }, ...n.map((i) => ({ x: bayAt(i) + 7.3, z: -10.6 }))] };
};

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
export const trayAt = (i: number, level: number, clock: number) => endOf(level) + BELT.dx + (i + batchAt(clock).step) * BELT.pitch;
/** Metres a second of a capsule in the tube over the lines, and its end above the packer. */
export const TUBE = { dx: 5.15, y: 2.6, speed: 2.4, from: 3.2, end: 4.8 } as const;
/** The capsule of a line, or nothing: one leaves each housing in each lap, all at the same pace, so none meets another. */
export function tubeAt(line: number, level: number, clock: number) {
  const from = bayAt(line) + TUBE.dx, x = from + (turn(clock, LAP) - TUBE.from) * TUBE.speed;
  return x < from || x > endOf(level) + TUBE.end ? null : x;
}
/** The hoop goes along the article and back. It has its own clock: an order does not wait for the lines. */
export const HOOP = 18;
export const hoopAt = (clock: number) => { const t = turn(clock, HOOP); return BENCH.reach * (2 * (ease(t, 0.6, 8.4) - ease(t, 9.6, 17.4)) - 1); };
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));
