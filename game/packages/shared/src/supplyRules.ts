/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import { mealDays } from './meals.js';
import { computeRates, worldTable, type RatesInput, type RatesResult } from './production.js';
import { clockPeoples, type ClockFamily } from './residents.js';
import { FOOD_RESOURCES, type ResourceId } from './resources.js';

export const RESERVES: Record<ClockFamily, readonly ResourceId[]> = { water: ['water'], food: FOOD_RESOURCES };
type Supplies = { stocks: RatesInput['stocks']; rates: RatesResult };

function supply({ stocks, rates }: Supplies, family: ClockFamily) {
  const total = (values: Partial<Record<ResourceId, number>>) =>
    RESERVES[family].reduce((sum, resource) => sum + (values[resource] ?? 0), 0);
  const need = rates.popNeeds[family];
  return {
    stockT: total(stocks),
    ratePerDay: total(rates.stockRates),
    unserved: need > 1e-9 && rates.popConsumption[family] < need - 1e-9,
  };
}

/** The reserve is empty and arrivals do not cover the ration. */
export function isStarving(snap: Supplies, family: ClockFamily): boolean {
  const { stockT, unserved } = supply(snap, family);
  return unserved && stockT <= 1e-6;
}

/** Air has no reserve clock: an empty store with too little arriving kills at
 * once. The simulation and the oxygen alarm read this one rule.
 * @spec docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
export function isBreathless({ stocks, rates }: Supplies): boolean {
  const need = rates.popNeeds.oxygen;
  return need > 1e-9 && rates.popConsumption.oxygen < need - 1e-9 && (stocks.oxygen ?? 0) <= 1e-6;
}

/** A crumb does not reset the clock. Relief is a covered ration that lasts a game day. */
export function isRelieved(snap: Supplies, family: ClockFamily): boolean {
  const { stockT, ratePerDay, unserved } = supply(snap, family);
  if (unserved) return false;
  if (family === 'water') return ratePerDay >= -1e-9 || stockT >= -ratePerDay;
  const { needs, arrivals, guests } = worldTable(snap.rates);
  return mealDays(snap.stocks, needs, arrivals, guests) >= 1;
}

/** The people who still lack a ration once the last crumbs are gone.
 * A people that the harvest feeds in full stays. */
export function clockVictims({ rateInput }: { rateInput: RatesInput }, family: ClockFamily) {
  const dry = computeRates({ ...rateInput, stocks: { ...rateInput.stocks,
    ...Object.fromEntries(RESERVES[family].map(id => [id, 0])) } });
  return clockPeoples(family, dry.popNeeds, dry.popConsumption);
}
