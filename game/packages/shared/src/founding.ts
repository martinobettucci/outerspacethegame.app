/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/DAT.md §14.88 */
import { canSettleWithHull, hullCarriesColonizer } from './colonization.js';
import { COLONY_MIN_SETTLERS, COLONY_SEED_STOCK, SURVIVAL_FOOD } from './recipes.js';
import type { ResourceBundle } from './resources.js';

/** Meals of any grade answer the food line, the simplest grade first. */
const NEEDS = [
  { key: 'food', tons: COLONY_SEED_STOCK.food_1!, sources: SURVIVAL_FOOD as readonly string[] },
  { key: 'water', tons: COLONY_SEED_STOCK.water!, sources: ['water'] },
  { key: 'oxygen', tons: COLONY_SEED_STOCK.oxygen!, sources: ['oxygen'] },
] as const;

export interface SupplyLine {
  key: 'food' | 'water' | 'oxygen';
  tons: number;
  available: number;
  missing: number;
}

/** What the founding supplies take from a stock. The draw is exact and is
 * null as soon as one line is short: a partial load never leaves. */
export function foundingSupplies(stock: Readonly<Record<string, number>>, expeditions = 1): {
  lines: SupplyLine[];
  draw: ResourceBundle | null;
} {
  const draw: Record<string, number> = {};
  const lines = NEEDS.map(({ key, tons: each, sources }) => {
    const tons = each * expeditions;
    const available = sources.reduce((sum, source) => sum + Math.max(0, stock[source] ?? 0), 0);
    let left = tons;
    for (const source of sources) {
      const taken = Math.min(left, Math.max(0, stock[source] ?? 0));
      if (taken > 0) draw[source] = taken;
      left -= taken;
    }
    return { key, tons, available, missing: Math.max(0, left > 1e-9 ? left : 0) };
  });
  return { lines, draw: lines.some((line) => line.missing) ? null : (draw as ResourceBundle) };
}

/** A hull that can found a world on arrival. */
export function isExpedition(ship: {
  category: string; size: string | null; items: readonly string[] | null | undefined; settlers: number;
}): boolean {
  return canSettleWithHull(ship) &&
    hullCarriesColonizer(ship.items) &&
    ship.settlers >= COLONY_MIN_SETTLERS;
}
