/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { BENCH as TRADE } from './refineryPlan';
import { levelOf } from './sidePlan';
import { ease } from './waterPlan';

/** Metres. The matter goes from left to right. Everything up to `JOIN` stands at the same place at
 * every level. A wing comes in there. The rack, the bench, the control house and the gate are always
 * at the right end. */
export const JOIN = 26.6, WINGS = [9, 7.5] as const, END = 16.4;
/** Where the right end starts. */
export const endOf = (level: number) => JOIN + WINGS.slice(0, levelOf(level) - 1).reduce((n, w) => n + w, 0);
export const plantRoom = (level: number): Room => ({ length: endOf(level) + END, depth: 16.8, height: [11, 12, 13.2][levelOf(level) - 1]! });
export const gateOf = (level: number): Gap => ({ x: endOf(level) + 13.6, width: 3.6, height: 4.6 });
/** The glass behind the turret, and the one behind the coil. */
export const glassOf = (level: number): Gap[] => [{ x: 23.2, width: 7.4, height: 9 }, ...(levelOf(level) > 2 ? [{ x: 39.35, width: 5.4, height: 9 }] : [])];

export const ROSTER = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: endOf(level) + 15.6, z: -6.2 });
export const SILO = { x: 5.1, z: -9.3, width: 2.5, height: 5 } as const;
/** Crystals lie in their rack over the saw, points towards the viewer. */
export const RACK = { x: 9.1, z: -10.2, width: 3.7, depth: 1.2, tiers: [3.1, 3.92, 4.74], across: 5, pitch: 0.7, low: 2.62, top: 5.2 } as const;
export const cradles = RACK.tiers.flatMap((y) => Array.from({ length: RACK.across }, (_, i) => ({ x: RACK.x + (i - (RACK.across - 1) / 2) * RACK.pitch, y, z: RACK.z })));

/** Everything that is made goes along this line. A stack moves by one `pitch` at each lap. */
export const LANE = { z: -8.9, y: 0.8, half: 0.45, first: 10.3, pitch: 2.1 } as const;
export const CARRIER = { width: 0.86, depth: 0.8, thick: 0.08 } as const;
/** Between the closed box where it is loaded and the closed saw, the crystal lies in the open. */
export const SAW = { from: 7, mouth: 8.4, bed: 9.55, to: 11.2, depth: 1.4, top: 2.5, axis: 1.5, blade: { x: 10.45, z: -8.35, radius: 0.62 } } as const;
export const CRYSTAL = { radius: 0.3, long: 1.05 } as const;
export const PRESS = { x: LANE.first + LANE.pitch, up: 2.42 } as const;
export const BANKS = [2, 3, 4].map((n) => LANE.first + n * LANE.pitch);
/** Silicon plates for the press, from the silo by a pipe behind the machines. */
export const MAGAZINE = { from: 13, to: 14.165, low: 1.75, top: 2.75 } as const;
export const PACKER = { x: LANE.first + 5 * LANE.pitch, half: 0.72, top: 2.3 } as const;
/** From foot to head a bank leans towards the wall, like those outside. */
export const BANK = { foot: 0.85, z: -10.05, lean: 0.3, long: 7, radius: 0.62 } as const;
/** A point of a bank: `s` metres along its axis, `out` towards the viewer. */
export const bankAt = (s: number, out = 0) => ({ y: BANK.foot + s * Math.cos(BANK.lean) + out * Math.sin(BANK.lean), z: BANK.z - s * Math.sin(BANK.lean) + out * Math.cos(BANK.lean) });

/** Plates of one stack: slices of crystal and silicon in turn. */
export const PLATES = 6, SLICE = 0.075, WAFER = 0.045, WAFER_RADIUS = 0.34;
const under = (i: number) => Math.ceil(i / 2) * SLICE + Math.floor(i / 2) * WAFER;
/** Foot of plate `i` in its stack, over the carrier. Even ones are crystal. */
export const plateFoot = under;
export const STACK_FOOT = LANE.y + CARRIER.thick, STACK_TOP = STACK_FOOT + under(PLATES);
/** Height at which a plate comes over the stack, on the tongue of its feeder. */
export const FEED = { y: 2.05, left: 10.75, right: 13.5, tongue: 1, thick: 0.02 } as const;
/** Middle of a tongue at rest, from the middle of its plate. The left one has a longer way to go. */
export const TONGUE = [-0.35, 0.1] as const;
export const CONTACT = { up: 1.72, down: STACK_TOP + 0.008 } as const;

export const TURRET = { x: 23.1, z: LANE.z, radius: 1.52, seat: 1.04, top: 0.92, places: 6, hole: 0.34 } as const;
/** Bell and heads over their seat: heights of their lower edge. */
export const BELL = { radius: 0.44, high: 0.66, up: 1.56, down: TURRET.top + 0.012 } as const;
export const RACKER = { x: 25.65, half: 0.55, top: 3.2 } as const;
/** The deck behind the turret. It goes on over each wing. */
export const DECK = { from: 20.45, y: 4.2, near: -11.5, far: -12.9 } as const;
export const deckEnd = (level: number) => endOf(level) + 5.5;

export const TANK = { from: 1, to: 6.4, y: 7.2, z: -13.6, radius: 0.95 } as const;
export const FANS = [{ x: 9.4, y: 8, z: -15.7 }, { x: 12, y: 8, z: -15.7 }] as const;
export const TRANSFORMERS = [28.1, 30.8, 33.5] as const;
/** The bridge of the bars, from the transformers over the turret to the heads of the banks. */
export const BARS = { y: 8.75, z: [-11.35, -12.35], from: 14, to: 34.6, gap: [22.25, 23.95] as const, legs: [20.15, 26.25, 35.1] } as const;
export const COIL = { x: 39.35, z: -9.5, rings: 9, low: 1.35, step: 0.62, radius: 1.5, taper: 0.05 } as const;

/** The furniture of the same trade and of the same product, as in a refinery. Only their place is ours. */
export const STORE_DX = 2.3, BENCH_DX = 5.75, HOUSE = { dx: 9.4, width: 4.2, near: -9.6, far: -13.2, height: 3 } as const;
export const BENCH = TRADE;
export const DESK = { x: 15.6, z: -5.3, front: 0.46, top: 1.05 } as const;
/** Behind a barrier in the first view: a broken insulator, or the die of a change. */
export const TROUBLE = { x: 18.7, z: -5.1, hx: 1.15, hz: 0.6 } as const;
/** Low consoles between the line and the people who watch it. */
export const CONSOLE = { z: -6.45, depth: 0.34, top: 1, front: 0.17 } as const;
export const consolesAt = (level: number) => [7, 11.6, 25.3, ...(levelOf(level) > 1 ? [33.6] : []), ...(levelOf(level) > 2 ? [39.4] : [])];
/** Low stands of the small cases: beside the crystals, then beside the finished cells. */
export const standsAt = (level: number) => { const e = endOf(level); return [[{ x: 3.3, z: -6.15 }, { x: 5.4, z: -6.15 }], [{ x: e + 1.3, z: -6.3 }, { x: e + 3.3, z: -6.3 }]] as const; };
const BACK = Math.PI;
/** Wheels of the coolant of the banks and of the transformers. */
export const WHEELS = { coolant: { x: 13.1, z: -5.6, face: BACK }, oil: { x: 28.1, z: -5.6, face: BACK } } as const;
/** Lamps under which the crew waits. Heights are over their floor. */
export const lampsAt = (level: number) => {
  const e = endOf(level), n = levelOf(level);
  return {
    hall: { x: 13.7, z: -3.4, y: 4.4 }, line: { x: e + 2.6, z: -3.4, y: 4.4 }, deck: { x: 24.6, z: -12.1, y: 2.7 },
    ...(n > 1 ? { aisle: { x: 30, z: -3.4, y: 4.4 }, wing: { x: 35.6, z: -12.1, y: 2.7 } } : {}), ...(n > 2 ? { far: { x: 44.2, z: -12.1, y: 2.7 } } : {}),
  };
};
/** Lamps of the deck, by their name. */
export const upstairs = (name: string) => name === 'deck' || name === 'wing' || name === 'far';

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
export const LAP = 12;
/** Seconds of the line in one second of the room, at full pace: nothing swings. [TUNE] */
export const TEMPO = 0.75;
const BEAT = 1, LAY = 2.4, FIRE = [2.6, 5.5, 8.4] as const;
/** One bank: its contact closes, the light climbs and the stack fills, the light fades, the contact opens. */
const bankOf = (t: number, c: number) => ({ contact: ease(t, c, c + 0.6) - ease(t, c + 2.4, c + 2.9), light: ease(t, c + 0.6, c + 1.7) * (1 - ease(t, c + 1.7, c + 2.4)), given: ease(t, c + 0.6, c + 1.9) });
/** Plate `i` on its way, from the feeder on its side to the stack. */
function plateAt(i: number, t: number) {
  const s = LAY + i * BEAT, left = i % 2 === 0, home = left ? FEED.left : FEED.right;
  return { out: t > s + 0.02, x: home + (PRESS.x - home) * ease(t, s, s + 0.75), fall: ease(t, s + 1.2, s + 1.55) };
}
const tongueAt = (side: 0 | 1, t: number) => [0, 1, 2].reduce((n, k) => { const s = LAY + (2 * k + side) * BEAT; return n + ease(t, s, s + 0.75) - ease(t, s + 0.8, s + 1.45); }, 0);
/** The whole line on one clock. One lap is one batch: one crystal sliced, one stack made, one seat of the turret filled. */
export function batchAt(clock: number) {
  const t = turn(clock, LAP);
  return {
    /** Middle of the crystal: into the open, then slowly into the saw, where it ends. The next one waits in the closed box. */
    crystal: t > 11.25 ? 7.72 : 7.72 + 1.02 * ease(t, 0.1, 2.3) + 1.6 * ease(t, 2.4, 10.6), size: 1 - ease(t, 10.52, 11.1) + ease(t, 11.4, 11.98),
    cuts: ease(t, 2.4, 3.2) * (1 - ease(t, 10, 10.8)),
    /** Share of one pitch that the stacks have done. The turret turns by one place at the same time. */
    step: ease(t, 0.4, 2.3),
    plates: Array.from({ length: PLATES }, (_, i) => plateAt(i, t)),
    tongues: [tongueAt(0, t), tongueAt(1, t)] as const,
    ram: ease(t, 9, 9.8) - ease(t, 10.6, 11.6),
    banks: FIRE.map((c) => bankOf(t, c)),
    /** 1 when the bars are joined: before the first bank, until after the last one. */
    blade: ease(t, 1.7, 2.5) - ease(t, 11.4, 12),
    /** Rings of the coil that are lit, from 0 to 1, and the soft glow of its tips when it lets go. */
    coil: ease(t, 2.8, 10.6) * (1 - ease(t, 10.8, 11.8)), tips: ease(t, 10.7, 11.3) - ease(t, 11.4, 12),
    bell: ease(t, 2.8, 3.7) - ease(t, 6.2, 7.1), swap: t >= 4.8,
    head: ease(t, 2.9, 3.7) - ease(t, 7.2, 8), done: t >= 4.8,
  };
}
/** Stacks on the lane, the closed machines at its ends included. */
export const STACKS = 5;
/** Stack `k` at this moment: its middle, how many plates lie on it, and its charge. */
export function stackAt(k: number, clock: number) {
  const { step, banks } = batchAt(clock), slot = k + step, now = Math.round(slot);
  // Bank `n` stands at slot 2 + n. Before the step, a stack there is the one of the lap before: it is done.
  const given = BANKS.reduce((n, _, b) => n + (now === b + 2 ? (step > 0.5 ? banks[b]!.given : 1) : now > b + 2 ? 1 : 0), 0);
  return { x: LANE.first + slot * LANE.pitch, given: given / BANKS.length, made: k > 0 };
}
/** Places of the cells on a seat, from its middle. */
export const seats = (cells: number) => (cells > 2 ? [[-0.155, -0.155], [0.155, -0.155], [-0.155, 0.155], [0.155, 0.155]] : [[-0.16, 0], [0.16, 0]]) as readonly (readonly [number, number])[];
/** Seat `j` of the turret: its angle, and what is on it. It is filled at the left, passes in front, and is emptied at the right. */
export function seatAt(j: number, clock: number) {
  const { step, swap, done } = batchAt(clock), angle = Math.PI - ((j + step) * Math.PI * 2) / TURRET.places, fresh = step > 0.5, s = fresh ? (j + 1) % TURRET.places : j;
  const here = s === 0 ? !fresh || swap : s < 3 ? true : s === 3 ? fresh && !swap : false;
  return { angle, here, capped: here && (s > 1 || (s === 1 && (!fresh || done))), x: TURRET.x + Math.cos(angle) * TURRET.seat, z: TURRET.z + Math.sin(angle) * TURRET.seat };
}
