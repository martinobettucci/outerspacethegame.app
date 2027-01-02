/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  containersUsed, crewNeeds, HULLS, occupiesDock, PORT_READING_DAYS, STAR_FUELS, type AllyPrice, type PortBoard,
  type PortOrder, type PortService, type ResourceBundle, type ResourceId,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { collectCensus } from '../../src/observatory/census.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { combatTransaction, isSanctuary } from '../../src/services/combatRules.js';
import { declareHostility, refreshDiplomaticRights } from '../../src/services/diplomacyAccess.js';
import { buyOrBid, createSale } from '../../src/services/exchange.js';
import { collectExchangeClaim } from '../../src/services/exchangeBase.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { setFuelLimits } from '../../src/services/fuelLimits.js';
import { setFuelRates } from '../../src/services/fuelRates.js';
import { lockGround } from '../../src/services/hullLocks.js';
import { commandAboard } from '../../src/services/orderActions.js';
import { abandonWork, commandWork } from '../../src/services/planets.js';
import { portReceipts } from '../../src/services/portLedger.js';
import { orderPortServices } from '../../src/services/portOrders.js';
import { portBoard, setPortTerms } from '../../src/services/portPrices.js';
import { assignCrew, landShip, retrieveShip, undockShip, warehouseShip } from '../../src/services/ships.js';
import { moveVehicleFreight } from '../../src/services/vehicleFreight.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { evalShipFuel, evalShipHull } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';
import { publicPrices } from '../pricePrivacy.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const day = 86_400_000 / config.TIME_SCALE;
type Want = [PortService, number];

function ticket(board: PortBoard, payerId: string, ...needs: Want[]): PortOrder {
  const { bodyId, hostId, ally, prices } = board;
  return { ref: randomUUID(), bodyId, hostId, ally, payerId,
    lines: needs.map(([service, quantity]) => ({ service, quantity, price: prices[service] })) };
}

async function port(options: {
  hover?: boolean; ally?: boolean; combat?: boolean; cargo?: ResourceBundle;
  host?: string; visitor?: string;
} = {}) {
  const s = new CombatSite(pool), at = s.now;
  const host = options.host ?? await s.player('Host'), visitor = options.visitor ?? await s.player('Guest');
  const world = await s.planet(host);
  await pool.query("UPDATE players SET created_at=$2 WHERE id=ANY($1::uuid[])",
    [[host, visitor], new Date(at - 365 * 86_400_000 / config.TIME_SCALE)]);
  const dock = await s.building(world, 'spaceport', 3);
  const store = await s.building(world, 'warehouse', 2);
  const shop = await s.building(world, 'workshop');
  await pool.query(`UPDATE buildings SET config=config || '{"landing":"everyone","dwellHours":72}' WHERE id=$1`, [dock]);
  await pool.query(`UPDATE buildings SET config=config || '{"guestParking":true}' WHERE id=$1`, [store]);
  await pool.query(`INSERT INTO planet_facilities(body_id,repairs,parking) VALUES ($1,'everyone',true)`, [world]);
  if (options.ally) await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES ($1,$2,true)', [world, visitor]);
  const category = options.combat ? 'combat' : 'cargo';
  const cargo = options.cargo ?? (options.combat ? {} : { ore: 3 });
  expect(containersUsed(cargo)).toBeLessThanOrEqual(HULLS[`${category}_s`].containers);
  const ship = await s.ship(visitor, 'Yawl', { category, size: 's', crew: 1, hp: 30, fuel: 5,
    cargo, ...(options.hover ? { hover: world } : { dock: world }) });
  for (const [good, tons] of Object.entries({ food_2: 100, water: 100, oxygen: 10, fuel_cells: 100, fuel_cold: 5 }))
    await s.stock(world, good, tons);
  const board = () => portBoard(pool, visitor, world, at);
  const quote = async (...needs: Want[]) => ticket(await board(), ship, ...needs);
  const visit = (days: number) => occupiesDock(category, 's') ? quote(['landing', 1], ['berth', days]) : quote(['landing', 1]);
  const sign = (bill: PortOrder, now = at) => orderPortServices(pool, visitor, ship, bill, now);
  const price = (service: PortService, unitT = 1, ally: AllyPrice = 'same', resource: ResourceId = 'ore') =>
    setPortTerms(pool, host, world, { service, mode: 'fixed', resource, unitT, ally });
  const held = async (good: ResourceId) => Number((await s.row(
    'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [world, good]))?.amount_t ?? 0);
  const hull = (id = ship) => s.row('SELECT * FROM ships WHERE id=$1', [id]).then(r => r!);
  const receipts = (now = at) => portReceipts(pool, visitor, ship, now);
  const reading = async (now = at) => (await portBoard(pool, host, world, now)).management!.reading;
  const claim = async (good = 'ore') => Number((await s.row(
    `SELECT sum(tons) AS t FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='port_return'
       AND collected_at IS NULL AND resource=$3`, [world, visitor, good]))!.t ?? 0);
  const change = (f: (c: pg.PoolClient) => Promise<unknown>) => combatTransaction(pool, async c => {
    await lockGround(c, { ports: [world] });
    await f(c);
  });
  const leave = async (now: number) => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    try { await undockShip(pool, visitor, ship); } finally { clock.mockRestore(); }
  };
  return { s, host, visitor, world, ship, at, store, shop, board, quote, visit, sign, price, held,
    hull, receipts, reading, claim, change, leave };
}

describe('one counter on either game clock', () => {
  it.each([1, 3600])('settles four kilograms against a price for a hundred at ×%i', async speed => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const p = await port();
      await pool.query(`UPDATE ships SET survival='{"food_2":0.001,"water":0.001,"oxygen":0.001}' WHERE id=$1`, [p.ship]);
      const old = await p.price('landing', 0.000001);
      expect(old.prices.landing.unitT).toBe(0.000001);
      const oldBill = await p.quote(['water', 0.004]);
      // The wire and storage keep tonnes per tonne. 2.5 kg for 100 kg.
      const fixed = await p.price('water', 0.025);
      expect(fixed.prices.landing.unitT).toBe(0.000001);
      expect(fixed.prices.water).toEqual({ resource: 'ore', unitT: 0.025 });
      await expect(p.sign(oldBill)).rejects.toMatchObject({ current: { prices: { water: fixed.prices.water } } });
      const order = await p.quote(['water', 0.004]);
      await setPortTerms(pool, p.host, p.world, { reserve: 'water', tons: 99.997 });
      await expect(p.sign(order)).rejects.toMatchObject({ refusal: notices.portKeep });
      expect(await p.receipts()).toEqual([]);
      expect(await p.held('water')).toBe(100);
      const kept = await setPortTerms(pool, p.host, p.world, { reserve: 'water', tons: 99.995 });
      expect(kept.management!.reserves.water).toBe(99.995);
      const rows = await p.sign(order);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ line: order.lines[0], delivered: 0.004, state: 'done' });
      expect(rows[0]!.paid.ore).toBeCloseTo(0.0001, 12);
      expect(await p.held('water')).toBeCloseTo(99.996, 10);
      expect(await p.held('ore')).toBeCloseTo(0.0001, 12);
      const hull = await p.hull();
      expect(hull.cargo.ore).toBeCloseTo(2.9999, 10);
      expect(hull.survival.water).toBeCloseTo(0.005, 10);
      await p.price('water', 1);
      expect(await p.receipts()).toEqual(rows);
      const reading = await p.reading();
      expect(reading.water!.earned.ore).toBeCloseTo(0.0001, 12);
      expect(reading.water!.used.water).toBeCloseTo(0.004, 12);
      expect((await p.reading(p.at + 86_400_000 * PORT_READING_DAYS / speed + 1)).water).toBeUndefined();
      for (const value of [fixed, kept, order, rows, reading]) publicPrices({ body: JSON.stringify(value) });
    } finally {
      config.TIME_SCALE = original;
    }
  });

  it.each([1, 3600])('settles a gram without rounding the signed fuel payment at ×%i', async speed => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const p = await port({ cargo: {} });
      await pool.query(`UPDATE ships SET survival='{"food_2":0.001,"water":0.001,"oxygen":0.001}' WHERE id=$1`, [p.ship]);
      await p.price('water', 0.025);
      await setFuelRates(pool, p.host, p.world, { resource: 'ore', rates: { fuel_cold: 2, fuel_hot: 2 } }, p.at);
      const tiny = await p.quote(['water', 0.000001]);
      const line = tiny.lines[0]!;
      line.rate = 2;
      line.fuel = { resource: 'fuel_hot', maxT: 5e-8 };
      await expect(p.sign(tiny)).rejects.toMatchObject({ refusal: {
        key: 'notices.portFuelShort', en: expect.stringContaining('0.00005\u00a0kg'),
        fr: expect.stringContaining('0,00005\u00a0kg'),
      } });
      line.fuel = { resource: 'fuel_cold', maxT: 4e-8 };
      await expect(p.sign(tiny)).rejects.toMatchObject({ refusal: notices.fuelCostChanged });
      expect(await p.held('water')).toBe(100);
      expect(await p.receipts()).toHaveLength(0);
      const before = evalShipFuel(await p.hull(), p.at).units;
      line.fuel.maxT = 5e-8;
      const [receipt] = await p.sign(tiny);
      expect(receipt!.fromTankT).toBeCloseTo(5e-8, 14);
      expect(receipt!.paid.fuel_cold).toBeCloseTo(5e-8, 14);
      expect(before - evalShipFuel(await p.hull(), p.at).units).toBeCloseTo(5e-8, 12);
      expect(await p.held('fuel_cold')).toBeCloseTo(5 + 5e-8, 12);
      expect(await p.held('water')).toBeCloseTo(100 - 1e-6, 12);
      expect((await p.reading()).water!.earned.fuel_cold).toBeCloseTo(5e-8, 14);
      await expect(p.sign(tiny)).rejects.toMatchObject({ refusal: notices.portDuplicate });
      expect(await p.receipts()).toEqual([receipt]);
    } finally {
      config.TIME_SCALE = original;
    }
  });

  it('keeps the posted board public and the two accounts private, including on direct requests', async () => {
    const app: FastifyInstance = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const account = async (displayName: string) => {
        const res = await app.inject({ method: 'POST', url: '/auth/register', payload: {
          displayName, email: randomUUID() + '@test.local', password: randomUUID(), politics: 'militarist',
        } });
        expect(res.statusCode).toBe(201);
        const cookie = res.headers['set-cookie'];
        return { id: res.json().playerId, headers: { cookie: (Array.isArray(cookie) ? cookie[0] : cookie)!.split(';')[0]! } };
      };
      const a = await account('Seller'), b = await account('Buyer');
      const p = await port({ host: a.id, visitor: b.id, hover: true, ally: true });
      const world = '/bodies/' + p.world + '/port-services', hull = '/ships/' + p.ship;
      const post = (who: typeof a, url: string, payload: object) =>
        app.inject({ method: 'POST', url, headers: who.headers, payload }).then(publicPrices);
      const get = (who: typeof a, url: string) => app.inject({ method: 'GET', url, headers: who.headers }).then(publicPrices);
      expect((await app.inject({ method: 'GET', url: world })).statusCode).toBe(401);
      const term = { service: 'landing', mode: 'fixed', resource: 'ore', unitT: 2, ally: 'same' };
      expect((await post(b, world, term)).statusCode).toBeGreaterThanOrEqual(400);
      expect((await post(a, world, { ...term, unitT: 0 })).statusCode).toBe(400);
      expect((await post(a, world, term)).json().management.settings.landing.mode).toBe('fixed');
      await p.price('berth', 0.25);
      const board: PortBoard = (await get(b, world)).json();
      expect(board.management).toBeUndefined();
      expect(board.prices.landing).toEqual({ resource: 'ore', unitT: 2 });
      expect((await post(b, hull + '/land', {})).statusCode).toBeGreaterThanOrEqual(400);
      const bill = ticket(board, p.ship, ['landing', 1], ['berth', 2]);
      const buy = hull + '/port-services';
      expect((await post(b, buy, { ...bill, paid: true })).statusCode).toBe(400);
      expect((await post(b, buy, { ...bill, lines: bill.lines.slice(0, 1) })).statusCode).toBeGreaterThanOrEqual(400);
      await p.price('landing', 2.5);
      const stale = await post(b, buy, bill);
      expect(stale.statusCode).toBe(409);
      expect(stale.json().current.prices.landing.unitT).toBe(2.5);
      expect(stale.json().current.management).toBeUndefined();
      expect(await p.hull()).toMatchObject({ status: 'hovering', cargo: { ore: 3 } });
      expect(await p.receipts()).toHaveLength(0);
      expect((await post(a, buy, await p.visit(2))).statusCode).toBeGreaterThanOrEqual(400);
      expect((await post(b, buy, await p.visit(2))).json()).toHaveLength(2);
      expect((await get(a, hull + '/port-receipts')).json()).toEqual([]);
      const rows = (await get(b, hull + '/port-receipts')).json();
      expect(rows).toHaveLength(2);
      expect(rows[0].port).toBeTruthy();
      expect((await get(a, '/port-receipts')).json()).toEqual([]);
      expect((await get(b, '/port-receipts')).json()).toEqual(rows);
      expect((await get(b, '/port-receipts?before=' + rows[0].id)).json()).toEqual(rows.slice(1));
      expect((await get(a, '/port-receipts?before=' + rows[0].id)).json()).toEqual([]);
      expect((await get(b, world)).json().management).toBeUndefined();
      await p.price('parking');
      for (const [action, payload] of [
        ['warehouse', {}], ['refuel', { units: 1 }], ['provision', {}],
        ['cargo', { direction: 'load', resource: 'ore', tons: 1 }],
      ] as const) {
        expect((await post(b, hull + '/' + action, payload)).statusCode, action).toBeGreaterThanOrEqual(400);
      }
      expect(await p.hull()).toMatchObject({ status: 'docked', cargo: {} });
      expect(await p.held('ore')).toBe(2.75);
    } finally { await app.close(); }
  });

  it.each(STAR_FUELS)('takes the asked good, then %s from hold and tank, within the signature', async fuel => {
    const p = await port({ hover: true, cargo: { ore: 1, [fuel]: 0.25 } });
    const engine = fuel.slice(5);
    await pool.query('UPDATE ships SET fuel=$2,engine_type=$3 WHERE id=$1', [p.ship, { [engine]: 5 }, engine]);
    const before = await p.held(fuel);
    await p.price('landing', 3);
    const rate = (n: number) => setFuelRates(pool, p.host, p.world, { resource: 'ore', rates: { [fuel]: n } }, p.at);
    await rate(1);
    const bill = await p.visit(1);
    await expect(p.sign(bill)).rejects.toMatchObject({ code: 'insufficient_resources' });
    Object.assign(bill.lines[0]!, { fuel: { resource: fuel, maxT: 2 }, rate: 1 });
    await rate(0.5);
    await expect(p.sign(bill)).rejects.toMatchObject({ current: { rates: { ore: { [fuel]: 0.5 } } } });
    bill.lines[0]!.rate = 0.5;
    bill.lines[0]!.fuel!.maxT = 0.9;
    await expect(p.sign(bill)).rejects.toMatchObject({ code: 'not_available' });
    expect(await p.held(fuel)).toBe(before);
    expect(await p.hull()).toMatchObject({ status: 'hovering', cargo: { ore: 1, [fuel]: 0.25 } });
    bill.lines[0]!.fuel!.maxT = 1;
    await setFuelLimits(pool, p.visitor, p.ship, { maxFuelT: 0.9 });
    await expect(p.sign(bill)).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
    expect(await p.held(fuel)).toBe(before);
    expect(await p.receipts()).toEqual([]);
    bill.lines[0]!.fuel!.cross = { maxFuelT: 0.9 };
    const rows = await p.sign(bill);
    expect(rows.find(r => r.line.service === 'landing')).toMatchObject({ paid: { ore: 1, [fuel]: 1 }, fromTankT: 0.75 });
    expect((await p.hull()).cargo).toEqual({});
    expect(evalShipFuel(await p.hull(), p.at).units).toBeCloseTo(4.25, 9);
    expect(await p.held(fuel) - before).toBeCloseTo(1, 9);
    expect(await p.held('ore')).toBe(1);
  });

  it('debits a whole order once, protects the reserve, and refuses an incompatible or overfull tank', async () => {
    const p = await port();
    await p.price('fuel_cold', 1);
    await setPortTerms(pool, p.host, p.world, { reserve: 'fuel_cold', tons: 3 });
    const bill = await p.quote(['fuel_cold', 2]);
    const bad = await p.quote(['fuel_cold', 2], ['fuel_hot', 1]);
    await expect(p.sign(bad)).rejects.toMatchObject({ code: 'not_available' });
    await expect(p.sign(await p.quote(['fuel_cold', 56]))).rejects.toMatchObject({ code: 'not_available' });
    expect(await p.held('fuel_cold')).toBe(5);
    const race = await Promise.allSettled([p.sign(bill), p.sign(bill)]);
    expect(race.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(await p.receipts()).toHaveLength(1);
    expect(await p.held('ore')).toBe(2);
    expect(await p.held('fuel_cold')).toBe(3);
    expect(await p.hull()).toMatchObject({ cargo: { ore: 1 }, fuel: { cold: 7 } });
    await expect(p.sign(await p.quote(['fuel_cold', 1]))).rejects.toMatchObject({ refusal: notices.portKeep });
    expect((await p.reading()).fuel_cold).toEqual({ earned: { ore: 2 }, used: { fuel_cold: 2 } });
    expect((await p.reading(p.at + day * PORT_READING_DAYS + 1)).fuel_cold).toBeUndefined();
  });

  it('serialises a reused reference across two worlds and different services of the same captain', async () => {
    const a = await port({ hover: true });
    const b = await port({ visitor: a.visitor });
    await a.price('landing', 1);
    await b.price('repair', 1);
    await b.s.stock(b.world, 'steel_l', 1);
    const landing = await a.visit(1), repair = await b.quote(['repair', 1]);
    const both = await Promise.allSettled([a.sign(landing), b.sign({ ...repair, ref: landing.ref })]);
    expect(both.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(both.find(r => r.status === 'rejected')).toMatchObject({ reason: { refusal: notices.portDuplicate } });
    expect((await a.hull()).cargo.ore + (await b.hull()).cargo.ore).toBe(5);
    expect(await a.s.count('SELECT DISTINCT body_id FROM port_receipts WHERE player_id=$1 AND ref=$2',
      [a.visitor, landing.ref])).toBe(1);
  });

  it('checks both lines on the hull that pays and rolls back everything at the second refusal', async () => {
    const p = await port({ cargo: {} });
    const payer = await p.s.ship(p.visitor, 'Pilot', { category: 'cargo', size: 's', crew: 1, fuel: 5, dock: p.world });
    await pool.query(`UPDATE ships SET survival='{"food_2":0.001,"water":0.001,"oxygen":0.001}' WHERE id=$1`, [p.ship]);
    await p.price('water', 100);
    await p.price('oxygen', 100);
    await setFuelRates(pool, p.host, p.world, { resource: 'ore', rates: { fuel_cold: 1 } }, p.at);
    const order = ticket(await p.board(), payer, ['water', 0.001], ['oxygen', 0.001]);
    for (const line of order.lines) Object.assign(line, { fuel: { resource: 'fuel_cold', maxT: 0.1 }, rate: 1 });
    await setFuelLimits(pool, p.visitor, p.ship, { maxFuelT: 0 });
    await setFuelLimits(pool, p.visitor, payer, { reserveU: 4.85, maxFuelT: 0.1 });
    await expect(p.sign(order)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect((await p.hull(payer)).fuel.cold).toBe(5);
    expect(await p.held('water')).toBe(100);
    expect(await p.held('oxygen')).toBe(10);
    expect(await p.held('fuel_cold')).toBe(5);
    expect(await p.receipts()).toEqual([]);
    // Consent on the first line cannot carry over to another one.
    order.lines[0]!.fuel!.cross = { reserveU: 4.85 };
    await expect(p.sign(order)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    delete order.lines[0]!.fuel!.cross;
    order.lines[1]!.fuel!.cross = { reserveU: 4.85 };
    const rows = await p.sign(order);
    expect(rows).toHaveLength(2);
    expect(rows.every(r => r.payerId === payer && r.shipId === p.ship)).toBe(true);
    expect((await p.hull(payer)).fuel.cold).toBeCloseTo(4.8, 9);
    expect(await p.hull()).toMatchObject({ fuel: { cold: 5 }, survival: { water: 0.002, oxygen: 0.002 } });
    expect(await p.held('fuel_cold')).toBeCloseTo(5.2, 9);
  });

  it('delivers food, water and air on one bill and never sells the last supplies of residents', async () => {
    const p = await port();
    await pool.query(`UPDATE ships SET survival='{"food_2":0.001,"water":0.001,"oxygen":0.001}' WHERE id=$1`, [p.ship]);
    const needs = crewNeeds({ human: 1, forged: 0, vess: 0 }, 1);
    for (const service of ['water', 'oxygen', 'food_2'] as const) await p.price(service, 10);
    const bill = await p.quote(['water', needs.water], ['oxygen', needs.oxygen], ['food_2', needs.food]);
    await p.s.stock(p.world, 'water', 0.1);
    await expect(p.sign(bill)).rejects.toMatchObject({ refusal: notices.portKeep });
    expect(await p.receipts()).toEqual([]);
    await p.s.stock(p.world, 'water', 100);
    const rows = await p.sign(bill);
    expect(rows).toHaveLength(3);
    const stored = (await p.hull()).survival;
    for (const [name, tons] of [['water', needs.water], ['oxygen', needs.oxygen], ['food_2', needs.food]] as const) {
      expect(stored[name]).toBeCloseTo(0.001 + tons, 10);
      expect((await p.reading())[name]!.used[name]).toBeCloseTo(tons, 10);
    }
    const due = (needs.food + needs.water + needs.oxygen) * 10;
    expect(await p.held('ore')).toBeCloseTo(due, 10);
    expect((await p.hull()).cargo.ore).toBeCloseTo(3 - due, 10);
  });
});

describe('the workshop and the advance', () => {
  it('distinguishes an explicit gift from a free choice for allies and a new posted price', async () => {
    const p = await port({ ally: true, cargo: {} });
    await p.s.stock(p.world, 'steel_l', 1);
    const order = await p.quote(['repair', 2]);
    expect(order.lines[0]!.price.unitT).toBeGreaterThan(0);
    await expect(p.sign(order)).rejects.toMatchObject({ code: 'insufficient_resources' });
    await setPortTerms(pool, p.host, p.world, { service: 'repair', ally: 'same', mode: 'gift' });
    await expect(p.sign(order)).rejects.toMatchObject({ current: { prices: { repair: { unitT: 0 } } } });
    expect((await p.sign(await p.quote(['repair', 2])))[0]).toMatchObject({ paid: {}, state: 'open' });
    await p.price('repair', 0.75, 'same');
    const edge = await p.s.edge('hull_repaired', { shipId: p.ship });
    expect((await p.receipts(edge.dueAt.getTime()))[0]).toMatchObject({ paid: {}, returned: {}, delivered: 2 });
    expect(await p.held('steel_l')).toBeCloseTo(0.8, 8);
    expect(await p.held('ore')).toBe(0);
  });

  it('only repairs the owner automatically, even with everyone admitted', async () => {
    const p = await port({ ally: true });
    const own = await p.s.ship(p.host, 'Tug', { dock: p.world, category: 'cargo', size: 's', hp: 30 });
    await p.s.stock(p.world, 'steel_l', 25);
    await p.change(c => recomputePlanetRates(c, p.world, p.at));
    expect((await p.hull()).hull_repair_hp_per_day).toBe(0);
    expect((await p.hull(own)).hull_repair_hp_per_day).toBeGreaterThan(0);
    expect(await p.receipts()).toHaveLength(0);
    await p.price('landing', 2);
    await p.price('berth', 3);
    const home = await p.s.ship(p.host, 'Tender', { hover: p.world, category: 'cargo', size: 's', crew: 1 });
    await landShip(pool, p.host, home, { nowMs: p.at, timeScale: config.TIME_SCALE });
    expect((await p.hull(home)).status).toBe('docked');
    expect(await portReceipts(pool, p.host, home)).toHaveLength(0);
    expect(await p.held('ore')).toBe(0);
  });

  it.each([1, 3600])('waits across both steels, honours the floor and takes only the earned points at ×%i', async speed => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const p = await port(), d = 86_400_000 / speed;
      await p.price('repair', 0.125);
      await setPortTerms(pool, p.host, p.world, { reserve: 'steel_l', tons: 1 });
      await p.s.stock(p.world, 'steel_l', 1.5);
      await p.s.stock(p.world, 'steel_h', 0.25);
      const bill = await p.quote(['repair', 16]);
      const [receipt] = await p.sign(bill);
      expect(receipt).toMatchObject({ state: 'open', delivered: 0, paid: { ore: 2 } });
      const id = receipt!.workId!;
      expect(id).toBeTruthy();
      expect((await p.hull()).cargo.ore).toBe(1);
      expect(await p.held('steel_l')).toBe(1.5);
      expect(await p.held('steel_h')).toBe(0.25);
      await expect(p.sign({ ...bill, ref: randomUUID() })).rejects.toMatchObject({ refusal: notices.portRepairBusy });
      const event = await p.s.edge('hull_repaired', { shipId: p.ship }, false);
      const first = event.dueAt.getTime();
      const shown = (await p.receipts(first + d))[0]!.delivered;
      expect(shown).toBeGreaterThan(0);
      expect(evalShipHull(await p.hull(), first + d).hp).toBeCloseTo(30 + shown, 7);
      expect((await p.reading(first + d)).repair!.earned.ore).toBeCloseTo(shown * 0.125, 9);
      await p.s.apply(event);
      await p.s.apply(event);
      let stop = first;
      for (let turn = 0; turn < 8 && (await p.hull()).hull_repair_hp_per_day > 0; turn++)
        stop = (await p.s.edge('hull_repaired', { shipId: p.ship })).dueAt.getTime();
      const part = (await p.receipts(stop + d))[0]!;
      expect(part).toMatchObject({ state: 'open', workId: id });
      expect(part.delivered).toBeGreaterThan(9);
      expect(part.delivered).toBeLessThan(10);
      expect(await p.hull()).toMatchObject({ hull_repair_hp_per_day: 0, port_repair_until_ms: null });
      expect(evalShipHull(await p.hull(), stop + d).hp).toBeCloseTo(30 + part.delivered, 7);
      expect(await p.claim()).toBe(0);
      const reading = (await p.reading(stop)).repair!;
      expect(await p.held('steel_l')).toBeGreaterThanOrEqual(1);
      expect(reading.used.steel_l! + await p.held('steel_l')).toBeCloseTo(1.5, 10);
      expect(reading.used.steel_h! + await p.held('steel_h')).toBeCloseTo(0.25, 10);
      expect(reading.earned.ore).toBeCloseTo(part.delivered * 0.125, 9);
      const cut = (await p.reading(first + PORT_READING_DAYS * d)).repair!;
      expect(cut.used.steel_h).toBeCloseTo(reading.used.steel_h!, 8);
      expect(cut.used.steel_l ?? 0).toBeLessThan(0.001);
      // The private reserve becomes available without a second purchase.
      const clock = vi.spyOn(Date, 'now').mockReturnValue(stop + d);
      try { await setPortTerms(pool, p.host, p.world, { reserve: 'steel_l', tons: 0 }); }
      finally { clock.mockRestore(); }
      expect((await p.hull()).hull_repair_hp_per_day).toBeGreaterThan(0);
      const end = (await p.s.edge('hull_repaired', { shipId: p.ship })).dueAt.getTime();
      expect((await p.receipts(end))[0]).toMatchObject({ state: 'done', delivered: 16 });
      expect(evalShipHull(await p.hull(), end + d).hp).toBeCloseTo(46, 7);
      expect(await p.held('ore') + await p.claim() + (await p.hull()).cargo.ore).toBeCloseTo(3, 9);
      expect(await p.s.count('SELECT FROM works WHERE id=$1', [id])).toBe(0);
    } finally { config.TIME_SCALE = original; }
  });

  it.each([1, 3600])('lets both parties control only their repair and credits the host once at ×%i', async speed => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const p = await port(), d = 86_400_000 / speed;
      await p.price('repair', 0.25);
      const [r] = await p.sign(await p.quote(['repair', 8]));
      const id = r!.workId!;
      const job = () => p.s.row('SELECT * FROM works WHERE id=$1', [id]);
      expect((await job())!.state).toBe('waiting');
      expect((await p.hull()).hull_repair_hp_per_day).toBe(0);
      const stranger = await p.s.player('Outsider');
      await expect(commandAboard(pool, stranger, p.ship, id, 'resume', p.at)).rejects.toMatchObject({ code: 'forbidden' });
      await expect(commandWork(pool, p.visitor, p.world, id, { action: 'suspend' }, p.at)).rejects.toThrow();
      await p.s.stock(p.world, 'steel_h', 1);
      await p.change(c => recomputePlanetRates(c, p.world, p.at));
      const total = Number((await job())!.total_ms);
      const elapsed = Math.floor(total * 0.37);
      const now = p.at + elapsed, points = 8 * elapsed / total;
      const grams = Math.floor(400000 * elapsed / total);
      await commandAboard(pool, p.visitor, p.ship, id, 'suspend', now);
      expect((await job())!.state).toBe('suspended');
      expect(Math.round(await p.held('steel_h') * 1e6)).toBe(1000000 - grams);
      expect(evalShipHull(await p.hull(), now + d).hp).toBeCloseTo(30 + points, 7);
      expect((await p.receipts(now + d))[0]!.delivered).toBeCloseTo(points, 8);
      await commandWork(pool, p.host, p.world, id, { action: 'resume' }, now + d);
      expect((await p.hull()).hull_repair_hp_per_day).toBeGreaterThan(0);
      const back = { steel_h: Math.floor(grams / 2) / 1e6 };
      const receipt = await commandAboard(pool, p.visitor, p.ship, id, 'abandon', now + d);
      expect(receipt).toEqual({ returned: back });
      expect(await commandAboard(pool, p.visitor, p.ship, id, 'abandon', now + d)).toEqual(receipt);
      expect((await abandonWork(pool, p.host, p.world, id, { nowMs: now + d, timeScale: speed })).returned).toEqual(back);
      expect(Math.round(await p.held('steel_h') * 1e6)).toBe(1000000 - grams + Math.floor(grams / 2));
      expect(await p.claim()).toBeCloseTo(2 - 0.25 * points, 9);
      expect(await p.held('ore') + await p.claim()).toBeCloseTo(2, 9);
      expect((await p.receipts(now + d))[0]).toMatchObject({ state: 'closed' });
    } finally { config.TIME_SCALE = original; }
  });

  it('honours the existing steel bin and date of an earlier purchase without starting new work', async () => {
    const p = await port();
    const line = { service: 'repair', price: { resource: 'ore', unitT: 0.5 }, quantity: 4 };
    await pool.query(`INSERT INTO port_receipts(ref,body_id,host_id,player_id,ship_id,payer_id,service,ally,line,payment,
      started_at,day_ms,state,as_of,materials,port_name)
      VALUES($1,$2,$3,$4,$5,$5,'repair',false,$6,$7,$8,$9,'open',$8,$10,'Havre')`,
      [randomUUID(), p.world, p.host, p.visitor, p.ship, line, { received: { ore: 2 } }, new Date(p.at), day, { steel_l: 0.4 }]);
    await p.change(c => recomputePlanetRates(c, p.world, p.at));
    const rate = (await p.hull()).hull_repair_hp_per_day;
    const edge = await p.s.edge('hull_repaired', { shipId: p.ship });
    expect(edge.dueAt.getTime()).toBe(Math.ceil(p.at + 4 * day / rate));
    expect((await p.receipts(edge.dueAt.getTime()))[0]).toMatchObject({ state: 'done', delivered: 4 });
    expect(await p.held('steel_l')).toBe(0);
    expect(await p.held('ore')).toBe(2);
    expect(await p.s.count('SELECT FROM works WHERE target_ship_id=$1', [p.ship])).toBe(0);
  });

  it('counts the held price and the free steel exactly once, through work and the return to Claims', async () => {
    const p = await port();
    await p.price('repair', 0.25);
    await p.s.stock(p.world, 'steel_l', 1);
    // Compare each movement at one instant. Other worlds have their own
    // rates. A fixture reading must not become the next proposed price.
    const read = async (now: number) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        return (await collectCensus(c, now)).totals;
      } finally { await c.query('ROLLBACK'); c.release(); }
    };
    const before = await read(p.at);
    await p.sign(await p.quote(['repair', 8]));
    const opening = await read(p.at);
    expect(opening.ore.totalT).toBeCloseTo(before.ore.totalT, 8);
    expect(opening.ore.escrowT - before.ore.escrowT).toBeCloseTo(2, 8);
    expect(opening.steel_l.totalT).toBeCloseTo(before.steel_l.totalT, 8);
    expect(opening.steel_l.escrowT - before.steel_l.escrowT).toBeCloseTo(0, 8);
    const rate = (await p.hull()).hull_repair_hp_per_day;
    const at = p.at + Math.floor(2 * day / rate);
    const current = await read(at);
    await p.leave(at);
    const closed = await read(at);
    expect(closed.ore.totalT).toBeCloseTo(current.ore.totalT, 8);
    // The census reads the continuous line before closing its last gram.
    expect(Math.abs(closed.steel_l.totalT - current.steel_l.totalT)).toBeLessThan(1.0001e-6);
    expect(closed.ore.escrowT + await p.held('ore')).toBeCloseTo(current.ore.escrowT, 8);
    const used = (await p.reading(at)).repair!.used.steel_l!;
    expect(Math.round((await p.held('steel_l') + used) * 1e6)).toBe(1000000);
  });

  it('can sign again after a late end, without letting that old event touch the new job', async () => {
    const p = await port();
    await p.price('repair', 0.25);
    await p.s.stock(p.world, 'steel_l', 1);
    await p.sign(await p.quote(['repair', 2]));
    const old = await p.s.edge('hull_repaired', { shipId: p.ship }, false);
    const later = old.dueAt.getTime() + 5;
    await p.sign(await p.quote(['repair', 4]), later);
    const next = await p.s.edge('hull_repaired', { shipId: p.ship }, false);
    expect(next.id).not.toBe(old.id);
    expect(next.dueAt.getTime()).toBeGreaterThan(later);
    const before = await p.hull();
    await p.s.apply(old);
    expect((await p.hull()).hull_as_of).toEqual(before.hull_as_of);
    expect((await p.s.edge('hull_repaired', { shipId: p.ship }, false)).id).toBe(next.id);
    await p.s.apply(next);
    await p.s.apply(next);
    expect(evalShipHull(await p.hull(), later + day).hp).toBeCloseTo(36, 7);
    expect((await p.receipts(later + day)).map(r => r.state)).toEqual(['done', 'done']);
    expect(await p.held('ore')).toBeCloseTo(1.5, 9);
    expect(await p.held('steel_l')).toBeCloseTo(0.4, 9);
    expect(await p.claim()).toBe(0);
  });

  it.each(['leave', 'break ties', 'war', 'close shop', 'conquest'])(
    'settles at the instant of interruption, once only — %s', async reason => {
      const p = await port({ ally: true });
      await p.price('repair', 0.5, 'half');
      await p.s.stock(p.world, 'steel_l', 10);
      const bill = await p.quote(['repair', 12]);
      expect(bill.lines[0]!.price.unitT).toBe(0.25);
      await p.sign(bill);
      const job = await p.hull();
      expect(job.hull_repair_hp_per_day).toBeGreaterThan(0);
      const at = p.at + Math.floor(3 * day / job.hull_repair_hp_per_day);
      const work = (at - p.at) * job.hull_repair_hp_per_day / day;
      const rival = await p.s.player('Rival');
      const gunner = await p.s.ship(rival, 'Cutter', { hover: p.world });
      if (reason === 'leave') await p.leave(at);
      else await p.change(async c => {
        if (reason === 'break ties') {
          await c.query('DELETE FROM planet_permits WHERE body_id=$1', [p.world]);
          await refreshDiplomaticRights(c, [p.visitor], at);
        } else if (reason === 'war') await declareHostility(c, p.host, p.visitor, at);
        else if (reason === 'close shop') {
          await c.query('DELETE FROM buildings WHERE id=$1', [p.shop]);
          await recomputePlanetRates(c, p.world, at);
        } else await conquer(c, { id: randomUUID(), actor_id: gunner, body_id: p.world, owner_id: rival,
          defender_id: p.host }, 'Frosthaven', at);
      });
      const [row] = await p.receipts(at);
      expect(row!.state).toBe(reason === 'leave' ? 'left' : 'closed');
      expect(row!.delivered).toBeCloseTo(work, 8);
      expect(row!.returned.ore).toBeCloseTo(3 - work * 0.25, 8);
      expect(await p.claim()).toBeCloseTo(3 - work * 0.25, 8);
      expect(evalShipHull(await p.hull(), at + day).hp).toBeCloseTo(30 + work, 7);
      if (reason === 'conquest') {
        const captured = await portBoard(pool, rival, p.world, at);
        expect(captured.management!.reading).toEqual({});
        expect(captured.management!.settings.repair.mode).toBe('default');
      } else {
        const used = (await p.reading(at)).repair!.used.steel_l!;
        expect(Math.round((await p.held('steel_l') + used) * 1e6)).toBe(10000000);
        expect(await p.held('ore') + await p.claim()).toBeCloseTo(3, 8);
      }
      if (reason === 'break ties') {
        await expect(p.sign({ ...bill, ref: randomUUID() }, at)).rejects.toMatchObject({ current: { ally: false } });
        expect((await p.board()).prices.repair.unitT).toBe(0.5);
      }
      if (reason === 'war') {
        await expect(p.sign({ ...bill, ref: randomUUID() }, at)).rejects.toMatchObject({ refusal: notices.portClosed });
        await p.leave(at);
      }
    });

  it('keeps the original units of a mixed advance in Claims even when rates change', async () => {
    const p = await port({ cargo: { ore: 1 } });
    await p.price('repair', 1);
    await p.s.stock(p.world, 'steel_l', 0.4);
    await setFuelRates(pool, p.host, p.world, { resource: 'ore', rates: { fuel_cold: 1 } }, p.at);
    const bill = await p.quote(['repair', 4]);
    Object.assign(bill.lines[0]!, { fuel: { resource: 'fuel_cold', maxT: 3 }, rate: 1 });
    await p.sign(bill);
    await setFuelRates(pool, p.host, p.world, { resource: 'ore', rates: { fuel_cold: 2 } }, p.at);
    const rate = (await p.hull()).hull_repair_hp_per_day;
    const elapsed = Math.floor(2 * day / rate);
    const fraction = elapsed * rate / day / 4;
    await p.leave(p.at + elapsed);
    expect(await p.claim('ore')).toBeCloseTo(1 - fraction, 10);
    expect(await p.claim('fuel_cold')).toBeCloseTo(3 * (1 - fraction), 10);
    expect(await p.held('ore')).toBeCloseTo(fraction, 10);
    expect(await p.held('fuel_cold') + await p.claim('fuel_cold') + (await p.hull()).fuel.cold).toBeCloseTo(10, 10);
  });
});

describe('begun days and free exits', () => {
  it('refunds only unbegun days when leaving, even before a late day event', async () => {
    const p = await port({ hover: true });
    await p.price('berth', 0.5);
    await p.sign(await p.visit(3));
    expect(await p.held('ore')).toBe(0.5);
    expect((await p.reading(p.at + day - 1)).berth!.earned.ore).toBe(0.5);
    expect((await p.reading(p.at + day)).berth!.earned.ore).toBe(1);
    await p.leave(p.at + day);
    await p.s.edge('port_day', { shipId: p.ship });
    expect(await p.claim()).toBe(0.5);
    expect(await p.held('ore')).toBe(1);
    expect(await p.hull()).toMatchObject({ status: 'hovering', cargo: { ore: 1.5 } });
    const parcel = await p.s.row("SELECT id FROM exchange_claims WHERE body_id=$1 AND reason='port_return'", [p.world]);
    const pickup = (tons?: number) => collectExchangeClaim(pool, p.visitor,
      { claimId: parcel!.id, shipId: p.ship, tons }, p.at + day + 1);
    expect(await pickup(0.25)).toEqual({ remaining: 0.25 });
    expect(await p.claim()).toBe(0.25);
    expect((await p.hull()).cargo.ore + await p.claim() + await p.held('ore')).toBe(3);
    expect(await pickup()).toEqual({ remaining: 0 });
    await expect(pickup()).rejects.toMatchObject({ refusal: notices.parcelNoLongerAwaitingCollection });
    expect(await p.claim()).toBe(0);
    expect((await p.hull()).cargo.ore + await p.held('ore')).toBe(3);
  });

  it('never rolls over a payment and then follows ordinary eviction with its delay', async () => {
    const p = await port({ hover: true });
    await p.price('berth', 0.5);
    await expect(p.sign(await p.visit(4))).rejects.toMatchObject({ refusal: notices.portStay });
    await p.sign(await p.visit(2));
    const start = await p.s.edge('port_day', { shipId: p.ship });
    await p.s.apply(start);
    expect(await p.s.count("SELECT FROM events WHERE kind='port_day' AND payload->>'shipId'=$1 AND processed_at IS NULL",
      [p.ship])).toBe(1);
    expect(await p.held('ore')).toBe(1);
    await p.s.edge('port_day', { shipId: p.ship });
    expect((await p.hull()).status).toBe('docked');
    const eviction = await p.s.edge('dock_eviction', { shipId: p.ship });
    expect(eviction.dueAt.getTime() - p.at).toBe(2 * day + day / 24);
    expect(await p.hull()).toMatchObject({ status: 'hovering', cargo: { ore: 2 } });
    expect(await p.held('ore')).toBe(1);
    expect(await p.claim()).toBe(0);
  });

  it('admits a combat hull to a sanctuary only on explicit grant, without a berth bill on the field', async () => {
    const p = await port({ combat: true, hover: true, ally: true });
    await p.s.building(p.world, 'diplomatic_district', 3);
    await p.s.npc(p.host, p.world, 'planet', 'diplomat');
    expect(await isSanctuary(pool, p.world)).toBe(true);
    await p.price('landing', 2, 'same', 'fuel_cold');
    await p.price('berth', 20);
    const bill = await p.visit(1);
    Object.assign(bill.lines[0]!, { fuel: { resource: 'fuel_cold', maxT: 2 }, rate: 1 });
    await expect(p.sign(bill)).rejects.toMatchObject({ refusal: notices.combatHullsNeedExplicitClearance });
    expect(await p.held('fuel_cold')).toBe(5);
    await pool.query('UPDATE planet_permits SET combat=true WHERE body_id=$1', [p.world]);
    expect(await p.sign(bill)).toHaveLength(1);
    expect(await p.held('fuel_cold')).toBe(7);
  });

  it('honours the explicit free ally rate and leaves the ordinary limit in place', async () => {
    const p = await port({ hover: true, ally: true, cargo: {} });
    await p.price('berth', 3, 'free');
    await p.price('landing', 2, 'free');
    await landShip(pool, p.visitor, p.ship, { nowMs: p.at, timeScale: config.TIME_SCALE });
    expect(await p.held('ore')).toBe(0);
    expect((await p.s.edge('dock_eviction', { shipId: p.ship }, false)).dueAt.getTime()).toBe(p.at + 3 * day);
  });

  it('releases the private parking place, keeps the hull and allows collection during a ban', async () => {
    const p = await port({ ally: true });
    await p.price('parking', 2);
    await expect(warehouseShip(pool, p.visitor, p.ship)).rejects.toMatchObject({ refusal: notices.portReview });
    const pilot = await p.s.row('SELECT id FROM npcs WHERE bound_host_id=$1', [p.ship]);
    await p.sign(await p.quote(['parking', 1]));
    expect(await p.hull()).toMatchObject({ status: 'warehoused', warehouse_id: p.store, guest_parked: true });
    await p.s.edge('port_day', { shipId: p.ship });
    expect(await p.hull()).toMatchObject({ status: 'warehoused', warehouse_id: null, port_collection: true });
    await pool.query('UPDATE planet_permits SET ally=false,banned=true WHERE body_id=$1', [p.world]);
    const nowMs = p.at + day + 1;
    await assignCrew(pool, p.visitor, p.ship, pilot!.id, { nowMs });
    await retrieveShip(pool, p.visitor, p.ship, { nowMs, timeScale: config.TIME_SCALE });
    await p.s.edge('ship_retrieved', { shipId: p.ship });
    expect(await p.hull()).toMatchObject({ owner_id: p.visitor, port_collection: false });
    expect(await p.held('ore')).toBe(2);
  });

  it('does not reset production when a parking payment reaches the worker after a later world order', async () => {
    const p = await port({ ally: true });
    await p.price('parking', 1);
    await p.sign(await p.quote(['parking', 2]));
    const delayed = await p.s.edge('port_day', { shipId: p.ship }, false);
    const later = p.at + 2 * day + 1;
    await p.change(c => recomputePlanetRates(c, p.world, later));
    const water = await p.held('water');
    await p.s.apply(delayed);
    expect(await p.held('water')).toBeCloseTo(water, 9);
    expect(await p.held('ore')).toBe(2);
    expect((await p.s.row('SELECT min(as_of) AS stamp FROM planet_stock WHERE body_id=$1', [p.world]))!.stamp)
      .toEqual(new Date(later));
    expect(await p.hull()).toMatchObject({ warehouse_id: null, port_collection: true });
    expect((await p.receipts(later))[0]).toMatchObject({ delivered: 2, state: 'done' });
    expect((await p.reading(p.at + day - 1)).parking?.earned.ore).toBe(1);
    expect((await p.reading(p.at + day)).parking?.earned.ore).toBe(2);
  });

  it('bills the carrier for guest storage of a second hull and returns days unused on reloading', async () => {
    const p = await port({ ally: true, cargo: { ore: 2 } });
    const small = await p.s.ship(p.visitor, 'Lark', { category: 'civil', size: 's', status: 'warehoused', dock: p.world });
    const transfer = (direction: 'load' | 'unload', at: number) => combatTransaction(pool,
      c => moveVehicleFreight(c, p.visitor, p.ship, { bodyId: p.world, vehicleId: small, kind: 'ship', direction }, at));
    await transfer('load', p.at);
    await p.price('parking', 1);
    await expect(transfer('unload', p.at)).rejects.toMatchObject({ refusal: notices.portReview });
    expect((await p.hull(small)).freight_ship_id).toBe(p.ship);
    const bill = await p.quote(['parking', 2]);
    const [receipt] = await p.sign({ ...bill, freightId: small });
    expect(receipt).toMatchObject({ shipId: small, payerId: p.ship, delivered: 1 });
    expect(await p.hull(small)).toMatchObject({ warehouse_id: p.store, guest_parked: true });
    await transfer('load', p.at + 5);
    expect(await p.claim()).toBe(1);
    expect(await p.held('ore')).toBe(1);
    expect((await p.hull()).cargo).toEqual({});
  });

  it('lets a newly hired Forged pilot take a purchased hull home, paid by the buying ship', async () => {
    const p = await port();
    const market = await p.s.building(p.world, 'market');
    await p.s.stock(p.world, 'fuel_cells', 1000);
    await pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [p.store]);
    const hull = await p.s.ship(p.host, 'Skiff', { dock: p.world, category: 'cargo', size: 's', status: 'warehoused' });
    await pool.query(`UPDATE ships SET warehouse_id=$2,survival='{"food_2":0.001,"water":0,"cells":0,"oxygen":0}' WHERE id=$1`,
      [hull, p.store]);
    const asset = (await exchangeBoard(pool, p.host, p.world)).selected!.assets.find(a => a.id === hull)!;
    const sale = await createSale(pool, p.host, { bodyId: p.world, marketId: market, slotIndex: 0,
      assetId: hull, kind: 'ship', resource: 'ore', reserveT: 1, bond: asset.bond });
    await buyOrBid(pool, p.visitor, { listingId: sale.id, shipId: p.ship, action: 'buy', amountT: 1 });
    const pilot = await p.s.npc(p.visitor, p.world, 'planet', 'pilot');
    await pool.query("UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL,people='forged' WHERE id=$1", [pilot]);
    const nowMs = Date.now(), opts = { nowMs, timeScale: config.TIME_SCALE };
    await assignCrew(pool, p.visitor, hull, pilot, opts);
    await p.price('berth', 3);
    await expect(retrieveShip(pool, p.visitor, hull, opts)).rejects.toMatchObject({ code: 'not_available' });
    await p.price('fuel_cells', 100);
    await p.price('water', 100);
    const bill = await p.quote(['water', 0.001], ['fuel_cells', 0.001]);
    await expect(orderPortServices(pool, p.visitor, hull, { ...bill, payerId: hull }, nowMs))
      .rejects.toMatchObject({ code: 'insufficient_resources' });
    await orderPortServices(pool, p.visitor, hull, bill, nowMs);
    expect((await p.hull(hull)).survival).toMatchObject({ water: 0.001, cells: 0.001 });
    expect((await p.hull()).cargo.ore).toBeCloseTo(1.8, 8);
    await retrieveShip(pool, p.visitor, hull, opts);
    await p.s.edge('ship_retrieved', { shipId: hull });
    expect(await p.hull(hull)).toMatchObject({ status: 'hovering', hover_body_id: p.world, owner_id: p.visitor });
    expect((await portReceipts(pool, p.visitor, hull)).map(r => r.line.service).sort()).toEqual(['fuel_cells', 'water']);
  });
});
