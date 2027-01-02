/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
import type { Room } from './frame';
import { levelOf } from './sidePlan';
import type { Post } from './tools';

/** The places of the mine in metres, and the motions that follow from its clock alone. The lowest
 * gallery stands at y = 0, the ground of the hall one storey over the highest one. */
export const STOREY = 4.4, CLEAR = 3.4, LENGTH = 33;
export const surfaceOf = (level: number) => STOREY * levelOf(level);
/** Floors of the galleries, the first one that was dug on top. */
export const galleriesOf = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => surfaceOf(level) - (i + 1) * STOREY);
export const mineRoom = (level: number): Room => ({ length: LENGTH, height: surfaceOf(level) + 7.6, depth: 9.5 });
/** Back wall of a gallery. */
export const WALL = -7.2;
const BACK = Math.PI;

/** Two compartments in one shaft: people in front, the skip or the pipe string behind. */
export const SHAFT = { from: 2.4, to: 5.6, x: 4, back: WALL, split: -5.1, front: -2.9, wait: -2.25 } as const;
export const CAGE = { x: 4, z: -3.95, half: 0.8, deep: 0.92, front: -2.95, high: 2.3 } as const;
export const SKIP = { x: 4, z: -6.15, half: 0.8, deep: 0.62, high: 1.9, rests: 0.55, dock: 3.1 } as const;
/** Height of the headframe over the ground, and the wheel that carries the rope. */
export const HEAD = { top: 7.1, sheave: { x: 4.62, y: 6.2, r: 0.62 } } as const;
export const DRUM = { x: 12.5, y: 1.42, z: SKIP.z, r: 0.85 } as const;

/** The faces of one gallery, and what stands in front of them. */
export const FACES = [14, 19, 24] as const;
export const FACE = { width: 3.7, low: 0.95, high: 2.95, front: -6.98 } as const;
export const BELT = { z: -6.18, half: 0.34, top: 0.62, from: 26.3, to: 8.1 } as const;
export const POCKET = { from: 6.6, to: 8.3, front: -5.35, high: 1.9 } as const;
/** The worker, the stand in front of them and the tip of the bit, along z. */
export const DRILL = { ahead: 1.02, height: 1.16, back: 0.78, tip: 1.56 } as const;
export const cutterAt = (face: number, y: number): Post => ({ x: FACES[face]!, y, z: -4.32, face: BACK });
export const pocketPost = (y: number): Post => ({ x: 7.45, y, z: -4.5, face: BACK });
/** Where a pipe of gas comes out of the wall of a generic mine. */
export const TAP = 28.7;
export const PROPS = [11.5, 16.5, 21.5, 26.5, 31.2] as const;
export const AIR = [9.9, 12] as const;
export const BRACES = [28.1, 30.9] as const;

/** The hall over the galleries. */
export const CRUSHER = { x: 8.2, z: -6.3, wide: 2.1, deep: 2, high: 2.55 } as const;
export const crusherPost = (y: number): Post => ({ x: 8.2, y, z: -4.2, face: BACK });
export const DESK = { x: 12.5, z: -4.15, top: 0.95, front: 0.4 } as const;
export const STACK = { x: 1.02, y: 1.86, z: -0.2, step: 0.2 } as const;
export const STORE = { z: -6.35, width: 2.2, height: 4.1 } as const;
export const LIFT_BELT = { z: -8.55, half: 0.3, from: { x: 9.3, y: 1.15 }, bend: 15.4, y: 4.95 } as const;
export const ROSTER = { x: 15.05, z: -5 } as const, PLATE = { x: 1.05, z: -2.4 } as const;
export const BENCH = { x: 23.7, z: -4.15, top: 0.95 } as const;
export const STANDS = [{ x: 27.6, z: -4.75 }, { x: 30.5, z: -4.75 }] as const;
export const GATE = { x: 30, width: 3.8, height: 3.4 } as const;
/** The container that leaves by the gate, and the same one at the end of each gallery. */
export const GOODS = { x: 29.4, z: -7.3, below: { x: 29.5, z: -6.15 } } as const;
/** Behind a barrier, in the first view: a broken prop in the first gallery, or in the hall the new
 * drill head or the steel of the next gallery. */
export const TROUBLE = { x: 19, z: -1.2, hx: 1.1, hz: 0.4 } as const;
/** Over the places where each floor waits. */
export const DUTY = { hall: { x: 14.4, z: -1.9 }, gallery: { x: 18.8, z: -2.2 }, y: 3.05 } as const;

export interface Spot { x: number; y: number; z: number; width: number; height: number }
/** The stores of one product, one more at each level, or one small store for each of twelve. */
export function storesAt(level: number, goods: number): Spot[] {
  if (goods > 1) return Array.from({ length: goods }, (_, i) => ({ x: 17.35 + (i % 6) * 1.72, y: i < 6 ? 0 : 2.35, z: STORE.z, width: 1.62, height: 2.05 }));
  return Array.from({ length: levelOf(level) + 1 }, (_, i) => ({ x: 17.6 + i * 2.75, y: 0, z: STORE.z, width: STORE.width, height: STORE.height }));
}

const smooth = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * t * (t * (t * 6 - 15) + 10); };
const FILL = 5, TIP = 4, SPEED = 1.35;
/** The skip goes round its galleries, one after the other. `load` and `tip` run from 0 to 1 while it
 * is filled below and emptied above. */
export function skipAt(seconds: number, level: number): { y: number; load: number; tip: number; gallery: number } {
  const floors = galleriesOf(level), top = surfaceOf(level) + SKIP.dock, way = floors.map((y) => (1.875 * (top - y - SKIP.rests)) / SPEED);
  let t = seconds % way.reduce((n, w) => n + 2 * w + FILL + TIP, 0);
  if (t < 0) t = 0;
  for (const [gallery, y] of floors.entries()) {
    const low = y + SKIP.rests, w = way[gallery]!;
    if (t < FILL) return { y: low, load: t / FILL, tip: 0, gallery };
    t -= FILL;
    if (t < w) return { y: low + (top - low) * smooth(t / w), load: 0, tip: 0, gallery };
    t -= w;
    if (t < TIP) return { y: top, load: 0, tip: t / TIP, gallery };
    t -= TIP;
    const next = floors[(gallery + 1) % floors.length]! + SKIP.rests, back = way[(gallery + 1) % floors.length]!;
    if (t < back) return { y: top + (next - top) * smooth(t / back), load: 0, tip: 0, gallery: (gallery + 1) % floors.length };
    t -= back;
  }
  return { y: floors[0]! + SKIP.rests, load: 0, tip: 0, gallery: 0 };
}

/** One lump on the belt of a gallery: from under a face into the closed pocket. `u` from 0 to 1. */
export const onBelt = (u: number) => ({ x: BELT.from - 0.2 - u * (BELT.from - 0.2 - (POCKET.to - 0.75)), y: BELT.top + 0.07 });
/** One lump on the belt of the hall: out of the crusher, up, then along the tops of the stores.
 * Heights are over the ground, `end` is the last store. */
export function onLift(u: number, end: number) {
  const { from, bend, y } = LIFT_BELT, climb = Math.hypot(bend - from.x, y - from.y), s = u * (climb + end - bend);
  const k = Math.min(1, s / climb);
  return { x: from.x + (bend - from.x) * k + Math.max(0, s - climb), y: from.y + (y - from.y) * k + 0.07, tilt: s < climb ? Math.atan2(y - from.y, bend - from.x) : 0 };
}
/** Metres a second of both belts at full pace. */
export const RUN = 0.85;
/** Blocks left in a face of `all`: one at least as long as something is there. */
export const blocksLeft = (left: number, all: number) => (left <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, left))));
