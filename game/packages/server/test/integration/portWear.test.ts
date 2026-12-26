/** @verifies docs/BACKLOG.md#O4-20 | docs/DESIGN_GUIDE.md §§8.7, 10.4 | docs/GAME_BOOK.md §27 | docs/DAT.md §6 | CLAUDE.md §§15, 18 */
/** A hull stays at a port whose surroundings wear it. The workshop holds it
 * at full without waking the worker again and again, and a freight order
 * waits for the port instead of breaking against its settlement. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { junkCellOf } from '@atg/shared';
import { registerPlayer } from '../../src/services/players.js';
import { fleet, setShipHullForTest, transferCargo } from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { refreshCell } from '../../src/sim/stoppedHazards.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

// Every delay is in game time: the file also runs at TIME_SCALE=3600.
let pool: pg.Pool;
let owner = '';
let port = '';
let hull = '';

const hullRow = async () => (await pool.query('SELECT * FROM ships WHERE id=$1', [hull])).rows[0];
const steelPerDay = async () => Number((await pool.query(
  "SELECT rate_t_per_day r FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [port])).rows[0].r);
const waiting = async () => (await pool.query(
  "SELECT 1 FROM events WHERE processed_at IS NULL AND kind='hull_repaired' AND payload->>'shipId'=$1", [hull])).rowCount;
async function settle(nowMs = Date.now()) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await recomputePlanetRates(c, port, nowMs);
    await c.query('COMMIT');
  } finally {
    c.release();
  }
}

beforeAll(async () => {
  pool = await createTestPool();
  const run = randomUUID().slice(0, 8);
  const { playerId, spawn } = await registerPlayer(pool, {
    email: `port-wear-${run}@test.local`, password: 'motdepasse-solide-1', displayName: 'Wright',
    politics: 'industrialist', universeSeed: `port-wear-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = playerId;
  port = spawn.starterPlanetId;
  hull = spawn.cargoShipId;
  // The unshielded hull loses 4 HP a day in this climate.
  await pool.query("UPDATE bodies SET climate='hot' WHERE id=$1", [port]);
  await pool.query(
    "INSERT INTO buildings (body_id,key,level,tile_index,status,workforce) VALUES ($1,'workshop',1,0,'active',0)", [port]);
  await pool.query(
    `INSERT INTO planet_stock (body_id,resource,amount_t,as_of) VALUES ($1,'steel_l',50,now())
       ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=50,rate_t_per_day=0,as_of=now()`, [port]);
  // The starter residents did not breathe from the stock before this climate.
  await pool.query(
    `INSERT INTO planet_stock (body_id,resource,amount_t,as_of) VALUES ($1,'oxygen',500,now())
       ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=500,as_of=now()`, [port]);
});
afterAll(() => pool.end());

describe('a repaired hull at a port that wears it', () => {
  it('does not wake its neighbour at the quay in turn, for ever', async () => {
    const start = Date.now() - gameDaysToRealMs(1 / 24, config.TIME_SCALE);
    const { rows: [mate] } = await pool.query(
      `INSERT INTO ships (owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,fuel,hull_hp,hull_as_of)
         SELECT owner_id,'cargo','s','Second hauler',x,y,'docked',docked_body_id,docked_at,'{"cold":5}',80,to_timestamp($2/1000.0)
           FROM ships WHERE id=$1 RETURNING id`, [hull, start]);
    await setShipHullForTest(pool, owner, mate.id, 79.9999, start);
    await setShipHullForTest(pool, owner, hull, 79.9998, start);
    const { processed } = await processDueEvents(pool, baseHandlers(), { nowMs: Date.now(), batchSize: 200 });
    expect(processed).toBeLessThan(20);
    await pool.query('DELETE FROM ships WHERE id=$1', [mate.id]);
  });

  it('is held at full, for the steel of the wear alone, with no further wake', async () => {
    const start = Date.now() - gameDaysToRealMs(1 / 24, config.TIME_SCALE);
    await setShipHullForTest(pool, owner, hull, 80 - 92 * (0.1 / 86_400), start);
    expect(await waiting()).toBe(1);
    const { processed } = await processDueEvents(pool, baseHandlers(), { nowMs: Date.now(), batchSize: 48 });
    expect(processed).toBeLessThan(10);
    const row = await hullRow();
    expect(Number(row.hull_hp)).toBeCloseTo(80, 6);
    expect(Number(row.hull_wear_hp_per_day)).toBeCloseTo(0, 9);
    expect(Number(row.hull_repair_hp_per_day)).toBeCloseTo(4, 6);
    expect(await steelPerDay()).toBeCloseTo(-0.4, 6);
    expect(await waiting()).toBe(0);
    await settle();
    expect(Number((await hullRow()).hull_repair_hp_per_day)).toBeCloseTo(4, 6);
    expect(await steelPerDay()).toBeCloseTo(-0.4, 6);
  });

  it('wears again when the steel runs out', async () => {
    await pool.query("UPDATE planet_stock SET amount_t=0,rate_t_per_day=0,as_of=now() WHERE body_id=$1 AND resource='steel_l'", [port]);
    await settle();
    expect(Number((await hullRow()).hull_wear_hp_per_day)).toBeCloseTo(-4, 6);
    expect(await waiting()).toBe(0);
  });
});

it('stops billing the wear of a debris field once the field is gone', async () => {
  // Shielded from the climate, the hull only meets the debris: 20 T, 10 HP a day.
  await pool.query('UPDATE ships SET shield_hot=true WHERE id=$1', [hull]);
  await pool.query("UPDATE planet_stock SET amount_t=50,rate_t_per_day=0,as_of=now() WHERE body_id=$1 AND resource='steel_l'", [port]);
  const { x, y } = await hullRow();
  const cell = [junkCellOf(Number(x)), junkCellOf(Number(y))];
  const change = async (work: (c: pg.PoolClient) => Promise<unknown>) => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await work(c);
      await c.query('COMMIT');
    } finally {
      c.release();
    }
  };
  await change((c) => depositJunkAt(c, Number(x), Number(y), 20, Date.now(), null));
  await setShipHullForTest(pool, owner, hull, 80);
  await settle();
  expect(Number((await hullRow()).hull_repair_hp_per_day)).toBeCloseTo(10, 1);
  expect(await steelPerDay()).toBeCloseTo(-1, 1);
  // The field thins before the port settles again. A full hull gains nothing.
  const later = Date.now() + gameDaysToRealMs(0.2, config.TIME_SCALE);
  const shown = (await fleet(pool, owner, later)).find((s) => s.id === hull)!.hull;
  expect(shown).toMatchObject({ hp: 80, maxHp: 80, wearPerDay: 0 });
  expect(shown.kineticPerDay).toBeLessThan(9.9);
  // Another captain clears the field. No order touches the port.
  await change(async (c) => {
    await c.query('DELETE FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', cell);
    await refreshCell(c, Number(x), Number(y), Date.now());
  });
  const { processed } = await processDueEvents(pool, baseHandlers(), { nowMs: Date.now(), batchSize: 48 });
  expect(processed).toBeLessThan(10);
  expect(Number((await hullRow()).hull_repair_hp_per_day)).toBe(0);
  expect(await steelPerDay()).toBeCloseTo(0, 6);
});

it('holds the hull again at once when a star flares above the port', async () => {
  await settle();
  const { x, y } = await hullRow();
  const at = new Date();
  const { rows: [star] } = await pool.query(
    `INSERT INTO bodies (body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_stock,star_fuel_initial,
        star_fuel_as_of,star_flare_at) VALUES ('star','Corona',$1,$2,$3,'s','cold',20,1,100,$4,$4) RETURNING id`,
    [x, y, randomUUID(), at]);
  await pool.query("INSERT INTO events (kind,due_at,payload) VALUES ('star_flare',$1,$2)", [at, { bodyId: star.id }]);
  const { processed } = await processDueEvents(pool, baseHandlers(), { nowMs: Date.now(), batchSize: 48 });
  expect(processed).toBeLessThan(10);
  const row = await hullRow();
  // The shield of the climate does not stop a flare: 5 % of the hull a day.
  expect(Number(row.hull_repair_hp_per_day)).toBeCloseTo(4, 6);
  expect(Number(row.hull_wear_hp_per_day)).toBeCloseTo(0, 6);
  expect(await steelPerDay()).toBeCloseTo(-0.4, 6);
  await pool.query('DELETE FROM bodies WHERE id=$1', [star.id]);
});

it('refuses a stranger at once, without waiting for the port', async () => {
  const run = randomUUID().slice(0, 8);
  const { playerId: stranger } = await registerPlayer(pool, {
    email: `port-stranger-${run}@test.local`, password: 'motdepasse-solide-1', displayName: 'Passer-by',
    politics: 'civic', universeSeed: `port-stranger-${run}`, luckPepper: LUCK_PEPPER,
  });
  const worker = await pool.connect();
  try {
    await worker.query('BEGIN');
    await worker.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [port]);
    const order = transferCargo(pool, stranger, hull, { resource: 'junk', tons: 1, direction: 'unload' })
      .then(() => 'accepted', (e: { code?: string }) => e.code);
    const late = new Promise((done) => setTimeout(done, 4_000, 'waiting for the port'));
    expect(await Promise.race([order, late])).toBe('forbidden');
  } finally {
    await worker.query('ROLLBACK');
    worker.release();
  }
});

it('moves freight after the settlement of the port, whichever starts first', async () => {
  await pool.query(`UPDATE ships SET cargo='{"junk":3}' WHERE id=$1`, [hull]);
  const worker = await pool.connect();
  try {
    await worker.query('BEGIN');
    await worker.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [port]);
    const order = transferCargo(pool, owner, hull, { resource: 'junk', tons: 3, direction: 'unload' })
      .catch((e: Error) => e);
    await expect.poll(async () => (await pool.query(
      `SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'`)).rowCount).toBe(1);
    // The worker still reads the ships of the port. Only then may the order pass.
    await worker.query('SELECT 1 FROM ships WHERE docked_body_id=$1 ORDER BY id FOR UPDATE', [port]);
    await worker.query('COMMIT');
    expect(await order).toEqual({ cargo: {} });
  } finally {
    worker.release();
  }
});
