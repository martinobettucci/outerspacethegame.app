/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import type { ShipView } from '../api';
type Population = NonNullable<NonNullable<ShipView['crusader']>['pop']>;
/** Round the displayed crew only once as a whole. Allocate the remaining
 * seats to the largest remainders so the three age groups always add up. */
export function countResidents(pop: Population) {
  const groups = ['children', 'actives', 'seniors'] as const;
  const total = Math.floor(groups.reduce((sum, k) => sum + pop[k], 0));
  const display = {
    children: Math.floor(pop.children),
    actives: Math.floor(pop.actives),
    seniors: Math.floor(pop.seniors),
  };
  const carry = total - display.children - display.actives - display.seniors;
  const priority = [...groups].sort((a, b) => pop[b] - display[b] - (pop[a] - display[a]));
  for (const group of priority.slice(0, carry)) display[group]++;
  return { ...display, total };
}
