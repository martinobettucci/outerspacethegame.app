/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** What `lockGround` does when the world moves under it, and what the worker gives back
 * when an order holds a world. */
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { notices } from '../../src/messages/catalogue.js';
import { lockGround } from '../../src/services/hullLocks.js';
import { enqueue, EVENT_WAIT_MS, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let s: CombatSite;
let captain: string;
let world: string;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
beforeEach(async () => {
  await pool.query('DELETE FROM events');
  s = new CombatSite(pool);
  captain = await s.player();
  world = await s.planet(captain);
});

const waiting = async () => (await pool.query(
  "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rows[0].n;
const held = async (table: 'bodies' | 'ships', id: string) =>
  !(await pool.query(`SELECT id FROM ${table} WHERE id=$1 FOR UPDATE SKIP LOCKED`, [id])).rowCount;

async function transaction(run: (c: pg.PoolClient) => Promise<void>) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); await run(c); } finally { await c.query('ROLLBACK'); c.release(); }
}

describe('a hull that moves before it is taken', () => {
  it('is followed to its new world, and the first world is given back', async () => {
    const other = await s.planet(captain, { dx: 4 });
    const hull = await s.ship(captain, 'Barque', { hover: world });
    const holder = await pool.connect();
    await holder.query('BEGIN');
    await holder.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    await transaction(async (c) => {
      const taken = lockGround(c, { hulls: [hull], owner: captain });
      try {
        await expect.poll(waiting, { timeout: 5_000, interval: 10 }).toBe(1);
        await pool.query('UPDATE ships SET hover_body_id=$2 WHERE id=$1', [hull, other]);
      } finally {
        await holder.query('ROLLBACK');
        holder.release();
      }
      await taken;
      expect([await held('bodies', other), await held('ships', hull), await held('bodies', world)]).toEqual([true, true, false]);
    });
  });

  it('is refused after five tries, with nothing held', async () => {
    const hulls: string[] = [];
    for (let i = 0; i < 10; i++) hulls.push(await s.ship(captain, `Barque ${i}`, { hover: world }));
    let reads = 0;
    await transaction(async (c) => {
      // Every reading finds one hull more than the one before.
      await expect(lockGround(c, { hulls: () => hulls.slice(0, ++reads) }))
        .rejects.toMatchObject({ code: 'not_available', refusal: notices.berthChangedCheckFleetRetrying });
      expect(reads).toBe(10);
      expect([await held('bodies', world), await held('ships', hulls[0]!)]).toEqual([false, false]);
    });
  });
});

describe('a batch of the worker', () => {
  it('commits what it did before a held world, waits for this world alone, then ends', async () => {
    const free = await s.ship(captain, 'Free', { crew: 3 });
    const other = await s.planet(captain, { dx: 4 });
    const at = Date.now();
    await pool.query("UPDATE ships SET morphing_shield='hot',morph_started_at=to_timestamp($2/1000.0) WHERE id=$1", [free, at]);
    await enqueue(pool, 'shield_morph_complete', new Date(at - 2), { shipId: free, startedAtMs: at });
    await enqueue(pool, 'stock_edge', new Date(at - 1), { bodyId: world });
    await enqueue(pool, 'stock_edge', new Date(at), { bodyId: other });
    const left = () => s.count('SELECT 1 FROM events WHERE processed_at IS NULL AND due_at<=$1', [new Date(at)]);
    const order = await pool.connect();
    await order.query('BEGIN');
    await order.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    const pass = processDueEvents(pool, baseHandlers(1), { nowMs: at });
    try {
      await expect.poll(left, { timeout: 5_000, interval: 10 }).toBe(2);
      // The dates stay in order: the later event of another world does not go first.
      expect((await s.row('SELECT shield_hot FROM ships WHERE id=$1', [free]))!.shield_hot).toBe(true);
      // The order can still take a hull that the first event has written.
      await order.query("SET LOCAL lock_timeout='2s'");
      await order.query('SELECT 1 FROM ships WHERE id=$1 FOR UPDATE', [free]);
    } finally {
      await order.query('ROLLBACK');
      order.release();
    }
    expect(await pass).toMatchObject({ processed: 3, failed: 0 });
    expect(await left()).toBe(0);
  });

  it('is finished before a stop asked while it waits', async () => {
    const at = Date.now();
    await enqueue(pool, 'stock_edge', new Date(at - 1), { bodyId: world });
    await enqueue(pool, 'noop', new Date(at), {});
    const order = await pool.connect();
    await order.query('BEGIN');
    await order.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    const stop = new AbortController();
    const pass = processDueEvents(pool, baseHandlers(1), { nowMs: at, signal: stop.signal });
    try {
      await expect.poll(waiting, { timeout: 5_000, interval: 10 }).toBe(1);
      stop.abort();
      // Longer than one wait of the event: it has yielded and asked again.
      await new Promise((done) => setTimeout(done, 3 * EVENT_WAIT_MS));
    } finally {
      await order.query('ROLLBACK');
      order.release();
    }
    expect(await pass).toMatchObject({ processed: 2, failed: 0 });
  });
});
