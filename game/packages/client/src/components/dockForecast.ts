/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { fitsInDocks, fitsDockCounts, mediumBerths, occupiesDock, spaceportDocks, type HullSize } from '@atg/shared';
import type { PlanetDocks, ShipView } from '../api';

/** Inbound ships still need a berth. Departures already appear in the occupied
 * counts. A freshly built port may be smaller than a ship resting on site.
 * This is an observation for the owner, never a promise or reservation. */
export function dockForecast(
  ship: Pick<ShipView, 'hullCategory' | 'hullSize' | 'crusader'>,
  docks: PlanetDocks | null | undefined,
  role: 'arrival' | 'departure',
) {
  const hull = ship.hullSize;
  if (
    !docks ||
    ship.crusader ||
    !occupiesDock(ship.hullCategory, hull) ||
    (hull !== 's' && hull !== 'm' && hull !== 'l')
  )
    return null;
  const { total, occupied } = docks;
  const sizes: HullSize[] = ['s', 'm', 'l'];
  const coming = { ...occupied };
  for (const size of sizes) {
    if (
      !Number.isSafeInteger(occupied[size]) ||
      occupied[size] < 0 ||
      !Number.isSafeInteger(total[size]) ||
      total[size] < 0
    )
      return null;
  }
  // Medium hulls beyond the docks of their size are on their deployment
  // berths, which take nothing from smaller hulls.
  if (hull === 's') coming.m = Math.min(coming.m, mediumBerths(total, coming.l));
  if (role === 'arrival') coming[hull]++;
  const minLevel = [1, 2, 3].find((l) => fitsInDocks([hull], spaceportDocks(l)));
  if (!minLevel) return null;
  const state: 'too-small' | 'full' | 'ok' = !fitsInDocks([hull], total)
    ? 'too-small'
    : fitsDockCounts(coming, total)
      ? 'ok'
      : 'full';
  return { role, total, occupied, hull: hull as HullSize, minLevel, state };
}
