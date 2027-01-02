/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/DESIGN_GUIDE.md §6.0 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CREW_OXYGEN_PER_DAY, HULLS, HULL_WEAR_FRACTION_PER_DAY } from '@atg/shared';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { config } from '../../src/config.js';
import { moveShip } from '../../src/services/ships.js';
import { startClaim } from '../../src/services/junk.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { processDueEvents } from '../../src/sim/events.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';

let pool: pg.Pool, owner: string, now: number;
const day = gameDaysToRealMs(1, config.TIME_SCALE);
const one = async (q: string, args: unknown[] = []) => (await pool.query(q, args)).rows[0];
const hull = (id: string) => one('SELECT * FROM ships WHERE id=$1', [id]);
const edge = async (nowMs: number) => {
  expect((await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs })).failed).toBe(0);
};
const ship = async (x: number, food = 0.001, y = 4000) => {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,survival,flee_armed)
       VALUES($1,'cargo','s','Dawn',$2,$3,'idle','{"cold":60}',$4,false) RETURNING id`,
    [owner, x, y, { food_2: food, water: 1, oxygen: 2 }],
  );
  await staffTestHull(pool, id);
  return id as string;
};
const launch = (id: string, x: number, y = 4000) =>
  moveShip(pool, owner, id, { x, y }, { nowMs: now, timeScale: config.TIME_SCALE });
beforeAll(async () => {
  pool = await createTestPool();
  const seed = randomUUID();
  const player = await registerPlayer(pool, {
    displayName: 'Navigator',
    politics: 'industrialist',
    universeSeed: seed, luckPepper: LUCK_PEPPER,
    email: seed + '@test.local',
    password: 'One-universe-123',
  });
  owner = player.playerId;
  now = Date.now();
});
afterAll(async () => {
  await pool.end();
});

it('resolves +/-1 ms and a tie with reversed event insertion, including during delayed processing', async () => {
  const past = await ship(100, (0.001 * (day + 1)) / day);
  const tie = await ship(200);
  const swapped = await ship(300);
  const early = await ship(400, (0.001 * (day - 1)) / day);
  for (const [id, x] of [
    [past, 124],
    [tie, 224],
    [swapped, 324],
    [early, 424],
  ] as const) {
    const { arrivesAt } = await launch(id, x);
    expect(arrivesAt.getTime()).toBe(now + day);
  }
  await pool.query(
    `WITH alarm AS (DELETE FROM events WHERE kind='survival_out' AND payload->>'shipId'=$1
      RETURNING due_at,kind,payload) INSERT INTO events(due_at,kind,payload) SELECT * FROM alarm`,
    [swapped],
  );
  await edge(now + day - 1);
  expect((await hull(early)).status).toBe('derelict');
  expect((await hull(swapped)).status).toBe('transit');
  await edge(now + day);
  for (const [id, x] of [
    [tie, 224],
    [swapped, 324],
  ] as const) {
    const h = await hull(id);
    expect(h).toMatchObject({ status: 'derelict', owner_id: null, arrives_at: null, departed_at: null });
    expect(Number(h.x)).toBeCloseTo(x, 7);
    expect(h.survival.food_2).toBeCloseTo(0, 10);
    expect(h.survival.water).toBeCloseTo(0.999, 8);
  }
  expect((await hull(past)).status).toBe('idle');
  await edge(now + day + 250);
  expect((await hull(past)).status).toBe('derelict');
  now += day + 501;
});

it('stops a lost ship halfway along its leg and keeps precisely the frozen stores on salvage', async () => {
  const id = await ship(500, 0.0005);
  await pool.query(
    `UPDATE ships SET auto_trade='[{"resource":"water","belowT":1,"buyT":1}]' WHERE id=$1`,
    [id],
  );
  const { fuelBurned } = await launch(id, 524);
  await edge(now + day + 800);
  const wreck = await hull(id);
  expect(wreck).toMatchObject({
    status: 'derelict',
    owner_id: null,
    auto_trade: [],
    dest_x: null,
    arrives_at: null,
  });
  expect(Number(wreck.x)).toBeCloseTo(512, 6);
  // Half of the way was flown: the other half of the burn is still aboard.
  expect(wreck.fuel.cold).toBeCloseTo(60 - fuelBurned / 2, 6);
  expect(wreck.survival.water).toBeCloseTo(0.9995, 8);
  expect(wreck.survival.food_2).toBeCloseTo(0, 10);
  expect(wreck.survival.oxygen).toBeCloseTo(2-CREW_OXYGEN_PER_DAY/2,10);
  expect(await one('SELECT 1 FROM npcs WHERE bound_host_id=$1', [id])).toBeUndefined();
  now += day + 1000;
  const helper = await ship(512, 1);
  await pool.query(`UPDATE ships SET claim_rig=true,accessories='["claim_rig"]' WHERE id=$1`, [helper]);
  const { claimsAt } = await startClaim(pool, owner, helper, id, {
    nowMs: now,
    timeScale: config.TIME_SCALE,
  });
  now = claimsAt.getTime() + 1;
  await edge(now);
  expect(await hull(id)).toMatchObject({
    owner_id: owner,
    status: 'idle',
    survival: wreck.survival,
    fuel: wreck.fuel,
  });
});

it('materializes hovering fuel, food and hull together; ignores a stale alarm after service', async () => {
  const active = await ship(600, 0.0005),
    stale = await ship(615, 0);
  await pool.query(
    `UPDATE ships SET fuel_rate_u_per_day=-4, fuel_as_of=$2,survival_watch='{"human":1,"forged":0,"vess":0}',
        survival_as_of=$2,hull_hp=40,hull_wear_hp_per_day=-2,hull_as_of=$2 WHERE id=$1`,
    [active, new Date(now)],
  );
  for (const id of [active, stale]) {
    await pool.query(`INSERT INTO events(due_at,kind,payload) VALUES($1,'survival_out',$2)`, [
      new Date(now + day * 0.5),
      { shipId: id },
    ]);
  }
  now += day;
  await edge(now);
  const lost = await hull(active);
  expect(lost.status).toBe('derelict');
  expect(Number(lost.hull_hp)).toBeCloseTo(39, 6);
  expect(lost.fuel.cold).toBeCloseTo(58, 6);
  expect(lost.survival.water).toBeCloseTo(0.9995, 8);
  expect((await hull(stale)).owner_id).toBe(owner);
});

it('uses loaded speed inside fields and never repairs a combat-damaged hull by crossing', async () => {
  await pool.query(`UPDATE bodies SET x=712,y=4000,star_fuel_type='hot',r_nova=24
     WHERE id=(SELECT id FROM bodies WHERE body_type='star' LIMIT 1)`);
  const loaded = await ship(700, 1),
    damaged = await ship(700, 1);
  await pool.query(
    `UPDATE ships SET cargo='{"ore":3}', hull_hp=$2, hull_wear_hp_per_day=-4, hull_as_of=$3
     WHERE id=$1`,
    [loaded, HULLS.cargo_s.armorHp, new Date(now)],
  );
  await pool.query('UPDATE ships SET hull_hp=.3 WHERE id=$1', [damaged]);
  const { arrivesAt } = await launch(loaded, 724);
  await launch(damaged, 724);
  const elapsed = (arrivesAt.getTime() - now) / day;
  expect(elapsed).toBeGreaterThan(1);
  expect(Number((await hull(loaded)).hull_wear_hp_per_day)).toBe(0);
  await edge(arrivesAt.getTime() + 10);
  expect(Number((await hull(loaded)).hull_hp)).toBeCloseTo(
    HULLS.cargo_s.armorHp * (1 - HULL_WEAR_FRACTION_PER_DAY * elapsed),
    5,
  );
  expect(Number((await hull(damaged)).hull_hp)).toBeCloseTo(0.3, 5);
});
