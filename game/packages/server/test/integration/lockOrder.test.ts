/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 | docs/DAT.md §14.100 */
/** Worlds and stars by identifier, then hulls by identifier. Each pair below plays two real
 * paths of the server. Before that order, the database cancelled one of the two (40P01). */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { baseHandlers } from '../../src/sim/handlers.js';
import { enqueue, processDueEvents, type EventKind } from '../../src/sim/events.js';
import { disassembleGear, loadItemCargo } from '../../src/services/gear.js';
import { hoverAtCrusader } from '../../src/services/ships.js';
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

/** A third transaction holds the world. The rival asks for it first, the path second. When the
 * world is given back, the rival takes it: a path that already holds a hull stops them both. */
async function meet(rival: () => Promise<unknown>, path: () => Promise<unknown>, held = world) {
  const holder = await pool.connect();
  const jobs: Promise<unknown>[] = [];
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [held]);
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
