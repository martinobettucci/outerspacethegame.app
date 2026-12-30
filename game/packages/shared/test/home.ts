/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import type { HomeReserves } from '../src/founding.js';
import { worldTable } from '../src/production.js';
import { headcount, residentTotals, residentsOf, type Residents } from '../src/residents.js';
import type { ResourceBundle } from '../src/resources.js';
import { settleShift, type ShiftInput } from '../src/shiftRule.js';

/** The smallest live port. No posts, fixed age classes. */
export function portWith(stocks: ResourceBundle, residents: Residents = residentsOf(
  { children: 0, actives: 1000, seniors: 0 }, null), breathesOxygen = true): HomeReserves {
  const age = residentTotals(residents);
  const shift: ShiftInput = {
    world: { population: headcount(age), residents, stocks, deposits: {}, planetMultiplier: 1, breathesOxygen },
    posts: [], services: [], repairs: [], assigned: 0, attending: 0, actives: age.actives, storageBaseT: 800, depotBonusT: 0,
  };
  const { rates } = settleShift(shift);
  const stock = Object.fromEntries(Object.entries(stocks).map(([id, amount]) =>
    [id, { amount, ratePerDay: rates.stockRates[id as keyof ResourceBundle] ?? 0 }]));
  return { shift, stock, table: worldTable(rates) };
}
