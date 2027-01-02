/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { newReceipt, advanceReceipt } from '../../src/custody/receiptWrites.js';
import { registerInspectionSpec } from './custody/registerInspectionSpec.js';
import { registerClockStorageSpec } from './custody/registerClockStorageSpec.js';
import { registerReceiptPersistence } from './custody/registerReceiptSpec.js';
import { readReceipts } from '../../src/custody/receiptList.js';

let pool: pg.Pool;
async function inTx<T>(fn: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const result = await fn(c);
    await c.query('COMMIT');
    return result;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
const spec = { inTx, universe: '', ownerId: '', otherId: '', receiptId: '', otherReceiptId: '' };
beforeAll(async () => {
  pool = await createTestPool();
  const player = async (name: string) =>
    (
      await registerPlayer(pool, {
        email: name + '@test.local',
        displayName: name,
        password: 'Storage-test-347',
        universeSeed: 'suspension', luckPepper: LUCK_PEPPER,
        politics: 'civic',
      })
    ).playerId;
  spec.universe = (await pool.query('SELECT universe FROM observation_origin')).rows[0].universe;
  spec.ownerId = await player('HoldA');
  spec.otherId = await player('HoldB');
});
beforeEach(async () => {
  // This pool belongs to the isolated, per-suite test database.
  await pool.query('DELETE FROM custody_paused');
  await pool.query('DELETE FROM custody_events');
  await pool.query('DELETE FROM custody_receipts');
});
afterAll(async () => {
  await pool.end();
});
function hold(subjectId: string = randomUUID()) {
  return {
    universe: spec.universe,
    ownerId: spec.ownerId,
    requestId: randomUUID(),
    kind: 'article' as const,
    subjectId,
    hostId: randomUUID(),
    label: 'Engineering sample',
    orderedMs: 1_790_000_000_002,
    dueMs: 1_790_000_048_002,
    maker: { state: 'unrecorded', makerId: null, shareBp: 0 } as const,
  };
}
describe('Real local receipt transactions', () => {
  registerReceiptPersistence(spec);
  registerInspectionSpec(spec);
  it('cannot simultaneously freeze a physical cassette under the card and the article keys', async () => {
    const p = hold();
    await inTx((c) => newReceipt(c, p));
    await expect(
      inTx((c) => newReceipt(c, { ...p, kind: 'card', requestId: randomUUID() })),
    ).rejects.toThrow();
    const page = await inTx((c) => readReceipts(c, spec.ownerId, spec.universe));
    expect(page.entries).toHaveLength(1);
    expect(page.entries[0]!.events).toHaveLength(1);
  });
  it('rolls back a malformed seal, a missing time horizon or premature release', async () => {
    const r = (await inTx((c) => newReceipt(c, hold()))).receipt;
    for (const delay of [0, 1, -1]) {
      await expect(
        inTx((c) =>
          advanceReceipt(c, r, { phase: 'sealed', atMs: r.dueMs + delay, unlockMs: r.dueMs + 86_400_000 }),
        ),
      ).rejects.toThrow();
    }
    const page = await inTx((c) => readReceipts(c, spec.ownerId, spec.universe));
    expect(page.entries[0]!.phase).toEqual('packing');
    expect(page.entries[0]!.events).toHaveLength(1);
  });
});
describe('Paused work survives a real database round trip', () => {
  beforeEach(async () => {
    async function place() {
      const subjectId = randomUUID();
      const { receipt: r } = await inTx((c) =>
        newReceipt(c, { ...hold(subjectId), kind: 'world', hostId: subjectId }),
      );
      return (
        await inTx((c) =>
          advanceReceipt(c, r, { phase: 'sealed', atMs: r.dueMs, unlockMs: r.dueMs + 5_184_000_000 }),
        )
      ).id;
    }
    spec.receiptId = await place();
    spec.otherReceiptId = await place();
  });
  registerClockStorageSpec(spec);
});
