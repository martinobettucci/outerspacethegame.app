/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
import type pg from 'pg';
import { fittedContainers, HULLS, type HoldLoad } from '@atg/shared';

/** All cargo consumers read the same fitted hull from the current ship row. */
export function holdCapacity(ship: pg.QueryResultRow): number {
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
  return fittedContainers(hull, ship.accessories ?? [], ship.upgrades);
}

/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 */
export function holdLoad(ship: pg.QueryResultRow): HoldLoad {
  return {
    containers: holdCapacity(ship),
    cargo: ship.cargo ?? {},
    itemCargo: ship.item_cargo,
    vehicleContainers: Number(ship.vehicle_containers ?? 0),
  };
}
