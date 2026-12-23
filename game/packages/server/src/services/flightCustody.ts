/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import type pg from 'pg';
import { combatTransaction } from './combatRules.js';

/** The caller already owns these hull locks. Deleting the issuance also
 * invalidates undelivered instructions. It cannot revoke paid flights. */
export async function leaveProgramme(c: pg.PoolClient, shipId: string): Promise<void> {
  await c.query('DELETE FROM ship_programmes WHERE ship_id=$1', [shipId]);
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
