/** @verifies docs/BACKLOG.md#O1-134 | docs/DAT.md §14.249 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @verifies docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 | docs/SCHEMA.md §138 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/SCHEMA.md §120 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/POP_V2_PLAN.md §BD */
/** @spec docs/BACKLOG.md#O2-39 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import {
  ageResidents, tradeSeats, VESS_DAYS, forgedPace, forgedParts, SCHOOL_WORK, tradeFactor, tradeTotal, usedGrams, workPerDay, AGE_KEYS, CLOCK_DAYS, COLONIZER_ITEM_KEY, headcount, mealDays, worldTable, otherPeoples, PEOPLES, peopleCounts, residentsOf, residentTotals,
  residentNeeds, wearChassis, type OtherPeoples, type Pyramid, type Residents,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { fleet, transferCargo } from '../../src/services/ships.js';
import { registerPlayer } from '../../src/services/players.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { buildServer } from '../../src/api/server.js';
import { createSession } from '../../src/services/sessions.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { orderTrades, orderChassis } from '../../src/services/mixedColony.js';
import { planetDetail, setBuildingSettings } from '../../src/services/planets.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, staffTestHull, LUCK_PEPPER } from './helpers.js';

const DAY = 86_400_000 / config.TIME_SCALE;
const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let n = 0;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function player(mixed = false) {
  const name = `peoples-${run}-${n++}`;
  (globalThis as { mixedStarters?: boolean }).mixedStarters = mixed;
  const { playerId, spawn } = await registerPlayer(pool, { email: `${name}@test.local`, password: 'motdepasse-solide-1',
    displayName: 'Mixed ' + n, politics: 'industrialist', universeSeed: name, luckPepper: LUCK_PEPPER }).finally(() => {
    (globalThis as { mixedStarters?: boolean }).mixedStarters = false;
  });
  return { playerId, home: spawn.starterPlanetId, pilotShip: spawn, name };
}
async function census(bodyId: string): Promise<Residents> {
  const { rows: [b] } = await pool.query('SELECT population,pop_children,pop_seniors,peoples FROM bodies WHERE id=$1', [bodyId]);
  return residentsOf({ children: b.pop_children, seniors: b.pop_seniors, actives: b.population - b.pop_children - b.pop_seniors }, b.peoples);
}
async function settle(bodyId: string, totals: Pyramid, peoples: OtherPeoples, stock: Record<string, number>, climate = 'temperate') {
  await pool.query(`UPDATE bodies SET population=$2,pop_children=$3,pop_seniors=$4,peoples=$5,climate=$6,illness=0,
    clock_deadlines='{}',demo_counters='{}' WHERE id=$1`,
  [bodyId, headcount(totals), totals.children, totals.seniors, peoples, climate]);
  await pool.query('DELETE FROM planet_stock WHERE body_id=$1', [bodyId]);
  for (const [resource, tons] of Object.entries(stock))
    await pool.query('INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,now())', [bodyId, resource, tons]);
}
async function inTransaction<T>(work: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const value = await work(c); await c.query('COMMIT'); return value; }
  catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
const rebase = (id: string, at: number) => inTransaction((c) => recomputePlanetRates(c, id, at));
/** One event at its own game time, without the rest of the queue. */
const run1 = (kind: string, payload: object, at: number) => inTransaction((c) =>
  baseHandlers()[kind]!(c, { id: '0', kind, payload, dueAt: new Date(at) } as never));
async function ark(owner: string, body: string, size = 'm') {
  const { rows: [ship] } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,fuel,engine_type,item_cargo)
     SELECT $1,'civil',$3,'Ark',x,y,'docked',id,now()-interval '1 day','{"cold":100}','cold',$4 FROM bodies WHERE id=$2 RETURNING id`,
    [owner, body, size, JSON.stringify([COLONIZER_ITEM_KEY])]);
  await staffTestHull(pool, ship.id);
  return ship.id as string;
}
const port = (body: string) => pool.query(
  `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config) VALUES($1,'spaceport',2,0,'active',0,'{}')`, [body]);

const ages = { children: 120, actives: 400, seniors: 80 };
const mix = { forged: { actives: 100 }, vess: { children: 40, actives: 100, seniors: 20 } };
const plenty = { food_1: 500, food_3: 500, water: 500, oxygen: 500, fuel_cells: 500, silicon: 500 };

describe('starting mix', () => {
  it('is drawn once from the seed, with supplies that fit it', async () => {
    const { home } = await player(true);
    const residents = await census(home), counts = peopleCounts(residents);
    expect(residentTotals(residents)).toEqual({ children: 64, actives: 191, seniors: 95 });
    for (const people of PEOPLES) expect(counts[people]).toBeGreaterThan(20);
    expect(residents.forged).toMatchObject({ children: 0, seniors: 0 });
    const snap = (await rebase(home, Date.now()))!;
    expect(snap.rates.forgedAwake).toBe(1);
    const { needs, arrivals, guests } = worldTable(snap.rates);
    // The same tonnes as before: staple rations now weigh more than the meals they give.
    expect(mealDays(snap.stocks, needs, arrivals, guests)).toBeGreaterThan(70);
    expect(snap.stocks.fuel_cells! / snap.rates.popNeeds.cells).toBeGreaterThan(90);
    expect(await census(home)).toEqual(residents);
  });
});

describe('storage', () => {
  it('refuses to lose the people of a resident, and counts older worlds as human', async () => {
    const { home } = await player();
    expect(peopleCounts(await census(home))).toEqual({ human: 350, forged: 0, vess: 0 });
    await settle(home, ages, mix, plenty);
    for (const [column, value] of [['population', 0], ['pop_children', 0], ['pop_seniors', 600]] as const)
      await expect(pool.query(`UPDATE bodies SET ${column}=$2 WHERE id=$1`, [home, value])).rejects.toThrow(/bodies_peoples_check/);
    await expect(pool.query('UPDATE bodies SET peoples=$2 WHERE id=$1', [home, { forged: { children: 1 } }])).rejects.toThrow(/peoples_check/);
    await expect(pool.query('UPDATE bodies SET peoples=$2 WHERE id=$1', [home, { vess: { actives: -1 } }])).rejects.toThrow(/peoples_check/);
  });
});

describe('needs, clocks and days', () => {
  it('keeps the census through a reload and moves each people at its own pace', async () => {
    const { home } = await player();
    await settle(home, ages, mix, plenty);
    const at = Date.now();
    await rebase(home, at);
    expect(otherPeoples(await census(home))).toMatchObject({ forged: { actives: 100 }, vess: { children: 40 } });
    await run1('pop_daily', { bodyId: home }, at + DAY);
    const after = await census(home);
    expect(after.forged).toEqual({ children: 0, actives: 99, seniors: 1 });
    expect(after.vess.children).toBeCloseTo(39, 3);
    expect(after.vess.actives).toBeCloseTo(100, 3);
    expect(after.human.children).toBeCloseTo(76, 3);
  });

  it('feeds the Vess on any food, and counts one hunger for both peoples', async () => {
    const { home } = await player();
    // Neither cultured meals nor silicon: the staple rations are for everybody.
    await settle(home, ages, mix, { ...plenty, food_3: 0, silicon: 0 });
    const at = Date.now();
    const fed = (await rebase(home, at))!;
    expect(fed.clockDeadlines).toEqual({});
    expect(fed.rates.popConsumption.meals.vess).toBeCloseTo(fed.rates.popNeeds.meals.vess, 9);
    await pool.query("DELETE FROM planet_stock WHERE body_id=$1 AND resource LIKE 'food%'", [home]);
    const snap = (await rebase(home, at))!;
    expect(Object.keys(snap.clockDeadlines)).toEqual(['food']);
    const deadline = new Date(snap.clockDeadlines.food!).getTime();
    expect(deadline).toBeCloseTo(at + CLOCK_DAYS.food * DAY, -1);
    // A crumb feeds them for a moment and does not lift the clock.
    await pool.query("INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'food_2',0.001,to_timestamp($2/1000.0))", [home, at + 1]);
    expect((await rebase(home, at + 1))!.clockDeadlines.food).toBeTruthy();
  });

  it('takes only the people that is still hungry at the deadline', async () => {
    const { home } = await player();
    await settle(home, ages, mix, { water: 60, oxygen: 60, fuel_cells: 60, silicon: 60, sulfur: 60, carbon: 60 });
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    // The farm grows preserved food for the humans, and too little for the Vess.
    // The deaths take hands from it: what is left still feeds the humans.
    const at = Date.now(), { rows: [{ id: farm }] } = await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe,config)
      VALUES($1,'farm',1,0,'active',35,'food_2','{}') RETURNING id`, [home]);
    const need = (await rebase(home, at))!.rates.popNeeds.meals;
    const grown = (await rebase(home, at))!.rates.industries[0]!.effBatchesPerDay;
    await pool.query('UPDATE buildings SET run_pct=$2 WHERE id=$1', [farm, Math.ceil(100 * (need.human * 1.4) / grown)]);
    const snap = (await rebase(home, at))!;
    expect(snap.rates.popConsumption.meals.human).toBeCloseTo(need.human, 9);
    expect(snap.rates.popConsumption.meals.vess).toBeLessThan(need.vess);
    const deadline = new Date(snap.clockDeadlines.food!).getTime();
    await run1('pop_clock', { bodyId: home, family: 'food' }, deadline);
    expect(peopleCounts(await census(home))).toMatchObject({ forged: 100, vess: 0, human: 340 });
    const { rows: [body] } = await pool.query('SELECT owner_id,demo_counters,clock_deadlines FROM bodies WHERE id=$1', [home]);
    expect(body.owner_id).toBeTruthy();
    expect(body.demo_counters.deaths).toMatchObject({ children: 40, actives: 100, seniors: 20 });
    expect(body.clock_deadlines).toEqual({});
  });

  it('leaves the Forged alone on a world without air', async () => {
    const { home, playerId } = await player();
    await settle(home, ages, mix, { ...plenty, oxygen: 0 }, 'cold');
    await run1('stock_edge', { bodyId: home }, Date.now());
    expect(peopleCounts(await census(home))).toEqual({ human: 0, forged: 100, vess: 0 });
    const { rows: [body] } = await pool.query('SELECT owner_id,population FROM bodies WHERE id=$1', [home]);
    expect(body).toMatchObject({ owner_id: playerId, population: 100 });
  });

  it('puts the Forged on standby without cells: they keep their posts, work nothing and wake when supplied', async () => {
    const { home } = await player();
    await settle(home, { children: 0, actives: 100, seniors: 0 }, { forged: { actives: 80 } }, { ...plenty, fuel_cells: 0 });
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe,config)
      VALUES($1,'mine',1,0,'active',35,'extract:ore','{}'),($1,'depot',1,1,'active',45,NULL,'{}')`, [home]);
    const idle = (await rebase(home, Date.now()))!;
    expect(idle).toMatchObject({ workforce: 20, hands: 0.25 });
    expect(idle.rates.forgedAwake).toBe(0);
    await pool.query("UPDATE planet_stock SET amount_t=50 WHERE body_id=$1 AND resource='fuel_cells'", [home]);
    const awake = (await rebase(home, Date.now()))!;
    expect(awake).toMatchObject({ workforce: 100, hands: 1 });
    const { rows } = await pool.query('SELECT sum(workforce)::int AS staff FROM buildings WHERE body_id=$1', [home]);
    expect(rows[0].staff).toBe(80);
  });
});

describe('settlers', () => {
  it('keep their people from boarding to landing, by share or by choice', async () => {
    const { home, playerId } = await player();
    await settle(home, ages, mix, plenty);
    await port(home);
    const ship = await ark(playerId, home);
    await transferSettlers(pool, playerId, ship, { direction: 'embark', children: 30, actives: 100, seniors: 20 });
    const read = async () => (await pool.query(
      'SELECT settlers_children,settlers_actives,settlers_seniors,settlers_peoples FROM ships WHERE id=$1', [ship])).rows[0];
    const row = await read();
    expect(row.settlers_peoples).toMatchObject({ forged: { children: 0, actives: 25, seniors: 0 }, vess: { children: 10, actives: 25, seniors: 5 } });
    await transferSettlers(pool, playerId, ship, { direction: 'embark', children: 0, actives: 50, seniors: 0, peoples: { forged: { actives: 50 } } });
    expect((await read()).settlers_peoples.forged.actives).toBe(75);
    expect((await census(home)).forged.actives).toBeCloseTo(25, 6);
    await expect(transferSettlers(pool, playerId, ship, { direction: 'embark', children: 0, actives: 30, seniors: 0,
      peoples: { forged: { actives: 30 } } })).rejects.toMatchObject({ code: 'not_available' });
    await transferSettlers(pool, playerId, ship, { direction: 'disembark', children: 30, actives: 150, seniors: 20 });
    expect(peopleCounts(await census(home))).toEqual({ human: 340, forged: 100, vess: 160 });
    expect((await read()).settlers_peoples).toMatchObject({ forged: { actives: 0 }, vess: { actives: 0 } });
  });

  it('found a world of the same peoples, with the losses of the passage taken from each', async () => {
    const { home, playerId } = await player();
    await settle(home, ages, mix, plenty);
    await port(home);
    const ship = await ark(playerId, home);
    await transferSettlers(pool, playerId, ship, { direction: 'embark', children: 60, actives: 200, seniors: 40 });
    const { rows: [wild] } = await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
       SELECT 'planet','Landfall',x+3,y,$2,'m','temperate','D',10 FROM bodies WHERE id=$1 RETURNING id,x,y`, [home, 'wild-' + run]);
    const at = Date.now();
    await pool.query(`UPDATE ships SET status='transit',docked_body_id=NULL,docked_at=NULL,origin_x=x,origin_y=y,dest_x=$2,dest_y=$3,
      dest_body_id=$4,departed_at=to_timestamp($5/1000.0),arrives_at=to_timestamp($6/1000.0),founding_supplies='{"food_1":40,"water":30,"oxygen":20}'
      WHERE id=$1`, [ship, wild.x, wild.y, wild.id, at - 1000, at]);
    await run1('ship_arrival', { shipId: ship }, at);
    const { rows: [landed] } = await pool.query('SELECT * FROM ships WHERE id=$1', [ship]);
    const aboard = residentsOf({ children: landed.settlers_children, actives: landed.settlers_actives, seniors: landed.settlers_seniors }, landed.settlers_peoples);
    expect(landed.settlers).toBeLessThan(300);
    expect(headcount(residentTotals(aboard))).toBe(landed.settlers);
    expect(peopleCounts(aboard).forged).toBeGreaterThan(44);
    await pool.query("UPDATE ships SET status='colonizing',docked_body_id=$2,hover_body_id=NULL,docked_at=to_timestamp($3/1000.0) WHERE id=$1", [ship, wild.id, at]);
    await run1('colony_established', { shipId: ship, bodyId: wild.id, playerId, startedAt: at }, at + 3 * DAY);
    const colony = await census(wild.id);
    expect(colony).toEqual(aboard);
    // The peoples of a world do not change with its owner.
    const other = await player();
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [wild.id, other.playerId]);
    await rebase(wild.id, at + 3 * DAY);
    expect(await census(wild.id)).toEqual(aboard);
  });
});

describe('mobile world', () => {
  it('feeds each people from its own stores and keeps the Forged when the air is out', async () => {
    const { playerId, home } = await player();
    const totals = residentTotals(residentsOf(ages, mix));
    const { rows: [ship] } = await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,crusader_pop,crusader_infra)
       SELECT $1,'combat','l','Bastion',x,y,'idle','{"cold":100}','cold',$3,$4,'{"residential":3}' FROM bodies WHERE id=$2 RETURNING id`,
      [playerId, home, plenty, { ...totals, peoples: mix }]);
    const at = Date.now();
    await run1('crusader_daily', { shipId: ship.id }, at);
    const read = async () => (await pool.query('SELECT crusader_pop AS p,crusader_stock AS s FROM ships WHERE id=$1', [ship.id])).rows[0];
    const one = await read();
    expect(one.s.food_3).toBeCloseTo(500 - 0.0008 * (100 + 0.6 * 60), 9);
    expect(one.s.fuel_cells).toBeCloseTo(500 - 0.025, 9);
    // No preserved food aboard: the humans eat staple rations at their value.
    expect(one.s.food_1).toBeCloseTo(500 - 0.001 * (200 + 0.6 * 140) / 0.75, 9);
    expect(one.p.peoples.forged).toEqual({ children: 0, actives: 99, seniors: 1 });
    expect(one.s.silicon).toBeCloseTo(500 - 0.04, 9);
    const privateReading = (await fleet(pool, playerId, at)).find(s => s.id === ship.id)!.crusader!;
    expect(privateReading.forgedCensus).toMatchObject({ actives: 99, seniors: 1 });
    expect(privateReading.forgedCensus!.worn).toBeCloseTo(0.99, 9);
    expect(await read()).toEqual(one);
    for (const age of AGE_KEYS) expect(one.p[age]).toBeGreaterThanOrEqual(one.p.peoples.vess[age]);
    await pool.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1', [ship.id, { ...plenty, oxygen: 0 }]);
    await run1('crusader_daily', { shipId: ship.id }, at + DAY);
    expect((await read()).p).toMatchObject({ children: 0, actives: 99, seniors: 1, peoples: { forged: { actives: 99, seniors: 1 } } });
  });
});

describe('workshop, teams and silicon', () => {
  const building = async (body: string, key: string, tile: number, workforce: number, recipe: string | null = null) => (await pool.query(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe,config)
     VALUES($1,$2,1,$3,'active',$4,$5,'{}') RETURNING id`, [body, key, tile, workforce, recipe])).rows[0].id as string;
  const orders = async (body: string) =>
    (await pool.query('SELECT chassis_order FROM bodies WHERE id=$1', [body])).rows[0];
  const tons = async (body: string, resource: string) => Number((await pool.query(
    'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [body, resource])).rows[0]?.amount_t ?? 0);

  it('builds and overhauls Forged from the stock, a day at a time', async () => {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, { ...mix, forged: { actives: 100, seniors: 2 } }, { ...plenty, steel_l: 0.32 });
    await expect(orderChassis(pool, playerId, home, 5)).rejects.toThrow(/workshop/);
    await building(home, 'workshop', 0, 28);
    await orderChassis(pool, playerId, home, 5);
    const at = Date.now();
    await rebase(home, at);
    // The board announces what the next count will build, and when (O1.134).
    const due = async () => (await pool.query(
      `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='pop_daily' AND payload->>'bodyId'=$1`, [home])).rows;
    const queued = await due();
    expect(queued).toHaveLength(1);
    expect((await planetDetail(pool, playerId, home, at)).peoples.workshop)
      .toMatchObject({ built: 1, overhauls: 3, countAt: queued[0].due_at.toISOString() });
    const cells = await tons(home, 'fuel_cells');
    await run1('pop_daily', { bodyId: home }, at + DAY);
    // Three were worn after a day of service: 120 kg of steel for them. The rest builds one.
    const day = await census(home);
    expect(day.forged.actives).toBeCloseTo(100 - 1 + 3 + 1, 3);
    expect(day.forged.seniors).toBeCloseTo(0, 3);
    expect((await orders(home)).chassis_order).toBe(4);
    expect(await tons(home, 'steel_l')).toBeCloseTo(0.08, 6);
    expect(cells - await tons(home, 'fuel_cells')).toBeCloseTo(100 * 0.00025 + 0.05, 6);
    const { rows: [body] } = await pool.query('SELECT demo_counters FROM bodies WHERE id=$1', [home]);
    expect(body.demo_counters.deaths.seniors).toBeLessThan(6);
    const view = await planetDetail(pool, playerId, home, at + DAY);
    expect(view.peoples.workshop).toMatchObject({ order: 4, hold: 'steel_l' });
    const sum = (key: 'children' | 'actives' | 'seniors') => PEOPLES.reduce((n, p) => n + view.peoples.counts[p][key], 0);
    expect({ children: sum('children'), actives: sum('actives'), seniors: sum('seniors') }).toEqual(view.pyramid);
    await orderChassis(pool, playerId, home, 0);
    expect((await orders(home)).chassis_order).toBe(0);
  });

  it('builds by parts at all its posts, keeps the fraction of the order and pays exactly each part', async () => {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, { ...mix, forged: { actives: 100 } }, { ...plenty, steel_l: 1 });
    await building(home, 'workshop', 0, 40);
    await orderChassis(pool, playerId, home, 2);
    const at = Date.now();
    await rebase(home, at);
    expect((await planetDetail(pool, playerId, home, at)).peoples.workshop)
      .toMatchObject({ capacity: 0.541, order: 2, overhauls: 0.541, crew: { state: 'large', crew: 40, best: 28 } });
    await run1('pop_daily', { bodyId: home }, at + DAY);
    // One wears out in the day. At all its posts the workshop overhauls 0.541 of it.
    const day = await census(home);
    expect(day.forged.seniors).toBeCloseTo(0.459, 3);
    expect(await tons(home, 'steel_l')).toBeCloseTo(1 - 0.541 * 0.04, 6);
    expect((await orders(home)).chassis_order).toBe(2);
    // With two chassis worth of steel for one and a half, the order ends on a fraction.
    await pool.query(`UPDATE bodies SET peoples=jsonb_set(peoples,'{forged}','{"actives":99}') WHERE id=$1`, [home]);
    await pool.query('UPDATE buildings SET workforce=28 WHERE body_id=$1', [home]);
    await pool.query(`UPDATE planet_stock SET amount_t=0.99*0.04+0.5405*0.12 WHERE body_id=$1 AND resource='steel_l'`, [home]);
    await rebase(home, at + DAY);
    await run1('pop_daily', { bodyId: home }, at + 2 * DAY);
    expect((await orders(home)).chassis_order).toBe(1.46);
    expect(await tons(home, 'steel_l')).toBeGreaterThanOrEqual(0);
    expect((await planetDetail(pool, playerId, home, at + 2 * DAY)).peoples.workshop)
      .toMatchObject({ order: 1.46, hold: 'steel_l', crew: { state: 'best' } });
  });

  it('slows a team that has just changed and lets it settle by itself', async () => {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, mix, plenty);
    await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,'ore',1e6,1e6,now()) ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=1e6", [home]);
    const mine = await building(home, 'mine', 1, 20, 'extract:ore');
    const rate = async (at: number) => (await rebase(home, at))!.rates.industries.find((i) => i.buildingId === mine)!.effBatchesPerDay;
    const settled = await rate(Date.now());
    await setBuildingSettings(pool, playerId, home, mine, { runPct: 100 });
    expect(await rate(Date.now())).toBeCloseTo(settled, 6);
    await setBuildingSettings(pool, playerId, home, mine, { workforce: 21 });
    await setBuildingSettings(pool, playerId, home, mine, { workforce: 20 });
    const { rows: [{ staffed_at }] } = await pool.query('SELECT staffed_at FROM buildings WHERE id=$1', [mine]);
    const since = new Date(staffed_at).getTime();
    // A quarter of the hands are Forged and a quarter are Vess.
    expect(await rate(since + 1)).toBeCloseTo((settled / 1.01) * 0.95, 6);
    const { rows: edges } = await pool.query(
      "SELECT due_at FROM events WHERE kind='stock_edge' AND processed_at IS NULL AND payload->>'bodyId'=$1", [home]);
    expect(Math.min(...edges.map((e) => new Date(e.due_at).getTime()))).toBeLessThanOrEqual(since + DAY + 2);
    expect(await rate(since + DAY + 2)).toBeCloseTo(settled, 6);
  });

  it('dates the next shortage of parts and resets the workshop only on a change of owner', async () => {
    const { home, playerId } = await player();
    const other = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, mix, { ...plenty, silicon: 0.08 });
    const at = Date.now();
    await pool.query('UPDATE bodies SET pop_as_of=$2 WHERE id=$1', [home, new Date(at)]);
    await rebase(home, at);
    const { peoples } = await planetDetail(pool, playerId, home, at);
    expect(peoples).not.toHaveProperty('silicon');
    expect(peoples.next).toMatchObject({ supply: 'parts', now: false });
    // With no workshop, fewer chassis take parts after each count.
    const first = residentsOf(ages, mix), second = wearChassis(first, 1, 1), third = wearChassis(second, 1, 1);
    const parts = (r: Residents) => residentNeeds(r, false, 0).parts;
    const rest = 0.08 - parts(first) - parts(second);
    expect(rest).toBeGreaterThan(0);
    expect((Date.parse(peoples.next!.at) - at) / DAY).toBeCloseTo(2 + rest / parts(third), 4);
    await settle(home, ages, mix, { ...plenty, silicon: 0 });
    const dryAt = Date.now();
    await rebase(home, dryAt);
    const dry = await planetDetail(pool, playerId, home, dryAt);
    expect(dry.peoples.next).toEqual({ supply: 'parts', now: true, at: new Date(dryAt).toISOString() });
    expect(dry.peoples.forged.maintained).toBe(0);
    await expect(orderChassis(pool, other.playerId, home, 3)).rejects.toThrow(/own this planet/);
    const columns = await pool.query(`SELECT 1 FROM pg_attribute WHERE attrelid='bodies'::regclass
      AND attname='silicon_order' AND NOT attisdropped`);
    expect(columns.rowCount).toBe(0);
    await pool.query('UPDATE bodies SET chassis_order=7, owner_id=owner_id WHERE id=$1', [home]);
    expect(await orders(home)).toEqual({ chassis_order: 7 });
    await pool.query('UPDATE bodies SET owner_id=$2, is_starter=false WHERE id=$1', [home, other.playerId]);
    expect(await orders(home)).toEqual({ chassis_order: 0 });
  });

  it('returns 404 for the retired silicon command even for the owner', async () => {
    const { home, playerId } = await player();
    const app = await buildServer({ pool, config });
    try {
      const headers = { cookie: 'atg_session=' + (await createSession(pool, playerId)).token };
      const url = `/planets/${home}`;
      const detail = await app.inject({ method: 'GET', url, headers });
      expect(detail.statusCode).toBe(200);
      expect(detail.json().peoples).not.toHaveProperty('silicon');
      const response = await app.inject({ method: 'POST', url: url + '/silicon-order', headers,
        payload: { order: ['fleet', 'meals', 'parts'] } });
      expect(response.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it('dates one empty table, whatever the foods in store', async () => {
    const { home, playerId } = await player();
    await settle(home, ages, mix, { ...plenty });
    const at = Date.now();
    // Isolate meal values before the next count. Beyond this day the
    // age classes change at different rates for the two peoples.
    await pool.query('UPDATE bodies SET pop_as_of=$2 WHERE id=$1', [home, new Date(at)]);
    const { needs: { meals } } = (await planetDetail(pool, playerId, home, at)).peoples;
    const days = async (stock: Record<string, number>) => {
      await settle(home, ages, mix, { water: 500, oxygen: 500, fuel_cells: 500, ...stock });
      return (Date.parse((await planetDetail(pool, playerId, home, at)).survivalForecasts.food!.dryAt!) - at) / DAY;
    };
    const all = meals.human + meals.vess;
    expect(await days({ food_1: .4 * all / .75 })).toBeCloseTo(.4, 3);
    // Cultured meals for the Vess, and staple rations for everybody.
    expect(await days({ food_3: .2 * meals.vess, food_1: (.4 * all - .2 * meals.vess) / .75 })).toBeCloseTo(.4, 3);
    // Each people its own food, then the fine food that one leaves feeds the other.
    expect(await days({ food_2: .6 * meals.human, food_3: .2 * meals.vess })).toBeCloseTo(
      .2 + (.4 * meals.human) / (meals.human + meals.vess / .5), 3);
    // Over several counts, follow both diets through the census.
    const allStaple = await days({ food_1: 4 * all / .75 });
    expect(allStaple).toBeGreaterThan(3);
    expect(allStaple).toBeLessThan(5);
    expect(await days({ food_3: 2 * meals.vess, food_1: (4 * all - 2 * meals.vess) / .75 }))
      .toBeCloseTo(allStaple, 3);
  });

  it('shows the table and service of a world of humans', async () => {
    const { home, playerId } = await player();
    const { peoples } = await planetDetail(pool, playerId, home);
    expect(peoples).toMatchObject({ table: { served: { vess: 0 } }, forged: { awake: 0, standby: 0 } });
    expect(peoples.counts.human).toEqual({ children: 64, actives: 191, seniors: 95 });
  });
});

/** @verifies docs/BACKLOG.md#O2-48 | docs/SCHEMA.md §133 */
it('keeps skills through the quay, cancels orders on sale and rejects impossible rolls', async()=>{
  const {home,playerId}=await player(), buyer=await player();
  await pool.query('DELETE FROM buildings WHERE body_id=$1',[home]);
  await settle(home,ages,mix,{...plenty,steel_l:2});
  await port(home);
  await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
    VALUES($1,'residential',1,1,'active',30,'{}')`,[home]);
  const target={civilian:40,engineer:60,medic:0,official:0,soldier:0};
  await expect(orderTrades(pool,buyer.playerId,home,target)).rejects.toMatchObject({code:'forbidden'});
  await expect(pool.query('UPDATE bodies SET trades=$2 WHERE id=$1',[home,{active:{medic:999999999}}])).rejects.toMatchObject({code:'23514'});
  await orderTrades(pool,playerId,home,target);
  const at=Date.now();
  await run1('pop_daily',{bodyId:home},at+DAY);
  const read=async()=> (await pool.query('SELECT trades FROM bodies WHERE id=$1',[home])).rows[0].trades;
  expect((await read()).training.engineer).toBeGreaterThan(0);
  await run1('pop_daily',{bodyId:home},at+2*DAY);
  const trained=(await read()).active.engineer;
  expect(trained).toBeGreaterThan(0);
  const ship=await ark(playerId,home);
  const manifest={children:0,actives:100,seniors:0};
  await transferSettlers(pool,playerId,ship,{direction:'embark',...manifest},{nowMs:at+2*DAY});
  expect((await read()).active.engineer).toBeLessThan(trained);
  await transferSettlers(pool,playerId,ship,{direction:'disembark',...manifest},{nowMs:at+2*DAY});
  await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[home,buyer.playerId]);
  const sold=await read();
  expect(sold.active.engineer).toBe(trained);
  expect(sold.target).toBeUndefined();
  expect(sold.training).toBeUndefined();
});
it.each(['packing','sealed'])('refuses a world in custody: %s',async phase=>{
  const {home,playerId}=await player();
  await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
    label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
    SELECT universe,$1,gen_random_uuid(),'world',$2,$2,'School',$3,0,1,$6,$4,$5
    FROM observation_origin`,[playerId,home,phase,phase==='sealed'?1:null,phase==='sealed'?5184000001:null,phase==='sealed'?1:0]);
  await expect(orderTrades(pool,playerId,home,{civilian:100,engineer:0,medic:0,official:0,soldier:0}))
    .rejects.toMatchObject({code:'not_available'});
});

describe('the ages in the private planet detail', () => {
  // Put the census on a whole game-day boundary at both clock speeds. The first
  // day is in grace. No industry, generous stores and no illness or crowd losses.
  async function prepare(housing: boolean) {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, mix, { ...plenty, steel_l: 100 });
    if (housing) {
      await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config) VALUES
        ($1,'workshop',1,0,'active',28,'{}'), ($1,'residential',1,1,'active',10,'{}')`, [home]);
      await orderChassis(pool, playerId, home, 1);
    }
    const at = Date.now();
    await pool.query(`UPDATE bodies SET pop_as_of=to_timestamp($2/1000.0), colonized_at=to_timestamp($2/1000.0),
      unemp_over_days=0 WHERE id=$1`, [home, at]);
    await rebase(home, at);
    return { home, playerId, at };
  }

  it.each([true, false])('reconciles all movements with the next written census, housing %s', async housing => {
    const { home, playerId, at } = await prepare(housing);
    const before = await census(home);
    const { movements: m } = (await planetDetail(pool, playerId, home, at)).ageForecast;
    expect(await census(home)).toEqual(before);
    expect(m.forged).toEqual({ worn: 1, overhauled: housing ? 1 : 0, built: housing ? 1 : 0 });
    await run1('pop_daily', { bodyId: home }, at + DAY);
    const after = await census(home);
    for (const who of ['human', 'vess'] as const) {
      const flow = m[who], old = before[who], next = after[who];
      if (housing) expect(flow.born).toBeGreaterThan(0);
      else expect(flow.born).toBe(0);
      // The census apportions the final thousandth between all the age groups.
      expect(Math.abs(next.children - (old.children + flow.born - flow.toActives))).toBeLessThan(0.00101);
      expect(Math.abs(next.actives - (old.actives + flow.toActives - flow.toSeniors))).toBeLessThan(0.00101);
      expect(Math.abs(next.seniors - (old.seniors + flow.toSeniors - flow.seniorDeaths))).toBeLessThan(0.00101);
    }
    expect(after.forged.seniors).toBe(before.forged.seniors + m.forged.worn - m.forged.overhauled);
    expect(after.forged.actives).toBe(before.forged.actives - m.forged.worn + m.forged.overhauled + m.forged.built);
    const { rows: [written] } = await pool.query('SELECT demo_counters, chassis_order FROM bodies WHERE id=$1', [home]);
    expect(written.demo_counters.deaths.seniors).toBeCloseTo(m.human.seniorDeaths + m.vess.seniorDeaths, 8);
    expect(Number(written.chassis_order)).toBe(0);
  });

  it('reads the same 54k through births, a day of wear and the opening of a workshop', async () => {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, ages, { ...mix, forged: { actives: 28.4, seniors: 25.6 } }, { ...plenty, steel_l: 100 });
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'residential',1,1,'active',10,'{}')`, [home]);
    const at = Date.now();
    await pool.query(`UPDATE bodies SET pop_as_of=to_timestamp($2/1000.0), colonized_at=to_timestamp($2/1000.0),
      unemp_over_days=0 WHERE id=$1`, [home, at]);
    await rebase(home, at);
    const initial = await census(home);
    const view = await planetDetail(pool, playerId, home, at);
    expect(await census(home)).toEqual(initial);
    const { movements, points } = view.ageForecast;
    expect(view.peoples.forged.awakeShare).toBe(1);
    expect(view.demographics.birthsPerDay).toBeGreaterThan(0);
    expect(view.demographics.birthsPerDay).toBe(movements.human.born + movements.vess.born);
    expect(movements.forged).toMatchObject({ built: 0, overhauled: 0 });
    expect(movements.forged.worn).toBeCloseTo(0.284, 9);
    expect(forgedPace(initial.forged, movements.forged)).toMatchObject({ daysLeft: 100, warn: true });
    const graph = points.map(p => forgedParts(p.residents.forged, p.forgedTotal));
    expect(graph.map(p => p.total)).toEqual([54, 54, 54, 54, 54]);
    for (const [i, p] of graph.entries()) if (i) {
      expect(p.inService).toBeLessThan(graph[i - 1]!.inService);
      expect(p.wornOut).toBeGreaterThan(graph[i - 1]!.wornOut);
    }

    await run1('pop_daily', { bodyId: home }, at + DAY);
    const worn = (await census(home)).forged;
    expect(forgedParts(worn)).toEqual({ total: 54, inService: 28.116, wornOut: 25.884 });
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'workshop',1,0,'active',28,'{}')`, [home]);
    await rebase(home, at + DAY);
    const active = (await planetDetail(pool, playerId, home, at + DAY)).ageForecast;
    const day = active.movements.forged;
    expect(day.built).toBe(0);
    expect(day.overhauled).toBeGreaterThan(day.worn);
    expect(forgedPace(worn, day)).toMatchObject({ loss: 0, daysLeft: null, warn: false });
    expect(active.points.map(p => p.forgedTotal)).toEqual([54, 54, 54, 54, 54]);
    await run1('pop_daily', { bodyId: home }, at + 2 * DAY);
    const restored = (await census(home)).forged;
    expect(restored.actives).toBeCloseTo(worn.actives + day.overhauled - day.worn, 2);
    expect(restored.seniors).toBeLessThan(worn.seniors);
    expect(headcount(restored)).toBeCloseTo(54, 2);
  });

  it('matches thirty real daily events with steady supplies and no housing or crews', async () => {
    const { home, playerId, at } = await prepare(false);
    const { points } = (await planetDetail(pool, playerId, home, at)).ageForecast;
    const projected = points.find(p => p.day === 30)!;
    for (let day = 1; day <= 30; day++) await run1('pop_daily', { bodyId: home }, at + day * DAY);
    const actual = await census(home);
    for (const who of PEOPLES) for (const age of AGE_KEYS)
      expect(projected.residents[who][age]).toBeCloseTo(actual[who][age], 6);
    expect(projected.population).toBeCloseTo(headcount(residentTotals(actual)), 6);
    expect(projected.population).toBeLessThan(points[0]!.population);
  }, 60_000);

  it('refuses another captain even after the owner has read the forecast', async () => {
    const { home, playerId } = await player();
    const stranger = await player();
    const { ageForecast } = await planetDetail(pool, playerId, home);
    expect(ageForecast.points.every(p => headcount(p.residents.vess) === 0)).toBe(true);
    await expect(planetDetail(pool, stranger.playerId, home)).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('the class at the daily count', () => {
  const target = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
  const count = (bodyId: string, at: number) => run1('pop_daily', { bodyId }, at);
  async function classroom(stock: Record<string, number>, residents: OtherPeoples = {}) {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, { children: 0, actives: 190, seniors: 0 }, residents, stock);
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'residential',1,1,'active',30,'{}')`, [home]);
    const start = Date.now();
    await pool.query('UPDATE bodies SET pop_as_of=$2 WHERE id=$1', [home, new Date(start)]);
    await orderTrades(pool, playerId, home, target, start);
    const detail = (at: number) => planetDetail(pool, playerId, home, at);
    return { home, playerId, start, detail };
  }

  it('accepts empty stores, gives no gain after several counts and resumes on supply', async () => {
    const { home, start, detail } = await classroom({ steel_l: 2, water: 100 });
    const deadline = (await detail(start)).clockDeadlines.food;
    // The residents themselves are short. A waiting order cannot bring the deadline forward.
    expect(deadline).toBeTruthy();
    for (let i = 0; i <= 3; i++) {
      const now = start + i * DAY;
      if (i) await count(home, now);
      const { peoples, stock, pyramid, worksStore, clockDeadlines } = await detail(now);
      expect(clockDeadlines.food).toEqual(deadline);
      expect(peoples.school?.plan).toMatchObject({ trained: 0, charged: {} });
      if (i) expect(worksStore.queue.find(w => w.id === SCHOOL_WORK))
        .toMatchObject({ state: 'waiting', doneMs: 0, waitingFor: ['food_2'] });
      expect(peoples.trades.target).toEqual(target);
      expect(tradeTotal(peoples.trades.active)).toBe(0);
      expect(tradeFactor('extract:ore', peoples.trades.active, pyramid.actives)).toBe(1);
      expect(stock.steel_l!.amount).toBe(2);
    }
    const back = start + 3 * DAY;
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'food_2',20,$2)
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t=20,as_of=$2`, [home, new Date(back)]);
    await rebase(home, back);
    const running = await detail(back);
    expect(running.clockDeadlines.food).toBeUndefined();
    expect(running.worksStore.queue.find(w => w.id === SCHOOL_WORK)).toMatchObject({ state: 'running', doneMs: 0 });
    expect(tradeTotal(running.peoples.trades.active)).toBe(0);
    expect(tradeTotal(running.peoples.trades.training)).toBeGreaterThan(0);
    await count(home, back + DAY);
    const after = await detail(back + DAY);
    expect(tradeFactor('extract:ore', after.peoples.trades.active, after.pyramid.actives)).toBeGreaterThan(1);
    expect(after.stock.steel_l!.amount).toBe(2);
  });

  it('charges only as teaching happens, serves residents in full and keeps the class across a shortage', async () => {
    const { home, playerId, start, detail } = await classroom({ food_2: 20, water: 100 });
    const other = await player();
    const at = start + DAY;
    await count(home, at);
    const opening = (await rebase(home, at))!;
    const course = opening.works.school!;
    const extra = workPerDay(course, DAY).food_2!;
    expect(extra).toBeGreaterThan(0);
    expect(course.doneMs).toBe(0);
    expect(usedGrams(course).food_2).toBe(0);
    expect(opening.rates.popConsumption.food).toBeCloseTo(opening.rates.popNeeds.food, 9);
    expect(opening.rates.stockRates.food_2).toBeCloseTo(-opening.rates.popNeeds.food - extra, 9);
    await expect(orderTrades(pool, other.playerId, home, target, at)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(planetDetail(pool, other.playerId, home, at)).rejects.toMatchObject({ code: 'forbidden' });
    // The ordinary reserve plus half a day of both rations, at this exact census.
    const plentyForResidents = opening.works.kept.food_2! + (opening.rates.popNeeds.food + extra) / 2;
    const set = async (now: number, amount: number) => {
      await pool.query("UPDATE planet_stock SET amount_t=$2,as_of=$3 WHERE body_id=$1 AND resource='food_2'",
        [home, amount, new Date(now)]);
      return (await rebase(home, now))!;
    };
    await set(at, plentyForResidents);
    const first = (await rebase(home, at + DAY / 4))!;
    expect(first.works.school!.doneMs).toBe(DAY / 4);
    expect(first.stocks.food_2!).toBeCloseTo(plentyForResidents - opening.rates.popNeeds.food / 4
      - usedGrams(first.works.school!).food_2! / 1e6, 6);
    // Let the stock edge go by without running its worker.
    const paused = (await rebase(home, at + 3 * DAY / 4))!;
    expect(paused.works.school!.state).toBe('waiting');
    const progress = paused.works.school!.doneMs;
    expect(progress / DAY).toBeCloseTo(0.5, 2);
    expect(paused.rates.flows.some(f => f.source.kind === 'training')).toBe(false);
    expect(paused.rates.popConsumption.food).toBeCloseTo(paused.rates.popNeeds.food, 9);
    expect(paused.clockDeadlines).toEqual({});
    await count(home, at + DAY);
    const waiting = await detail(at + DAY);
    expect(waiting.worksStore.queue.find(w => w.id === SCHOOL_WORK)).toMatchObject({ state: 'waiting', doneMs: progress });
    expect(tradeTotal(waiting.peoples.trades.active)).toBe(0);
    const { rows: [health] } = await pool.query('SELECT illness, clock_deadlines, demo_counters FROM bodies WHERE id=$1', [home]);
    expect(Number(health.illness)).toBe(0);
    expect(health.clock_deadlines).toEqual({});
    expect(health.demo_counters.deaths.actives).toBe(0);
    const back = await set(at + DAY, 20);
    expect(back.works.school).toMatchObject({ state: 'running', doneMs: progress });
    expect(back.ownerId).toBe(playerId);
    expect((await rebase(home, at + 2 * DAY - progress))!.works.school!.doneMs).toBe(DAY);
    expect(tradeTotal((await detail(at + 2 * DAY - progress)).peoples.trades.active)).toBe(0);
    await count(home, at + 2 * DAY);
    expect(tradeTotal((await detail(at + 2 * DAY)).peoples.trades.active)).toBeGreaterThan(0);
  });

  it('charges a mixed class for the two fine foods and cells alone, separately in the ledger', async () => {
    const { home, start, detail } = await classroom({ ...plenty, food_2: 100 }, {
      forged: { actives: 50 }, vess: { actives: 50 },
    });
    const at = start + DAY;
    await count(home, at);
    const { ledger, peoples, worksStore } = await detail(at);
    const work = worksStore.queue.find(w => w.id === SCHOOL_WORK)!;
    const menu = workPerDay(work, DAY);
    expect(Object.keys(menu).sort()).toEqual(['food_2', 'food_3', 'fuel_cells']);
    expect(peoples.school?.plan?.daily).toEqual(menu);
    for (const good of ['food_2', 'food_3', 'fuel_cells'] as const) {
      expect(ledger[good]!.used).toContainEqual({ source: { kind: 'training' }, tPerDay: menu[good] });
      expect(ledger[good]!.used.some(line => line.source.kind === 'people')).toBe(true);
    }
    for (const good of ['food_1', 'water', 'oxygen', 'silicon', 'steel_l'] as const)
      expect(ledger[good]?.used.some(line => line.source.kind === 'training')).toBeFalsy();
  });

  it('honours a class already paid in steel and bills only the following class', async () => {
    const { home, start, detail } = await classroom({ steel_l: 1, water: 20, food_2: 20 });
    await pool.query('UPDATE bodies SET trades=$2 WHERE id=$1', [home, { target, training: { engineer: 5 } }]);
    const old = (await rebase(home, start))!;
    expect(old.works.school).toBeUndefined();
    expect(old.rates.flows.some(f => f.source.kind === 'training')).toBe(false);
    const enough = old.stocks.food_2! - old.rates.popNeeds.food;
    await count(home, start + DAY);
    const after = (await rebase(home, start + DAY))!;
    expect(after.stocks.food_2).toBeCloseTo(enough, 6);
    expect(after.stocks.steel_l).toBe(1);
    expect(after.trades.active!.engineer).toBe(5);
    expect(after.works.school).toMatchObject({ state: 'running', doneMs: 0 });
    expect((await detail(start + DAY)).peoples.school?.plan?.trained).toBe(5);
  });

  it('loses the class without a refund when the last housing is gone at the count', async () => {
    const { home, start } = await classroom({ food_2: 20, water: 20 });
    const at = start + DAY;
    await count(home, at);
    const opened = (await rebase(home, at))!;
    const spent = -(opened.rates.stockRates.food_2!);
    await rebase(home, at + DAY / 2);
    await pool.query("DELETE FROM buildings WHERE body_id=$1 AND key='residential'", [home]);
    await rebase(home, at + DAY / 2);
    await count(home, at + DAY);
    const closed = (await rebase(home, at + DAY))!;
    expect(closed.stocks.food_2).toBeCloseTo(opened.stocks.food_2! - spent, 6);
    expect(closed.works.school).toBeUndefined();
    expect(closed.trades.target).toEqual(target);
    expect(tradeTotal(closed.trades.active) + tradeTotal(closed.trades.training)).toBe(0);
  });

  it.each(['conquest', 'extinction'])('clears the class, its flow and the former order on %s', async (end) => {
    const { home, playerId, start } = await classroom({ food_2: 20, water: 20 });
    const victor = await player();
    await count(home, start + DAY);
    await count(home, start + 2 * DAY);
    const now = start + 2.5 * DAY;
    const before = (await rebase(home, now))!;
    expect(before.works.school!.doneMs).toBe(DAY / 2);
    expect(tradeTotal(before.trades.active)).toBeGreaterThan(0);
    await inTransaction(async client => {
      await client.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [home]);
      if (end === 'conquest') await conquer(client, {
        id: randomUUID(), actor_id: randomUUID(), body_id: home, owner_id: victor.playerId, defender_id: playerId,
      }, 'School', now);
      else await extinguishPlanet(client, { bodyId: home, pyramid: before.pyramid }, now);
    });
    const { rows: [body] } = await pool.query('SELECT config, trades, owner_id FROM bodies WHERE id=$1', [home]);
    expect(body.config?.school).toBeUndefined();
    expect(body.trades.training).toBeUndefined();
    expect(body.trades.target).toBeUndefined();
    expect(body.trades.active).toEqual(end === 'conquest' ? before.trades.active : undefined);
    expect(body.owner_id).toBe(end === 'conquest' ? victor.playerId : null);
    expect((await rebase(home, now))!.rates.flows.some(f => f.source.kind === 'training')).toBe(false);
  });
});

/** @verifies docs/BACKLOG.md#O2-58 | docs/DAT.md §14.205
 * One game day is DAY at either server speed. Event times never follow the duration of a query. */
describe.each(['water', 'food'] as const)('Order of losses without %s', family => {
  const dry = { ...plenty, ...(family === 'water' ? { water: 0 } : { food_1: 0, food_3: 0 }) };
  const roll = { active: { engineer: 60 }, senior: { soldier: 30 } };
  const start = { children: 20, actives: 60, seniors: 30 };

  it('keeps every post on the first day and thins the two crews only when adults are lost', async () => {
    const { home } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, start, {}, dry);
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config) VALUES
      ($1,'depot',1,0,'active',15,'{}'), ($1,'warehouse',1,1,'active',45,'{}')`, [home]);
    const at = Date.now();
    await pool.query('UPDATE bodies SET trades=$2, colonized_at=$3, pop_as_of=$3 WHERE id=$1', [home, roll, new Date(at)]);
    const deadline = at + CLOCK_DAYS[family] * DAY;
    const snap = (await rebase(home, at))!;
    expect(Date.parse(snap.clockDeadlines[family]!)).toBe(deadline);
    const read = async () => (await pool.query(`SELECT population,pop_children,pop_seniors,trades,demo_counters,
      (SELECT sum(workforce)::int FROM buildings WHERE body_id=$1) AS staff FROM bodies WHERE id=$1`, [home])).rows[0];
    const cross = family === 'water' ? 2 : 6;
    for (let day = 1; day <= cross; day++) {
      await run1('pop_daily', { bodyId: home }, at + day * DAY);
      const b = await read();
      const adults = b.population - b.pop_children - b.pop_seniors;
      expect(b.staff).toBeLessThanOrEqual(adults + 1e-6);
      expect(tradeTotal(b.trades.active)).toBeLessThanOrEqual(tradeSeats(adults));
      expect(tradeTotal(b.trades.senior)).toBeLessThanOrEqual(tradeSeats(b.pop_seniors));
      if (day === 1) {
        expect(b.staff).toBe(60);
        expect(b.trades.active.engineer).toBe(59);
        expect(b.demo_counters.deaths.actives).toBe(0);
        // After ageing 19 children and 30 seniors share the fixed loss.
        const fraction = 109 / CLOCK_DAYS[family] / 49;
        expect(b.demo_counters.deaths.children).toBeCloseTo(19 * fraction, 7);
        expect(b.demo_counters.deaths.seniors).toBeCloseTo(1 + 30 * fraction, 7);
      }
    }
    const last = await read();
    expect(last.demo_counters.deaths.actives).toBeGreaterThan(0);
    expect(last.pop_children + last.pop_seniors).toBe(0);
    expect(last.staff).toBeLessThan(60);
    await run1('pop_clock', { bodyId: home, family }, deadline);
    expect((await read()).population).toBe(0);
  });

  it('charges the mobile census for a whole dry day before taking any adult', async () => {
    const { home, playerId } = await player();
    const aboard = { ...start, actives: 80, peoples: { forged: { actives: 20 } }, trades: roll };
    const { rows: [ship] } = await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,crusader_pop,crusader_infra)
       SELECT $1,'combat','l','Watch',x,y,'idle','{"cold":100}','cold',$3,$4,'{"residential":3}' FROM bodies WHERE id=$2 RETURNING id`,
      [playerId, home, dry, aboard]);
    const at = Date.now(), deadline = at + CLOCK_DAYS[family] * DAY;
    let lostAdults = false, priorDeaths = 0;
    let prior = residentsOf(aboard, aboard.peoples);
    for (let day = 1; day <= CLOCK_DAYS[family]; day++) {
      await run1('crusader_daily', { shipId: ship.id }, at + day * DAY);
      const { rows: [{ p }] } = await pool.query('SELECT crusader_pop AS p FROM ships WHERE id=$1', [ship.id]);
      const r = residentsOf(p, p.peoples), deaths = p.demo_counters.deaths;
      expect(headcount(r.forged)).toBeCloseTo(20, 3);
      expect(p.clock_deadlines[family]).toBe(deadline);
      const charge = headcount(prior.human) / (CLOCK_DAYS[family] - day + 1);
      expect(headcount(deaths) - priorDeaths - ageResidents(prior).deaths).toBeCloseTo(charge, 8);
      priorDeaths = headcount(deaths);
      prior = r;
      expect(tradeTotal(p.trades.active)).toBeLessThanOrEqual(tradeSeats(p.actives));
      expect(tradeTotal(p.trades.senior)).toBeLessThanOrEqual(tradeSeats(p.seniors));
      if (day === 1) {
        expect(deaths.actives).toBe(0);
        expect(r.human.actives).toBeCloseTo(60, 3);
        expect(deaths.children + deaths.seniors - 1).toBeCloseTo(110 / CLOCK_DAYS[family], 7);
      }
      if (!lostAdults && deaths.actives > 0) {
        lostAdults = true;
        expect(r.human.children + r.human.seniors).toBeCloseTo(0, 3);
      }
    }
    expect(lostAdults).toBe(true);
  });
});

/** @verifies docs/BACKLOG.md#O2-57 | docs/DAT.md §14.205 */
describe('The last living resident', () => {
  const target = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
  const read = async (id: string) => (await pool.query(`SELECT population,pop_children,pop_seniors,
    trades,config->'school' AS course,clock_deadlines,owner_id FROM bodies WHERE id=$1`, [id])).rows[0];
  const cells = async (id: string) => (await pool.query(
    "SELECT amount_t,rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource='fuel_cells'", [id])).rows[0];

  it('stores the new trades with the order and gives them to the new workshop hands without a school', async () => {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    await settle(home, { children: 0, actives: 100, seniors: 0 }, { forged: { actives: 100 } },
      { water: 100, fuel_cells: 100, silicon: 100, steel_l: 100 }, 'cold');
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'workshop',1,0,'active',28,'{}')`, [home]);
    const at = Date.now();
    await rebase(home, at);
    const original = await cells(home);
    await orderTrades(pool, playerId, home, target, at);
    // Inspect the committed row before any second rebase or detail request can repair it.
    const applied = await read(home);
    expect(applied.trades).toMatchObject({ target, active: { engineer: 100 } });
    expect(applied.trades.training).toBeUndefined();
    expect(applied.course).toBeNull();
    expect(await cells(home)).toEqual(original);
    const first = await planetDetail(pool, playerId, home, at);
    expect(first.survivalForecasts).toMatchObject({ oxygen: null, food: null, water: { deathAt: null } });
    expect(first.peoples.school?.plan).toBeUndefined();
    expect(first.worksStore.queue.some(w => w.id === SCHOOL_WORK)).toBe(false);
    await orderChassis(pool, playerId, home, 2, at);
    await run1('pop_daily', { bodyId: home }, at + DAY);
    const built = await read(home);
    expect(built.population).toBe(102);
    expect(built.trades.active.engineer).toBe(102);
    expect(built.course).toBeNull();
    expect(built.clock_deadlines).toEqual({});
    await pool.query("UPDATE planet_stock SET amount_t=0 WHERE body_id=$1 AND resource='water'", [home]);
    await rebase(home, at + DAY);
    const dry = await planetDetail(pool, playerId, home, at + DAY);
    expect(dry.peoples.forged.standby).toBe(102);
    expect(dry.peoples.next).toMatchObject({ supply: 'water', now: true });
    expect(dry.survivalForecasts.water?.deathAt).toBeNull();
    expect(dry.clockDeadlines).toEqual({});
  });

  async function mixedClass() {
    const { home, playerId } = await player();
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
    const seniors = VESS_DAYS.seniors;
    await settle(home, { children: 0, actives: 100, seniors }, { forged: { actives: 100 }, vess: { seniors } }, plenty, 'cold');
    await port(home);
    await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
      VALUES($1,'residential',1,1,'active',30,'{}')`, [home]);
    const at = Date.now();
    await pool.query('UPDATE bodies SET pop_as_of=$2,colonized_at=$2 WHERE id=$1', [home, new Date(at)]);
    await orderTrades(pool, playerId, home, target, at);
    expect(tradeTotal((await read(home)).trades.active)).toBe(0);
    await run1('pop_daily', { bodyId: home }, at + DAY);
    const opening = (await rebase(home, at + DAY))!;
    expect(opening.works.school).toMatchObject({ state: 'running', totalMs: DAY, doneMs: 0 });
    expect(opening.rates.flows.some(f => f.source.kind === 'training')).toBe(true);
    const when = at + DAY + DAY / 2;
    const lesson = (await rebase(home, when))!.works.school!;
    expect(lesson.doneMs).toBe(DAY / 2);
    return { home, playerId, when, seniors: seniors - 1 };
  }

  it('stops the bill at boarding, and restores the one-day class on the next order after return', async () => {
    const { home, playerId, when, seniors } = await mixedClass();
    const ship = await ark(playerId, home);
    const group = { children: 0, actives: 0, seniors, peoples: { vess: { seniors } } };
    const old = await cells(home);
    await transferSettlers(pool, playerId, ship, { ...group, direction: 'embark' }, { nowMs: when });
    const alone = await read(home);
    expect(alone.trades.active.engineer).toBe(99);
    expect(alone.trades.training).toBeUndefined();
    expect(alone.course).toBeNull();
    expect((await cells(home)).rate_t_per_day).toBeGreaterThan(old.rate_t_per_day);
    await transferSettlers(pool, playerId, ship, { ...group, direction: 'disembark' }, { nowMs: when });
    const changed = { ...target, engineer: 0, medic: 100 };
    await orderTrades(pool, playerId, home, changed, when);
    expect((await read(home)).trades.active.engineer).toBe(99);
    await run1('pop_daily', { bodyId: home }, when + DAY);
    const returned = (await rebase(home, when + DAY))!;
    expect(returned.works.school).toMatchObject({ state: 'running', totalMs: DAY, doneMs: 0 });
    expect(returned.trades.training?.medic).toBeGreaterThan(0);
    expect(returned.works.school!.price.fuel_cells).toBeGreaterThan(0);
  });

  it.each(['oxygen', 'food'] as const)('ends a class on the last %s loss with the owner and chassis intact', async good => {
    const { home, playerId, when } = await mixedClass();
    const keys = good === 'oxygen' ? ['oxygen'] : ['food_1', 'food_2', 'food_3'];
    await pool.query('UPDATE planet_stock SET amount_t=0 WHERE body_id=$1 AND resource=ANY($2::text[])', [home, keys]);
    await run1('stock_edge', { bodyId: home }, when);
    if (good === 'food') {
      const due = Date.parse((await read(home)).clock_deadlines.food);
      expect(due).toBe(when + CLOCK_DAYS.food * DAY);
      await run1('pop_clock', { bodyId: home, family: 'food' }, due);
    }
    const alone = await read(home);
    expect(alone.owner_id).toBe(playerId);
    expect(alone.population).toBe(100);
    expect(alone.trades.active.engineer).toBe(99);
    expect(alone.trades.training).toBeUndefined();
    expect(alone.course).toBeNull();
    expect(alone.clock_deadlines).toEqual({});
  });
});

/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @verifies docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
it('keeps new posts on standby until a docked hauler brings coolant', async () => {
  const { playerId, home, pilotShip } = await player();
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
  await settle(home, { children: 0, actives: 6.8, seniors: 47.2 }, { forged: { actives: 6.8, seniors: 47.2 } },
    { water: 0, fuel_cells: 0.7, silicon: 1 });
  await port(home);
  const { rows: [mine] } = await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe,config)
    VALUES($1,'mine',3,1,'active',1,'extract:ore','{}') RETURNING id`, [home]);
  await pool.query(`INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,'ore',100,100,now())
    ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=100`, [home]);
  await pool.query(`UPDATE ships SET cargo='{"water":1}',docked_at=now()-interval '2 days' WHERE id=$1`, [pilotShip.cargoShipId]);
  const at = Date.now();
  await rebase(home, at);
  const read = () => planetDetail(pool, playerId, home, at);
  const first = await read();
  expect(first.workforceAssignable).toBe(6);
  expect(first.peoples.forged.awakeShare).toBe(0);
  const quay = first.buildings.find(b => b.key === 'spaceport')!;
  await setBuildingSettings(pool, playerId, home, quay.id, { workforce: 2 }, at);
  await setBuildingSettings(pool, playerId, home, mine.id, { workforce: 4 }, at);
  await expect(setBuildingSettings(pool, playerId, home, mine.id, { workforce: 5 }, at)).rejects.toMatchObject({ code: 'workforce_invalid' });
  const dry = await read();
  expect(dry.demographics.onShift).toBeCloseTo(0, 9);
  expect(dry.buildings.find(b => b.id === mine.id)).toMatchObject({ workforce: 4, limiting: 'no_team', effBatchesPerDay: 0 });
  const service = dry.buildings.find(b => b.id === quay.id)!.service!;
  expect(service.standby).toBeCloseTo(2, 9);
  expect(service.lacks).toEqual(['water']);
  await transferCargo(pool, playerId, pilotShip.cargoShipId, { resource: 'water', tons: 1, direction: 'unload' }, { nowMs: at });
  const wet = await read();
  expect(wet.demographics.onShift).toBe(6);
  expect(wet.buildings.find(b => b.id === mine.id)!.effBatchesPerDay).toBeGreaterThan(0);
  expect(wet.buildings.find(b => b.id === quay.id)?.service).toMatchObject({ standby: 0, lacks: [] });
});
