/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
import { hasResidents } from '@atg/shared';

/**
 * Whole people who stay when a crew boards. A fraction left behind releases the
 * world, so it never rounds up to one resident.
 */
export function leftBehind(population: number, boarding: number): number {
  const rest = population - boarding;
  return hasResidents(rest) ? Math.round(rest) : 0;
}
