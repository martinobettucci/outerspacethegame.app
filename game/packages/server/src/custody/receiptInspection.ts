/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';

/**
 * Consistency read model for custody receipts.
 *
 * One read-only statement, hence one snapshot even under READ COMMITTED. The
 * caller owns the transaction. Only aggregates leave the database: no receipt,
 * owner, subject or recipient identifier, no label, no reason, no payload.
 */

export const RECEIPT_KINDS = ['world', 'ship', 'unit', 'npc', 'article', 'card'] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

export const RECEIPT_PHASES = [
  'packing',
  'sealed',
  'released',
  'interrupted',
  'lost',
  'conquered',
] as const;
export type ReceiptPhase = (typeof RECEIPT_PHASES)[number];

/**
 * Every code counts affected receipts, at most once per receipt, except
 * `orphanPendingJobs`, which counts held jobs.
 */
export const CONTRADICTION_CODES = [
  /** No event at revision 0, including receipts with no event at all. */
  'missingFirstEvent',
  /** A revision above 0 is absent below the greatest recorded revision. */
  'eventGap',
  /** Revision 0 is not `packing`, or two adjacent revisions form a forbidden transition. */
  'invalidTransition',
  /** An event is dated before the event that precedes it by revision. */
  'backwardsTime',
  /** The receipt or its `sealed` event is not dated exactly at the due time. */
  'sealNotExactlyDue',
  /** The unlock time is not exactly the seal time plus `TRANSFER_LOCK_MS`. */
  'wrongTransferDeadline',
  /** The last event and the receipt disagree; one code per compared field. */
  'lastEventPhase',
  'lastEventRevision',
  'lastEventTime',
  'lastEventReason',
  /** Jobs still held although their receipt has reached a terminal phase. */
  'orphanPendingJobs',
] as const;
export type ContradictionCode = (typeof CONTRADICTION_CODES)[number];

/** 60 real days, in integer milliseconds. */
export const TRANSFER_LOCK_MS = 5_184_000_000;

export interface ReceiptCount {
  readonly kind: ReceiptKind;
  readonly phase: ReceiptPhase;
  readonly total: number;
}

export interface HeldJobCount {
  /** Phase of the receipt that holds the jobs. */
  readonly phase: ReceiptPhase;
  readonly total: number;
}

export interface ReceiptInspection {
  /** Every kind and phase pair, zeros included, in declaration order. */
  readonly receipts: readonly ReceiptCount[];
  /** Every phase, zeros included, in declaration order. */
  readonly heldJobs: readonly HeldJobCount[];
  readonly contradictions: Readonly<Record<ContradictionCode, number>>;
  /** True when every contradiction count is zero. */
  readonly consistent: boolean;
}

/** Wire row. `total` is cast to text in SQL so that no driver parser can round it. */
export type InspectionRow = {
  section: string;
  /** Receipt kind, contradiction code, or null for held jobs. */
  name: string | null;
  phase: string | null;
  total: string;
};

/*
 * Design notes for the statement below:
 * - `scoped` is the only CTE that reads receipts; events and held jobs are
 *   reached through it, so rows of another universe can never be counted.
 * - Transitions are judged between adjacent revisions only. Across a gap the
 *   real sequence is unknown, and the gap is already reported.
 * - A receipt without any event is reported once, as a missing first event.
 * - All time arithmetic stays in bigint inside PostgreSQL.
 */
const INSPECTION_SQL = `
WITH scoped AS (
  SELECT
    r.id,
    r.kind,
    r.phase,
    r.revision,
    r.due_ms,
    r.sealed_ms,
    r.unlock_ms,
    r.reason,
    CASE r.phase
      WHEN 'packing' THEN r.ordered_ms
      WHEN 'sealed' THEN r.sealed_ms
      ELSE r.ended_ms
    END AS phase_ms
  FROM custody_receipts r
  WHERE r.universe = $1::uuid
),
history AS (
  SELECT
    e.receipt_id,
    e.revision,
    e.phase,
    e.at_ms,
    e.reason,
    s.due_ms,
    lag(e.revision) OVER by_revision AS previous_revision,
    lag(e.phase) OVER by_revision AS previous_phase,
    lag(e.at_ms) OVER by_revision AS previous_ms,
    lead(e.revision) OVER by_revision IS NULL AS is_last
  FROM custody_events e
  JOIN scoped s ON s.id = e.receipt_id
  WINDOW by_revision AS (PARTITION BY e.receipt_id ORDER BY e.revision)
),
history_facts AS (
  SELECT
    h.receipt_id,
    bool_or(h.revision = 0) AS has_first,
    bool_or(h.revision > COALESCE(h.previous_revision, 0) + 1) AS has_gap,
    bool_or(
      (h.revision = 0 AND h.phase <> 'packing')
      OR (
        h.revision = h.previous_revision + 1
        AND (h.previous_phase, h.phase) NOT IN (
          ('packing', 'sealed'),
          ('packing', 'interrupted'),
          ('packing', 'lost'),
          ('packing', 'conquered'),
          ('sealed', 'released'),
          ('sealed', 'lost'),
          ('sealed', 'conquered')
        )
      )
    ) AS has_invalid_transition,
    bool_or(h.at_ms < h.previous_ms) AS has_backwards_time,
    bool_or(h.phase = 'sealed' AND h.at_ms <> h.due_ms) AS has_misdated_seal
  FROM history h
  GROUP BY h.receipt_id
),
checks AS (
  SELECT
    f.has_first IS NOT TRUE AS missing_first_event,
    f.has_gap IS TRUE AS event_gap,
    f.has_invalid_transition IS TRUE AS invalid_transition,
    f.has_backwards_time IS TRUE AS backwards_time,
    (
      f.has_misdated_seal IS TRUE
      OR (s.sealed_ms IS NOT NULL AND s.sealed_ms <> s.due_ms)
      OR (s.sealed_ms IS NULL AND s.phase IN ('sealed', 'released'))
    ) AS seal_not_exactly_due,
    s.unlock_ms IS DISTINCT FROM s.sealed_ms + $2::bigint AS wrong_transfer_deadline,
    (l.receipt_id IS NOT NULL AND l.phase <> s.phase) AS last_event_phase,
    (l.receipt_id IS NOT NULL AND l.revision <> s.revision) AS last_event_revision,
    (l.receipt_id IS NOT NULL AND l.at_ms IS DISTINCT FROM s.phase_ms) AS last_event_time,
    (l.receipt_id IS NOT NULL AND l.reason IS DISTINCT FROM s.reason) AS last_event_reason
  FROM scoped s
  LEFT JOIN history_facts f ON f.receipt_id = s.id
  LEFT JOIN history l ON l.receipt_id = s.id AND l.is_last
),
check_totals AS (
  SELECT
    count(*) FILTER (WHERE c.missing_first_event) AS missing_first_event,
    count(*) FILTER (WHERE c.event_gap) AS event_gap,
    count(*) FILTER (WHERE c.invalid_transition) AS invalid_transition,
    count(*) FILTER (WHERE c.backwards_time) AS backwards_time,
    count(*) FILTER (WHERE c.seal_not_exactly_due) AS seal_not_exactly_due,
    count(*) FILTER (WHERE c.wrong_transfer_deadline) AS wrong_transfer_deadline,
    count(*) FILTER (WHERE c.last_event_phase) AS last_event_phase,
    count(*) FILTER (WHERE c.last_event_revision) AS last_event_revision,
    count(*) FILTER (WHERE c.last_event_time) AS last_event_time,
    count(*) FILTER (WHERE c.last_event_reason) AS last_event_reason
  FROM checks c
),
held AS (
  SELECT s.phase, count(*) AS total
  FROM custody_paused p
  JOIN scoped s ON s.id = p.receipt_id
  GROUP BY s.phase
)
SELECT
  'receipts'::text AS section,
  s.kind AS name,
  s.phase AS phase,
  count(*)::text AS total
FROM scoped s
GROUP BY s.kind, s.phase
UNION ALL
SELECT 'heldJobs'::text, NULL::text, h.phase, h.total::text
FROM held h
UNION ALL
SELECT 'contradictions'::text, v.code, NULL::text, v.total::text
FROM check_totals t
CROSS JOIN LATERAL (
  VALUES
    ('missingFirstEvent'::text, t.missing_first_event),
    ('eventGap', t.event_gap),
    ('invalidTransition', t.invalid_transition),
    ('backwardsTime', t.backwards_time),
    ('sealNotExactlyDue', t.seal_not_exactly_due),
    ('wrongTransferDeadline', t.wrong_transfer_deadline),
    ('lastEventPhase', t.last_event_phase),
    ('lastEventRevision', t.last_event_revision),
    ('lastEventTime', t.last_event_time),
    ('lastEventReason', t.last_event_reason),
    (
      'orphanPendingJobs',
      (
        SELECT count(*)
        FROM custody_paused p
        JOIN scoped s ON s.id = p.receipt_id
        WHERE s.phase IN ('released', 'interrupted', 'lost', 'conquered')
      )
    )
) AS v(code, total)
`;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COUNT_PATTERN = /^\d+$/;

function isMember<T extends string>(values: readonly T[], value: string | null): value is T {
  return (values as readonly (string | null)[]).includes(value);
}

function parseCount(raw: string): number {
  if (!COUNT_PATTERN.test(raw)) {
    throw new Error('Receipt inspection: a count is not a non-negative integer');
  }
  const exact = BigInt(raw);
  if (exact > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Receipt inspection: a count exceeds the safe integer range');
  }
  return Number(exact);
}

function recordOnce(counts: Map<string, number>, key: string, total: number): void {
  if (counts.has(key)) {
    throw new Error('Receipt inspection: the same count was returned twice');
  }
  counts.set(key, total);
}

function receiptKey(kind: ReceiptKind, phase: ReceiptPhase): string {
  return `${kind}/${phase}`;
}

/**
 * Pure mapping from wire rows to the public result.
 *
 * Absent receipt and job groups mean zero, as GROUP BY omits empty groups.
 * An absent contradiction code means the statement and this module have
 * drifted apart, so it throws instead of reporting a reassuring zero.
 */
export function mapInspectionRows(rows: readonly InspectionRow[]): ReceiptInspection {
  const receiptTotals = new Map<string, number>();
  const heldTotals = new Map<string, number>();
  const contradictionTotals = new Map<string, number>();

  for (const row of rows) {
    const total = parseCount(row.total);
    switch (row.section) {
      case 'receipts':
        if (!isMember(RECEIPT_KINDS, row.name) || !isMember(RECEIPT_PHASES, row.phase)) {
          throw new Error('Receipt inspection: unknown receipt kind or phase');
        }
        recordOnce(receiptTotals, receiptKey(row.name, row.phase), total);
        break;
      case 'heldJobs':
        if (row.name !== null || !isMember(RECEIPT_PHASES, row.phase)) {
          throw new Error('Receipt inspection: malformed held job count');
        }
        recordOnce(heldTotals, row.phase, total);
        break;
      case 'contradictions':
        if (!isMember(CONTRADICTION_CODES, row.name) || row.phase !== null) {
          throw new Error('Receipt inspection: malformed contradiction count');
        }
        recordOnce(contradictionTotals, row.name, total);
        break;
      default:
        throw new Error('Receipt inspection: unknown section');
    }
  }

  const contradictionEntries = CONTRADICTION_CODES.map((code): [ContradictionCode, number] => {
    const total = contradictionTotals.get(code);
    if (total === undefined) {
      throw new Error(`Receipt inspection: no count returned for ${code}`);
    }
    return [code, total];
  });

  return {
    receipts: RECEIPT_KINDS.flatMap((kind) =>
      RECEIPT_PHASES.map((phase) => ({
        kind,
        phase,
        total: receiptTotals.get(receiptKey(kind, phase)) ?? 0,
      })),
    ),
    heldJobs: RECEIPT_PHASES.map((phase) => ({ phase, total: heldTotals.get(phase) ?? 0 })),
    contradictions: Object.fromEntries(contradictionEntries) as Record<ContradictionCode, number>,
    consistent: contradictionEntries.every(([, total]) => total === 0),
  };
}

/**
 * Inspects every custody receipt of one universe inside the caller's transaction.
 *
 * The identifier is checked before querying because a failed uuid cast would
 * abort the transaction that the caller owns.
 */
export async function inspectReceipts(c: PoolClient, universe: string): Promise<ReceiptInspection> {
  if (!UUID_PATTERN.test(universe)) {
    throw new TypeError('Receipt inspection: universe must be a UUID');
  }
  const result = await c.query<InspectionRow>(INSPECTION_SQL, [universe, String(TRANSFER_LOCK_MS)]);
  return mapInspectionRows(result.rows);
}
