/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/**
 * Pure projection of one warehouse's stock, and all-or-none withdrawal selection.
 *
 * Every article is a distinct physical object: counts are derived from identities,
 * never the other way round. Nothing here performs IO, reads a clock or mutates input.
 */

export type HoldPhase = 'packing' | 'sealed';

export interface MagazineItem {
  readonly id: string;
  readonly key: string;
  readonly createdMs: number;
  readonly warehouseId: string | null;
  /** Presentation data, carried by callers and never read here. */
  readonly display?: unknown;
}

export interface MagazineLock {
  readonly subjectId: string;
  readonly phase: HoldPhase;
}

export type AnomalyKind = 'invalid-id' | 'duplicate-id' | 'invalid-date';

export interface MagazineAnomaly {
  readonly kind: AnomalyKind;
  /** Lower-cased identity shared by the faulty rows. */
  readonly id: string;
  /** Number of rows, hence of slots, set aside under this identity. */
  readonly rows: number;
}

/** Invariant: total = sum(accessible) + held.packing + held.sealed + quarantined. */
export interface MagazineProjection {
  /** Immediately accessible articles per key. Keys with none are absent. */
  readonly accessible: ReadonlyMap<string, number>;
  /** Accessible ids per key, oldest first. */
  readonly queues: ReadonlyMap<string, readonly string[]>;
  /** Held articles per phase; each article is counted once. */
  readonly held: Readonly<Record<HoldPhase, number>>;
  /** Rows that occupy a slot but cannot be withdrawn; see `anomalies`. */
  readonly quarantined: number;
  readonly anomalies: readonly MagazineAnomaly[];
  /** Every row present, whatever its state. */
  readonly total: number;
  /** total + pending arrivals. */
  readonly used: number;
  /** Remaining slots, never negative. */
  readonly free: number;
  /** No slot remains: used >= capacity. */
  readonly full: boolean;
  /** Capacity is exceeded: used > capacity. */
  readonly overflow: boolean;
}

/** Ask for one precise article, or for the oldest articles of a key. */
export type WithdrawalRequest =
  | { readonly id: string; readonly key?: never; readonly quantity?: never }
  | { readonly key: string; readonly quantity: number; readonly id?: never };

export type WithdrawalShortage =
  | { readonly kind: 'item'; readonly id: string }
  | {
      readonly kind: 'quantity';
      readonly key: string;
      readonly requested: number;
      readonly accessible: number;
    };

export type WithdrawalResult =
  | { readonly ok: true; readonly ids: readonly string[] }
  | { readonly ok: false; readonly shortages: readonly WithdrawalShortage[] };

interface Entry {
  readonly id: string;
  readonly item: MagazineItem;
  rows: number;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** UUIDs are case-insensitive: all comparisons use the lower-case form. */
const canonicalId = (id: string): string => id.toLowerCase();

/** Code-unit order: unlike localeCompare, it does not depend on the host locale. */
const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const compareAge = (a: Entry, b: Entry): number =>
  a.item.createdMs - b.item.createdMs || compareText(a.id, b.id);

function assertSlots(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, received ${value}`);
  }
}

function assertSingleWarehouse(items: readonly MagazineItem[]): void {
  const first = items[0];
  if (first && items.some((item) => item.warehouseId !== first.warehouseId)) {
    throw new RangeError('items span several warehouses; scope them with itemsInWarehouse first');
  }
}

function groupById(items: readonly MagazineItem[]): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const item of items) {
    const id = canonicalId(item.id);
    const known = entries.get(id);
    if (known) known.rows += 1;
    else entries.set(id, { id, item, rows: 1 });
  }
  return entries;
}

/** An article locked in both phases is sealed, the more advanced of the two. */
function indexPhases(locks: readonly MagazineLock[]): Map<string, HoldPhase> {
  const phases = new Map<string, HoldPhase>();
  for (const { subjectId, phase } of locks) {
    const id = canonicalId(subjectId);
    if (phase === 'sealed' || !phases.has(id)) phases.set(id, phase);
  }
  return phases;
}

function findAnomaly({ id, item, rows }: Entry): AnomalyKind | undefined {
  if (!UUID.test(id)) return 'invalid-id';
  if (rows > 1) return 'duplicate-id';
  if (!Number.isFinite(item.createdMs)) return 'invalid-date';
  return undefined;
}

/** Keep the articles of one location, ready for `projectMagazine`. */
export function itemsInWarehouse<T extends MagazineItem>(
  items: readonly T[],
  warehouseId: string | null,
): T[] {
  return items.filter((item) => item.warehouseId === warehouseId);
}

/**
 * Project the stock of a single warehouse. Locks on articles absent from `items` are ignored.
 *
 * Rows with an unusable identity or date still occupy a slot, but are quarantined and
 * reported rather than offered for withdrawal.
 *
 * @throws RangeError if capacity or pending is not a non-negative integer, or if the items
 * belong to more than one warehouse.
 */
export function projectMagazine(
  items: readonly MagazineItem[],
  locks: readonly MagazineLock[],
  capacity: number,
  pending: number,
): MagazineProjection {
  assertSlots('capacity', capacity);
  assertSlots('pending', pending);
  assertSingleWarehouse(items);

  const phases = indexPhases(locks);
  const held: Record<HoldPhase, number> = { packing: 0, sealed: 0 };
  const anomalies: MagazineAnomaly[] = [];
  const eligible: Entry[] = [];
  let quarantined = 0;

  for (const entry of groupById(items).values()) {
    const kind = findAnomaly(entry);
    const phase = phases.get(entry.id);
    if (kind) {
      anomalies.push({ kind, id: entry.id, rows: entry.rows });
      quarantined += entry.rows;
    } else if (phase) {
      held[phase] += 1;
    } else {
      eligible.push(entry);
    }
  }

  anomalies.sort((a, b) => compareText(a.id, b.id));
  eligible.sort(compareAge);

  const queues = new Map<string, string[]>();
  for (const { item } of eligible) {
    const queue = queues.get(item.key);
    if (queue) queue.push(item.id);
    else queues.set(item.key, [item.id]);
  }

  const accessible = new Map<string, number>();
  for (const [key, ids] of queues) accessible.set(key, ids.length);

  const total = items.length;
  const used = total + pending;
  return {
    accessible,
    queues,
    held,
    quarantined,
    anomalies,
    total,
    used,
    free: Math.max(0, capacity - used),
    full: used >= capacity,
    overflow: used > capacity,
  };
}

/** Id of the oldest accessible article of a key, or undefined if there is none. */
export function oldestAccessibleId(projection: MagazineProjection, key: string): string | undefined {
  return projection.queues.get(key)?.[0];
}

/**
 * Choose the articles that satisfy every request, or none of them.
 *
 * Precise articles are set aside first, so the outcome does not depend on whether they
 * are listed before or after a quantity of the same key. An article is never chosen twice.
 *
 * This only selects: the caller must persist the matching locks atomically and project
 * again before the next selection.
 *
 * @throws RangeError if there is no request or if a quantity is not a positive integer.
 */
export function selectWithdrawal(
  projection: MagazineProjection,
  requests: readonly WithdrawalRequest[],
): WithdrawalResult {
  if (requests.length === 0) throw new RangeError('at least one withdrawal request is required');

  const accessibleIds = new Map<string, string>();
  for (const ids of projection.queues.values()) {
    for (const id of ids) accessibleIds.set(canonicalId(id), id);
  }

  const chosen = new Set<string>();
  const quantities = new Map<string, number>();
  const shortages: WithdrawalShortage[] = [];

  for (const request of requests) {
    if (request.id !== undefined) {
      const id = accessibleIds.get(canonicalId(request.id));
      if (id === undefined || chosen.has(id)) shortages.push({ kind: 'item', id: request.id });
      else chosen.add(id);
      continue;
    }
    const { key, quantity } = request;
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError(`quantity must be a positive integer, received ${quantity}`);
    }
    quantities.set(key, (quantities.get(key) ?? 0) + quantity);
  }

  for (const [key, requested] of quantities) {
    const candidates = (projection.queues.get(key) ?? []).filter((id) => !chosen.has(id));
    if (candidates.length < requested) {
      shortages.push({ kind: 'quantity', key, requested, accessible: candidates.length });
    } else {
      for (const id of candidates.slice(0, requested)) chosen.add(id);
    }
  }

  return shortages.length > 0 ? { ok: false, shortages } : { ok: true, ids: [...chosen] };
}
