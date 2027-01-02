/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.134, 14.140 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.134, 14.140 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 | docs/DAT.md §14.100 */
/** Worlds and stars by identifier, then hulls by identifier, then the other rows. Each pair below
 * plays two real paths of the server. A wrong order makes the database cancel one of the two (40P01).
 * The order then runs again (DAT §14.140), so the pair counts the cancellations themselves. */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { baseHandlers } from '../../src/sim/handlers.js';
import { enqueue, processDueEvents, type EventKind } from '../../src/sim/events.js';
import { buyOrBid, createSale } from '../../src/services/exchange.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { answerProposal, postProposal } from '../../src/services/exchangeManual.js';
import { lockHulls } from '../../src/services/hullLocks.js';
import { disassembleGear, loadItemCargo } from '../../src/services/gear.js';
import { hoverAtCrusader } from '../../src/services/ships.js';
import { portBoard, setPortTerms } from '../../src/services/portPrices.js';
import { orderPortServices } from '../../src/services/portOrders.js';
import { CRUSADER } from '@atg/shared';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

let s: CombatSite;
let captain: string;
let world: string;
beforeEach(async () => {
  await pool.query('DELETE FROM events');
  s = new CombatSite(pool);
  captain = await s.player();
  world = await s.planet(captain);
  // An active workshop: the accounts of the world take the hulls at its berths.
  await s.building(world, 'spaceport');
  await s.building(world, 'warehouse');
  await s.building(world, 'workshop');
  await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES ($1,'cargo_netting'),($1,'heat_recycler')", [world]);
});

const waiting = async () => (await pool.query(
  "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rows[0].n;

/** Counts the deadlocks that the client of PostgreSQL receives, whether or not the order runs again. */
function deadlocks() {
  const real = pg.Client.prototype.query as unknown as (this: pg.Client, ...input: unknown[]) => unknown;
  let count = 0;
  const spy = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(function (this: pg.Client, ...input: unknown[]) {
    const reply = real.apply(this, input);
    if (reply instanceof Promise) reply.catch((error: { code?: string }) => { if (error.code === '40P01') count++; });
    return reply as never;
  });
  return () => { spy.mockRestore(); return count; };
}

/** A third transaction holds the world, or a hull. The rival asks for it first, the path second. When
 * it is given back, the rival takes it: a path that already holds what the rival wants stops them both. */
async function meet(rival: () => Promise<unknown>, path: () => Promise<unknown>, held = world, table = 'bodies') {
  const holder = await pool.connect();
  const jobs: Promise<unknown>[] = [];
  const stopped = deadlocks();
  try {
    await holder.query('BEGIN');
    await holder.query(`SELECT 1 FROM ${table} WHERE id=$1 FOR UPDATE`, [held]);
    for (const [i, job] of [rival, path].entries()) {
      const started = job();
      started.catch(() => {});
      jobs.push(started);
      await expect.poll(waiting, { timeout: 5_000, interval: 10 }).toBe(i + 1);
    }
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  const ends = await Promise.allSettled(jobs);
  expect(stopped(), 'deadlocks').toBe(0);
  // `code` of the database, or of the failure that the worker carries.
  return ends.map((end) => end.status === 'fulfilled' ? 'done'
    : (end.reason.cause ?? end.reason).code ?? String(end.reason));
}

const due = (kind: EventKind, payload: Record<string, unknown>, at = Date.now()) =>
  enqueue(pool, kind, new Date(at), payload);
const work = () => processDueEvents(pool, baseHandlers(1));
/** A captain's order on the world alone: it takes the world, then the hulls of its berths. */
const order = () => disassembleGear(pool, captain, world, 'heat_recycler');

describe('an order of a captain', () => {
  it('loads an accessory while the day of the world passes', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
    await due('pop_daily', { bodyId: world });
    expect(await meet(work, () => loadItemCargo(pool, captain, hull, 'cargo_netting'))).toEqual(['done', 'done']);
    expect((await s.row('SELECT item_cargo FROM ships WHERE id=$1', [hull]))!.item_cargo).toEqual(['cargo_netting']);
  });

  it('joins a carrier while another order counts the world', async () => {
    const carrier = await s.ship(captain, 'Ark', { size: 'l', hover: world });
    await pool.query("UPDATE ships SET crusader_infra=$2,crusader_items='{}',crusader_stock='{}' WHERE id=$1", [carrier, CRUSADER.infra]);
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', hover: world });
    await staffTestHull(pool, hull);
    expect(await meet(order, () => hoverAtCrusader(pool, captain, hull, carrier))).toEqual(['done', 'done']);
    expect((await s.row('SELECT follow_ship_id FROM ships WHERE id=$1', [hull]))!.follow_ship_id).toBe(carrier);
  });
});

describe('a stored ship and the ship paying for it', () => {
  it.each(['sale', 'proposal'])('takes both hulls in one order during a %s', async (kind) => {
    const buyer = await s.player('Buyer');
    const market = await s.building(world, 'market');
    await s.stock(world, 'fuel_cells', 1000);
    const store = await s.row(`UPDATE buildings SET config=config||'{"visibility":"public"}'
      WHERE body_id=$1 AND key='warehouse' RETURNING id`, [world]);
    const [low, high] = [randomUUID(), randomUUID()].sort();
    const sold = await s.ship(captain, 'Skiff', { id: low, status: 'warehoused', dock: world, category: 'cargo', size: 's' });
    await pool.query('UPDATE ships SET warehouse_id=$2 WHERE id=$1', [sold, store!.id]);
    const payer = await s.ship(buyer, 'Barge', { id: high, dock: world, category: 'cargo', crew: 3, cargo: { ore: 1 } });
    const asset = (await exchangeBoard(pool, captain, world)).selected!.assets.find((a) => a.id === sold)!;
    let pay: () => Promise<unknown>;
    if (kind === 'sale') {
      const listing = await createSale(pool, captain, { bodyId: world, marketId: market, slotIndex: 0,
        assetId: sold, kind: 'ship', resource: 'ore', reserveT: 1, bond: asset.bond });
      pay = () => buyOrBid(pool, buyer, { listingId: listing.id, shipId: payer, action: 'buy', amountT: 1 });
    } else {
      const offer = await postProposal(pool, buyer, { bodyId: world, shipId: payer,
        get: { kind: 'ship', key: asset.key, id: sold }, give: { kind: 'resource', key: 'ore', tons: 1 } });
      pay = () => answerProposal(pool, captain, { id: offer.id, action: 'accept', revision: 0 });
    }
    // Hold the lower id and queue the ordered pair first. Taking the payer
    // alone before waiting for the lot would now produce a circular wait.
    const pair = () => exchangeTransaction(pool, (c) => lockHulls(c, [sold, payer]));
    expect(await meet(pair, pay, sold, 'ships')).toEqual(['done', 'done']);
    expect((await s.row('SELECT owner_id FROM ships WHERE id=$1', [sold]))!.owner_id).toBe(buyer);
    expect((await s.row('SELECT cargo FROM ships WHERE id=$1', [payer]))!.cargo).toEqual({});
  });
});

describe('the service counter', () => {
  it.each(['world', 'payer', 'customer'])('settles a repair across a rival order holding the %s first', async held => {
    const guest = await s.player('Visitor');
    await pool.query("INSERT INTO planet_facilities(body_id,repairs) VALUES ($1,'everyone')", [world]);
    await s.stock(world, 'steel_l', 1);
    await setPortTerms(pool, captain, world, { service: 'repair', mode: 'fixed', resource: 'ore', unitT: 1, ally: 'same' });
    const [low, high] = [randomUUID(), randomUUID()].sort();
    const target = await s.ship(guest, 'Lark', { id: held === 'payer' ? high : low, category: 'cargo',
      size: 's', dock: world, hp: 30, crew: 1 });
    const payer = await s.ship(guest, 'Tern', { id: held === 'payer' ? low : high, category: 'cargo',
      size: 's', hover: world, cargo: { ore: 1 }, crew: 1 });
    const board = await portBoard(pool, guest, world);
    const pay = () => orderPortServices(pool, guest, target, {
      ref: randomUUID(), bodyId: world, hostId: captain, ally: false, payerId: payer,
      lines: [{ service: 'repair', price: board.prices.repair, quantity: 1 }],
    });
    const pair = () => exchangeTransaction(pool, c => lockHulls(c, [target, payer]));
    const outcomes = held === 'world' ? await meet(order, pay) : await meet(pair, pay, low, 'ships');
    expect(outcomes).toEqual(['done', 'done']);
    expect((await s.row('SELECT cargo FROM ships WHERE id=$1', [payer]))!.cargo).toEqual({});
    expect(await s.count("SELECT FROM port_receipts WHERE ship_id=$1 AND state='open'", [target])).toBe(1);
  });

  it('passes a paid midnight while a world order takes the visitor berths', async () => {
    const guest = await s.player('Guest');
    await pool.query(`UPDATE buildings SET config='{"landing":"everyone","dwellHours":72}' WHERE body_id=$1 AND key='spaceport'`, [world]);
    await setPortTerms(pool, captain, world, { service: 'berth', mode: 'fixed', resource: 'ore', unitT: 1, ally: 'same' });
    const ship = await s.ship(guest, 'Skiff', { category: 'cargo', size: 's', hover: world, crew: 1, cargo: { ore: 2 } });
    const board = await portBoard(pool, guest, world);
    await orderPortServices(pool, guest, ship, { ref: randomUUID(), bodyId: world, hostId: captain, ally: false, payerId: ship,
      lines: [{ service: 'landing', price: board.prices.landing, quantity: 1 },
        { service: 'berth', price: board.prices.berth, quantity: 2 }] }, s.now);
    const midnight = await s.edge('port_day', { shipId: ship }, false);
    expect(await meet(order, () => s.apply(midnight))).toEqual(['done', 'done']);
    expect((await s.row("SELECT delivered FROM port_receipts WHERE ship_id=$1 AND service='berth'", [ship]))!.delivered).toBe(2);
  });
});

describe('an event of the worker', () => {
  it('empties the tank of a hull above the world', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', hover: world, crew: 3, fuel: 0 });
    await pool.query('UPDATE ships SET fuel_rate_u_per_day=-1 WHERE id=$1', [hull]);
    await due('ship_fuel_out', { shipId: hull });
    expect(await meet(order, work)).toEqual(['done', 'done']);
    // The order came first and wrote a new date for the same empty tank.
    await work();
    expect((await s.row('SELECT status FROM ships WHERE id=$1', [hull]))!.status).toBe('stranded');
  });

  it('settles the accounts of the world, whose next date the order replaces', async () => {
    await due('stock_edge', { bodyId: world });
    expect(await meet(order, work)).toEqual(['done', 'done']);
  });

  it('finishes the repair of a hull at the quay', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
    await due('hull_repaired', { shipId: hull });
    expect(await meet(order, work)).toEqual(['done', 'done']);
  });

  it('fires a volley over the world', async () => {
    const enemy = await s.player('Raiders');
    const raider = await s.ship(enemy, 'Raider', { hover: world });
    const guard = await s.ship(captain, 'Guard', { hover: world });
    await s.order(enemy, { action: 'attack', shipIds: [raider], targetId: guard });
    // One hit is enough to break the guard: the world below settles its accounts.
    await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1', [guard]);
    const { rows: [round] } = await pool.query("SELECT id,due_at FROM events WHERE kind='combat_round'");
    await pool.query('DELETE FROM events WHERE id<>$1', [round.id]);
    expect(await meet(order, () => processDueEvents(pool, baseHandlers(1), { nowMs: round.due_at.getTime() })))
      .toEqual(['done', 'done']);
  });

  it('keeps no hull of an earlier event while a later one waits for the world', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
    const at = Date.now();
    await pool.query("UPDATE ships SET morphing_shield='hot',morph_started_at=to_timestamp($2/1000.0) WHERE id=$1", [hull, at]);
    await due('shield_morph_complete', { shipId: hull, startedAtMs: at }, at - 1);
    await due('stock_edge', { bodyId: world }, at);
    expect(await meet(order, work)).toEqual(['done', 'done']);
    expect(await s.count('SELECT 1 FROM events WHERE processed_at IS NULL AND due_at<=now()', [])).toBe(0);
    expect((await s.row('SELECT shield_hot FROM ships WHERE id=$1', [hull]))!.shield_hot).toBe(true);
  });
});

describe('a nova', () => {
  it('burns a world whose captain gives an order', async () => {
    const hull = await s.ship(captain, 'Barque', { category: 'cargo', dock: world, crew: 3 });
    const { rows: [star] } = await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
       VALUES('star','Spent',$1,$2,$3,'m',0,100,now(),2) RETURNING id`, [s.x + 1, s.y, randomUUID()]);
    await due('star_supernova', { bodyId: star.id });
    expect(await meet(order, work)).toEqual(['done', 'done']);
    expect(await s.count('SELECT 1 FROM ships WHERE id=$1', [hull])).toBe(0);
  });
});

/** The row of a battle is taken after the hulls, by every order. */
describe('the row of a battle', () => {
  let other: string;
  let bird: string;
  let guard: string;
  beforeEach(async () => {
    other = await s.player('Visitor');
    bird = await s.ship(other, 'Bird', { hover: world });
    guard = await s.ship(captain, 'Guard', { hover: world });
  });
  const attack = () => s.order(captain, { action: 'attack', shipIds: [guard], targetId: bird });

  it('raids again while the owner of the world fires at the besieger', async () => {
    const raid = () => s.order(other, { action: 'raid', bodyId: world, shipIds: [bird] });
    await raid();
    // The siege is not a duel: the attack is refused, once it holds everything it asked for.
    expect(await meet(raid, attack)).toEqual(['done', 'not_available']);
  });

  it('fires from the ground while a hull of the world fires at the same visitor', async () => {
    const gun = await s.unit(captain, world, 'turret_light', 1, true);
    const fire = () => s.order(captain, { action: 'unit_fire', bodyId: world, unitId: gun, targetId: bird });
    await fire();
    expect(await meet(fire, attack)).toEqual(['done', 'not_available']);
  });

  it('gives a tactic while a second hull joins the duel', async () => {
    // The hull which gives the tactic sorts below the target, and does not join the second shot.
    const low = await s.ship(captain, 'First', { hover: world, id: `00000000-${randomUUID().slice(9)}` });
    const prey = await s.ship(other, 'Prey', { hover: world, id: `ffffffff-${randomUUID().slice(9)}` });
    await s.order(captain, { action: 'attack', shipIds: [low], targetId: prey });
    const { rows: [battle] } = await pool.query('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [low]);
    const tactic = () => s.order(captain,
      { action: 'tactic', engagementId: battle.engagement_id, shipId: low, round: 1, tactic: 'battery' });
    const join = () => s.order(captain, { action: 'attack', shipIds: [guard], targetId: prey });
    const [given, joined] = await meet(tactic, join, low, 'ships');
    // The tactic may be refused because another hull is due: the locks are the same.
    expect(['done', 'not_available']).toContain(given);
    expect(joined).toBe('done');
  });
});
