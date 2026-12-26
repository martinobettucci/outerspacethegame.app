/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
/**
 * Write commands for depot custody receipts.
 *
 * Every function runs inside a transaction already opened by the caller and
 * never ends it. Any thrown error means the caller must roll back.
 */
import type { PoolClient } from 'pg';
import { custodyClock, makerShare } from '@atg/shared';
import type { Origin } from './makers.js';

const KINDS = ['world', 'ship', 'unit', 'npc', 'article', 'card'] as const;
const PHASES = ['packing', 'sealed', 'released', 'interrupted', 'lost', 'conquered'] as const;

export type ReceiptKind = (typeof KINDS)[number];
export type ReceiptPhase = (typeof PHASES)[number];

export interface Receipt {
  readonly id: string;
  readonly universe: string;
  readonly ownerId: string;
  readonly requestId: string;
  readonly kind: ReceiptKind;
  readonly subjectId: string;
  readonly hostId: string;
  readonly label: string;
  readonly phase: ReceiptPhase;
  readonly revision: number;
  readonly orderedMs: number;
  readonly dueMs: number;
  readonly sealedMs: number | null;
  readonly unlockMs: number | null;
  readonly endedMs: number | null;
  readonly recipientId: string | null;
  readonly reason: string | null;
  readonly maker: Origin;
}

export type NewReceiptInput = Pick<
  Receipt,
  'universe' | 'ownerId' | 'requestId' | 'kind' | 'subjectId' | 'hostId' | 'label' | 'orderedMs' | 'dueMs' | 'maker'
>;

export interface NewReceiptResult {
  readonly receipt: Receipt;
  /** False when the request had already been accepted: nothing was written. */
  readonly created: boolean;
}

export type ReceiptChange =
  | { readonly phase: 'sealed'; readonly atMs: number; readonly unlockMs: number }
  | { readonly phase: 'released'; readonly atMs: number; readonly recipientId: string }
  | {
      readonly phase: 'lost' | 'interrupted' | 'conquered';
      readonly atMs: number;
      readonly reason: string;
    };

export type ReceiptErrorCode =
  /** A supplied value is malformed. */
  | 'invalid_input'
  /** This owner already used the request id for a different target. */
  | 'request_conflict'
  /** Another request already holds the subject in active custody. */
  | 'subject_active'
  /** The conflicting row vanished before it could be read; the transaction may be retried. */
  | 'concurrent_change'
  /** The receipt's current phase does not allow the requested one. */
  | 'transition_refused'
  /** The change is dated before the earliest instant allowed. */
  | 'too_early'
  /** Before unlock, only the owner may receive the subject. */
  | 'recipient_locked'
  /** The receipt no longer matches the state the caller read. */
  | 'stale_receipt'
  /** A stored row breaks the expected schema. */
  | 'corrupt_row';

export class ReceiptError extends Error {
  override readonly name = 'ReceiptError';
  readonly code: ReceiptErrorCode;
  /** The receipt at issue, when one is known. */
  readonly receiptId: string | null;

  constructor(code: ReceiptErrorCode, message: string, receiptId: string | null = null) {
    super(message);
    this.code = code;
    this.receiptId = receiptId;
  }
}

/** node-postgres returns bigint as a string unless a type parser is registered. */
type PgBigint = string | number | bigint;

type ReceiptRow = {
  id: string;
  universe: string;
  owner_id: string;
  request_id: string;
  kind: string;
  subject_id: string;
  host_id: string;
  label: string;
  phase: string;
  revision: number;
  ordered_ms: PgBigint;
  due_ms: PgBigint;
  sealed_ms: PgBigint | null;
  unlock_ms: PgBigint | null;
  ended_ms: PgBigint | null;
  recipient_id: string | null;
  reason: string | null;
  maker_state: string;
  maker_id: string | null;
  share_bp: number;
};

type TransitionValues = Pick<Receipt, 'sealedMs' | 'unlockMs' | 'endedMs' | 'recipientId' | 'reason'>;

/** For each target phase, the phases it may be reached from. */
const SOURCES: Readonly<Partial<Record<ReceiptPhase, readonly ReceiptPhase[]>>> = {
  sealed: ['packing'],
  released: ['sealed'],
  interrupted: ['packing'],
  lost: ['packing', 'sealed'],
  conquered: ['packing', 'sealed'],
};

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Without a conflict target, DO NOTHING covers both the request key and the
// active-subject index, and waits for any in-flight transaction holding either.
const INSERT_RECEIPT = `
  INSERT INTO custody_receipts
    (universe, owner_id, request_id, kind, subject_id, host_id, label, phase, ordered_ms, due_ms,
     maker_state, maker_id, share_bp)
  VALUES ($1, $2, $3, $4, $5, $6, $7, 'packing', $8, $9, $10, $11, $12)
  ON CONFLICT DO NOTHING
  RETURNING *`;

const SELECT_BY_REQUEST = `
  SELECT * FROM custody_receipts
  WHERE owner_id = $1 AND request_id = $2`;

const SELECT_ACTIVE_ID = `
  SELECT id FROM custody_receipts
  WHERE (kind = $1 OR ($1 IN ('article','card') AND kind IN ('article','card')))
    AND subject_id = $2 AND phase IN ('packing', 'sealed')`;

const LOCK_RECEIPT = `
  SELECT * FROM custody_receipts
  WHERE id = $1
  FOR UPDATE`;

const UPDATE_RECEIPT = `
  UPDATE custody_receipts
  SET phase = $8,
      revision = revision + 1,
      sealed_ms = COALESCE($9::bigint, sealed_ms),
      unlock_ms = COALESCE($10::bigint, unlock_ms),
      ended_ms = $11,
      recipient_id = $12,
      reason = $13
  WHERE id = $1
    AND universe = $2
    AND owner_id = $3
    AND kind = $4
    AND subject_id = $5
    AND phase = $6
    AND revision = $7
  RETURNING *`;

const INSERT_EVENT = `
  INSERT INTO custody_events (receipt_id, revision, phase, at_ms, reason)
  VALUES ($1, $2, $3, $4, $5)`;

/**
 * Opens a receipt in the `packing` phase, or returns the original one when the
 * owner repeats a request for the same kind, subject, host and universe.
 */
export async function newReceipt(c: PoolClient, input: NewReceiptInput): Promise<NewReceiptResult> {
  const universe = requireUuid(input.universe, 'universe');
  const ownerId = requireUuid(input.ownerId, 'ownerId');
  const requestId = requireUuid(input.requestId, 'requestId');
  const subjectId = requireUuid(input.subjectId, 'subjectId');
  const hostId = requireUuid(input.hostId, 'hostId');
  const kind = oneOf(KINDS, input.kind);
  if (kind === undefined) {
    throw new ReceiptError('invalid_input', 'kind is not a known custody kind');
  }
  const label = requireText(input.label, 'label');
  const orderedMs = requireMs(input.orderedMs, 'orderedMs');
  const dueMs = requireMs(input.dueMs, 'dueMs');
  if ((kind === 'world') !== (subjectId === hostId)) {
    throw new ReceiptError(
      'invalid_input',
      'The host must be the world itself only for a planetary receipt',
    );
  }
  if (dueMs <= orderedMs) {
    throw new ReceiptError('invalid_input', 'dueMs must follow orderedMs');
  }

  const inserted = await c.query<ReceiptRow>(INSERT_RECEIPT, [
    universe,
    ownerId,
    requestId,
    kind,
    subjectId,
    hostId,
    label,
    orderedMs,
    dueMs,
    input.maker.state,
    input.maker.makerId,
    input.maker.shareBp,
  ]);
  const insertedRow = inserted.rows[0];
  if (insertedRow !== undefined) {
    const receipt = toReceipt(insertedRow);
    await recordEvent(c, receipt, orderedMs);
    return { receipt, created: true };
  }

  // The request key is checked first: a replay also collides with its own
  // active subject and must not be reported as a duplicate.
  const previous = await c.query<ReceiptRow>(SELECT_BY_REQUEST, [ownerId, requestId]);
  const previousRow = previous.rows[0];
  if (previousRow !== undefined) {
    const receipt = toReceipt(previousRow);
    const sameTarget =
      receipt.kind === kind &&
      receipt.subjectId === subjectId &&
      receipt.hostId === hostId &&
      receipt.universe === universe;
    if (!sameTarget) {
      throw new ReceiptError(
        'request_conflict',
        `Request ${requestId} was already used for a different custody target`,
        receipt.id,
      );
    }
    return { receipt, created: false };
  }

  const active = await c.query<{ id: string }>(SELECT_ACTIVE_ID, [kind, subjectId]);
  const activeRow = active.rows[0];
  if (activeRow !== undefined) {
    throw new ReceiptError(
      'subject_active',
      `The ${kind} ${subjectId} is already in active custody`,
      activeRow.id,
    );
  }
  throw new ReceiptError(
    'concurrent_change',
    `Custody of ${kind} ${subjectId} changed during the request; retry the transaction`,
  );
}

/** Reads a receipt and holds its row lock until the caller's transaction ends. */
export async function lockReceipt(c: PoolClient, id: string): Promise<Receipt | null> {
  const result = await c.query<ReceiptRow>(LOCK_RECEIPT, [requireUuid(id, 'id')]);
  const row = result.rows[0];
  return row === undefined ? null : toReceipt(row);
}

/**
 * Applies one transition and records its event. `oldReceipt` must be an
 * unmodified value returned by this module; if the row has moved on since,
 * nothing is written and `stale_receipt` is thrown.
 */
export async function advanceReceipt(
  c: PoolClient,
  oldReceipt: Receipt,
  change: ReceiptChange,
): Promise<Receipt> {
  const values = planTransition(oldReceipt, change);
  const result = await c.query<ReceiptRow>(UPDATE_RECEIPT, [
    oldReceipt.id,
    oldReceipt.universe,
    oldReceipt.ownerId,
    oldReceipt.kind,
    oldReceipt.subjectId,
    oldReceipt.phase,
    oldReceipt.revision,
    change.phase,
    values.sealedMs,
    values.unlockMs,
    values.endedMs,
    values.recipientId,
    values.reason,
  ]);
  const row = result.rows[0];
  if (row === undefined) {
    throw new ReceiptError(
      'stale_receipt',
      `Receipt ${oldReceipt.id} is no longer ${oldReceipt.phase} at revision ${oldReceipt.revision}`,
      oldReceipt.id,
    );
  }
  const receipt = toReceipt(row);
  await recordEvent(c, receipt, change.atMs);
  return receipt;
}

/** Checks the transition rules and returns the column values it sets. */
function planTransition(receipt: Receipt, change: ReceiptChange): TransitionValues {
  if (!SOURCES[change.phase]?.includes(receipt.phase)) {
    throw new ReceiptError(
      'transition_refused',
      `Receipt ${receipt.id} cannot go from ${receipt.phase} to ${change.phase}`,
      receipt.id,
    );
  }

  const atMs = requireMs(change.atMs, 'atMs');
  const earliestMs = change.phase === 'sealed' ? receipt.dueMs : (receipt.sealedMs ?? receipt.orderedMs);
  if (atMs < earliestMs) {
    throw new ReceiptError(
      'too_early',
      `Receipt ${receipt.id} cannot become ${change.phase} at ${atMs}, before ${earliestMs}`,
      receipt.id,
    );
  }

  switch (change.phase) {
    case 'sealed': {
      const unlockMs = requireMs(change.unlockMs, 'unlockMs');
      if (atMs !== receipt.dueMs || unlockMs !== custodyClock.transferUnlock(atMs)) {
        throw new ReceiptError(
          'invalid_input',
          'A late catch-up must use the official sealing date and the real release interval',
          receipt.id,
        );
      }
      return { sealedMs: atMs, unlockMs, endedMs: null, recipientId: null, reason: null };
    }
    case 'released': {
      const recipientId = requireUuid(change.recipientId, 'recipientId');
      if (receipt.unlockMs === null) {
        throw new ReceiptError(
          'corrupt_row',
          `Sealed receipt ${receipt.id} has no unlock time`,
          receipt.id,
        );
      }
      if (recipientId !== receipt.ownerId && (receipt.kind==='world'||atMs < receipt.unlockMs)) {
        throw new ReceiptError(
          'recipient_locked',
          `Receipt ${receipt.id} can only be released to its owner before ${receipt.unlockMs}`,
          receipt.id,
        );
      }
      return { sealedMs: null, unlockMs: null, endedMs: atMs, recipientId, reason: null };
    }
    case 'lost':
    case 'interrupted':
    case 'conquered':
      return {
        sealedMs: null,
        unlockMs: null,
        endedMs: atMs,
        recipientId: null,
        reason: requireText(change.reason, 'reason'),
      };
  }
}

/** The (receipt_id, revision) key makes a second event for one revision fail. */
async function recordEvent(c: PoolClient, receipt: Receipt, atMs: number): Promise<void> {
  await c.query(INSERT_EVENT, [receipt.id, receipt.revision, receipt.phase, atMs, receipt.reason]);
}

function toReceipt(row: ReceiptRow): Receipt {
  const kind = oneOf(KINDS, row.kind);
  const phase = oneOf(PHASES, row.phase);
  const state = oneOf(makerShare.MAKER_STATES, row.maker_state);
  if (kind === undefined || phase === undefined || state === undefined) {
    throw new ReceiptError('corrupt_row', `Receipt ${row.id} has an unknown kind, phase or maker state`, row.id);
  }
  const readMs = (value: PgBigint): number => {
    const ms = Number(value);
    if (!Number.isSafeInteger(ms)) {
      throw new ReceiptError(
        'corrupt_row',
        `Receipt ${row.id} holds a time that is not a safe integer`,
        row.id,
      );
    }
    return ms;
  };
  const readOptionalMs = (value: PgBigint | null): number | null =>
    value === null ? null : readMs(value);

  return {
    id: row.id,
    universe: row.universe,
    ownerId: row.owner_id,
    requestId: row.request_id,
    kind,
    subjectId: row.subject_id,
    hostId: row.host_id,
    label: row.label,
    phase,
    revision: row.revision,
    orderedMs: readMs(row.ordered_ms),
    dueMs: readMs(row.due_ms),
    sealedMs: readOptionalMs(row.sealed_ms),
    unlockMs: readOptionalMs(row.unlock_ms),
    endedMs: readOptionalMs(row.ended_ms),
    recipientId: row.recipient_id,
    reason: row.reason,
    maker: { state, makerId: row.maker_id, shareBp: row.share_bp },
  };
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown): T | undefined {
  return allowed.find((item) => item === value);
}

/** Lowercases like PostgreSQL does, so that ids can be compared as strings. */
function requireUuid(value: string, field: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new ReceiptError('invalid_input', `${field} must be a UUID`);
  }
  return value.toLowerCase();
}

function requireText(value: string, field: string): string {
  if (typeof value === 'string' && Array.from(value).length > (field === 'label' ? 160 : 256)) {
    throw new ReceiptError('invalid_input', field + ' is too long');
  }
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ReceiptError('invalid_input', `${field} must not be blank`);
  }
  return value;
}

function requireMs(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > 8_640_000_000_000_000) {
    throw new ReceiptError('invalid_input', `${field} must be a whole number of epoch milliseconds`);
  }
  return value;
}
