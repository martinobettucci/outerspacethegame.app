/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { makerShare } from '@atg/shared';

/**
 * Private, read-only history of custody receipts.
 *
 * Every query is scoped by owner AND universe. Neither function opens, commits
 * or rolls back a transaction: the caller owns it.
 */

const RECEIPT_KINDS = ['world', 'ship', 'unit', 'npc', 'article', 'card'] as const;
const OPEN_PHASES = ['packing', 'sealed'] as const;
const CLOSED_PHASES = ['released', 'interrupted', 'lost', 'conquered'] as const;
const RECEIPT_PHASES = [...OPEN_PHASES, ...CLOSED_PHASES] as const;

export type ReceiptKind = (typeof RECEIPT_KINDS)[number];
export type OpenReceiptPhase = (typeof OPEN_PHASES)[number];
export type ReceiptPhase = (typeof RECEIPT_PHASES)[number];

export const DEFAULT_RECEIPT_LIMIT = 24;
export const MAX_RECEIPT_LIMIT = 64;

export interface ReceiptListOptions {
  /** Zero-based page number. Defaults to 0. */
  readonly page?: number | undefined;
  /** Receipts per page, from 1 to 64. Defaults to 24. */
  readonly limit?: number | undefined;
  /** `true`: packing or sealed only. `false`: ended only. Omitted: both. */
  readonly active?: boolean | undefined;
}

export interface ReceiptEvent {
  revision: number;
  phase: ReceiptPhase;
  atMs: number;
  reason: string | null;
}

export interface ReceiptEntry {
  id: string;
  kind: ReceiptKind;
  subjectId: string;
  hostId: string;
  label: string;
  phase: ReceiptPhase;
  revision: number;
  orderedMs: number;
  dueMs: number;
  sealedMs: number | null;
  unlockMs: number | null;
  endedMs: number | null;
  recipientId: string | null;
  reason: string | null;
  /** Written with the order, never read again from the article. */
  maker: makerShare.MakerTerms;
  /** The same owner opened a later receipt for this subject: this one is void. */
  superseded: boolean;
  /** Complete timeline, in ascending revision order. */
  events: ReceiptEvent[];
}

export interface ReceiptPage {
  page: number;
  /** Receipts matching the filter across all pages. */
  total: number;
  entries: ReceiptEntry[];
}

export interface OpenReceipt {
  id: string;
  kind: ReceiptKind;
  subjectId: string;
  hostId: string;
  phase: OpenReceiptPhase;
  revision: number;
  dueMs: number;
  sealedMs: number | null;
  unlockMs: number | null;
}

/**
 * Stored data breaks the custody contract. This is a server fault, never a
 * player mistake: log it, but do not forward its message to a client.
 */
export class CorruptReceiptHistoryError extends Error {
  override readonly name = 'CorruptReceiptHistoryError';
  readonly receiptId: string | null;

  constructor(receiptId: string | null, detail: string) {
    super(`Corrupt custody history (receipt ${receiptId ?? 'unknown'}): ${detail}`);
    this.receiptId = receiptId;
  }
}

/*
 * `counted` always yields exactly one row, so the total survives a page past
 * the end. LIMIT applies to receipts before the timeline multiplies the rows.
 * Bigints leave as text; sorting uses the qualified, still numeric, columns.
 */
const RECEIPT_PAGE_SQL = `
WITH scoped AS (
  SELECT r.id, r.kind, r.subject_id, r.host_id, r.label, r.phase, r.revision,
         r.ordered_ms, r.due_ms, r.sealed_ms, r.unlock_ms, r.ended_ms,
         r.recipient_id, r.reason, r.maker_state, r.maker_id, r.share_bp
  FROM custody_receipts r
  WHERE r.owner_id = $1::uuid
    AND r.universe = $2::uuid
    AND ($3::boolean IS NULL OR (r.phase IN ('packing', 'sealed')) = $3::boolean)
), counted AS (
  SELECT count(*)::text AS total
  FROM scoped
), paged AS (
  SELECT s.id, s.kind, s.subject_id, s.host_id, s.label, s.phase, s.revision,
         s.ordered_ms, s.due_ms, s.sealed_ms, s.unlock_ms, s.ended_ms,
         s.recipient_id, s.reason, s.maker_state, s.share_bp,
         (SELECT m.display_name FROM players m WHERE m.id = s.maker_id) AS maker_name,
         COALESCE(s.maker_id = $1::uuid, false) AS maker_own,
         EXISTS (SELECT 1 FROM custody_receipts l
                 WHERE l.owner_id = $1::uuid AND l.universe = $2::uuid AND l.id <> s.id
                   AND l.subject_id = s.subject_id AND l.ordered_ms >= s.ended_ms) AS superseded
  FROM scoped s
  ORDER BY s.ordered_ms DESC, s.id DESC
  LIMIT $4::integer OFFSET $5::bigint
)
SELECT n.total,
       p.id, p.kind, p.subject_id, p.host_id, p.label, p.phase, p.revision,
       p.ordered_ms::text AS ordered_ms,
       p.due_ms::text AS due_ms,
       p.sealed_ms::text AS sealed_ms,
       p.unlock_ms::text AS unlock_ms,
       p.ended_ms::text AS ended_ms,
       p.recipient_id, p.reason,
       p.maker_state, p.maker_name, p.maker_own, p.share_bp, p.superseded,
       e.revision AS event_revision,
       e.phase AS event_phase,
       e.at_ms::text AS event_at_ms,
       e.reason AS event_reason
FROM counted n
LEFT JOIN paged p ON TRUE
LEFT JOIN custody_events e ON e.receipt_id = p.id
ORDER BY p.ordered_ms DESC, p.id DESC, e.revision ASC
`;

const OPEN_RECEIPTS_SQL = `
SELECT r.id, r.kind, r.subject_id, r.host_id, r.phase, r.revision,
       r.due_ms::text AS due_ms,
       r.sealed_ms::text AS sealed_ms,
       r.unlock_ms::text AS unlock_ms
FROM custody_receipts r
WHERE r.owner_id = $1::uuid
  AND r.universe = $2::uuid
  AND r.phase IN ('packing', 'sealed')
ORDER BY r.due_ms ASC, r.id ASC
`;

/**
 * One page of the owner's receipts, newest order first, with full timelines.
 *
 * Counts, receipts and events come from a single statement and therefore from
 * a single snapshot, even under READ COMMITTED.
 *
 * @throws {TypeError} malformed identifier or non-boolean `active`.
 * @throws {RangeError} `page` or `limit` out of bounds.
 * @throws {CorruptReceiptHistoryError} stored data breaks the contract.
 */
export async function readReceipts(
  c: PoolClient,
  ownerId: string,
  universe: string,
  options: ReceiptListOptions = {},
): Promise<ReceiptPage> {
  assertScope(ownerId, universe);
  const { page = 0, limit = DEFAULT_RECEIPT_LIMIT, active } = options;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_RECEIPT_LIMIT) {
    throw new RangeError(`limit must be an integer from 1 to ${MAX_RECEIPT_LIMIT}`);
  }
  const offset = page * limit;
  if (!Number.isSafeInteger(page) || page < 0 || !Number.isSafeInteger(offset)) {
    throw new RangeError('page must be a non-negative integer within the addressable range');
  }
  if (active !== undefined && typeof active !== 'boolean') {
    throw new TypeError('active must be a boolean when provided');
  }

  const { rows } = await c.query<RawRow>(RECEIPT_PAGE_SQL, [
    ownerId,
    universe,
    active ?? null,
    limit,
    offset,
  ]);
  const first = rows[0];
  if (first === undefined) {
    throw new CorruptReceiptHistoryError(null, 'the total row is missing');
  }

  return { page, total: bigintField(first, 'total', null), entries: groupEntries(rows) };
}

/**
 * Every packing or sealed receipt of the owner in this universe, soonest due
 * first. Unpaginated on purpose: a missing row would hide a command lock.
 *
 * @throws {TypeError} malformed identifier.
 * @throws {CorruptReceiptHistoryError} stored data breaks the contract.
 */
export async function readOpenReceipts(
  c: PoolClient,
  ownerId: string,
  universe: string,
): Promise<OpenReceipt[]> {
  assertScope(ownerId, universe);
  const { rows } = await c.query<RawRow>(OPEN_RECEIPTS_SQL, [ownerId, universe]);
  return rows.map((row) => {
    const id = uuidField(row, 'id', null);
    const phase = memberField(row, 'phase', id, OPEN_PHASES);
    const sealedMs = nullableBigintField(row, 'sealed_ms', id);
    assertSealTime(id, phase, sealedMs);
    return {
      id,
      kind: memberField(row, 'kind', id, RECEIPT_KINDS),
      subjectId: uuidField(row, 'subject_id', id),
      hostId: uuidField(row, 'host_id', id),
      phase,
      revision: revisionField(row, 'revision', id),
      dueMs: bigintField(row, 'due_ms', id),
      sealedMs,
      unlockMs: nullableBigintField(row, 'unlock_ms', id),
    };
  });
}

// --- Assembly ---------------------------------------------------------------

type RawRow = Record<string, unknown>;

/** Folds the ordered receipt/event rows back into one entry per receipt. */
function groupEntries(rows: readonly RawRow[]): ReceiptEntry[] {
  const entries: ReceiptEntry[] = [];
  let current: ReceiptEntry | undefined;
  for (const row of rows) {
    // Only the lone total row of an empty page has no receipt.
    if (row['id'] === null && rows.length === 1) return [];
    const id = uuidField(row, 'id', null);
    if (current === undefined || current.id !== id) {
      current = parseReceipt(row, id);
      entries.push(current);
    }
    if (row['event_revision'] !== null) current.events.push(parseEvent(row, id));
  }
  for (const entry of entries) assertTimeline(entry);
  return entries;
}

function parseReceipt(row: RawRow, id: string): ReceiptEntry {
  const phase = memberField(row, 'phase', id, RECEIPT_PHASES);
  const sealedMs = nullableBigintField(row, 'sealed_ms', id);
  const endedMs = nullableBigintField(row, 'ended_ms', id);
  assertSealTime(id, phase, sealedMs);
  if (isClosed(phase) !== (endedMs !== null)) {
    throw new CorruptReceiptHistoryError(id, 'ended_ms does not agree with phase');
  }
  return {
    id,
    kind: memberField(row, 'kind', id, RECEIPT_KINDS),
    subjectId: uuidField(row, 'subject_id', id),
    hostId: uuidField(row, 'host_id', id),
    label: textField(row, 'label', id),
    phase,
    revision: revisionField(row, 'revision', id),
    orderedMs: bigintField(row, 'ordered_ms', id),
    dueMs: bigintField(row, 'due_ms', id),
    sealedMs,
    unlockMs: nullableBigintField(row, 'unlock_ms', id),
    endedMs,
    recipientId: row['recipient_id'] === null ? null : uuidField(row, 'recipient_id', id),
    reason: nullableTextField(row, 'reason', id),
    maker: {
      state: memberField(row, 'maker_state', id, makerShare.MAKER_STATES),
      name: nullableTextField(row, 'maker_name', id),
      own: row['maker_own'] === true,
      shareBp: revisionField(row, 'share_bp', id),
    },
    superseded: row['superseded'] === true,
    events: [],
  };
}

function parseEvent(row: RawRow, receiptId: string): ReceiptEvent {
  return {
    revision: revisionField(row, 'event_revision', receiptId),
    phase: memberField(row, 'event_phase', receiptId, RECEIPT_PHASES),
    atMs: bigintField(row, 'event_at_ms', receiptId),
    reason: nullableTextField(row, 'event_reason', receiptId),
  };
}

/**
 * The timeline must hold one event per revision from 0 to the receipt's own,
 * start in packing, end nowhere but on its last event, and agree with the
 * receipt's phase. Timestamps are not compared: revision alone defines order.
 */
function assertTimeline({ id, phase, revision, events }: ReceiptEntry): void {
  if (events.length !== revision + 1) {
    throw new CorruptReceiptHistoryError(id, 'the timeline does not cover every revision');
  }
  events.forEach((event, index) => {
    if (event.revision !== index) {
      throw new CorruptReceiptHistoryError(id, 'timeline revisions are not consecutive');
    }
    if (index === 0 && event.phase !== 'packing') {
      throw new CorruptReceiptHistoryError(id, 'the timeline does not start in packing');
    }
    if (index < revision && isClosed(event.phase)) {
      throw new CorruptReceiptHistoryError(id, 'the timeline continues after its end');
    }
  });
  if (events.at(-1)?.phase !== phase) {
    throw new CorruptReceiptHistoryError(id, 'the last event does not match the receipt phase');
  }
}

function assertSealTime(id: string, phase: ReceiptPhase, sealedMs: number | null): void {
  if (phase === 'sealed' && sealedMs === null) {
    throw new CorruptReceiptHistoryError(id, 'a sealed receipt has no sealed_ms');
  }
}

function isClosed(phase: ReceiptPhase): boolean {
  return CLOSED_PHASES.some((closed) => closed === phase);
}

// --- Boundary validation ----------------------------------------------------

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const UNSIGNED_INTEGER = /^(?:0|[1-9][0-9]*)$/;

/** Checked before querying: a failed cast would abort the caller's transaction. */
function assertScope(ownerId: string, universe: string): void {
  if (!isUuid(ownerId)) throw new TypeError('ownerId must be a UUID');
  if (!isUuid(universe)) throw new TypeError('universe must be a UUID');
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

function uuidField(row: RawRow, column: string, receiptId: string | null): string {
  const value = row[column];
  if (!isUuid(value)) throw new CorruptReceiptHistoryError(receiptId, `${column} is not a UUID`);
  return value;
}

function textField(row: RawRow, column: string, receiptId: string): string {
  const value = row[column];
  if (typeof value !== 'string') {
    throw new CorruptReceiptHistoryError(receiptId, `${column} is not text`);
  }
  return value;
}

function nullableTextField(row: RawRow, column: string, receiptId: string): string | null {
  return row[column] === null ? null : textField(row, column, receiptId);
}

function memberField<T extends string>(
  row: RawRow,
  column: string,
  receiptId: string,
  allowed: readonly T[],
): T {
  const found = allowed.find((candidate) => candidate === row[column]);
  if (found === undefined) {
    throw new CorruptReceiptHistoryError(receiptId, `${column} is not a known value`);
  }
  return found;
}

/** `revision` is a 32-bit integer column, which pg already reads as a number. */
function revisionField(row: RawRow, column: string, receiptId: string): number {
  const value = row[column];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new CorruptReceiptHistoryError(receiptId, `${column} is not a valid revision`);
  }
  return value;
}

/** Converts bigint text only when the resulting number is exact. */
function bigintField(row: RawRow, column: string, receiptId: string | null): number {
  const value = row[column];
  if (typeof value === 'string' && UNSIGNED_INTEGER.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  throw new CorruptReceiptHistoryError(receiptId, `${column} is not an exact non-negative integer`);
}

function nullableBigintField(row: RawRow, column: string, receiptId: string): number | null {
  return row[column] === null ? null : bigintField(row, column, receiptId);
}
