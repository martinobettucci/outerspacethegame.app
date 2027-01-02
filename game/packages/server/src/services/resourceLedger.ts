/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/GAME_BOOK.md §10 */
/**
 * What makes and what uses each resource of a world, for its owner. The lines
 * are those of the rate calculation. The payments made once a day come from the
 * functions that take them. Nothing is computed again here.
 */
import {
  gatherFlows, UNIT_UPKEEP_CELLS_PER_DAY, type GarrisonFire, type ResourceId, type ResourceLedger,
} from '@atg/shared';
import type { ProductionSnapshot } from '../sim/rebase.js';
import { workshopToday } from './mixedColony.js';

/** `units` is the number of ground units whose daily service is running. */
export function resourceLedger(
  snap: ProductionSnapshot, popCap: number, units: number,
  fired: Partial<Record<ResourceId, GarrisonFire>> = {},
): ResourceLedger {
  if (snap.sealedMs != null) return {};
  const ledger = gatherFlows(snap.rates.flows);
  const entry = (resource: ResourceId) => (ledger[resource] ??= { made: [], used: [], daily: [] });
  const shop = workshopToday(snap, popCap);
  for (const [resource, tonnes] of Object.entries(shop.bill))
    if (tonnes! > 0) entry(resource as ResourceId).daily.push({ by: 'workshop', tonnes: tonnes! });
  // @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191
  for (const [resource, tonnes] of Object.entries(shop.recycled?.returns ?? {}))
    if (tonnes! > 0) entry(resource as ResourceId).returned = tonnes!;
  // A unit that finds less than its upkeep takes nothing (combatGround.ts).
  const served = Math.min(units, Math.floor((snap.stocks.fuel_cells ?? 0) / UNIT_UPKEEP_CELLS_PER_DAY + 1e-9));
  if (served > 0) entry('fuel_cells').daily.push({ by: 'garrison', tonnes: served * UNIT_UPKEEP_CELLS_PER_DAY, units: served });
  for (const [resource, fire] of Object.entries(fired)) entry(resource as ResourceId).fired = fire;
  return ledger;
}
