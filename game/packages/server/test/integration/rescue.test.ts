/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, RESCUE, rescueStores, type RescueOrder, type RescueReply, type RescueTable,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { rescueOrder } from '../../src/services/rescue.js';
import { createSession } from '../../src/services/sessions.js';
import { setDevSpeed, withGameClock } from '../../src/sim/devClock.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers, popDaily, stockEdge } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

const previous = config.TIME_SCALE;
const settings = { ...config, ATG_DEV_CLOCK: true };
const day = 86_400_000;
const start = Date.now() + day;
class Colony extends CombatSite { override readonly now = start; }
let pool: pg.Pool, app: FastifyInstance, site: Colony;
let owner: string, other: string, cookie: string, visitor: string, home: string;

beforeAll(async () => { pool = await createTestPool(); }, 60_000);
afterAll(async () => {
  config.TIME_SCALE = previous;
  if (pool) {
    await pool.query('TRUNCATE dev_clock');
    await pool.end();
  }
});

async function world(dx: number, lose = true, ore = 500) {
  const id = await site.planet(owner, { dx });
  await pool.query(`UPDATE bodies SET population=64, pop_children=1, pop_seniors=1, climate='hot',
      peoples='{"forged":{"actives":54},"vess":{"actives":2}}', pop_as_of=$2 WHERE id=$1`,
    [id, new Date(start)]);
  await site.stock(id, 'ore', ore);
  if (lose) await dry(id);
  return id;
}
const dry = async (id: string) => {
  await site.stock(id, 'oxygen', 0);
  await orderTransaction(pool, c => stockEdge(c,
    { kind: 'stock_edge', dueAt: new Date(start), id: '0', payload: { bodyId: id } }));
};
const census = async (id: string) => (await site.row(`SELECT owner_id, population, pop_children, pop_seniors,
    peoples, trades, demo_counters, pop_as_of, colonized_at, clock_deadlines, rescue_loss,
    (SELECT jsonb_object_agg(resource, amount_t) FROM planet_stock WHERE body_id=$1) AS goods,
    (SELECT count(*)::int FROM events WHERE processed_at IS NULL AND payload->>'bodyId'=b.id::text) AS pending
    FROM bodies b WHERE id=$1`, [id]))!;
const player = () => site.row('SELECT rescue_body_id, rescue_at FROM players WHERE id=$1', [owner]);
const view = async (id: string) => {
  const res = await app.inject({ method: 'GET', url: '/planets/' + id, headers: { cookie } });
  expect(res.statusCode, res.body).toBe(200);
  return res.json();
};
const post = (body: string, payload: object, session = cookie) => app.inject({ method: 'POST',
  url: '/planets/' + body + '/rescue', payload, headers: { cookie: session } });
const open = async (body: string, payload: object = { kind: 'call' }, session = cookie) => {
  const res = await post(body, payload, session);
  expect(res.statusCode, res.body).toBe(200);
  expect(res.headers['cache-control']).toBe('private, no-store');
  const reply = res.json<RescueReply>();
  if (reply.kind !== 'table') throw Error('Expected the civilian ship');
  return reply.table;
};
const offer = async (body: string, tons = 500, visit?: string) =>
  open(body, { kind: 'offer', visit: visit ?? (await open(body)).visit, lines: [{ key: 'ore', tons }] });
const agree = (table: RescueTable): RescueOrder => ({
  kind: 'agree', visit: table.visit, ticket: table.quote!.ticket!, confirmed: true,
});
const elapse = async (wall: number) => pool.query(
  'UPDATE dev_clock SET seen_ms=$1 WHERE revision=(SELECT max(revision) FROM dev_clock)', [start + wall]);

describe.each([1, 3600])('a lost colony at ×%i', speed => {
  beforeAll(async () => {
    settings.TIME_SCALE = config.TIME_SCALE = speed;
    app = await buildServer({ pool, config: settings });
  });
  afterAll(async () => { await app?.close(); });
  beforeEach(async () => {
    await pool.query(`TRUNCATE dev_clock, economic_observations, observation_intervals,
      census_snapshots, events, npcs, ships, bodies, players CASCADE`);
    await pool.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
      VALUES(1,$1,$1,$2,$2,0,$2)`, [speed, start]);
    await pool.query('INSERT INTO census_snapshots(taken_at,totals) VALUES ($1,$2)',
      [new Date(start), Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, { totalT: 10 }]))]);
    site = new Colony(pool);
    owner = await site.player('Aria');
    other = await site.player('Bela');
    cookie = 'atg_session=' + (await createSession(pool, owner)).token;
    visitor = 'atg_session=' + (await createSession(pool, other)).token;
    home = await world(0);
  });

  it('distinguishes a death from leaving, a fraction, a never living colony and a vacant title', async () => {
    const still = await world(10, false);
    expect((await view(still)).rescue).toBeUndefined();
    expect((await post(still, { kind: 'call' })).statusCode).toBe(409);
    expect((await post(home, { kind: 'call' }, visitor)).statusCode).toBe(403);
    expect((await view(home)).rescue).toEqual({ lost: true, nextAt: null });
    await pool.query(`UPDATE bodies SET population=54, pop_children=0, pop_seniors=0,
      peoples='{"forged":{"actives":54}}', demo_counters='{"deaths":{"actives":2}}' WHERE id=$1`, [still]);
    expect((await post(still, { kind: 'call' })).statusCode).toBe(409);
    const old = await offer(home);
    await pool.query('UPDATE bodies SET population=54.001, pop_children=0.001 WHERE id=$1', [home]);
    expect((await post(home, agree(old))).statusCode).toBe(409);
    expect((await census(home)).rescue_loss).toBe(false);
    await pool.query('UPDATE bodies SET population=54, pop_children=0 WHERE id=$1', [home]);
    expect((await post(home, { kind: 'call' })).statusCode).toBe(409);
    await pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [home]);
    expect((await post(home, { kind: 'call' })).statusCode).toBe(403);
  });

  it('opens after an ordinary daily death as well as a stock edge', async () => {
    const id = await world(10, false);
    await orderTransaction(pool, c => popDaily(c, { kind: 'pop_daily', dueAt: new Date(start + day / speed),
      payload: { bodyId: id }, id: '0' }));
    expect((await census(id)).rescue_loss).toBe(true);
    await elapse(day / speed);
    expect((await open(id)).quote).toBeNull();
  });

  it('previews the actual shortage, pays exactly once, keeps the old roll and rearms the clocks', async () => {
    const before = await census(home);
    expect(before).toMatchObject({ population: 54, rescue_loss: true });
    await pool.query(`INSERT INTO world_fuel_rates(body_id,resource,fuel,rate) VALUES ($1,'ore','fuel_cold',1000)`, [home]);
    const table = await offer(home);
    expect(table.quote).toMatchObject({ count: 200, homeless: true, paid: [{ key: 'ore', tons: 189.02069 }] });
    expect(table.quote!.warnings.water?.days).toBeGreaterThan(0);
    expect(table.quote!.warnings.oxygen?.days).toBeGreaterThan(0);
    expect(JSON.stringify(table)).not.toMatch(/totalT|proposed|fuelRates|referenceDays|rescue_loss/);
    expect(await census(home)).toEqual(before);
    expect(await player()).toEqual({ rescue_body_id: null, rescue_at: null });
    const sign = agree(table);
    expect((await post(home, sign, visitor)).statusCode).toBe(403);
    expect((await post(home, { ...sign, confirmed: false })).statusCode).toBe(400);
    const res = await post(home, sign);
    const nextAt = new Date(start + day).toISOString();
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ kind: 'landed', nextAt });
    expect(await player()).toEqual({ rescue_body_id: home, rescue_at: new Date(start) });
    const after = await census(home);
    expect(after).toMatchObject({ population: 254, pop_children: 24, pop_seniors: 16,
      peoples: { forged: before.peoples.forged, vess: { children: 6, actives: 40, seniors: 4 } },
      rescue_loss: false, colonized_at: before.colonized_at, pop_as_of: before.pop_as_of,
      demo_counters: before.demo_counters, trades: before.trades });
    expect(after.goods.ore).toBeCloseTo(500 - 189.02069, 8);
    for (const [k, t] of Object.entries(rescueStores(200))) expect(after.goods[k]).toBeCloseTo(t, 9);
    expect((await site.count(`SELECT FROM events WHERE kind='stock_edge' AND processed_at IS NULL
      AND payload->>'bodyId'=$1`, [home]))).toBeGreaterThan(0);
    expect((await view(home)).rescue).toEqual({ lost: false, nextAt });
    expect((await post(home, sign)).statusCode).toBe(409);
    expect(await census(home)).toEqual(after);
    await dry(home);
    expect((await view(home)).rescue).toEqual({ lost: true, nextAt });
    expect((await post(home, { kind: 'call' })).statusCode).toBe(409);
    expect(await site.count('SELECT FROM ships', [])).toBe(0);
  });

  it('revokes an old quote on underpayment and cannot borrow the incoming cargo', async () => {
    const poor = await world(20, true, 4);
    const table = await offer(poor, 500);
    expect(table.quote).toMatchObject({ count: 4, paid: [{ key: 'ore', tons: 3.780414 }] });
    const low = await offer(poor, 3.780413, table.visit);
    expect(low.quote).toMatchObject({ count: 0, ticket: null, paid: [] });
    expect((await post(poor, agree(table))).statusCode).toBe(409);
    expect((await post(poor, { ...agree(table), ticket: randomUUID() })).statusCode).toBe(409);
    const air = await open(poor, { kind: 'offer', visit: table.visit, lines: [{ key: 'oxygen', tons: 1 }] });
    expect(air.quote!.ticket).toBeNull();
    const fair = await offer(poor, 4, table.visit);
    expect((await post(poor, agree(fair))).statusCode).toBe(200);
    const saved = await census(poor);
    expect(saved.population).toBe(58);
    expect(saved.goods.ore).toBeCloseTo(0.219586, 8);
  });

  it('uses the post-payment world and refuses a new danger, new rates or missing goods', async () => {
    await site.stock(home, 'water', 100);
    await site.stock(home, 'oxygen', 100);
    await site.stock(home, 'food_2', 100);
    await site.stock(home, 'food_3', 100);
    const safe = await offer(home);
    expect(safe.quote!.warnings).toEqual({});
    await site.stock(home, 'water', 0);
    const before = await census(home);
    expect((await post(home, agree(safe))).statusCode).toBe(409);
    expect(await census(home)).toEqual(before);
    await site.stock(home, 'water', 1);
    const later = await offer(home, 500, safe.visit);
    expect(later.quote!.warnings.water?.days).toBeGreaterThan(7);
    await site.stock(home, 'water', 0);
    // Water was already on the ticket, but it would run out earlier.
    expect((await post(home, agree(later))).statusCode).toBe(409);
    expect(await census(home)).toEqual(before);
    const unsafe = await offer(home, 500, safe.visit);
    expect(unsafe.quote!.warnings.water).toBeDefined();
    await site.stock(home, 'ore', 0);
    expect((await post(home, agree(unsafe))).statusCode).toBe(409);
    await site.stock(home, 'water', 100);
    await site.stock(home, 'oxygen', 189.02069);
    const wet = await open(home, { kind: 'offer', visit: safe.visit, lines: [{ key: 'oxygen', tons: 189.02069 }] });
    expect(wet.quote!.warnings.oxygen).toBeDefined();
    await pool.query(`INSERT INTO census_snapshots(taken_at,totals) VALUES ($1,'{"oxygen":{"totalT":100000000}}')`,
      [new Date(start + 1)]);
    expect((await post(home, agree(wet))).statusCode).toBe(409);
    expect((await census(home)).population).toBe(54);
    expect((await player())!.rescue_at).toBeNull();
  });

  it('takes several goods in order and leaves the excess on the ground without a port', async () => {
    await site.stock(home, 'water', 1);
    const { visit } = await open(home);
    const table = await open(home, { kind: 'offer', visit,
      lines: [{ key: 'water', tons: 1 }, { key: 'ore', tons: 500 }] });
    const [water, ore] = table.quote!.paid;
    expect(table.quote!.count).toBe(RESCUE.max);
    expect(water).toEqual({ key: 'water', tons: 1 });
    expect(ore!.key).toBe('ore');
    expect(ore!.tons).toBeGreaterThan(0);
    expect(ore!.tons).toBeLessThan(189.02069);
    expect(table.quote!.warnings.water).toBeDefined();
    expect((await post(home, agree(table))).statusCode).toBe(200);
    const after = await census(home);
    expect(after.goods.water).toBeCloseTo(rescueStores(RESCUE.max).water, 9);
    expect(after.goods.ore).toBeCloseTo(500 - ore!.tons, 9);
    expect(await site.count('SELECT FROM buildings WHERE body_id=$1', [home])).toBe(0);
    expect(await site.count('SELECT FROM npcs WHERE owner_id=$1', [owner])).toBe(0);
  });

  it('lets the ordinary oxygen edge end the rescued party with nobody connected', async () => {
    const table = await offer(home);
    expect((await post(home, agree(table))).statusCode).toBe(200);
    await elapse(7 * day / speed);
    await withGameClock(pool, settings, async () => {
      const events = await processDueEvents(pool, baseHandlers(speed));
      expect(events.failed).toBe(0);
      expect(events.processed).toBeGreaterThan(0);
    });
    const lost = await census(home);
    expect(lost.rescue_loss).toBe(true);
    expect(lost.owner_id).toBe(owner);
    expect(lost.population).toBeCloseTo(54);
    expect(lost.goods.oxygen).toBeCloseTo(0, 7);
    const recall = await post(home, { kind: 'call' });
    expect(recall.statusCode, recall.body).toBe(speed === 1 ? 200 : 409);
  });

  it('rolls back a failure after delivery including every stock and queued event', async () => {
    const table = await offer(home);
    const before = await census(home);
    await pool.query('ALTER TABLE players ADD CONSTRAINT stop_rescue CHECK (rescue_at IS NULL) NOT VALID');
    try {
      await expect(withGameClock(pool, settings, () => rescueOrder(pool, owner, home, agree(table))))
        .rejects.toMatchObject({ code: '23514' });
    } finally { await pool.query('ALTER TABLE players DROP CONSTRAINT stop_rescue'); }
    expect(await census(home)).toEqual(before);
    expect((await player())!.rescue_at).toBeNull();
    expect((await post(home, agree(table))).statusCode).toBe(200);
  });

  it('guards a siege and a transfer, even if the original owner buys the title back', async () => {
    const table = await offer(home);
    await pool.query(`INSERT INTO combat_engagements(body_id,initiator_id,defender_id,mode,started_at,next_at)
      VALUES($1,$2,$3,'raid',now(),now()+interval '1 minute')`, [home, other, owner]);
    expect((await view(home)).rescue.blocked).toBe('battle');
    expect((await post(home, agree(table))).statusCode).toBe(409);
    expect((await post(home, { kind: 'call' })).statusCode).toBe(409);
    await pool.query('DELETE FROM combat_engagements WHERE body_id=$1', [home]);
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [home, other]);
    expect((await post(home, agree(table))).statusCode).toBe(403);
    expect((await post(home, agree(table), visitor)).statusCode).toBe(409);
    const next = await open(home, { kind: 'call' }, visitor);
    expect(next.visit).not.toBe(table.visit);
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [home, owner]);
    expect((await post(home, agree(table))).statusCode).toBe(409);
    expect((await open(home)).visit).not.toBe(next.visit);
  });

  it('checks both occupied sites and a closed world again at agreement', async () => {
    const table = await offer(home);
    await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index,ground_reopens_at)
      VALUES ($1,'depot',1,'occupied',0,0,$2)`, [home, new Date(start + day)]);
    expect((await view(home)).rescue.blocked).toBe('battle');
    expect((await post(home, agree(table))).statusCode).toBe(409);
    await pool.query("UPDATE buildings SET status='active',ground_reopens_at=NULL WHERE body_id=$1", [home]);
    const fresh = await offer(home);
    await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
      label,phase,revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
      SELECT universe,$1,gen_random_uuid(),'world',$2,$2,'Home','sealed',1,$3::bigint-1,$3,$3,$3::bigint+5184000000
      FROM observation_origin`, [owner, home, start]);
    expect((await view(home)).rescue.blocked).toBe('closed');
    const before = await census(home);
    expect((await post(home, agree(fresh))).statusCode).toBe(409);
    expect((await post(home, { kind: 'call' })).statusCode).toBe(409);
    expect((await player())!.rescue_at).toBeNull();
    expect(await census(home)).toEqual(before);
  });

  it('spends no day when the ship leaves or expires without a connected player', async () => {
    const table = await offer(home);
    const close = { kind: 'leave', visit: table.visit };
    expect((await post(home, close)).json()).toEqual({ kind: 'left' });
    expect((await post(home, agree(table))).statusCode).toBe(409);
    const second = await offer(home);
    expect(Date.parse(second.until)).toBe(start + RESCUE.visitMinutes * 60_000);
    await post(home, close);
    await elapse(RESCUE.visitMinutes * 60_000);
    expect((await post(home, agree(second))).statusCode).toBe(409);
    expect((await player())!.rescue_at).toBeNull();
    expect((await open(home)).visit).not.toBe(second.visit);
  });

  it('supersedes a simultaneous call and serializes the two copies of one ticket', async () => {
    await withGameClock(pool, settings, async () => {
      const both = await Promise.all([0, 1].map(() => rescueOrder(pool, owner, home, { kind: 'call' })));
      const offers = await Promise.allSettled(both.map(reply => {
        if (reply.kind !== 'table') throw Error('Expected visit');
        return rescueOrder(pool, owner, home, { kind: 'offer', visit: reply.table.visit,
          lines: [{ key: 'ore', tons: 500 }] });
      }));
      expect(offers.filter(r => r.status === 'rejected')).toHaveLength(1);
      const only = offers.find(r => r.status === 'fulfilled');
      if (only?.status !== 'fulfilled' || only.value.kind !== 'table') throw Error('Expected one quote');
      const sign = agree(only.value.table);
      const orders = await Promise.allSettled([0, 1].map(() => rescueOrder(pool, owner, home, sign)));
      expect(orders.filter(r => r.status === 'fulfilled')).toHaveLength(1);
      expect(orders.find(r => r.status === 'rejected')).toMatchObject({ reason: { code: 'not_available' } });
    });
    const after = await census(home);
    expect(after.population).toBe(254);
    expect(after.goods.ore).toBeCloseTo(500 - 189.02069, 8);
  });

  it('allows one of two worlds, then waits for the exact real day even if game time stops', async () => {
    const second = await world(10);
    const a = await offer(home), b = await offer(second);
    // One scoped clock, two ordinary pool clients. Two HTTP requests
    // under the development clock alone would serialize at its entrance.
    const orders = await withGameClock(pool, settings, () => Promise.allSettled([
      rescueOrder(pool, owner, home, agree(a)), rescueOrder(pool, owner, second, agree(b)),
    ]));
    expect(orders.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(orders.find(r => r.status === 'rejected')).toMatchObject({ reason: { code: 'not_available' } });
    const [won, waiting, stale] = orders[0].status === 'fulfilled' ? [home, second, b] : [second, home, a];
    expect((await census(won)).population).toBe(254);
    const before = await census(waiting);
    expect(before.population).toBe(54);
    expect(before.goods.ore).toBe(500);
    expect((await view(waiting)).rescue.nextAt).toBe(new Date(start + day).toISOString());
    expect((await post(waiting, agree(stale))).statusCode).toBe(409);
    await withGameClock(pool, settings, async () => { await setDevSpeed(0, 1); });
    await elapse(day - 1);
    expect((await post(waiting, { kind: 'call' })).statusCode).toBe(409);
    expect(await census(waiting)).toEqual(before);
    await elapse(day);
    expect((await view(won)).rescue).toBeUndefined();
    expect((await post(waiting, agree(stale))).statusCode).toBe(409);
    const next = await offer(waiting);
    expect((await post(waiting, agree(next))).statusCode).toBe(200);
    expect(await player()).toEqual({ rescue_body_id: waiting, rescue_at: new Date(start + day) });
  });

  it('returns and reapplies 174, keeping purchases and admitting only known deaths in the old census', async () => {
    const delivered = await world(10);
    const table = await offer(delivered);
    expect((await post(delivered, agree(table))).statusCode).toBe(200);
    const before = await census(delivered);
    const gone = await world(20);
    const unknown = await world(30);
    const colony = await world(40);
    const sql = (back = false) => readFile(new URL('../../migrations/' +
      (back ? 'return/' : '') + '174_people_rescue.sql', import.meta.url), 'utf8');
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query(await sql(true));
      expect((await c.query("SELECT FROM schema_migrations WHERE name='174_people_rescue.sql'")).rowCount).toBe(0);
      await c.query('UPDATE bodies SET is_starter=true, colonized_at=created_at WHERE id=ANY($1::uuid[])',
        [[home, gone]]);
      await c.query(`UPDATE bodies SET demo_counters=demo_counters||'{"exodus":{"actives":1}}' WHERE id=$1`, [gone]);
      await c.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1', [colony, new Date(start)]);
      await c.query(`INSERT INTO news_events(kind,occurred_at,actor_id,body_id,settlers)
        VALUES ('settled',$1,$2,$3,'{"vess":1,"forged":54,"human":0}')`, [new Date(start), owner, colony]);
      await c.query(await sql());
      const rows = await c.query('SELECT id FROM bodies WHERE rescue_loss');
      expect(rows.rows.map(b => b.id).sort()).toEqual([home, colony].sort());
      expect(rows.rows.some(b => b.id === unknown)).toBe(false);
      const result = await c.query('SELECT population,peoples FROM bodies WHERE id=$1', [delivered]);
      expect(result.rows[0]).toEqual({ population: before.population, peoples: before.peoples });
      const goods = await c.query('SELECT jsonb_object_agg(resource, amount_t) AS goods FROM planet_stock WHERE body_id=$1',
        [delivered]);
      expect(goods.rows[0].goods).toEqual(before.goods);
    } finally { await c.query('ROLLBACK'); c.release(); }
  });
});
