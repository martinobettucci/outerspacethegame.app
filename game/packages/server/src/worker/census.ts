/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { calendarSql } from '../sim/devClock.js';
import type pg from 'pg';
import { lockTimeline } from '../sim/events.js';

/** Boot and catch-up take the same lock. Under READ COMMITTED, a second
 * starter sees the committed event even if both began with an empty queue. */
export async function restoreCensus(pool: pg.Pool, intervalMs: number, signal: AbortSignal) {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) throw new RangeError('Invalid census interval');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await lockTimeline(db);
    if (signal.aborted) {
      await db.query('ROLLBACK');
      return;
    }
    await db.query(
      `INSERT INTO events (due_at, kind, payload)
       SELECT ${calendarSql('clock_timestamp()')}, 'census_run', '{}'::jsonb
       WHERE NOT EXISTS (
         SELECT 1 FROM events WHERE kind = 'census_run' AND processed_at IS NULL
       )`,
    );
    // A previous development run may have left a much slower clock.
    await db.query(
      `UPDATE events SET due_at = ${calendarSql('statement_timestamp()')}
       WHERE kind = 'census_run' AND processed_at IS NULL
         AND due_at > ${calendarSql('statement_timestamp()')} + make_interval(secs => $1 / 1000.0)`,
      [intervalMs],
    );
    await db.query('COMMIT');
  } catch (reason) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw reason;
  } finally {
    db.release();
  }
}
