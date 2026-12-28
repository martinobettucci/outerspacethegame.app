/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import type { People } from '@atg/shared';
import { residentsAboard, serveAboard } from '../sim/aboard.js';

/** Eligible adults if the stores were served now. A reading cannot spend
 * rations or assign a resident to a particular machine. */
export function shiftAboard(
  census: Record<string, unknown> | null,
  stock: Record<string, number> | null,
): Record<People, number> | null {
  if (!census) return null;
  const residents = residentsAboard(census);
  const { needs, served } = serveAboard(residents, { ...stock });
  const air = served.oxygen >= needs.oxygen - 1e-9;
  return {
    human: air ? residents.human.actives : 0,
    forged: residents.forged.actives * served.awake,
    vess: air ? residents.vess.actives : 0,
  };
}
