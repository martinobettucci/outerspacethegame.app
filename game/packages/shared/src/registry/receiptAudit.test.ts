/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  MAX_IDENTIFIER_LENGTH,
  commit,
  decodeQuote,
  decodeReceiptEvent,
  decodeReceiptQuery,
  inspect,
  lapse,
} from './receiptAudit.js';
import type {
  AwardedState,
  CharterQuote,
  CharterState,
  PendingState,
  ReceiptEvent,
  ReceiptStatus,
  SettleDecision,
  TerminalState,
} from './receiptAudit.js';

const CREATED = 1_000_000;
const EXPIRES = CREATED + 900_000;
const NOW = CREATED + 60_000;
/** Deliberately unrelated to the server instants above. */
const SENDER_CLOCK = 42;

const FIVE_WORLDS: readonly string[] = ['w-1', 'w-2', 'w-3', 'w-4', 'w-5'];

function makeQuote(overrides: Partial<CharterQuote> = {}): CharterQuote {
  return {
    id: 'quote-1',
    owner: 'captain-1',
    realm: 'realm-1',
    worlds: 1,
    minimumGrade: null,
    totalCents: 1200,
    currency: 'EUR',
    createdAt: CREATED,
    expiresAt: EXPIRES,
    ...overrides,
  };
}

function makeReceipt(overrides: Partial<ReceiptEvent> = {}): ReceiptEvent {
  return {
    id: 'receipt-1',
    quoteId: 'quote-1',
    owner: 'captain-1',
    realm: 'realm-1',
    totalCents: 1200,
    currency: 'EUR',
    status: 'paid',
    at: SENDER_CLOCK,
    ...overrides,
  };
}

function pending(overrides: Partial<CharterQuote> = {}): PendingState {
  return { phase: 'pending', quote: makeQuote(overrides) };
}

function expectSettle(state: CharterState, receipt: unknown, nowMs = NOW): SettleDecision {
  const decision = inspect(state, receipt, nowMs);
  if (decision.kind !== 'settle') {
    throw new Error(`Expected a settle decision, got ${decision.kind}: ${decision.reason}`);
  }
  return decision;
}

function expectTerminal(
  state: CharterState,
  receipt: unknown,
  worldIds: readonly string[],
  nowMs = NOW,
): TerminalState {
  const result = commit(state, expectSettle(state, receipt, nowMs), worldIds);
  if (!result.ok) throw new Error(`Expected a commit, got ${result.reason}`);
  return result.state;
}

function awardOne(worldId = 'w-1'): AwardedState {
  const state = expectTerminal(pending(), makeReceipt(), [worldId]);
  if (state.phase !== 'awarded') throw new Error(`Expected an award, got ${state.phase}`);
  return state;
}

/** One terminal state per phase, each closed by `receipt-1`. */
function everyTerminal(): readonly TerminalState[] {
  return [
    awardOne(),
    expectTerminal(pending(), makeReceipt(), [], EXPIRES),
    expectTerminal(pending(), makeReceipt({ status: 'cancelled' }), []),
    expectTerminal(pending(), makeReceipt({ status: 'declined' }), []),
  ];
}

describe('decodeReceiptEvent', () => {
  it('returns a frozen copy of a valid event', () => {
    const raw = makeReceipt();
    const decoded = decodeReceiptEvent(raw);
    expect(decoded).toEqual({ ok: true, value: raw });
    if (!decoded.ok) return;
    expect(decoded.value).not.toBe(raw);
    expect(Object.isFrozen(decoded.value)).toBe(true);
  });

  it('accepts parsed JSON and records without a prototype', () => {
    const parsed: unknown = JSON.parse(JSON.stringify(makeReceipt()));
    expect(decodeReceiptEvent(parsed).ok).toBe(true);
    const bare: unknown = Object.assign(Object.create(null), makeReceipt());
    expect(decodeReceiptEvent(bare).ok).toBe(true);
  });

  it.each<[string, unknown]>([
    ['undefined', undefined],
    ['null', null],
    ['a string', JSON.stringify(makeReceipt())],
    ['a number', 7],
    ['an array', [makeReceipt()]],
    ['a Map', new Map(Object.entries(makeReceipt()))],
    ['an object inheriting its fields', Object.create(makeReceipt())],
  ])('refuses %s', (_label, raw) => {
    expect(decodeReceiptEvent(raw)).toEqual({
      ok: false,
      issues: [{ field: '$', code: 'not-an-object' }],
    });
  });

  it('lists every missing field in a stable order', () => {
    const decoded = decodeReceiptEvent({});
    expect(decoded).toEqual({
      ok: false,
      issues: ['id', 'quoteId', 'owner', 'realm', 'totalCents', 'currency', 'status', 'at'].map(
        (field) => ({ field, code: 'missing' }),
      ),
    });
  });

  it('rejects extra fields, sorted by name', () => {
    expect(decodeReceiptEvent({ ...makeReceipt(), zeta: 1, alpha: undefined })).toEqual({
      ok: false,
      issues: [
        { field: 'alpha', code: 'unexpected-field' },
        { field: 'zeta', code: 'unexpected-field' },
      ],
    });
  });

  it('rejects symbol, hidden and __proto__ fields', () => {
    const withSymbol = { ...makeReceipt(), [Symbol('note')]: 1 };
    expect(decodeReceiptEvent(withSymbol)).toEqual({
      ok: false,
      issues: [{ field: 'Symbol(note)', code: 'unexpected-field' }],
    });

    const withHidden = Object.defineProperty({ ...makeReceipt() }, 'hidden', { value: 1 });
    expect(decodeReceiptEvent(withHidden)).toEqual({
      ok: false,
      issues: [{ field: 'hidden', code: 'unexpected-field' }],
    });

    const text = JSON.stringify(makeReceipt()).replace('{', '{"__proto__":{"admin":true},');
    expect(decodeReceiptEvent(JSON.parse(text))).toEqual({
      ok: false,
      issues: [{ field: '__proto__', code: 'unexpected-field' }],
    });
  });

  it('refuses an accessor without running it', () => {
    let calls = 0;
    const raw = Object.defineProperty({ ...makeReceipt() }, 'status', {
      enumerable: true,
      get: () => {
        calls += 1;
        return 'paid';
      },
    });
    expect(decodeReceiptEvent(raw)).toEqual({
      ok: false,
      issues: [{ field: 'status', code: 'wrong-type' }],
    });
    expect(calls).toBe(0);
  });

  it.each<[string, unknown, string]>([
    ['id', 12, 'wrong-type'],
    ['id', '', 'invalid-identifier'],
    ['id', '   ', 'invalid-identifier'],
    ['quoteId', ' quote-1', 'invalid-identifier'],
    ['quoteId', 'quote\u0000-1', 'invalid-identifier'],
    ['owner', 'captain\u200b-1', 'invalid-identifier'],
    ['owner', '\ud800', 'invalid-identifier'],
    ['realm', 'r'.repeat(MAX_IDENTIFIER_LENGTH + 1), 'invalid-identifier'],
    ['realm', null, 'wrong-type'],
    ['totalCents', '1200', 'wrong-type'],
    ['totalCents', 0, 'out-of-range'],
    ['totalCents', -1200, 'out-of-range'],
    ['totalCents', 1200.5, 'out-of-range'],
    ['totalCents', Number.NaN, 'out-of-range'],
    ['totalCents', Number.MAX_SAFE_INTEGER + 1, 'out-of-range'],
    ['currency', 'USD', 'not-allowed'],
    ['currency', 978, 'wrong-type'],
    ['status', 'PAID', 'not-allowed'],
    ['status', true, 'wrong-type'],
    ['at', -1, 'out-of-range'],
    ['at', Number.POSITIVE_INFINITY, 'out-of-range'],
    ['at', '2026-01-01', 'wrong-type'],
  ])('refuses %s = %j', (field, value, code) => {
    expect(decodeReceiptEvent({ ...makeReceipt(), [field]: value })).toEqual({
      ok: false,
      issues: [{ field, code }],
    });
  });

  it('accepts an identifier of the maximum length', () => {
    const id = 'r'.repeat(MAX_IDENTIFIER_LENGTH);
    expect(decodeReceiptEvent(makeReceipt({ id })).ok).toBe(true);
  });
});

describe('decodeQuote', () => {
  it('accepts each world count with each minimum grade', () => {
    for (const worlds of [1, 5] as const) {
      for (const minimumGrade of [null, 'C', 'D', 'E'] as const) {
        const quote = makeQuote({ worlds, minimumGrade });
        expect(decodeQuote(quote)).toEqual({ ok: true, value: quote });
      }
    }
  });

  it.each<[string, unknown, string]>([
    ['worlds', 2, 'not-allowed'],
    ['worlds', '1', 'wrong-type'],
    ['minimumGrade', 'A', 'not-allowed'],
    ['minimumGrade', undefined, 'wrong-type'],
    ['currency', 'USD', 'not-allowed'],
    ['totalCents', 0, 'out-of-range'],
    ['createdAt', 1.5, 'out-of-range'],
    ['expiresAt', CREATED, 'out-of-range'],
    ['expiresAt', CREATED - 1, 'out-of-range'],
  ])('refuses %s = %j', (field, value, code) => {
    expect(decodeQuote({ ...makeQuote(), [field]: value })).toEqual({
      ok: false,
      issues: [{ field, code }],
    });
  });

  it('rejects planets smuggled into a quote', () => {
    expect(decodeQuote({ ...makeQuote(), worldIds: ['w-1'] })).toEqual({
      ok: false,
      issues: [{ field: 'worldIds', code: 'unexpected-field' }],
    });
  });
});

describe('decodeReceiptQuery', () => {
  const query = { quoteId: 'quote-1', owner: 'captain-1', realm: 'realm-1' };

  it('accepts exactly the three lookup fields', () => {
    expect(decodeReceiptQuery(query)).toEqual({ ok: true, value: query });
  });

  it('refuses missing, repeated and extra parameters', () => {
    expect(decodeReceiptQuery({ quoteId: 'quote-1', owner: ['a', 'b'], status: 'paid' })).toEqual({
      ok: false,
      issues: [
        { field: 'status', code: 'unexpected-field' },
        { field: 'owner', code: 'wrong-type' },
        { field: 'realm', code: 'missing' },
      ],
    });
  });
});

describe('inspect on a pending charter', () => {
  it.each<[ReceiptStatus, string, string, number]>([
    ['paid', 'awarded', 'paid-in-time', 5],
    ['cancelled', 'cancelled', 'cancelled-by-sender', 0],
    ['declined', 'declined', 'declined-by-sender', 0],
  ])('maps %s to %s', (status, outcome, reason, worldsRequired) => {
    expect(inspect(pending({ worlds: 5 }), makeReceipt({ status }), NOW)).toEqual({
      kind: 'settle',
      outcome,
      reason,
      worldsRequired,
      quote: makeQuote({ worlds: 5 }),
      receipt: makeReceipt({ status }),
      decidedAt: NOW,
    });
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['another quote', { quoteId: 'quote-2' }, 'wrong-quote'],
    ['another account', { owner: 'captain-2' }, 'wrong-owner'],
    ['an account differing by case', { owner: 'Captain-1' }, 'wrong-owner'],
    ['another universe', { realm: 'realm-2' }, 'wrong-realm'],
    ['a cent too little', { totalCents: 1199 }, 'wrong-amount'],
    ['a cent too much', { totalCents: 1201 }, 'wrong-amount'],
  ])('rejects %s', (_label, patch, reason) => {
    expect(inspect(pending(), { ...makeReceipt(), ...patch }, NOW)).toEqual({
      kind: 'reject',
      reason,
      issues: [],
    });
  });

  it('applies the same identity checks to cancellations', () => {
    const foreign = makeReceipt({ status: 'cancelled', owner: 'captain-2' });
    expect(inspect(pending(), foreign, NOW)).toMatchObject({ reason: 'wrong-owner' });
  });

  it('reports the first mismatch in a fixed order', () => {
    const wrong = makeReceipt({ owner: 'captain-2', realm: 'realm-2', totalCents: 1 });
    expect(inspect(pending(), wrong, NOW)).toMatchObject({ reason: 'wrong-owner' });
    expect(inspect(pending(), { ...wrong, quoteId: 'quote-2' }, NOW)).toMatchObject({
      reason: 'wrong-quote',
    });
  });

  it.each(['USD', 'GBP', 'eur'])('names the unexpected currency %s', (currency) => {
    expect(inspect(pending(), { ...makeReceipt(), currency }, NOW)).toEqual({
      kind: 'reject',
      reason: 'wrong-currency',
      issues: [{ field: 'currency', code: 'not-allowed' }],
    });
  });

  it('calls a receipt malformed when currency is not its only problem', () => {
    expect(
      inspect(pending(), { ...makeReceipt(), currency: 'USD', status: 'refunded' }, NOW),
    ).toMatchObject({ kind: 'reject', reason: 'malformed-receipt' });
  });

  it('rejects raw input without throwing', () => {
    for (const raw of [undefined, null, 'paid', 1, [], {}, { ...makeReceipt(), extra: true }]) {
      expect(inspect(pending(), raw, NOW)).toMatchObject({
        kind: 'reject',
        reason: 'malformed-receipt',
      });
    }
  });

  it('rejects a corrupted stored quote', () => {
    const state = pending({ expiresAt: CREATED });
    expect(inspect(state, makeReceipt(), NOW)).toEqual({
      kind: 'reject',
      reason: 'malformed-quote',
      issues: [{ field: 'expiresAt', code: 'out-of-range' }],
    });
  });
});

describe('server time', () => {
  it.each<[string, number, string]>([
    ['at creation', CREATED, 'awarded'],
    ['one millisecond before expiry', EXPIRES - 1, 'awarded'],
    ['exactly at expiry', EXPIRES, 'expired'],
    ['long after expiry', EXPIRES * 10, 'expired'],
  ])('settles a payment %s', (_label, nowMs, outcome) => {
    expect(expectSettle(pending(), makeReceipt(), nowMs).outcome).toBe(outcome);
  });

  it.each([0, CREATED, EXPIRES, Number.MAX_SAFE_INTEGER])('ignores the sender clock (%d)', (at) => {
    expect(expectSettle(pending(), makeReceipt({ at }), NOW).outcome).toBe('awarded');
    expect(expectSettle(pending(), makeReceipt({ at }), EXPIRES).outcome).toBe('expired');
  });

  it('separates a late payment from a late notice', () => {
    const paid = expectSettle(pending(), makeReceipt(), EXPIRES);
    expect(paid).toMatchObject({ reason: 'paid-after-expiry', worldsRequired: 0 });
    const cancelled = expectSettle(pending(), makeReceipt({ status: 'cancelled' }), EXPIRES);
    expect(cancelled).toMatchObject({ outcome: 'expired', reason: 'notice-after-expiry' });
  });

  it('rejects a server clock set before the quote', () => {
    expect(inspect(pending(), makeReceipt(), CREATED - 1)).toMatchObject({
      kind: 'reject',
      reason: 'clock-before-quote',
    });
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5])('rejects the clock %d', (nowMs) => {
    expect(inspect(pending(), makeReceipt(), nowMs)).toMatchObject({
      kind: 'reject',
      reason: 'invalid-clock',
    });
  });
});

describe('commit', () => {
  it('awards exactly one world and records what triggered it', () => {
    const state = pending();
    expect(commit(state, expectSettle(state, makeReceipt()), ['w-1'])).toEqual({
      ok: true,
      changed: true,
      state: {
        phase: 'awarded',
        quote: makeQuote(),
        receipt: makeReceipt(),
        worldIds: ['w-1'],
        settledAt: NOW,
      },
    });
  });

  it('awards five worlds in the order given', () => {
    const state = expectTerminal(pending({ worlds: 5 }), makeReceipt(), FIVE_WORLDS);
    expect(state).toMatchObject({ phase: 'awarded', worldIds: FIVE_WORLDS });
  });

  it('keeps its own frozen list of worlds', () => {
    const offered = ['w-1'];
    const state = expectTerminal(pending(), makeReceipt(), offered);
    offered[0] = 'w-9';
    offered.push('w-10');
    if (state.phase !== 'awarded') throw new Error('Expected an award');
    expect(state.worldIds).toEqual(['w-1']);
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.worldIds)).toBe(true);
  });

  it.each<[string, readonly string[], string]>([
    ['no world', [], 'wrong-world-count'],
    ['four worlds', FIVE_WORLDS.slice(0, 4), 'wrong-world-count'],
    ['six worlds', [...FIVE_WORLDS, 'w-6'], 'wrong-world-count'],
    ['a repeated world', ['w-1', 'w-2', 'w-3', 'w-4', 'w-1'], 'duplicate-world-id'],
    ['an empty world ID', ['w-1', 'w-2', '', 'w-4', 'w-5'], 'invalid-world-id'],
    ['a blank world ID', ['w-1', 'w-2', 'w-3', 'w-4', ' '], 'invalid-world-id'],
    ['a padded world ID', ['w-1', 'w-2', 'w-3', 'w-4', 'w-1 '], 'invalid-world-id'],
  ])('awards nothing for %s, then accepts a full list', (_label, worldIds, reason) => {
    const state = pending({ worlds: 5 });
    const decision = expectSettle(state, makeReceipt());
    const refused = commit(state, decision, worldIds);
    expect(refused).toEqual({ ok: false, reason, state });
    expect(refused.state).toBe(state);
    expect(commit(refused.state, decision, FIVE_WORLDS)).toMatchObject({
      ok: true,
      changed: true,
    });
  });

  it('refuses untyped world lists', () => {
    const state = pending();
    const decision = expectSettle(state, makeReceipt());
    const notAList = 'w-1' as unknown as readonly string[];
    expect(commit(state, decision, notAList)).toMatchObject({ reason: 'invalid-world-list' });
    const notStrings = [1] as unknown as readonly string[];
    expect(commit(state, decision, notStrings)).toMatchObject({ reason: 'invalid-world-id' });
    const sparse = new Array<string>(1);
    expect(commit(state, decision, sparse)).toMatchObject({ reason: 'invalid-world-id' });
  });

  it.each<[ReceiptStatus, number, string]>([
    ['cancelled', NOW, 'cancelled'],
    ['declined', NOW, 'declined'],
    ['paid', EXPIRES, 'expired'],
  ])('closes %s at %d as %s and never with worlds', (status, nowMs, phase) => {
    const state = pending();
    const receipt = makeReceipt({ status });
    const decision = expectSettle(state, receipt, nowMs);
    expect(commit(state, decision, ['w-1'])).toEqual({
      ok: false,
      reason: 'unexpected-worlds',
      state,
    });
    expect(commit(state, decision, [])).toEqual({
      ok: true,
      changed: true,
      state: { phase, quote: makeQuote(), receipt, settledAt: nowMs },
    });
  });

  it('refuses reject and closed decisions', () => {
    const state = pending();
    const rejected = inspect(state, makeReceipt({ owner: 'captain-2' }), NOW);
    expect(commit(state, rejected, ['w-1'])).toEqual({
      ok: false,
      reason: 'decision-not-committable',
      state,
    });

    const awarded = awardOne();
    const closed = inspect(awarded, makeReceipt({ id: 'receipt-2' }), NOW);
    expect(commit(awarded, closed, ['w-2'])).toEqual({
      ok: false,
      reason: 'decision-not-committable',
      state: awarded,
    });
  });
});

describe('guards repeated at commit', () => {
  it('refuses an outcome the receipt does not support', () => {
    const state = pending();
    const cancelled = expectSettle(state, makeReceipt({ status: 'cancelled' }));
    const forged: SettleDecision = {
      ...cancelled,
      outcome: 'awarded',
      reason: 'paid-in-time',
      worldsRequired: 1,
    };
    expect(commit(state, forged, ['w-1'])).toEqual({ ok: false, reason: 'stale-decision', state });
  });

  it('refuses an award whose decision time is past expiry or invalid', () => {
    const state = pending();
    const decision = expectSettle(state, makeReceipt());
    for (const decidedAt of [EXPIRES, CREATED - 1, Number.NaN]) {
      expect(commit(state, { ...decision, decidedAt }, ['w-1'])).toMatchObject({
        ok: false,
        reason: 'stale-decision',
      });
    }
  });

  it('refuses a receipt swapped after inspection', () => {
    const state = pending();
    const decision = expectSettle(state, makeReceipt());
    const swapped = { ...decision, receipt: makeReceipt({ owner: 'captain-2' }) };
    expect(commit(state, swapped, ['w-1'])).toMatchObject({ reason: 'stale-decision' });
  });

  it('refuses when any quoted term changed after inspection', () => {
    const decision = expectSettle(pending(), makeReceipt());
    const altered: readonly Partial<CharterQuote>[] = [
      { id: 'quote-2' },
      { owner: 'captain-2' },
      { realm: 'realm-2' },
      { worlds: 5 },
      { minimumGrade: 'E' },
      { totalCents: 1300 },
      { createdAt: CREATED + 1 },
      { expiresAt: EXPIRES + 1 },
    ];
    for (const patch of altered) {
      expect(commit(pending(patch), decision, ['w-1'])).toMatchObject({
        ok: false,
        reason: 'stale-decision',
      });
    }
  });

  it('refuses a replay decision against a pending charter', () => {
    const replay = inspect(awardOne(), makeReceipt(), NOW);
    expect(replay.kind).toBe('replay');
    expect(commit(pending(), replay, ['w-1'])).toMatchObject({ reason: 'stale-decision' });
  });
});

describe('replays', () => {
  it('recognises the applied receipt in every terminal phase, at any server time', () => {
    for (const state of everyTerminal()) {
      for (const nowMs of [0, NOW, EXPIRES * 10]) {
        expect(inspect(state, state.receipt, nowMs)).toEqual({
          kind: 'replay',
          reason: 'receipt-already-applied',
          phase: state.phase,
          receipt: state.receipt,
          decidedAt: nowMs,
        });
      }
    }
  });

  it('returns the original worlds and ignores new ones', () => {
    const initial = pending();
    const decision = expectSettle(initial, makeReceipt());
    const first = commit(initial, decision, ['w-1']);
    if (!first.ok) throw new Error(first.reason);

    const sameDecision = commit(first.state, decision, ['w-2']);
    expect(sameDecision).toEqual({ ok: true, changed: false, state: first.state });
    expect(sameDecision.state).toBe(first.state);

    const redelivered = inspect(first.state, makeReceipt(), EXPIRES + 1);
    const again = commit(first.state, redelivered, []);
    expect(again).toMatchObject({ ok: true, changed: false });
    expect(again.state).toBe(first.state);
    expect(again.state).toMatchObject({ worldIds: ['w-1'] });
  });

  it('keeps a late payment expired when the same receipt was first seen in time', () => {
    const initial = pending();
    const early = expectSettle(initial, makeReceipt(), EXPIRES - 1);
    const expired = expectTerminal(initial, makeReceipt(), [], EXPIRES);
    const result = commit(expired, early, ['w-1']);
    expect(result).toMatchObject({ ok: true, changed: false, state: { phase: 'expired' } });
    expect(result.state).toBe(expired);
  });

  it.each<[string, Partial<ReceiptEvent>]>([
    ['status', { status: 'cancelled' }],
    ['amount', { totalCents: 1300 }],
    ['quote', { quoteId: 'quote-2' }],
    ['account', { owner: 'captain-2' }],
    ['universe', { realm: 'realm-2' }],
    ['sender time', { at: SENDER_CLOCK + 1 }],
  ])('rejects a reused receipt ID with a different %s', (_label, patch) => {
    expect(inspect(awardOne(), makeReceipt(patch), NOW)).toEqual({
      kind: 'reject',
      reason: 'receipt-id-reused',
      issues: [],
    });
  });

  it('refuses to commit a conflicting receipt that reuses an applied ID', () => {
    const cancelled = expectSettle(pending(), makeReceipt({ status: 'cancelled' }));
    const awarded = awardOne();
    const result = commit(awarded, cancelled, []);
    expect(result).toMatchObject({ ok: false, reason: 'receipt-conflict' });
    expect(result.state).toBe(awarded);
  });
});

describe('closed charters', () => {
  it('never reopens, whatever a second receipt says', () => {
    for (const state of everyTerminal()) {
      for (const status of ['paid', 'cancelled', 'declined'] as const) {
        const receipt = makeReceipt({ id: 'receipt-2', status });
        const decision = inspect(state, receipt, NOW);
        expect(decision).toEqual({
          kind: 'closed',
          reason: `already-${state.phase}`,
          receipt,
          unmatchedPayment: status === 'paid',
          decidedAt: NOW,
        });
        expect(commit(state, decision, ['w-2']).state).toBe(state);
      }
    }
  });

  it('still rejects a foreign receipt instead of revealing the phase', () => {
    const foreign = makeReceipt({ id: 'receipt-2', owner: 'captain-2' });
    expect(inspect(awardOne(), foreign, NOW)).toMatchObject({
      kind: 'reject',
      reason: 'wrong-owner',
    });
  });
});

describe('overlapping events', () => {
  const events: readonly ReceiptEvent[] = [
    makeReceipt({ id: 'receipt-paid', status: 'paid' }),
    makeReceipt({ id: 'receipt-cancelled', status: 'cancelled' }),
    makeReceipt({ id: 'receipt-declined', status: 'declined' }),
  ];

  it('lets only the first commit win when all were inspected as pending', () => {
    for (const winner of events) {
      const initial = pending();
      const decisions = events.map((event) => expectSettle(initial, event));
      const worldsFor = (event: ReceiptEvent): readonly string[] =>
        event.status === 'paid' ? ['w-1'] : [];

      const settled = expectTerminal(initial, winner, worldsFor(winner));
      for (const decision of decisions) {
        const result = commit(settled, decision, worldsFor(decision.receipt));
        expect(result.state).toBe(settled);
        if (decision.receipt.id === winner.id) {
          expect(result).toMatchObject({ ok: true, changed: false });
        } else {
          expect(result).toMatchObject({ ok: false, reason: 'already-closed' });
        }
      }
    }
  });

  it('awards once when two payments overlap, and flags the second', () => {
    const initial = pending();
    const second = makeReceipt({ id: 'receipt-2' });
    const secondDecision = expectSettle(initial, second);
    const settled = expectTerminal(initial, makeReceipt(), ['w-1']);

    expect(commit(settled, secondDecision, ['w-2'])).toEqual({
      ok: false,
      reason: 'already-closed',
      state: settled,
    });
    expect(inspect(settled, second, NOW)).toMatchObject({
      kind: 'closed',
      reason: 'already-awarded',
      unmatchedPayment: true,
    });
  });
});

describe('lapse', () => {
  it('expires an unanswered quote only once the server reaches its deadline', () => {
    const state = pending();
    expect(lapse(state, EXPIRES - 1)).toBe(state);
    expect(lapse(state, EXPIRES)).toEqual({
      phase: 'expired',
      quote: makeQuote(),
      receipt: null,
      settledAt: EXPIRES,
    });
  });

  it('leaves terminal states and invalid clocks alone', () => {
    for (const state of everyTerminal()) expect(lapse(state, EXPIRES * 2)).toBe(state);
    const state = pending();
    expect(lapse(state, Number.NaN)).toBe(state);
    expect(lapse(state, Number.POSITIVE_INFINITY)).toBe(state);
  });

  it('beats a payment inspected earlier but committed later', () => {
    const initial = pending();
    const decision = expectSettle(initial, makeReceipt(), EXPIRES - 1);
    const expired = lapse(initial, EXPIRES);
    const result = commit(expired, decision, ['w-1']);
    expect(result).toMatchObject({ ok: false, reason: 'already-closed' });
    expect(result.state).toBe(expired);
    expect(inspect(expired, makeReceipt(), EXPIRES)).toMatchObject({
      kind: 'closed',
      reason: 'already-expired',
      unmatchedPayment: true,
    });
  });
});

describe('purity', () => {
  it('works on frozen inputs and repeats itself exactly', () => {
    const state: PendingState = Object.freeze({
      phase: 'pending' as const,
      quote: Object.freeze(makeQuote({ worlds: 5 })),
    });
    const receipt = Object.freeze(makeReceipt());
    const worldIds = Object.freeze([...FIVE_WORLDS]);

    const run = () => commit(state, inspect(state, receipt, NOW), worldIds);
    const first = run();
    expect(first).toMatchObject({ ok: true, changed: true });
    expect(run()).toEqual(first);

    const settled = first.state;
    expect(commit(settled, inspect(settled, receipt, NOW), worldIds).state).toBe(settled);
  });

  it('leaves mutable inputs untouched', () => {
    const state = pending();
    const receipt = makeReceipt();
    const worldIds = ['w-1'];
    commit(state, inspect(state, receipt, NOW), worldIds);
    expect(state).toEqual(pending());
    expect(receipt).toEqual(makeReceipt());
    expect(worldIds).toEqual(['w-1']);
    expect(Object.isFrozen(state.quote)).toBe(false);
  });

  it('survives storage as JSON', () => {
    const stored = JSON.parse(JSON.stringify(awardOne())) as TerminalState;
    expect(stored).toEqual(awardOne());
    expect(inspect(stored, makeReceipt(), NOW).kind).toBe('replay');
  });
});
