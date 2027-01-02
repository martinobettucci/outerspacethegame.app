/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { describe, expect, it } from 'vitest';

import {
  decideGroundReturn,
  GROUND_RETURN_MESSAGES,
  GROUND_RETURN_REFUSAL_CODES,
} from './groundReturn.js';
import type {
  GroundInventoryRow,
  GroundReturnRefusalCode,
  GroundReturnRequest,
  GroundShipment,
} from './groundReturn.js';

const ARTICLE = 'inventory-7f3';
const PORT = 'port-kestrel';
const ADA = 'officer-ada';
const BEA = 'officer-bea';
const DISABLED = 'officer-disabled';
const DELETED = 'officer-deleted';
const UNKNOWN = 'officer-unknown';
const UNLOCK = 1_800_000_000_000;

const SHIPMENT: GroundShipment = {
  id: ARTICLE,
  owner: ADA,
  kind: 'article',
  host: PORT,
  version: 4,
  phase: 'sealed',
  unlockMs: UNLOCK,
};

const ROW: GroundInventoryRow = {
  id: ARTICLE,
  owner: ADA,
  kind: 'article',
  host: PORT,
  exists: true,
  moved: false,
  listed: false,
};

/** A valid transfer from Ada to Bea at the exact unlock instant. */
const TRANSFER: GroundReturnRequest = {
  shipment: SHIPMENT,
  row: ROW,
  actor: ADA,
  recipient: BEA,
  roster: [
    { id: ADA, exists: true, disabled: false },
    { id: BEA, exists: true, disabled: false },
    { id: DISABLED, exists: true, disabled: true },
    { id: DELETED, exists: false, disabled: false },
  ],
  nowMs: UNLOCK,
  expectedVersion: 4,
};

function withShipment(request: GroundReturnRequest, patch: Partial<GroundShipment>): GroundReturnRequest {
  if (request.shipment === null) return request;
  return { ...request, shipment: { ...request.shipment, ...patch } };
}

function withRow(request: GroundReturnRequest, patch: Partial<GroundInventoryRow>): GroundReturnRequest {
  if (request.row === null) return request;
  return { ...request, row: { ...request.row, ...patch } };
}

function refusal(code: GroundReturnRefusalCode) {
  return { outcome: 'refused', code, message: GROUND_RETURN_MESSAGES[code] };
}

describe('accepted decisions', () => {
  it('transfers ownership in place with a claim at the same port', () => {
    expect(decideGroundReturn(TRANSFER)).toStrictEqual({
      outcome: 'transferred',
      inventoryId: ARTICLE,
      kind: 'article',
      host: PORT,
      owner: BEA,
      phase: 'released',
      fromVersion: 4,
      toVersion: 5,
      claim: {
        inventoryId: ARTICLE,
        version: 5,
        kind: 'article',
        port: PORT,
        collector: BEA,
      },
    });
  });

  it.each([
    { name: 'omitted', recipient: undefined },
    { name: 'explicitly the officer', recipient: ADA },
  ])('retains the same inventory id without a claim: recipient $name', ({ recipient }) => {
    expect(decideGroundReturn({ ...TRANSFER, recipient })).toStrictEqual({
      outcome: 'retained',
      inventoryId: ARTICLE,
      kind: 'article',
      host: PORT,
      owner: ADA,
      phase: 'released',
      fromVersion: 4,
      toVersion: 5,
    });
  });

  it('preserves the card kind', () => {
    const request = withRow(withShipment(TRANSFER, { kind: 'card' }), { kind: 'card' });
    expect(decideGroundReturn(request)).toMatchObject({
      outcome: 'transferred',
      kind: 'card',
      claim: { kind: 'card' },
    });
  });

  it('does not disclose the previous owner in the claim', () => {
    const decision = decideGroundReturn(TRANSFER);
    if (decision.outcome !== 'transferred') throw new Error('Expected a transfer');
    expect(JSON.stringify(decision.claim)).not.toContain(ADA);
  });
});

describe('time lock', () => {
  it.each([
    { name: 'transfer', recipient: BEA, accepted: 'transferred' },
    { name: 'retain', recipient: undefined, accepted: 'retained' },
  ])('opens exactly at the unlock instant: $name', ({ recipient, accepted }) => {
    const at = (nowMs: number) => decideGroundReturn({ ...TRANSFER, recipient, nowMs });

    if (recipient === BEA) expect(at(UNLOCK - 1)).toStrictEqual(refusal('locked'));
    else expect(at(UNLOCK - 1).outcome).toBe('retained');
    expect(at(UNLOCK).outcome).toBe(accepted);
    expect(at(UNLOCK + 1).outcome).toBe(accepted);
  });
});

interface RefusalCase {
  readonly name: string;
  readonly code: GroundReturnRefusalCode;
  readonly request: GroundReturnRequest;
}

const REFUSALS: readonly RefusalCase[] = [
  { name: 'NaN clock', code: 'invalid_request', request: { ...TRANSFER, nowMs: Number.NaN } },
  { name: 'fractional clock', code: 'invalid_request', request: { ...TRANSFER, nowMs: UNLOCK + 0.5 } },
  { name: 'infinite clock', code: 'invalid_request', request: { ...TRANSFER, nowMs: Infinity } },
  { name: 'negative clock', code: 'invalid_request', request: { ...TRANSFER, nowMs: -1 } },
  { name: 'fractional revision', code: 'invalid_request', request: { ...TRANSFER, expectedVersion: 4.5 } },
  { name: 'older revision', code: 'stale_revision', request: { ...TRANSFER, expectedVersion: 3 } },
  { name: 'future revision', code: 'stale_revision', request: { ...TRANSFER, expectedVersion: 5 } },
  { name: 'packing', code: 'not_sealed', request: withShipment(TRANSFER, { phase: 'packing' }) },
  { name: 'lost', code: 'lost', request: withShipment(TRANSFER, { phase: 'lost' }) },
  { name: 'conquered', code: 'conquered', request: withShipment(TRANSFER, { phase: 'conquered' }) },
  { name: 'released', code: 'already_released', request: withShipment(TRANSFER, { phase: 'released' }) },
  { name: 'no row', code: 'proof_missing', request: { ...TRANSFER, row: null } },
  { name: 'destroyed row', code: 'proof_missing', request: withRow(TRANSFER, { exists: false }) },
  { name: 'other article', code: 'proof_missing', request: withRow(TRANSFER, { id: 'other' }) },
  { name: 'captured row', code: 'proof_missing', request: withRow(TRANSFER, { owner: BEA }) },
  { name: 'other kind', code: 'proof_missing', request: withRow(TRANSFER, { kind: 'card' }) },
  { name: 'other world', code: 'proof_missing', request: withRow(TRANSFER, { host: 'elsewhere' }) },
  {
    name: 'corrupt unlock',
    code: 'proof_missing',
    request: withShipment(TRANSFER, { unlockMs: Number.NaN }),
  },
  {
    name: 'exhausted revision',
    code: 'proof_missing',
    request: {
      ...withShipment(TRANSFER, { version: Number.MAX_SAFE_INTEGER }),
      expectedVersion: Number.MAX_SAFE_INTEGER,
    },
  },
  { name: 'moved', code: 'moved', request: withRow(TRANSFER, { moved: true }) },
  { name: 'listed', code: 'exchange_active', request: withRow(TRANSFER, { listed: true }) },
  {
    name: 'unknown recipient',
    code: 'recipient_unavailable',
    request: { ...TRANSFER, recipient: UNKNOWN },
  },
  {
    name: 'disabled recipient',
    code: 'recipient_unavailable',
    request: { ...TRANSFER, recipient: DISABLED },
  },
  {
    name: 'deleted recipient',
    code: 'recipient_unavailable',
    request: { ...TRANSFER, recipient: DELETED },
  },
  { name: 'empty recipient', code: 'recipient_unavailable', request: { ...TRANSFER, recipient: '' } },
];

describe('refusals', () => {
  it.each(REFUSALS)('$name -> $code', ({ code, request }) => {
    expect(decideGroundReturn(request)).toStrictEqual(refusal(code));
  });

  it.each([UNKNOWN, DISABLED, DELETED, BEA, ''])(
    'gives officer "%s" the same answer whether or not the record exists',
    (actor) => {
      const request = { ...TRANSFER, actor };
      const answers = [
        decideGroundReturn(request),
        decideGroundReturn({ ...request, shipment: null, row: null }),
        decideGroundReturn({ ...request, expectedVersion: 99 }),
        decideGroundReturn(withShipment(request, { phase: 'conquered' })),
      ];
      for (const answer of answers) expect(answer).toStrictEqual(refusal('unavailable'));
    },
  );

  it('gives a known officer that same answer when the record is missing', () => {
    expect(decideGroundReturn({ ...TRANSFER, shipment: null })).toStrictEqual(refusal('unavailable'));
  });

  it('refuses a disabled owner', () => {
    const roster = [{ id: ADA, exists: true, disabled: true }];
    expect(decideGroundReturn({ ...TRANSFER, roster })).toStrictEqual(refusal('unavailable'));
  });

  it('fails closed on contradictory roster entries, in either order', () => {
    const conflict = { id: BEA, exists: true, disabled: true };
    for (const roster of [
      [...TRANSFER.roster, conflict],
      [conflict, ...TRANSFER.roster],
    ]) {
      expect(decideGroundReturn({ ...TRANSFER, roster })).toStrictEqual(refusal('recipient_unavailable'));
    }
  });
});

describe('messages', () => {
  it.each(GROUND_RETURN_REFUSAL_CODES)('%s is short and available in both languages', (code) => {
    const { fr, en } = GROUND_RETURN_MESSAGES[code];
    for (const text of [fr, en]) {
      expect(text.trim()).not.toBe('');
      expect(text.length).toBeLessThanOrEqual(40);
    }
  });

  it.each(REFUSALS)('$name exposes no identifier', ({ request }) => {
    const serialized = JSON.stringify(decideGroundReturn(request));
    for (const id of [ARTICLE, PORT, ADA, BEA, DISABLED, DELETED, UNKNOWN]) {
      expect(serialized).not.toContain(id);
    }
  });
});

interface Fault {
  readonly code: GroundReturnRefusalCode;
  readonly apply: (request: GroundReturnRequest) => GroundReturnRequest;
}

/** One fault per precedence step, each on its own field so that all combine. */
const FAULTS: readonly Fault[] = [
  { code: 'invalid_request', apply: (r) => ({ ...r, expectedVersion: -1 }) },
  { code: 'unavailable', apply: (r) => ({ ...r, actor: UNKNOWN }) },
  { code: 'stale_revision', apply: (r) => withShipment(r, { version: 9 }) },
  { code: 'lost', apply: (r) => withShipment(r, { phase: 'lost' }) },
  { code: 'proof_missing', apply: (r) => withRow(r, { exists: false }) },
  { code: 'moved', apply: (r) => withRow(r, { moved: true }) },
  { code: 'exchange_active', apply: (r) => withRow(r, { listed: true }) },
  { code: 'locked', apply: (r) => withShipment(r, { unlockMs: UNLOCK + 1 }) },
  { code: 'recipient_unavailable', apply: (r) => ({ ...r, recipient: UNKNOWN }) },
];

describe('precedence', () => {
  const pairs = FAULTS.flatMap((first, index) =>
    FAULTS.slice(index + 1).map((second) => ({
      winner: first.code,
      other: second.code,
      request: second.apply(first.apply(TRANSFER)),
    })),
  );

  it.each(pairs)('$winner wins over $other', ({ winner, request }) => {
    expect(decideGroundReturn(request)).toStrictEqual(refusal(winner));
  });
});

/** Mulberry32: a small seeded generator, so every run sees the same examples. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, rank: random() }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}

function frozen(request: GroundReturnRequest): GroundReturnRequest {
  if (request.shipment !== null) Object.freeze(request.shipment);
  if (request.row !== null) Object.freeze(request.row);
  request.roster.forEach((account) => Object.freeze(account));
  Object.freeze(request.roster);
  return Object.freeze(request);
}

describe('seeded random examples', () => {
  it('follows precedence, ignores roster order and never moves or clones', () => {
    const random = seededRandom(20_260_101);
    const seen = new Set<string>();

    for (let example = 0; example < 1_000; example += 1) {
      const toSelf = random() < 0.5;
      let request: GroundReturnRequest = {
        ...TRANSFER,
        recipient: toSelf ? undefined : BEA,
        nowMs: UNLOCK + Math.floor(random() * 1_000),
      };
      // Keep the "locked" fault effective whatever the drawn clock.
      const nowMs = request.nowMs;
      const applied = FAULTS.filter(() => random() < 0.1);
      for (const fault of applied) request = fault.apply(request);
      if (applied.some(({ code }) => code === 'locked')) {
        request = withShipment(request, { unlockMs: nowMs + 1 });
      }

      const decision = decideGroundReturn(frozen(request));
      const reordered = frozen({ ...request, roster: shuffled(request.roster, random) });
      expect(decideGroundReturn(reordered)).toStrictEqual(decision);
      expect(decideGroundReturn(request)).toStrictEqual(decision);
      seen.add(decision.outcome);

      // The unavailable-recipient fault itself changes the destination.
      const self = (request.recipient ?? request.actor) === request.actor;
      const firstFault = applied.find((f) => f.code !== 'locked' || !self);
      if (firstFault !== undefined) {
        expect(decision).toStrictEqual(refusal(firstFault.code));
        continue;
      }

      expect(decision).toMatchObject({
        outcome: toSelf ? 'retained' : 'transferred',
        inventoryId: ARTICLE,
        host: PORT,
        owner: toSelf ? ADA : BEA,
      });
      expect('claim' in decision).toBe(!toSelf);
    }

    expect([...seen].sort()).toStrictEqual(['refused', 'retained', 'transferred']);
  });
});
