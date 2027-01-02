/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import type { PoolClient } from 'pg';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  discardScheduled,
  freezeScheduled,
  restartScheduled,
} from '../../../src/custody/suspendedEvents.js';

export interface ClockStorageSpec {
  /**
   * Runs `fn` in one real transaction. When `fn` rejects it must roll back and reject with
   * the same error: every scenario ends that way, so that no test row is ever committed.
   */
  readonly inTx: <T>(fn: (c: PoolClient) => Promise<T>) => Promise<T>;
  /** May be a getter: it is read before each test, never at registration. Holds no rows. */
  readonly receiptId: string;
  /** Same rules as `receiptId`, and a different value. */
  readonly otherReceiptId: string;
}

const FREEZE_MS = Date.UTC(2031, 0, 15, 12);
/** 1 day, 1 hour, 1 minute, 1 second and 1 millisecond. */
const PAUSE_MS = 90_061_001;
const CREATED = '2031-01-10T08:09:10.123457Z';
const ABSENT_ID = '9223372036854775807';
/** Both numbers would change if the payload were parsed and serialized by JavaScript. */
const PAYLOAD = '{"big": 9007199254740993, "ratio": 1.10, "at": "2031-01-15T12:00:00Z"}';

interface NewEvent {
  due: string;
  created?: string;
  payload?: string;
  processed?: string;
}

type EventRow = {
  id: string;
  due: string;
  created: string;
  kind: string;
  payload: string;
  pending: boolean;
};

type CustodyRow = {
  id: string;
  receipt: string;
  due: string;
  created: string;
  kind: string;
  payload: string;
  frozen: string;
};

async function insertEvent(c: PoolClient, event: NewEvent): Promise<string> {
  const { rows } = await c.query<{ id: string }>(
    `INSERT INTO events (due_at, created_at, kind, payload, processed_at)
     VALUES ($1::timestamptz, $2::timestamptz, 'clock_storage_spec', $3::jsonb, $4::timestamptz)
     RETURNING id::text AS id`,
    [event.due, event.created ?? CREATED, event.payload ?? PAYLOAD, event.processed ?? null],
  );
  const row = rows[0];
  if (row === undefined) throw new Error('The test event was not inserted.');
  return row.id;
}

/** Puts a live copy of a frozen event back, to provoke an id collision. */
async function duplicateFrozenEvent(c: PoolClient, id: string): Promise<void> {
  await c.query(
    `INSERT INTO events (id, due_at, created_at, kind, payload)
     SELECT event_id, due_at, created_at, kind, payload
     FROM custody_paused
     WHERE event_id = $1::bigint`,
    [id],
  );
}

/** Reads events in the order a scheduler would run them, with microseconds as text. */
async function readEvents(c: PoolClient, ids: readonly string[]): Promise<EventRow[]> {
  const { rows } = await c.query<EventRow>(
    `SELECT id::text AS id,
            to_char(due_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS due,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created,
            kind,
            payload::text AS payload,
            processed_at IS NULL AS pending
     FROM events
     WHERE id = ANY($1::bigint[])
     ORDER BY due_at, id`,
    [[...ids]],
  );
  return rows;
}

async function readCustody(c: PoolClient, ids: readonly string[]): Promise<CustodyRow[]> {
  const { rows } = await c.query<CustodyRow>(
    `SELECT event_id::text AS id,
            receipt_id::text AS receipt,
            to_char(due_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS due,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created,
            kind,
            payload::text AS payload,
            frozen_ms::text AS frozen
     FROM custody_paused
     WHERE event_id = ANY($1::bigint[])
     ORDER BY due_at, event_id`,
    [[...ids]],
  );
  return rows;
}

/**
 * Registers the PostgreSQL scenarios of the clock storage. Call it inside a describe block
 * whose own hooks prepare the database and both receipts.
 */
export function registerClockStorageSpec(spec: ClockStorageSpec): void {
  describe('clock storage on PostgreSQL', () => {
    let receiptId = '';
    let otherReceiptId = '';

    beforeEach(() => {
      receiptId = spec.receiptId;
      otherReceiptId = spec.otherReceiptId;
      expect(otherReceiptId).not.toBe(receiptId);
    });

    /** Runs a scenario, then forces the transaction to roll back. */
    async function scenario(body: (c: PoolClient) => Promise<void>): Promise<void> {
      const finished = new Error('Scenario finished, rolling back its rows.');
      try {
        await spec.inTx(async (c): Promise<void> => {
          await body(c);
          throw finished;
        });
      } catch (error) {
        if (error === finished) return;
        throw error;
      }
      throw new Error('inTx must reject with the error thrown by its callback.');
    }

    it('freezes every original field, down to the microsecond', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T12:00:03.456789Z' });
        const [before] = await readEvents(c, [id]);

        await expect(freezeScheduled(c, receiptId, FREEZE_MS, [id])).resolves.toBe(1);

        expect(await readEvents(c, [id])).toEqual([]);
        expect(await readCustody(c, [id])).toEqual([
          {
            id,
            receipt: receiptId.toLowerCase(),
            due: '2031-01-15T12:00:03.456789Z',
            created: CREATED,
            kind: 'clock_storage_spec',
            payload: before?.payload,
            frozen: String(FREEZE_MS),
          },
        ]);
      });
    });

    it('restores the same event with only its due date delayed', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T12:00:00.000001Z' });
        const [before] = await readEvents(c, [id]);

        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        await expect(restartScheduled(c, receiptId, FREEZE_MS + PAUSE_MS)).resolves.toBe(1);

        expect(await readEvents(c, [id])).toEqual([{ ...before, due: '2031-01-16T13:01:01.001001Z' }]);
        expect(await readCustody(c, [id])).toEqual([]);
      });
    });

    it('restores the original due date after a pause of zero', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T18:30:00.999999Z' });
        const before = await readEvents(c, [id]);

        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        await expect(restartScheduled(c, receiptId, FREEZE_MS)).resolves.toBe(1);

        expect(await readEvents(c, [id])).toEqual(before);
      });
    });

    it('keeps the running order, ties and sub-millisecond gaps', async () => {
      await scenario(async (c) => {
        const tiedFirst = await insertEvent(c, { due: '2031-01-15T12:00:05.000002Z' });
        const tiedSecond = await insertEvent(c, { due: '2031-01-15T12:00:05.000002Z' });
        const earliest = await insertEvent(c, { due: '2031-01-15T12:00:05.000001Z' });
        const ids = [tiedSecond, earliest, tiedFirst];
        const orderBefore = (await readEvents(c, ids)).map((row) => row.id);

        await expect(freezeScheduled(c, receiptId, FREEZE_MS, ids)).resolves.toBe(3);
        await expect(restartScheduled(c, receiptId, FREEZE_MS + PAUSE_MS)).resolves.toBe(3);

        const after = await readEvents(c, ids);
        expect(orderBefore).toEqual([earliest, tiedFirst, tiedSecond]);
        expect(after.map((row) => row.id)).toEqual(orderBefore);
        expect(after.map((row) => row.due)).toEqual([
          '2031-01-16T13:01:06.001001Z',
          '2031-01-16T13:01:06.001002Z',
          '2031-01-16T13:01:06.001002Z',
        ]);
      });
    });

    it('delays by elapsed time across a daylight saving change', async () => {
      await scenario(async (c) => {
        // Local to this transaction. Paris moves its clocks forward on 30 March 2031.
        await c.query(`SELECT set_config('TimeZone', 'Europe/Paris', true)`);
        const freezeMs = Date.UTC(2031, 2, 29, 12);
        const id = await insertEvent(c, { due: '2031-03-29T12:00:00.000500Z' });

        await freezeScheduled(c, receiptId, freezeMs, [id]);
        await restartScheduled(c, receiptId, freezeMs + 86_400_000);

        const [after] = await readEvents(c, [id]);
        expect(after?.due).toBe('2031-03-30T12:00:00.000500Z');
      });
    });

    it.each([
      { label: 'due exactly at the freeze', due: '2031-01-15T12:00:00.000000Z' },
      { label: 'due one microsecond before the freeze', due: '2031-01-15T11:59:59.999999Z' },
    ])('refuses the whole selection when one event is $label', async ({ due }) => {
      await scenario(async (c) => {
        const valid = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const late = await insertEvent(c, { due });
        const before = await readEvents(c, [valid, late]);

        await expect(freezeScheduled(c, receiptId, FREEZE_MS, [valid, late])).rejects.toMatchObject({
          reason: 'due-event',
        });

        expect(await readEvents(c, [valid, late])).toEqual(before);
        expect(await readCustody(c, [valid, late])).toEqual([]);
      });
    });

    it('refuses the whole selection when one event is processed', async () => {
      await scenario(async (c) => {
        const valid = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const processed = await insertEvent(c, {
          due: '2031-01-15T13:00:00Z',
          processed: '2031-01-15T11:00:00Z',
        });
        const before = await readEvents(c, [valid, processed]);

        await expect(freezeScheduled(c, receiptId, FREEZE_MS, [valid, processed])).rejects.toMatchObject({
          reason: 'processed-event',
        });

        expect(await readEvents(c, [valid, processed])).toEqual(before);
        expect(await readCustody(c, [valid, processed])).toEqual([]);
      });
    });

    it('refuses the whole selection when one event does not exist', async () => {
      await scenario(async (c) => {
        const valid = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });

        await expect(freezeScheduled(c, receiptId, FREEZE_MS, [valid, ABSENT_ID])).rejects.toMatchObject({
          reason: 'missing-event',
        });

        expect(await readEvents(c, [valid])).toHaveLength(1);
        expect(await readCustody(c, [valid])).toEqual([]);
      });
    });

    it('refuses to freeze an event that is already frozen', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        const custody = await readCustody(c, [id]);

        await expect(freezeScheduled(c, otherReceiptId, FREEZE_MS + 1, [id])).rejects.toMatchObject({
          reason: 'missing-event',
        });

        expect(await readCustody(c, [id])).toEqual(custody);
      });
    });

    it('never overwrites a frozen event that shares an id with a live one', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        await duplicateFrozenEvent(c, id);

        // The violation aborts the transaction, so nothing can be read after it.
        await expect(freezeScheduled(c, otherReceiptId, FREEZE_MS, [id])).rejects.toMatchObject({
          code: '23505',
        });
      });
    });

    it('never overwrites a live event that shares an id with a frozen one', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        await duplicateFrozenEvent(c, id);

        await expect(restartScheduled(c, receiptId, FREEZE_MS + PAUSE_MS)).rejects.toMatchObject({
          code: '23505',
        });
      });
    });

    it('delays each event by its own pause when a receipt was frozen in two steps', async () => {
      await scenario(async (c) => {
        const first = await insertEvent(c, { due: '2031-01-15T13:00:00.000001Z' });
        const second = await insertEvent(c, { due: '2031-01-15T13:00:00.000001Z' });
        await freezeScheduled(c, receiptId, FREEZE_MS, [first]);
        await freezeScheduled(c, receiptId, FREEZE_MS + 1_000, [second]);

        await expect(restartScheduled(c, receiptId, FREEZE_MS + 3_000)).resolves.toBe(2);

        expect((await readEvents(c, [first, second])).map(({ id, due }) => ({ id, due }))).toEqual([
          { id: second, due: '2031-01-15T13:00:02.000001Z' },
          { id: first, due: '2031-01-15T13:00:03.000001Z' },
        ]);
      });
    });

    it('moves nothing when the restart precedes the freeze of any event', async () => {
      await scenario(async (c) => {
        const first = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const second = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const ids = [first, second];
        await freezeScheduled(c, receiptId, FREEZE_MS, [first]);
        await freezeScheduled(c, receiptId, FREEZE_MS + 1_000, [second]);
        const custody = await readCustody(c, ids);

        await expect(restartScheduled(c, receiptId, FREEZE_MS + 999)).rejects.toMatchObject({
          reason: 'clock-reversed',
        });

        expect(await readEvents(c, ids)).toEqual([]);
        expect(await readCustody(c, ids)).toEqual(custody);
      });
    });

    it('returns 0 for an absent receipt and for a repeated restart', async () => {
      await scenario(async (c) => {
        const id = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        await freezeScheduled(c, receiptId, FREEZE_MS, [id]);
        await expect(restartScheduled(c, otherReceiptId, FREEZE_MS + 1)).resolves.toBe(0);
        await expect(restartScheduled(c, receiptId, FREEZE_MS + 1)).resolves.toBe(1);
        const restored = await readEvents(c, [id]);

        await expect(restartScheduled(c, receiptId, FREEZE_MS + PAUSE_MS)).resolves.toBe(0);

        expect(await readEvents(c, [id])).toEqual(restored);
      });
    });

    it('discards one receipt without touching the other or the live schedule', async () => {
      await scenario(async (c) => {
        const discarded = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const kept = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const live = await insertEvent(c, { due: '2031-01-15T13:00:00Z' });
        const ids = [discarded, kept, live];
        await freezeScheduled(c, receiptId, FREEZE_MS, [discarded]);
        await freezeScheduled(c, otherReceiptId, FREEZE_MS, [kept]);

        await expect(discardScheduled(c, receiptId)).resolves.toBe(1);
        await expect(discardScheduled(c, receiptId)).resolves.toBe(0);
        await expect(restartScheduled(c, receiptId, FREEZE_MS + 1)).resolves.toBe(0);

        expect((await readEvents(c, ids)).map((row) => row.id)).toEqual([live]);
        expect((await readCustody(c, ids)).map((row) => row.id)).toEqual([kept]);
      });
    });
  });
}
