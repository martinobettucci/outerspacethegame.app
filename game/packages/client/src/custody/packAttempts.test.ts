/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { describe, expect, it, vi } from 'vitest';

import {
  PACK_KINDS,
  PackAttempts,
  type BeginResult,
  type PackKind,
  type PackOrder,
  type PackTarget,
  type PendingPack,
} from './packAttempts.js';

const SESSION_A = 'session-a';
const SESSION_B = 'session-b';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

const HOST = uuid(0xa1);
const OTHER_HOST = uuid(0xa2);
const SUBJECT = uuid(0xb1);
const OTHER_SUBJECT = uuid(0xb2);
const TARGET: PackTarget = { kind: 'ship', hostId: HOST, subjectId: SUBJECT };
const OTHER_TARGET: PackTarget = { ...TARGET, subjectId: OTHER_SUBJECT };

/** Deterministic generator: uuid(1), uuid(2), ... */
function sequence(): () => string {
  let next = 0;
  return () => uuid(++next);
}

function accepted(result: BeginResult): Extract<BeginResult, { ok: true }> {
  if (!result.ok) throw new Error(`unexpected refusal: ${result.reason}`);
  return result;
}

function start(journal: PackAttempts, scope = SESSION_A, target = TARGET): PackOrder {
  return accepted(journal.begin(scope, target)).order;
}

describe('PackAttempts: opening and retrying', () => {
  it('opens an intent with an injected requestId', () => {
    const journal = new PackAttempts(sequence());
    const result = accepted(journal.begin(SESSION_A, TARGET));

    expect(result.disposition).toBe('new');
    expect(result.order).toEqual({
      scope: SESSION_A,
      requestId: uuid(1),
      attempt: 1,
      target: TARGET,
    });
    expect(journal.pending(SESSION_A)).toEqual([{ order: result.order, state: 'in-flight' }]);
  });

  it('returns the same order on duplicate activation without drawing an ID', () => {
    const newId = vi.fn(sequence());
    const journal = new PackAttempts(newId);
    const first = start(journal);
    const second = accepted(journal.begin(SESSION_A, { ...TARGET }));

    expect(second.disposition).toBe('duplicate');
    expect(second.order).toBe(first);
    expect(newId).toHaveBeenCalledTimes(1);
  });

  it('keeps the requestId across repeated uncertain failures', () => {
    const newId = vi.fn(sequence());
    const journal = new PackAttempts(newId);
    let order = start(journal);

    for (let round = 0; round < 3; round += 1) {
      expect(journal.fail(order, true)).toBe('applied');
      expect(journal.find(SESSION_A, TARGET)?.state).toBe('uncertain');
      const retry = accepted(journal.begin(SESSION_A, TARGET));
      expect(retry.disposition).toBe('retry');
      expect(retry.order.requestId).toBe(uuid(1));
      expect(retry.order.attempt).toBeGreaterThan(order.attempt);
      order = retry.order;
    }
    expect(newId).toHaveBeenCalledTimes(1);
  });

  it('releases the target after a confirmed rejection', () => {
    const journal = new PackAttempts(sequence());
    const rejected = start(journal);

    expect(journal.fail(rejected, false)).toBe('applied');
    expect(journal.pending(SESSION_A)).toEqual([]);
    const next = accepted(journal.begin(SESSION_A, TARGET));
    expect(next.disposition).toBe('new');
    expect(next.order.requestId).not.toBe(rejected.requestId);
  });

  it('accepts a confirmed rejection that arrives after a local timeout', () => {
    const journal = new PackAttempts(sequence());
    const order = start(journal);
    journal.fail(order, true);

    expect(journal.fail(order, false)).toBe('applied');
    expect(journal.find(SESSION_A, TARGET)).toBeUndefined();
  });

  it('allows a new order after success', () => {
    const journal = new PackAttempts(sequence());
    const done = start(journal);

    expect(journal.finish(done)).toBe('applied');
    expect(journal.finish(done)).toBe('ignored');
    const next = accepted(journal.begin(SESSION_A, TARGET));
    expect(next.disposition).toBe('new');
    expect(next.order.requestId).toBe(uuid(2));
  });
});

describe('PackAttempts: target matching', () => {
  it('separates kinds, warehouses and subjects', () => {
    const journal = new PackAttempts(sequence());
    const targets: PackTarget[] = [
      ...PACK_KINDS.map((kind) => ({ ...TARGET, kind })),
      { ...TARGET, hostId: OTHER_HOST },
      OTHER_TARGET,
      { kind: 'ship', hostId: SUBJECT, subjectId: HOST },
    ];
    const ids = targets.map((target) => start(journal, SESSION_A, target).requestId);

    expect(new Set(ids).size).toBe(targets.length);
    expect(journal.pending(SESSION_A).map(({ order }) => order.target)).toEqual(targets);
  });

  it('settles only the designated target', () => {
    const journal = new PackAttempts(sequence());
    const first = start(journal);
    const second = start(journal, SESSION_A, OTHER_TARGET);
    journal.finish(first);

    expect(journal.pending(SESSION_A).map(({ order }) => order)).toEqual([second]);
  });

  it('ignores an order whose target or requestId was altered', () => {
    const journal = new PackAttempts(sequence());
    const order = start(journal);
    start(journal, SESSION_A, OTHER_TARGET);

    expect(journal.finish({ ...order, target: OTHER_TARGET })).toBe('ignored');
    expect(journal.fail({ ...order, requestId: uuid(99) }, false)).toBe('ignored');
    expect(journal.finish({ ...order, attempt: 99 })).toBe('ignored');
    expect(journal.pending(SESSION_A)).toHaveLength(2);
  });

  it('accepts a structurally equal copy of an order', () => {
    const journal = new PackAttempts(sequence());
    const order = start(journal);

    expect(journal.finish({ ...order, target: { ...order.target } })).toBe('applied');
  });
});

describe('PackAttempts: late and out-of-order responses', () => {
  it.each([true, false])('ignores an old failure during a retry (uncertain: %s)', (uncertain) => {
    const journal = new PackAttempts(sequence());
    const first = start(journal);
    journal.fail(first, true);
    const retry = start(journal);

    expect(journal.fail(first, uncertain)).toBe('ignored');
    expect(journal.find(SESSION_A, TARGET)).toEqual({ order: retry, state: 'in-flight' });
  });

  it('lets a late success of an earlier attempt settle the same request', () => {
    const journal = new PackAttempts(sequence());
    const first = start(journal);
    journal.fail(first, true);
    const retry = start(journal);

    expect(journal.finish(first)).toBe('applied');
    expect(journal.finish(retry)).toBe('ignored');
    expect(journal.fail(retry, true)).toBe('ignored');
    expect(journal.pending(SESSION_A)).toEqual([]);
  });

  it('protects a newer order from responses to a completed one', () => {
    const journal = new PackAttempts(sequence());
    const old = start(journal);
    journal.finish(old);
    const current = start(journal);

    expect(journal.fail(old, true)).toBe('ignored');
    expect(journal.fail(old, false)).toBe('ignored');
    expect(journal.finish(old)).toBe('ignored');
    expect(journal.find(SESSION_A, TARGET)).toEqual({ order: current, state: 'in-flight' });
  });
});

describe('PackAttempts: scope switching', () => {
  it('refuses another scope while intents are unresolved', () => {
    const newId = vi.fn(sequence());
    const journal = new PackAttempts(newId);
    const order = start(journal);
    journal.fail(order, true);

    expect(journal.begin(SESSION_B, TARGET)).toEqual({ ok: false, reason: 'scope-busy' });
    expect(newId).toHaveBeenCalledTimes(1);
    expect(journal.pending(SESSION_A)).toEqual([{ order, state: 'uncertain' }]);
  });

  it('adopts another scope once nothing is pending', () => {
    const journal = new PackAttempts(sequence());
    journal.finish(start(journal));

    expect(start(journal, SESSION_B).scope).toBe(SESSION_B);
  });

  it('hides intents from other scopes', () => {
    const journal = new PackAttempts(sequence());
    start(journal);

    expect(journal.pending(SESSION_B)).toEqual([]);
    expect(journal.find(SESSION_B, TARGET)).toBeUndefined();
  });

  it('returns abandoned intents on drop and never reuses their requestId', () => {
    const journal = new PackAttempts(sequence());
    const old = start(journal);
    journal.fail(old, true);

    expect(journal.dropScope()).toEqual([{ order: old, state: 'uncertain' }]);
    expect(journal.dropScope()).toEqual([]);
    const next = accepted(journal.begin(SESSION_B, TARGET));
    expect(next.disposition).toBe('new');
    expect(next.order.requestId).not.toBe(old.requestId);
  });

  it.each([SESSION_A, SESSION_B])(
    'ignores responses from a dropped session even if the requestId recurs (%s)',
    (nextScope) => {
      const journal = new PackAttempts(() => uuid(7));
      const old = start(journal);
      journal.dropScope();
      const current = start(journal, nextScope);
      expect(current.requestId).toBe(old.requestId);

      expect(journal.fail(old, true)).toBe('ignored');
      expect(journal.fail(old, false)).toBe('ignored');
      expect(journal.finish(old)).toBe('ignored');
      expect(journal.find(nextScope, TARGET)).toEqual({ order: current, state: 'in-flight' });
    },
  );
});

describe('PackAttempts: exhaustion', () => {
  it('refuses new intents when full but still retries existing ones', () => {
    const newId = vi.fn(sequence());
    const journal = new PackAttempts(newId, 1);
    const order = start(journal);
    journal.fail(order, true);

    expect(journal.begin(SESSION_A, OTHER_TARGET)).toEqual({ ok: false, reason: 'full' });
    expect(newId).toHaveBeenCalledTimes(1);
    expect(journal.pending(SESSION_A)).toEqual([{ order, state: 'uncertain' }]);
    expect(start(journal).requestId).toBe(order.requestId);
  });

  it.each(['success', 'rejection'])('frees a slot on confirmed %s', (outcome) => {
    const journal = new PackAttempts(sequence(), 1);
    const order = start(journal);
    if (outcome === 'success') journal.finish(order);
    else journal.fail(order, false);

    expect(journal.begin(SESSION_A, OTHER_TARGET).ok).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects capacity %s', (capacity) => {
    expect(() => new PackAttempts(sequence(), capacity)).toThrow(RangeError);
  });
});

describe('PackAttempts: input validation', () => {
  it.each(['', '   '])('refuses blank scope "%s"', (scope) => {
    const journal = new PackAttempts(sequence());
    expect(journal.begin(scope, TARGET)).toEqual({ ok: false, reason: 'invalid-scope' });
  });

  it.each<[string, PackTarget]>([
    ['unknown kind', { ...TARGET, kind: 'planet' as PackKind }],
    ['malformed host', { ...TARGET, hostId: 'warehouse-1' }],
    ['uppercase subject', { ...TARGET, subjectId: SUBJECT.toUpperCase() }],
    ['trailing newline', { ...TARGET, subjectId: `${SUBJECT}\n` }],
  ])('refuses a target with %s', (_label, target) => {
    const newId = vi.fn(sequence());
    const journal = new PackAttempts(newId);

    expect(journal.begin(SESSION_A, target)).toEqual({ ok: false, reason: 'invalid-target' });
    expect(newId).not.toHaveBeenCalled();
  });

  it('refuses a malformed generated ID and records nothing', () => {
    const journal = new PackAttempts(() => 'not-a-uuid');

    expect(journal.begin(SESSION_A, TARGET)).toEqual({ ok: false, reason: 'invalid-request-id' });
    expect(journal.pending(SESSION_A)).toEqual([]);
  });

  it('refuses a generated ID that is already pending', () => {
    const journal = new PackAttempts(() => uuid(7));
    const order = start(journal);

    expect(journal.begin(SESSION_A, OTHER_TARGET)).toEqual({
      ok: false,
      reason: 'invalid-request-id',
    });
    expect(journal.pending(SESSION_A)).toEqual([{ order, state: 'in-flight' }]);
  });

  it('records nothing when the generator throws', () => {
    const journal = new PackAttempts(() => {
      throw new Error('generator unavailable');
    });

    expect(() => journal.begin(SESSION_A, TARGET)).toThrow('generator unavailable');
    expect(journal.pending(SESSION_A)).toEqual([]);
  });
});

describe('PackAttempts: immutability', () => {
  it('copies the target supplied by the caller', () => {
    const journal = new PackAttempts(sequence());
    const mutable: { kind: PackKind; hostId: string; subjectId: string } = { ...TARGET };
    const order = start(journal, SESSION_A, mutable);
    mutable.subjectId = OTHER_SUBJECT;

    expect(order.target).toEqual(TARGET);
    expect(journal.find(SESSION_A, TARGET)?.order).toBe(order);
    expect(journal.find(SESSION_A, mutable)).toBeUndefined();
  });

  it('rejects direct mutation of results, orders and snapshots', () => {
    const journal = new PackAttempts(sequence());
    const result = accepted(journal.begin(SESSION_A, TARGET));
    const list = journal.pending(SESSION_A);
    const found = journal.find(SESSION_A, TARGET);
    if (found === undefined) throw new Error('expected a pending intent');

    expect(() => {
      (result as { disposition: string }).disposition = 'retry';
    }).toThrow(TypeError);
    expect(() => {
      (result.order as { requestId: string }).requestId = uuid(99);
    }).toThrow(TypeError);
    expect(() => {
      (result.order.target as { hostId: string }).hostId = OTHER_HOST;
    }).toThrow(TypeError);
    expect(() => {
      (found as { state: string }).state = 'uncertain';
    }).toThrow(TypeError);
    expect(() => {
      (list as PendingPack[]).pop();
    }).toThrow(TypeError);

    expect(journal.pending(SESSION_A)).toEqual([
      {
        order: { scope: SESSION_A, requestId: uuid(1), attempt: 1, target: TARGET },
        state: 'in-flight',
      },
    ]);
  });

  it('does not update earlier snapshots', () => {
    const journal = new PackAttempts(sequence());
    const order = start(journal);
    const before = journal.pending(SESSION_A);
    journal.fail(order, true);
    const uncertain = journal.pending(SESSION_A);
    journal.finish(order);

    expect(before[0]?.state).toBe('in-flight');
    expect(uncertain[0]?.state).toBe('uncertain');
    expect(journal.pending(SESSION_A)).toHaveLength(0);
  });
});
