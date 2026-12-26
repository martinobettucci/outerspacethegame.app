/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.5–11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/SCHEMA.md §125 | docs/DAT.md §14.106 | docs/MANUAL_PLAN.md §10.106 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AUTO_TRADE_MAX_COST_PER_T, CHARTER_CELLS, CHARTER_FOUNDERS, podPrices, STAR_FUELS, type FuelTerms, type ResourceId, type StarFuel,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { collectCensus } from '../../src/observatory/census.js';
import { censusTotals, exchangeTransaction } from '../../src/services/exchangeBase.js';
import { receivedToday } from '../../src/services/combatRules.js';
import { voidExchangeAtPlanet } from '../../src/services/exchange.js';
import { restingReserve } from '../../src/services/fuelPayment.js';
import { openPod } from '../../src/services/pods.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { seedAmmPool, setInnateOffers, setMarketSlot } from '../../src/services/market.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { evalShipFuel } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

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
  server.inject({ method: 'POST', url, headers: { cookie: who.cookie }, payload });
const read = (who: Account, url: string) => server.inject({ method: 'GET', url, headers: { cookie: who.cookie } });

/** A port of the host with one ship of the visitor alongside. */
class Port extends CombatSite {
  world!: string;
  market!: string;
  ship!: string;
  async open(fuel: StarFuel, cargo: Record<string, number>, tank: number, hover = false) {
    this.world = await this.planet(host.id);
    const dock = await this.building(this.world, 'spaceport', 3);
    await this.pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [dock]);
    this.market = await this.building(this.world, 'market', 3);
    for (const [good, tons] of Object.entries({ carbon: 500, ore: 500, gold: 500, water: 500 })) await this.stock(this.world, good, tons);
    this.ship = (await this.shipFor(fuel, cargo, tank, hover));
    return this;
  }
  async shipFor(fuel: StarFuel, cargo: Record<string, number>, tank: number, hover = false) {
    const id = await this.berth(cargo, hover);
    await this.pool.query('UPDATE ships SET engine_type=$2,fuel=$3,survival=$4 WHERE id=$1',
      [id, engine(fuel), JSON.stringify({ [engine(fuel)]: tank }), JSON.stringify({ water: 60, food: 60, oxygen: 60 })]);
    return id;
  }
  berth(cargo: Record<string, number>, hover: boolean) {
    return super.ship(visitor.id, 'Heron', {
      category: 'cargo', size: 'm', crew: 3, cargo, ...(hover ? { hover: this.world } : { dock: this.world }),
    });
  }
  rate(resource: string, rates: Partial<Record<StarFuel, number | null>>, who = host) {
    return post(who, `/bodies/${this.world}/fuel-rates`, { resource, rates });
  }
  hull(id = this.ship) { return this.row('SELECT * FROM ships WHERE id=$1', [id]).then((r) => r!); }
  async tank(id = this.ship) { return evalShipFuel(await this.hull(id), Date.now()).units; }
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
  swap(body: Record<string, unknown>, id = this.ship) {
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
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL WHERE id=$1", [s.ship]);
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

describe.each(STAR_FUELS)('paid by hand in %s', (fuel) => {
  const fuelPart = (maxT: number) => ({ fuel: { resource: fuel, maxT } });

  it('completes a fixed pair from the hold, then from the tank, and keeps every tonne', async () => {
    const s = await new Port(pool).open(fuel, { ore: 1, [fuel]: 0.5 }, 20);
    await s.fixed();
    await s.rate('ore', { [fuel]: 0.5 });
    const before = await s.totals();
    const result = await s.swap(fuelPart(1.5));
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
      const result = await s.swap({ ...order, expected: { give: 'ore', get, minimumT: 0.001 }, ...(pay === 'fuel' && fuelPart(8)) });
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
    const result = await post(visitor, '/exchange/supply', {
      bodyId: s.world, shipId: s.ship, offerIndex: 0, buyT: 2,
      expected: { sell: 'water', want: 'ore', maxT: 4 }, ...fuelPart(1.5),
    });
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
    const cross = (extra: Record<string, unknown>) => post(visitor, `/ships/${s.ship}/traverse`, { gateId: gate, ...extra });
    expect((await cross({})).json().message).toMatch(/Not enough cargo for the toll/);
    expect((await cross(fuelPart(0.9))).json().message).toMatch(/has risen/);
    near(before, await s.totals());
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
    const before = await s.totals();
    const buy = (extra: Record<string, unknown>) =>
      post(visitor, '/exchange/purchase', { listingId: listing.json().id, shipId: s.ship, action: 'buy', amountT: 3, ...extra });
    expect((await buy({})).json().message).toMatch(/cannot cover/);
    const result = await buy(fuelPart(1));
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
      id: s.ship, held: 1, cargo: { ore: 1, [fuel]: 0.5 }, fuelType: engine(fuel), fuel: { [engine(fuel)]: 20 } })]);
    expect((await offer(host)).ships ?? []).toEqual([]);
    const before = await s.totals();
    const buy = (extra = {}) => order(visitor, { kind: 'settle', id, action: 'buy', shipId: s.ship, ...extra });
    expect((await buy()).json().error).toBe('insufficient_resources');
    expect((await buy(part(1.4))).statusCode).toBe(409);
    near(before, await s.totals());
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
    const { dueAt } = await s.edge('auto_trade_check', { shipId: s.ship }, false);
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
    await setAutoTrade(pool, visitor.id, s.ship, [{ resource: 'carbon', belowT: 1, buyT: 1 }]);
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
    await pool.query("UPDATE ships SET fuel=$2,fuel_as_of=now() WHERE id=$1", [s.ship, JSON.stringify({ cold: reserve * 0.9 })]);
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
