/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.98 | docs/SCHEMA.md §138 */
/**
 * The lines of a farm: one food per level, equal shares of its batches, and
 * what a line without its resource leaves to the others. Pure rules.
 */
import { FOODS, isFood, type FoodId } from './meals.js';
import type { ResourceId } from './resources.js';

/** One food of a farm, as it is stored. */
export interface FarmLine {
  recipe: FoodId;
  /** The owner lets it work. */
  on: boolean;
  /** Its refit ends then. Absent, the line is fitted. */
  readyAt?: string | null;
  /** The length of that refit, for the progress of the work. */
  worksMs?: number;
}
export const FARM_KEY = 'farm';
/** A farm makes up to one food per level. */
export const farmLineLimit = (level: number): number => Math.min(FOODS.length, Math.max(1, Math.floor(level)));

/** The lines of a building, or null for any other than a farm. A farm that never
 * had a second food has no stored lines: it is one line on its recipe. A farm
 * never runs more lines than its level, whatever is stored. */
export function farmLines(building: { key: string; level: number; recipe: string | null; lines?: readonly FarmLine[] | null }): FarmLine[] | null {
  if (building.key !== FARM_KEY || !building.recipe || !isFood(building.recipe)) return null;
  const stored: readonly FarmLine[] = building.lines?.length ? building.lines : [{ recipe: building.recipe, on: true }];
  return stored.filter((line, i) => isFood(line.recipe) && stored.findIndex((other) => other.recipe === line.recipe) === i)
    .slice(0, farmLineLimit(building.level));
}
export const lineRuns = (line: Pick<FarmLine, 'on' | 'readyAt'>): boolean => line.on && !line.readyAt;

/** What a day of the farm could give each line. `perBatch` is what one batch
 * takes. `budget` is what a resource can give today: absent, no limit. */
export interface LinePlan {
  /** Batches a day of each line. */
  batches: number[];
  /** The resource that holds each line under what it would make, if any. */
  lacks: (ResourceId | null)[];
}
const DUST = 1e-9;

/** Raise every line together. A line stops at the end of one of its resources,
 * and the batches it leaves go to the others in equal parts. The result depends
 * on what is there now and never on the past, so it cannot swing. */
export function shareBatches(
  capacity: number,
  perBatch: readonly Partial<Record<ResourceId, number>>[],
  budget: Partial<Record<ResourceId, number>>,
): LinePlan {
  const batches = perBatch.map(() => 0);
  const lacks: (ResourceId | null)[] = perBatch.map(() => null);
  const left: Partial<Record<ResourceId, number>> = { ...budget };
  let rest = Math.max(0, capacity);
  let running = perBatch.map((_, i) => i);
  while (running.length && rest > DUST) {
    // A resource with nothing left holds the lines that use it.
    for (const i of running) {
      const missing = (Object.entries(perBatch[i]!) as [ResourceId, number][])
        .find(([resource, tonnes]) => tonnes > 0 && left[resource] !== undefined && left[resource]! <= DUST);
      if (missing) lacks[i] = missing[0];
    }
    running = running.filter((i) => !lacks[i]);
    if (!running.length) break;
    const use: Partial<Record<ResourceId, number>> = {};
    for (const i of running) for (const [resource, tonnes] of Object.entries(perBatch[i]!) as [ResourceId, number][])
      use[resource] = (use[resource] ?? 0) + tonnes;
    let step = rest / running.length;
    for (const [resource, tonnes] of Object.entries(use) as [ResourceId, number][])
      if (tonnes > 0 && left[resource] !== undefined) step = Math.min(step, left[resource]! / tonnes);
    for (const i of running) batches[i]! += step;
    rest -= step * running.length;
    for (const [resource, tonnes] of Object.entries(use) as [ResourceId, number][])
      if (left[resource] !== undefined) left[resource] = left[resource]! - step * tonnes;
  }
  return { batches, lacks };
}
