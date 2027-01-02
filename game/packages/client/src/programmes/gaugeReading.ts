/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { containersUsed } from '@atg/shared';

export type FreightReading = { resource: string; tons: number };

/** Project exactly one receiving bin. Other goods, vehicles and equipment
 * already consume space. A fraction of this good can share its existing bin. */
export function gaugeReading(
  hold: Readonly<Record<string, number>>,
  free: number,
  reading: FreightReading | null,
) {
  const from = reading ? (hold[reading.resource] ?? 0) : 0;
  const amount = reading?.tons ?? 0;
  return { from, to: from + amount, amount, limit: Math.max(0, free) + containersUsed({ bin: from }) };
}
