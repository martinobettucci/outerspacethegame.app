/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  CorruptReceiptHistoryError,
  readOpenReceipts,
  readReceipts,
  type ReceiptListOptions,
} from '../../../src/custody/receiptList.js';

type Row = Record<string, unknown>;

interface Call {
  text: string;
  values: readonly unknown[];
}

const OWNER = '11111111-1111-4111-8111-111111111111';
const UNIVERSE = '22222222-2222-4222-8222-222222222222';
const RECEIPT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const RECEIPT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const HOST = '44444444-4444-4444-8444-444444444444';
const RECIPIENT = '55555555-5555-4555-8555-555555555555';

/** Serves the scripted replies in order; any further query fails the test. */
function scriptedClient(...replies: Row[][]): { client: PoolClient; calls: Call[] } {
  const calls: Call[] = [];
  const query = async (text: unknown, values: unknown): Promise<{ rows: Row[] }> => {
    if (typeof text !== 'string' || !Array.isArray(values)) {
      throw new Error('Expected query(text, values)');
    }
    const rows = replies[calls.length];
    calls.push({ text: text.replace(/\s+/g, ' ').trim(), values });
    if (rows === undefined) throw new Error('Unscripted query');
    return { rows };
  };
  return { client: { query } as unknown as PoolClient, calls };
}

function onlyCall(calls: readonly Call[]): Call {
  const [call] = calls;
  if (call === undefined || calls.length !== 1) {
    throw new Error(`Expected exactly one query, received ${calls.length}`);
  }
  return call;
}

function relations(sql: string): string[] {
  const names = [...sql.matchAll(/\b(?:FROM|JOIN) (\w+)/g)].map((match) => match[1] ?? '');
  return [...new Set(names)].sort();
}

function placeholders(sql: string): string[] {
  return [...new Set([...sql.matchAll(/\$\d+/g)].map((match) => match[0]))].sort();
}

/** A packing receipt at revision 0 joined with its only event. */
function pageRow(overrides: Row = {}): Row {
  return {
    total: '1',
    id: RECEIPT_A,
    kind: 'ship',
    subject_id: SUBJECT,
    host_id: HOST,
    label: 'Kestrel',
    phase: 'packing',
    revision: 0,
    ordered_ms: '1700000000000',
    due_ms: '1700000060000',
    sealed_ms: null,
    unlock_ms: null,
    ended_ms: null,
    recipient_id: null,
    reason: null,
    maker_state: 'unrecorded',
    maker_name: null,
    maker_own: false,
    share_bp: 0,
    superseded: false,
    event_revision: 0,
    event_phase: 'packing',
    event_at_ms: '1700000000000',
    event_reason: null,
    ...overrides,
  };
}

/** The lone row returned when the requested page holds no receipt. */
function emptyPageRow(total: string): Row {
  const blank = Object.fromEntries(Object.keys(pageRow()).map((column) => [column, null]));
  return { ...blank, total };
}

function openRow(overrides: Row = {}): Row {
  return {
    id: RECEIPT_A,
    kind: 'unit',
    subject_id: SUBJECT,
    host_id: HOST,
    phase: 'packing',
    revision: 0,
    due_ms: '1700000060000',
    sealed_ms: null,
    unlock_ms: null,
    ...overrides,
  };
}

describe('readReceipts: query', () => {
  it('scopes one read-only statement by owner and universe', async () => {
    const { client, calls } = scriptedClient([emptyPageRow('0')]);
    await readReceipts(client, OWNER, UNIVERSE);

    const { text, values } = onlyCall(calls);
    expect(text).toContain('WHERE r.owner_id = $1::uuid AND r.universe = $2::uuid AND');
    expect(text).not.toContain(';');
    expect(text).not.toMatch(/\b(BEGIN|COMMIT|ROLLBACK|INSERT|UPDATE|DELETE)\b/i);
    expect(values).toEqual([OWNER, UNIVERSE, null, 24, 0]);
    expect(placeholders(text)).toEqual(['$1', '$2', '$3', '$4', '$5']);
  });

  it('reads the custody tables and the name of the maker, never a private column', async () => {
    const { client, calls } = scriptedClient([emptyPageRow('0')]);
    await readReceipts(client, OWNER, UNIVERSE);

    const { text } = onlyCall(calls);
    expect(relations(text)).toEqual(['counted', 'custody_events', 'custody_receipts', 'paged', 'players', 'scoped']);
    expect(text).not.toContain('request_id');
    // Once for the page, once for a later receipt of the same owner.
    expect(text.match(/owner_id = \$1::uuid/g)).toHaveLength(2);
    expect(text.match(/owner_id/g)).toHaveLength(2);
    expect(text.match(/universe = \$2::uuid/g)).toHaveLength(2);
    // The account of the maker is compared here and never returned.
    expect(text.slice(text.lastIndexOf('SELECT n.total'))).not.toContain('maker_id');
  });

  it('limits receipts before joining events, in a stable order', async () => {
    const { client, calls } = scriptedClient([emptyPageRow('0')]);
    await readReceipts(client, OWNER, UNIVERSE);

    const { text } = onlyCall(calls);
    const limitAt = text.indexOf('LIMIT $4::integer OFFSET $5::bigint');
    expect(limitAt).toBeGreaterThan(-1);
    expect(text.indexOf('JOIN custody_events')).toBeGreaterThan(limitAt);
    expect(text).toContain('ORDER BY s.ordered_ms DESC, s.id DESC LIMIT');
    expect(text).toMatch(/ORDER BY p\.ordered_ms DESC, p\.id DESC, e\.revision ASC$/);
  });

  it('casts every bigint to text', async () => {
    const { client, calls } = scriptedClient([emptyPageRow('0')]);
    await readReceipts(client, OWNER, UNIVERSE);

    const { text } = onlyCall(calls);
    expect(text).toContain('count(*)::text AS total');
    for (const column of ['ordered_ms', 'due_ms', 'sealed_ms', 'unlock_ms', 'ended_ms']) {
      expect(text).toContain(`p.${column}::text AS ${column}`);
    }
    expect(text).toContain('e.at_ms::text AS event_at_ms');
  });

  it('keeps the SQL constant and carries options as values', async () => {
    const { client, calls } = scriptedClient(
      [emptyPageRow('0')],
      [emptyPageRow('0')],
      [emptyPageRow('0')],
    );
    await readReceipts(client, OWNER, UNIVERSE);
    await readReceipts(client, OWNER, UNIVERSE, { page: 3, limit: 64, active: true });
    await readReceipts(client, OWNER, UNIVERSE, { limit: 1, active: false });

    expect(new Set(calls.map((call) => call.text)).size).toBe(1);
    expect(calls.map((call) => call.values.slice(2))).toEqual([
      [null, 24, 0],
      [true, 64, 192],
      [false, 1, 0],
    ]);
  });
});

describe('readReceipts: result', () => {
  it('groups events under their receipt and exposes exactly the public fields', async () => {
    const closed: Row = {
      total: '7',
      phase: 'released',
      revision: 2,
      sealed_ms: '1700000060000',
      unlock_ms: '1700000090000',
      ended_ms: '1700000100000',
      recipient_id: RECIPIENT,
      reason: 'delivered',
      maker_state: 'account',
      maker_name: 'Nadia',
      maker_own: true,
      share_bp: 500,
      superseded: true,
    };
    const { client } = scriptedClient([
      pageRow(closed),
      pageRow({
        ...closed,
        event_revision: 1,
        event_phase: 'sealed',
        event_at_ms: '1700000060000',
      }),
      pageRow({
        ...closed,
        event_revision: 2,
        event_phase: 'released',
        event_at_ms: '1700000100000',
        event_reason: 'delivered',
      }),
      pageRow({ total: '7', id: RECEIPT_B, kind: 'card', label: '' }),
    ]);

    expect(await readReceipts(client, OWNER, UNIVERSE, { page: 1, limit: 2 })).toEqual({
      page: 1,
      total: 7,
      entries: [
        {
          id: RECEIPT_A,
          kind: 'ship',
          subjectId: SUBJECT,
          hostId: HOST,
          label: 'Kestrel',
          phase: 'released',
          revision: 2,
          orderedMs: 1700000000000,
          dueMs: 1700000060000,
          sealedMs: 1700000060000,
          unlockMs: 1700000090000,
          endedMs: 1700000100000,
          recipientId: RECIPIENT,
          reason: 'delivered',
          maker: { state: 'account', name: 'Nadia', own: true, shareBp: 500 },
          superseded: true,
          events: [
            { revision: 0, phase: 'packing', atMs: 1700000000000, reason: null },
            { revision: 1, phase: 'sealed', atMs: 1700000060000, reason: null },
            { revision: 2, phase: 'released', atMs: 1700000100000, reason: 'delivered' },
          ],
        },
        {
          id: RECEIPT_B,
          kind: 'card',
          subjectId: SUBJECT,
          hostId: HOST,
          label: '',
          phase: 'packing',
          revision: 0,
          orderedMs: 1700000000000,
          dueMs: 1700000060000,
          sealedMs: null,
          unlockMs: null,
          endedMs: null,
          recipientId: null,
          reason: null,
          maker: { state: 'unrecorded', name: null, own: false, shareBp: 0 },
          superseded: false,
          events: [{ revision: 0, phase: 'packing', atMs: 1700000000000, reason: null }],
        },
      ],
    });
  });

  it('keeps the total on a page past the end', async () => {
    const { client } = scriptedClient([emptyPageRow('5')]);
    expect(await readReceipts(client, OWNER, UNIVERSE, { page: 9 })).toEqual({
      page: 9,
      total: 5,
      entries: [],
    });
  });

  it('accepts the largest exact integer', async () => {
    const { client } = scriptedClient([pageRow({ due_ms: '9007199254740991' })]);
    const { entries } = await readReceipts(client, OWNER, UNIVERSE);
    expect(entries[0]?.dueMs).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('lets revision, not timestamps, define the order of events', async () => {
    const sealed: Row = { phase: 'sealed', revision: 1, sealed_ms: '1699999999999' };
    const { client } = scriptedClient([
      pageRow(sealed),
      pageRow({
        ...sealed,
        event_revision: 1,
        event_phase: 'sealed',
        event_at_ms: '1699999999999',
      }),
    ]);
    const { entries } = await readReceipts(client, OWNER, UNIVERSE);
    expect(entries[0]?.events.map((event) => event.revision)).toEqual([0, 1]);
  });
});

describe('readReceipts: arguments', () => {
  it.each<[string, ReceiptListOptions]>([
    ['zero limit', { limit: 0 }],
    ['limit above 64', { limit: 65 }],
    ['fractional limit', { limit: 1.5 }],
    ['NaN limit', { limit: Number.NaN }],
    ['negative page', { page: -1 }],
    ['fractional page', { page: 0.5 }],
    ['infinite page', { page: Number.POSITIVE_INFINITY }],
    ['page whose offset is inexact', { page: Number.MAX_SAFE_INTEGER, limit: 2 }],
  ])('rejects a %s without querying', async (_name, options) => {
    const { client, calls } = scriptedClient();
    await expect(readReceipts(client, OWNER, UNIVERSE, options)).rejects.toThrow(RangeError);
    expect(calls).toHaveLength(0);
  });

  it('rejects a non-boolean active filter without querying', async () => {
    const { client, calls } = scriptedClient();
    const options = { active: 'false' } as unknown as ReceiptListOptions;
    await expect(readReceipts(client, OWNER, UNIVERSE, options)).rejects.toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });

  it.each([
    ['owner', 'nobody', UNIVERSE],
    ['universe', OWNER, ''],
  ])('rejects a malformed %s in both readers without querying', async (_name, owner, universe) => {
    const { client, calls } = scriptedClient();
    await expect(readReceipts(client, owner, universe)).rejects.toThrow(TypeError);
    await expect(readOpenReceipts(client, owner, universe)).rejects.toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });
});

describe('readReceipts: corrupted data', () => {
  it.each<[string, Row[]]>([
    ['no total row', []],
    ['an unreadable total', [pageRow({ total: 1 })]],
    ['a receipt without id among others', [pageRow(), pageRow({ id: null })]],
    ['an unknown kind', [pageRow({ kind: 'planet' })]],
    ['an unknown phase', [pageRow({ phase: 'open' })]],
    ['an unknown event phase', [pageRow({ event_phase: 'open' })]],
    ['a missing label', [pageRow({ label: null })]],
    ['an unknown maker state', [pageRow({ maker_state: 'guess' })]],
    ['a negative share', [pageRow({ share_bp: -1 })]],
    ['a malformed host', [pageRow({ host_id: 'depot' })]],
    ['a malformed recipient', [pageRow({ recipient_id: 'someone' })]],
    ['a negative revision', [pageRow({ revision: -1 })]],
    ['a missing column', [pageRow({ unlock_ms: undefined })]],
    ['a sealed receipt without seal time', [pageRow({ phase: 'sealed', event_phase: 'sealed' })]],
    ['an open receipt with an end time', [pageRow({ ended_ms: '1700000000001' })]],
    ['a closed receipt without end time', [pageRow({ phase: 'lost', event_phase: 'lost' })]],
  ])('rejects %s', async (_name, rows) => {
    const { client } = scriptedClient(rows);
    await expect(readReceipts(client, OWNER, UNIVERSE)).rejects.toThrow(CorruptReceiptHistoryError);
  });

  it.each([
    ['a value past the exact range', '9007199254740992'],
    ['a fraction', '1.5'],
    ['a negative', '-1'],
    ['an exponent', '1e3'],
    ['a leading zero', '01'],
    ['an empty string', ''],
    ['an uncast number', 1700000000000],
    ['a null', null],
  ])('rejects %s as a required time', async (_name, value) => {
    const { client } = scriptedClient([pageRow({ due_ms: value })]);
    await expect(readReceipts(client, OWNER, UNIVERSE)).rejects.toThrow(/due_ms/);
  });

  const sealed: Row = { phase: 'sealed', revision: 1, sealed_ms: '1700000060000' };
  const lost: Row = { phase: 'lost', ended_ms: '1700000060000' };

  it.each<[string, Row[], RegExp]>([
    [
      'no event at all',
      [
        pageRow({
          event_revision: null,
          event_phase: null,
          event_at_ms: null,
          event_reason: null,
        }),
      ],
      /cover every revision/,
    ],
    ['a missing revision', [pageRow(sealed)], /cover every revision/],
    ['a repeated revision', [pageRow(sealed), pageRow(sealed)], /not consecutive/],
    ['a first event other than packing', [pageRow({ ...lost, event_phase: 'lost' })], /start in packing/],
    [
      'an event after the end',
      [
        pageRow({ ...lost, revision: 2 }),
        pageRow({ ...lost, revision: 2, event_revision: 1, event_phase: 'released' }),
        pageRow({ ...lost, revision: 2, event_revision: 2, event_phase: 'lost' }),
      ],
      /continues after its end/,
    ],
    [
      'a last event that contradicts the receipt',
      [pageRow(sealed), pageRow({ ...sealed, event_revision: 1 })],
      /does not match the receipt phase/,
    ],
  ])('rejects a timeline with %s', async (_name, rows, message) => {
    const { client } = scriptedClient(rows);
    await expect(readReceipts(client, OWNER, UNIVERSE)).rejects.toThrow(message);
  });

  it('identifies the faulty receipt', async () => {
    const { client } = scriptedClient([pageRow(), pageRow({ id: RECEIPT_B, kind: 'planet' })]);
    await expect(readReceipts(client, OWNER, UNIVERSE)).rejects.toMatchObject({
      name: 'CorruptReceiptHistoryError',
      receiptId: RECEIPT_B,
    });
  });
});

describe('readOpenReceipts', () => {
  it('reads every open receipt of the scope in one unpaginated statement', async () => {
    const { client, calls } = scriptedClient([]);
    expect(await readOpenReceipts(client, OWNER, UNIVERSE)).toEqual([]);

    const { text, values } = onlyCall(calls);
    expect(text).toContain(
      "WHERE r.owner_id = $1::uuid AND r.universe = $2::uuid AND r.phase IN ('packing', 'sealed')",
    );
    expect(text).toMatch(/ORDER BY r\.due_ms ASC, r\.id ASC$/);
    expect(text).not.toMatch(/\b(LIMIT|OFFSET)\b/);
    expect(text).not.toMatch(/request_id|recipient_id|label/);
    expect(relations(text)).toEqual(['custody_receipts']);
    for (const column of ['due_ms', 'sealed_ms', 'unlock_ms']) {
      expect(text).toContain(`r.${column}::text AS ${column}`);
    }
    expect(values).toEqual([OWNER, UNIVERSE]);
    expect(placeholders(text)).toEqual(['$1', '$2']);
  });

  it('returns exactly the badge fields', async () => {
    const { client } = scriptedClient([
      openRow(),
      openRow({
        id: RECEIPT_B,
        kind: 'world',
        phase: 'sealed',
        revision: 1,
        sealed_ms: '1700000060000',
        unlock_ms: '1700000090000',
      }),
    ]);
    expect(await readOpenReceipts(client, OWNER, UNIVERSE)).toEqual([
      {
        id: RECEIPT_A,
        kind: 'unit',
        subjectId: SUBJECT,
        hostId: HOST,
        phase: 'packing',
        revision: 0,
        dueMs: 1700000060000,
        sealedMs: null,
        unlockMs: null,
      },
      {
        id: RECEIPT_B,
        kind: 'world',
        subjectId: SUBJECT,
        hostId: HOST,
        phase: 'sealed',
        revision: 1,
        dueMs: 1700000060000,
        sealedMs: 1700000060000,
        unlockMs: 1700000090000,
      },
    ]);
  });

  it.each<[string, Row]>([
    ['a closed phase', { phase: 'released' }],
    ['a sealed receipt without seal time', { phase: 'sealed' }],
    ['an inexact due time', { due_ms: '9007199254740992' }],
    ['a textual revision', { revision: '0' }],
  ])('rejects %s', async (_name, overrides) => {
    const { client } = scriptedClient([openRow(overrides)]);
    await expect(readOpenReceipts(client, OWNER, UNIVERSE)).rejects.toThrow(CorruptReceiptHistoryError);
  });
});
