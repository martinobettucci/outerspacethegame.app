/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
/**
 * Audit of a colony suspension: every delayed task that was outstanding at the
 * freeze must be archived untouched, then restored with its due instant moved by
 * exactly the length of the stop. Pure and deterministic: no clock, no IO, and
 * the inputs are never written to. The time model is described in Timing.md.
 */

export interface DelayedTask {
  /** Canonical decimal form of a non-negative signed 64-bit integer. */
  readonly id: string;
  readonly kind: string;
  readonly entity: string;
  readonly createdMs: number;
  readonly dueMs: number;
}

export type SuspensionList = 'active' | 'archived' | 'restored';

export type SuspensionIssueCode =
  | 'invalid-freeze'
  | 'invalid-wake'
  | 'wake-before-freeze'
  | 'invalid-live-kinds'
  | 'invalid-list'
  | 'malformed-row'
  | 'duplicate-id'
  | 'created-after-freeze'
  | 'due-not-future'
  | 'not-archived'
  | 'not-restored'
  | 'unknown-row'
  | 'live-archived'
  | 'kind-changed'
  | 'entity-changed'
  | 'created-changed'
  | 'due-changed'
  | 'wrong-shift'
  | 'equal-due-order';

export interface SuspensionIssue {
  readonly code: SuspensionIssueCode;
  /** List that `row` points into; null when the issue concerns no list. */
  readonly list: SuspensionList | null;
  /** Zero-based position in `list`; a missing task points at its active row. */
  readonly row: number | null;
  /** Plain sentence that never quotes an id, an entity or any other row value. */
  readonly reason: string;
}

export interface RemainingKind {
  readonly kind: string;
  readonly count: number;
  readonly totalMs: bigint;
}

/** Work left at the freeze, which a correct wake hands back unchanged. */
export interface RemainingWork {
  /** A bigint because a sum of safe integers can leave the safe range. */
  readonly totalMs: bigint;
  readonly soonestMs: number | null;
  readonly latestMs: number | null;
  /** Sorted by kind, in UTF-16 code unit order. */
  readonly byKind: readonly RemainingKind[];
}

export interface SuspensionAudit {
  readonly ok: boolean;
  readonly issues: readonly SuspensionIssue[];
  /** Distinct well-formed active tasks that had to be paused. */
  readonly expected: number;
  /** Expected tasks whose identity was found in the archive. */
  readonly archived: number;
  /** Expected tasks whose identity was found after the wake. */
  readonly restored: number;
  /** Active tasks left alone because their kind is live. */
  readonly live: number;
  readonly deferredMs: number;
  readonly remaining: RemainingWork;
}

interface Entry {
  readonly row: number;
  readonly task: DelayedTask;
}

interface Table {
  /** First well-formed row of each identity, in input order. */
  readonly rows: ReadonlyMap<string, Entry>;
  /** Identities still readable on malformed rows, so they are not also "missing". */
  readonly damaged: ReadonlySet<string>;
}

type Report = (
  code: SuspensionIssueCode,
  list?: SuspensionList | null,
  row?: number | null,
  detail?: string,
) => void;

const REASONS: Readonly<Record<SuspensionIssueCode, string>> = {
  'invalid-freeze': 'The freeze instant is not a non-negative safe integer.',
  'invalid-wake': 'The wake instant is not a non-negative safe integer.',
  'wake-before-freeze': 'The wake instant precedes the freeze instant.',
  'invalid-live-kinds': 'The live kinds are not a set of non-blank strings.',
  'invalid-list': 'The list is not an array.',
  'malformed-row': 'The row is malformed.',
  'duplicate-id': 'The identity already appears earlier in this list.',
  'created-after-freeze': 'The task was created after the freeze.',
  'due-not-future': 'The due instant is not strictly in the future.',
  'not-archived': 'The paused task is missing from the archive.',
  'not-restored': 'The paused task is missing after the wake.',
  'unknown-row': 'The row matches no task paused at the freeze.',
  'live-archived': 'A live task was archived although it must keep running.',
  'kind-changed': 'The kind differs from the active task.',
  'entity-changed': 'The entity differs from the active task.',
  'created-changed': 'The creation instant differs from the active task.',
  'due-changed': 'The archived due instant differs from the active task.',
  'wrong-shift': 'The due instant did not move by exactly the suspended duration.',
  'equal-due-order': 'Tasks due together are not in ascending numeric identity order.',
};

const CANONICAL_ID = /^(?:0|[1-9][0-9]{0,18})$/;
const MAX_ID = 9_223_372_036_854_775_807n;

function isTaskId(value: unknown): value is string {
  // The pattern bounds the length before BigInt parses anything.
  return typeof value === 'string' && CANONICAL_ID.test(value) && BigInt(value) <= MAX_ID;
}

function isLabel(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isInstant(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isKindSet(value: unknown): value is ReadonlySet<string> {
  if (!(value instanceof Set)) return false;
  for (const kind of value) {
    if (!isLabel(kind)) return false;
  }
  return true;
}

function readTable(list: SuspensionList, source: readonly unknown[], report: Report): Table {
  const rows = new Map<string, Entry>();
  const damaged = new Set<string>();

  // An indexed loop also visits the holes of a sparse array.
  for (let row = 0; row < source.length; row += 1) {
    const value = source[row];
    if (typeof value !== 'object' || value === null) {
      report('malformed-row', list, row, 'It is not a record.');
      continue;
    }

    const { id, kind, entity, createdMs, dueMs } = value as Partial<Record<keyof DelayedTask, unknown>>;
    if (isTaskId(id) && isLabel(kind) && isLabel(entity) && isInstant(createdMs) && isInstant(dueMs)) {
      if (rows.has(id) || damaged.has(id)) report('duplicate-id', list, row);
      else rows.set(id, { row, task: { id, kind, entity, createdMs, dueMs } });
      continue;
    }

    const invalid: string[] = [];
    if (isTaskId(id)) damaged.add(id);
    else invalid.push('id');
    if (!isLabel(kind)) invalid.push('kind');
    if (!isLabel(entity)) invalid.push('entity');
    if (!isInstant(createdMs)) invalid.push('createdMs');
    if (!isInstant(dueMs)) invalid.push('dueMs');
    report('malformed-row', list, row, `Invalid fields: ${invalid.join(', ')}.`);
  }

  return { rows, damaged };
}

function measureRemaining(frozenAtMs: number, paused: ReadonlyMap<string, Entry>): RemainingWork {
  const kinds = new Map<string, { count: number; totalMs: bigint }>();
  let totalMs = 0n;
  let soonestMs: number | null = null;
  let latestMs: number | null = null;

  for (const { task } of paused.values()) {
    // An overdue task is reported elsewhere and has no work left to defer.
    const leftMs = Math.max(0, task.dueMs - frozenAtMs);
    const kind = kinds.get(task.kind) ?? { count: 0, totalMs: 0n };
    kind.count += 1;
    kind.totalMs += BigInt(leftMs);
    kinds.set(task.kind, kind);
    totalMs += BigInt(leftMs);
    soonestMs = soonestMs === null ? leftMs : Math.min(soonestMs, leftMs);
    latestMs = latestMs === null ? leftMs : Math.max(latestMs, leftMs);
  }

  const byKind = [...kinds]
    .map(([kind, { count, totalMs: kindMs }]) => ({ kind, count, totalMs: kindMs }))
    .sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  return { totalMs, soonestMs, latestMs, byKind };
}

/**
 * Compares the queue before a freeze, its archive and the queue just after the wake.
 *
 * Data problems never throw: they are returned as issues. When an instant, a list
 * or the live kinds are unusable, no row is examined and every count is zero.
 *
 * `active` and `archived` may come in any order. In `restored`, tasks sharing a due
 * instant must appear in ascending numeric id order; no order is imposed between
 * different due instants.
 */
export function auditSuspension(
  frozenAtMs: number,
  active: readonly DelayedTask[],
  archived: readonly DelayedTask[],
  wakeMs: number,
  restored: readonly DelayedTask[],
  liveKinds: ReadonlySet<string>,
): SuspensionAudit {
  const issues: SuspensionIssue[] = [];
  const report: Report = (code, list = null, row = null, detail) => {
    const reason = detail === undefined ? REASONS[code] : `${REASONS[code]} ${detail}`;
    issues.push({ code, list, row, reason });
  };

  const freezeValid = isInstant(frozenAtMs);
  const wakeValid = isInstant(wakeMs);
  if (!freezeValid) report('invalid-freeze');
  if (!wakeValid) report('invalid-wake');
  if (freezeValid && wakeValid && wakeMs < frozenAtMs) report('wake-before-freeze');
  if (!isKindSet(liveKinds)) report('invalid-live-kinds');
  if (!Array.isArray(active)) report('invalid-list', 'active');
  if (!Array.isArray(archived)) report('invalid-list', 'archived');
  if (!Array.isArray(restored)) report('invalid-list', 'restored');
  if (issues.length > 0) {
    return {
      ok: false,
      issues,
      expected: 0,
      archived: 0,
      restored: 0,
      live: 0,
      deferredMs: 0,
      remaining: { totalMs: 0n, soonestMs: null, latestMs: null, byKind: [] },
    };
  }

  const deferredMs = wakeMs - frozenAtMs;
  const before = readTable('active', active, report);
  const archive = readTable('archived', archived, report);
  const after = readTable('restored', restored, report);

  const paused = new Map<string, Entry>();
  for (const [id, entry] of before.rows) {
    const { row, task } = entry;
    if (liveKinds.has(task.kind)) continue;
    paused.set(id, entry);
    if (task.createdMs > frozenAtMs) report('created-after-freeze', 'active', row);
    if (task.dueMs <= frozenAtMs) report('due-not-future', 'active', row);
  }

  const compare = (list: 'archived' | 'restored', table: Table, shiftMs: number): number => {
    let matched = 0;
    for (const [id, { row, task }] of table.rows) {
      const source = paused.get(id)?.task;
      if (source === undefined) {
        // Its active row is malformed, so there is nothing reliable to compare with.
        if (before.damaged.has(id)) continue;
        const isLive = liveKinds.has(task.kind);
        if (list === 'archived' && (isLive || before.rows.has(id))) {
          report('live-archived', list, row);
        } else if (!isLive) {
          report('unknown-row', list, row);
        }
        continue;
      }

      matched += 1;
      if (task.kind !== source.kind) report('kind-changed', list, row);
      if (task.entity !== source.entity) report('entity-changed', list, row);
      if (task.createdMs !== source.createdMs) report('created-changed', list, row);
      // Subtracting stays exact where source.dueMs + shiftMs could be rounded.
      if (task.dueMs - source.dueMs !== shiftMs) {
        report(list === 'archived' ? 'due-changed' : 'wrong-shift', list, row);
      }
    }

    for (const [id, { row }] of paused) {
      if (table.rows.has(id) || table.damaged.has(id)) continue;
      report(list === 'archived' ? 'not-archived' : 'not-restored', 'active', row);
    }
    return matched;
  };

  const archivedCount = compare('archived', archive, 0);
  const restoredCount = compare('restored', after, deferredMs);

  const highestIdAtDue = new Map<number, bigint>();
  for (const [id, { row, task }] of after.rows) {
    if (!paused.has(id)) continue;
    if (task.dueMs <= wakeMs) report('due-not-future', 'restored', row);
    const numericId = BigInt(id);
    const highest = highestIdAtDue.get(task.dueMs);
    if (highest !== undefined && numericId < highest) report('equal-due-order', 'restored', row);
    else highestIdAtDue.set(task.dueMs, numericId);
  }

  return {
    ok: issues.length === 0,
    issues,
    expected: paused.size,
    archived: archivedCount,
    restored: restoredCount,
    live: before.rows.size - paused.size,
    deferredMs,
    remaining: measureRemaining(frozenAtMs, paused),
  };
}
