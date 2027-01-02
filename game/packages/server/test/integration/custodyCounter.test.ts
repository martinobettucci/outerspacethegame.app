/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.6 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestPool } from './helpers.js';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import {
  archiveCustody,
  custodyInventory,
  packSubject,
  releaseSubject,
} from '../../src/custody/deposit.js';
import { hitStore, loseHost, hasHold } from '../../src/custody/incidents.js';
import { collectExchangeClaim } from '../../src/services/exchangeBase.js';
import { listPlanetGear, loadItemCargo, disassembleGear } from '../../src/services/gear.js';
import { useBuildingPlan } from '../../src/services/planets.js';
import { CombatSite } from './combatFixtures.js';
import { LOCAL_STACK_MARK } from './reservation.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { enqueue } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { processDueEvents } from '../../src/sim/events.js';
let app: FastifyInstance, pool: pg.Pool;
type Owner = { cookie: string; id: string; home: string };
let a: Owner, b: Owner;
const settings = {
  ...loadConfig(),
  ATG_LOCAL_REGISTRY: true,
  DATABASE_URL: LOCAL_STACK_MARK,
};
const root = '/registry/custody';
async function register(tag: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: {
      email: tag + '@atg.local',
      displayName: tag,
      password: 'Deck-issued-43',
      politics: 'industrialist',
    },
  });
  expect(res.statusCode).toBe(201);
  const raw = res.headers['set-cookie'];
  return {
    cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!,
    id: res.json().playerId,
    home: res.json().starterPlanetId,
  };
}
const headers = (p: Owner) => ({ 'x-atg-viewer': p.id, origin: settings.CLIENT_ORIGIN, cookie: p.cookie });
const call = (p: Owner, suffix = '', payload?: Record<string, unknown>) =>
  app.inject({ method: payload ? 'POST' : 'GET', url: root + suffix, headers: headers(p), payload });
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
  a = await register('Surveyor');
  b = await register('Broadside');
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

const day = 86_400_000;
async function article(p: Owner, key = 'plan_mine', warehouse: string | null = null) {
  const {
    rows: [row],
  } = await pool.query(
    'INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,$2,$3) RETURNING id',
    [p.home, key, warehouse],
  );
  return {
    hostId: p.home,
    kind: key.startsWith('plan_') ? ('card' as const) : ('article' as const),
    subjectId: String(row.id),
    requestId: randomUUID(),
  };
}
async function docked(p: Owner) {
  const {
    rows: [s],
  } = await pool.query("SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo'", [p.id]);
  return String(s.id);
}
async function entitled(p: Owner) {
  await pool.query("UPDATE players SET created_at=now()-interval '46 days' WHERE id=$1", [p.id]);
}
async function rowsAt(id: string) {
  return (
    await pool.query('SELECT id FROM planet_items WHERE body_id=$1 ORDER BY created_at,id', [id])
  ).rows.map((r) => r.id as string);
}
async function within<T>(action: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const value = await action(c);
    await c.query('COMMIT');
    return value;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
async function run(nowMs: number) {
  expect((await processDueEvents(pool, baseHandlers(), { nowMs })).failed).toBe(0);
}
describe('The physical receipt follows one article', () => {
  it('the local archive has an explicit viewer, strict input, a real age and a private issuer', async () => {
    const p = await register('Newcomer');
    const order = await article(p);
    const suffix = '?hostId=' + p.home;
    expect(
      (await app.inject({ method: 'GET', url: root + suffix, headers: { cookie: p.cookie } })).statusCode,
    ).toBe(403);
    expect((await call(p, suffix + '&extra=yes')).statusCode).toBe(400);
    expect((await call(p, '/pack', { ...order, nowMs: Date.now() })).statusCode).toBe(400);
    expect((await call(p, '/history?page=2.2')).statusCode).toBe(400);
    const stock = await call(p, suffix);
    expect(stock.statusCode, stock.body).toBe(200);
    expect(stock.headers['cache-control']).toContain('no-store');
    expect(stock.json().goods[0]).toMatchObject({ blocked: 'age', receipt: null });
    expect(stock.json().eligibleMs - stock.json().now).toBeGreaterThan(44 * day);
    expect((await call(p, '/pack', order)).statusCode).toBe(403);
    expect((await call(b, suffix)).statusCode).toBe(404);
    expect((await call(b, '/history')).json().total).toBe(0);
    await entitled(p);
    const start = await call(p, '/pack', order);
    expect(start.statusCode, start.body).toBe(200);
    const { id, revision } = start.json();
    expect((await call(p, '/pack', order)).json().id).toBe(id);
    expect((await call(b, '/release', { receiptId: id, revision })).statusCode).toBe(400);
    expect((await call(b, '/release', { receiptId: id, revision: 1 })).statusCode).toBe(404);
    expect((await call(p, '/history?active=true')).json().total).toBe(1);
  });
  it('reserves the first copy, permits the second in cargo, and never returns two', async () => {
    await entitled(a);
    const order = await article(a),
      other = await article(a),
      at = Date.now();
    const clock = { at, scale: 3600 };
    const [r, retry] = await Promise.all([
      packSubject(pool, a.id, order, clock),
      packSubject(pool, a.id, order, clock),
    ]);
    expect(retry).toEqual(r);
    expect(r.dueMs - at).toBe(48000);
    await expect(packSubject(pool, a.id, { ...order, requestId: randomUUID() }, clock)).rejects.toThrow();
    await expect(
      packSubject(pool, a.id, { ...order, subjectId: other.subjectId }, clock),
    ).rejects.toThrow();
    await expect(
      releaseSubject(pool, a.id, { receiptId: r.id, revision: r.revision }, clock),
    ).rejects.toThrow();
    const storage = await custodyInventory(pool, a.id, a.home);
    expect(storage.used).toBe(2);
    expect(storage.held).toMatchObject({ packing: 1, sealed: 0 });
    expect((await listPlanetGear(pool, a.id, a.home)).items).toEqual([{ itemKey: 'plan_mine', count: 1 }]);
    const ship = await docked(a);
    await loadItemCargo(pool, a.id, ship, 'plan_mine');
    expect(await rowsAt(a.home)).toEqual([order.subjectId]);
    expect(
      (await pool.query('SELECT item_cargo_ids FROM ships WHERE id=$1', [ship])).rows[0].item_cargo_ids,
    ).toEqual([other.subjectId]);
    await expect(loadItemCargo(pool, a.id, ship, 'plan_mine')).rejects.toThrow();
    await pool.query("DELETE FROM tech_unlocks WHERE body_id=$1 AND node_key='mine'", [a.home]);
    await expect(useBuildingPlan(pool, a.id, a.home, 'mine')).rejects.toThrow();
    await run(r.dueMs - 1);
    expect((await custodyInventory(pool, a.id, a.home)).goods[0]!.receipt!.phase).toBe('packing');
    await run(r.dueMs);
    const sealed = (await custodyInventory(pool, a.id, a.home)).goods[0]!.receipt!;
    expect(sealed).toMatchObject({ phase: 'sealed', unlockMs: r.dueMs + 60 * day });
    await expect(loadItemCargo(pool, a.id, ship, 'plan_mine')).rejects.toThrow();
    await expect(
      releaseSubject(pool, a.id, { receiptId: r.id, revision: r.revision }, { at: r.dueMs }),
    ).rejects.toThrow();
    const restore = () =>
      releaseSubject(pool, a.id, { receiptId: r.id, revision: sealed.revision }, { at: r.dueMs });
    const [released, replayed] = await Promise.all([restore(), restore()]);
    expect(released).toEqual(replayed);
    expect(await rowsAt(a.home)).toEqual([order.subjectId]);
    await useBuildingPlan(pool, a.id, a.home, 'mine');
    expect(await rowsAt(a.home)).toEqual([]);
    expect((await packSubject(pool, a.id, order, clock)).phase).toBe('released');
    const entry = (await archiveCustody(pool, a.id, {})).entries[0]!;
    expect(entry.events.map((x) => x.phase)).toEqual(['packing', 'sealed', 'released']);
    expect(entry.transferred).toBe(false);
    expect(entry).not.toHaveProperty('recipientId');
  });
  it('checks docking again at the real boundary and grants exactly one claim with the original identity', async () => {
    const p = await register('Keeper');
    await pool.query("UPDATE players SET created_at=now()-interval '130 days' WHERE id=$1", [p.id]);
    const order = await article(p);
    const r = await packSubject(pool, p.id, order, { at: Date.now() - 61 * day, scale: 3600 });
    await run(r.dueMs);
    const ticket = (await custodyInventory(pool, p.id, p.home)).goods[0]!.receipt!;
    const ship = await docked(b);
    const release = (at: number) =>
      releaseSubject(
        pool,
        p.id,
        { receiptId: r.id, revision: ticket.revision, recipientId: b.id },
        { at },
      );
    const limit = ticket.unlockMs!;
    await expect(release(limit)).rejects.toThrow();
    await pool.query('UPDATE ships SET docked_body_id=$2 WHERE id=$1', [ship, p.home]);
    expect((await custodyInventory(pool, p.id, p.home, limit - 1)).recipients).toEqual([]);
    expect((await custodyInventory(pool, p.id, p.home, limit)).recipients.map((x) => x.id)).toContain(
      b.id,
    );
    await expect(release(limit - 1)).rejects.toThrow();
    expect(await rowsAt(p.home)).toEqual([order.subjectId]);
    await within(async (c) => {
      await c.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE', [ship]);
      await expect(release(limit)).rejects.toThrow(/available ship/);
    });
    await Promise.all([release(limit), release(limit)]);
    expect(await rowsAt(p.home)).toEqual([]);
    const { rows } = await pool.query(
      "SELECT * FROM exchange_claims WHERE body_id=$1 AND reason='custody'",
      [p.home],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ item_id: order.subjectId, player_id: b.id });
    const claimId = rows[0].id;
    await expect(collectExchangeClaim(pool, p.id, { claimId, shipId: ship }, limit)).rejects.toThrow();
    await collectExchangeClaim(pool, b.id, { claimId, shipId: ship }, limit);
    await expect(collectExchangeClaim(pool, b.id, { claimId, shipId: ship }, limit)).rejects.toThrow();
    expect(
      (await pool.query('SELECT item_cargo_ids FROM ships WHERE id=$1', [ship])).rows[0].item_cargo_ids,
    ).toEqual([order.subjectId]);
    expect((await archiveCustody(pool, p.id, {})).entries[0]!.transferred).toBe(true);
  });
  it('only a damaging hit on the actual warehouse breaks the pending seal', async () => {
    const p = await register('Quartermaster');
    await entitled(p);
    const wh = (
      await pool.query(
        "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES ($1,'warehouse',1,0,'active',0) RETURNING id",
        [p.home],
      )
    ).rows[0].id;
    const wh2 = (
      await pool.query(
        "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES ($1,'warehouse',1,1,'active',0) RETURNING id",
        [p.home],
      )
    ).rows[0].id;
    const other = await article(p, 'junk_collector', wh2);
    const order = await article(p, 'junk_collector', wh);
    const copy = async (id: string) =>
      (await custodyInventory(pool, p.id, p.home)).goods.find((g) => g.id === id);
    expect((await copy(order.subjectId))?.warehouseTile).toBe(1);
    expect((await copy(other.subjectId))?.warehouseTile).toBe(2);
    await pool.query('DELETE FROM buildings WHERE id=$1', [wh2]);
    expect((await copy(other.subjectId))?.warehouseTile).toBeNull();
    await pool.query('DELETE FROM planet_items WHERE id=$1', [other.subjectId]);
    const at = Date.now();
    const r = await packSubject(pool, p.id, order, { at, scale: 3600 });
    await expect(disassembleGear(pool, p.id, p.home, 'junk_collector')).rejects.toThrow();
    await within(async (c) => {
      await hitStore(c, randomUUID(), at + 100, 500);
      await hitStore(c, wh, at + 200, 0);
      expect(await hasHold(c, p.home)).toBe(true);
      await hitStore(c, wh, at + 300, 1);
      expect(await hasHold(c, p.home)).toBe(false);
    });
    const retry = await packSubject(
      pool,
      p.id,
      { ...order, requestId: randomUUID() },
      { at: at + 301, scale: 3600 },
    );
    await run(r.dueMs);
    expect((await custodyInventory(pool, p.id, p.home)).goods[0]!.receipt!.phase).toBe('packing');
    await within((c) => hitStore(c, wh, retry.dueMs, 100));
    await run(retry.dueMs + 2000);
    await within((c) => hitStore(c, wh, retry.dueMs + 3000, 100));
    expect((await archiveCustody(pool, p.id, {})).entries.map((x) => x.phase)).toEqual([
      'sealed',
      'interrupted',
    ]);
    await within((c) => loseHost(c, p.home, retry.dueMs + 4000, 'capture'));
    expect((await archiveCustody(pool, p.id, {})).entries[0]!.phase).toBe('conquered');
    expect((await listPlanetGear(pool, p.id, p.home)).items).toEqual([
      { itemKey: 'junk_collector', count: 1 },
    ]);
  });
  it.each(['nova', 'extinction'] as const)(
    'ends both pending and sealed receipts on %s',
    async (reason) => {
      const p = await register(reason + 'Keeper');
      await entitled(p);
      const at = Date.now();
      const orders = [await article(p), await article(p)];
      const data = await Promise.all(
        orders.map((order, i) => packSubject(pool, p.id, order, { at: at + i * 10000, scale: 3600 })),
      );
      const loss = at + 50000;
      await run(loss);
      expect((await custodyInventory(pool, p.id, p.home)).held).toMatchObject({ packing: 1, sealed: 1 });
      await within(async (c) => {
        await loseHost(c, p.home, loss, reason);
        expect(await hasHold(c, p.home)).toBe(false);
      });
      await run(at + 60000);
      const entries = (await archiveCustody(pool, p.id, {})).entries;
      expect(entries).toHaveLength(2);
      expect(entries.every((e) => e.phase === 'lost' && e.endedMs === loss && e.reason === reason)).toBe(
        true,
      );
      for (const r of data)
        await expect(
          releaseSubject(pool, p.id, { receiptId: r.id, revision: 2 }, { at: loss + 1000 }),
        ).rejects.toThrow();
    },
  );
});
describe('Physical hazards reach custody through their real transaction', () => {
  async function frontier() {
    const site = new CombatSite(pool);
    const id = await site.player('Engineer'),
      enemy = await site.player('Scout');
    const home = await site.planet(id);
    const p = { id, home, cookie: '' };
    const building = await site.building(home, 'warehouse');
    await pool.query("UPDATE players SET created_at=now()-interval '170 days' WHERE id=$1", [id]);
    const order = await article(p, 'plan_mine', building);
    const past = site.now - 65 * day;
    const pack = async (at = past, scale = 1) => packSubject(pool, id, order, { at, scale });
    const seal = async () => {
      const r = await pack();
      await site.edge('custody_due', { receiptId: r.id });
      return { receiptId: r.id, revision: 1 };
    };
    const outcome = async () => (await archiveCustody(pool, id, {})).entries[0]!;
    return { site, id, enemy, home, p, building, order, pack, seal, outcome };
  }
  it('drains an overdue stellar loss before materialising a claim at a dock', async () => {
    const { site, id, enemy, home, order, seal, outcome } = await frontier();
    const r = await seal();
    const ship = await site.ship(enemy, 'Visitor', { dock: home, category: 'cargo' });
    const at = site.now;
    const star = (await site.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,
    star_fuel_stock,star_fuel_initial,star_fuel_rate_u_per_day,star_fuel_as_of,r_nova)
    VALUES('star','Dust',$1,$2,$3,'s','gas',0,2000,-1,$4,40) RETURNING id`,
      [site.x, site.y + 1, randomUUID(), new Date(at - 1)],
    ))!;
    await enqueue(pool, 'star_supernova', new Date(at), { bodyId: star.id });
    await expect(
      releaseSubject(pool, id, { ...r, recipientId: enemy }, { at: at + 10 }),
    ).rejects.toThrow();
    expect(await outcome()).toMatchObject({ phase: 'lost', reason: 'nova', endedMs: at });
    expect(await rowsAt(home)).toEqual([]);
    expect(await site.row('SELECT * FROM ships WHERE id=$1', [ship])).toBeUndefined();
    expect(await site.count('SELECT id FROM exchange_claims WHERE item_id=$1', [order.subjectId])).toBe(0);
  });
  it('stops only the physical warehouse under fire in a live combat round', async () => {
    const { site, enemy, home, building, pack, outcome, order } = await frontier();
    await pack(site.now);
    const shipId = await site.ship(enemy, 'Ingot', { hover: home, size: 'l' });
    // A named focus still needs a sighting. The only legal target for
    // the subsequent general raid is the first occupied tile.
    await expect(
      site.order(enemy, { action: 'raid', bodyId: home, shipIds: [shipId], buildingId: building }),
    ).rejects.toThrow(/sighting/);
    expect((await outcome()).phase).toBe('packing');
    await site.order(enemy, { action: 'raid', bodyId: home, shipIds: [shipId] });
    await site.nextRound(shipId);
    expect(await outcome()).toMatchObject({ phase: 'interrupted', reason: 'damage' });
    expect(await rowsAt(home)).toEqual([order.subjectId]);
    expect(await site.count('SELECT id FROM available_planet_items WHERE id=$1', [order.subjectId])).toBe(
      1,
    );
  });
  it('does not protect a sealed card from an actual occupation', async () => {
    const { site, id, enemy, home, seal, outcome, order } = await frontier();
    const r = await seal();
    const base = await site.planet(enemy, { dx: -25 });
    await site.npc(enemy, base);
    await site.building(base, 'military_district', 2);
    const shipId = await site.ship(enemy, 'Warden', { hover: home });
    await site.planet(id, { dx: 25 });
    await site.order(enemy, { action: 'occupy', bodyId: home, shipId });
    const hold = await site.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]);
    await site.edge('combat_operation', { id: hold!.id });
    expect(await outcome()).toMatchObject({ phase: 'conquered', reason: 'capture' });
    expect(await site.row('SELECT owner_id FROM bodies WHERE id=$1', [home])).toMatchObject({
      owner_id: enemy,
    });
    expect(
      await site.count(
        `SELECT id FROM available_planet_items WHERE id=$1 UNION ALL
     SELECT item_id FROM exchange_claims WHERE item_id=$1 AND reason='plunder'`,
        [order.subjectId],
      ),
    ).toBe(1);
    await expect(releaseSubject(pool, id, r, { at: site.now })).rejects.toThrow();
  });
  it('leaves the physical article in a lifeless settlement with no replayable title', async () => {
    const { site, id, home, seal, outcome, order } = await frontier();
    const r = await seal();
    await within((c) =>
      extinguishPlanet(c, { bodyId: home, pyramid: { children: 0, actives: 0, seniors: 0 } }, site.now),
    );
    expect(await outcome()).toMatchObject({ phase: 'lost', reason: 'extinction' });
    expect(await rowsAt(home)).toEqual([order.subjectId]);
    expect(await site.row('SELECT owner_id FROM bodies WHERE id=$1', [home])).toMatchObject({
      owner_id: null,
    });
    await expect(releaseSubject(pool, id, r, { at: site.now })).rejects.toThrow();
  });
});
