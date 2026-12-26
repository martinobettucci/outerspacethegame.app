/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/FLEET_INSTRUCTIONS.md §4 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import type pg from 'pg';
import { refusalDetail } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { combatTransaction } from './combatRules.js';

/** The caller already owns these hull locks. Deleting the issuance also
 * invalidates undelivered instructions. It cannot revoke paid flights. */
export async function leaveProgramme(c: pg.PoolClient, shipId: string): Promise<void> {
  await c.query('DELETE FROM ship_programmes WHERE ship_id=$1', [shipId]);
}

/** Keep an active tape and its receipts for an explicit resume. Taking
 * over an already blocked order at rest retains the existing cancellation. */
export async function suspendForCourse(c: pg.PoolClient, shipId: string, turning: boolean) {
  const paused = await c.query(
    `UPDATE ship_programmes SET wake=wake+1, due_at=NULL, blocked=$2, blocked_detail=$3
     WHERE ship_id=$1 AND blocked IS NULL`,
    [shipId, notices.programmeManualCourse.en, refusalDetail(notices.programmeManualCourse)],
  );
  if (!paused.rowCount && !turning) await leaveProgramme(c, shipId);
  await c.query(
    "DELETE FROM events WHERE processed_at IS NULL AND kind='fleet_instruction' AND payload->>'shipId'=$1",
    [shipId],
  );
}

/** A refused command rolls everything back, including a possible takeover.
 * The worker calls the service itself inside its own transaction. */
export function manualService<T>(
  pool: pg.Pool,
  shipId: string,
  run: (db: pg.PoolClient) => Promise<T>,
  otherShip?: string,
): Promise<T> {
  return combatTransaction(pool, async (db) => {
    const reply = await run(db);
    await leaveProgramme(db, shipId);
    if (otherShip) await leaveProgramme(db, otherShip);
    return reply;
  });
}
