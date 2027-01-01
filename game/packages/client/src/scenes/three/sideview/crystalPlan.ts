/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import type { Room } from './frame';
import type { Stairs } from './gait';
import type { V3 } from './kit';
import { levelOf } from './sidePlan';
import type { Post } from './tools';

/** Metres for one unit of the building of the colony (`architecture/crystalExtractor.ts`). */
export const UNIT = 30;
/** The middle of its bed in the model, and the height of its ground. */
const MIDDLE = -0.04, GROUND = 0.08;
/** The six-sided bed, a corner towards the viewer. `low` and `deck` are its skirt, the pieces ride on `deck`. */
export const BED = { x: 13.2, z: -18, inner: 0.19 * UNIT, outer: 0.235 * UNIT, foot: 0.25 * UNIT, low: 2.25, deck: 3.45, ride: 6.42, shake: 0.03, beat: 0.4 } as const;
/** A point of the model in the place. */
export const outside = (x: number) => BED.x + (x - MIDDLE) * UNIT, tall = (y: number) => (y - GROUND) * UNIT, deep = (z: number) => BED.z + (z - MIDDLE) * UNIT;

/** The line goes from left to right. Everything up to `JOIN` stands at the same place at every level, bays
 * come in there, and the loading bay is always at the right end. */
export const JOIN = 28.2, WING = 9.2, BAY = 6.4;
/** Behind the building the ground of the place goes back to here, behind the bays only to `YARD`. */
const DEPTH = 31.5;
export const YARD = 14;
export const baysOf = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => JOIN + i * WING);
const lengthOf = (level: number) => JOIN + WING * levelOf(level) + BAY;
export const gateOf = (level: number) => ({ x: lengthOf(level) - 3.2, width: 4.2 });
const BACK = Math.PI;

export const CABIN = { from: outside(0.26), to: outside(0.42), back: deep(0.19), front: deep(0.37), top: 3.5, over: 3.84 } as const;
export const DESK = { x: outside(0.34), z: -8, top: 0.98, front: 0.42 } as const;
/** The column of lamps on the corner of the roof of the cabin, the first state on top. */
export const STACK = { x: CABIN.to - 0.5, y: CABIN.over + 0.04, z: CABIN.front - 0.35, step: 0.26 } as const;
export const ROSTER = { x: 1.6, z: -5.3 } as const, PLATE = { x: 27.72, z: -5.9 } as const;

/** The rock that carries the spires. It does not shake. */
export const MOUND = { r: 4.55, top: 3.6 } as const;
/** Distance from the middle to the side of a hexagon whose corners are at `r`, looking at `angle`. */
export const hex = (r: number, angle: number) => {
  const side = Math.PI / 3, a = (((angle % side) + side) % side);
  return (r * Math.cos(side / 2)) / Math.cos(a > side / 2 ? a - side : a);
};

/** One spire: its foot from the middle of the bed, its radius, how high the deposit pushed it, and how far its point stands aside. */
export interface Spire { x: number; z: number; r: number; tall: number; lean: readonly [number, number] }
/** As in the model: foot, point, radius, in its units from the middle of the bed. */
const SHARDS = [
  [0, 0, 0.015, 0.6, -0.01, 0.055], [-0.06, 0.03, -0.12, 0.5, 0.05, 0.04], [0.05, -0.05, 0.11, 0.47, -0.09, 0.04], [0.055, 0.04, 0.1, 0.38, 0.08, 0.03], [-0.02, 0.075, -0.03, 0.36, 0.13, 0.028],
  [-0.045, -0.055, -0.08, 0.72, -0.09, 0.05], [0.02, 0.06, 0.05, 0.46, 0.1, 0.03], [0.08, -0.005, 0.14, 0.42, -0.01, 0.026], [-0.09, -0.02, -0.15, 0.4, -0.04, 0.03],
  [-0.01, -0.04, -0.015, 0.9, -0.05, 0.062], [0.035, -0.02, 0.06, 0.74, -0.04, 0.04], [-0.04, 0.03, -0.06, 0.66, 0.04, 0.038],
] as const;
const ROOT = 0.2;
export const SPIRES: readonly Spire[] = SHARDS.map(([x, z, tx, ty, tz, r]) => ({ x: x * UNIT, z: z * UNIT, r: r * UNIT, tall: (ty - ROOT) * UNIT, lean: [(tx - x) / (ty - ROOT), (tz - z) / (ty - ROOT)] }));
export const spiresOf = (level: number) => SPIRES.slice(0, [5, 9, 12][levelOf(level) - 1]);
/** The heart of the cluster at each level: its tallest spire. No arm of that level cuts it. */
export const HEART = [0, 5, 9] as const;
/** Height of the grey stump that every spire leaves in the rock. */
export const STUMP = 1.1;
/** A spire leans away from the middle by this share of its height. */
export const leanOf = ({ lean }: Spire) => lean;
/** Where a spire is broken: the top of what is left of its body. `cap` is the share of it that is its point. */
export function breakOf(s: Spire, left: number, cap: number): V3 {
  const h = STUMP + (s.tall * (1 - cap) - STUMP) * Math.max(0, Math.min(1, left)), [lx, lz] = leanOf(s);
  return [BED.x + s.x + lx * h, MOUND.top + h, BED.z + s.z + lz * h];
}

/** One arm for each level, on its post beside the bed. `aside` is how far it turns to stand out of the way,
 * `graze` how far round its spire it takes hold, away from a neighbour that stands close,
 * `lands` where its pieces reach the rim, `fall` the seconds that they need for it. */
export interface Arm { x: number; z: number; spire: number; aside: number; graze: number; elbow: number; lands: number; fall: number }
export const ARMS: readonly Arm[] = [
  { x: outside(0.31), z: deep(-0.03), spire: 3, aside: -0.55, graze: -0.3, elbow: tall(0.47), lands: 0.5, fall: 0.85 },
  { x: outside(-0.36), z: deep(0.12), spire: 1, aside: -0.6, graze: 0, elbow: tall(0.5), lands: 2.82, fall: 1.1 },
  { x: outside(0.04), z: deep(-0.38), spire: 5, aside: -0.6, graze: 0.6, elbow: tall(0.62), lands: 3.9, fall: 1.4 },
];
export const armsOf = (level: number) => ARMS.slice(0, levelOf(level));
/** Shoulder, how far the elbow stands behind it and the wrist before it, how much higher the wrist is, then the head that carries the beam. */
export const LINK = { shoulder: tall(0.2), behind: 0.04 * UNIT, ahead: 0.07 * UNIT, rise: 0.02 * UNIT, head: 2.4 } as const;
export interface ArmPose { yaw: number; shoulder: V3; elbow: V3; wrist: V3; mouth: V3; /** Where the beam ends. */ face: V3 }
/** An arm on its line, or `turn` radians beside it. Its bars stand still: only the head aims at the break. */
export function armAt(arm: Arm, left: number, cap: number, turn = 0): ArmPose {
  const s = SPIRES[arm.spire]!, [tx, ty, tz] = breakOf(s, left, cap), from = Math.atan2(arm.x - tx, arm.z - tz) + arm.graze, { shoulder, behind, ahead, rise, head } = LINK;
  const dx = tx + Math.sin(from) * s.r * 1.1 - arm.x, dz = tz + Math.cos(from) * s.r * 1.1 - arm.z, a = Math.atan2(dx, dz) + turn;
  // In the plane of the arm: `u` ahead, `v` up.
  const face = [Math.hypot(dx, dz), ty + s.r * 0.3] as const, wrist = [ahead, arm.elbow + rise] as const, du = face[0] - wrist[0], dv = face[1] - wrist[1], d = Math.hypot(du, dv), mouth = [wrist[0] + (du / d) * head, wrist[1] + (dv / d) * head] as const;
  const at = ([u, v]: readonly [number, number]): V3 => [arm.x + Math.sin(a) * u, v, arm.z + Math.cos(a) * u];
  return { yaw: a, shoulder: at([0, shoulder]), elbow: at([-behind, arm.elbow]), wrist: at(wrist), mouth: at(mouth), face: at(face) };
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

/** The side of the bed where the chute begins, in front on the left. */
export const EXIT = (2 * Math.PI) / 3;
const LEAVE = [Math.cos(EXIT), Math.sin(EXIT)] as const, EDGE = hex(BED.outer, EXIT) - 0.03;
/** The tray of the building in front of the bed: the rollers, the washing and the sorting lie in it. */
export const TRAY = { from: outside(-0.39), to: outside(0.17), top: 0.62 } as const;
export const ROLLS = { z: -7.6, from: 7.18, to: 17.95, top: 0.92, r: 0.045, pitch: 0.17, half: 0.42 } as const;
/** From the rim down to the left end of the rollers, straight out of the bed. */
const RUN = (ROLLS.z - 0.78 - (BED.z + LEAVE[1] * EDGE)) / LEAVE[1];
export const CHUTE = { from: [BED.x + LEAVE[0] * EDGE, BED.deck, BED.z + LEAVE[1] * EDGE] as V3, to: [BED.x + LEAVE[0] * (EDGE + RUN), ROLLS.top + 0.03, BED.z + LEAVE[1] * (EDGE + RUN)] as V3, half: 0.4 } as const;
export const WASHER = { from: 10.5, to: 13.3, near: -6.95, far: -8.25, top: 1.62, rim: 0.78 } as const;
export const SORTER = { from: 13.95, to: 18.05, front: -6.75, top: 1 } as const;
/** A piece of each size: its half width, its length, and the gap that lets it through. */
export const SIZES = [
  { r: 0.075, long: 0.28, gap: 15.05, wide: 0.2 }, { r: 0.11, long: 0.4, gap: 16.15, wide: 0.28 }, { r: 0.155, long: 0.58, gap: 17.25, wide: 0.42 },
] as const;
export const rollsAt = () => Array.from({ length: Math.floor((ROLLS.to - ROLLS.from) / ROLLS.pitch) + 1 }, (_, i) => ROLLS.from + i * ROLLS.pitch)
  .filter((x) => SIZES.every((s) => Math.abs(x - s.gap) > s.wide / 2 + ROLLS.r));

/** Metres a second of the bed and of the rollers at full pace. */
export const RIDE = 0.9, ROLL = 0.95;
const SLIDE = 4.2, DROP = 0.35, G = 9.8;
export interface PiecePose { x: number; y: number; z: number; yaw: number; /** Pitch of the piece on the chute. */ tilt: number; /** From dusty to clean. */ washed: number; shown: boolean; /** It is in the air: it falls at the speed of what falls, whatever the pace. */ falls: boolean; /** The bed shakes it along its rim. */ rides: boolean }
/** Seconds that a piece of this arm spends on the bed. */
const onBed = (arm: Arm) => (Math.abs(EXIT - arm.lands) * BED.ride * 0.92) / RIDE;
const gapTime = (size: number) => (SIZES[size]!.gap - ROLLS.from) / ROLL;
export const lifeOf = (arm: Arm, size: number) => arm.fall + onBed(arm) + SLIDE + gapTime(size) + DROP;
/** Where a piece is, `t` seconds after its cut: down on the rim, round to the chute, over the rollers and
 * into the closed drawer of its size. `from` is where its spire is broken. */
export function pieceAt(arm: Arm, size: number, t: number, from: V3): PiecePose {
  const { r, gap } = SIZES[size]!, ride = onBed(arm), out: PiecePose = { x: from[0], y: from[1], z: from[2], yaw: 0, tilt: 0, washed: 0, shown: false, falls: false, rides: false };
  if (t < 0 || t >= lifeOf(arm, size)) return out;
  out.shown = true;
  const place = (a: number) => { const d = hex(BED.ride, a); out.x = BED.x + Math.cos(a) * d; out.z = BED.z + Math.sin(a) * d; out.yaw = -a; };
  if (t < arm.fall) {
    const u = t / arm.fall, y0 = from[1] + 0.1, end = BED.deck + r, h = y0 - end;
    place(arm.lands);
    // It starts on the side of the spire that looks at the place where it lands.
    const s = SPIRES[arm.spire]!.r * 1.12 + r, dx = out.x - from[0], dz = out.z - from[2], d = Math.hypot(dx, dz) || 1;
    const x0 = from[0] + (dx / d) * s, z0 = from[2] + (dz / d) * s;
    out.x = x0 + (out.x - x0) * u; out.z = z0 + (out.z - z0) * u; out.y = end + h * (1 - u * u); out.falls = true;
    return out;
  }
  t -= arm.fall;
  if (t < ride) { place(arm.lands + ((EXIT - arm.lands) * t) / ride); out.y = BED.deck + r; out.rides = true; return out; }
  t -= ride;
  if (t < SLIDE) {
    // Straight out over the rim, down the chute, then onto the rollers, which take it to the right.
    const d0 = hex(BED.ride, EXIT), end = EDGE + RUN, last = (ROLLS.z - BED.z) / LEAVE[1], u = t / SLIDE, d = d0 + (last - d0) * u, y1 = CHUTE.to[1], turn = clamp((d - end) / (last - end));
    out.x = BED.x + LEAVE[0] * d; out.z = BED.z + LEAVE[1] * d; out.x += (ROLLS.from - (BED.x + LEAVE[0] * last)) * turn;
    out.y = (d < EDGE ? BED.deck : d < end ? BED.deck + ((y1 - BED.deck) * (d - EDGE)) / RUN : y1 + (ROLLS.top - y1) * turn) + r; out.yaw = -EXIT - (Math.PI - EXIT) * turn; return out;
  }
  t -= SLIDE;
  const roll = gapTime(size);
  out.z = ROLLS.z; out.y = ROLLS.top + r; out.yaw = -Math.PI;
  if (t < roll) { out.x = ROLLS.from + t * ROLL; out.washed = clamp((out.x - WASHER.from - 0.5) / 1.4); return out; }
  t -= roll;
  out.x = gap; out.washed = 1; out.y -= 0.5 * G * t * t; out.falls = true;
  return out;
}
/** The arms are shifted so that the pieces of each reach the rollers in their own third of a lap. */
export const shiftOf = (n: number, count: number) => wrap(onBed(ARMS[n]!) + ARMS[n]!.fall - (n * LAP) / count, LAP);
/** Rounds that may be under way at once, for the arm whose pieces go furthest. */
export const FLOCK = Math.ceil(Math.max(...ARMS.map((a) => lifeOf(a, 2))) / LAP);
/** Every place of a piece: its arm, its size and its turn. */
export const flockOf = (level: number) => armsOf(level).flatMap((_, arm) => CUTS.flatMap((cut, size) => Array.from({ length: FLOCK }, (_, turn) => ({ arm, size, cut, turn }))));
/** Seconds since the cut of a piece, over the rounds that share its place. */
export const ageOf = (clock: number, { arm, cut, turn }: { arm: number; cut: number; turn: number }, count: number) => wrap(clock + shiftOf(arm, count) - cut - turn * LAP, FLOCK * LAP);

/** Beside the bed, as on the colony: the tall tower and the tanks on the left, the low tower on the right. */
export const TOWERS = [{ x: outside(-0.37), z: deep(-0.37), wide: 0.14 * UNIT, top: tall(0.56) }, { x: outside(0.36), z: deep(-0.36), wide: 0.12 * UNIT, top: tall(0.42) }] as const, STOREYS = 3;
export const COOLANT = [{ x: outside(-0.39), z: deep(-0.17) }, { x: outside(-0.39), z: deep(-0.05) }] as const, COLUMN = { r: 0.042 * UNIT, low: tall(0.1), high: tall(0.27) } as const;
/** Over the tall tower, at the last level: the dish that turns, and the red lamp. */
export const DISH = { x: outside(-0.37), z: deep(-0.37), y: tall(0.76), r: 0.05 * UNIT, plate: tall(0.68), lamp: tall(0.86) } as const;
/** The violet posts of the last level, just outside the rim. The corner in front stays free, as on the colony. */
export const POST_CORNERS = [1, 5, 7, 9, 11].map((i) => (i * Math.PI) / 6), VIOLET = { r: BED.outer + 0.6, foot: 1.2, lamp: tall(0.385) } as const;
/** The highest thing of the building over the ground. */
export const crownOf = (level: number) => Math.max(MOUND.top + Math.max(...spiresOf(level).map((s) => s.tall)), tall(levelOf(level) > 2 ? 0.86 : 0.665));
/** The highest things stand far behind the front of the floor, where they look smaller: the picture is just high enough
 * for them at the smallest zoom, seen from the eye of that view, with a hand of sky over them. */
const EYE = 4.1, FAR = 1.6355, UNDER = 2, OVER = 0.55, AIR = 1.1;
function pictureOf(level: number) {
  const tops = [...spiresOf(level).map((s) => ({ y: MOUND.top + s.tall, z: BED.z + s.z + s.r + Math.max(0, s.lean[1] * s.tall) })), { y: tall(levelOf(level) > 2 ? 0.86 : 0.665), z: deep(-0.36) }];
  let high = 12;
  for (; high < 40; high += 0.1) { const away = (high + UNDER + OVER) * FAR; if (tops.every(({ y, z }) => EYE + ((y - EYE) * away) / (away - z) < high + OVER - AIR)) break; }
  return +high.toFixed(1);
}
export const crystalRoom = (level: number): Room => ({ length: lengthOf(level), height: pictureOf(level), depth: DEPTH, under: UNDER });

/** One bay to check and shelve, from its left end. */
export const BENCH = { x: 1.7, z: -5.9, top: 1, front: 0.42 } as const;
export const RACK = { x: 4.4, z: -8.7, wide: 2.3, deep: 0.8, shelves: [0.5, 1.18, 1.86] as const, across: 4 } as const;
export const STANDS = [{ x: 6.2, z: -5.7 }, { x: 8.1, z: -5.7 }] as const;
export const STORE = { x: 7.2, z: -11, width: 2.4, height: 5 } as const;
/** Cases are wrapped here, in the bays that come with a level. */
export const WRAP = { x: 4, z: -4.75, top: 0.95, front: 0.4 } as const;
/** Pieces that lie in one rack when the store is full. */
export const HELD = RACK.shelves.length * RACK.across;
export const laidIn = (share: number) => (share <= 0 ? 0 : Math.max(1, Math.round(HELD * clamp(share))));
/** The load that leaves stands on its round plate. */
export const goodsAt = (level: number) => ({ x: gateOf(level).x + 0.2, z: -9.4 });

/** Where somebody aims an arm: in front, with the whole cluster over them. */
export const sightAt = (n: number): Post => ({ x: [STAIRS.x, 3.8, 6][n]!, z: -3.05, face: BACK });
export const SIGHT = { ahead: 1.02, height: 1.16, back: 0.78, tip: 0.3 } as const;
export const valvePost: Post = { x: 11.7, z: -5.6, face: BACK };
/** What tells a site, a refit or a broken guard stands behind this barrier, in the first view. */
export const TROUBLE = { x: 10.4, z: -1.2, hx: 1.1, hz: 0.4 } as const;

/** The gallery in front of the bed, at its height, and its stair down to the front of the place. */
export const GALLERY = { y: BED.deck, from: 16.6, to: 21.4, back: -12.5, front: -11, line: -11.75 } as const;
const FLIGHT = { count: 17, run: 0.285, rise: GALLERY.y / 17 } as const;
export const STAIRS: Stairs = { x: 20.6, z: GALLERY.front + FLIGHT.count * FLIGHT.run, yaw: Math.PI, ...FLIGHT, y: 0 };
/** The lamp of the gallery while the line stands. */
export const ALOFT = { x: 17.6, y: 2.75, z: GALLERY.line } as const;

/** A low roof on posts: from where to where, and both faces of it. */
export interface Cover { from: number; to: number; back: number; front: number; under: number; over: number }
const cover = (from: number, to: number, back: number, front: number, under: number): Cover => ({ from, to, back, front, under, over: under + 0.13 });
/** Over washing and sorting, then over the sight of each arm. */
export const LINE_ROOF = cover(7.1, 18.5, -8.95, -3.3, 2.9);
export const sightRoofs = (level: number) => armsOf(level).map((_, i) => { const { x } = sightAt(i); return cover(x - 1, x + 1, -4.95, -2.5, 2.6); });
export const bayRoofs = (level: number) => baysOf(level).map((x0) => cover(x0 + 0.3, x0 + 8.9, -9.4, -3, 3));
export const loadRoof = (level: number) => { const { x } = goodsAt(level); return cover(x - 1.5, x + 1.5, -10.6, -7.25, 2.75); };
export const coversOf = (level: number) => [LINE_ROOF, ...sightRoofs(level), ...bayRoofs(level), loadRoof(level)];
/** What stops a drop at a point: a roof, the bed, a tank, a tower, a store. Nothing in the open. */
export function roofOver(x: number, z: number, level: number): number | null {
  for (const r of coversOf(level)) if (x >= r.from - 0.1 && x <= r.to + 0.1 && z >= r.back - 0.1 && z <= r.front + 0.1) return r.over;
  if (x >= CABIN.from - 0.2 && x <= CABIN.to + 0.2 && z >= CABIN.back - 0.2 && z <= CABIN.front + 0.3) return CABIN.over;
  if (x >= GALLERY.from && x <= GALLERY.to && z >= GALLERY.back && z <= GALLERY.front) return GALLERY.y;
  if (Math.hypot(x - BED.x, z - BED.z) <= hex(BED.outer, Math.atan2(z - BED.z, x - BED.x))) return BED.deck;
  for (const x0 of baysOf(level)) if (Math.abs(x - x0 - STORE.x) < STORE.width / 2 && Math.abs(z - STORE.z) < STORE.width / 2) return STORE.height;
  for (const t of TOWERS.slice(0, Math.min(2, levelOf(level)))) if (Math.abs(x - t.x) < t.wide / 2 && Math.abs(z - t.z) < t.wide / 2) return t.top;
  for (const t of COOLANT.slice(0, Math.min(2, levelOf(level)))) if (Math.hypot(x - t.x, z - t.z) < COLUMN.r + 0.15) return COLUMN.high;
  return null;
}

/** Lamps over the places where the crew waits. Each hangs from the front of a roof. */
export const DUTY = { y: 2.75, z: -1.88 } as const;
/** By the cabin, before the sorting, in each bay, then on the left for whoever aims the arms of the next levels. */
export const dutyAt = (level: number) => [21.2, 14, ...baysOf(level).map((x) => x + 5), ...(levelOf(level) > 1 ? [4.6] : [])];

/** Roots of the deposit in the cut ground, from the middle outwards: where each begins, and its way down and aside. */
export const ROOTS = Array.from({ length: 14 }, (_, i) => { const s = i % 2 ? 1 : -1, n = (i + 1) >> 1; return { x: BED.x + s * (n * 0.92 + 0.12 * ((i * 7) % 5)), aside: s * (0.25 + 0.17 * n), down: 1.42 - 0.085 * n + 0.07 * ((i * 3) % 4), r: i ? 0.1 - 0.006 * n : 0.2 }; });
/** How many of them shine: the share that is left of the deposit, and never none over a deposit that still gives. */
export const rootsLit = (left: number) => (left <= 0 ? 0 : Math.max(1, Math.round(ROOTS.length * clamp(left))));
