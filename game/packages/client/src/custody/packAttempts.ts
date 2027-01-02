/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/**
 * In-memory journal of packing orders for one player session instance.
 *
 * A response can be lost after the command was committed. Until the outcome is
 * known, every activation on the same target therefore reuses one requestId.
 * The journal performs no I/O: the caller sends orders and reports outcomes.
 */

export const PACK_KINDS = ['article', 'card', 'ship', 'unit', 'npc', 'world'] as const;
export type PackKind = (typeof PACK_KINDS)[number];

export interface PackTarget {
  readonly kind: PackKind;
  /** Warehouse where the asset is packed. */
  readonly hostId: string;
  /** Asset to pack. */
  readonly subjectId: string;
}

/** Frozen handle for one send. Hand it back unchanged to `fail` or `finish`. */
export interface PackOrder {
  readonly scope: string;
  /** Idempotency key, stable across every retry of the same intent. */
  readonly requestId: string;
  /** Increases for the journal's whole lifetime; tells one send from another. */
  readonly attempt: number;
  readonly target: PackTarget;
}

export type PackState = 'in-flight' | 'uncertain';

export interface PendingPack {
  readonly order: PackOrder;
  readonly state: PackState;
}

export type BeginRefusal =
  | 'invalid-scope'
  | 'invalid-target'
  /** Another scope still owns unresolved intents; call `dropScope` first. */
  | 'scope-busy'
  /** No room for a new intent; existing intents can still be retried. */
  | 'full'
  /** The injected generator returned a malformed or already pending ID. */
  | 'invalid-request-id';

export type BeginResult =
  | {
      readonly ok: true;
      /** Send on `new` and `retry`; a `duplicate` is already in flight. */
      readonly disposition: 'new' | 'retry' | 'duplicate';
      readonly order: PackOrder;
    }
  | { readonly ok: false; readonly reason: BeginRefusal };

/** `ignored` means the order no longer designates a live intent or attempt. */
export type Settlement = 'applied' | 'ignored';

interface Entry extends PendingPack {
  readonly firstAttempt: number;
}

const DEFAULT_CAPACITY = 32;

/** Lowercase 8-4-4-4-12 form. The UUID version is deliberately not restricted. */
const CANONICAL_UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function copyTarget({ kind, hostId, subjectId }: PackTarget): PackTarget | undefined {
  const valid = PACK_KINDS.includes(kind) && CANONICAL_UUID.test(hostId) && CANONICAL_UUID.test(subjectId);
  return valid ? Object.freeze({ kind, hostId, subjectId }) : undefined;
}

function keyOf(target: PackTarget): string {
  return `${target.kind}:${target.hostId}:${target.subjectId}`;
}

function refuse(reason: BeginRefusal): BeginResult {
  return Object.freeze({ ok: false, reason });
}

function snapshot({ order, state }: Entry): PendingPack {
  return Object.freeze({ order, state });
}

export class PackAttempts {
  readonly #newId: () => string;
  readonly #capacity: number;
  readonly #entries = new Map<string, Entry>();
  #scope: string | undefined;
  /** Never reset, so an order from a dropped scope can never match again. */
  #lastAttempt = 0;

  constructor(newId: () => string, capacity: number = DEFAULT_CAPACITY) {
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be a positive safe integer');
    }
    this.#newId = newId;
    this.#capacity = capacity;
  }

  /**
   * Opens an intent, or resumes the unresolved one for the same target.
   * A refusal, or an exception from the ID generator, changes nothing.
   */
  begin(scope: string, target: PackTarget): BeginResult {
    if (scope.trim() === '') return refuse('invalid-scope');
    const ownTarget = copyTarget(target);
    if (ownTarget === undefined) return refuse('invalid-target');
    if (this.#entries.size > 0 && scope !== this.#scope) return refuse('scope-busy');

    const existing = this.#entries.get(keyOf(ownTarget));
    if (existing?.state === 'in-flight') {
      return Object.freeze({ ok: true, disposition: 'duplicate', order: existing.order });
    }
    if (existing !== undefined) {
      const order = this.#open(scope, existing.order.requestId, ownTarget, existing.firstAttempt);
      return Object.freeze({ ok: true, disposition: 'retry', order });
    }

    if (this.#entries.size >= this.#capacity) return refuse('full');
    const newId = this.#newId;
    const requestId = newId();
    if (!CANONICAL_UUID.test(requestId) || this.#isPending(requestId)) {
      return refuse('invalid-request-id');
    }
    this.#scope = scope;
    const order = this.#open(scope, requestId, ownTarget);
    return Object.freeze({ ok: true, disposition: 'new', order });
  }

  /**
   * Records a failure of the latest attempt; failures of older ones are ignored.
   * Pass `uncertain: false` only when the authority confirms that this requestId
   * was not applied, including by an earlier attempt. That releases the target.
   */
  fail(order: PackOrder, uncertain: boolean): Settlement {
    const entry = this.#match(order);
    if (entry === undefined || order.attempt !== entry.order.attempt) return 'ignored';
    const key = keyOf(entry.order.target);
    if (uncertain) this.#entries.set(key, { ...entry, state: 'uncertain' });
    else this.#entries.delete(key);
    return 'applied';
  }

  /**
   * Records success. Any attempt of the live intent may report it, because all
   * of them carry the same requestId and so designate the same command.
   */
  finish(order: PackOrder): Settlement {
    const entry = this.#match(order);
    if (entry === undefined) return 'ignored';
    this.#entries.delete(keyOf(entry.order.target));
    return 'applied';
  }

  /** Ends the session and returns the unresolved intents it abandons. */
  dropScope(): readonly PendingPack[] {
    const abandoned = this.#snapshots();
    this.#entries.clear();
    this.#scope = undefined;
    return abandoned;
  }

  /** Unresolved intents of `scope`, oldest first; empty for any other scope. */
  pending(scope: string): readonly PendingPack[] {
    return scope === this.#scope ? this.#snapshots() : Object.freeze([]);
  }

  /** Unresolved intent for exactly this target, if `scope` owns one. */
  find(scope: string, target: PackTarget): PendingPack | undefined {
    const entry = scope === this.#scope ? this.#entries.get(keyOf(target)) : undefined;
    return entry && snapshot(entry);
  }

  #open(scope: string, requestId: string, target: PackTarget, firstAttempt?: number): PackOrder {
    const attempt = ++this.#lastAttempt;
    const order: PackOrder = Object.freeze({ scope, requestId, attempt, target });
    this.#entries.set(keyOf(target), {
      order,
      state: 'in-flight',
      firstAttempt: firstAttempt ?? attempt,
    });
    return order;
  }

  /** Finds the live intent that issued `order`, whichever attempt it was. */
  #match(order: PackOrder): Entry | undefined {
    const entry = this.#entries.get(keyOf(order.target));
    if (entry === undefined) return undefined;
    const sameRequest = entry.order.scope === order.scope && entry.order.requestId === order.requestId;
    const issuedHere = order.attempt >= entry.firstAttempt && order.attempt <= entry.order.attempt;
    return sameRequest && issuedHere ? entry : undefined;
  }

  #isPending(requestId: string): boolean {
    return [...this.#entries.values()].some((entry) => entry.order.requestId === requestId);
  }

  #snapshots(): readonly PendingPack[] {
    return Object.freeze([...this.#entries.values()].map(snapshot));
  }
}
