/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3 | docs/GAME_BOOK.md §9 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CREW_OXYGEN_PER_DAY, HULLS } from '@atg/shared';
import { registerPlayer } from '../../src/services/players.js';
import { executeInnateTrade, setInnateOffers } from '../../src/services/market.js';
import { transferStores } from '../../src/services/lifeSupport.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { config } from '../../src/config.js';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool, merchant: string, pilot: string, body: string, now: number;
const row = async (sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows[0];
const vessel = (id: string) => row('SELECT * FROM ships WHERE id=$1', [id]);
const stock = (resource: string) =>
  row('SELECT * FROM planet_stock WHERE body_id=$1 AND resource=$2', [body, resource]);
const day = 86_400_000 / config.TIME_SCALE;
beforeAll(async () => {
  pool = await createTestPool();
  const seed = randomUUID();
  const world = await registerPlayer(pool, {
    email: seed + 'a@test.local',
    displayName: 'Supply',
    politics: 'mercantile',
    universeSeed: seed, luckPepper: LUCK_PEPPER,
    password: 'Depot-test-1',
  });
  const ship = await registerPlayer(pool, {
    email: seed + 'b@test.local',
    displayName: 'Freight',
    politics: 'industrialist',
    universeSeed: seed, luckPepper: LUCK_PEPPER,
    password: 'Depot-test-2',
  });
  merchant = world.playerId;
  body = world.spawn.starterPlanetId;
  pilot = ship.playerId;
  await setInnateOffers(pool, merchant, body, [
    { sell: 'fuel_gas', want: 'ore', price: 0.05, keepFloorT: 20 },
    { sell: 'oxygen', want: 'ore', price: 1, keepFloorT: 1 },
    { sell: 'fuel_cold', want: 'ore', price: 0.05, keepFloorT: 1 },
  ]);
  now = Date.now();
  for (const key of ['fuel_gas', 'oxygen', 'fuel_cold']) {
    await row(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
      VALUES($1,$2,60,$3) ON CONFLICT(body_id,resource)
      DO UPDATE SET amount_t=60,rate_t_per_day=0,as_of=$3`,
      [body, key, new Date(now)],
    );
  }
});
afterAll(() => pool.end());
const create = async (x: number, load: Record<string, number> = {}, fuel = 1) => {
  const { id } = await row(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,engine_type,cargo,
    fuel,fuel_as_of,survival,survival_as_of,survival_watch)
    VALUES($1,'cargo','s','Ribbon',$2,600,'idle','gas',$3,$4,$5,$6,$5,'{"human":1,"forged":0,"vess":0}') RETURNING id`,
    [pilot, x, load, { gas: fuel }, new Date(now), { food_2: 0.004, water: 0.01, oxygen: 0.006 }],
  );
  await staffTestHull(pool, id);
  return id as string;
};
const supply = (from: string, to: string, resource: string, tons: number, t = now) =>
  transferStores(pool, pilot, from, { shipId: to, resource, tons }, t);

it('draws one food grade from its own hold, revives a stranded neighbor at one parsec and retains its clocks', async () => {
  const donor = await create(100, { food_3: 0.02, fuel_gas: 1, oxygen: 0.1 });
  const guest = await create(101, {}, 0);
  await pool.query("UPDATE ships SET status='stranded' WHERE id=$1", [guest]);
  const a = await supply(donor, donor, 'food_3', 0.01);
  // The reserve keeps the kind of each food.
  expect(a.after).toBeCloseTo(0.01, 9);
  expect((await vessel(donor)).survival).toMatchObject({ food_2: 0.004, food_3: 0.01 });
  expect((await vessel(donor)).cargo.food_3).toBeCloseTo(0.01, 9);
  const charge = await supply(donor, guest, 'fuel_gas', 1, now + day);
  expect(charge).toMatchObject({ slot: 'fuel', remaining: 0, after: 1 });
  const delivered = await vessel(guest);
  expect(delivered.status).toBe('idle');
  expect(Number(delivered.fuel_rate_u_per_day)).toBeCloseTo(-0.2);
  expect(delivered.survival.water).toBeCloseTo(0.009, 8);
  expect(delivered.survival_watch).toEqual({ human: 1, forged: 0, vess: 0 });
  const air = await supply(donor, guest, 'oxygen', 0.001, now + day);
  expect(air.after).toBeCloseTo(0.007 - CREW_OXYGEN_PER_DAY, 8);
  expect((await vessel(donor)).cargo.fuel_gas).toBeUndefined();
  expect((await vessel(donor)).cargo.oxygen).toBeCloseTo(0.099, 8);
});

it('refuses remote aid, locked operations, foreign source, partial payment, incompatible and overfilled tanks', async () => {
  const source = await create(140, { fuel_gas: 1, fuel_cold: 1 });
  const dest = await create(141.01, {}, 59.3);
  await expect(supply(source, dest, 'fuel_gas', 0.4)).rejects.toThrow(/parsec/);
  await pool.query('UPDATE ships SET x=141 WHERE id=$1', [dest]);
  await expect(supply(source, dest, 'fuel_cold', 0.2)).rejects.toThrow(/compatible/);
  await expect(supply(source, dest, 'fuel_gas', 0.8)).rejects.toThrow(/fit/);
  await expect(supply(source, dest, 'fuel_gas', 4)).rejects.toMatchObject({
    code: 'insufficient_resources',
  });
  await expect(
    transferStores(pool, merchant, source, { shipId: dest, resource: 'fuel_gas', tons: 0.4 }, now),
  ).rejects.toMatchObject({ code: 'forbidden' });
  await pool.query("UPDATE ships SET installing_item='heat_recycler' WHERE id=$1", [dest]);
  await expect(supply(source, dest, 'fuel_gas', 0.4)).rejects.toMatchObject({ code: 'not_available' });
  expect((await vessel(dest)).fuel.gas).toBeCloseTo(59.3);
  expect((await vessel(source)).cargo).toEqual({ fuel_gas: 1, fuel_cold: 1 });
});

it('serializes competing withdrawals from cargo', async () => {
  const source = await create(220, { fuel_gas: 1 });
  const a = await create(219.5),
    b = await create(220.5);
  const outcomes = await Promise.allSettled([
    supply(source, a, 'fuel_gas', 1),
    supply(source, b, 'fuel_gas', 1),
  ]);
  expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
  expect((await vessel(a)).fuel.gas + (await vessel(b)).fuel.gas).toBe(3);
  expect((await vessel(source)).cargo).toEqual({});
});

it('quotes a protected local offer, refuses changed terms, deposits fuel and oxygen directly and pays once', async () => {
  const guest = await create(300, { ore: 3 }, 5);
  const buy = (offer: number, buyT: number, sell?: string, maxT = 2) =>
    executeInnateTrade(pool, pilot, body, offer, guest, buyT, {
      stores: true,
      nowMs: now,
      expected: sell ? { sell, want: 'ore', maxT } : undefined,
    });
  await expect(buy(0, 40, 'fuel_gas')).rejects.toThrow(/pickup/);
  await pool.query(
    "UPDATE ships SET status='hovering',hover_body_id=$2,fuel_rate_u_per_day=-.2 WHERE id=$1",
    [guest, body],
  );
  await expect(buy(0, 40)).rejects.toThrow(/Review/);
  await expect(buy(0, 40, 'water')).rejects.toThrow(/pair/);
  await expect(buy(0, 40, 'fuel_gas', 1.9999)).rejects.toThrow(/price/);
  await expect(buy(0, 41, 'fuel_gas', 3)).rejects.toThrow(/reserved/);
  await expect(buy(2, 1, 'fuel_cold')).rejects.toThrow(/compatible/);
  expect((await vessel(guest)).cargo).toEqual({ ore: 3 });
  const paid = await buy(0, 40, 'fuel_gas');
  expect(paid.delivery).toMatchObject({ slot: 'fuel', after: 45, capacity: HULLS.cargo_s.tankU });
  expect(paid.paidT).toBe(2);
  expect(Number((await stock('fuel_gas')).amount_t)).toBeCloseTo(20, 7);
  expect((await vessel(guest)).fuel.gas).toBe(45);
  expect((await vessel(guest)).cargo).toEqual({ ore: 1 });
  await expect(buy(1, 0.01, 'oxygen')).rejects.toThrow(/fit/);
  await buy(1, 0.002, 'oxygen');
  const board = await exchangeBoard(pool, pilot, body, now);
  const projected = board.ports.flatMap((p) => p.ships).find((s) => s.id === guest)!;
  expect(projected.reserves.survival.oxygen).toBeCloseTo(0.008, 8);
  expect(projected.reserves.fuel.gas).toBe(45);
  expect(projected.cargo.ore).toBeCloseTo(0.998, 8);
  expect((await row('SELECT count(*)::int AS n FROM trades WHERE trader=$1', [pilot])).n).toBe(2);
});
