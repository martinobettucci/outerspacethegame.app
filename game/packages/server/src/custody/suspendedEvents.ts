/** @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';

/**
 * Freezes and resumes exact records of a local game clock.
 *
 * Contract shared by every function in this module:
 * - the caller owns the transaction and already holds the object and event locks;
 * - the caller MUST roll that transaction back when a call rejects, whether with a
 *   ClockStorageError or with an error raised by PostgreSQL;
 * - rows travel between the two tables inside PostgreSQL only. Timestamps and payloads
 *   never pass through JavaScript, which would lose microseconds and large numbers.
 */

export type ClockStorageFailure =
  | 'invalid-argument'
  | 'duplicate-id'
  | 'missing-event'
  | 'processed-event'
  | 'due-event'
  | 'clock-reversed'
  | 'incomplete-move';

/** A refused operation. PostgreSQL errors are not wrapped, so their `code` stays usable. */
export class ClockStorageError extends Error {
  override readonly name = 'ClockStorageError';
  readonly reason: ClockStorageFailure;

  constructor(reason: ClockStorageFailure, detail: string) {
    super(`${detail} Roll back the current transaction.`);
    this.reason = reason;
  }
}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const CANONICAL_POSITIVE_INTEGER = /^[1-9][0-9]{0,18}$/;
const MAX_INT8 = 9_223_372_036_854_775_807n;

/**
 * PostgreSQL multiplies intervals in double precision, counted in microseconds. Up to this
 * instant (year 2255) every whole millisecond converts exactly.
 */
const MAX_CLOCK_MS = Math.floor(Number.MAX_SAFE_INTEGER / 1000);

/**
 * $1 receipt, $2 freeze instant in epoch milliseconds, $3 event ids.
 * The verdict gates the DELETE: one unsuitable event means that no row moves at all.
 */
function freezeStatement(successor: boolean) {
  return `
WITH located AS (
  SELECT e.id,
         e.processed_at IS NULL AS pending,
         (e.due_at > timestamptz 'epoch' + $2::bigint * interval '1 millisecond'
          ${successor ? "OR (e.due_at = timestamptz 'epoch' + $2::bigint * interval '1 millisecond' AND e.id > $4::bigint)" : ''}) AS upcoming
  FROM events AS e
  WHERE e.id = ANY($3::bigint[])
  ORDER BY e.id
  FOR UPDATE
), verdict AS (
  SELECT cardinality($3::bigint[]) - count(*)::int AS missing_count,
         (count(*) FILTER (WHERE NOT l.pending))::int AS processed_count,
         (count(*) FILTER (WHERE l.pending AND NOT l.upcoming))::int AS due_count
  FROM located AS l
), removed AS (
  DELETE FROM events AS e
  USING located AS l, verdict AS v
  WHERE e.id = l.id
    AND v.missing_count = 0
    AND v.processed_count = 0
    AND v.due_count = 0
  RETURNING e.id, e.due_at, e.created_at, e.kind, e.payload
), stored AS (
  INSERT INTO custody_paused (receipt_id, event_id, due_at, created_at, kind, payload, frozen_ms)
  SELECT $1::uuid, r.id, r.due_at, r.created_at, r.kind, r.payload, $2::bigint
  FROM removed AS r
  ORDER BY r.id
  RETURNING event_id
)
SELECT v.missing_count,
       v.processed_count,
       v.due_count,
       (SELECT count(*) FROM stored)::int AS moved_count
FROM verdict AS v`;
}

/**
 * $1 receipt, $2 restart instant in epoch milliseconds.
 * Each row is shifted by its own frozen duration, as an exact amount of elapsed time that is
 * independent of the session time zone.
 */
const RESTART_SQL = `
WITH held AS (
  SELECT p.event_id, p.frozen_ms
  FROM custody_paused AS p
  WHERE p.receipt_id = $1::uuid
  ORDER BY p.event_id
  FOR UPDATE
), verdict AS (
  SELECT count(*)::int AS held_count,
         (count(*) FILTER (WHERE h.frozen_ms > $2::bigint))::int AS reversed_count
  FROM held AS h
), released AS (
  DELETE FROM custody_paused AS p
  USING held AS h, verdict AS v
  WHERE p.event_id = h.event_id
    AND v.reversed_count = 0
  RETURNING p.event_id, p.due_at, p.created_at, p.kind, p.payload, p.frozen_ms
), restored AS (
  INSERT INTO events (id, due_at, created_at, kind, payload, processed_at)
  SELECT r.event_id,
         r.due_at + ($2::bigint - r.frozen_ms) * interval '1 millisecond',
         r.created_at,
         r.kind,
         r.payload,
         NULL::timestamptz
  FROM released AS r
  ORDER BY r.event_id
  RETURNING id
)
SELECT v.held_count,
       v.reversed_count,
       (SELECT count(*) FROM restored)::int AS moved_count
FROM verdict AS v`;

const DISCARD_SQL = `
DELETE FROM custody_paused
WHERE receipt_id = $1::uuid`;

type FreezeVerdict = {
  missing_count: number;
  processed_count: number;
  due_count: number;
  moved_count: number;
};

type RestartVerdict = {
  held_count: number;
  reversed_count: number;
  moved_count: number;
};

function assertReceiptId(receiptId: string): void {
  if (!UUID.test(receiptId)) {
    throw new ClockStorageError('invalid-argument', 'The receipt id is not a UUID.');
  }
}

function assertClockMs(atMs: number): void {
  if (!Number.isSafeInteger(atMs) || atMs < 0 || atMs > MAX_CLOCK_MS) {
    throw new ClockStorageError(
      'invalid-argument',
      `The clock instant must be a whole number of epoch milliseconds from 0 to ${MAX_CLOCK_MS}.`,
    );
  }
}

function assertEventIds(ids: readonly string[]): void {
  for (const id of ids) {
    if (!CANONICAL_POSITIVE_INTEGER.test(id) || BigInt(id) > MAX_INT8) {
      throw new ClockStorageError(
        'invalid-argument',
        `Event id ${JSON.stringify(id)} is not a canonical positive int8.`,
      );
    }
  }
  // Canonical spelling makes text equality equivalent to numeric equality.
  if (new Set(ids).size !== ids.length) {
    throw new ClockStorageError('duplicate-id', 'The selection contains the same event id twice.');
  }
}

function onlyRow<Row>(rows: readonly Row[]): Row {
  const row = rows[0];
  if (row === undefined || rows.length !== 1) {
    throw new ClockStorageError('incomplete-move', `Expected one verdict row, received ${rows.length}.`);
  }
  return row;
}

/**
 * Moves the selected events into custody and returns how many moved.
 *
 * Every event must exist, be unprocessed and be due strictly after `atMs`; otherwise the
 * call rejects without moving any of them. An empty selection returns 0 without a query.
 *
 * @param atMs local clock instant, in whole epoch milliseconds
 * @param afterId A seal currently being processed may also own the next id at this same instant.
 * @param selected distinct event ids, as canonical positive int8 strings, in any order
 */
export async function freezeScheduled(
  c: PoolClient,
  receiptId: string,
  atMs: number,
  selected: readonly string[],
  afterId?: string,
): Promise<number> {
  const ids = [...selected];
  assertReceiptId(receiptId);
  assertClockMs(atMs);
  assertEventIds(ids);
  if (ids.length === 0) return 0;

  if (afterId !== undefined) assertEventIds([afterId]);
  const result = await c.query<FreezeVerdict>(
    freezeStatement(afterId !== undefined),
    afterId === undefined ? [receiptId, atMs, ids] : [receiptId, atMs, ids, afterId],
  );
  const verdict = onlyRow(result.rows);

  if (verdict.missing_count !== 0) {
    throw new ClockStorageError(
      'missing-event',
      `${verdict.missing_count} of ${ids.length} selected events do not exist.`,
    );
  }
  if (verdict.processed_count !== 0) {
    throw new ClockStorageError(
      'processed-event',
      `${verdict.processed_count} of ${ids.length} selected events are already processed.`,
    );
  }
  if (verdict.due_count !== 0) {
    throw new ClockStorageError(
      'due-event',
      `${verdict.due_count} of ${ids.length} selected events are already due.`,
    );
  }
  if (verdict.moved_count !== ids.length) {
    throw new ClockStorageError(
      'incomplete-move',
      `Only ${verdict.moved_count} of ${ids.length} events reached custody.`,
    );
  }
  return verdict.moved_count;
}

/**
 * Moves every event held under the receipt back into the schedule and returns how many moved.
 *
 * Ids, creation dates, kinds and payloads are unchanged; each due date is delayed by the time
 * its row spent frozen. A receipt that holds nothing returns 0, so a repeated call is
 * harmless. Rejects without moving anything if `atMs` precedes the freeze of any row.
 *
 * @param atMs local clock instant, in whole epoch milliseconds
 */
export async function restartScheduled(c: PoolClient, receiptId: string, atMs: number): Promise<number> {
  assertReceiptId(receiptId);
  assertClockMs(atMs);

  const result = await c.query<RestartVerdict>(RESTART_SQL, [receiptId, atMs]);
  const verdict = onlyRow(result.rows);

  if (verdict.reversed_count !== 0) {
    throw new ClockStorageError(
      'clock-reversed',
      `The restart instant precedes the freeze of ${verdict.reversed_count} events.`,
    );
  }
  if (verdict.moved_count !== verdict.held_count) {
    throw new ClockStorageError(
      'incomplete-move',
      `Only ${verdict.moved_count} of ${verdict.held_count} events returned to the schedule.`,
    );
  }
  return verdict.moved_count;
}

/**
 * Permanently deletes every event held under the receipt and returns how many were deleted.
 * The live schedule is never touched. A receipt that holds nothing returns 0.
 */
export async function discardScheduled(c: PoolClient, receiptId: string): Promise<number> {
  assertReceiptId(receiptId);
  const result = await c.query(DISCARD_SQL, [receiptId]);
  return result.rowCount ?? 0;
}
