/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import type { V3 } from './kit';
import { levelOf } from './sidePlan';
import type { Post } from './tools';

/** The places of the extractor in metres, and the motions that follow from its clock alone. The matter
 * goes from left to right. Everything up to `JOIN` stands at the same place at every level, bays come
 * in there, and the loading bay is always at the right end. */
export const JOIN = 25.8, WING = 9.2, BAY = 6.4;
export const crystalRoom = (level: number): Room => ({ length: JOIN + WING * levelOf(level) + BAY, height: 9.6, depth: 14 });
export const baysOf = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => JOIN + i * WING);
export const gateOf = (level: number) => ({ x: crystalRoom(level).length - 3.2, width: 4.2, height: 4.2 });
const BACK = Math.PI;

export const CABIN = { from: 1, to: 4.7, back: -8.4, front: -4.9, top: 2.95 } as const;
export const DESK = { x: 2.8, z: -6.3, top: 0.98, front: 0.42 } as const;
/** The column of lamps on the corner of the roof of the cabin, the first state on top. */
export const STACK = { x: 4.5, y: 3.13, z: -5.05, step: 0.2 } as const;
export const ROSTER = { x: 5.55, z: -4.95 } as const, PLATE = { x: JOIN - 0.3, z: -5.9 } as const;

/** The six-sided bed, a corner on each side along the room. `low` and `high` are its skirt, the pieces ride on `deck`. */
export const BED = { x: 9.2, z: -7.6, inner: 2.65, outer: 3.35, low: 0.6, deck: 1.25, ride: 3, shake: 0.012, beat: 0.4 } as const;
export const MOUND = { r: 2.2, top: 1.1 } as const;
/** Distance from the middle to the side of a hexagon whose corners are at `r`, looking at `angle`. */
export const hex = (r: number, angle: number) => {
  const side = Math.PI / 3, a = (((angle % side) + side) % side) - side / 2;
  return (r * Math.cos(side / 2)) / Math.cos(a);
};

/** One spire: its foot from the middle of the bed, its radius, and what the deposit pushed up over its stump. */
export interface Spire { x: number; z: number; r: number; tall: number }
export const SPIRES: readonly Spire[] = [
  { x: 0, z: 0.1, r: 0.44, tall: 3.3 }, { x: 1.5, z: -0.3, r: 0.34, tall: 2.6 }, { x: -1.5, z: -0.3, r: 0.34, tall: 2.45 }, { x: 0.75, z: 1.15, r: 0.28, tall: 1.6 }, { x: -0.72, z: 1.15, r: 0.27, tall: 1.4 },
  { x: 0.03, z: 1.6, r: 0.2, tall: 0.95 }, { x: -1.55, z: 0.75, r: 0.22, tall: 1.25 }, { x: 1.62, z: 0.6, r: 0.22, tall: 1.1 }, { x: 0.8, z: -1.15, r: 0.28, tall: 2.05 },
  { x: -0.2, z: -1.6, r: 0.3, tall: 2.5 }, { x: -0.95, z: -1.15, r: 0.27, tall: 1.95 }, { x: 0.78, z: 0.4, r: 0.19, tall: 1.3 },
];
export const spiresOf = (level: number) => SPIRES.slice(0, [5, 9, 12][levelOf(level) - 1]);
/** Height of the grey stump that every spire leaves in the rock. */
export const STUMP = 0.5;
/** A spire leans away from the middle by this share of its height. */
const LEAN = 0.1;
export const leanOf = ({ x, z }: Spire): readonly [number, number] => { const d = Math.hypot(x, z); return d < 0.5 ? [0.03, 0] : [(x / d) * LEAN, (z / d) * LEAN]; };
/** Where a spire is broken: the top of what is left of its body. `cap` is the share of it that is its point. */
export function breakOf(s: Spire, left: number, cap: number): V3 {
  const h = STUMP + s.tall * (1 - cap) * Math.max(0, Math.min(1, left)), [lx, lz] = leanOf(s);
  return [BED.x + s.x + lx * h, MOUND.top + h, BED.z + s.z + lz * h];
}

/** One arm for each level, on its post behind the bed. `aside` is how far it turns to stand out of the way. */
export interface Arm { x: number; z: number; spire: number; aside: number; /** Where its pieces land, round the bed. */ lands: number }
export const ARMS: readonly Arm[] = [
  { x: 12.95, z: -9.95, spire: 1, aside: 0.7, lands: 0.16 },
  { x: 5.45, z: -9.95, spire: 2, aside: -0.7, lands: Math.PI - 0.16 },
  { x: 7.45, z: -12.1, spire: 9, aside: -0.75, lands: -1.05 },
];
export const armsOf = (level: number) => ARMS.slice(0, levelOf(level));
/** Shoulder, both bars, then the head that carries the beam and how far its mouth stays from the spire. */
export const LINK = { shoulder: 2.35, upper: 2.05, fore: 1.75, head: 0.62, gap: 0.95, slope: 0.34 } as const;
export interface ArmPose { yaw: number; shoulder: V3; elbow: V3; wrist: V3; mouth: V3; /** Where the beam ends. */ face: V3 }
/** An arm on its line, or `turn` radians beside it. Two bars of a fixed length: a joint never stretches. */
export function armAt(arm: Arm, left: number, cap: number, turn = 0): ArmPose {
  const s = SPIRES[arm.spire]!, [tx, ty, tz] = breakOf(s, left, cap), yaw = Math.atan2(tx - arm.x, tz - arm.z), far = Math.hypot(tx - arm.x, tz - arm.z);
  const { shoulder, upper, fore, head, gap, slope } = LINK, c = Math.cos(slope), n = Math.sin(slope);
  // In the plane of the arm: `u` ahead, `v` up.
  const face = [far - s.r * 1.1, ty + s.r * 0.36] as const, mouth = [face[0] - gap * c, face[1] + gap * n] as const, wrist = [mouth[0] - head * c, mouth[1] + head * n] as const;
  const du = wrist[0], dv = wrist[1] - shoulder, d = Math.min(upper + fore - 0.02, Math.hypot(du, dv)), up = Math.atan2(dv, du) + Math.acos((upper * upper + d * d - fore * fore) / (2 * upper * d));
  const elbow = [Math.cos(up) * upper, shoulder + Math.sin(up) * upper] as const, a = yaw + turn;
  const at = ([u, v]: readonly [number, number]): V3 => [arm.x + Math.sin(a) * u, v, arm.z + Math.cos(a) * u];
  return { yaw: a, shoulder: at([0, shoulder]), elbow: at(elbow), wrist: at(wrist), mouth: at(mouth), face: at(face) };
}

const clamp = (u: number) => Math.min(1, Math.max(0, u));
/** Starts and stops with no speed and no jerk. */
export const smooth = (u: number) => { const t = clamp(u); return t * t * t * (t * (t * 6 - 15) + 10); };
const wrap = (t: number, lap: number) => ((t % lap) + lap) % lap;

/** One stroke of an arm at full pace, in seconds. */
export const LAP = 12;
const COMES = 2.2, OPENS = [2.5, 2.9] as const, CUTS = [3.2, 4.4, 5.6] as const, CLOSES = [6, 6.4] as const, LEAVES = [6.7, 9] as const;
/** From 0, aside, to 1, on its line. */
export const strokeAt = (t: number) => smooth(t / COMES) - smooth((t - LEAVES[0]) / (LEAVES[1] - LEAVES[0]));
/** Share of its length that the beam has: it opens once, and closes before the arm leaves. */
export const beamAt = (t: number) => smooth((t - OPENS[0]) / (OPENS[1] - OPENS[0])) - smooth((t - CLOSES[0]) / (CLOSES[1] - CLOSES[0]));

/** Collector bed: the chute, the rollers, the washer over them and the three gaps of the sorter. */
export const CHUTE = { from: 12.62, to: 13.85, high: 1.2, low: 0.92 } as const;
export const ROLLS = { z: -7.6, from: 13.98, to: 24.75, top: 0.92, r: 0.045, pitch: 0.17, half: 0.42 } as const;
export const WASHER = { from: 17.3, to: 20.1, near: -6.95, far: -8.25, top: 2.15, mouth: 1.45 } as const;
export const SORTER = { from: 20.75, to: 24.85, front: -6.75, top: 1 } as const;
/** A piece of each size: its half width, its length, and the gap that lets it through. */
export const SIZES = [
  { r: 0.06, long: 0.22, gap: 21.85, wide: 0.2 }, { r: 0.09, long: 0.32, gap: 22.95, wide: 0.28 }, { r: 0.125, long: 0.44, gap: 24.05, wide: 0.42 },
] as const;
export const rollsAt = () => Array.from({ length: Math.floor((ROLLS.to - ROLLS.from) / ROLLS.pitch) + 1 }, (_, i) => ROLLS.from + i * ROLLS.pitch)
  .filter((x) => SIZES.every((s) => Math.abs(x - s.gap) > s.wide / 2 + ROLLS.r));

/** Metres a second of the bed and of the rollers at full pace. */
export const RIDE = 0.72, ROLL = 0.95;
export const FALL = 0.8;
const SLIDE = 1.3, DROP = 0.35, G = 9.8;
export interface PiecePose { x: number; y: number; z: number; yaw: number; /** Pitch of the piece on the chute. */ tilt: number; /** From dusty to clean. */ washed: number; shown: boolean; /** It is in the air: it falls at the speed of what falls, whatever the pace. */ falls: boolean }
const turnOf = (arm: Arm) => { const a = arm.lands; return Math.abs(a); };
/** Seconds that a piece of this arm spends on the bed. */
const onBed = (arm: Arm) => (turnOf(arm) * BED.ride * 0.95) / RIDE;
const gapTime = (size: number) => (SIZES[size]!.gap - ROLLS.from) / ROLL;
export const lifeOf = (arm: Arm, size: number) => FALL + onBed(arm) + SLIDE + gapTime(size) + DROP;
/** Where a piece is, `t` seconds after its cut: down on the bed, round to the chute, over the rollers and
 * into the closed drawer of its size. `from` is where its spire is broken. */
export function pieceAt(arm: Arm, size: number, t: number, from: V3): PiecePose {
  const { r, gap } = SIZES[size]!, ride = onBed(arm), out: PiecePose = { x: from[0], y: from[1], z: from[2], yaw: 0, tilt: 0, washed: 0, shown: false, falls: false };
  if (t < 0 || t >= lifeOf(arm, size)) return out;
  out.shown = true;
  const place = (a: number) => { const d = hex(BED.ride, a) - 0.02; out.x = BED.x + Math.cos(a) * d; out.z = BED.z + Math.sin(a) * d; out.yaw = -a; };
  if (t < FALL) {
    const u = t / FALL, y0 = from[1] + 0.1, end = BED.deck + r, h = y0 - end;
    place(arm.lands);
    // It starts on the side of the spire that looks at the place where it lands.
    const s = SPIRES[arm.spire]!.r * 1.12 + r, dx = out.x - from[0], dz = out.z - from[2], d = Math.hypot(dx, dz) || 1, k = u;
    const x0 = from[0] + (dx / d) * s, z0 = from[2] + (dz / d) * s;
    out.x = x0 + (out.x - x0) * k; out.z = z0 + (out.z - z0) * k; out.y = end + h * (1 - u * u); out.tilt = 0; out.falls = true;
    return out;
  }
  t -= FALL;
  if (t < ride) { place(arm.lands * (1 - t / ride)); out.y = BED.deck + r; return out; }
  t -= ride;
  if (t < SLIDE) {
    const u = t / SLIDE, x0 = BED.x + BED.ride - 0.02, a = BED.x + BED.outer - 0.03, b = CHUTE.to + 0.05;
    out.x = x0 + (ROLLS.from - x0) * u; out.z = BED.z; out.yaw = 0;
    out.y = BED.deck + (ROLLS.top - BED.deck) * clamp((out.x - a) / (b - a)) + r; return out;
  }
  t -= SLIDE;
  const roll = gapTime(size);
  out.z = ROLLS.z; out.y = ROLLS.top + r;
  if (t < roll) { out.x = ROLLS.from + t * ROLL; out.washed = clamp((out.x - WASHER.from - 0.5) / 1.4); return out; }
  t -= roll;
  out.x = gap; out.washed = 1; out.y -= 0.5 * G * t * t; out.falls = true;
  return out;
}
/** The arms are shifted so that the pieces of each reach the rollers in their own third of a lap. */
export const shiftOf = (n: number, count: number) => wrap(onBed(ARMS[n]!) - (n * LAP) / count, LAP);
/** Rounds that may be under way at once, for the arm whose pieces go furthest. */
export const FLOCK = Math.ceil(Math.max(...ARMS.map((a) => lifeOf(a, 2))) / LAP);
/** Every place of a piece: its arm, its size and its turn. */
export const flockOf = (level: number) => armsOf(level).flatMap((_, arm) => CUTS.flatMap((cut, size) => Array.from({ length: FLOCK }, (_, turn) => ({ arm, size, cut, turn }))));
/** Seconds since the cut of a piece, over the rounds that share its place. */
export const ageOf = (clock: number, { arm, cut, turn }: { arm: number; cut: number; turn: number }, count: number) => wrap(clock + shiftOf(arm, count) - cut - turn * LAP, FLOCK * LAP);

/** Behind the line, as on the colony: a tower for each of the first two arms, a tank beside it. */
export const TOWERS = [{ x: 16.4, z: -11.5 }, { x: 19.9, z: -11.5 }] as const, TOWER = { wide: 1.7, storeys: 3, top: 6.4 } as const;
export const COOLANT = [{ x: 22.7, z: -11.4 }, { x: 24.6, z: -11.4 }] as const, COLUMN = { r: 0.62, low: 0.5, high: 3.4 } as const;
export const DISH = { x: 3, z: -11.4, mast: 6.1, r: 0.95 } as const;

/** One bay to check and shelve, from its left end. */
export const BENCH = { x: 1.7, z: -5.9, top: 1, front: 0.42 } as const;
export const RACK = { x: 4.4, z: -8.7, wide: 2.3, deep: 0.8, shelves: [0.5, 1.18, 1.86] as const, across: 4 } as const;
export const STANDS = [{ x: 6.2, z: -5.7 }, { x: 8.1, z: -5.7 }] as const;
export const STORE = { x: 7.2, z: -9.6, width: 2.4, height: 5 } as const;
/** Cases are wrapped here, in the bays that come with a level. */
export const WRAP = { x: 4, z: -4.75, top: 0.95, front: 0.4 } as const;
/** Pieces that lie in one rack when the store is full. */
export const HELD = RACK.shelves.length * RACK.across;
export const laidIn = (share: number) => (share <= 0 ? 0 : Math.max(1, Math.round(HELD * clamp(share))));
export const goodsAt = (level: number) => ({ x: gateOf(level).x + 0.2, z: -9.4 });

/** Where somebody aims an arm: in front of the bed, over which its beam stays. */
export const sightAt = (n: number): Post => ({ x: [11.75, 6.75, 9.25][n]!, z: -3.05, face: BACK });
export const SIGHT = { ahead: 1.02, height: 1.16, back: 0.78, tip: 0.3 } as const;
export const valvePost: Post = { x: 18.5, z: -5.6, face: BACK };
/** What tells a site, a refit or a broken guard stands behind this barrier, in the first view. */
export const TROUBLE = { x: 14.7, z: -1.2, hx: 1.1, hz: 0.4 } as const;
/** Lamps over the places where the crew waits. */
export const DUTY = { y: 3.9, z: -2 } as const;
export const dutyAt = (level: number) => [9, 21, ...baysOf(level).map((x) => x + 5)];
