/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§14, 17 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { isStanding } from '@atg/shared';
import type { PlanetDetail, ShipView } from '../api';
import {
  assignBerths,
  berthGuests,
  portLoads,
  standingPorts,
  type BerthPlan,
} from './berthPlan';
import { worldRoster } from './whereabouts';

/** Everything that stands on one world, in one reading. The colony view draws
 * it, and an interior of the port or the warehouse can start from it. */
export function colonyCraft(
  planet: Pick<PlanetDetail, 'id' | 'buildings' | 'docks'>,
  fleet: readonly ShipView[],
  previous?: BerthPlan,
) {
  const ports = standingPorts(planet.buildings);
  const roster = worldRoster(fleet, planet.id, new Map([[planet.id, ports.length > 0]]));
  const at = (place: string) => roster.find((g) => g.place === place)?.craft ?? [];
  const docked = at('dock');
  const plan = assignBerths(ports, berthGuests(docked, planet.docks), previous);
  const store = planet.buildings
    .filter((b) => b.key === 'warehouse' && isStanding(b))
    .sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1))[0];
  return {
    roster,
    ground: at('ground'),
    docked,
    stored: at('warehouse'),
    ports,
    plan,
    loads: portLoads(plan, ports),
    /** The server counts stored hulls per world, not per building. */
    storeId: store?.id ?? null,
  };
}
export type ColonyCraft = ReturnType<typeof colonyCraft>;

/** The craft one sign stands for: a port and its berths, or the warehouse. */
export function signCraft(craft: ColonyCraft, buildingId: string) {
  if (buildingId === craft.storeId) return { place: 'warehouse' as const, craft: craft.stored };
  const ids = new Set(
    craft.plan.berths.flatMap((b) => (b.portId === buildingId && b.guest ? [b.guest.id] : [])),
  );
  if (craft.ports[0]?.id === buildingId) for (const g of craft.plan.overflow) ids.add(g.id);
  return { place: 'dock' as const, craft: craft.docked.filter((s) => ids.has(s.id)) };
}
