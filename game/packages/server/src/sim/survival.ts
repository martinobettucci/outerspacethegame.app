/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/GAME_BOOK.md §10 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10.4 */
import {
  CLOCK_DAYS, CLOCK_FAMILIES, hasLivingResidents, isStarving, isRelieved, type ClockFamily,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from './events.js';
import { gameDaysToRealMs } from './lazy.js';
import type { ProductionSnapshot } from './rebase.js';

export type { ClockFamily };
export { isStarving, isBreathless, isRelieved, clockVictims } from '@atg/shared';

/** Arm a deadline when the reserve empties, lift it on relief. Runs under the rebase lock. */
export async function settleDeathClocks(client: pg.PoolClient, snap: ProductionSnapshot, nowMs: number): Promise<void> {
  if (!snap.ownerId || snap.awaitingFounders || snap.sealedMs != null || snap.population <= 0) return;
  const clocks = { ...snap.clockDeadlines };
  // Cooling and industry can still drain a store after the last drinker leaves.
  const living = hasLivingResidents(snap.residents);
  let changed = false;
  for (const family of CLOCK_FAMILIES) {
    if (living && !clocks[family] && isStarving(snap, family)) {
      const deadline = new Date(nowMs + gameDaysToRealMs(CLOCK_DAYS[family], config.TIME_SCALE));
      clocks[family] = deadline.toISOString();
      await enqueue(client, 'pop_clock', deadline, { bodyId: snap.bodyId, family });
      changed = true;
    } else if (clocks[family] && (!living || isRelieved(snap, family))) {
      delete clocks[family];
      await client.query(
        `DELETE FROM events WHERE processed_at IS NULL AND kind = 'pop_clock'
           AND lower(payload->>'bodyId') = lower($1) AND payload->>'family' = $2`,
        [snap.bodyId, family],
      );
      changed = true;
    }
  }
  if (!changed) return;
  snap.clockDeadlines = clocks;
  await client.query('UPDATE bodies SET clock_deadlines = $2 WHERE id = $1', [snap.bodyId, JSON.stringify(clocks)]);
}
