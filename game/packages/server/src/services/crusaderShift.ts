/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { chassisWearDay, type People } from '@atg/shared';
import { residentsAboard, serveAboard } from '../sim/aboard.js';

/** Eligible adults if the stores were served now. A reading cannot spend
 * rations or assign a resident to a particular machine. */
export function readAboard(
  census: Record<string, unknown> | null,
  stock: Record<string, number> | null,
): {
  shift: Record<People, number> | null;
  forgedCensus: { actives: number; seniors: number; worn: number } | null;
} {
  if (!census) return { shift: null, forgedCensus: null };
  const residents = residentsAboard(census);
  const { needs, served } = serveAboard(residents, { ...stock });
  const air = served.oxygen >= needs.oxygen - 1e-9;
  const { actives, seniors } = residents.forged;
  // The daily census stops before wear on an oxygen emergency.
  const worn = air ? chassisWearDay(residents, served.awake, served.maintained).worn : 0;
  return {
    shift: { human: air ? residents.human.actives : 0, forged: actives * served.awake,
      vess: air ? residents.vess.actives : 0 },
    forgedCensus: { actives, seniors, worn },
  };
}
