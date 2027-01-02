/** @spec docs/BACKLOG.md#O1-134 | docs/DAT.md §14.249 */
/** What the crew of a workshop changes: three paces, from the rules that run the
 * world. Read once with the crew in place, once with a crew tried. */
import { chassisCapacity } from './chassis.js';
import { articleRate, siteRate } from './serviceCrew.js';
import { settleShift, type ShiftInput } from './shiftRule.js';
import { REPAIR_FRACTION_PER_HOUR, REPAIR_LEVEL_MULT } from './wear.js';

export interface WorkshopPaces {
  /** Share of a full hull repaired in a game day, from 0 to 1. */
  repair: number;
  /** Forged recycled, overhauled or built in a game day. */
  forged: number;
  /** Speed of an article: 1 with a full crew. */
  article: number;
}

export function workshopPaces(shift: ShiftInput, buildingId: string, tried?: number): WorkshopPaces | null {
  const site = shift.services.find((s) => s.key === 'workshop' && s.id === buildingId);
  if (!site) return null;
  const workforce = tried ?? site.workforce;
  const input: ShiftInput = workforce === site.workforce ? shift : {
    ...shift,
    // A new strength starts its training again, as for every other team.
    services: shift.services.map((s) => (s === site ? { ...s, workforce, staffedDays: 0 } : s)),
    assigned: shift.assigned - site.workforce + workforce,
  };
  const { team, rates } = settleShift(input).crewed;
  return {
    repair: Math.min(1, REPAIR_FRACTION_PER_HOUR * 24 * REPAIR_LEVEL_MULT[site.level - 1]! * siteRate(rates, 'workshop')),
    forged: chassisCapacity([{ level: site.level, workforce: workforce * team.hands }], team.population),
    article: articleRate(rates, 'workshop', buildingId),
  };
}
