/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import { benchCount, couchCount, type CouchJob } from '../../../interior/workshop';
import type { Gap, Room } from './frame';
import type { V3 } from './kit';
import { levelOf } from './sidePlan';

/** Metres. Stocks, then the couches of the Forged, the control desk, the article benches and the
 * gate. The stocks and the couches never move from one level to the next. */
export const BAY = { from: 10.2, pitch: 5.6, first: 12.4 } as const;
export const BENCHES = { dx: 5.2, pitch: 4.4 } as const;
/** Where the bay ends, then where the tail of the hall starts. */
export const bayEnd = (level: number) => BAY.from + BAY.pitch * couchCount(level);
export const tailOf = (level: number) => bayEnd(level) + 3 + BENCHES.pitch * benchCount(level);
export const workshopRoom = (level: number): Room => ({ length: tailOf(level) + 5.5, depth: 15, height: [9.6, 10.6, 11.6][levelOf(level) - 1]! });
export const gateOf = (level: number): Gap => ({ x: tailOf(level) + 2.4, width: 3.4, height: 4.4 });
/** One long glass behind the couches. */
export const glassOf = (level: number): Gap => ({ x: (BAY.from + 1 + bayEnd(level) - 1.2) / 2, width: bayEnd(level) - BAY.from - 2.2, height: 6.2 });

export const ROSTER = { x: 1.3, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: tailOf(level) + 4.75, z: -6.2 });
/** Bars of light steel on an open rack, silicon in a silo, fuel cells on a shelf. */
export const STEEL = { x: 3.5, z: -9.4, width: 2.3, depth: 0.9, tiers: [0.4, 1.35, 2.3], across: 5, pitch: 0.4, top: 3.3 } as const;
export const bars = STEEL.tiers.flatMap((y) => Array.from({ length: STEEL.across }, (_, i) => ({ x: STEEL.x + (i - (STEEL.across - 1) / 2) * STEEL.pitch, y, z: STEEL.z })));
export const SILO = { x: 6.3, z: -9.3, width: 2.2, height: 4.4 } as const;
export const CELLS = { x: 8.75, z: -9.4, width: 1.9, depth: 0.7, tiers: [0.5, 1.35, 2.2], across: 5, pitch: 0.34, top: 3.1 } as const;
export const shelved = CELLS.tiers.flatMap((y) => Array.from({ length: CELLS.across }, (_, i) => ({ x: CELLS.x + (i - (CELLS.across - 1) / 2) * CELLS.pitch, y, z: CELLS.z })));
export const CHEST = { x: 10.1, z: -6.5 } as const;
export const standsAt = (level: number) => { const t = tailOf(level); return [[{ x: 4.4, z: -6.2 }, { x: 6.4, z: -6.2 }], [{ x: t + 0.5, z: -6.3 }, { x: t + 2.5, z: -6.3 }]] as const; };

/** A couch: a pad on a raised base, the head to the left, and rails to its right where the hood rests. */
export const COUCH = { z: -7.4, top: 1.08, half: 1.02, deep: 0.4, rails: 3.3 } as const;
export const couchesAt = (level: number) => Array.from({ length: couchCount(level) }, (_, i) => BAY.first + i * BAY.pitch);
/** Top of the console where hands rest, on the near side of a couch or a bench. */
export const CONSOLE = { z: -6.74, depth: 0.3, top: 0.95, front: 0.15 } as const;
export const HOOD = { length: 2.1, half: 0.44, high: 0.54, parked: 2.22 } as const;
/** Two sorted boxes behind the couch: steel to the left, silicon to the right. */
export const BINS = { x: [-1.35, 1.35], z: -8.75, width: 0.56, depth: 0.46, floor: 0.5, rim: 0.98 } as const;
export const DESK_DX = 1.4;
export const deskAt = (level: number) => ({ x: bayEnd(level) + DESK_DX, z: -5.3, front: 0.46, top: 1.05 });
/** Behind a barrier in the first view: a split pipe, or the frame of a new couch. */
export const troubleAt = (level: number) => ({ x: bayEnd(level) - 1.3, z: -5.1, hx: 0.95, hz: 0.55 });
export const BENCH = { z: -7.75, top: 0.45, width: 2.2, depth: 1.5 } as const;
export const benchesAt = (level: number) => Array.from({ length: benchCount(level) }, (_, i) => bayEnd(level) + BENCHES.dx + i * BENCHES.pitch);
/** The A-frame crane behind the first two benches: beam, trolley, and its two sorted racks. */
export const CRANE = { from: 3.9, to: 10.9, y: 4.9, z: -10.7, racks: [5, 9.8], rim: 1.25, plate: { width: 0.9, height: 0.75 } } as const;
export const CATWALK = { y: 4.4, z: -13.2, deep: 1.1 } as const;

/** Lamps under which the crew waits: along the front, then one behind the arms. */
export const lampsAt = (level: number) => {
  const n = levelOf(level), e = bayEnd(level), t = tailOf(level);
  return {
    front: n === 1 ? [{ x: 7.5, post: 7.35 }, { x: 18.3, post: e + 2.95 }] : [{ x: 7.5, post: 7.35 }, { x: 17.6, post: 16.05 }, ...(n > 2 ? [{ x: e + 5.4, post: e + 3.05 }, { x: t, post: t - 0.2 }] : [{ x: t - 2.4, post: t - 4.4 }])],
    back: [{ x: 13.6, post: 12.6 }, { x: 15.2, post: 13.6 }, { x: 17.8, post: 16.3 }][n - 1]!,
  };
};
export const LAMP = { y: 4.2, z: -3.5, post: -6.45, back: -11.9, backPost: -13.3, high: 3.4 } as const;

const clamp = (u: number) => Math.min(1, Math.max(0, u));
/** Starts and stops with no speed and no jerk. */
export const smooth = (u: number) => { const t = clamp(u); return t * t * t * (t * (t * 6 - 15) + 10); };
const wrap = (t: number, lap: number) => ((t % lap) + lap) % lap;

/** An arm of two bars on a post: each piece hangs level under its wrist. */
export const ARM = { x: 0, z: -9.75, shoulder: 2.3, upper: 1.5, fore: 1.4, head: 0.36 } as const;
export const TOOL_ARM = { x: 0, z: -9.35, shoulder: 2.7, upper: 1.5, fore: 1.4, head: 0.36 } as const;
type Link = { readonly [K in keyof typeof ARM]: number };
/** The joints for a tip at `tip`, all in metres from the middle of the couch. A bar never stretches. */
export function jointsOf(arm: Link, [x, y, z]: V3): { yaw: number; shoulder: V3; elbow: V3; wrist: V3 } {
  const { upper, fore } = arm, yaw = Math.atan2(x - arm.x, z - arm.z), far = Math.hypot(x - arm.x, z - arm.z), dv = y + arm.head - arm.shoulder;
  const d = Math.min(upper + fore - 0.01, Math.hypot(far, dv)), up = Math.atan2(dv, far) + Math.acos(Math.max(-1, Math.min(1, (upper * upper + d * d - fore * fore) / (2 * upper * d))));
  const u = Math.cos(up) * upper;
  return { yaw, shoulder: [arm.x, arm.shoulder, arm.z], elbow: [arm.x + Math.sin(yaw) * u, arm.shoulder + Math.sin(up) * upper, arm.z + Math.cos(yaw) * u], wrist: [x, y + arm.head, z] };
}

/** One piece of the shell: where it lies on the body, from the middle of the couch, and its good. */
export interface Piece { x: number; y: number; z: number; good: 'steel' | 'silicon' }
/** Six plates of steel and two boards of silicon: the shares of a chassis. Heights are those of the
 * body at rest on the pad, measured by `workshopPlan.test.ts`. */
export const PIECES: readonly Piece[] = [
  { x: -0.44, y: 1.358, z: 0, good: 'steel' }, { x: -0.16, y: 1.345, z: 0, good: 'steel' }, { x: -0.62, y: 1.341, z: -0.19, good: 'silicon' }, { x: -0.62, y: 1.341, z: 0.19, good: 'silicon' },
  { x: 0.17, y: 1.364, z: -0.1, good: 'steel' }, { x: 0.17, y: 1.345, z: 0.1, good: 'steel' }, { x: 0.58, y: 1.361, z: -0.1, good: 'steel' }, { x: 0.58, y: 1.336, z: 0.1, good: 'steel' },
];
/** The pieces that a job moves, in its order. An overhaul lays two plates and one board, the shares of its cost. */
export const MOVED: Record<CouchJob, readonly number[]> = { build: [0, 1, 2, 3, 4, 5, 6, 7], overhaul: [1, 3, 4], apart: [6, 7, 4, 5, 2, 3, 1, 0] };
export const PLATE = { length: 0.25, width: 0.17, thick: 0.03 } as const;
/** Height of an arm that carries, over everything of the couch. The tip rests behind the hood. */
export const CARRY = 2.05, HOME: V3 = [0, CARRY, -8.6];
const COVER = { shut: 3.4, change: 4, opens: 4.7, open: 8.2 } as const;
/** Seconds of one piece at full pace, from one flight to the next. [TUNE] */
export const TRIP = 14.2, START = 8.6;
export const lapOf = (job: CouchJob) => START + MOVED[job].length * TRIP + 2.4;
const steps = { over: 3.4, down: 5.3, hold: 5.7, up: 7.6, cross: 10.6, laid: 12.4 } as const;

/** Where a piece is taken from, or put into, under the rim of its box. */
export const boxOf = ({ good }: Piece): V3 => [BINS.x[good === 'steel' ? 0 : 1]!, 0.72, BINS.z];
export interface Care {
  /** End of the arm, from the middle of the couch. */ tip: V3;
  /** From 0, parked, to 1, over the body. */ hood: number;
  /** Where each piece is: on the body, on the arm, or in its box and out of sight. */ pieces: readonly ('on' | 'held' | 'away')[];
}
/** One lap is one Forged: the hood hides the change, then the pieces go one by one. */
export function careAt(job: CouchJob, clock: number): Care {
  const lap = lapOf(job), t = wrap(clock, lap), order = MOVED[job], out = job === 'apart';
  const hood = smooth(t / COVER.shut) - smooth((t - COVER.opens) / (COVER.open - COVER.opens));
  // Before the change under the hood, the body is still the one of the lap before.
  const n = t < COVER.change ? order.length : (t - START) / TRIP;
  const pieces = PIECES.map((_, i) => { const k = order.indexOf(i), done = k >= 0 && n >= k + 1; return k < 0 ? 'on' : (done !== out ? 'on' : 'away'); }) as ('on' | 'held' | 'away')[];
  let tip: V3 = HOME;
  const at = (a: V3, b: V3, u: number): V3 => { const s = smooth(u); return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; }, high = ([x, , z]: V3): V3 => [x, CARRY, z];
  const lies = (i: number): V3 => { const p = PIECES[i]!; return [p.x, p.y + PLATE.thick, COUCH.z + p.z]; };
  if (t >= START && n < order.length) {
    const k = Math.floor(n), i = order[k]!, s = (n - k) * TRIP, box = boxOf(PIECES[i]!), [from, to] = out ? [lies(i), box] : [box, lies(i)];
    const last = k ? (out ? high(boxOf(PIECES[order[k - 1]!]!)) : high(lies(order[k - 1]!))) : HOME, half = steps.cross;
    // Over it, down, a hold, up, across, down, and up again within the next flight.
    tip = s < steps.over ? at(last, high(from), s / steps.over) : s < steps.down ? at(high(from), from, (s - steps.over) / (steps.down - steps.over)) : s < steps.hold ? from
      : s < steps.up ? at(from, high(from), (s - steps.hold) / (steps.up - steps.hold)) : s < half ? at(high(from), high(to), (s - steps.up) / (half - steps.up))
      : s < steps.laid ? at(high(to), to, (s - half) / (steps.laid - half)) : at(to, high(to), (s - steps.laid) / (TRIP - steps.laid));
    pieces[i] = s < steps.hold - 0.2 ? (out ? 'on' : 'away') : s < steps.laid ? 'held' : out ? 'away' : 'on';
  } else if (t >= START) {
    const i = order.at(-1)!, box = boxOf(PIECES[i]!);
    tip = at(high(out ? box : lies(i)), HOME, (t - START - order.length * TRIP) / 2.2);
  }
  return { tip, hood, pieces };
}

/** The tip goes round over the article and back, always at the same height above it. */
export const ROUND = { lap: 26, x: 0.62, z: 0.36, gap: 0.16 } as const;
export function benchAt(clock: number): { x: number; z: number } {
  const u = (wrap(clock, ROUND.lap) / ROUND.lap) * Math.PI * 2;
  // An oval, slower at its ends, where the edges turn.
  const a = u - 0.12 * Math.sin(2 * u);
  return { x: ROUND.x * Math.cos(a), z: ROUND.z * Math.sin(a) };
}

/** The crane takes a plate out of the left rack and puts it in the right one, then goes back empty. */
export const CRANE_LAP = 30;
export function craneAt(clock: number): { x: number; drop: number; full: boolean } {
  const t = wrap(clock, CRANE_LAP), go = (a: number, b: number) => smooth((t - a) / (b - a)), [a, b] = CRANE.racks;
  const way = go(5, 11) - go(20, 26);
  return { x: a + (b - a) * way, drop: go(0.5, 2.4) - go(3, 4.9) + go(11.1, 13) - go(14.6, 16.5), full: t >= 2.7 && t < 14 };
}
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));
