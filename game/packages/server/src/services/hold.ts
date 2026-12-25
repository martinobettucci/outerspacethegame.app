/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
import type pg from 'pg';
import { fittedContainers, HULLS } from '@atg/shared';

/** All cargo consumers read the same fitted hull from the current ship row. */
export function holdCapacity(ship: pg.QueryResultRow): number {
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
  return fittedContainers(hull, ship.accessories ?? [], ship.upgrades);
}
