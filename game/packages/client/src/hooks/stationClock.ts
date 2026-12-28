/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { combatText } from '../combat/copy';
import { type clockReceipts, wallNow } from './devClock';

/** A ground report starts a relative watch. Two other reports mix a
 * simulation date and a human protection, compared to the same "now".
 * Express the comparison on the report's scale. Keep the actual UTC date
 * for the matching instrument in either language, even if a game event
 * is due at the same millisecond. Nothing is written back to the server. */
export function recordStationTime(
  receipts: NonNullable<ReturnType<typeof clockReceipts>>, path: string, value: unknown,
) {
  const reading = value as { nowMs: number; shieldUntil?: number; bindUntil?: number | null };
  if (!Number.isSafeInteger(reading?.nowMs)) return;
  if (path === '/combat/ground') {
    receipts.origin = reading.nowMs;
    return;
  }
  const field = path === '/combat' ? 'shieldUntil' : path.startsWith('/combat/world/') ? 'bindUntil' : null;
  if (!field) return;
  const wall = reading[field];
  if (wall == null || !Number.isSafeInteger(wall)) return;
  const at = reading.nowMs + (wall - wallNow());
  reading[field] = at;
  const key = field === 'shieldUntil' ? 'quota' : 'bind';
  for (const lang of ['en', 'fr'] as const) {
    receipts.protections.set(combatText(lang).copy[key], { at, wall });
  }
}
