/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  ClockStorageError,
  type ClockStorageFailure,
  discardScheduled,
  freezeScheduled,
  restartScheduled,
} from '../../../src/custody/suspendedEvents.js';

// These tests cover argument checks, verdict handling and the shape of the SQL.
// registerClockStorageSpec.ts covers what PostgreSQL does with that SQL.

const RECEIPT = '3f2b8c1e-5d47-4a90-8b16-0c9e7d5a4f21';
const OTHER_RECEIPT = 'a81d4c70-92e3-4f5b-b6a8-17c03e9d2b64';
const AT_MS = Date.UTC(2031, 0, 15, 12);
const MAX_CLOCK_MS = 9_007_199_254_740;

interface Reply {
  rows: readonly Record<string, unknown>[];
  rowCount: number | null;
}

interface Call {
  text: string;
  values: readonly unknown[];
}

interface Refusal {
  faults: Record<string, number>;
  reason: ClockStorageFailure;
}

function fakeClient(reply: Reply | Error): { client: PoolClient; calls: Call[] } {
  const calls: Call[] = [];
  const query = async (text: string, values: readonly unknown[] = []): Promise<Reply> => {
    calls.push({ text, values });
    if (reply instanceof Error) throw reply;
    return reply;
  };
  return { client: { query } as unknown as PoolClient, calls };
}

function freezeReply(moved: number, faults: Record<string, number> = {}): Reply {
  return {
    rows: [{ missing_count: 0, processed_count: 0, due_count: 0, moved_count: moved, ...faults }],
    rowCount: 1,
  };
}

function restartReply(held: number, moved: number, reversed = 0): Reply {
  return {
    rows: [{ held_count: held, reversed_count: reversed, moved_count: moved }],
    rowCount: 1,
  };
}

function onlyCall(calls: readonly Call[]): Call {
  expect(calls).toHaveLength(1);
  const call = calls[0];
  if (call === undefined) throw new Error('No query was issued.');
  return call;
}

const flat = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

async function sqlOfEachOperation(): Promise<{
  freeze: Call;
  restart: Call;
  discard: Call;
}> {
  const freeze = fakeClient(freezeReply(1));
  await freezeScheduled(freeze.client, RECEIPT, AT_MS, ['1']);
  const restart = fakeClient(restartReply(1, 1));
  await restartScheduled(restart.client, RECEIPT, AT_MS);
  const discard = fakeClient({ rows: [], rowCount: 1 });
  await discardScheduled(discard.client, RECEIPT);
  return {
    freeze: onlyCall(freeze.calls),
    restart: onlyCall(restart.calls),
    discard: onlyCall(discard.calls),
  };
}

describe('freezeScheduled', () => {
  it('sends the receipt, instant and ids as parameters and returns the number moved', async () => {
    const { client, calls } = fakeClient(freezeReply(2));
    await expect(freezeScheduled(client, RECEIPT, AT_MS, ['42', '7'])).resolves.toBe(2);
    expect(onlyCall(calls).values).toEqual([RECEIPT, AT_MS, ['42', '7']]);
  });

  it('accepts the largest int8 without rounding it', async () => {
    const { client, calls } = fakeClient(freezeReply(1));
    await freezeScheduled(client, RECEIPT, AT_MS, ['9223372036854775807']);
    expect(onlyCall(calls).values[2]).toEqual(['9223372036854775807']);
  });

  it('leaves the selection of the caller unchanged', async () => {
    const selected = Object.freeze(['9', '3', '5']);
    const { client } = fakeClient(freezeReply(3));
    await freezeScheduled(client, RECEIPT, AT_MS, selected);
    expect(selected).toEqual(['9', '3', '5']);
  });

  it('returns 0 without a query for an empty selection', async () => {
    const { client, calls } = fakeClient(freezeReply(0));
    await expect(freezeScheduled(client, RECEIPT, AT_MS, [])).resolves.toBe(0);
    expect(calls).toHaveLength(0);
  });

  it.each([
    '',
    '0',
    '-1',
    '+1',
    '01',
    ' 1',
    '1 ',
    '1\n',
    '1.0',
    '1e3',
    '0x10',
    '\u0661',
    '9223372036854775808',
    '10000000000000000000',
    '1); DELETE FROM events; --',
  ])('rejects the non-canonical id %j before any query', async (id) => {
    const { client, calls } = fakeClient(freezeReply(2));
    await expect(freezeScheduled(client, RECEIPT, AT_MS, ['1', id])).rejects.toMatchObject({
      name: 'ClockStorageError',
      reason: 'invalid-argument',
    });
    expect(calls).toHaveLength(0);
  });

  it('rejects a repeated id before any query', async () => {
    const { client, calls } = fakeClient(freezeReply(3));
    await expect(freezeScheduled(client, RECEIPT, AT_MS, ['7', '8', '7'])).rejects.toMatchObject({
      reason: 'duplicate-id',
    });
    expect(calls).toHaveLength(0);
  });

  const refusals: Refusal[] = [
    { faults: { missing_count: 1 }, reason: 'missing-event' },
    { faults: { processed_count: 1 }, reason: 'processed-event' },
    { faults: { due_count: 1 }, reason: 'due-event' },
    { faults: {}, reason: 'incomplete-move' },
  ];

  it.each(refusals)('rejects with $reason and asks for a rollback', async ({ faults, reason }) => {
    const { client } = fakeClient(freezeReply(0, faults));
    const attempt = freezeScheduled(client, RECEIPT, AT_MS, ['1', '2']);
    await expect(attempt).rejects.toBeInstanceOf(ClockStorageError);
    await expect(attempt).rejects.toMatchObject({
      reason,
      message: expect.stringContaining('Roll back the current transaction.'),
    });
  });

  it('rejects when the verdict row is absent', async () => {
    const { client } = fakeClient({ rows: [], rowCount: 0 });
    await expect(freezeScheduled(client, RECEIPT, AT_MS, ['1'])).rejects.toMatchObject({
      reason: 'incomplete-move',
    });
  });
});

describe('restartScheduled', () => {
  it('sends the receipt and instant as parameters and returns the number moved', async () => {
    const { client, calls } = fakeClient(restartReply(3, 3));
    await expect(restartScheduled(client, RECEIPT, AT_MS)).resolves.toBe(3);
    expect(onlyCall(calls).values).toEqual([RECEIPT, AT_MS]);
  });

  it('returns 0 for a receipt that holds nothing', async () => {
    const { client } = fakeClient(restartReply(0, 0));
    await expect(restartScheduled(client, RECEIPT, AT_MS)).resolves.toBe(0);
  });

  it('rejects a restart that precedes a freeze', async () => {
    const { client } = fakeClient(restartReply(2, 0, 1));
    await expect(restartScheduled(client, RECEIPT, AT_MS)).rejects.toMatchObject({
      reason: 'clock-reversed',
      message: expect.stringContaining('Roll back the current transaction.'),
    });
  });

  it('rejects when some held events did not return', async () => {
    const { client } = fakeClient(restartReply(2, 1));
    await expect(restartScheduled(client, RECEIPT, AT_MS)).rejects.toMatchObject({
      reason: 'incomplete-move',
    });
  });
});

describe('discardScheduled', () => {
  it('sends the receipt as a parameter and returns the number deleted', async () => {
    const { client, calls } = fakeClient({ rows: [], rowCount: 4 });
    await expect(discardScheduled(client, RECEIPT)).resolves.toBe(4);
    expect(onlyCall(calls).values).toEqual([RECEIPT]);
  });

  it.each([0, null])('returns 0 when the driver reports %s rows', async (rowCount) => {
    const { client } = fakeClient({ rows: [], rowCount });
    await expect(discardScheduled(client, RECEIPT)).resolves.toBe(0);
  });
});

describe('shared argument checks', () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5, MAX_CLOCK_MS + 1])(
    'rejects the instant %s before any query',
    async (atMs) => {
      const { client, calls } = fakeClient(freezeReply(1));
      const refusal = { reason: 'invalid-argument' };
      await expect(freezeScheduled(client, RECEIPT, atMs, ['1'])).rejects.toMatchObject(refusal);
      await expect(restartScheduled(client, RECEIPT, atMs)).rejects.toMatchObject(refusal);
      expect(calls).toHaveLength(0);
    },
  );

  it.each(['', 'receipt', `${RECEIPT} `, `{${RECEIPT}}`, RECEIPT.replaceAll('-', '')])(
    'rejects the receipt %j in every operation before any query',
    async (receipt) => {
      const { client, calls } = fakeClient(freezeReply(1));
      const refusal = { reason: 'invalid-argument' };
      await expect(freezeScheduled(client, receipt, AT_MS, ['1'])).rejects.toMatchObject(refusal);
      await expect(restartScheduled(client, receipt, AT_MS)).rejects.toMatchObject(refusal);
      await expect(discardScheduled(client, receipt)).rejects.toMatchObject(refusal);
      expect(calls).toHaveLength(0);
    },
  );

  it('passes PostgreSQL errors through untouched', async () => {
    const failure = Object.assign(new Error('deadlock detected'), { code: '40P01' });
    const { client } = fakeClient(failure);
    await expect(freezeScheduled(client, RECEIPT, AT_MS, ['1'])).rejects.toBe(failure);
    await expect(restartScheduled(client, RECEIPT, AT_MS)).rejects.toBe(failure);
    await expect(discardScheduled(client, RECEIPT)).rejects.toBe(failure);
  });
});

describe('SQL', () => {
  it('is identical whatever the arguments', async () => {
    const first = await sqlOfEachOperation();

    const freeze = fakeClient(freezeReply(3));
    await freezeScheduled(freeze.client, OTHER_RECEIPT, 0, ['11', '12', '13']);
    const restart = fakeClient(restartReply(0, 0));
    await restartScheduled(restart.client, OTHER_RECEIPT, MAX_CLOCK_MS);
    const discard = fakeClient({ rows: [], rowCount: 0 });
    await discardScheduled(discard.client, OTHER_RECEIPT);

    expect(onlyCall(freeze.calls).text).toBe(first.freeze.text);
    expect(onlyCall(restart.calls).text).toBe(first.restart.text);
    expect(onlyCall(discard.calls).text).toBe(first.discard.text);
  });

  it('uses exactly the placeholders that receive a value', async () => {
    for (const { text, values } of Object.values(await sqlOfEachOperation())) {
      const used = [...new Set(text.match(/\$\d+/g) ?? [])].sort();
      expect(used).toEqual(values.map((_, index) => `$${index + 1}`));
    }
  });

  it('manages neither transactions nor sequences', async () => {
    for (const { text } of Object.values(await sqlOfEachOperation())) {
      expect(text).not.toMatch(/\b(?:begin|commit|rollback|savepoint|nextval|setval)\b/i);
      expect(text).not.toContain(';');
    }
  });

  it('freezes by moving the deleted rows, with a strict due date check', async () => {
    const sql = flat((await sqlOfEachOperation()).freeze.text);
    expect(sql).toContain("e.due_at > timestamptz 'epoch' + $2::bigint * interval '1 millisecond'");
    expect(sql).toContain('e.processed_at IS NULL');
    expect(sql).toContain('RETURNING e.id, e.due_at, e.created_at, e.kind, e.payload');
    expect(sql).toContain(
      'SELECT $1::uuid, r.id, r.due_at, r.created_at, r.kind, r.payload, $2::bigint ' +
        'FROM removed AS r ORDER BY r.id',
    );
    expect(sql).not.toMatch(/ON CONFLICT/i);
  });

  it('restarts by shifting only the due date, in stable id order', async () => {
    const sql = flat((await sqlOfEachOperation()).restart.text);
    expect(sql).toContain(
      "SELECT r.event_id, r.due_at + ($2::bigint - r.frozen_ms) * interval '1 millisecond', " +
        'r.created_at, r.kind, r.payload, NULL::timestamptz FROM released AS r ORDER BY r.event_id',
    );
    expect(sql).not.toMatch(/ON CONFLICT/i);
  });

  it('discards from custody only', async () => {
    const sql = flat((await sqlOfEachOperation()).discard.text);
    expect(sql).toBe('DELETE FROM custody_paused WHERE receipt_id = $1::uuid');
  });
});
