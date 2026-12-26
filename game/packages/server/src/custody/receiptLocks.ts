/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';

/**
 * Custody guards: "is this asset held by a depot?" for game actions.
 *
 * Every function runs inside a transaction the caller already owns and never
 * opens, commits or rolls one back. A guard can only lock receipts that exist,
 * so the caller must hold the outer simulation lock first: see Locks.md.
 */

const CUSTODY_KINDS = ['world', 'ship', 'unit', 'npc', 'article', 'card'] as const;

export type CustodyKind = (typeof CUSTODY_KINDS)[number];

/** Phases during which the depot holds, or is taking hold of, the asset. */
export type ActiveCustodyPhase = 'packing' | 'sealed';

export interface AssetSubject {
  readonly kind: CustodyKind;
  readonly subjectId: string;
}

export interface AssetLock {
  readonly id: string;
  readonly kind: CustodyKind;
  readonly subjectId: string;
  readonly hostId: string;
  readonly phase: ActiveCustodyPhase;
  readonly revision: number;
}

/** `all`: any active receipt blocks. `sealed`: an asset still packing is usable. */
export type BlockingPhases = 'all' | 'sealed';

/**
 * An asset is held in custody. Carries a public code only: which asset, which
 * receipt and which phase must not reach a player who may not own them.
 */
export class BusyAsset extends Error {
  readonly code = 'asset_busy' as const;

  constructor() {
    super('asset_busy');
  }

  static {
    // On the prototype, so that `code` stays the only enumerable own property.
    this.prototype.name = 'BusyAsset';
  }
}

/** A kind or UUID is missing or malformed. The offending value is not echoed. */
export class InvalidCustodyReference extends Error {
  readonly code = 'invalid_custody_reference' as const;

  constructor() {
    super('invalid_custody_reference');
  }

  static {
    this.prototype.name = 'InvalidCustodyReference';
  }
}

/** Columns as selected below; values stay `unknown` until `toAssetLock`. */
type LockRow = Record<keyof AssetLock, unknown>;

// The two-array unnest zips kinds and ids by position, so only the exact pairs
// match. Phases are literals so the partial unique index remains usable.
const SELECT_ASSET_LOCKS = `
  SELECT r.id, r.kind, r.subject_id AS "subjectId", r.host_id AS "hostId", r.phase, r.revision
  FROM unnest($1::text[], $2::uuid[]) AS wanted(kind, subject_id)
  JOIN custody_receipts AS r
    ON r.kind = wanted.kind AND r.subject_id = wanted.subject_id
  WHERE r.phase IN ('packing', 'sealed')
  ORDER BY r.id
`;

const SELECT_ASSET_LOCKS_FOR_UPDATE = `
  SELECT r.id, r.kind, r.subject_id AS "subjectId", r.host_id AS "hostId", r.phase, r.revision
  FROM unnest($1::text[], $2::uuid[]) AS wanted(kind, subject_id)
  JOIN custody_receipts AS r
    ON r.kind = wanted.kind AND r.subject_id = wanted.subject_id
  WHERE r.phase IN ('packing', 'sealed')
  ORDER BY r.id
  FOR UPDATE OF r
`;

const SELECT_DEPOT_LOCKS = `
  SELECT r.id, r.kind, r.subject_id AS "subjectId", r.host_id AS "hostId", r.phase, r.revision
  FROM custody_receipts AS r
  WHERE r.host_id = $1::uuid AND r.phase IN ('packing', 'sealed')
  ORDER BY r.id
`;

const SELECT_DEPOT_LOCKS_FOR_UPDATE = `
  SELECT r.id, r.kind, r.subject_id AS "subjectId", r.host_id AS "hostId", r.phase, r.revision
  FROM custody_receipts AS r
  WHERE r.host_id = $1::uuid AND r.phase IN ('packing', 'sealed')
  ORDER BY r.id
  FOR UPDATE OF r
`;

// Any UUID version: only the canonical hyphenated layout is required.
const UUID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function isCustodyKind(value: unknown): value is CustodyKind {
  return (CUSTODY_KINDS as readonly unknown[]).includes(value);
}

/** Lowercased like PostgreSQL's output, so spelling variants deduplicate. */
function parseUuid(value: unknown): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new InvalidCustodyReference();
  }
  return value.toLowerCase();
}

function parseSubject(value: unknown): AssetSubject {
  if (typeof value !== 'object' || value === null) {
    throw new InvalidCustodyReference();
  }
  const { kind, subjectId } = value as { readonly kind?: unknown; readonly subjectId?: unknown };
  if (!isCustodyKind(kind)) {
    throw new InvalidCustodyReference();
  }
  return { kind, subjectId: parseUuid(subjectId) };
}

/** Fails rather than skipping a row: a dropped row would read as "available". */
function toAssetLock(row: LockRow): AssetLock {
  const { id, kind, subjectId, hostId, phase, revision } = row;
  if (
    typeof id !== 'string' ||
    !isCustodyKind(kind) ||
    typeof subjectId !== 'string' ||
    typeof hostId !== 'string' ||
    (phase !== 'packing' && phase !== 'sealed') ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision)
  ) {
    throw new Error('Unexpected custody_receipts row');
  }
  return { id, kind, subjectId, hostId, phase, revision };
}

/**
 * Active receipts for exactly the given (kind, subjectId) pairs, ordered by
 * receipt id. Duplicate subjects are looked up once; an empty list returns an
 * empty array without querying.
 *
 * With `lock`, the rows stay locked until the caller's transaction ends.
 * Without it the result is a snapshot: fit for display, not for a decision.
 *
 * @throws {InvalidCustodyReference} before any query, if a subject is malformed.
 */
export async function findAssetLocks(
  c: PoolClient,
  subjects: readonly AssetSubject[],
  lock = false,
): Promise<AssetLock[]> {
  if (!Array.isArray(subjects)) {
    throw new InvalidCustodyReference();
  }

  const seen = new Set<string>();
  const kinds: CustodyKind[] = [];
  const subjectIds: string[] = [];
  for (const candidate of subjects as readonly unknown[]) {
    const { kind, subjectId } = parseSubject(candidate);
    const key = `${kind}:${subjectId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kinds.push(kind);
    subjectIds.push(subjectId);
  }
  if (kinds.length === 0) return [];

  const result = await c.query<LockRow>(lock ? SELECT_ASSET_LOCKS_FOR_UPDATE : SELECT_ASSET_LOCKS, [
    kinds,
    subjectIds,
  ]);
  return result.rows.map(toAssetLock);
}

/**
 * Active receipts hosted by one depot, ordered by receipt id. `lock` behaves
 * as in {@link findAssetLocks}.
 *
 * @throws {InvalidCustodyReference} before any query, if `hostId` is malformed.
 */
export async function findDepotLocks(c: PoolClient, hostId: string, lock = false): Promise<AssetLock[]> {
  const result = await c.query<LockRow>(lock ? SELECT_DEPOT_LOCKS_FOR_UPDATE : SELECT_DEPOT_LOCKS, [
    parseUuid(hostId),
  ]);
  return result.rows.map(toAssetLock);
}

/**
 * Rejects when a subject is held in custody. All active receipts found are
 * locked, including the `packing` ones that `sealed` mode tolerates, so none
 * can become sealed before the caller's transaction ends.
 *
 * Says nothing about whether the assets exist or who owns them.
 *
 * @throws {BusyAsset} if a receipt blocks the action.
 * @throws {InvalidCustodyReference} before any query, if a subject is malformed.
 */
export async function assertAssetsAvailable(
  c: PoolClient,
  subjects: readonly AssetSubject[],
  blocking: BlockingPhases = 'all',
): Promise<void> {
  const locks = await findAssetLocks(c, subjects, true);
  // Only an explicit 'sealed' relaxes the guard.
  const busy = blocking === 'sealed' ? locks.some(({ phase }) => phase === 'sealed') : locks.length > 0;
  if (busy) throw new BusyAsset();
}
