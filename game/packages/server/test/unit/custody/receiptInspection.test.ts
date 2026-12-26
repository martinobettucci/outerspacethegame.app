/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  CONTRADICTION_CODES,
  RECEIPT_KINDS,
  RECEIPT_PHASES,
  TRANSFER_LOCK_MS,
  inspectReceipts,
  mapInspectionRows,
} from '../../../src/custody/receiptInspection.js';
import type { ContradictionCode, InspectionRow } from '../../../src/custody/receiptInspection.js';

const UNIVERSE = '3f0c8a52-6a0e-4c51-9d7b-0d8f5a1c2e34';

function contradictionRows(overrides: Partial<Record<ContradictionCode, string>> = {}): InspectionRow[] {
  return CONTRADICTION_CODES.map((code) => ({
    section: 'contradictions',
    name: code,
    phase: null,
    total: overrides[code] ?? '0',
  }));
}

function receiptRow(name: string | null, phase: string | null, total: string): InspectionRow {
  return { section: 'receipts', name, phase, total };
}

function heldRow(phase: string | null, total: string): InspectionRow {
  return { section: 'heldJobs', name: null, phase, total };
}

interface RecordedCall {
  readonly text: string;
  readonly values: readonly unknown[];
}

/** Structural stand-in for the only PoolClient member the read model uses. */
function stubClient(answer: () => Promise<{ rows: InspectionRow[] }>): {
  client: PoolClient;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const stub = {
    query(text: string, values: readonly unknown[]): Promise<{ rows: InspectionRow[] }> {
      calls.push({ text, values });
      return answer();
    },
  };
  return { client: stub as unknown as PoolClient, calls };
}

describe('mapInspectionRows', () => {
  it('fills absent groups with zeros and reports consistency', () => {
    const inspection = mapInspectionRows(contradictionRows());

    expect(inspection.receipts).toHaveLength(RECEIPT_KINDS.length * RECEIPT_PHASES.length);
    expect(inspection.receipts.every(({ total }) => total === 0)).toBe(true);
    expect(inspection.heldJobs).toEqual(RECEIPT_PHASES.map((phase) => ({ phase, total: 0 })));
    expect(Object.keys(inspection.contradictions)).toEqual([...CONTRADICTION_CODES]);
    expect(inspection.consistent).toBe(true);
  });

  it('keeps declaration order whatever the row order', () => {
    const rows = [
      heldRow('sealed', '4'),
      receiptRow('card', 'conquered', '2'),
      ...contradictionRows(),
      receiptRow('world', 'packing', '1'),
    ];
    const inspection = mapInspectionRows(rows);

    expect(inspection.receipts.at(0)).toEqual({ kind: 'world', phase: 'packing', total: 1 });
    expect(inspection.receipts.at(-1)).toEqual({ kind: 'card', phase: 'conquered', total: 2 });
    expect(inspection.heldJobs.at(1)).toEqual({ phase: 'sealed', total: 4 });
    expect(mapInspectionRows([...rows].reverse())).toEqual(inspection);
  });

  it.each(CONTRADICTION_CODES)('reports %s and marks the universe inconsistent', (code) => {
    const inspection = mapInspectionRows(contradictionRows({ [code]: '3' }));

    expect(inspection.contradictions[code]).toBe(3);
    expect(Object.values(inspection.contradictions).filter((total) => total !== 0)).toEqual([3]);
    expect(inspection.consistent).toBe(false);
  });

  it('accepts the greatest safe integer and rejects the next one', () => {
    const inspection = mapInspectionRows([...contradictionRows(), heldRow('packing', '9007199254740991')]);

    expect(inspection.heldJobs.at(0)?.total).toBe(Number.MAX_SAFE_INTEGER);
    expect(() =>
      mapInspectionRows([...contradictionRows(), heldRow('packing', '9007199254740992')]),
    ).toThrow(RangeError);
  });

  it.each(['', '-1', '1.5', '1e3', ' 1', 'NaN'])('rejects the malformed count %j', (total) => {
    expect(() => mapInspectionRows([...contradictionRows(), heldRow('packing', total)])).toThrow(
      /non-negative integer/,
    );
  });

  it.each<[string, InspectionRow]>([
    ['an unknown section', { section: 'other', name: null, phase: null, total: '1' }],
    ['an unknown kind', receiptRow('planet', 'sealed', '1')],
    ['an unknown receipt phase', receiptRow('ship', 'open', '1')],
    ['a missing kind', receiptRow(null, 'sealed', '1')],
    ['a missing held job phase', heldRow(null, '1')],
    ['a named held job', { section: 'heldJobs', name: 'ship', phase: 'sealed', total: '1' }],
    ['an unknown code', { section: 'contradictions', name: 'other', phase: null, total: '1' }],
  ])('rejects %s', (_label, row) => {
    expect(() => mapInspectionRows([...contradictionRows(), row])).toThrow(/Receipt inspection/);
  });

  it('rejects a count returned twice', () => {
    expect(() =>
      mapInspectionRows([
        ...contradictionRows(),
        receiptRow('ship', 'sealed', '1'),
        receiptRow('ship', 'sealed', '1'),
      ]),
    ).toThrow(/twice/);
  });

  it('refuses to turn an absent contradiction code into a zero', () => {
    const rows = contradictionRows().filter(({ name }) => name !== 'eventGap');

    expect(() => mapInspectionRows(rows)).toThrow(/eventGap/);
  });
});

describe('inspectReceipts', () => {
  it('sends one parameterized statement and maps its rows', async () => {
    const { client, calls } = stubClient(async () => ({
      rows: [receiptRow('ship', 'sealed', '2'), ...contradictionRows({ eventGap: '1' })],
    }));

    const inspection = await inspectReceipts(client, UNIVERSE);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.values).toEqual([UNIVERSE, '5184000000']);
    expect(calls[0]?.text).not.toContain(UNIVERSE);
    expect(inspection.receipts).toContainEqual({ kind: 'ship', phase: 'sealed', total: 2 });
    expect(inspection.contradictions.eventGap).toBe(1);
  });

  it('sends a single read-only statement without transaction control', async () => {
    const { client, calls } = stubClient(async () => ({ rows: contradictionRows() }));

    await inspectReceipts(client, UNIVERSE);
    const text = calls[0]?.text ?? '';

    expect(text.trimStart()).toMatch(/^WITH\b/);
    expect(text).not.toContain(';');
    expect(text).not.toMatch(
      /\b(insert|update|delete|merge|truncate|create|alter|drop|begin|commit|rollback|savepoint)\b/i,
    );
  });

  it('rejects a malformed universe before touching the transaction', async () => {
    const { client, calls } = stubClient(async () => ({ rows: contradictionRows() }));

    await expect(inspectReceipts(client, 'not-a-uuid')).rejects.toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });

  it('lets a database failure reach the transaction owner', async () => {
    const failure = new Error('connection lost');
    const { client } = stubClient(() => Promise.reject(failure));

    await expect(inspectReceipts(client, UNIVERSE)).rejects.toBe(failure);
  });

  it('locks transfers for exactly 60 days', () => {
    expect(TRANSFER_LOCK_MS).toBe(60 * 24 * 60 * 60 * 1000);
  });
});
