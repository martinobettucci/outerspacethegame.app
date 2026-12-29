/** @spec docs/BACKLOG.md#O5-45 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/BALANCE_LOG.md Round 88 */
/**
 * A smelter burns surplus stock: what the order costs, how fast it goes and
 * when it is refused. Pure. The goods and the fuel are taken by the rule of
 * every paid work (`pacedWorks.ts`); the team sets the pace (`production.ts`).
 */
import { STAR_FUELS, type StarFuel } from './fuelPayment.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';

/** Tonnes burned in a game day by level of the smelter, at its best team. [TUNE] */
export const BURN_T_PER_DAY = [40, 80, 160] as const;
/** Star fuel for each tonne burned. [TUNE] */
export const BURN_FUEL_PER_T = 0.1;
/** What floating point may lose on a store read. */
const EPS = 1e-6;

type Store = Partial<Record<ResourceId, number>>;

export const burnFuel = (tonnes: number) => Math.round(tonnes * BURN_FUEL_PER_T * 1e6) / 1e6;
/** Both goods of the order, taken as it advances. */
export const burnPrice = (resource: ResourceId, fuel: ResourceId, tonnes: number): ResourceBundle =>
  ({ [resource]: tonnes, [fuel]: burnFuel(tonnes) });

/** Whole tonnes that may burn: the store less the reserve of the people.
 * Goods in a pool, an offer or the port are not in the store. */
export const burnable = (resource: ResourceId, stock: Store, kept: Store) =>
  Math.max(0, Math.floor((stock[resource] ?? 0) - (kept[resource] ?? 0) + EPS));

/** The star fuels that may burn this resource, the most plentiful first. */
export function burnFuels(resource: ResourceId, stock: Store, kept: Store): StarFuel[] {
  const free = (fuel: StarFuel) => (stock[fuel] ?? 0) - (kept[fuel] ?? 0);
  return STAR_FUELS.filter((fuel) => fuel !== resource).sort((a, b) => free(b) - free(a));
}

export type BurnRefusal = 'resource' | 'fuel' | 'tonnes' | 'stock';
/** Why an order cannot be given. A shortage of fuel is not among them. */
export function burnRefusal(order: {
  resource: ResourceId; fuel: ResourceId; tonnes: number; stock: Store; kept: Store;
}): BurnRefusal | null {
  const { resource, fuel, tonnes, stock, kept } = order;
  if (!ALL_RESOURCE_IDS.includes(resource)) return 'resource';
  if (fuel === resource || !(STAR_FUELS as readonly ResourceId[]).includes(fuel)) return 'fuel';
  if (!Number.isSafeInteger(tonnes) || tonnes < 1) return 'tonnes';
  return tonnes > burnable(resource, stock, kept) ? 'stock' : null;
}

/** The order in which smelters are offered: the highest level, then the first
 * plot. The first one is picked by default. */
export const burnSmelters = <T extends { id: string; level: number; tileIndex: number | null }>(smelters: readonly T[]) =>
  [...smelters].sort((a, b) => b.level - a.level ||
    (a.tileIndex ?? Infinity) - (b.tileIndex ?? Infinity) || a.id.localeCompare(b.id));

/** Tonnes a game day. `pace` is the share of the level that the team gives. */
export const burnPerDay = (level: number, pace: number) =>
  BURN_T_PER_DAY[Math.min(3, Math.max(1, level)) - 1]! * pace;

/** Whole real milliseconds of an order at this pace. Null when nothing burns. */
export function burnTotalMs(tonnes: number, level: number, pace: number, dayMs: number): number | null {
  const perDay = burnPerDay(level, pace);
  return perDay > 0 ? Math.max(1, Math.ceil((tonnes * dayMs) / perDay - EPS)) : null;
}
