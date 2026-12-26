/** @spec docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { WAREHOUSE_L1_CAPACITY, type HullSize } from '@atg/shared';
import type { RoomObject, RoomPlan } from '../../../interior/roomPlan';
import { portBerths } from '../../berthPlan';
import type { Room } from './frame';

/** Places of both rooms in metres, seen from the side: x along the room, z
 * towards the back (negative). Pure: the same plan gives the same places. */
export interface Spot { x: number; y: number; z: number; yaw: number }
export const levelOf = (n: number) => Math.min(3, Math.max(1, Math.round(n)));

/** One stretch of warehouse for each level. A stretch never moves when another is added. */
export const STORE = {
  depth: 25, front: -7.6,
  s: { x: 1.2, cols: 2, width: 5.4, tiers: 3, tier: 3.6 },
  rack: { x: 12.6, cell: 2.6, tier: 2.14, tiers: 5, aisle: 5.6, deep: 3 },
  m: { x: 30.0, cols: 2, width: 7.4, tiers: 2, tier: 5.4 },
  l: { x: 45.4, cols: 1, width: 10.2, tiers: 2, tier: 5.5 },
  stretch: 56.4,
} as const;
/** The roof stands just above the highest bay, whatever the level. */
export const storeRoom = (level: number): Room => ({ length: STORE.stretch * levelOf(level) + 0.6, height: 11.6, depth: STORE.depth });
export function bayOf(size: HullSize, index: number): Spot & { width: number; height: number; tier: number } {
  const per = WAREHOUSE_L1_CAPACITY[size], b = STORE[size], k = Math.floor(index / per), i = index % per;
  const col = i % b.cols, tier = Math.floor(i / b.cols);
  return { x: k * STORE.stretch + b.x + (col + 0.5) * b.width, y: tier * b.tier + 0.14, z: STORE.front, yaw: 0, width: b.width, height: b.tier, tier };
}
/** Fifty places per stretch: twenty face the viewer, thirty line the aisle. */
export function shelfOf(index: number): Spot & { facing: boolean; tier: number } {
  const r = STORE.rack, k = Math.floor(index / WAREHOUSE_L1_CAPACITY.items), i = index % WAREHOUSE_L1_CAPACITY.items;
  const tier = Math.floor(i / 10), n = i % 10, x0 = k * STORE.stretch + r.x, y = tier * r.tier + 0.1;
  if (n < 4) {
    const x = x0 + (n < 2 ? (n + 0.5) * r.cell : 2 * r.cell + r.aisle + (n - 1.5) * r.cell);
    return { x, y, z: STORE.front - 0.75, yaw: 0, facing: true, tier };
  }
  const m = n - 4, left = m % 2 === 0, d = Math.floor(m / 2);
  return { x: left ? x0 + 2 * r.cell - 0.75 : x0 + 2 * r.cell + r.aisle + 0.75, y, z: STORE.front - 1.65 - (d + 0.5) * r.cell, yaw: left ? Math.PI / 2 : -Math.PI / 2, facing: false, tier };
}
export const aisleOf = (stretch: number) => stretch * STORE.stretch + STORE.rack.x + 2 * STORE.rack.cell + STORE.rack.aisle / 2;

export interface Article { itemKey: string; family: string; first: boolean }
/** Every stored article takes one place, while there are places. Each kind has
 * one before any has a second. The first of a kind stands open, its copies are
 * in closed cases beside it. */
export function articles(objects: readonly RoomObject[], places = Infinity): Article[] {
  const items = objects.flatMap((o) => (o.kind === 'item' ? [o] : [])).slice(0, places);
  let most = Math.max(0, ...items.map((o) => o.count));
  const taken = (cap: number) => items.reduce((n, o) => n + Math.min(cap, o.count), 0);
  while (most > 1 && taken(most) > places) most--;
  let left = places - taken(most);
  return items.flatMap(({ itemKey, family, count }) => {
    const more = count > most && left > 0 ? 1 : 0;
    left -= more;
    return Array.from({ length: Math.min(count, most) + more }, (_, i) => ({ itemKey, family, first: i === 0 }));
  });
}

/** Hull lengths: a pilot can stand under a small one, a large one is a building. */
export const HULL_METRES: Record<HullSize, number> = { s: 13.5, m: 19, l: 26 };
const port: Record<HullSize, { width: number; z: number }> = { s: { width: 16, z: -14 }, m: { width: 22, z: -17 }, l: { width: 29, z: -20 } };
/** A roof for each level, above the largest hull that it takes. */
export const PORT = { lead: 13, depth: 36, heights: [10, 12.2, 14.6] } as const;
/** Height of the belly above the floor: a person walks under the hull. */
export const BELLY: Record<HullSize, number> = { s: 2.0, m: 2.5, l: 3.1 };
export interface Berth extends Spot { size: HullSize; width: number }
/** Berths side by side in their own order, noses towards the viewer and a little aside. */
export function berthsOf(level: number): Berth[] {
  let x = PORT.lead;
  return portBerths(level).map((size, i) => {
    const { width, z } = port[size], at = { x: x + width / 2, y: 0, z, yaw: -Math.PI / 2 + (i % 2 ? 0.62 : -0.62), size, width };
    x += width;
    return at;
  });
}
export function portRoom(level: number): Room {
  const all = berthsOf(level), last = all.at(-1);
  return { length: (last ? last.x + last.width / 2 : PORT.lead) + 6, height: PORT.heights[levelOf(level) - 1]!, depth: PORT.depth };
}
export const vehicles = (plan: RoomPlan) => plan.objects.flatMap((o) => (o.kind === 'vehicle' ? [o] : []));

/** Stairs to the door of a hull, beside its bow. */
export function doorOf(b: Berth, index: number, hull: { length: number; width: number; height: number; belly: number }) {
  const side = index % 2 ? -1 : 1, y = Math.min(5.6, hull.belly + hull.height * 0.3);
  return { x: b.x - side * (hull.width * 0.32 + 1.2), z: b.z + hull.length * 0.24, y, yaw: side * 0.25, run: Math.round(y / 0.21) * 0.27 };
}
