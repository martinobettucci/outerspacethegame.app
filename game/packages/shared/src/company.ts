/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 | docs/MANUAL_PLAN.md §10.84 */

import type { SupplyLine } from './founding.js';
import type { IssuedName } from './ships.js';

/** The range of the escort order. A hull this close to a Crusader is with it. */
export const ESCORT_RANGE_PC = 1;

/** `berth` is aboard, `escort` already follows, `near` only hovers there. */
export type CompanyPlace = 'berth' | 'escort' | 'near';

export interface CompanyHull {
  id: string;
  name: string;
  /** Set for the two craft every captain is issued, whose name follows the language. */
  issuedName?: IssuedName;
  hullCategory: string;
  hullSize: string;
  place: CompanyPlace;
  /** What happens at departure when the captain changes nothing. */
  follows: boolean;
  settlers: number;
  fuel: { units: number; capacity: number; grade: string };
  /** What it takes from the departure world to found its colony, fleet check only.
   * @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
  foundingSupplies?: Pick<SupplyLine, 'key' | 'tons'>[];
  /** Why it stays, or why the departure would be refused with it. */
  reason?: { en: string; fr: string };
}

/** A berthed craft cannot be left behind: it is aboard. */
export function travelsWith(hull: CompanyHull, keptBehind: ReadonlySet<string>): boolean {
  return hull.follows && (hull.place === 'berth' || !keptBehind.has(hull.id));
}
