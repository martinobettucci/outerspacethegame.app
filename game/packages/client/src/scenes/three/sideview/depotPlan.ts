/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { ResourceId } from '@atg/shared';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { Room } from './frame';
import { levelOf } from './sidePlan';

/** Dispatch and the loading lane stay in the original hall. A level adds a
 * taller transfer tower on the right, with one more tier under its canopy. */
export const HALL = 39.2, WING = 11.2;
export const depotRoom = (level: number): Room => ({
  length: HALL + WING * (levelOf(level) - 1), depth: 16.8, height: [9.6, 11.2, 13.8][levelOf(level) - 1]!,
});
export const DOOR = { x: 2.7, width: 4.2, height: 5.7 };
export const ROSTER = { x: 2.1, z: -6.25 };
export const SCALES = { x: 5.75, z: -6.1, top: 1.08, front: 0.48 };
export const LEVEL = { x: 18.5, z: -6.2 };
export const WEIGH = {
  from: 8.875, scale: 14.875, z: -5.95, deck: 0.86, height: 1.44, high: 4, winch: 4.85,
  rollers: 32, pitch: 0.25, radius: 0.115, seconds: 32,
};

export interface Vessel {
  resource: ResourceId;
  kind: 'bin' | 'tank' | 'silo';
  /** Feet of the vessel, including its pedestal and discharge valve. */
  x: number; y: number; z: number; width: number; height: number;
}
const tanks: ReadonlySet<ResourceId> = new Set(['water', 'heavy_water', 'hydrogen', 'oxygen', 'deuterium', 'fuel_cold', 'fuel_hot', 'fuel_gas']);
const silos: ReadonlySet<ResourceId> = new Set(['ore', 'carbon', 'silicon', 'sulfur', 'phosphor', 'food_1']);
export const shape = (resource: ResourceId) => tanks.has(resource) ? 'tank' : silos.has(resource) ? 'silo' : 'bin';
const main: ResourceId[] = ['ore', 'water', 'food_1', 'steel_l', 'fuel_cells', 'hydrogen', 'oxygen'];
// Low transfer bins, insulated stores in the middle, light and volatile materials above.
const cells: ResourceId[][] = [
  ['steel_h', 'aluminium', 'gold', 'lithium', 'uranium', 'silicon', 'carbon', 'junk'],
  ['food_2', 'food_3', 'med_1', 'med_2', 'med_3', 'sulfur', 'phosphor', 'heavy_water'],
  ['crystal_hot', 'crystal_cold', 'crystal_temperate', 'crystal_nox', 'fuel_cold', 'fuel_hot', 'fuel_gas', 'deuterium'],
];
const transfer: ResourceId[][] = [
  ['ore', 'water', 'steel_l', 'food_1'],
  ['fuel_cells', 'fuel_gas', 'steel_h', 'food_2', 'hydrogen', 'oxygen'],
];
export function vesselsAt(level: number): Vessel[] {
  const places: Vessel[] = main.map((resource, i) => ({
    resource, kind: shape(resource), x: 6.7 + 2.7 * i, y: 0, z: -9.2, width: 2.5, height: 7.7,
  }));
  cells.forEach((row, j) => row.forEach((resource, i) => places.push({
    resource, kind: shape(resource), x: 25.25 + 1.82 * i, y: 0.32 + j * 2.46, z: -8.7, width: 1.58, height: 2.21,
  })));
  transfer.slice(0, levelOf(level) - 1).forEach((tower, n) => tower.forEach((resource, i) => places.push({
    resource, kind: shape(resource), x: HALL + n * WING + 5.4 + (i % 2) * 3.65, y: 0.32 + Math.floor(i / 2) * 3.82,
    z: -9.45, width: 3.28, height: 3.56,
  })));
  return places;
}

/** All glasses share one scale. There is no quota per good. The largest glass
 * reaches the ready share of the world gauge. Market pools take room once. */
export function gauges(plan: RoomPlan) {
  const fill = new Map<ResourceId, number>();
  let largest = 0;
  for (const o of plan.objects) if (o.kind === 'bulk') {
    fill.set(o.resource, o.amount);
    largest = Math.max(largest, o.amount);
  }
  const { used, pooled, cap } = plan.storage!;
  const span = Math.max(used, cap) || 1, ready = Math.max(0, used - pooled) / span;
  for (const [key, amount] of fill) fill.set(key, largest ? ready * amount / largest : 0);
  return { fill, ready, pooled: pooled / span, stocked: largest > 0 };
}
