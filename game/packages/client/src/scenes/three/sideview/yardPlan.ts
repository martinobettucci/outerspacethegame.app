/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 */
import type { HullSize } from '@atg/shared';
import type { HullStage } from '../../../interior/yard';
import type { Room } from './frame';
import type { LowHouse } from './houses';
import { HULL_METRES, levelOf } from './sidePlan';

/** Metres. A deck of concrete carries the slip in the open. The yard lies at its foot, in front: the stores,
 * then the desk, then the engine and the bench in a room cut deeper under the end of the deck. The bow of every
 * hull lies at the same place, so the stores and the bow never move from one level to the next.
 * Heights of what stands on the deck are measured from the deck. */
export const DECK = 2.2;
/** The wall of the deck: in front of the slip, and at the back of the right part. */
export const WALL = { slip: -8.95, room: -12.95 } as const;
export const SLIP = { bow: 14.5, z: -19.9 } as const;
/** The slip is as long as the largest hull of the level. */
export const slipOf = (level: number) => HULL_METRES[levelOf(level) > 2 ? 'l' : 'm'];
export const sternOf = (level: number) => SLIP.bow + slipOf(level);
/** Where the right part of the yard starts, clear of a stern that is not joined yet. */
export const tailOf = (level: number) => sternOf(level) + 3;
/** The deck steps back here. */
export const stepOf = (level: number) => tailOf(level) + 0.2;
export const yardRoom = (level: number): Room => ({ length: tailOf(level) + (levelOf(level) > 1 ? 17.4 : 10.6), depth: 33, height: levelOf(level) > 2 ? 20 : 16.5 });
/** Height of the belly over the floor: the blocks are low, unlike the legs of a hull at its berth. */
export const KEEL: Record<HullSize, number> = { s: 1.5, m: 1.9, l: 2.2 };
export const ROSTER = { x: 1.3, z: -6.2 } as const;
/** The crane runs over this line. Its strip is hatched, and nobody ever stands there. */
export const CRANE = { z: -8, from: 6.4, near: -6.85, far: -8.7, reach: 1.62 } as const;
/** The jib of the right crane, over the beam of the portal. Its mast stands past the stern, at the foot of the deck. */
export const railOf = (level: number) => (levelOf(level) > 2 ? 19 : 15.6);
export const jibMast = (level: number) => tailOf(level) + 0.95;
/** The tower crane at the back on the left, from the deck to its pivot, and how far its jib goes over the slip. */
export const TOWER = { x: 3.4, z: -30.4, reach: 18 } as const;
export const towerOf = (level: number) => (levelOf(level) > 2 ? 23.6 : 19.6);
/** Three bays under the jib: light steel, heavy steel, and fuel cells beyond its reach. `slot` is where the plates of the crane stand. */
export const BAYS = [{ x: 8.2, width: 2.5 }, { x: 11.3, width: 2.5 }, { x: 5.2, width: 2 }] as const;
export const BAY = { z: -7.25, depth: 0.66, tiers: [0.3, 1.02, 1.74], top: 2.5, slot: 1.5 } as const;
/** Bundles of plates, slabs and cells: how many stand on a tier. */
export const STOCKED = [4, 3, 5] as const;
export const stockAt = (bay: number) => { const { x, width } = BAYS[bay]!, n = STOCKED[bay]!, pitch = (width - 0.3) / n; return BAY.tiers.flatMap((y) => Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * pitch, y, z: BAY.z }))); };
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));

/** The portal stands over the slip and carries the weld head on its right side, clear of its legs. */
export const PORTAL = { front: -11.7, back: -28.6, base: 1.9, arm: 1.9, tubes: 7 } as const;
export const beamOf = (level: number) => (levelOf(level) > 2 ? 15 : 11.6);
/** Length of one tube of the mast, and the heights that its tip can reach. */
export const mastOf = (level: number) => (levelOf(level) > 2 ? 2 : 1.4);
export const reachOf = (level: number) => { const l = mastOf(level), top = beamOf(level); return { low: top - TORCH_LONG - PORTAL.tubes * l + (PORTAL.tubes - 1) * 0.25, high: top - TORCH_LONG - l - (PORTAL.tubes - 1) * 0.06 }; };
/** From the end of the last tube to the tip that burns. */
export const TORCH_LONG = 0.62;
/** Where the work is along a hull of `length`, for each stage, as a share of that length from the bow. */
export const JOINT = 0.78;
export function seamAt(stage: HullStage, step: number): number {
  if (stage === 'keel') return 0.08;
  if (stage === 'frames') return 0.1 + (step / 5) * 0.8;
  if (stage === 'plates') return (JOINT * step) / 7;
  return stage === 'engine' ? JOINT : 0.2;
}
/** How far the stern still stands from its joint, for each step of its stage. */
export const APART = [1.5, 0.8, 0.28] as const;
/** Between two frames of a hull. */
export const PITCH = 1.7;

/** The engine that waits, the bench, the desk and the plate, from the start of the right part. */
export const STAND = { dx: 2.2, z: -11.2, top: 0.75, long: 3 } as const;
export const BENCH = { dx: 5.9, z: -7.75, top: 0.45, width: 2.2, depth: 1.5, marks: 10 } as const;
export const ROLLS = { dx: 11.4, z: -9.6, high: 1.02, length: 5 } as const;
/** At the same place on every level, with the column that tells how the slip does. */
export const deskAt = () => ({ x: 25.2, z: -5.3, front: 0.46, top: 1.05 });
export const levelBoard = (level: number) => ({ x: yardRoom(level).length - 1.35, z: -6.2 });
/** Behind a barrier in the first view, in front of the slip. */
export const troubleAt = () => ({ x: 20.6, z: -5, hx: 1.25, hz: 0.6 });
/** The rail of the red gauge, on two masts behind the slip of the third level. */
export const GAUGE = { y: 14.6, z: -31.2, seconds: 46 } as const;
export const gaugeSpan = (level: number) => ({ from: SLIP.bow - 1, to: sternOf(level) + 1 });
/** The control house at the left of the deck, open to the front, and the desk where its people read the plans. */
export const HOUSE: LowHouse = { from: 0.7, to: 6.4, back: -15.4, front: -10.3, under: 2.72, over: 2.98, wall: 0.16 };
export const PLANS = { x: 3.55, z: -12.6, width: 4.2, depth: 0.7, top: 0.98 } as const;
/** The small roof over the bench, on two posts behind it. */
export const canopyOf = (level: number) => { const x = tailOf(level) + BENCH.dx; return { from: x - 1.5, to: x + 2.3, back: -10, front: -6.1, under: 4.25, over: 4.41 }; };
/** White tanks at the back of the right part: one, then two. */
export const tanksOf = (level: number) => (levelOf(level) > 1 ? [6.9, 8.6] : [6.9]).map((dx) => ({ x: tailOf(level) + dx, z: -11.7, radius: 0.68, height: 3.4 }));
/** Height of what stops a drop over a place: a roof, the belly of the plates, the deck. Nothing over the open yard. */
export function roofOver(level: number, x: number, z: number, hull?: { from: number; to: number; near: number; far: number; y: number } | null): number | null {
  const c = canopyOf(level);
  if (x >= c.from && x <= c.to && z >= c.back && z <= c.front) return c.over;
  if (x >= HOUSE.from && x <= HOUSE.to && z >= HOUSE.back && z <= HOUSE.front) return DECK + HOUSE.over;
  if (hull && x >= hull.from && x <= hull.to && z <= hull.near && z >= hull.far) return hull.y;
  return z <= (x < stepOf(level) ? WALL.slip : WALL.room) ? DECK : null;
}

/** Consoles on a foot: at the engine, at the bench, and at the rolls. */
export const CONSOLE = { top: 1.02, front: 0.2 } as const;
export const consolesAt = (level: number) => { const t = tailOf(level); return { engine: { x: t + 3.6, z: -9.9 }, bench: { x: t + 4.2, z: -6.75 }, rolls: { x: t + ROLLS.dx - 1.9, z: -7.9 } }; };
/** Panels of the hull on their easels, each with a torch on a swivel. The welder looks across the room. */
export const easelsAt = (level: number) => (levelOf(level) > 2 ? [28.9, 33.6] : [28.9]).map((x) => ({ x, z: -4.7, face: 2.15 }));
/** A stand for the case of the carrier, at each end of the way. */
export const standsAt = [{ x: 9, z: -6.2 }, { x: 11.9, z: -6.2 }] as const;

/** Lamps under which the crew waits, with the post of each: along the front, then on the deck by the bow and by the
 * stern, at the engine and in the control house. */
export const lampsAt = (level: number) => {
  const n = levelOf(level), t = tailOf(level), s = sternOf(level);
  return {
    front: [{ x: 8, post: 6.2 }, ...(n > 2 ? [{ x: 28.4, post: 31.2 }, { x: s - 4.4, post: s - 3.4 }] : [{ x: 27.2, post: 27.4 }]), ...(n > 1 ? [{ x: t + 3, post: t + 1.4 }, { x: t + 10.6, post: t + 8.6 }] : [{ x: t + 4.4, post: t + 1.4 }])],
    bow: { x: 9.4, post: 7 }, stern: { x: t + 1, post: t + 4.4 }, engine: { x: t + 5.3, post: t + 5.3 }, house: { x: PLANS.x },
  };
};
/** Where the lamps hang and where people stand under them, for the front, both ends of the hull, the engine and the house. */
export const LAMP = { y: 4.2, z: -3.5, post: -6.45, high: 3.4, bow: -15.7, stern: -16.8, engine: -11.6, house: -11.4 } as const;
