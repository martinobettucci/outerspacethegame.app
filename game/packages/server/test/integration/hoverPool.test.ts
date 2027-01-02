/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AMM_FEE_HOUSE_BP, AUTO_TRADE_MAX_COST_PER_T, ammLpFeeBp, podPrices } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { collectCensus } from '../../src/observatory/census.js';
import { receivedToday } from '../../src/services/combatRules.js';
import { censusTotals, exchangeTransaction } from '../../src/services/exchangeBase.js';
import { seedAmmPool } from '../../src/services/market.js';
import { relocateShipForTest } from '../../src/services/ships.js';
import { processDueEvents, type GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { evalShipFuel } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let server: FastifyInstance;
let buyer: string, shipId: string, cookie: string;
const target = 0.1;
const rule = { resource: 'fuel_cold', belowT: 15.05, buyT: target };
const snapshots: string[] = [];
const sign = (payload: Record<string, unknown>) => server.inject({
  method: 'POST', url: `/ships/${shipId}/auto-trade`, headers: { cookie }, payload,
});

beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config });
  const result = await server.inject({
    method: 'POST', url: '/auth/register',
    payload: { displayName: 'Traveler', email: `${randomUUID()}@test.local`, password: randomUUID(), politics: 'industrialist' },
  });
  expect(result.statusCode).toBe(201);
  buyer = result.json().playerId;
  const header = result.headers['set-cookie'];
  cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  shipId = await new CombatSite(pool).ship(buyer, 'Sandpiper', {
    category: 'cargo', size: 's', crew: 1, cargo: { ore: 3 }, fuel: 15,
  });
});

afterAll(async () => {
  await server.close();
  await pool.query('DELETE FROM census_snapshots WHERE id=ANY($1::bigint[])', [snapshots]);
  await pool.end();
});

it('does not let a signed order supply its own ceiling or census', async () => {
  expect((await sign({ rules: [{ ...rule, maxCost: 100 }] })).statusCode).toBe(400);
  expect((await sign({ rules: [rule], census: { ore: 100 } })).statusCode).toBe(400);
});

it('uses the latest non-parity census, pays both fees and leaves a rejected purchase on tank drain', async () => {
  const s = new CombatSite(pool), host = await s.player(), world = await s.planet(host);
  const dock = await s.building(world, 'spaceport');
  await pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [dock]);
  const level = 2, market = await s.building(world, 'market', level);
  const ship = async () => (await s.row('SELECT * FROM ships WHERE id=$1', [shipId]))!;
  const stock = async () => Number((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [world]))!.amount_t);
  const reserves = async (slot: number) => (await s.row('SELECT config FROM buildings WHERE id=$1', [market]))!.config.slots[slot].pool;
  const record = (at: number) => exchangeTransaction(pool, c => collectCensus(c, at));
  await s.stock(world, 'ore', 4_000);
  await s.stock(world, 'fuel_cold', 10_000);
  const older = await record(s.now - 1);
  snapshots.push(older.id);
  await s.stock(world, 'ore', 10_000);
  await s.stock(world, 'fuel_cold', 4_000);
  const latest = await record(s.now);
  snapshots.push(latest.id);
  const latestSupply = await censusTotals(pool);
  expect(latestSupply.ore).toBe(latest.totals.ore.totalT);
  expect(latestSupply.fuel_cold).toBe(latest.totals.fuel_cold.totalT);
  const prices = podPrices(latestSupply);
  expect(older.totals.ore.totalT).toBeLessThan(older.totals.fuel_cold.totalT);
  expect(prices.ore).toBeGreaterThan(prices.fuel_cold);
  const limit = AUTO_TRADE_MAX_COST_PER_T * prices.ore / prices.fuel_cold;
  const lp = ammLpFeeBp(level) / 10_000, house = AMM_FEE_HOUSE_BP / 10_000;
  const rOut = 10;
  // Solve the constant product independently at a chosen gross payment per net tonne.
  const inputReserve = (price: number) => price * (rOut - target) * (1 - lp - house);
  const above = limit + 0.00001, below = limit - 0.00001;
  expect(above * target).toBeLessThan(3);
  expect(below).toBeGreaterThan(AUTO_TRADE_MAX_COST_PER_T);
  expect(inputReserve(above) / (rOut - target) / (1 - lp)).toBeLessThan(limit);
  expect(inputReserve(above) / (rOut - target) / (1 - house)).toBeLessThan(limit);
  const terms = { dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] };
  await seedAmmPool(pool, host, world, market, 0, {
    ...terms, x: 'ore', y: 'fuel_cold', depositX: inputReserve(above), depositY: rOut,
  });
  const untouched = await reserves(0), beforeStock = await stock();
  const due = async (kind: GameEvent['kind']) => (await s.edge(kind, { shipId }, false)).dueAt.getTime();
  const wake = async () => {
    const nowMs = await due('auto_trade_check');
    const tick = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs });
    expect(tick.failed).toBe(0);
    return nowMs;
  };
  expect((await sign({ rules: [rule] })).statusCode).toBe(200);
  await relocateShipForTest(pool, buyer, shipId, world);
  const before = await ship(), emptyAt = await due('ship_fuel_out');
  const refusedAt = await wake();
  const missed = await ship();
  expect(await s.count('SELECT id FROM trades WHERE trader=$1', [buyer])).toBe(0);
  expect(await reserves(0)).toEqual(untouched);
  expect(await stock()).toBe(beforeStock);
  expect(missed.cargo).toEqual({ ore: 3 });
  expect(Number(missed.fuel_rate_u_per_day)).toBeLessThan(0);
  expect(evalShipFuel(missed, refusedAt).units).toBeLessThan(evalShipFuel(before, before.fuel_as_of.getTime()).units);
  expect(await due('ship_fuel_out')).toBe(emptyAt);
  const retry = await due('auto_trade_check');
  expect(retry).toBeGreaterThan(refusedAt);
  expect(retry).toBeLessThan(emptyAt);
  const protectedCount = () => s.count('SELECT id FROM players WHERE id=ANY($1::uuid[]) AND shield_voided_at IS NULL', [[buyer, host]]);
  expect(await protectedCount()).toBe(2);
  expect(await receivedToday(pool, buyer, refusedAt)).toBe(0);
  expect(await receivedToday(pool, host, refusedAt)).toBe(0);

  // The next eligible pair uses the opposite pool orientation. The first is still too dear.
  await seedAmmPool(pool, host, world, market, 1, {
    ...terms, x: 'fuel_cold', y: 'ore', depositX: rOut, depositY: inputReserve(below),
  });
  const beforeFill = await stock();
  // No second signature. The original order must wake again by itself.
  const filledAt = await wake();
  expect(filledAt).toBe(retry);
  const filled = await ship();
  const { rows } = await pool.query('SELECT * FROM trades WHERE trader=$1', [buyer]);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ market_building_id: market, slot_index: 1, gave_resource: 'ore', got_resource: 'fuel_cold', orbital: true });
  const cost = below * target;
  expect(Number(rows[0].gave_t)).toBeCloseTo(cost, 8);
  expect(Number(rows[0].got_t)).toBeCloseTo(target, 8);
  expect(filled.cargo.ore).toBeCloseTo(3 - cost, 8);
  expect(filled.cargo).not.toHaveProperty('fuel_cold');
  expect(evalShipFuel(filled, filledAt).units).toBeCloseTo(evalShipFuel(missed, filledAt).units + target, 8);
  expect(await due('ship_fuel_out')).toBeGreaterThan(emptyAt);
  expect(await reserves(0)).toEqual(untouched);
  const updated = await reserves(1);
  expect(updated.rx).toBeCloseTo(rOut - target, 8);
  expect(updated.ry).toBeCloseTo(inputReserve(below) + cost * (1 - house), 8);
  expect(updated.ry - inputReserve(below) * rOut / updated.rx).toBeCloseTo(cost * lp, 8);
  expect(await stock()).toBeCloseTo(beforeFill + cost * house, 8);
  expect(await protectedCount()).toBe(0);
  expect(await receivedToday(pool, buyer, filledAt)).toBeCloseTo(target, 8);
  expect(await receivedToday(pool, host, filledAt)).toBeCloseTo(cost, 8);
});
