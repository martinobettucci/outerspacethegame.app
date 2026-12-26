/** @verifies docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** A player's order takes a docked hull and its carrier in identifier order. A removal
 * that ends, the loss of the carrier and a nova take the same hulls: in the same order,
 * or the database cancels one of the two. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CRUSADER } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull } from './helpers.js';

const ROUNDS = 20;
let pool: pg.Pool;
let app: FastifyInstance;
let captain: { id: string; cookie: string };

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  const email = `${randomUUID()}@test.local`;
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName: 'Aurora', email, password: 'testing-new-account-321', politics: 'industrialist' } });
  expect(reply.statusCode, reply.body).toBe(201);
  const header = reply.headers['set-cookie'];
  const { rows: [row] } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  captain = { id: row.id, cookie: (Array.isArray(header) ? header[0] : header)!.split(';')[0]! };
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function post(url: string, payload: object) {
  const reply = await app.inject({ method: 'POST', url, headers: { cookie: captain.cookie }, payload });
  return { status: reply.statusCode, body: reply.body };
}

/** A Crusader and a medium cargo hull moored to its flying docks, with identifiers in the wanted order. */
async function pair(guestFirst: boolean) {
  const s = new CombatSite(pool);
  const carrier = await s.ship(captain.id, 'Ark', { size: 'l' });
  await pool.query(`UPDATE ships SET crusader_infra=$2,crusader_items='{"cargo_netting":5}',crusader_stock='{}',
      crusader_pop='{"children":5,"actives":50,"seniors":5}' WHERE id=$1`, [carrier, CRUSADER.infra]);
  // Identifiers are random: draw hulls until one falls on the wanted side.
  let guest = await s.ship(captain.id, 'Barque', { category: 'cargo' });
  while ((guest < carrier) !== guestFirst) guest = await s.ship(captain.id, 'Barque', { category: 'cargo' });
  await staffTestHull(pool, guest);
  await pool.query("UPDATE ships SET status='docked',follow_ship_id=$2 WHERE id=$1", [guest, carrier]);
  return { s, carrier, guest };
}
type Pair = Awaited<ReturnType<typeof pair>>;

/** Each path prepares its pair, then answers with the work of the server. */
const paths: Array<[string, (at: Pair) => Promise<() => Promise<unknown>>]> = [
  ['a removal that ends', async (at) => {
    await pool.query(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [at.guest]);
    const reply = await post(`/ships/${at.guest}/uninstall`, { itemKey: 'cargo_netting' });
    expect(reply.status, reply.body).toBe(200);
    const event = await at.s.edge('item_uninstalled', { shipId: at.guest }, false);
    return async () => {
      await at.s.apply(event);
      const hull = await at.s.row('SELECT accessories,installing_item FROM ships WHERE id=$1', [at.guest]);
      expect(hull).toMatchObject({ accessories: [], installing_item: null });
    };
  }],
  ['the loss of the carrier', async (at) => {
    const ship = (await at.s.row('SELECT * FROM ships WHERE id=$1', [at.carrier]))!;
    return async () => {
      await combatTransaction(pool, (c) => destroyShip(c, ship as never, { x: at.s.x, y: at.s.y }, Date.now()));
      expect(await at.s.count('SELECT 1 FROM ships WHERE id=$1', [at.carrier])).toBe(0);
    };
  }],
  ['a carrier broken by debris', async (at) => {
    await pool.query(`UPDATE ships SET hull_kinetic_hp_per_day=1000,hull_wear_hp_per_day=-1000,hull_hp=1e-12,hull_as_of=now()-interval '1 hour'
        WHERE id=$1`, [at.carrier]);
    return async () => {
      await at.s.apply({ id: '0', kind: 'debris_loss', dueAt: new Date(), payload: { shipId: at.carrier } });
      expect(await at.s.count('SELECT 1 FROM ships WHERE id=$1', [at.carrier])).toBe(0);
    };
  }],
  ['a volley that breaks the carrier', async (at) => {
    const enemy = await at.s.player('Raiders');
    const raider = await at.s.ship(enemy, 'Raider', { size: 'l' });
    await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1', [at.carrier]);
    await at.s.order(enemy, { action: 'attack', shipIds: [raider], targetId: at.carrier });
    const battle = (await at.s.row('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [at.carrier]))!;
    const event = await at.s.edge('combat_round', { id: battle.engagement_id }, false);
    return async () => {
      await at.s.apply(event);
      expect(await at.s.count('SELECT 1 FROM ships WHERE id=$1', [at.carrier])).toBe(0);
    };
  }],
  ['a nova', async (at) => {
    const star = (await at.s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
       VALUES('star','Spent',$1,$2,$3,'m',0,100,now(),2) RETURNING id`, [at.s.x + 1, at.s.y, randomUUID()]))!;
    return async () => {
      await at.s.apply({ id: '0', kind: 'star_supernova', dueAt: new Date(), payload: { bodyId: star.id } });
      expect(await at.s.count('SELECT 1 FROM ships WHERE id=ANY($1::uuid[])', [[at.carrier, at.guest]])).toBe(0);
    };
  }],
];

/** The order of the captain: it takes both hulls, then answers or refuses. */
const order = (at: Pair) => post(`/ships/${at.guest}/item-cargo`, { itemKey: 'cargo_netting', direction: 'load' });

const sides: Array<[string, boolean]> = [['before', true], ['after', false]];

describe.each(paths)('%s', (_, prepare) => {
  it.each(sides)('holds no hull above the lowest one while it waits for it (guest %s the carrier)', async (_side, guestFirst) => {
    const at = await pair(guestFirst);
    const work = await prepare(at);
    const [low, high] = [at.guest, at.carrier].sort();
    const holder = await pool.connect();
    let done: Promise<unknown> | undefined;
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM ships WHERE id=$1 FOR UPDATE', [low]);
      const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
      done = work();
      done.catch(() => {});
      await expect.poll(async () => (await pool.query(
        'SELECT count(*)::int AS n FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rows[0].n,
      { timeout: 5_000, interval: 20 }).toBeGreaterThan(0);
      // Refused at once if the waiting path already holds the higher hull.
      await holder.query('SELECT 1 FROM ships WHERE id=$1 FOR UPDATE NOWAIT', [high]);
    } finally {
      await holder.query('ROLLBACK');
      holder.release();
      await done?.catch(() => {});
    }
    await done;
  });

  it.each(sides)(`serves both orders sent together, ${ROUNDS} times (guest %s the carrier)`, async (_side, guestFirst) => {
    const failures: string[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      const at = await pair(guestFirst);
      const work = await prepare(at);
      // The two orders do not always arrive in the same instant.
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const [served, answer] = await Promise.allSettled([wait(round % 4).then(work), order(at)]);
      if (served.status === 'rejected') failures.push(`round ${round}: ${(served.reason as Error).message}`);
      if (answer.status === 'rejected') failures.push(`round ${round}: ${String(answer.reason)}`);
      else if (![200, 404, 409].includes(answer.value.status)) failures.push(`round ${round}: ${answer.value.body}`);
    }
    expect(failures).toEqual([]);
    // Twenty joint rounds are slow on a busy machine; a deadlock fails at once.
  }, 300_000);
});
