/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres. The food goes from left to right. Everything up to `JOIN` stands at
 * the same place at every level, wings come in there, and dispatch is always
 * at the right end. */
export const JOIN = 32.8, WING = 14.6, BAY = 8.4;
const wings = (level: number) => levelOf(level) - 1;
export const farmRoom = (level: number): Room => ({
  length: JOIN + BAY + WING * wings(level), depth: 16.8, height: [10.4, 12, 14][wings(level)]!,
});
export const gateOf = (level: number): Gap => ({ x: farmRoom(level).length - 4.3, width: 5.4, height: 5.9 });
/** The glazed wall behind the terraces. */
export const GLAZED: Gap = { x: 11, width: 10.4, height: 7.9 };
export const wingsAt = (level: number) => Array.from({ length: wings(level) }, (_, i) => JOIN + i * WING);

export const ROSTER = { x: 1.7, z: -6.25 };
export const levelBoard = (level: number) => ({ x: farmRoom(level).length - BAY + 0.6, z: -6.2 });
/** The valve board, and its wheel on the right of it. The mixing tanks stand behind. */
export const VALVES = { x: 3.5, z: -6.35, post: { x: 5.2, z: -5.5, face: -Math.PI / 2 } } as const;
export const MIXERS = [{ x: 1.8, z: -9.4 }, { x: 4.2, z: -9.4 }] as const;

/** Four planted steps climb to the glass. `soil` is the top of the earth under the rim. */
export const TERRACE = { from: 6.2, to: 15.8, rows: 4, near: -6.55, deep: 1.5, back: 1.9, low: 0.75, rise: 1.3, soil: 0.12, lamp: 1.15 } as const;
export const rowAt = (i: number) => ({ rim: TERRACE.low + TERRACE.rise * i, z: TERRACE.near - TERRACE.deep / 2 - TERRACE.back * i });
/** A strip of the second step is bare: it is sown from the walk beside it. Its earth lies lower. */
export const SEEDBED = { row: 1, from: 13.6, soil: 0.49 } as const;
/** This stretch of the first step is being cut. */
export const STUBBLE = { from: 10.3, to: 12.1 } as const;
export const DECK = { from: 16, to: 18, y: rowAt(1).rim - 0.65, near: -8.3, far: -10.3, post: { x: 17.05, y: rowAt(1).rim - 0.65, z: rowAt(1).z, face: -Math.PI / 2 } } as const;
export const CAN_POST = { x: 8, z: -5.96, face: Math.PI } as const;
export const SICKLE_POST = { x: 11.2, z: -5.55, face: Math.PI } as const;
/** The water boom rolls along the steps over their lamps. */
export const BOOM = { from: 7.2, to: 14.8, lap: 40, rail: 7.5, z: -10.15, over: 1.5 } as const;
/** Where a harvest case waits: at the foot of the steps, then at the chute of the drum. */
export const STANDS = [{ x: 13.5, z: -6.2 }, { x: 16.5, z: -6.55 }] as const;
/** A split pipe and its repair happen here, clear of the walks. */
export const TROUBLE = { x: 17.98, z: -6.5, hx: 0.85, hz: 0.7 } as const;
export const DRUM = { from: 19.3, to: 22, y: 2.35, z: -11.6, radius: 0.78 } as const;
export const DESK = { x: 20.9, z: -5.95, top: 1.05, front: 0.46 } as const;
/** The one lamp that burns while the farm stands: a post beside the desk, its arm over the way. */
export const SERVICE = { post: { x: 19.35, z: -6.2 }, lamp: { x: 20.6, y: 4.55, z: -3.7 } } as const;
/** The free ways along the room: by the posts, then at the front. */
export const AISLES = [-4, -1.3] as const;

/** One line, from its left end. Its belt goes to a hatch, its containers stand over it on a frame. */
export const LINE = {
  width: 8.8, belt: { y: 0.95, z: -7.15, wide: 0.42, from: 5, to: 7.4 }, hatch: 8.7,
  vessels: { at: [0.95, 2.65, 4.35], y: 2.45, z: -11.4, width: 1.5, height: 3.1 },
  console: { x: 2.9, z: -6.3 }, mast: { x: 4.75, z: -6.55, low: 1.7, step: 0.3 }, pot: { x: 0.6, z: -6.2 }, packer: 6.2,
} as const;
/** The first line stands in the main hall, each wing brings one. */
export const linesAt = (level: number) => [23.4, ...wingsAt(level).map((x) => x + 5.4)];
/** The shelves of young plants of each wing. */
export const TOWER = { x: 2.7, wide: 3.8, z: -9.4, deep: 1.3, shelves: 4, low: 0.8, rise: 1.45, head: -8.2, lap: 40 } as const;
export const towersAt = (level: number) => wingsAt(level).map((x) => x + TOWER.x);
/** Two dosing tanks on legs, over the nursery of the last wing. */
export const LOFT = { x: JOIN + WING + 2.7, y: 7.6, z: -12.9 } as const;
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
