/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/COMBAT.md §4 | docs/VEHICLE_FREIGHT.md | docs/SCHEMA.md §121 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** Every rule is asked over HTTP with the cookie of the person concerned. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CLIMATE_CRYSTAL, COLONIZER_ITEM_KEY, CRUSADER, crusaderVehicleCapacity, GAME_DAY_SECONDS, GEAR, PLAN_DESIGNS,
  planStockKey, PROBE, probeBuildCost, resolveCost, unitBuildCost, unitStats, type FreightDeck,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { closeAboard } from '../../src/services/workOrders.js';
import type { ShipView } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull } from './helpers.js';

const dayMs = GAME_DAY_SECONDS * 1000 / config.TIME_SCALE;
let pool: pg.Pool;
let app: FastifyInstance;
let captain: Person;
let stranger: Person;

interface Person { id: string; cookie: string }
async function join(displayName: string): Promise<Person> {
  const email = `${randomUUID()}@test.local`;
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName, email, password: 'testing-new-account-321', politics: 'industrialist' } });
  expect(reply.statusCode, reply.body).toBe(201);
  const header = reply.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  const { rows: [row] } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  return { id: row.id, cookie };
}

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  captain = await join('Aurora');
  stranger = await join('Mistral');
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function post(who: Person | null, url: string, payload: object = {}) {
  const reply = await app.inject({ method: 'POST', url, headers: who ? { cookie: who.cookie } : {}, payload });
  return { status: reply.statusCode, body: reply.json() };
}
const refusal = (status: number, notice: { en: string }) => ({ status, body: { message: notice.en } });

const stores = { ore: 400, silicon: 300, steel_l: 300, fuel_cold: 60, food_1: 10, water: 10, oxygen: 10 };
async function ark(stock: Record<string, number> = stores, status = 'idle', owner = captain) {
  const s = new CombatSite(pool);
  const id = await s.ship(owner.id, 'Ark', { size: 'l', status });
  await pool.query(
    `UPDATE ships SET crusader_infra=$2,crusader_stock=$3,crusader_pop='{"children":5,"actives":50,"seniors":5}'
       WHERE id=$1`, [id, CRUSADER.infra, stock]);
  const read = async () => (await s.row('SELECT * FROM ships WHERE id=$1', [id]))!;
  const view = async (who = captain): Promise<ShipView | undefined> => {
    const reply = await app.inject({ method: 'GET', url: '/fleet', headers: { cookie: who.cookie } });
    expect(reply.statusCode, reply.body).toBe(200);
    return reply.json().ships.find((x: ShipView) => x.id === id);
  };
  /** Run the actual alarm of the head, which verifies the paid quantity. */
  const finish = async (delivery: 'unit_built' | 'item_fabricated') => {
    await s.edge(delivery, { shipId: id });
  };
  return { s, id, read, view, finish };
}

/** A medium cargo hull moored to the flying docks. */
async function guest(at: Awaited<ReturnType<typeof ark>>, size: 's' | 'm' | 'l' = 'm') {
  const hull = await at.s.ship(captain.id, 'Barque', { category: 'cargo', size });
  await staffTestHull(pool, hull);
  await pool.query("UPDATE ships SET status='docked',follow_ship_id=$2 WHERE id=$1", [hull, at.id]);
  const deck = async (): Promise<FreightDeck> => {
    const reply = await app.inject({ method: 'GET', url: `/ships/${hull}/vehicles`, headers: { cookie: captain.cookie } });
    expect(reply.statusCode, reply.body).toBe(200);
    return reply.json();
  };
  const move = (vehicleId: string, direction: 'load' | 'unload', kind = 'unit', who = captain, port: object = { carrierId: at.id }) =>
    post(who, `/ships/${hull}/vehicle-freight`, { ...port, vehicleId, kind, direction });
  return { hull, deck, move };
}

async function stored(at: Awaited<ReturnType<typeof ark>>, key: string, level: number, n = 1): Promise<string[]> {
  const { rows } = await pool.query(
    `INSERT INTO ground_units(ship_id,owner_id,unit_key,level,hp)
       SELECT $1,$2,$3,$4,20 FROM generate_series(1,$5::int) RETURNING id`, [at.id, captain.id, key, level, n]);
  return rows.map(r => r.id);
}

describe('probes aboard a Crusader', () => {
  it('builds each level from the shipboard stores and leaves the probe beside the ship', async () => {
    const at = await ark();
    let stock = (await at.read()).crusader_stock;
    for (const level of [1, 2, 3] as const) {
      const { status, body } = await post(captain, `/ships/${at.id}/probes`, { level });
      expect(status, JSON.stringify(body)).toBe(200);
      const probe = await at.s.row('SELECT * FROM ships WHERE id=$1', [body.probeId]);
      expect(probe).toMatchObject({
        owner_id: captain.id, hull_category: 'probe', probe_level: level, status: 'idle',
        x: at.s.x, y: at.s.y, hover_body_id: null, follow_ship_id: null, fuel: { cold: PROBE.tankU * 0.25 },
      });
      expect(probe!.fuel_rate_u_per_day).toBeLessThan(0);
      const next = (await at.read()).crusader_stock;
      for (const [key, tons] of Object.entries(probeBuildCost(level))) expect(stock[key] - next[key]).toBeCloseTo(tons);
      expect(stock.fuel_cold - next.fuel_cold).toBeCloseTo(PROBE.tankU * 0.25);
      stock = next;
    }
    // It takes no berth and does not count as an escort.
    expect((await at.view())!.crusader!.docks).toEqual({ s: 0, m: 0, l: 0 });
  });

  it('stops at the daily limit of one level 3 pad, even for simultaneous requests, and reopens a day later', async () => {
    const at = await ark({ ...stores, fuel_cold: 200 });
    const limit = PROBE.startsPerDay.crusader;
    const before = Date.now();
    const answers = await Promise.all(Array.from({ length: limit + 2 },
      () => post(captain, `/ships/${at.id}/probes`, { level: 1 })));
    expect(answers.filter(a => a.status === 200)).toHaveLength(limit);
    for (const late of answers.filter(a => a.status !== 200)) {
      expect(late).toMatchObject(refusal(409, notices.dailyProbeSlotsSpent));
    }
    const quota = (await at.view())!.crusader!.probes;
    expect(quota).toMatchObject({ built: limit, capacity: limit, maxLevel: 3 });
    expect(+new Date(quota.nextAt!)).toBeGreaterThanOrEqual(before + dayMs - 1);
    const spent = (await at.read()).crusader_stock;
    expect(spent.ore).toBeCloseTo(stores.ore - limit * PROBE.buildCost.ore!);
    // One receipt leaves the rolling day: one probe more, not five.
    await pool.query(
      `UPDATE probe_builds SET built_at=$2 WHERE probe_id=(SELECT probe_id FROM probe_builds WHERE ship_id=$1
         ORDER BY built_at,probe_id LIMIT 1)`, [at.id, new Date(Date.now() - dayMs - 1)]);
    expect((await post(captain, `/ships/${at.id}/probes`, { level: 1 })).status).toBe(200);
    expect(await post(captain, `/ships/${at.id}/probes`, { level: 1 }))
      .toMatchObject(refusal(409, notices.dailyProbeSlotsSpent));
    // Another ship has its own day.
    const second = await ark();
    expect((await post(captain, `/ships/${second.id}/probes`)).body).toMatchObject({ level: 3 });
  });

  it('refuses a stranger, a visitor, a smaller hull, a moving ship and unpaid probes', async () => {
    const at = await ark();
    const url = `/ships/${at.id}/probes`;
    expect((await post(null, url)).status).toBe(401);
    expect(await post(stranger, url)).toMatchObject(refusal(403, notices.doNotCommandShip));
    expect((await post(captain, url, { level: 4 })).status).toBe(400);
    expect((await post(captain, '/ships/not-a-ship/probes')).status).toBe(400);
    expect(await post(captain, `/ships/${randomUUID()}/probes`)).toMatchObject(refusal(404, notices.shipNotFound));
    const small = await at.s.ship(captain.id, 'Lark', { size: 'm' });
    expect(await post(captain, `/ships/${small}/probes`)).toMatchObject(refusal(409, notices.crusaderBuildProbesAboard));
    await pool.query("UPDATE ships SET status='transit' WHERE id=$1", [at.id]);
    expect(await post(captain, url)).toMatchObject(refusal(409, notices.waitFlyingColonyStop));
    const bare = await ark({ ore: 14, silicon: 300, fuel_cold: 60 });
    expect(await post(captain, `/ships/${bare.id}/probes`, { level: 1 }))
      .toMatchObject(refusal(409, notices.missingFuelResource('ore')));
    const dry = await ark({ ore: 100, silicon: 100 });
    expect(await post(captain, `/ships/${dry.id}/probes`, { level: 1 }))
      .toMatchObject(refusal(409, notices.probeNeedsFuelAboard));
    // Nothing was taken or built by the refused orders.
    expect((await bare.read()).crusader_stock).toEqual({ ore: 14, silicon: 300, fuel_cold: 60 });
    expect((await dry.read()).crusader_stock).toEqual({ ore: 100, silicon: 100 });
    for (const x of [at, bare, dry]) {
      expect(await at.s.count('SELECT 1 FROM probe_builds WHERE ship_id=$1', [x.id])).toBe(0);
    }
  });

  it('completes a short tank with the other fuels aboard', async () => {
    const at = await ark({ ore: 100, silicon: 100, fuel_cold: 7.5, fuel_gas: 40 });
    const { body } = await post(captain, `/ships/${at.id}/probes`, { level: 1 });
    expect((await at.s.row('SELECT fuel FROM ships WHERE id=$1', [body.probeId]))!.fuel).toEqual({ cold: 7.5, gas: 10 });
    expect((await at.read()).crusader_stock).toEqual({ ore: 85, silicon: 90, fuel_gas: 30 });
  });

  it('asks for the whole birth load before spending anything', async () => {
    const load = PROBE.tankU * 0.25;
    const short = { ore: 100, silicon: 100, fuel_cold: 7.5, fuel_gas: load - 7.5 - 0.1 };
    const at = await ark(short);
    expect(await post(captain, `/ships/${at.id}/probes`, { level: 1 }))
      .toMatchObject(refusal(409, notices.probeNeedsFuelAboard));
    expect((await at.read()).crusader_stock).toEqual(short);
    expect((await at.view())!.crusader!.probes.built).toBe(0);
    expect(await at.s.count('SELECT 1 FROM probe_builds WHERE ship_id=$1', [at.id])).toBe(0);

    const exact = await ark({ ore: 100, silicon: 100, fuel_cold: load });
    const { status, body } = await post(captain, `/ships/${exact.id}/probes`, { level: 1 });
    expect(status, JSON.stringify(body)).toBe(200);
    expect((await exact.s.row('SELECT fuel FROM ships WHERE id=$1', [body.probeId]))!.fuel).toEqual({ cold: load });
    expect((await exact.read()).crusader_stock).toEqual({ ore: 85, silicon: 90 });
  });
});

describe('printed plans aboard a Crusader', () => {
  it('prints a plan along the work, keeps it with the articles and still refuses the colonizer', async () => {
    const plan = PLAN_DESIGNS.map(design => planStockKey(design)).find(key => 'crystal_any' in GEAR[key]!.fabricationCost)!;
    const cost = resolveCost(GEAR[plan]!.fabricationCost, CRUSADER.climate);
    expect(cost).toHaveProperty(CLIMATE_CRYSTAL[CRUSADER.climate]);
    const at = await ark(Object.fromEntries(Object.entries(cost).map(([key, tons]) => [key, tons! + 5])));
    const url = `/ships/${at.id}/fabricate`;
    expect(await post(stranger, url, { itemKey: plan })).toMatchObject(refusal(403, notices.doNotCommandShip));
    expect((await post(captain, url, { itemKey: plan })).status).toBe(200);
    expect((await at.view())!.crusader!.orders).toMatchObject([{ kind: 'item', name: plan, status: 'running' }]);
    // Between two settlements the bench advances with the account of the same order.
    await new Promise((later) => setTimeout(later, 25));
    const { crusader, aboard } = (await at.view())!;
    expect(crusader!.orders[0]!.stepsDone).toBeGreaterThanOrEqual(20);
    expect(crusader!.orders[0]).toMatchObject({ id: aboard!.works[0]!.id, stepsDone: aboard!.works[0]!.doneMs });
    await at.finish('item_fabricated');
    const after = await at.read();
    expect(after.crusader_items).toEqual({ [plan]: 1 });
    for (const key of Object.keys(cost)) expect(after.crusader_stock[key]).toBeCloseTo(5);
    expect(await post(captain, url, { itemKey: COLONIZER_ITEM_KEY }))
      .toMatchObject(refusal(409, notices.colonizersAreBuiltPlanetarySpaceport));
    expect(await post(captain, `/ships/${at.id}/build-ship`, { category: 'combat', size: 'l', name: 'Second Ark' }))
      .toMatchObject(refusal(409, notices.buildCrusaderPlanetaryShipyardResidents));
  });

  it('accepts every plan of the catalogue and refuses one when the article storage is full', async () => {
    const at = await ark();
    for (const design of PLAN_DESIGNS) {
      const { status, body } = await post(captain, `/ships/${at.id}/fabricate`, { itemKey: planStockKey(design) });
      expect(status, design + JSON.stringify(body)).toBe(200);
    }
    expect(await at.s.count('SELECT 1 FROM works WHERE ship_id=$1 AND closed_at IS NULL', [at.id])).toBe(PLAN_DESIGNS.length);
    await pool.query("UPDATE ships SET crusader_items='{\"cargo_netting\":450}' WHERE id=$1", [at.id]);
    const { status, body } = await post(captain, `/ships/${at.id}/fabricate`, { itemKey: planStockKey(PLAN_DESIGNS[0]!) });
    expect(status).toBe(409);
    expect(body.message).toMatch(/storage is full/);
  });
});

describe('ground vehicles aboard a Crusader', () => {
  it('builds a vehicle along the work into the warehouses of the ship and tells its captain', async () => {
    const at = await ark();
    const { status, body } = await post(captain, `/ships/${at.id}/units`, { unit: 'tank_ground', level: 3 });
    expect(status, JSON.stringify(body)).toBe(200);
    const steel = unitBuildCost('tank_ground', 3).steel_l!;
    expect(body.cost).toEqual({ steel_l: steel });
    let crusader = (await at.view())!.crusader!;
    expect(crusader.orders).toMatchObject([{ kind: 'unit', name: 'tank_ground', level: 3 }]);
    // The reading already counts the instants since the order.
    expect(crusader.orders[0]!.stepsDone).toBeLessThan(crusader.orders[0]!.stepsTotal);
    expect(crusader).toMatchObject({ vehicles: [], vehiclePlaces: { s: 0, m: 1, l: 0 } });
    await at.finish('unit_built');
    crusader = (await at.view())!.crusader!;
    expect(crusader).toMatchObject({
      orders: [], vehicles: [{ key: 'tank_ground', level: 3, count: 1 }], vehiclePlaces: { s: 0, m: 1, l: 0 },
    });
    const ship = await at.read();
    expect(ship.crusader_stock.steel_l).toBeCloseTo(stores.steel_l - steel);
    expect(ship.vehicle_containers).toBe(0);
    expect(await at.s.row('SELECT * FROM ground_units WHERE ship_id=$1', [at.id])).toMatchObject({
      owner_id: captain.id, status: 'stored', body_id: null, warehouse_id: null, hp: unitStats('tank_ground', 3).hp,
    });
    expect(await at.s.count(
      "SELECT 1 FROM combat_reports WHERE player_id=$1 AND title='Reserve ready · Ark'", [captain.id])).toBe(1);
  });

  it('waits for missing steel, then ends when the ship is lost to its captain', async () => {
    const at = await ark({ steel_l: 0 });
    await post(captain, `/ships/${at.id}/units`, { unit: 'cannon', level: 1 });
    const order = await at.s.row('SELECT state,due_at FROM works WHERE ship_id=$1 AND closed_at IS NULL', [at.id]);
    expect(order).toEqual({ state: 'waiting', due_at: null });
    expect((await at.view())!.crusader!.orders[0]!.status).toBe('starved');
    await pool.query('INSERT INTO events(kind,due_at,payload) VALUES($1,now()+interval \'1 day\',$2)',
      ['unit_built', { shipId: at.id, playerId: captain.id, unitKey: 'cannon', level: 1, size: 'l' }]);
    await combatTransaction(pool, c => closeAboard(c, at.id));
    expect(await at.s.count('SELECT 1 FROM works WHERE ship_id=$1 AND closed_at IS NULL', [at.id])).toBe(0);
    expect(await at.s.count(
      "SELECT 1 FROM events WHERE kind='unit_built' AND processed_at IS NULL AND payload->>'shipId'=$1", [at.id])).toBe(0);
  });

  it('keeps a separate number of places for each size and counts vehicles on order', async () => {
    const at = await ark();
    const places = crusaderVehicleCapacity();
    await stored(at, 'tank_combined', 1, places.l - 1);
    const url = `/ships/${at.id}/units`;
    const [a, b] = await Promise.all([1, 2].map(() => post(captain, url, { unit: 'cannon', level: 1 })));
    expect([a!.status, b!.status].sort()).toEqual([200, 409]);
    expect([a!, b!].find(x => x.status === 409)).toMatchObject(refusal(409, notices.carrierVehiclesFull('L', places.l)));
    expect((await post(captain, url, { unit: 'turret_light', level: 1 })).status).toBe(200);
  });

  it('refuses a stranger, a visitor, a smaller hull and an unknown variant', async () => {
    const at = await ark();
    const url = `/ships/${at.id}/units`;
    const order = { unit: 'turret_light', level: 1 };
    expect((await post(null, url, order)).status).toBe(401);
    expect(await post(stranger, url, order)).toMatchObject(refusal(403, notices.doNotCommandShip));
    const small = await at.s.ship(captain.id, 'Lark', { size: 'm' });
    expect(await post(captain, `/ships/${small}/units`, order)).toMatchObject(refusal(409, notices.crusaderBuildVehiclesAboard));
    for (const wrong of [{ unit: 'death_star', level: 1 }, { unit: 'turret_light', level: 3 }, { unit: 'toString', level: 1 }]) {
      expect(await post(captain, url, wrong)).toMatchObject(refusal(404, notices.variantDoesNotExist));
    }
    expect((await post(captain, url, { unit: 'cannon', level: 1.5 })).status).toBe(400);
    expect(await at.s.count('SELECT 1 FROM works WHERE ship_id=$1 AND closed_at IS NULL', [at.id])).toBe(0);
  });
});

describe('vehicles between a Crusader and a moored hull', () => {
  it('loads a vehicle into the hold and takes it back', async () => {
    const at = await ark();
    const [tank] = await stored(at, 'tank_antiair', 2);
    const { hull, deck, move } = await guest(at);
    expect(await deck()).toMatchObject({
      port: { id: at.id, site: 'carrier', name: 'Ark', own: true, delivery: { unit: { m: null }, ship: { m: 'hulls' } } },
      carriers: [{ id: hull, blocked: null, used: 0 }], vehicles: [{ id: tank, carrierId: null }],
    });
    expect((await move(tank!, 'unload')).status).toBe(409);
    expect(await move(tank!, 'load')).toMatchObject({ status: 200 });
    expect((await at.s.row('SELECT vehicle_containers FROM ships WHERE id=$1', [hull]))!.vehicle_containers).toBe(2);
    expect((await deck()).vehicles).toMatchObject([{ id: tank, carrierId: hull }]);
    expect((await at.view())!.crusader).toMatchObject({ vehicles: [], vehiclePlaces: { m: 0 } });
    expect((await move(tank!, 'load')).status).toBe(409);
    expect(await move(tank!, 'unload')).toMatchObject({ status: 200 });
    expect((await at.s.row('SELECT vehicle_containers FROM ships WHERE id=$1', [hull]))!.vehicle_containers).toBe(0);
    expect((await at.read()).vehicle_containers).toBe(0);
  });

  it('refuses a full hold, a full warehouse, a moving ship, a free hull and a stranger', async () => {
    const at = await ark();
    const places = crusaderVehicleCapacity();
    const [first, second] = await stored(at, 'tank_combined', 1, places.l);
    const { hull, move } = await guest(at);
    expect(await move(first!, 'load', 'unit', stranger)).toMatchObject(refusal(403, notices.bothShipsBelong));
    expect((await move(first!, 'load', 'unit', captain, {})).status).toBe(400);
    expect((await move(first!, 'load', 'unit', captain, { carrierId: at.id, bodyId: randomUUID() })).status).toBe(400);
    expect((await move(first!, 'load')).status).toBe(200);
    expect(await move(second!, 'load')).toMatchObject(refusal(409, notices.carrierTooFewEmptyContainers));
    // The place left empty now belongs to the next vehicle on order.
    expect((await post(captain, `/ships/${at.id}/units`, { unit: 'cannon', level: 1 })).status).toBe(200);
    expect(await move(first!, 'unload')).toMatchObject(refusal(409, notices.carrierVehiclesFull('L', places.l)));
    await pool.query("UPDATE ships SET status='transit' WHERE id=$1", [at.id]);
    expect(await move(second!, 'load')).toMatchObject(refusal(409, notices.waitFlyingColonyStop));
    await pool.query("UPDATE ships SET status='idle' WHERE id=$1", [at.id]);
    await pool.query("UPDATE ships SET status='idle',follow_ship_id=NULL WHERE id=$1", [hull]);
    expect(await move(second!, 'load')).toMatchObject(refusal(409, notices.moorShipSelectedFlyingDock));
  });

  it('keeps stowed hulls in the hold and hides the warehouses from another captain', async () => {
    const at = await ark();
    const { hull, move } = await guest(at);
    const packed = await at.s.ship(captain.id, 'Lark', { category: 'civil', size: 's' });
    await pool.query("UPDATE ships SET status='cargo',freight_ship_id=$2,owner_id=NULL WHERE id=$1", [packed, hull]);
    expect(await move(packed, 'unload', 'ship')).toMatchObject(refusal(409, notices.freightHullsStayDocked));
    await stored(at, 'cannon', 2);
    expect(await at.view(stranger)).toBeUndefined();
    const probe = await app.inject({ method: 'GET', url: `/ships/${at.id}/vehicles`, headers: { cookie: stranger.cookie } });
    expect(probe.statusCode).toBe(404);
  });

  it.each([['greater', false], ['less', true]])(
    'serves two orders sent together when the guest id is %s than the Crusader id', async (_, below) => {
      const at = await ark({ ...stores, steel_l: 400 });
      await pool.query(`UPDATE ships SET crusader_items='{"cargo_netting":100}' WHERE id=$1`, [at.id]);
      const [tank] = await stored(at, 'tank_antiair', 1);
      // Ids are random: draw hulls until one falls on the wanted side.
      let drawn = await guest(at);
      while ((drawn.hull < at.id) !== below) drawn = await guest(at);
      const { hull, move } = drawn;
      const item = (direction: 'load' | 'unload') =>
        post(captain, `/ships/${hull}/item-cargo`, { itemKey: 'cargo_netting', direction });
      const gear = (order: 'install' | 'uninstall') =>
        post(captain, `/ships/${hull}/${order}`, { itemKey: 'cargo_netting' });
      const idle = async (accessories: string[]) => {
        await pool.query(
          "DELETE FROM events WHERE kind IN ('item_installed','item_uninstalled') AND payload->>'shipId'=$1", [hull]);
        await pool.query(
          'UPDATE ships SET installing_item=NULL,install_started_at=NULL,accessories=$2 WHERE id=$1',
          [hull, JSON.stringify(accessories)]);
      };
      for (let round = 0; round < 20; round++) {
        for (const direction of ['load', 'unload'] as const) {
          const answers = await Promise.all([move(tank!, direction), item(direction)]);
          expect(answers.map(a => a.status), JSON.stringify(answers)).toEqual([200, 200]);
        }
        // A refit may refuse the freight which follows it, never break it.
        for (const [direction, order] of [['load', 'install'], ['unload', 'uninstall']] as const) {
          await idle(order === 'uninstall' ? ['cargo_netting'] : []);
          const [freight, refit] = await Promise.all([move(tank!, direction), gear(order)]);
          expect(refit.status, JSON.stringify(refit.body)).toBe(200);
          expect([200, 409], JSON.stringify(freight.body)).toContain(freight.status);
        }
        await idle([]);
        await move(tank!, 'unload');
      }
    }, 60_000);

  it('gives the vehicles to a new captain and loses them with the ship', async () => {
    const at = await ark();
    await stored(at, 'cannon', 2, 2);
    await pool.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [at.id, stranger.id]);
    expect((await at.view(stranger))!.crusader!.vehicles).toEqual([{ key: 'cannon', level: 2, count: 2 }]);
    const { rows: [ship] } = await pool.query('SELECT * FROM ships WHERE id=$1', [at.id]);
    await combatTransaction(pool, c => destroyShip(c, ship, { x: at.s.x, y: at.s.y }, Date.now()));
    expect(await at.s.count('SELECT 1 FROM ground_units WHERE ship_id=$1', [at.id])).toBe(0);
    expect(await at.s.count('SELECT 1 FROM probe_builds WHERE ship_id=$1', [at.id])).toBe(0);
  });
});
