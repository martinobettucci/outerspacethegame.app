/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-57 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2/§12 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COLONIZER_ITEM_KEY, COLONY_SEED_STOCK, CRUSADER, FOOD_VALUE } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { config } from '../../src/config.js';
import { colonizeShip, transferSettlers } from '../../src/services/colonization.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { organizeFleet } from '../../src/services/formations.js';
import { readCompany } from '../../src/services/orbitCompany.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { planetDetail } from '../../src/services/planets.js';
import { fleet, landShip, moveShip } from '../../src/services/ships.js';
import { createTestPool, staffTestHull } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const load = { food_2: 12, water: 12, oxygen: 8 };

async function expedition(stock: Record<string, number> = { food_2: 50, water: 50, oxygen: 50 }) {
  const s = new CombatSite(pool), owner = await s.player('Founder'), home = await s.planet(owner);
  await s.building(home, 'spaceport', 2);
  for (const [good, tons] of Object.entries(stock)) await s.stock(home, good, tons);
  const wild = (await s.row(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,population)
       VALUES('planet','Landfall',$1,$2,$3,'m','temperate','C',8,0) RETURNING id`, [s.x + 4, s.y, randomUUID()]))!.id as string;
  const ark = async (name = 'Ark', settlers = 250) => {
    const id = await s.ship(owner, name, { category: 'civil', dock: home });
    await staffTestHull(pool, id);
    await pool.query(
      `UPDATE ships SET item_cargo=$2,settlers=$3,settlers_children=0,settlers_actives=$3,settlers_seniors=0,
         settlers_origin_body_id=$4,survival='{"food_2":20,"water":20,"oxygen":10}' WHERE id=$1`,
      [id, JSON.stringify([COLONIZER_ITEM_KEY]), settlers, home],
    );
    return id;
  };
  const opts = { nowMs: s.now, timeScale: config.TIME_SCALE };
  const read = (id: string) => s.row('SELECT * FROM ships WHERE id=$1', [id]);
  const held = async (world = home) => Object.fromEntries((await pool.query(
    "SELECT resource,amount_t FROM planet_stock WHERE body_id=$1 AND resource IN ('food_1','food_2','water','oxygen')", [world],
  )).rows.map((row) => [row.resource, Number(row.amount_t)]));
  const fly = (id: string, bodyId = wild) => moveShip(pool, owner, id, { bodyId }, opts);
  return { s, owner, home, wild, ark, opts, read, held, fly };
}

describe('the founding supplies leave with the settlers', () => {
  it('debits the departure world with the order and becomes the first stock of the colony', async () => {
    const { s, owner, wild, ark, read, held, fly } = await expedition();
    const ship = await ark();
    const flight = await fly(ship);
    expect(await held()).toMatchObject({ food_2: 38, water: 38, oxygen: 42 });
    expect((await read(ship))!.founding_supplies).toEqual(load);
    expect((await fleet(pool, owner)).find((v) => v.id === ship)?.foundingSupplies).toEqual(load);
    // They fill no container and are not freight.
    expect((await read(ship))!.cargo).toEqual({});
    await s.edge('ship_arrival', { shipId: ship });
    const { survival } = (await read(ship))!;
    await colonizeShip(pool, owner, ship, { nowMs: +flight.arrivesAt + 1, timeScale: config.TIME_SCALE });
    await s.edge('colony_established', { shipId: ship });
    const first = await held(wild);
    for (const [good, store] of [['food_2', 'food_2'], ['water', 'water'], ['oxygen', 'oxygen']] as const) {
      expect(first[good]).toBeGreaterThan(COLONY_SEED_STOCK[good]!);
      expect(first[good]).toBeLessThanOrEqual(COLONY_SEED_STOCK[good]! + survival[store] + 0.001);
    }
  });

  it('completes the meals with staple rations and refuses a short departure without taking anything', async () => {
    const { s, home, ark, read, held, fly } = await expedition({ food_1: 4, food_2: 4, water: 50, oxygen: 2 });
    const ship = await ark(), before = await held(), prior = (await read(ship))!;
    // Four tonnes of preserved food and three meals of staple rations: five are missing.
    await expect(fly(ship)).rejects.toMatchObject({
      code: 'insufficient_resources', message: expect.stringMatching(/5 T of real meals, 0 T of water, 6 T of oxygen/),
    });
    expect(await held()).toEqual(before);
    expect(await read(ship)).toMatchObject({ status: 'docked', fuel: prior.fuel, founding_supplies: null });
    await s.stock(home, 'food_1', 40);
    await s.stock(home, 'oxygen', 20);
    await fly(ship);
    expect((await read(ship))!.founding_supplies).toEqual({
      food_1: expect.closeTo(8 / FOOD_VALUE.food_1.human, 9), food_2: 4, water: 12, oxygen: 8 });
  });

  it('serves the last load to one of two simultaneous departures', async () => {
    const { ark, fly, held } = await expedition({ food_2: 18, water: 18, oxygen: 12 });
    const ships = [await ark('One'), await ark('Two')];
    const results = await Promise.allSettled(ships.map((id) => fly(id)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await held()).toMatchObject({ food_2: 6, water: 6, oxygen: 4 });
  });

  it('asks nothing of a simple passenger flight or of a move between two own worlds', async () => {
    const { s, owner, ark, read, held, fly } = await expedition({ food_2: 1, water: 1, oxygen: 1 });
    const other = await s.planet(owner, { dx: 9 });
    const few = await ark('Tour', 150), full = await ark('Move');
    await fly(few);
    await fly(full, other);
    for (const id of [few, full]) expect((await read(id))!.founding_supplies).toBeNull();
    expect(await held()).toMatchObject({ food_2: 1, water: 1, oxygen: 1 });
  });
});

describe('the supplies share the fate of the settlers', () => {
  it('loses them with the hull and never pays them back', async () => {
    const { s, wild, ark, read, held, fly } = await expedition();
    const ship = await ark();
    await fly(ship);
    const left = await held();
    const vessel = (await read(ship)) as Parameters<typeof destroyShip>[1];
    await combatTransaction(pool, (c) => destroyShip(c, vessel, s, s.now));
    expect(await read(ship)).toBeUndefined();
    expect(await held()).toEqual(left);
    expect(await held(wild)).toEqual({});
  });

  it('erases them when the last settler dies aboard', async () => {
    const { ark, read, fly } = await expedition();
    const ship = await ark();
    await fly(ship);
    await pool.query('UPDATE ships SET settlers=0,settlers_actives=0 WHERE id=$1', [ship]);
    expect((await read(ship))!.founding_supplies).toBeNull();
    await expect(pool.query('UPDATE ships SET founding_supplies=\'[]\',settlers=1 WHERE id=$1', [ship]))
      .rejects.toMatchObject({ constraint: 'founding_supplies_shape' });
  });

  it('returns them to the stock with the last settler ashore, once', async () => {
    const { s, owner, home, ark, read, held, fly } = await expedition();
    const ship = await ark();
    const out = await fly(ship);
    await s.edge('ship_arrival', { shipId: ship });
    const at = +out.arrivesAt + 1, scale = config.TIME_SCALE;
    const back = await moveShip(pool, owner, ship, { bodyId: home }, { nowMs: at, timeScale: scale });
    await s.edge('ship_arrival', { shipId: ship });
    await landShip(pool, owner, ship, { nowMs: +back.arrivesAt + 1, timeScale: scale });
    const nowMs = +back.arrivesAt + 2, aboard = (await read(ship))!.settlers as number;
    const leave = (actives: number) => transferSettlers(pool, owner, ship,
      { direction: 'disembark', children: 0, actives, seniors: 0 }, { nowMs, timeScale: scale });
    await leave(aboard - 1);
    expect((await read(ship))!.founding_supplies).toEqual(load);
    const before = await held();
    await leave(1);
    const after = await held();
    expect((await read(ship))!.founding_supplies).toBeNull();
    for (const good of ['food_2', 'water', 'oxygen'] as const) expect(after[good]! - before[good]!).toBeCloseTo(load[good], 2);
  });
});

describe('an expedition without supplies', () => {
  it('leaves with the last residents, who are never held back by a missing ton', async () => {
    for (const [stock, taken] of [[{ food_2: 13, water: 13, oxygen: 9 }, load], [{ food_2: 13, water: 13, oxygen: 7 }, null]] as const) {
      const { s, owner, home, ark, read, held, opts } = await expedition(stock);
      const ship = await ark();
      await pool.query('UPDATE bodies SET population=10,pop_children=0,pop_seniors=0 WHERE id=$1', [home]);
      await transferSettlers(pool, owner, ship,
        { children: 0, actives: 10, seniors: 0, direction: 'embark', abandon: home }, opts);
      expect((await s.row('SELECT owner_id FROM bodies WHERE id=$1', [home]))!.owner_id).toBeNull();
      expect(await read(ship)).toMatchObject({ settlers: 260, founding_supplies: taken });
      expect((await held()).oxygen).toBeCloseTo(taken ? 1 : 7, 1);
    }
  });

  it('cannot found, by direct request and with a precise reason', async () => {
    const { s, wild } = await expedition();
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        displayName: 'Settler', email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'civic',
      } });
      const raw = made.headers['set-cookie'], cookie = (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
      const owner = made.json().playerId as string;
      const ship = await s.ship(owner, 'Empty', { category: 'civil', hover: wild });
      await staffTestHull(pool, ship);
      await pool.query('UPDATE ships SET item_cargo=$2,settlers=250,settlers_actives=250 WHERE id=$1',
        [ship, JSON.stringify([COLONIZER_ITEM_KEY])]);
      const found = () => app.inject({ method: 'POST', url: `/ships/${ship}/colonize`, headers: { cookie } });
      const refused = await found();
      expect(refused.statusCode).toBeGreaterThanOrEqual(400);
      expect(refused.body).toMatch(/No founding supplies aboard/);
      expect(refused.body).toContain('food, water and oxygen');
      await pool.query('UPDATE ships SET settlers_peoples=$2 WHERE id=$1', [ship, { forged: { actives: 250 } }]);
      const coolant = await found();
      expect(coolant.statusCode).toBe(refused.statusCode);
      expect(coolant.body).toMatch(/coolant water.+standby/);
      expect(coolant.body).not.toMatch(/food|oxygen|meals/i);
      await pool.query("UPDATE ships SET settlers_peoples='{}' WHERE id=$1", [ship]);
      expect(await s.count("SELECT 1 FROM events WHERE kind='colony_established' AND payload->>'shipId'=$1", [ship])).toBe(0);
      // Nobody can declare supplies: no command writes this column.
      expect((await app.inject({ method: 'POST', url: `/ships/${ship}/colonize`, headers: { cookie },
        payload: { foundingSupplies: load } })).statusCode).toBeGreaterThanOrEqual(400);
      await pool.query('UPDATE ships SET founding_supplies=$2 WHERE id=$1', [ship, load]);
      expect((await found()).statusCode).toBeLessThan(300);
    } finally {
      await app.close();
    }
  });
});

describe('a fleet that carries an expedition', () => {
  it('splits one debit between two expeditions, the Vess served first', async () => {
    // The humans complete their meals with what the Vess leave of the cultured ones.
    const stock = { food_1: 4, food_3: 9.6 + 18, water: 100, oxygen: 100 };
    const { s, owner, home, wild, ark, read } = await expedition(stock);
    const humans = await ark('Humans'), vess = await ark('Vess');
    await pool.query('UPDATE ships SET settlers_peoples=$2 WHERE id=$1', [vess, { vess: { actives: 250 } }]);
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: [humans, vess] });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    const plan = await reviewFlight(pool, owner, draft, s.now);
    await sendExpedition(pool, owner, draft, plan.signature, s.now);
    const loads = [(await read(humans))!.founding_supplies, (await read(vess))!.founding_supplies];
    expect(loads[1].food_3).toBeCloseTo(9.6, 9);
    expect(loads[1].food_1).toBeUndefined();
    const { rows } = await pool.query('SELECT resource,amount_t FROM planet_stock WHERE body_id=$1', [home]);
    const left = Object.fromEntries(rows.map((row) => [row.resource, Number(row.amount_t)]));
    for (const [resource, tons] of Object.entries(stock)) {
      expect((loads[0][resource] ?? 0) + (loads[1][resource] ?? 0)).toBeCloseTo(tons - left[resource], 9);
    }
  });

  it('reviews the debit, refuses a short stock and pays once at launch', async () => {
    const { s, owner, home, wild, ark, read, held } = await expedition();
    const lead = await ark(), escort = await s.ship(owner, 'Shield', { category: 'cargo', dock: home });
    await staffTestHull(pool, escort);
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: [lead, escort] });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    const plan = await reviewFlight(pool, owner, draft, s.now);
    expect(plan.charges.map((charge) => [charge.id, !!charge.foundingSupplies]).sort())
      .toEqual([[lead, true], [escort, false]].sort());
    expect(await held()).toMatchObject({ food_2: 50 });
    await s.stock(home, 'oxygen', 4);
    await expect(reviewFlight(pool, owner, draft, s.now)).rejects.toThrow(/4 T of oxygen/);
    await expect(sendExpedition(pool, owner, draft, plan.signature, s.now)).rejects.toThrow(/4 T of oxygen/);
    expect((await read(lead))!.founding_supplies).toBeNull();
    await s.stock(home, 'oxygen', 50);
    await sendExpedition(pool, owner, draft, plan.signature, s.now);
    expect((await read(lead))!.founding_supplies).toEqual(load);
    expect((await read(escort))!.founding_supplies).toBeNull();
    expect(await held()).toMatchObject({ food_2: 38, water: 38, oxygen: 42 });
  });

  it('names the load of an escort that follows the Crusader, and debits what it named', async () => {
    const { s, owner, home, wild, ark, read, held } = await expedition();
    const carrier = await s.ship(owner, 'Eclipse', { size: 'l', hover: home });
    await pool.query(
      `UPDATE ships SET crusader_infra=$2, crusader_stock='{"food_1":40,"water":40,"oxygen":40,"fuel_cold":50}',
         crusader_pop='{"children":5,"actives":50,"seniors":5}', fuel='{"cold":100}' WHERE id=$1`,
      [carrier, CRUSADER.infra],
    );
    const escort = await ark('Follower');
    await pool.query(
      `UPDATE ships e SET status='hovering', docked_body_id=NULL, follow_ship_id=h.id, x=h.x, y=h.y
         FROM ships h WHERE e.id=$1 AND h.id=$2`, [escort, carrier],
    );
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: [carrier] });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    const plan = await reviewFlight(pool, owner, draft, s.now);
    expect(plan.company?.find((entry) => entry.id === escort)?.foundingSupplies)
      .toEqual([{ key: 'food', tons: 12, foods: { food_2: 12 } }, { key: 'water', tons: 12 }, { key: 'oxygen', tons: 8 }]);
    // The route check of the Crusader alone names the same load, and nothing for an escort kept behind.
    const alone = async (keep: string[] = []) => (await readCompany(pool, owner, carrier, {
      planetBound: true, timeScale: config.TIME_SCALE, to: wild, keepBehind: new Set(keep), nowMs: s.now,
    })).hulls.find((entry) => entry.id === escort)?.foundingSupplies;
    expect(await alone()).toEqual(plan.company?.find((entry) => entry.id === escort)?.foundingSupplies);
    expect(await alone([escort])).toBeUndefined();
    expect(await held()).toMatchObject({ food_2: 50 });
    await sendExpedition(pool, owner, draft, plan.signature, s.now);
    expect((await read(escort))!.founding_supplies).toEqual(load);
    expect(await held()).toMatchObject({ food_2: 38, water: 38, oxygen: 42 });
  });

  it('says what would run out at home, with the rates of that world, and leaves the order open', async () => {
    const { s, owner, home, wild, ark, read } = await expedition({ food_2: 14, water: 90, oxygen: 90 });
    const lead = await ark();
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: [lead] });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    const { needs } = (await planetDetail(pool, owner, home, s.now)).table;
    expect(needs.human).toBeGreaterThan(0);
    const plan = await reviewFlight(pool, owner, draft, s.now);
    const low = plan.home?.low.find((line) => line.key === 'food');
    expect(low?.left).toBeCloseTo(2, 2);
    expect(low?.days).toBeCloseTo(2 / needs.human, 2);
    expect(plan.home?.low.some((line) => line.key === 'water')).toBe(false);
    await sendExpedition(pool, owner, draft, plan.signature, s.now);
    expect((await read(lead))!.founding_supplies).toEqual(load);
  });

  it('reads at home the goods of the peoples who travel with the fleet', async () => {
    const { s, owner, home, wild, ark, read } = await expedition({ food_3: 11, water: 90, oxygen: 90 });
    const vess = await ark('Vess');
    await pool.query('UPDATE ships SET settlers_peoples=$2 WHERE id=$1', [vess, { vess: { actives: 250 } }]);
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: [vess] });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    // Vess live on the departure world too and keep eating.
    await pool.query(`UPDATE bodies SET population=500,pop_children=0,pop_seniors=0,peoples='{"vess":{"actives":500}}'
      WHERE id=$1`, [home]);
    await combatTransaction(pool, (c) => recomputePlanetRates(c, home, s.now));
    const eaten = -Number((await s.row("SELECT rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource='food_3'",
      [home]))!.rate_t_per_day);
    expect(eaten).toBeGreaterThan(0);
    const plan = await reviewFlight(pool, owner, draft, s.now);
    // They take 9.6 T of cultured meals and leave 1.4 T to those who stay.
    const low = plan.home?.low.find((line) => line.key === 'food');
    expect(low?.left).toBeCloseTo(1.4, 2);
    // The following censuses change the number of diners. The review
    // must agree with the first reading after the actual debit.
    expect(low?.days).toBeGreaterThan(1.4 / eaten);
    await sendExpedition(pool, owner, draft, plan.signature, s.now);
    const after = await planetDetail(pool, owner, home, s.now);
    const days = (Date.parse(after.survivalForecasts.food!.dryAt!) - s.now) / gameDaysToRealMs(1, config.TIME_SCALE);
    expect(low?.days).toBeCloseTo(days, 3);
    expect((await read(vess))!.founding_supplies.food_3).toBeCloseTo(9.6, 9);
  });
});

/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.98 */
describe('the departure review of a fleet names what each hull takes', () => {
  const GOODS = ['food_1', 'food_2', 'food_3', 'silicon', 'fuel_cells', 'water', 'oxygen'];
  const round = (tons: number) => +tons.toFixed(6);
  const named = (lines: readonly { key: string; tons: number }[] | undefined) =>
    lines?.map(({ key, tons }) => [key, round(tons)]);
  const stored = (bundle: Record<string, number>) =>
    Object.fromEntries(Object.entries(bundle).map(([good, tons]) => [good, round(tons)]));

  async function wing(stock: Record<string, number>, peoples: readonly (object | null)[], settlers = 200) {
    const { s, owner, home, wild, ark, read } = await expedition(stock);
    const arks: string[] = [];
    for (const [i, group] of peoples.entries()) {
      const id = await ark('Ark ' + i, settlers);
      if (group) await pool.query('UPDATE ships SET settlers_peoples=$2 WHERE id=$1', [id, group]);
      arks.push(id);
    }
    const group = await organizeFleet(pool, owner, { name: 'Dawn', members: arks });
    const draft = { wing: { group }, goal: { kind: 'orbit' as const, bodyId: wild } };
    const left = async () => Object.fromEntries((await pool.query(
      'SELECT resource,amount_t FROM planet_stock WHERE body_id=$1 AND resource=ANY($2)', [home, GOODS],
    )).rows.map((row) => [row.resource as string, Number(row.amount_t)]));
    const review = async () => {
      const plan = await reviewFlight(pool, owner, draft, s.now);
      return { plan, lines: arks.map((id) => named(plan.charges.find((charge) => charge.id === id)!.foundingSupplies)) };
    };
    /** Send, then read what left the world and what each hull carries. */
    const send = async (signature: string) => {
      const before = await left();
      await sendExpedition(pool, owner, draft, signature, s.now);
      const after = await left();
      const debit = Object.fromEntries(Object.entries(before)
        .map(([good, tons]) => [good, round(tons - after[good]!)]).filter(([, tons]) => tons !== 0));
      const aboard: Record<string, number>[] = [];
      for (const id of arks) aboard.push(stored((await read(id))!.founding_supplies));
      return { debit, aboard };
    };
    return { s, home, review, send };
  }

  it('humans only', async () => {
    const { review, send } = await wing({ food_2: 50, water: 50, oxygen: 50 }, [null]);
    const { plan, lines } = await review();
    expect(lines).toEqual([[['food', 12], ['water', 12], ['oxygen', 8]]]);
    const { debit, aboard } = await send(plan.signature);
    expect(debit).toEqual({ food_2: 12, water: 12, oxygen: 8 });
    expect(aboard).toEqual([debit]);
  });

  it('one mixed group', async () => {
    const { review, send } = await wing({ food_2: 50, food_3: 50, fuel_cells: 10, water: 50, oxygen: 50 },
      [{ forged: { actives: 50 }, vess: { actives: 50 } }]);
    const { plan, lines } = await review();
    expect(lines).toEqual([[['food', 8.4], ['cells', 0.75], ['water', 9.3], ['oxygen', 5]]]);
    const { debit, aboard } = await send(plan.signature);
    expect(debit).toEqual({ food_2: 6, food_3: 2.4, fuel_cells: 0.75, water: 9.3, oxygen: 5 });
    expect(aboard).toEqual([debit]);
  });

  const vess = { vess: { actives: 200 } };

  it('two expeditions where the cultured meals suffice for one only', async () => {
    const { review, send } = await wing({ food_1: 50, food_3: 9.6, silicon: 9, water: 50, oxygen: 50 }, [vess, vess]);
    const { plan, lines } = await review();
    const full = [['food', 9.6], ['water', 9.6], ['oxygen', 4]];
    expect(lines).toEqual([full, full]);
    const { debit, aboard } = await send(plan.signature);
    // Half of the meals of each group are staple rations, and no silicon leaves.
    const part = { food_1: 6.4, food_3: 4.8, water: 9.6, oxygen: 4 };
    expect(aboard).toEqual([part, part]);
    expect(debit).toEqual({ food_1: 12.8, food_3: 9.6, water: 19.2, oxygen: 8 });
  });

  it('keeps the signature when a stock drifts between the check and the order', async () => {
    const { s, home, review, send } = await wing({ food_1: 50, food_3: 19.2, water: 50, oxygen: 50 }, [vess, vess]);
    const { plan, lines } = await review();
    const full = [['food', 9.6], ['water', 9.6], ['oxygen', 4]];
    expect(lines).toEqual([full, full]);
    // The residents ate half of the meals and drank some water meanwhile.
    await s.stock(home, 'food_3', 9.6);
    await s.stock(home, 'water', 40);
    const { debit, aboard } = await send(plan.signature);
    expect(debit).toEqual({ food_1: 12.8, food_3: 9.6, water: 19.2, oxygen: 8 });
    expect(aboard[0]).toEqual(aboard[1]);
  });
});

it('gives expeditions already away the stock promised at their departure, and nothing to the others', async () => {
  const { home, wild, ark, read } = await expedition();
  const away = await ark('Away'), near = await ark('Near'), returning = await ark('Return'), docked = await ark('Docked');
  const tour = await ark('Tour', 150);
  for (const id of [away, tour]) await pool.query(
    "UPDATE ships SET status='transit',docked_body_id=NULL,dest_body_id=$2 WHERE id=$1", [id, wild]);
  await pool.query("UPDATE ships SET status='hovering',docked_body_id=NULL,hover_body_id=$2 WHERE id=$1", [near, home]);
  await pool.query("UPDATE ships SET status='transit',docked_body_id=NULL,dest_body_id=$2 WHERE id=$1", [returning, home]);
  const source = await readFile(new URL('../../migrations/108_founding_supplies.sql', import.meta.url), 'utf8');
  await combatTransaction(pool, async (c) => {
    await c.query(`DROP TRIGGER founding_supplies_owner ON ships; DROP FUNCTION founding_supplies_owner();
      ALTER TABLE ships DROP COLUMN founding_supplies`);
    await c.query(source);
  });
  // The migration keeps the amounts promised when it was written.
  expect((await read(away))!.founding_supplies).toEqual({ food_1: 30, water: 30, oxygen: 20 });
  for (const id of [near, returning, docked, tour]) expect((await read(id))!.founding_supplies).toBeNull();
});
