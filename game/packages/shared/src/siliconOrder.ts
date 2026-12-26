/** @spec docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/GAME_BOOK.md §10/§12 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * Who receives silicon when the arrivals cannot serve everyone. The owner orders
 * three uses. Two things come before them and are not for sale: the silicon that
 * makes ordinary food edible for the Vess, and a reserve of it. Pure rules.
 */
import { VESS_EMERGENCY } from './crewSupplies.js';
import { rations, type Residents } from './residents.js';

export const SILICON_LANES = ['parts', 'meals', 'fleet'] as const;
/** `parts` maintains the Forged. `meals` grows what the Vess eat. `fleet` is the
 * fuel cells and every other industry that uses silicon. */
export type SiliconLane = (typeof SILICON_LANES)[number];
export type SiliconOrder = readonly SiliconLane[];
export type SiliconNeeds = Record<SiliconLane, number>;

export function isSiliconOrder(value: unknown): value is SiliconLane[] {
  return Array.isArray(value) && value.length === SILICON_LANES.length && SILICON_LANES.every((lane) => value.includes(lane));
}
/** The six orders a player can choose. */
export const SILICON_ORDERS: readonly SiliconOrder[] = SILICON_LANES.flatMap((first) =>
  SILICON_LANES.filter((lane) => lane !== first).map((second) =>
    [first, second, SILICON_LANES.find((lane) => lane !== first && lane !== second)!]));

/** Days of emergency meals that industry, parts and the workshop leave in stock. [TUNE] */
export const SILICON_FLOOR_DAYS = 10;
export function siliconFloor(r: Residents): number {
  return rations(r).vess * VESS_EMERGENCY.silicon * SILICON_FLOOR_DAYS;
}

/** Serve `arrivals` in order: the first use entirely, then the next ones. */
export function shareSilicon(arrivals: number, needs: SiliconNeeds, order: SiliconOrder): SiliconNeeds {
  const served: SiliconNeeds = { parts: 0, meals: 0, fleet: 0 };
  let left = Math.max(0, arrivals);
  for (const lane of order) {
    served[lane] = Math.min(left, Math.max(0, needs[lane]));
    left -= served[lane];
  }
  return served;
}
