/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.5–11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/SCHEMA.md §125 | docs/DAT.md §14.106 | docs/MANUAL_PLAN.md §10.106 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, PORT_MARGIN, AUCTION_HOURS, AUCTION_SECOND_PRICE_BUMP, AUTO_TRADE_MAX_COST_PER_T, CHARTER_CELLS, CHARTER_FOUNDERS, DEFAULT_FUEL_CEILING_T, podPrices, STAR_FUELS, type FuelGuard, type FuelLimits, type FuelTerms, type ResourceId, type StarFuel,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { collectCensus } from '../../src/observatory/census.js';
import { censusTotals, exchangeTransaction } from '../../src/services/exchangeBase.js';
import { receivedToday } from '../../src/services/combatRules.js';
import { exchangeEscrowBundles, onExchangeClose, recordSale, voidExchangeAtPlanet, voidExchangeBuilding } from '../../src/services/exchange.js';
import { restingReserve } from '../../src/services/fuelPayment.js';
import { openPod } from '../../src/services/pods.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { seedAmmPool, setInnateOffers, setMarketSlot } from '../../src/services/market.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { evalShipFuel } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';
import { publicPrices } from '../pricePrivacy.js';
import { balancedRates } from '../../src/services/fairValue.js';

type Account = { id: string; cookie: string; home: string };
let pool: pg.Pool;
let server: FastifyInstance;
let host: Account, visitor: Account;
let snapshot: string;
const open = { dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] };
const engine = (fuel: StarFuel) => fuel.slice('fuel_'.length);

async function account(name: string, politics: string): Promise<Account> {
  const result = await server.inject({ method: 'POST', url: '/auth/register', payload: {
    displayName: name, email: `${randomUUID()}@test.local`, password: randomUUID(), politics,
  } });
  expect(result.statusCode).toBe(201);
  const header = result.headers['set-cookie'];
  return {
    id: result.json().playerId, home: result.json().starterPlanetId,
    cookie: (Array.isArray(header) ? header[0] : header)!.split(';')[0]!,
  };
}
const post = (who: Account, url: string, payload: Record<string, unknown>) =>
  server.inject({ method: 'POST', url, headers: { cookie: who.cookie }, payload }).then(publicPrices);
const read = (who: Account, url: string) => server.inject({ method: 'GET', url, headers: { cookie: who.cookie } }).then(publicPrices);

/** A port of the host with one ship of the visitor alongside. */
class Port extends CombatSite {
  world!: string;
  market!: string;
  shipId!: string;
  async open(fuel: StarFuel, cargo: Record<string, number>, tank: number, hover = false) {
    this.world = await this.planet(host.id);
    const dock = await this.building(this.world, 'spaceport', 3);
    await this.pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [dock]);
    this.market = await this.building(this.world, 'market', 3);
    for (const [good, tons] of Object.entries({ carbon: 500, ore: 500, gold: 500, water: 500 })) await this.stock(this.world, good, tons);
    this.shipId = (await this.shipFor(fuel, cargo, tank, hover));
    return this;
  }
  async shipFor(fuel: StarFuel, cargo: Record<string, number>, tank: number, hover = false, owner = visitor.id) {
    const id = await this.berth(cargo, hover, owner);
    await this.pool.query('UPDATE ships SET engine_type=$2,fuel=$3,survival=$4 WHERE id=$1',
      [id, engine(fuel), JSON.stringify({ [engine(fuel)]: tank }), JSON.stringify({ water: 60, food_2: 60, oxygen: 60 })]);
    return id;
  }
  berth(cargo: Record<string, number>, hover: boolean, owner: string) {
    return super.ship(owner, 'Heron', {
      category: 'cargo', size: 'm', crew: 3, cargo, ...(hover ? { hover: this.world } : { dock: this.world }),
    });
  }
  rate(resource: string, rates: Partial<Record<StarFuel, number | null>>, who = host) {
    return post(who, `/bodies/${this.world}/fuel-rates`, { resource, rates });
  }
  async guard(): Promise<FuelGuard> {
    const reply = await read(visitor, `/ships/${this.shipId}/fuel-limits`);
    expect(reply.statusCode, reply.body).toBe(200);
    return reply.json();
  }
  async limits(limits: FuelLimits) {
    const reply = await post(visitor, `/ships/${this.shipId}/fuel-limits`, { ...limits });
    expect(reply.statusCode, reply.body).toBe(200);
  }
  hull(id = this.shipId) { return this.row('SELECT * FROM ships WHERE id=$1', [id]).then((r) => r!); }
  async tank(id = this.shipId) { return evalShipFuel(await this.hull(id), Date.now()).units; }
  async held(good: string) {
    return Number((await this.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2',
      [this.world, good]))?.amount_t ?? 0);
  }
  async pools(good: string) {
    const { slots = [] } = (await this.row('SELECT config FROM buildings WHERE id=$1', [this.market]))!.config;
    return slots.reduce((sum: number, slot: { pool?: { x: string; y: string; rx: number; ry: number } } | null) =>
      sum + (slot?.pool?.x === good ? slot.pool.rx : slot?.pool?.y === good ? slot.pool.ry : 0), 0);
  }
  /** Every tonne of a good on this site, wherever it is. */
  async everywhere(good: string) {
    const ship = await this.hull();
    const claims = await this.row(
      'SELECT coalesce(sum(tons),0) AS t FROM exchange_claims WHERE body_id=$1 AND resource=$2 AND collected_at IS NULL',
      [this.world, good]);
    return await this.held(good) + await this.pools(good) + Number(ship.cargo[good] ?? 0) + Number(claims!.t)
      + (good === `fuel_${ship.engine_type}` ? evalShipFuel(ship, Date.now()).units : 0);
  }
  async totals() {
    return Promise.all(['ore', 'carbon', 'gold', ...STAR_FUELS].map((good) => this.everywhere(good)));
  }
  fixed(slot = 0, give = 'ore', get = 'carbon', rate = 1) {
    return setMarketSlot(this.pool, host.id, this.world, this.market, slot,
      { ...open, give: give as ResourceId, get: get as ResourceId, rate }, { nowMs: this.now - 3_600_000 });
  }
  pool2(slot: number, x: string, y: string) {
    return seedAmmPool(this.pool, host.id, this.world, this.market, slot, { ...open, x, y, depositX: 100, depositY: 100 });
  }
  swap(body: Record<string, unknown>, id = this.shipId) {
    return post(visitor, '/exchange/swap', {
      action: 'fixed', marketId: this.market, slotIndex: 0, shipId: id, giveT: 4,
      expected: { give: 'ore', get: 'carbon', minimumT: 0.001 }, ...body,
    });
  }
}
/** A new account receives a limited tonnage a day: only one test is about it. */
const shield = (on: boolean) => pool.query("UPDATE players SET created_at=now()-$1*interval '1 day'", [on ? 0 : 400]);
const near = (before: number[], after: number[]) => after.forEach((n, i) => expect(n).toBeCloseTo(before[i]!, 6));

beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config });
  host = await account('Harbour Host', 'mercantile');
  visitor = await account('Passing Captain', 'industrialist');
  // The initial protection has its own test below.
  await shield(false);
  snapshot = (await exchangeTransaction(pool, (c) => collectCensus(c, Date.now()))).id;
});
afterAll(async () => {
  await server.close();
  await pool.query('DELETE FROM census_snapshots WHERE id=$1', [snapshot]);
  await pool.end();
});

describe('the rates of a world', () => {
  it('gives the owner a proposal, keeps their choice and returns to the proposal', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 10);
    const url = `/bodies/${s.world}/fuel-rates`;
    const first: FuelTerms = (await read(host, url)).json();
    expect(first.rates).toEqual(first.proposed);
    expect(first.chosen).toEqual({});
    for (const rates of Object.values(first.rates)) {
      for (const rate of Object.values(rates)) expect(rate).toBeGreaterThan(0);
    }
    expect(first.rates.fuel_hot.fuel_hot).toBe(1);
    const set = await s.rate('ore', { fuel_cold: 0.25, fuel_hot: 3 });
    expect(set.json()).toMatchObject({ rates: { ore: { fuel_cold: 0.25, fuel_hot: 3 } }, chosen: { ore: ['fuel_cold', 'fuel_hot'] } });
    const back: FuelTerms = (await s.rate('ore', { fuel_cold: null })).json();
    expect(back.rates.ore.fuel_cold).toBe(first.proposed!.ore.fuel_cold);
    expect(back.chosen).toEqual({ ore: ['fuel_hot'] });
  });

  it('refuses an empty, null or unlimited rate, a type against itself and any other hand', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 10);
    for (const rate of [0, -1, 0.0001, 1001, 1e300]) {
      expect((await s.rate('ore', { fuel_cold: rate })).statusCode, String(rate)).toBeGreaterThanOrEqual(400);
    }
    expect((await s.rate('fuel_cold', { fuel_cold: 2 })).json().message).toMatch(/worth itself/);
    expect((await s.rate('stardust', { fuel_cold: 2 })).statusCode).toBeGreaterThanOrEqual(400);
    expect((await s.rate('ore', { fuel_cold: 2 }, visitor)).statusCode).toBe(403);
    expect(await s.count('SELECT 1 FROM world_fuel_rates WHERE body_id=$1', [s.world])).toBe(0);
  });

  it('shows a captain on the spot the asked rates only, and nothing to the others', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 10);
    await s.rate('ore', { fuel_cold: 0.25 });
    const url = `/bodies/${s.world}/fuel-rates`;
    const seen = await read(visitor, url);
    expect(seen.statusCode).toBe(200);
    expect(Object.keys(seen.json()).sort()).toEqual(['bodyId', 'rates']);
    expect(seen.json().rates.ore.fuel_cold).toBe(0.25);
    expect(seen.body).not.toMatch(/census|supply|stock|price|proposed|chosen/i);
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL WHERE id=$1", [s.shipId]);
    const away = await read(visitor, url);
    expect(away.statusCode).toBe(403);
    expect(away.body).not.toMatch(/census|rates"|0\.25/i);
    expect((await server.inject({ method: 'GET', url })).statusCode).toBe(401);
  });

  it('erases the rates of the former owner', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 10);
    await s.rate('ore', { fuel_cold: 0.25 });
    await exchangeTransaction(pool, (c) => voidExchangeAtPlanet(c, s.world, Date.now(), { nextOwner: visitor.id }));
    expect(await s.count('SELECT 1 FROM world_fuel_rates WHERE body_id=$1', [s.world])).toBe(0);
  });
});

describe('limits belong to the captain of this ship', () => {
  it('refuses another captain, rejects exceptions on orders and clears authority on transfer', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 20);
    const path = `/ships/${s.shipId}`;
    const url = path + '/fuel-limits';
    expect((await s.guard()).limits).toEqual({});
    const limits = { maxFuelT: 4.5, reserveU: 6.25 };
    await s.limits(limits);
    const rule = { resource: 'carbon', belowT: 1, buyT: 1, fuelLimits: { reserveU: 7 } };
    expect((await post(visitor, path + '/auto-trade', { rules: [rule] })).statusCode).toBe(200);
    expect((await read(host, url)).statusCode).toBe(403);
    expect((await post(host, url, {})).statusCode).toBe(403);
    expect((await post(host, path + '/auto-trade', { rules: [] })).statusCode).toBe(403);
    const board = await read(host, '/exchange?bodyId=' + s.world);
    expect(board.statusCode, board.body).toBe(200);
    // The host can see the empty settings of the host's own ships.
    expect(board.body).not.toContain(s.shipId);
    expect(board.body).not.toMatch(/maxFuelT|reserveU|byLoadU/);
    for (const bad of [{ maxFuelT: -1 }, { reserveU: null }, { maxFuelT: '7' }, { reserveU: 1001 }, { cross: limits }]) {
      expect((await post(visitor, url, bad)).statusCode).toBe(400);
      expect((await post(visitor, path + '/auto-trade', { rules: [{ ...rule, fuelLimits: bad }] })).statusCode).toBe(400);
    }
    expect(await s.hull()).toMatchObject({ fuel_limits: limits, auto_trade: [rule] });
    expect((await s.guard()).limits).toEqual(limits);
    await pool.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [s.shipId, host.id]);
    expect(await s.hull()).toMatchObject({ fuel_limits: {}, auto_trade: [], auto_trade_refusal: null });
    expect((await read(visitor, url)).statusCode).toBe(403);
  });

  it('protects the loaded return past a nearer dry world at either clock speed', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 120);
    const dry = await s.planet(visitor.id, { dx: 1 });
    const far = await s.planet(visitor.id, { dx: 20 });
    await s.stock(dry, 'fuel_hot', 100);
    const withoutFuel = await s.guard();
    await s.stock(far, 'fuel_cold', 100);
    const guard = await s.guard();
    expect(guard.reserveU).toBeGreaterThan(withoutFuel.reserveU);
    expect(guard.byLoadU[4]).toBeGreaterThan(guard.reserveU);
    await s.fixed();
    await s.rate('ore', { fuel_cold: 1 });
    const due = { fuel: { resource: 'fuel_cold', maxT: 4 } };
    const exact = guard.byLoadU[4]! + 4;
    for (const delta of [-0.001, 0.001]) {
      await pool.query('UPDATE ships SET fuel=$2 WHERE id=$1', [s.shipId, { cold: exact + delta }]);
      const reply = await s.swap(due);
      if (delta < 0) {
        expect(reply.json().detail.key).toBe('notices.fuelReserveKept');
        expect(await s.held('fuel_cold')).toBe(0);
        expect((await s.hull()).cargo).toEqual({});
      } else {
        expect(reply.statusCode, reply.body).toBe(200);
        expect(await s.tank()).toBeCloseTo(guard.byLoadU[4]! + delta, 9);
        expect((await s.hull()).cargo).toEqual({ carbon: 4 });
      }
    }
  });

  it('uses the locked balance when both requests could individually leave the exact reserve', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 120);
    await s.fixed();
    await s.rate('ore', { fuel_cold: 1 });
    await s.limits({ reserveU: 116, maxFuelT: 1 });
    const before = await s.totals();
    const results = await Promise.all([1, 2].map(() => s.swap({ fuel: { resource: 'fuel_cold', maxT: 4 } })));
    expect(results.map(r => r.statusCode === 200 ? 'paid' : r.json().detail.key).sort())
      .toEqual(['notices.fuelReserveKept', 'paid']);
    expect(await s.tank()).toBe(116);
    expect(await s.held('fuel_cold')).toBe(4);
    expect((await s.hull()).cargo).toEqual({ carbon: 4 });
    near(before, await s.totals());
  });
});

describe.each(STAR_FUELS)('paid by hand in %s', (fuel) => {
  const fuelPart = (maxT: number) => ({ fuel: { resource: fuel, maxT } });

  it('completes a fixed pair from the hold, then from the tank, and keeps every tonne', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.5 }, 20);
    await s.fixed();
    await s.rate('ore', { [fuel]: 0.5 });
    const before = await s.totals();
    const limits = { maxFuelT: 0.4, reserveU: 20 };
    await s.limits(limits);
    const withConsent = (cross: FuelLimits) => s.swap({ fuel: { ...fuelPart(1.5).fuel, cross } });
    expect((await s.swap(fuelPart(1.5))).json().detail.key).toBe('notices.fuelPriceKept');
    expect((await withConsent({ maxFuelT: 0.4 })).json().detail.key).toBe('notices.fuelReserveKept');
    await s.limits({ ...limits, reserveU: 19.5 });
    expect((await withConsent(limits)).json().detail.key).toBe('notices.fuelReserveKept');
    near(before, await s.totals());
    const result = await withConsent({ ...limits, reserveU: 19.5 });
    expect((await s.guard()).limits).toEqual({ ...limits, reserveU: 19.5 });
    expect(result.statusCode, result.body).toBe(200);
    expect(result.json()).toMatchObject({ gotT: 4, paidFuel: { resource: fuel, tons: 1.5 }, replacedT: 3 });
    expect((await s.hull()).cargo).toEqual({ carbon: 4 });
    expect(await s.tank()).toBeCloseTo(19, 9);
    expect(await s.held(fuel)).toBeCloseTo(1.5, 9);
    expect(await s.held('ore')).toBeCloseTo(501, 6);
    near(before, await s.totals());
    // The limit of the slot counts the asked good, in whatever way it was paid.
    expect(await s.row('SELECT gave_resource,gave_t FROM trades WHERE body_id=$1', [s.world]))
      .toMatchObject({ gave_resource: 'ore', gave_t: 4 });
  });

  it('settles a pool and a route like the asked good would', async () => {
    const quote = async (pay: 'good' | 'fuel', action: 'amm' | 'route') => {
      const s = await new Port(pool).open(fuel, pay === 'good' ? { ore: 4 } : {}, 20);
      await s.pool2(0, 'ore', 'carbon');
      await s.pool2(1, 'carbon', 'gold');
      await s.rate('ore', { [fuel]: 2 });
      const get = action === 'amm' ? 'carbon' : 'gold';
      const before = await s.totals();
      const order = action === 'amm' ? { action, give: 'ore' }
        : { action, give: 'ore', get, bodyId: s.world, marketId: undefined, slotIndex: undefined };
      const bill = { ...order, expected: { give: 'ore', get, minimumT: 0.001 }, ...(pay === 'fuel' && fuelPart(8)) };
      await s.limits({ maxFuelT: 0, reserveU: 20 });
      if (pay === 'fuel') {
        expect((await s.swap(bill)).json().detail.key).toBe('notices.fuelPriceKept');
        near(before, await s.totals());
        await s.limits({ maxFuelT: 2, reserveU: 12 });
      }
      const result = await s.swap(bill);
      expect(result.statusCode, result.body).toBe(200);
      near(before, await s.totals());
      return { gotT: result.json().gotT, ore: await s.pools('ore'), carbon: await s.pools('carbon'), stock: await s.held('ore'), fuel: await s.held(fuel) };
    };
    for (const action of ['amm', 'route'] as const) {
      const good = await quote('good', action), paid = await quote('fuel', action);
      expect(paid.gotT).toBeCloseTo(good.gotT, 9);
      expect(paid.ore).toBeCloseTo(good.ore, 9);
      expect(paid.carbon).toBeCloseTo(good.carbon, 9);
      expect(good.stock - paid.stock).toBeCloseTo(4, 6);
      expect(paid.fuel - good.fuel).toBeCloseTo(8, 9);
    }
  });

  it('pays hospitality from orbit', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1 }, 20, true);
    await s.npc(host.id, s.world, 'planet', 'merchant');
    await setInnateOffers(pool, host.id, s.world, [{ sell: 'water', want: 'ore', price: 2, keepFloorT: 0 }]);
    await s.rate('ore', { [fuel]: 0.5 });
    const tank = await s.tank();
    const supply = () => post(visitor, '/exchange/supply', {
      bodyId: s.world, shipId: s.shipId, offerIndex: 0, buyT: 2,
      expected: { sell: 'water', want: 'ore', maxT: 4 }, ...fuelPart(1.5),
    });
    await s.limits({ reserveU: 20 });
    expect((await supply()).json().detail.key).toBe('notices.fuelReserveKept');
    expect(await s.held(fuel)).toBe(0);
    await s.limits({});
    const result = await supply();
    expect(result.statusCode, result.body).toBe(200);
    expect((await s.hull()).cargo).toEqual({ water: 2 });
    expect(await s.held(fuel)).toBeCloseTo(1.5, 9);
    // The engine idles in orbit between the two readings.
    expect(await s.tank()).toBeLessThanOrEqual(tank - 1.5);
  });

  it('pays a gate toll at the entrance world', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1 }, 20);
    const far = await s.planet(host.id, { dx: 300 });
    const gate = (await s.row(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount)
       VALUES($1,$2,$3,'active','ore',3) RETURNING id`, [s.world, far, host.id]))!.id;
    await s.rate('ore', { [fuel]: 0.5 });
    const before = await s.totals();
    const cross = (extra: Record<string, unknown>) => post(visitor, `/ships/${s.shipId}/traverse`, { gateId: gate, ...extra });
    expect((await cross({})).json().message).toMatch(/Not enough cargo for the toll/);
    expect((await cross(fuelPart(0.9))).json().message).toMatch(/has risen/);
    near(before, await s.totals());
    await s.limits({ maxFuelT: 0.9 });
    expect((await cross(fuelPart(1))).json().detail.key).toBe('notices.fuelPriceKept');
    near(before, await s.totals());
    await s.limits({ maxFuelT: 1 });
    const result = await cross(fuelPart(1));
    expect(result.statusCode, result.body).toBe(200);
    expect(await s.held(fuel)).toBeCloseTo(1, 9);
    expect(await s.held('ore')).toBeCloseTo(501, 6);
    expect((await s.hull()).cargo).toEqual({});
    const after = await s.hull();
    expect(evalShipFuel(after, new Date(after.fuel_as_of).getTime()).units).toBeCloseTo(19, 9);
  });

  it('buys a lot at its fixed price and leaves the seller two parcels', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1 }, 20);
    const store = await s.building(s.world, 'warehouse');
    await pool.query("UPDATE buildings SET config=config||'{\"visibility\":\"public\"}' WHERE id=$1", [store]);
    await s.stock(s.world, 'fuel_cells', 500);
    const item = (await s.row("INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,'claim_rig',$2) RETURNING id", [s.world, store]))!.id;
    const asset = (await read(host, `/exchange?bodyId=${s.world}`)).json().selected.assets.find((a: { id: string }) => a.id === item);
    const listing = await post(host, '/exchange/list', {
      marketId: s.market, bodyId: s.world, slotIndex: 0, assetId: item, kind: 'item', resource: 'ore', reserveT: 3, bond: asset.bond,
    });
    expect(listing.statusCode, listing.body).toBe(200);
    await s.rate('ore', { [fuel]: 0.5 });
    const review = (await read(visitor, `/exchange?bodyId=${s.world}`)).json().selected.listings[0];
    expect(review).toMatchObject({ rateSource: 'port', fuelRates: { [fuel]: 0.5 } });
    const before = await s.totals();
    const buy = (extra: Record<string, unknown>) =>
      post(visitor, '/exchange/purchase', { listingId: listing.json().id, shipId: s.shipId, action: 'buy', amountT: 3, ...extra });
    expect((await buy({})).json().message).toMatch(/cannot cover/);
    await s.rate('ore', { [fuel]: 1 });
    expect((await buy(fuelPart(1))).json().detail.key).toBe('notices.fuelCostChanged');
    near(before, await s.totals());
    await s.rate('ore', { [fuel]: 0.5 });
    await s.limits({ maxFuelT: 0 });
    expect((await buy(fuelPart(2))).json().detail.key).toBe('notices.fuelPriceKept');
    near(before, await s.totals());
    await s.limits({ maxFuelT: 0.5 });
    const result = await buy(fuelPart(2));
    expect(result.statusCode, result.body).toBe(200);
    const { rows } = await pool.query(
      "SELECT resource,tons FROM exchange_claims WHERE player_id=$1 AND body_id=$2 AND reason='proceeds' ORDER BY tons,resource", [host.id, s.world]);
    expect(rows.map((r) => [r.resource, Number(r.tons)]).sort()).toEqual([['ore', 1], [fuel, 1]].sort());
    near(before, await s.totals());
  });

  it('recruits: a pod already has a price in this type', async () => {
    const s = new CombatSite(pool);
    await s.stock(visitor.home, fuel, 5_000);
    const before = await s.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [visitor.home, fuel]);
    const pod = await openPod(pool, visitor.id, { planetId: visitor.home, resource: fuel });
    expect(pod).toBeTruthy();
    const after = await s.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [visitor.home, fuel]);
    expect(Number(after!.amount_t)).toBeLessThan(Number(before!.amount_t));
  });
});

describe.each(STAR_FUELS)('paid between two parties and to the game in %s', (fuel) => {
  const part = (maxT: number) => ({ fuel: { resource: fuel, maxT } });
  const order = (who: Account, body: Record<string, unknown>) => post(who, '/diplomacy/orders', body);

  it('buys a scan report at the rates of the port, and the giver receives every tonne', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.5 }, 20);
    await s.rate('ore', { [fuel]: 0.5 });
    const id = randomUUID();
    await pool.query(
      `INSERT INTO scan_reports(id,giver_id,guest_id,port_id,target_name,report,resource,tons,status)
       VALUES($1,$2,$3,$4,'Frosthaven','{"tier":4}','ore',4,'offered')`, [id, host.id, visitor.id, s.world]);
    // The buyer reads the hull that pays, tank included, and nothing of another player.
    const offer = (who: Account) => read(who, '/diplomacy/charts').then((r) =>
      r.json().reports.find((x: { id: string }) => x.id === id));
    expect((await offer(visitor)).ships).toEqual([expect.objectContaining({
      id: s.shipId, held: 1, cargo: { ore: 1, [fuel]: 0.5 }, fuelType: engine(fuel), fuel: { [engine(fuel)]: 20 } })]);
    expect((await offer(host)).ships ?? []).toEqual([]);
    const before = await s.totals();
    const buy = (extra = {}) => order(visitor, { kind: 'settle', id, action: 'buy', shipId: s.shipId, ...extra });
    expect((await buy()).json().error).toBe('insufficient_resources');
    expect((await buy(part(1.4))).statusCode).toBe(409);
    near(before, await s.totals());
    await s.limits({ maxFuelT: 1.4 });
    expect((await buy(part(1.5))).json().detail.key).toBe('notices.fuelPriceKept');
    expect((await offer(visitor)).offered).toBe(true);
    await s.limits({ maxFuelT: 1.5 });
    const result = await buy(part(1.5));
    expect(result.statusCode, result.body).toBe(200);
    near(before, await s.totals());
    expect(await s.tank()).toBeCloseTo(19, 6);
    expect(await s.held(fuel)).toBeCloseTo(1.5, 6);
    expect((await offer(visitor)).offered).toBe(false);
  });

  it('pays the bond of a sale from the stock, at the rate of the game and not at the rate of the payer', async () => {
    const s = await new Port(pool).open(fuel, {}, 20);
    const store = await s.building(s.world, 'warehouse');
    await pool.query("UPDATE buildings SET config=config||'{\"visibility\":\"public\"}' WHERE id=$1", [store]);
    const item = (await s.row("INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,'claim_rig',$2) RETURNING id", [s.world, store]))!.id;
    const asset = (await read(host, `/exchange?bodyId=${s.world}`)).json().selected.assets.find((a: { id: string }) => a.id === item);
    await s.stock(s.world, 'fuel_cells', asset.bond / 4);
    await s.stock(s.world, fuel, 5_000);
    // Lowering one's own rate must not lower one's own bond.
    await s.rate('fuel_cells', { [fuel]: 0.001 });
    const terms: FuelTerms = (await read(host, `/bodies/${s.world}/fuel-rates`)).json();
    const cost = asset.bond * 0.75 * terms.proposed!.fuel_cells[fuel];
    const list = (extra = {}) => post(host, '/exchange/list', {
      marketId: s.market, bodyId: s.world, slotIndex: 0, assetId: item, kind: 'item', resource: 'ore', reserveT: 3, bond: asset.bond, ...extra,
    });
    expect((await list()).json().error).toBe('insufficient_resources');
    expect((await list(part(cost * 0.99))).json().detail.key).toBe('notices.fuelCostChanged');
    expect((await list({ fuel: { ...part(cost).fuel, cross: { maxFuelT: 0 } } })).statusCode).toBe(400);
    expect(await s.held(fuel)).toBe(5_000);
    // The screen signs a little more than it shows. The exact cost is charged.
    const result = await list(part(cost * 1.02));
    expect(result.statusCode, result.body).toBe(200);
    expect(await s.held('fuel_cells')).toBe(0);
    expect(await s.held(fuel)).toBeCloseTo(5_000 - cost, 5);
  });

  it('ratifies a charter with cells, then with fuel for the missing cells', async () => {
    const s = await new Port(pool).open(fuel, {}, 20);
    await s.building(s.world, 'faction_hq');
    await s.stock(s.world, 'fuel_cells', CHARTER_CELLS - 100);
    const group = randomUUID(), tag = randomUUID().slice(0, 4).toUpperCase();
    const { rows: founders } = await pool.query(
      `INSERT INTO players(email,password_hash,display_name,politics)
         SELECT gen_random_uuid()||'@test.local','x','Founder','civic' FROM generate_series(2,$1) RETURNING id`, [CHARTER_FOUNDERS]);
    await pool.query(
      `INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter) VALUES($1,$2,$3,$4,$5,'dawn','')`,
      [group, host.id, s.world, 'League ' + group.slice(0, 8), tag]);
    await pool.query("INSERT INTO faction_members(faction_id,player_id,role) SELECT $1,unnest($2::uuid[]),'founder'",
      [group, [host.id, ...founders.map((r) => r.id)]]);
    try {
      const ratify = (extra = {}) => order(host, { kind: 'faction', id: group, action: 'ratify', ...extra });
      const terms: FuelTerms = (await read(host, `/bodies/${s.world}/fuel-rates`)).json();
      const cost = 100 * terms.proposed!.fuel_cells[fuel];
      await s.stock(s.world, fuel, cost + 7);
      const seat = (await read(host, '/diplomacy/assembly')).json().seats.find((x: { id: string }) => x.id === s.world);
      expect(seat).toMatchObject({ cells: CHARTER_CELLS - 100, fuel: { [fuel]: cost + 7 } });
      expect((await ratify()).json().error).toBe('insufficient_resources');
      expect((await ratify(part(cost * 0.9))).statusCode).toBe(409);
      expect(await s.held('fuel_cells')).toBe(CHARTER_CELLS - 100);
      expect((await ratify({ fuel: { ...part(cost).fuel, cross: { reserveU: 1 } } })).statusCode).toBe(400);
      const result = await ratify(part(cost));
      expect(result.statusCode, result.body).toBe(200);
      expect(await s.held('fuel_cells')).toBe(0);
      expect(await s.held(fuel)).toBeCloseTo(7, 5);
      expect((await s.row('SELECT minted_at FROM factions WHERE id=$1', [group]))!.minted_at).toBeTruthy();
    } finally {
      await pool.query('DELETE FROM factions WHERE id=$1', [group]);
    }
  });
});

describe('what a signature protects', () => {
  it('takes nothing without a signed type, above the signed amount or beyond what the ship has', async () => {
    const s = await new Port(pool).open('fuel_cold', { ore: 1 }, 5);
    await s.fixed();
    await s.rate('ore', { fuel_cold: 1, fuel_hot: 1 });
    const before = await s.totals();
    expect((await s.swap({})).json().message).toMatch(/cannot cover this payment/);
    expect((await s.swap({ fuel: { resource: 'fuel_cold', maxT: 2.9 } })).json().message).toMatch(/has risen/);
    expect((await s.swap({ fuel: { resource: 'fuel_hot', maxT: 3 } })).json().message).toMatch(/short of 3 T/);
    expect((await s.swap({ giveT: 7, fuel: { resource: 'fuel_cold', maxT: 6 } })).json().message).toMatch(/short of 1 T/);
    expect((await s.swap({ fuel: { resource: 'fuel_cells', maxT: 9 } })).statusCode).toBe(400);
    expect((await s.swap({ fuel: { resource: 'fuel_cold', maxT: 9, rate: 0 } })).statusCode).toBe(400);
    expect((await s.hull()).cargo).toEqual({ ore: 1 });
    near(before, await s.totals());
  });

  it('refuses a rate raised between review and signature, and charges a lower one', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 20);
    await s.fixed();
    await s.rate('ore', { fuel_cold: 1 });
    const signed = { fuel: { resource: 'fuel_cold', maxT: 4 } };
    await s.rate('ore', { fuel_cold: 1.01 });
    expect((await s.swap(signed)).statusCode).toBeGreaterThanOrEqual(400);
    expect(await s.tank()).toBeCloseTo(20, 9);
    await s.rate('ore', { fuel_cold: 0.5 });
    expect((await s.swap(signed)).json()).toMatchObject({ paidFuel: { resource: 'fuel_cold', tons: 2 } });
  });

  it('never lets a fuel buy itself', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 20);
    await s.stock(s.world, 'fuel_cold', 100);
    await s.fixed(0, 'ore', 'fuel_cold', 5);
    await s.rate('ore', { fuel_cold: 0.1 });
    const result = await s.swap({ fuel: { resource: 'fuel_cold', maxT: 9 }, expected: { give: 'ore', get: 'fuel_cold', minimumT: 1 } });
    expect(result.json().message).toMatch(/another type/);
    expect(await s.tank()).toBeCloseTo(20, 9);
  });

  it('refuses a pool when the world cannot put the asked good in it', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 20);
    await s.pool2(0, 'ore', 'carbon');
    await s.stock(s.world, 'ore', 3);
    await s.rate('ore', { fuel_cold: 1 });
    const before = await s.totals();
    const result = await s.swap({ action: 'amm', give: 'ore', fuel: { resource: 'fuel_cold', maxT: 999 } });
    expect(result.json().message).toMatch(/insufficient stock/);
    near(before, await s.totals());
  });

  it('lets a full depot take the fuel', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 20);
    await s.fixed();
    await s.stock(s.world, 'gold', 1_000_000);
    await s.rate('ore', { fuel_cold: 1 });
    expect((await s.swap({ fuel: { resource: 'fuel_cold', maxT: 4 } })).statusCode).toBe(200);
    expect(await s.held('fuel_cold')).toBeCloseTo(4, 9);
  });

  it('settles two payments of the same tank one after the other', async () => {
    const s = await new Port(pool).open('fuel_cold', {}, 5);
    await s.fixed();
    await s.rate('ore', { fuel_cold: 1 });
    const before = await s.totals();
    const results = await Promise.all([1, 2].map(() => s.swap({ fuel: { resource: 'fuel_cold', maxT: 4 } })));
    expect(results.map((r) => r.statusCode === 200).sort()).toEqual([false, true]);
    expect(await s.tank()).toBeCloseTo(1, 9);
    near(before, await s.totals());
  });

  it('counts the tonnes that change hands in the initial protection, and records the payment', async () => {
    const s = await new Port(pool).open('fuel_cold', { ore: 1 }, 20);
    await s.fixed(0, 'ore', 'carbon', 0.01);
    await s.rate('ore', { fuel_cold: 2 });
    const received = async () => Number((await s.row(
      "SELECT coalesce(sum((evidence->>'amount')::float),0) AS t FROM economic_observations WHERE stream='fuel_payment' AND evidence->>'world'=$1", [s.world]))!.t);
    expect(await received()).toBe(0);
    await shield(true);
    await pool.query('DELETE FROM combat_receipts WHERE player_id=ANY($1::uuid[])', [[host.id, visitor.id]]);
    const quota = await receivedToday(pool, host.id, Date.now());
    expect((await s.swap({ fuel: { resource: 'fuel_cold', maxT: 6 } })).statusCode).toBe(200);
    expect(await received()).toBe(6);
    expect(await receivedToday(pool, host.id, Date.now()) - quota).toBeCloseTo(7, 9);
    await shield(false);
  });
});

describe('an automatic purchase', () => {
  async function wake(s: Port) {
    const { dueAt } = await s.edge('auto_trade_check', { shipId: s.shipId }, false);
    const nowMs = Math.max(dueAt.getTime(), Date.now());
    const tick = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs });
    expect(tick.failed).toBe(0);
    return s.hull();
  }
  /** Highest rate that the known limit accepts for a pair of one for one. */
  async function limit(get: ResourceId) {
    const prices = podPrices(await censusTotals(pool));
    return AUTO_TRADE_MAX_COST_PER_T * prices.fuel_cold / prices[get];
  }
  const armed = async (tank: number, rate: number, cargo: Record<string, number> = {}) => {
    const s = await new Port(pool).open('fuel_cold', cargo, tank, true);
    await s.fixed(0, 'ore', 'carbon', 1);
    expect((await s.rate('ore', { fuel_cold: rate })).statusCode).toBe(200);
    await setAutoTrade(pool, visitor.id, s.shipId, [{ resource: 'carbon', belowT: 1, buyT: 1 }]);
    return s;
  };

  it('pays the missing part with the tank above its reserve', async () => {
    const rate = Math.min(4, await limit('carbon') * 0.4);
    const s = await armed(120, rate, { ore: 0.25 });
    const ship = await wake(s);
    expect(ship.cargo).toEqual({ carbon: 1 });
    expect(ship.auto_trade_refusal).toBeNull();
    expect(await s.held('fuel_cold')).toBeCloseTo(0.75 * rate, 6);
  });

  it('keeps the reserve and tells only its owner why it bought nothing', async () => {
    const s = await armed(0, 0.5);
    const c = await pool.connect();
    const reserve = await restingReserve(c, await s.hull(), Date.now()).finally(() => c.release());
    expect(reserve).toBeGreaterThan(0);
    // Below the reserve by a margin that no idling before the check can fill.
    await pool.query("UPDATE ships SET fuel=$2,fuel_as_of=now() WHERE id=$1", [s.shipId, JSON.stringify({ cold: reserve * 0.9 })]);
    const ship = await wake(s);
    expect(ship.cargo).toEqual({});
    expect(await s.held('fuel_cold')).toBe(0);
    expect(ship.auto_trade_refusal.carbon).toMatchObject({ at: expect.any(String), detail: { key: 'notices.fuelReserveKept' } });
    const mine = (await read(visitor, `/exchange?bodyId=${s.world}`)).body;
    const theirs = (await read(host, `/exchange?bodyId=${s.world}`)).body;
    expect(mine).toContain('fuelReserveKept');
    expect(theirs).not.toContain('fuelReserveKept');
  });

  it('refuses a price above the known limit, whatever the tank holds', async () => {
    const over = await limit('carbon') * 1.05;
    const s = await armed(150, over);
    const ship = await wake(s);
    expect(ship.cargo).toEqual({});
    expect(ship.auto_trade_refusal.carbon.detail.key).toBe('notices.fuelAboveLimit');
  });

  it('protects old orders and lets a reviewed order buy at a fair price under both limits', async () => {
    const { rows: [reading] } = await pool.query(`INSERT INTO census_snapshots(taken_at,totals)
      VALUES ((SELECT max(taken_at) + interval '1 day' FROM census_snapshots), $1) RETURNING id`,
    [JSON.stringify(Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, { totalT: 100 }])))]);
    try {
      const s = await armed(120, 29);
      expect((await wake(s)).auto_trade_refusal.carbon.detail.key).toBe('notices.fuelAboveLimit');
      const sign = async (fuelLimits: FuelLimits) => {
        const rule = { resource: 'carbon', belowT: 1, buyT: 1, fuelLimits } as const;
        await setAutoTrade(pool, visitor.id, s.shipId, [rule]);
        expect((await s.hull()).auto_trade).toEqual([rule]);
      };
      for (const [ship, order, key] of [
        [{}, { maxFuelT: 28 }, 'notices.fuelPriceKept'],
        [{ maxFuelT: 28 }, { maxFuelT: 50 }, 'notices.fuelPriceKept'],
        [{}, { reserveU: 92 }, 'notices.fuelReserveKept'],
        [{ reserveU: 92 }, { reserveU: 1 }, 'notices.fuelReserveKept'],
      ] as const) {
        await s.limits(ship);
        await sign(order);
        expect((await wake(s)).auto_trade_refusal.carbon.detail.key).toBe(key);
        expect(await s.held('fuel_cold')).toBe(0);
        expect((await s.hull()).cargo).toEqual({});
      }
      await s.limits({});
      await sign({});
      expect(await wake(s)).toMatchObject({ cargo: { carbon: 1 }, auto_trade_refusal: null });
      expect(await s.held('fuel_cold')).toBeCloseTo(29, 9);
    } finally {
      await pool.query('DELETE FROM census_snapshots WHERE id=$1', [reading.id]);
    }
  });

  it('tries a pair payable in the asked good before any fuel', async () => {
    const s = await armed(120, 0.1, { water: 1 });
    const prices = podPrices(await censusTotals(pool));
    await s.fixed(1, 'water', 'carbon', Math.max(1, prices.carbon / prices.water));
    const ship = await wake(s);
    expect(ship.cargo.carbon).toBeCloseTo(1, 9);
    expect(await s.row('SELECT gave_resource FROM trades WHERE body_id=$1', [s.world])).toEqual({ gave_resource: 'water' });
    expect(await s.held('fuel_cold')).toBe(0);
  });
});

describe.each(STAR_FUELS)('a manual offer signed for %s', (fuel) => {
  const signed = { resource: fuel, maxT: 1.5 };
  /** The visitor offers four ore for four carbon and holds one of them. */
  async function port(tank = 500) {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.5 }, tank);
    await s.building(s.world, 'warehouse', 1).then((id) =>
      pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [id]));
    await s.rate('ore', { [fuel]: 0.5 });
    return s;
  }
  const offer = (s: Port, extra: Record<string, unknown> = { fuel: signed }) => post(visitor, '/exchange/offer', {
    bodyId: s.world, shipId: s.shipId, give: { kind: 'resource', key: 'ore', tons: 4 },
    get: { kind: 'resource', key: 'carbon', tons: 4 }, ...extra,
  });
  const answer = (who: Account, id: string, action: string, extra: Record<string, unknown> = {}, revision = 0) =>
    post(who, '/exchange/answer', { id, revision, action, ...extra });
  const shown = async (who: Account, s: Port, id: string) => (await read(who, `/exchange?bodyId=${s.world}`))
    .json().proposals.find((p: { id: string }) => p.id === id);
  async function reserveOf(s: Port) {
    const c = await pool.connect();
    return restingReserve(c, await s.hull(), Date.now()).finally(() => c.release());
  }
  const fill = async (s: Port, units: number) => pool.query('UPDATE ships SET fuel=$2,fuel_as_of=now() WHERE id=$1',
    [s.shipId, JSON.stringify({ [engine(fuel)]: units })]);

  it('keeps the rate of its signature and debits the good then the fuel when the owner accepts', async () => {
    const s = await port();
    const before = await s.totals();
    const sent = await offer(s);
    expect(sent.statusCode, sent.body).toBe(200);
    const id = sent.json().id as string;
    // Nothing is held in custody.
    near(before, await s.totals());
    expect((await s.hull()).cargo).toEqual({ ore: 1, [fuel]: 0.5 });
    const theirs = await shown(host, s, id);
    expect(theirs.fuel).toEqual({ resource: fuel, rate: 0.5 });
    expect((await shown(visitor, s, id)).fuel).toEqual({ resource: fuel, rate: 0.5, maxT: 1.5 });
    // A change of rate never touches an order already signed.
    await s.rate('ore', { [fuel]: 2 });
    const done = await answer(host, id, 'accept');
    expect(done.statusCode, done.body).toBe(200);
    const ship = await s.hull();
    expect(ship.cargo).toEqual({ carbon: 4 });
    expect(await s.tank()).toBeCloseTo(499, 9);
    expect(await s.held(fuel)).toBeCloseTo(1.5, 9);
    expect(await s.held('ore')).toBeCloseTo(501, 6);
    near(before, await s.totals());
    for (const who of [host, visitor]) {
      expect((await shown(who, s, id)).paid).toEqual({ ore: 1, [fuel]: 1.5 });
    }
    // The same event again moves nothing.
    expect((await answer(host, id, 'accept')).statusCode).toBeGreaterThanOrEqual(400);
    near(before, await s.totals());
    expect(await s.tank()).toBeCloseTo(499, 9);
  });

  it('refuses a signature that the reserve, the signed most or the direct request does not allow', async () => {
    const s = await port();
    // The tank holds the missing tonne only if the reserve is spent.
    await fill(s, await reserveOf(s) + 1 - 0.3);
    expect(await reserveOf(s)).toBeGreaterThan(0.3);
    const kept = await offer(s);
    expect(kept.statusCode).toBeGreaterThanOrEqual(400);
    expect(kept.json().detail.key).toBe('notices.fuelReserveKept');
    await fill(s, 500);
    expect((await offer(s, { fuel: { resource: fuel, maxT: 1.4 } })).json().detail.key).toBe('notices.fuelCostChanged');
    expect((await offer(s, { fuel: { resource: 'carbon', maxT: 2 } })).statusCode).toBe(400);
    expect((await offer(s, {
      fuel: signed, get: { kind: 'resource', key: fuel, tons: 1 },
    })).json().detail.key).toBe('notices.fuelBuysItself');
    await pool.query("UPDATE ships SET item_cargo='[\"claim_rig\"]' WHERE id=$1", [s.shipId]);
    expect((await offer(s, { fuel: signed, give: { kind: 'item', key: 'claim_rig' } })).statusCode)
      .toBeGreaterThanOrEqual(400);
    expect(await s.count('SELECT 1 FROM manual_offers WHERE body_id=$1', [s.world])).toBe(0);
    // Without a signature the old proposal stands, and nobody signs it afterwards.
    const plain = (await offer(s, {})).json().id as string;
    expect((await answer(host, plain, 'accept', { fuel: signed })).statusCode).toBeGreaterThanOrEqual(400);
    expect((await answer(visitor, plain, 'accept', { fuel: signed })).statusCode).toBeGreaterThanOrEqual(400);
    expect((await answer(host, plain, 'accept')).statusCode).toBeGreaterThanOrEqual(400);
    expect((await s.hull()).cargo).toEqual({ ore: 1, [fuel]: 0.5 });
  });

  it('never signs an exception for later, and checks changed limits without telling the port', async () => {
    const s = await port();
    await s.limits({ maxFuelT: 0 });
    expect((await offer(s)).json().detail.key).toBe('notices.fuelPriceKept');
    expect((await offer(s, { fuel: { ...signed, cross: { maxFuelT: 0 } } })).statusCode).toBe(400);
    await s.limits({});
    const id = (await offer(s)).json().id;
    const before = await s.totals();
    for (const limits of [{ reserveU: 500 }, { maxFuelT: 0.4 }]) {
      await s.limits(limits);
      const refused = await answer(host, id, 'accept');
      expect(refused.json().detail.key).toBe('notices.signedFuelShort');
      expect(refused.body).not.toMatch(/fuelPriceKept|fuelReserveKept|reserveU|maxFuelT/);
      expect((await shown(host, s, id)).status).toBe('open');
      near(before, await s.totals());
      expect(await s.tank()).toBe(500);
    }
    await s.limits({});
    expect((await answer(host, id, 'accept')).statusCode).toBe(200);
  });

  it('leaves the offer open and tells the owner nothing when the ship can no longer pay', async () => {
    const s = await port();
    const id = (await offer(s)).json().id as string;
    await fill(s, await reserveOf(s) + 0.5);
    const before = await s.totals();
    const refused = await answer(host, id, 'accept');
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(refused.json().detail).toMatchObject({ key: 'notices.signedFuelShort' });
    expect(refused.json().message).not.toMatch(/\d/);
    near(before, await s.totals());
    expect((await shown(host, s, id)).status).toBe('open');
    expect((await answer(visitor, id, 'cancel')).statusCode).toBe(200);
    near(before, await s.totals());
  });

  it('voids the signature on a counter: the proposer signs again at the rate of that moment', async () => {
    const s = await port();
    const id = (await offer(s)).json().id as string;
    const countered = await answer(host, id, 'counter', { getTons: 3 });
    expect(countered.statusCode, countered.body).toBe(200);
    expect((await shown(visitor, s, id)).fuel).toBeUndefined();
    expect((await answer(visitor, id, 'accept', {}, 1)).statusCode).toBeGreaterThanOrEqual(400);
    await s.rate('ore', { [fuel]: 2 });
    const stale = await answer(visitor, id, 'accept', { fuel: signed }, 1);
    expect(stale.json().detail.key).toBe('notices.fuelCostChanged');
    // Attended: the captain may spend the reserve that an absence would keep.
    await fill(s, 5.5);
    const current = { resource: fuel, maxT: 6 };
    const refused = await answer(visitor, id, 'accept', { fuel: current }, 1);
    expect(refused.json().detail.key).toBe('notices.fuelReserveKept');
    const cross = { reserveU: (await s.guard()).byLoadU[3]! };
    const done = await answer(visitor, id, 'accept', { fuel: { ...current, cross } }, 1);
    expect(done.statusCode, done.body).toBe(200);
    expect((await s.hull()).cargo).toEqual({ carbon: 3 });
    expect(await s.tank()).toBeCloseTo(0, 9);
    expect(await s.held(fuel)).toBeCloseTo(6, 9);
  });
});

describe.each(STAR_FUELS)('sealed bids funded in %s', (fuel) => {
  let rival: Account;
  beforeAll(async () => {
    rival = await account('Rival Captain', 'industrialist');
    await shield(false);
  });
  /** A sealed sale of one rig for ore, opened while one tonne of ore is worth half a tonne of fuel. */
  async function sale() {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.5 }, 500);
    const other = await s.shipFor(fuel, {}, 500, false, rival.id);
    const store = await s.building(s.world, 'warehouse');
    await pool.query("UPDATE buildings SET config=config||'{\"visibility\":\"public\"}' WHERE id=$1", [store]);
    await s.stock(s.world, 'fuel_cells', 500);
    await s.rate('ore', { [fuel]: 0.5 });
    const item = (await s.row("INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,'claim_rig',$2) RETURNING id",
      [s.world, store]))!.id;
    const asset = (await read(host, `/exchange?bodyId=${s.world}`)).json().selected.assets
      .find((a: { id: string }) => a.id === item);
    const listed = await post(host, '/exchange/list', {
      marketId: s.market, bodyId: s.world, slotIndex: 0, assetId: item, kind: 'item', resource: 'ore', reserveT: 3,
      bond: asset.bond, hours: AUCTION_HOURS[0],
    });
    expect(listed.statusCode, listed.body).toBe(200);
    const id = listed.json().id as string;
    const bid = (amountT: number, maxT?: number, who = visitor, ship = s.shipId) => post(who, '/exchange/purchase', {
      listingId: id, shipId: ship, action: 'bid', amountT, ...(maxT !== undefined && { fuel: { resource: fuel, maxT } }),
    });
    const close = async () => {
      const event = await s.row("SELECT * FROM events WHERE kind='exchange_close' AND payload->>'listingId'=$1", [id]);
      await exchangeTransaction(pool, (c) => onExchangeClose(c, {
        id: String(event!.id), dueAt: event!.due_at, kind: 'exchange_close', payload: event!.payload,
      }));
    };
    const claims = async (who: Account) => (await pool.query(
      `SELECT reason,resource,tons FROM exchange_claims WHERE player_id=$1 AND body_id=$2 AND resource IS NOT NULL
        ORDER BY reason,resource`, [who.id, s.world])).rows.map((r) => [r.reason, r.resource, Number(r.tons)]);
    const seen = async (who: Account) => (await read(who, `/exchange?bodyId=${s.world}`)).json().selected.listings
      .find((l: { id: string }) => l.id === id);
    return { s, id, other, bid, close, claims, seen };
  }

  it('compares the signed values, at the rate of the opening, and returns every parcel as handed over', async () => {
    const { s, id, other, bid, close, claims, seen } = await sale();
    const held = await exchangeTransaction(pool, (c) => exchangeEscrowBundles(c));
    const inCustody = (bundles: typeof held, good: ResourceId) => bundles.reduce((sum, b) => sum + (b[good] ?? 0), 0);
    // A later rate changes nothing on this sale.
    await s.rate('ore', { [fuel]: 2 });
    expect((await bid(5)).statusCode).toBeGreaterThanOrEqual(400);
    expect((await bid(5, 1.9)).json().detail.key).toBe('notices.fuelCostChanged');
    await s.limits({ maxFuelT: 0.4 });
    expect((await bid(5, 2)).json().detail.key).toBe('notices.fuelPriceKept');
    expect(await s.tank()).toBe(500);
    await s.limits({ reserveU: 498.5, maxFuelT: 0.5 });
    const first = await bid(5, 2);
    expect(first.statusCode, first.body).toBe(200);
    expect((await s.hull()).cargo).toEqual({});
    expect(await s.tank()).toBeCloseTo(498.5, 9);
    expect((await bid(4, 2, rival, other)).statusCode).toBe(200);
    expect((await bid(6, 0.5)).json().detail.key).toBe('notices.fuelReserveKept');
    expect((await seen(visitor)).myBidT).toBe(5);
    expect(await s.tank()).toBe(498.5);
    await s.limits({});
    expect((await bid(6, 0.5)).statusCode).toBe(200);
    expect(await s.tank()).toBeCloseTo(498, 9);

    const mine = await seen(visitor), theirs = await seen(rival), owner = await seen(host);
    expect(mine).toMatchObject({ myBidT: 6, fuelRates: { [fuel]: 0.5 } });
    expect(mine.myDeposit).toEqual([{ resource: 'ore', tons: 1 }, { resource: fuel, tons: 2.5 }]);
    expect(theirs.myDeposit).toEqual([{ resource: fuel, tons: 2 }]);
    expect(owner.myDeposit).toBeUndefined();
    expect(owner.fuelRates).toEqual(theirs.fuelRates);
    expect(JSON.stringify(owner)).not.toContain('"tons"');
    const now = await exchangeTransaction(pool, (c) => exchangeEscrowBundles(c));
    expect(inCustody(now, fuel) - inCustody(held, fuel)).toBeCloseTo(4.5, 9);
    expect(inCustody(now, 'ore') - inCustody(held, 'ore')).toBeCloseTo(1, 9);

    await close();
    const priceT = Math.max(3, 4 * (1 + AUCTION_SECOND_PRICE_BUMP));
    const spent = (priceT - 1) * 0.5;
    expect((await s.row('SELECT winner_id,paid_t,status FROM exchange_listings WHERE id=$1', [id])))
      .toMatchObject({ winner_id: visitor.id, status: 'sold' });
    const proceeds = await claims(host);
    expect(proceeds).toEqual([['proceeds', fuel, expect.closeTo(spent, 9)], ['proceeds', 'ore', 1]]
      .sort((a, b) => String(a[1]).localeCompare(String(b[1]))));
    expect(await claims(visitor)).toEqual([['refund', fuel, expect.closeTo(2.5 - spent, 9)]]);
    expect(await claims(rival)).toEqual([['refund', fuel, 2]]);
    // A repeated event gives nothing twice.
    await close();
    expect(await claims(rival)).toEqual([['refund', fuel, 2]]);
    expect(await claims(host)).toEqual(proceeds);
  });

  it.each(['planet', 'market'])('gives back exactly what was deposited when the %s is lost', async (lost) => {
    const { s, id, bid, claims } = await sale();
    expect((await bid(5, 2)).statusCode).toBe(200);
    await exchangeTransaction(pool, (c) => lost === 'planet'
      ? voidExchangeAtPlanet(c, s.world, Date.now(), { nextOwner: rival.id })
      : voidExchangeBuilding(c, s.market, Date.now()));
    expect((await s.row('SELECT status FROM exchange_listings WHERE id=$1', [id]))!.status).toBe('void');
    const back = [['refund', 'ore', 1], ['refund', fuel, 2]].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    expect(await claims(visitor)).toEqual(back);
  });

  it('keeps the rates of the first deposit in fuel for a sale opened before they were kept', async () => {
    const { s, id, bid, seen } = await sale();
    await pool.query('UPDATE exchange_listings SET fuel_rates=NULL,port_owner_id=NULL WHERE id=$1', [id]);
    await s.rate('ore', { [fuel]: 0.25 });
    expect(await seen(visitor)).toMatchObject({ rateSource: 'port', ratePending: true, fuelRates: { [fuel]: 0.25 } });
    expect((await bid(3, 0.5)).statusCode).toBe(200);
    await s.rate('ore', { [fuel]: 2 });
    expect((await bid(5, 0.5)).statusCode).toBe(200);
    expect((await s.row('SELECT fuel_rates FROM exchange_listings WHERE id=$1', [id]))!.fuel_rates[fuel]).toBe(0.25);
  });
});

describe('a port, a seller and a buyer (O3.12)', () => {
  let seller: Account;
  beforeAll(async () => {
    seller = await account('Winch Seller', 'industrialist');
    await shield(false);
  });

  async function custody(fuel: StarFuel, sealed: boolean) {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.05 }, 500);
    const store = await s.building(s.world, 'warehouse');
    await pool.query(`UPDATE buildings SET config=config||'{"visibility":"public"}' WHERE id=$1`, [store]);
    await s.shipFor(fuel, {}, 10, false, seller.id);
    const set = await s.rate('ore', { [fuel]: 0.001 });
    expect(set.statusCode, set.body).toBe(200);
    const fair: number = set.json().proposed.ore[fuel];
    expect(fair).toBeGreaterThan(0.001);
    const item = randomUUID();
    const terms = { marketId: s.market, slotIndex: 0, resource: 'ore', reserveT: 3, bond: 1,
      hours: sealed ? AUCTION_HOURS[0] : undefined } as const;
    // The host alone controls the slot and its bond. Start with the seller's
    // separate item in custody, using the same opening as the listing order.
    const refused = await post(seller, '/exchange/list', { ...terms, bodyId: s.world, assetId: item, kind: 'item' });
    expect(refused.statusCode, refused.body).toBe(403);
    const { id, endsAt } = await exchangeTransaction(pool, (c) => recordSale(c,
      { id: s.world, owner_id: host.id }, seller.id,
      { kind: 'item', id: item, key: 'kedge_winch', name: 'Kedge winch', warehouseId: store }, terms, Date.now()));
    const order = (amountT: number, maxT: number, extra = {}) => post(visitor, '/exchange/purchase', {
      listingId: id, shipId: s.shipId, action: sealed ? 'bid' : 'buy', amountT, fuel: { resource: fuel, maxT, ...extra },
    });
    const seen = async (who: Account) => (await read(who, `/exchange?bodyId=${s.world}`)).json().selected;
    const close = async () => exchangeTransaction(pool, (c) => onExchangeClose(c, {
      id: '1', kind: 'exchange_close', dueAt: new Date(endsAt!), payload: { listingId: id },
    }));
    return { s, id, item, fair, order, seen, close };
  }

  const supplies = (ore: number, water = 100) => Object.fromEntries(ALL_RESOURCE_IDS.map(id =>
    [id, { totalT: id === 'ore' ? ore : id === 'water' ? water : 100 }]));

  it.each([1, 3600])('moves the counter, fuel and fixed sale together while keeping a sealed rate at ×%i', async speed => {
    const original = config.TIME_SCALE;
    const { rows: [reading] } = await pool.query(`INSERT INTO census_snapshots(taken_at,totals)
      VALUES ((SELECT max(taken_at) + interval '1 day' FROM census_snapshots), $1) RETURNING id`,
    [JSON.stringify(supplies(100))]);
    try {
      config.TIME_SCALE = speed;
      const { s, fair, order, seen } = await custody('fuel_hot', false);
      const sealed = await custody('fuel_hot', true);
      expect(sealed.fair).toBe(fair);
      const url = '/bodies/' + s.world;
      async function compare() {
        const expected = balancedRates(await censusTotals(pool));
        const mine: FuelTerms = (await read(host, url + '/fuel-rates')).json();
        const theirs: FuelTerms = (await read(visitor, url + '/fuel-rates')).json();
        expect(mine.proposed).toEqual(expected);
        expect(theirs).toEqual({ bodyId: s.world, rates: mine.rates });
        expect(theirs.rates.ore.fuel_hot).toBe(0.001);
        const counter = (await read(host, url + '/port-services')).json();
        const board = (await read(visitor, url + '/port-services')).json();
        expect(board.management).toBeUndefined();
        expect(board.prices.water).toEqual(counter.management.proposed.water);
        expect(board.prices.water.resource).toBe('fuel_cold');
        expect(board.prices.water.unitT).toBeCloseTo(expected.water.fuel_cold * (1 + PORT_MARGIN), 7);
        expect((await seen(visitor)).listings[0].fuelRates).toEqual(expected.ore);
        return expected;
      }
      const first = await compare();
      expect(first.ore.fuel_hot).toBe(fair);
      await pool.query('UPDATE census_snapshots SET totals=$2 WHERE id=$1', [reading.id, JSON.stringify(supplies(0, 0))]);
      const next = await compare();
      expect(next.water.fuel_cold).toBeGreaterThan(first.water.fuel_cold);
      expect(next.ore.fuel_hot).toBeGreaterThan(fair);
      expect((await sealed.seen(visitor)).listings[0].fuelRates.fuel_hot).toBe(fair);
      const bid = await sealed.order(3, 2 * fair);
      expect(bid.statusCode, bid.body).toBe(200);
      expect(bid.json().paidFuel.tons).toBeCloseTo(2 * fair, 8);
      await sealed.close();
      const before = await s.totals();
      expect((await order(3, 2 * fair)).json().detail.key).toBe('notices.fuelCostChanged');
      near(before, await s.totals());
      // Without any ore left, a missing tonne costs more than the default limit.
      expect(next.ore.fuel_hot).toBeGreaterThan(DEFAULT_FUEL_CEILING_T);
      expect((await order(3, 2 * next.ore.fuel_hot)).json().detail.key).toBe('notices.fuelPriceKept');
      near(before, await s.totals());
      const paid = await order(3, 2 * next.ore.fuel_hot, { cross: { maxFuelT: DEFAULT_FUEL_CEILING_T } });
      expect(paid.statusCode, paid.body).toBe(200);
      expect(paid.json().paidFuel.tons).toBeCloseTo(2 * next.ore.fuel_hot, 8);
      near(before, await s.totals());
    } finally {
      config.TIME_SCALE = original;
      await pool.query('DELETE FROM census_snapshots WHERE id=$1', [reading.id]);
    }
  });

  for (const fuel of STAR_FUELS) it.each([false, true])(`protects the seller in ${fuel}, sealed=%s`, async (sealed) => {
    const { s, id, item, fair, order, seen, close } = await custody(fuel, sealed);
    const before = await s.totals();
    for (const who of [seller, visitor, host]) {
      const board = await seen(who);
      expect(board.listings[0]).toMatchObject({ id, rateSource: 'fair', fuelRates: { [fuel]: fair } });
      expect(JSON.stringify(board.listings[0])).not.toMatch(/proposed|chosen|census|port_owner_id|stock/i);
      if (who !== host) expect(board.listingTerms).toBeUndefined();
      else expect(board.listingTerms).toMatchObject({ rateSource: 'port', fuelRates: { ore: { [fuel]: 0.001 } } });
    }
    expect((await order(3, 0.002, { rate: 0.001 })).statusCode).toBe(400);
    expect((await order(3, 0.002)).json().detail.key).toBe('notices.fuelCostChanged');
    near(before, await s.totals());
    expect(await s.count('SELECT 1 FROM exchange_bids WHERE listing_id=$1', [id])).toBe(0);
    const paid = await order(3, 2 * fair);
    expect(paid.statusCode, paid.body).toBe(200);
    expect(paid.json().paidFuel.tons).toBeCloseTo(2 * fair, 8);
    if (sealed) {
      // Neither a new census nor an edit by the host can move a signed bid.
      const revised = await s.row(`INSERT INTO census_snapshots(taken_at,totals)
        VALUES ((SELECT max(taken_at) + interval '1 day' FROM census_snapshots), $1) RETURNING id`,
        [JSON.stringify(supplies(fair < balancedRates({}).ore[fuel] ? 0 : 1e9))]);
      try {
        const next = await s.rate('ore', { [fuel]: 3 });
        expect(next.json().proposed.ore[fuel]).not.toBe(fair);
        expect((await seen(visitor)).listings[0].fuelRates[fuel]).toBe(fair);
        expect((await order(5, 0.002)).json().detail.key).toBe('notices.fuelCostChanged');
        const raised = await order(5, 2 * fair);
        expect(raised.statusCode, raised.body).toBe(200);
        expect((await seen(visitor)).listings[0].myDeposit).toEqual([
          { resource: 'ore', tons: 1 }, { resource: fuel, tons: expect.closeTo(4 * fair, 8) },
        ]);
        await close();
        await close();
      } finally {
        await pool.query('DELETE FROM census_snapshots WHERE id=$1', [revised!.id]);
      }
    }
    const claims = (await pool.query(
      'SELECT player_id,reason,resource,tons,item_id FROM exchange_claims WHERE body_id=$1', [s.world])).rows;
    expect(claims).toHaveLength(sealed ? 4 : 3);
    expect(claims).toEqual(expect.arrayContaining([
      expect.objectContaining({ player_id: seller.id, reason: 'proceeds', resource: 'ore', tons: 1 }),
      expect.objectContaining({ player_id: seller.id, reason: 'proceeds', resource: fuel, tons: expect.closeTo(2 * fair, 8) }),
      expect.objectContaining({ player_id: visitor.id, reason: 'purchase', item_id: item }),
    ]));
    if (sealed) expect(claims).toContainEqual(expect.objectContaining({
      player_id: visitor.id, reason: 'refund', resource: fuel, tons: expect.closeTo(2 * fair, 8),
    }));
    near(before, await s.totals());
  });

  it('prevents the host from buying another seller’s gear at the host’s own rate', async () => {
    const { s, id, fair } = await custody('fuel_hot', false);
    const shipId = await s.shipFor('fuel_hot', { ore: 1 }, 500, false, host.id);
    const buy = (maxT: number) => post(host, '/exchange/purchase', {
      listingId: id, shipId, action: 'buy', amountT: 3, fuel: { resource: 'fuel_hot', maxT },
    });
    const before = await s.tank(shipId);
    expect((await buy(0.002)).json().detail.key).toBe('notices.fuelCostChanged');
    expect(await s.tank(shipId)).toBeCloseTo(before, 8);
    expect((await s.hull(shipId)).cargo).toEqual({ ore: 1 });
    const paid = await buy(2 * fair);
    expect(paid.statusCode, paid.body).toBe(200);
    expect(before - await s.tank(shipId)).toBeCloseTo(2 * fair, 8);
    expect((await s.row(`SELECT tons FROM exchange_claims WHERE body_id=$1 AND player_id=$2
      AND reason='proceeds' AND resource='fuel_hot'`, [s.world, seller.id]))!.tons).toBeCloseTo(2 * fair, 8);
  });

  it('voids a consignment on transfer and returns gear and fuel to their respective owners', async () => {
    const { s, item, fair, order, close } = await custody('fuel_hot', true);
    const before = await s.totals();
    expect((await order(3, 2 * fair)).statusCode).toBe(200);
    await exchangeTransaction(pool, (c) => voidExchangeAtPlanet(c, s.world, Date.now(), { nextOwner: visitor.id }));
    await close();
    expect(await s.count('SELECT 1 FROM exchange_claims WHERE item_id=$1 AND player_id=$2', [item, seller.id])).toBe(1);
    expect(await s.count("SELECT 1 FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='refund'",
      [s.world, visitor.id])).toBe(2);
    near(before, await s.totals());
  });

  it('refuses a stale opening host even if the slot has not yet been cleared', async () => {
    const { s, order, fair } = await custody('fuel_hot', false);
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [s.world, seller.id]);
    const before = await s.totals();
    expect((await order(3, 2 * fair)).statusCode).toBe(409);
    near(before, await s.totals());
  });
});
