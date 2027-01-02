/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
/** Orders that the database stops, on the real database: a deadlock between two
 * connections, then a database that always refuses, on each family of orders. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { refusals } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { setShare } from '../../src/bourse/places.js';
import { reviseCharter } from '../../src/services/diplomacyFactions.js';
import { sendHail } from '../../src/services/comms.js';
import { organizeFleet } from '../../src/services/formations.js';
import { disassembleGear, loadItemCargo } from '../../src/services/gear.js';
import { registerPlayer } from '../../src/services/players.js';
import { createSession } from '../../src/services/sessions.js';
import { setFleePolicy } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

let s: CombatSite;
let captain: string;
let world: string;
beforeEach(async () => {
  await pool.query('DELETE FROM events');
  s = new CombatSite(pool);
  captain = await s.player();
  world = await s.planet(captain);
  await s.building(world, 'spaceport');
  await s.building(world, 'workshop');
  // Two parts: an order that runs twice would take both.
  await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES ($1,'heat_recycler'),($1,'heat_recycler')", [world]);
});
afterEach(async () => {
  await pool.query('DROP FUNCTION IF EXISTS test_refuse() CASCADE');
  await pool.query('DROP SEQUENCE IF EXISTS test_tries');
});

/** The database refuses every write of this kind. A sequence is never rolled back:
 * it counts how many transactions reached the write. */
async function refuse(table: string, operation: 'INSERT' | 'UPDATE' | 'DELETE', code: string) {
  await pool.query('CREATE SEQUENCE test_tries');
  await pool.query(`CREATE FUNCTION test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM nextval('test_tries'); RAISE EXCEPTION 'refused by the test' USING ERRCODE='${code}'; END $$`);
  await pool.query(`CREATE TRIGGER test_refuse BEFORE ${operation} ON ${table}
    FOR EACH STATEMENT EXECUTE FUNCTION test_refuse()`);
}
const tries = async () => Number((await pool.query(
  'SELECT CASE WHEN is_called THEN last_value ELSE 0 END AS n FROM test_tries')).rows[0].n);
const waiting = async () => (await pool.query(
  "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rows[0].n;
const parts = () => s.count("SELECT 1 FROM planet_items WHERE body_id=$1 AND item_key='heat_recycler'", [world]);
const stock = async () => Object.fromEntries((await pool.query(
  'SELECT resource,amount_t FROM planet_stock WHERE body_id=$1', [world])).rows.map((r) => [r.resource, Number(r.amount_t)]));
const cookie = async (player: string) => `atg_session=${(await createSession(pool, player)).token}`;

/** A second connection takes the hull at the quay. The order takes the world and waits for
 * the hull. The second connection then asks for the world: the database stops the order,
 * which has waited longer. `order` gets the world back only if it runs again. */
async function deadlock<T>(order: () => Promise<T>) {
  const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
  const other = await pool.connect();
  try {
    await other.query('BEGIN');
    await other.query('SELECT 1 FROM ships WHERE id=$1 FOR UPDATE', [hull]);
    const job = order();
    job.catch(() => {});
    await expect.poll(waiting, { timeout: 5_000, interval: 10 }).toBe(1);
    // Granted only once the order has given the world back: its transaction was stopped.
    await other.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    await other.query('ROLLBACK');
    return await job;
  } finally {
    await other.query('ROLLBACK').catch(() => undefined);
    other.release();
  }
}

describe('a real deadlock between two connections', () => {
  it('runs the order again: it succeeds once, and only once', async () => {
    const before = await stock();
    const { refunded } = await deadlock(() => disassembleGear(pool, captain, world, 'heat_recycler'));
    expect(await parts()).toBe(1);
    const after = await stock();
    const metals = Object.entries(refunded).filter(([resource]) => !['food', 'water', 'oxygen'].includes(resource));
    expect(metals.length).toBeGreaterThan(0);
    for (const [resource, tons] of metals) expect(after[resource]! - (before[resource] ?? 0)).toBeCloseTo(tons, 6);
  });

  it('answers 200 to the captain who ordered by HTTP', async () => {
    const session = await cookie(captain);
    const reply = await deadlock(async () => app.inject({
      method: 'POST', url: `/planets/${world}/items/disassemble`, headers: { cookie: session },
      payload: { itemKey: 'heat_recycler' },
    }));
    expect(reply.statusCode).toBe(200);
    expect(await parts()).toBe(1);
  });
});

describe('a database that always refuses', () => {
  it.each(['40P01', '55P03', '40001'])('ends with a sentence of the game after three tries (%s)', async (code) => {
    await refuse('planet_items', 'DELETE', code);
    await expect(disassembleGear(pool, captain, world, 'heat_recycler'))
      .rejects.toMatchObject({ code: 'not_available', refusal: refusals.worlds.pending });
    expect(await tries()).toBe(3);
    expect(await parts()).toBe(2);
  });

  it('answers 409 in the language of the captain, never 500', async () => {
    await refuse('planet_items', 'DELETE', '40P01');
    const reply = await app.inject({
      method: 'POST', url: `/planets/${world}/items/disassemble`,
      headers: { cookie: await cookie(captain), 'x-atg-language': 'fr' }, payload: { itemKey: 'heat_recycler' },
    });
    expect(reply.statusCode).toBe(409);
    expect(reply.json()).toMatchObject({ error: 'not_available', message: refusals.worlds.pending.fr });
  });

  it('names the berth for an order on a hull', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
    await refuse('ships', 'UPDATE', '40P01');
    for (const order of [
      () => loadItemCargo(pool, captain, hull, 'heat_recycler'),
      () => setFleePolicy(pool, captain, hull, true),
    ]) {
      await expect(order()).rejects.toMatchObject({ refusal: notices.berthChangedCheckFleetRetrying });
    }
    expect(await tries()).toBe(6);
    expect(await parts()).toBe(2);
  });

  it('does the same for a grouped order', async () => {
    const ids = [await s.ship(captain, 'One', { hover: world }), await s.ship(captain, 'Two', { hover: world })];
    await refuse('fleet_formations', 'INSERT', '40P01');
    await expect(organizeFleet(pool, captain, { name: 'Pair', members: ids }))
      .rejects.toMatchObject({ code: 'not_available', refusal: notices.berthChangedCheckFleetRetrying });
    expect(await tries()).toBe(3);
  });

  it('keeps the sentence of the Exchange', async () => {
    await refuse('bourse_shares', 'INSERT', '40P01');
    await expect(setShare(pool, captain, world, 'water', 10))
      .rejects.toMatchObject({ code: 'not_available', refusal: notices.exchangeChangedCheckLatestReceipt });
    expect(await tries()).toBe(3);
  });

  it('says a true sentence in diplomacy, for a transaction and for a single statement', async () => {
    const neighbour = await s.player('Neighbour');
    const theirs = await s.planet(neighbour, { dx: 1 });
    await refuse('pings', 'INSERT', '40P01');
    await expect(sendHail(pool, captain, 'planet', theirs))
      .rejects.toMatchObject({ code: 'not_available', refusal: notices.changeArrivedNothingRecorded });
    expect(await tries()).toBe(3);
    await pool.query('DROP FUNCTION test_refuse() CASCADE');
    await pool.query('DROP SEQUENCE test_tries');
    await refuse('factions', 'UPDATE', '40P01');
    await expect(reviseCharter(pool, captain, randomUUID(), 'A new charter'))
      .rejects.toMatchObject({ code: 'not_available', refusal: notices.changeArrivedNothingRecorded });
    expect(await tries()).toBe(3);
  });

  it('refuses a registration with 409, and leaves no account', async () => {
    await refuse('players', 'INSERT', '40P01');
    const email = `${randomUUID()}@test.local`;
    const reply = await app.inject({ method: 'POST', url: '/auth/register',
      payload: { email, password: 'motdepasse-solide-9', displayName: 'Testeur', politics: 'militarist' } });
    expect(reply.statusCode).toBe(409);
    expect(reply.json()).toMatchObject({ error: 'not_available', message: notices.changeArrivedNothingRecorded.en });
    expect(await tries()).toBe(3);
    expect(await s.count('SELECT 1 FROM players WHERE email=$1', [email])).toBe(0);
    await expect(registerPlayer(pool, { email, password: 'motdepasse-solide-9', displayName: 'Testeur',
      politics: 'militarist', universeSeed: 'order-retry', luckPepper: LUCK_PEPPER })).rejects.toMatchObject({ code: 'not_available' });
  });
});

describe('what is never tried again', () => {
  it('another error of the database', async () => {
    await refuse('planet_items', 'DELETE', 'P0001');
    await expect(disassembleGear(pool, captain, world, 'heat_recycler')).rejects.toMatchObject({ code: 'P0001' });
    expect(await tries()).toBe(1);
  });

  it('a lost connection', async () => {
    const holder = await pool.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
      const job = disassembleGear(pool, captain, world, 'heat_recycler');
      job.catch(() => {});
      await expect.poll(waiting, { timeout: 5_000, interval: 10 }).toBe(1);
      await pool.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname=current_database() AND wait_event_type='Lock'`);
      // The world is still held: a second try would wait here instead of failing.
      await expect(job).rejects.toMatchObject({ code: '57P01' });
      expect(await waiting()).toBe(0);
    } finally {
      await holder.query('ROLLBACK');
      holder.release();
    }
    expect(await parts()).toBe(2);
  });
});
