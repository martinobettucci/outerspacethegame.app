/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  advanceReceipt,
  lockReceipt,
  newReceipt,
  ReceiptError,
  type NewReceiptInput,
  type Receipt,
  type ReceiptChange,
  type ReceiptPhase,
} from '../../../src/custody/receiptWrites.js';

const RECEIPT_ID = '00000000-0000-4000-8000-00000000000a';
const UNIVERSE = '00000000-0000-4000-8000-00000000000b';
const OWNER = '00000000-0000-4000-8000-00000000000c';
const REQUEST = '00000000-0000-4000-8000-00000000000d';
const SUBJECT = '00000000-0000-4000-8000-00000000000e';
const HOST = '00000000-0000-4000-8000-00000000000f';
const STRANGER = '00000000-0000-4000-8000-0000000000aa';
const OTHER = '00000000-0000-4000-8000-0000000000bb';

const ORDERED = 1_800_000_000_000;
const DUE = ORDERED + 60_000;
const SEALED = DUE;
const UNLOCK = SEALED + 60 * 86400000;

const INSERT_RECEIPT = /^INSERT INTO custody_receipts .* ON CONFLICT DO NOTHING RETURNING \*$/;
const BY_REQUEST = /^SELECT \* FROM custody_receipts WHERE owner_id = \$1 AND request_id = \$2$/;
const ACTIVE =
  /^SELECT id FROM custody_receipts WHERE \(kind = \$1 OR \(\$1 IN \('article','card'\) AND kind IN \('article','card'\)\)\) AND subject_id = \$2 AND phase IN \('packing', 'sealed'\)$/;
const LOCK = /^SELECT \* FROM custody_receipts WHERE id = \$1 FOR UPDATE$/;
const UPDATE =
  /^UPDATE custody_receipts SET .* WHERE id = \$1 AND universe = \$2 AND owner_id = \$3 AND kind = \$4 AND subject_id = \$5 AND phase = \$6 AND revision = \$7 RETURNING \*$/;
const INSERT_EVENT = /^INSERT INTO custody_events \(receipt_id, revision, phase, at_ms, reason\) VALUES/;

type Row = Record<string, unknown>;

interface Step {
  readonly sql: RegExp;
  readonly params?: readonly unknown[];
  readonly rows?: readonly Row[];
  readonly fails?: Error;
}

/** Accepts exactly the scripted queries, in order; `done` checks none is missing. */
function scripted(...steps: Step[]): { c: PoolClient; done: () => void } {
  const pending = [...steps];
  const query = async (text: string, params: readonly unknown[] = []) => {
    const sql = text.replace(/\s+/g, ' ').trim();
    const step = pending.shift();
    if (step === undefined) throw new Error(`Unexpected query: ${sql}`);
    expect(sql).toMatch(step.sql);
    expect(sql).not.toMatch(/\b(?:BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\b|DO UPDATE/i);
    expect(new Set(sql.match(/\$\d+/g) ?? []).size).toBe(params.length);
    if (step.params !== undefined) expect(params).toEqual(step.params);
    if (step.fails !== undefined) throw step.fails;
    const rows = step.rows ?? [];
    return { rows, rowCount: rows.length };
  };
  return {
    c: { query } as unknown as PoolClient,
    done: () => expect(pending).toHaveLength(0),
  };
}

/** A stored row, with bigint columns as strings like node-postgres returns them. */
function row(overrides: Row = {}): Row {
  return {
    id: RECEIPT_ID,
    universe: UNIVERSE,
    owner_id: OWNER,
    request_id: REQUEST,
    kind: 'ship',
    subject_id: SUBJECT,
    host_id: HOST,
    label: 'Survey ship',
    phase: 'packing',
    revision: 0,
    ordered_ms: String(ORDERED),
    due_ms: String(DUE),
    sealed_ms: null,
    unlock_ms: null,
    ended_ms: null,
    recipient_id: null,
    reason: null,
    maker_state: 'account',
    maker_id: OTHER,
    share_bp: 500,
    ...overrides,
  };
}

const packing: Receipt = {
  id: RECEIPT_ID,
  universe: UNIVERSE,
  ownerId: OWNER,
  requestId: REQUEST,
  kind: 'ship',
  subjectId: SUBJECT,
  hostId: HOST,
  label: 'Survey ship',
  phase: 'packing',
  revision: 0,
  orderedMs: ORDERED,
  dueMs: DUE,
  sealedMs: null,
  unlockMs: null,
  endedMs: null,
  recipientId: null,
  reason: null,
  maker: { state: 'account', makerId: OTHER, shareBp: 500 },
};

const sealed: Receipt = {
  ...packing,
  phase: 'sealed',
  revision: 1,
  sealedMs: SEALED,
  unlockMs: UNLOCK,
};

const sealedColumns: Row = {
  phase: 'sealed',
  revision: 1,
  sealed_ms: String(SEALED),
  unlock_ms: String(UNLOCK),
};

const input: NewReceiptInput = {
  universe: UNIVERSE,
  ownerId: OWNER,
  requestId: REQUEST,
  kind: 'ship',
  subjectId: SUBJECT,
  hostId: HOST,
  label: 'Survey ship',
  orderedMs: ORDERED,
  dueMs: DUE,
  maker: { state: 'account', makerId: OTHER, shareBp: 500 },
};

const INSERT_PARAMS = [UNIVERSE, OWNER, REQUEST, 'ship', SUBJECT, HOST, 'Survey ship', ORDERED, DUE,
  'account', OTHER, 500];

/** The identity and state an update must match before it writes. */
function expectedState(receipt: Receipt): unknown[] {
  return [RECEIPT_ID, UNIVERSE, OWNER, 'ship', SUBJECT, receipt.phase, receipt.revision];
}

async function refusal(work: Promise<unknown>): Promise<ReceiptError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof ReceiptError) return error;
    throw error;
  }
  throw new Error('Expected a ReceiptError');
}

describe('newReceipt', () => {
  it('creates a packing receipt and exactly one event', async () => {
    const { c, done } = scripted(
      { sql: INSERT_RECEIPT, params: INSERT_PARAMS, rows: [row()] },
      { sql: INSERT_EVENT, params: [RECEIPT_ID, 0, 'packing', ORDERED, null] },
    );
    expect(await newReceipt(c, input)).toEqual({ receipt: packing, created: true });
    done();
  });

  it('returns the original without an event when a request is replayed after advancing', async () => {
    const { c, done } = scripted(
      { sql: INSERT_RECEIPT },
      { sql: BY_REQUEST, params: [OWNER, REQUEST], rows: [row(sealedColumns)] },
    );
    const replay = { ...input, label: 'Renamed', orderedMs: ORDERED + 9, dueMs: DUE + 9 };
    expect(await newReceipt(c, replay)).toEqual({ receipt: sealed, created: false });
    done();
  });

  it('recognises a replay whose ids use uppercase letters', async () => {
    const { c, done } = scripted(
      { sql: INSERT_RECEIPT, params: INSERT_PARAMS },
      { sql: BY_REQUEST, params: [OWNER, REQUEST], rows: [row()] },
    );
    const replay = {
      ...input,
      universe: UNIVERSE.toUpperCase(),
      ownerId: OWNER.toUpperCase(),
      requestId: REQUEST.toUpperCase(),
      subjectId: SUBJECT.toUpperCase(),
      hostId: HOST.toUpperCase(),
    };
    expect((await newReceipt(c, replay)).created).toBe(false);
    done();
  });

  it.each<[string, Row]>([
    ['kind', { kind: 'unit' }],
    ['subject', { subject_id: OTHER }],
    ['host', { host_id: OTHER }],
    ['universe', { universe: OTHER }],
  ])('refuses a request id already used with another %s', async (_name, stored) => {
    const { c, done } = scripted({ sql: INSERT_RECEIPT }, { sql: BY_REQUEST, rows: [row(stored)] });
    const error = await refusal(newReceipt(c, input));
    expect(error.code).toBe('request_conflict');
    expect(error.receiptId).toBe(RECEIPT_ID);
    done();
  });

  it('reports a subject held by another request as a duplicate, not a replay', async () => {
    const { c, done } = scripted(
      { sql: INSERT_RECEIPT },
      { sql: BY_REQUEST },
      { sql: ACTIVE, params: ['ship', SUBJECT], rows: [{ id: OTHER }] },
    );
    const error = await refusal(newReceipt(c, input));
    expect(error.code).toBe('subject_active');
    expect(error.receiptId).toBe(OTHER);
    done();
  });

  it('asks for a retry when the conflicting receipt ended meanwhile', async () => {
    const { c, done } = scripted({ sql: INSERT_RECEIPT }, { sql: BY_REQUEST }, { sql: ACTIVE });
    expect((await refusal(newReceipt(c, input))).code).toBe('concurrent_change');
    done();
  });

  it.each<[string, Partial<NewReceiptInput>]>([
    ['a malformed id', { subjectId: 'ship-1' }],
    ['an unknown kind', { kind: 'planet' as NewReceiptInput['kind'] }],
    ['a blank label', { label: '  ' }],
    ['a fractional time', { orderedMs: ORDERED + 0.5 }],
    ['an unsafe time', { dueMs: Number.MAX_SAFE_INTEGER + 1 }],
    ['a negative time', { orderedMs: -1 }],
    ['a due time at admission', { dueMs: ORDERED }],
    ['a world held elsewhere', { kind: 'world' }],
    ['an item with no physical host', { subjectId: HOST }],
    ['an excessive label', { label: 'x'.repeat(161) }],
    ['a due time before the order', { dueMs: ORDERED - 1 }],
  ])('refuses %s before any query', async (_name, invalid) => {
    const { c } = scripted();
    expect((await refusal(newReceipt(c, { ...input, ...invalid }))).code).toBe('invalid_input');
  });
});

describe('lockReceipt', () => {
  it('locks the row and maps every column', async () => {
    const stored = row({
      ...sealedColumns,
      phase: 'released',
      revision: 2,
      ended_ms: String(UNLOCK),
      recipient_id: STRANGER,
    });
    const { c, done } = scripted({ sql: LOCK, params: [RECEIPT_ID], rows: [stored] });
    expect(await lockReceipt(c, RECEIPT_ID)).toEqual({
      ...sealed,
      phase: 'released',
      revision: 2,
      endedMs: UNLOCK,
      recipientId: STRANGER,
    });
    done();
  });

  it('returns null when the receipt does not exist', async () => {
    const { c, done } = scripted({ sql: LOCK });
    expect(await lockReceipt(c, RECEIPT_ID)).toBeNull();
    done();
  });

  it('refuses a malformed id before any query', async () => {
    const { c } = scripted();
    expect((await refusal(lockReceipt(c, 'nope'))).code).toBe('invalid_input');
  });

  it.each<[string, Row]>([
    ['an unsafe time', { due_ms: '9007199254740993' }],
    ['an unknown phase', { phase: 'melted' }],
    ['an unknown kind', { kind: 'planet' }],
  ])('refuses a stored row with %s', async (_name, stored) => {
    const { c } = scripted({ sql: LOCK, rows: [row(stored)] });
    expect((await refusal(lockReceipt(c, RECEIPT_ID))).code).toBe('corrupt_row');
  });
});

describe('advanceReceipt', () => {
  it('seals exactly at the due time and records one event', async () => {
    const { c, done } = scripted(
      {
        sql: UPDATE,
        params: [...expectedState(packing), 'sealed', DUE, UNLOCK, null, null, null],
        rows: [row({ ...sealedColumns, sealed_ms: String(DUE) })],
      },
      { sql: INSERT_EVENT, params: [RECEIPT_ID, 1, 'sealed', DUE, null] },
    );
    const change: ReceiptChange = { phase: 'sealed', atMs: DUE, unlockMs: UNLOCK };
    expect(await advanceReceipt(c, packing, change)).toEqual({ ...sealed, sealedMs: DUE });
    done();
  });

  it.each<[string, number, string]>([
    ['the owner before unlock', UNLOCK - 1, OWNER],
    ['another recipient exactly at unlock', UNLOCK, STRANGER],
  ])('releases to %s', async (_name, atMs, recipientId) => {
    const { c, done } = scripted(
      {
        sql: UPDATE,
        params: [...expectedState(sealed), 'released', null, null, atMs, recipientId, null],
        rows: [
          row({
            ...sealedColumns,
            phase: 'released',
            revision: 2,
            ended_ms: String(atMs),
            recipient_id: recipientId,
          }),
        ],
      },
      { sql: INSERT_EVENT, params: [RECEIPT_ID, 2, 'released', atMs, null] },
    );
    expect(await advanceReceipt(c, sealed, { phase: 'released', atMs, recipientId })).toEqual({
      ...sealed,
      phase: 'released',
      revision: 2,
      endedMs: atMs,
      recipientId,
    });
    done();
  });

  it.each<['lost' | 'interrupted' | 'conquered', Receipt, Row]>([
    ['interrupted', packing, {}],
    ['lost', packing, {}],
    ['conquered', packing, {}],
    ['lost', sealed, sealedColumns],
    ['conquered', sealed, sealedColumns],
  ])('records %s with its reason', async (phase, before, columns) => {
    const atMs = SEALED + 1;
    const reason = 'Depot breached';
    const revision = before.revision + 1;
    const { c, done } = scripted(
      {
        sql: UPDATE,
        params: [...expectedState(before), phase, null, null, atMs, null, reason],
        rows: [row({ ...columns, phase, revision, ended_ms: String(atMs), reason })],
      },
      { sql: INSERT_EVENT, params: [RECEIPT_ID, revision, phase, atMs, reason] },
    );
    expect(await advanceReceipt(c, before, { phase, atMs, reason })).toEqual({
      ...before,
      phase,
      revision,
      endedMs: atMs,
      reason,
    });
    done();
  });

  it.each<[string, Receipt, ReceiptChange, string]>([
    [
      'late settlement uses the due time',
      packing,
      { phase: 'sealed', atMs: DUE + 1, unlockMs: UNLOCK + 1 },
      'invalid_input',
    ],
    [
      'a shortened minter restriction',
      packing,
      { phase: 'sealed', atMs: DUE, unlockMs: UNLOCK - 1 },
      'invalid_input',
    ],
    ['sealing before due', packing, { phase: 'sealed', atMs: DUE - 1, unlockMs: UNLOCK }, 'too_early'],
    [
      'an unlock equal to sealing',
      packing,
      { phase: 'sealed', atMs: DUE, unlockMs: DUE },
      'invalid_input',
    ],
    [
      'sealing twice',
      sealed,
      { phase: 'sealed', atMs: UNLOCK, unlockMs: UNLOCK + 1 },
      'transition_refused',
    ],
    [
      'release while packing',
      packing,
      { phase: 'released', atMs: UNLOCK, recipientId: OWNER },
      'transition_refused',
    ],
    [
      'a stranger before unlock',
      sealed,
      { phase: 'released', atMs: UNLOCK - 1, recipientId: STRANGER },
      'recipient_locked',
    ],
    [
      'a malformed recipient',
      sealed,
      { phase: 'released', atMs: UNLOCK, recipientId: 'bob' },
      'invalid_input',
    ],
    [
      'release dated before sealing',
      sealed,
      { phase: 'released', atMs: SEALED - 1, recipientId: OWNER },
      'too_early',
    ],
    [
      'a sealed row without unlock',
      { ...sealed, unlockMs: null },
      { phase: 'released', atMs: UNLOCK, recipientId: OWNER },
      'corrupt_row',
    ],
    [
      'interruption once sealed',
      sealed,
      { phase: 'interrupted', atMs: UNLOCK, reason: 'Raid' },
      'transition_refused',
    ],
    [
      'loss dated before the order',
      packing,
      { phase: 'lost', atMs: ORDERED - 1, reason: 'Raid' },
      'too_early',
    ],
    ['a blank reason', packing, { phase: 'lost', atMs: DUE, reason: ' ' }, 'invalid_input'],
    ['a fractional time', packing, { phase: 'lost', atMs: DUE + 0.5, reason: 'Raid' }, 'invalid_input'],
  ])('refuses %s before any query', async (_name, before, change, code) => {
    const { c } = scripted();
    expect((await refusal(advanceReceipt(c, before, change))).code).toBe(code);
  });

  it.each<ReceiptPhase>(['released', 'interrupted', 'lost', 'conquered'])(
    'refuses every change once %s',
    async (phase) => {
      const ended: Receipt = { ...sealed, phase, revision: 2, endedMs: UNLOCK };
      const atMs = UNLOCK + 1;
      const changes: ReceiptChange[] = [
        { phase: 'sealed', atMs, unlockMs: atMs + 1 },
        { phase: 'released', atMs, recipientId: OWNER },
        { phase: 'interrupted', atMs, reason: 'Raid' },
        { phase: 'lost', atMs, reason: 'Raid' },
        { phase: 'conquered', atMs, reason: 'Raid' },
      ];
      for (const change of changes) {
        const { c } = scripted();
        expect((await refusal(advanceReceipt(c, ended, change))).code).toBe('transition_refused');
      }
    },
  );

  it('records no event when the stored receipt has moved on', async () => {
    const { c, done } = scripted({ sql: UPDATE });
    const change: ReceiptChange = { phase: 'lost', atMs: DUE, reason: 'Raid' };
    const error = await refusal(advanceReceipt(c, packing, change));
    expect(error.code).toBe('stale_receipt');
    expect(error.receiptId).toBe(RECEIPT_ID);
    done();
  });

  it('lets an event failure reach the caller for rollback', async () => {
    const failure = new Error('duplicate key');
    const { c, done } = scripted(
      { sql: UPDATE, rows: [row(sealedColumns)] },
      { sql: INSERT_EVENT, fails: failure },
    );
    const change: ReceiptChange = { phase: 'sealed', atMs: SEALED, unlockMs: UNLOCK };
    await expect(advanceReceipt(c, packing, change)).rejects.toBe(failure);
    done();
  });
});
