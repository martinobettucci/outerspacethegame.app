/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONTRADICTION_CODES,
  RECEIPT_PHASES,
  TRANSFER_LOCK_MS,
  inspectReceipts,
} from '../../../src/custody/receiptInspection.js';
import type {
  ContradictionCode,
  ReceiptInspection,
  ReceiptKind,
  ReceiptPhase,
} from '../../../src/custody/receiptInspection.js';

export interface InspectionSpec {
  /** Runs `fn` inside a transaction owned by the harness. */
  inTx: <T>(fn: (c: PoolClient) => Promise<T>) => Promise<T>;
  universe: string;
  ownerId: string;
}

interface EventSeed {
  readonly revision: number;
  readonly phase: ReceiptPhase;
  readonly atMs: number;
  readonly reason: string | null;
}

interface ReceiptSeed {
  readonly universe: string;
  readonly ownerId: string;
  readonly kind: ReceiptKind;
  readonly phase: ReceiptPhase;
  /** Alters the otherwise exact history before it is stored. */
  readonly alter?: (events: readonly EventSeed[]) => readonly EventSeed[];
}

const ORDERED_MS = 1_800_000_000_000;
const DUE_MS = ORDERED_MS + 3_600_000;
const UNLOCK_MS = DUE_MS + TRANSFER_LOCK_MS;

/** Time at which each phase begins in an exact history. */
const PHASE_MS: Readonly<Record<ReceiptPhase, number>> = {
  packing: ORDERED_MS,
  sealed: DUE_MS,
  released: UNLOCK_MS,
  interrupted: ORDERED_MS + 1_000,
  lost: DUE_MS + 1_000,
  conquered: DUE_MS + 1_000,
};

/** Exact history leading to each phase; the index is the revision. */
const PATHS: Readonly<Record<ReceiptPhase, readonly ReceiptPhase[]>> = {
  packing: ['packing'],
  sealed: ['packing', 'sealed'],
  released: ['packing', 'sealed', 'released'],
  interrupted: ['packing', 'interrupted'],
  lost: ['packing', 'sealed', 'lost'],
  conquered: ['packing', 'sealed', 'conquered'],
};

const REASONS: Readonly<Record<ReceiptPhase, string | null>> = {
  packing: null,
  sealed: null,
  released: null,
  interrupted: 'inspection-fixture',
  lost: 'inspection-fixture',
  conquered: 'inspection-fixture',
};

function recipientFor(phase: ReceiptPhase, ownerId: string): string | null {
  if (phase === 'released') return ownerId;
  return null;
}

async function seedReceipt(c: PoolClient, seed: ReceiptSeed): Promise<string> {
  const { phase } = seed;
  const path = PATHS[phase];
  const wasSealed = path.includes('sealed');
  const isActive = phase === 'packing' || phase === 'sealed';

  const subject = randomUUID();
  const inserted = await c.query<{ id: string }>(
    `INSERT INTO custody_receipts (
       universe, owner_id, request_id, kind, subject_id, host_id, label, phase, revision,
       ordered_ms, due_ms, sealed_ms, unlock_ms, ended_ms, recipient_id, reason
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     RETURNING id`,
    [
      seed.universe,
      seed.ownerId,
      randomUUID(),
      seed.kind,
      subject,
      seed.kind === 'world' ? subject : randomUUID(),
      'Inspection fixture',
      phase,
      path.length - 1,
      ORDERED_MS,
      DUE_MS,
      wasSealed ? DUE_MS : null,
      wasSealed ? UNLOCK_MS : null,
      isActive ? null : PHASE_MS[phase],
      recipientFor(phase, seed.ownerId),
      REASONS[phase],
    ],
  );
  const id = inserted.rows[0]?.id;
  if (id === undefined) throw new Error('Inspection fixture: the receipt was not inserted');

  const exact = path.map(
    (step, revision): EventSeed => ({
      revision,
      phase: step,
      atMs: PHASE_MS[step],
      reason: REASONS[step],
    }),
  );
  for (const event of seed.alter?.(exact) ?? exact) {
    await c.query(
      `INSERT INTO custody_events (receipt_id, revision, phase, at_ms, reason)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, event.revision, event.phase, event.atMs, event.reason],
    );
  }
  return id;
}

async function seedHeldJob(c: PoolClient, receiptId: string, eventId: number): Promise<void> {
  await c.query(
    `INSERT INTO custody_paused (
       receipt_id, event_id, due_at, created_at, kind, payload, frozen_ms
     ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
    [receiptId, eventId, new Date(DUE_MS), new Date(ORDERED_MS), 'inspection-fixture', '{}', ORDERED_MS],
  );
}

function omit(revision: number): (events: readonly EventSeed[]) => readonly EventSeed[] {
  return (events) => events.filter((event) => event.revision !== revision);
}

function change(
  revision: number,
  patch: Partial<Pick<EventSeed, 'phase' | 'reason'>>,
): (events: readonly EventSeed[]) => readonly EventSeed[] {
  return (events) => events.map((event) => (event.revision === revision ? { ...event, ...patch } : event));
}

function expectContradictions(
  inspection: ReceiptInspection,
  expected: Partial<Record<ContradictionCode, number>>,
): void {
  const zeros = Object.fromEntries(CONTRADICTION_CODES.map((code) => [code, 0]));
  expect(inspection.contradictions).toEqual({ ...zeros, ...expected });
  expect(inspection.consistent).toBe(Object.keys(expected).length === 0);
}

function nonZeroReceipts(inspection: ReceiptInspection): unknown[] {
  return inspection.receipts.filter(({ total }) => total !== 0);
}

/**
 * Registers the live tests. The harness must leave the custody tables empty
 * before each test and provide a `universe` and `ownerId` valid in its database.
 */
export function registerInspectionSpec(spec: InspectionSpec): void {
  const { inTx } = spec;
  let universe: string, ownerId: string;
  let base: { universe: string; ownerId: string };
  beforeEach(() => {
    ({ universe, ownerId } = spec);
    base = { universe, ownerId };
  });

  describe('custody receipt inspection', () => {
    it('reports only zeros for a universe without receipts', async () => {
      const inspection = await inTx((c) => inspectReceipts(c, universe));

      expect(nonZeroReceipts(inspection)).toEqual([]);
      expect(inspection.heldJobs).toEqual(RECEIPT_PHASES.map((phase) => ({ phase, total: 0 })));
      expectContradictions(inspection, {});
    });

    it('counts exact receipts by kind and phase', async () => {
      const inspection = await inTx(async (c) => {
        await seedReceipt(c, { ...base, kind: 'ship', phase: 'packing' });
        await seedReceipt(c, { ...base, kind: 'ship', phase: 'packing' });
        await seedReceipt(c, { ...base, kind: 'unit', phase: 'sealed' });
        await seedReceipt(c, { ...base, kind: 'card', phase: 'released' });
        return inspectReceipts(c, universe);
      });

      expect(nonZeroReceipts(inspection)).toEqual([
        { kind: 'ship', phase: 'packing', total: 2 },
        { kind: 'unit', phase: 'sealed', total: 1 },
        { kind: 'card', phase: 'released', total: 1 },
      ]);
      expectContradictions(inspection, {});
    });

    it.each(['interrupted', 'lost', 'conquered'] as const)(
      'accepts an exact history ending in %s',
      async (phase) => {
        const inspection = await inTx(async (c) => {
          await seedReceipt(c, { ...base, kind: 'article', phase });
          return inspectReceipts(c, universe);
        });

        expect(nonZeroReceipts(inspection)).toEqual([{ kind: 'article', phase, total: 1 }]);
        expectContradictions(inspection, {});
      },
    );

    it('ignores receipts, events and held jobs of another universe', async () => {
      const inspection = await inTx(async (c) => {
        const foreignId = await seedReceipt(c, {
          universe,
          ownerId,
          kind: 'ship',
          phase: 'released',
          alter: omit(0),
        });
        await seedHeldJob(c, foreignId, 1);
        return inspectReceipts(c, randomUUID());
      });

      expect(nonZeroReceipts(inspection)).toEqual([]);
      expect(inspection.heldJobs.every(({ total }) => total === 0)).toBe(true);
      expectContradictions(inspection, {});
    });

    it.each<{
      label: string;
      phase: ReceiptPhase;
      alter: NonNullable<ReceiptSeed['alter']>;
      expected: Partial<Record<ContradictionCode, number>>;
    }>([
      {
        label: 'a missing first event',
        phase: 'sealed',
        alter: omit(0),
        expected: { missingFirstEvent: 1 },
      },
      {
        label: 'an empty history as a missing first event only',
        phase: 'sealed',
        alter: () => [],
        expected: { missingFirstEvent: 1 },
      },
      {
        label: 'a gap without guessing the transition across it',
        phase: 'released',
        alter: omit(1),
        expected: { eventGap: 1 },
      },
      {
        label: 'both the missing first event and the gap that follows it',
        phase: 'released',
        alter: (events) => events.filter(({ revision }) => revision === 2),
        expected: { missingFirstEvent: 1, eventGap: 1 },
      },
      {
        label: 'a missing last event',
        phase: 'sealed',
        alter: omit(1),
        expected: { lastEventPhase: 1, lastEventRevision: 1, lastEventTime: 1 },
      },
      {
        label: 'forbidden transitions once per receipt',
        phase: 'released',
        alter: change(1, { phase: 'interrupted', reason: 'impact' }),
        expected: { invalidTransition: 1 },
      },
      {
        label: 'a seal in history before the due time',
        phase: 'sealed',
        alter: change(1, { atMs: DUE_MS - 1 }),
        expected: { sealNotExactlyDue: 1, lastEventTime: 1 },
      },
      {
        label: 'a last event with another phase',
        phase: 'released',
        alter: change(2, { phase: 'lost', reason: 'lost' }),
        expected: { lastEventPhase: 1, lastEventReason: 1 },
      },
      {
        label: 'a last event with another reason',
        phase: 'lost',
        alter: change(2, { reason: 'inspection-mismatch' }),
        expected: { lastEventReason: 1 },
      },
    ])('detects $label', async ({ phase, alter, expected }) => {
      const inspection = await inTx(async (c) => {
        await seedReceipt(c, { ...base, kind: 'ship', phase, alter });
        await seedReceipt(c, { ...base, kind: 'ship', phase });
        return inspectReceipts(c, universe);
      });

      expect(nonZeroReceipts(inspection)).toEqual([{ kind: 'ship', phase, total: 2 }]);
      expectContradictions(inspection, expected);
    });

    it('counts held jobs by phase and flags those of terminal receipts', async () => {
      const inspection = await inTx(async (c) => {
        const packingId = await seedReceipt(c, { ...base, kind: 'unit', phase: 'packing' });
        const sealedId = await seedReceipt(c, { ...base, kind: 'ship', phase: 'sealed' });
        const releasedId = await seedReceipt(c, { ...base, kind: 'card', phase: 'released' });
        await seedHeldJob(c, packingId, 1);
        await seedHeldJob(c, sealedId, 2);
        await seedHeldJob(c, sealedId, 3);
        await seedHeldJob(c, releasedId, 4);
        await seedHeldJob(c, releasedId, 5);
        return inspectReceipts(c, universe);
      });

      expect(inspection.heldJobs.filter(({ total }) => total !== 0)).toEqual([
        { phase: 'packing', total: 1 },
        { phase: 'sealed', total: 2 },
        { phase: 'released', total: 2 },
      ]);
      expectContradictions(inspection, { orphanPendingJobs: 2 });
    });
  });
}
