/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/SCHEMA.md §118 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §8/9/20/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  debrisLossDays, driveAfter, ENGINE_TRAVEL, HULLS, JUNK_DECAY_KEEP_PER_DAY as keep, JUNK_LAST_POINT_SHARE, junkHitHp,
  junkHitLeaves, junkWearDrive, junkWearHpPerDay, junkWearMost, starIsFlaring,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { planCombatPath } from '../../src/services/combatWatch.js';
import { settleStarHarvest, startHarvest, stopHarvest } from '../../src/services/harvest.js';
import { collectJunk, depositJunkAt } from '../../src/services/junk.js';
import { UNDRAWN_FLARE_FRACTION } from '../../src/sim/hazardGrid.js';
import { fleet, moveShip } from '../../src/services/ships.js';
import { evalShipHull, rebaseShipHull } from '../../src/sim/shipDrain.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const day = gameDaysToRealMs(1, config.TIME_SCALE);
const hp = HULLS.cargo_s.armorHp;
/** These freighters fly on a cold engine, which wears more in the field of a star. */
const cold = ENGINE_TRAVEL.cold.wear;
const plates = ['ballast_shielding'];
const most = junkWearMost();
/** Above the ceiling of a hit, so also above the ceiling of the daily wear. */
const DENSE = 200;
/** HP taken in orbit by a field below the ceiling of the wear, while it thins. */
const ground = (tonnes: number, days: number) => junkWearHpPerDay(tonnes) * (1 - keep ** days) / -Math.log(keep);
/** Days for the densest field alone to finish a hull. */
const finish = (left: number, drive = junkWearDrive(DENSE)) => debrisLossDays(left, -most, drive, most)!;
const hull = async (id: string) => (await pool.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
const rebase = (id: string, at: number) => combatTransaction(pool, async c =>
  rebaseShipHull(c, (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0], at));
const deposit = (s: CombatSite, dx: number, amount: number, at = s.now) =>
  combatTransaction(pool, c => depositJunkAt(c, s.x + dx, s.y, amount, at));

async function site(dx = -12, initial = hp) {
  const s = new CombatSite(pool);
  const owner = await s.player();
  const id = await s.ship(owner, 'Spar', { category: 'cargo', size: 's', dx, crew: 1, hp: initial });
  const fly = (to = 12) => moveShip(pool, owner, id, { x: s.x + to, y: s.y },
    { nowMs: s.now, timeScale: config.TIME_SCALE });
  const star = async (x = 0, stock = 4, radius = 20) => {
    const row = await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,
          star_fuel_stock,star_fuel_initial,star_fuel_as_of)
       VALUES ('star','Corona',$1,$2,$3,'s','cold',$4,$5,100,$6) RETURNING *`,
      [s.x + x, s.y, randomUUID(), radius, stock, new Date(s.now)]);
    return row!;
  };
  const hole = (x = 0) => s.row(
    "INSERT INTO bodies(body_type,name,x,y,seed) VALUES ('black_hole','Well',$1,$2,$3) RETURNING *",
    [s.x + x, s.y, randomUUID()]);
  return { s, owner, id, fly, star, hole };
}

it('processes the real queue one event at a time through impact, ignition and arrival', async () => {
  const { processDueEvents } = await import('../../src/sim/events.js');
  const { baseHandlers } = await import('../../src/sim/handlers.js');
  const { s, owner, id, star, fly } = await site();
  const rest = await s.ship(owner,'Rest',{category:'cargo',size:'s',dx:5});
  const sun = await star(0,6,0);
  await rebase(rest,s.now);
  await combatTransaction(pool,c => settleStarHarvest(c,sun,s.now,-2));
  await deposit(s,-6,16);
  const { arrivesAt } = await fly();
  const handlers = baseHandlers(config.TIME_SCALE);
  const horizon = {nowMs:arrivesAt.getTime(),batchSize:1};
  const drained = await processDueEvents(pool,handlers,horizon);
  expect(drained.failed).toBe(0);
  expect(drained.processed).toBeGreaterThanOrEqual(3);
  const first = day/2 + (starIsFlaring(5,100,UNDRAWN_FLARE_FRACTION)?0:1);
  const expected = hp - junkHitHp(16 * keep**0.25) - 4 * (17/24 - first/day);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected,7);
  expect(evalShipHull(await hull(rest),arrivesAt.getTime()).hp).toBeCloseTo(hp-4*(1-first/day),7);
  expect(await processDueEvents(pool,handlers,horizon)).toEqual({processed:0, failed:0});
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'",[id])).toBe(1);
});

it('prices every overlapping zone, a real climate chord and two plated impacts once on arrival', async () => {
  const { s, id, star, hole, fly } = await site();
  await star();
  await hole();
  await deposit(s, -6, 30);
  await deposit(s, 6, 15);
  await pool.query(`UPDATE ships SET accessories='["ballast_shielding","flare_dampers"]' WHERE id=$1`, [id]);
  const { arrivesAt } = await fly();
  expect(arrivesAt.getTime()).toBe(s.now + day);
  // A late worker or a turn can reach the same interval before its pending watches.
  const arrival = await s.edge('ship_arrival', { shipId: id });
  const expected = hp - 4 * (20 * cold + 10 + 10) / 24 * 0.5
    - junkHitHp(30 * keep ** 0.25, plates) - junkHitHp(15 * keep ** 0.75, plates);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected, 7);
  await s.apply(arrival);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected, 7);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'", [id])).toBe(2);
});

it('does not debit an origin or destination cell as a crossing, and starts the stopped rate on arrival', async () => {
  const { s, id, fly } = await site();
  await deposit(s, -12, 30);
  await deposit(s, 12, 20);
  await rebase(id, s.now);
  const { arrivesAt } = await fly(12.25);
  expect(await s.count("SELECT 1 FROM events WHERE kind='combat_crossing' AND payload->>'ship'=$1", [id])).toBe(0);
  await s.edge('ship_arrival', { shipId: id });
  const ship = await hull(id);
  expect(ship.hull_hp).toBe(hp);
  const left = 20 * keep ** ((arrivesAt.getTime() - s.now) / day);
  expect(ship.hull_wear_hp_per_day).toBeCloseTo(-junkWearHpPerDay(left), 9);
  expect(evalShipHull(ship, arrivesAt.getTime() + day/2).hp).toBeCloseTo(hp - ground(left, 0.5), 9);
});

it('keeps the mass at entry across losses before and after passage, duplicate plans and redelivery', async () => {
  const { s, id, fly } = await site();
  await fly();
  await deposit(s, 0, 10, s.now + day / 4);
  await deposit(s, 0, 10, s.now + day / 4);
  await combatTransaction(pool, c => planCombatPath(c, id, s.now + day / 4));
  await deposit(s, 0, 80, s.now + day * 0.75);
  const event = await s.edge('combat_crossing', { ship: id });
  expect(event.dueAt.getTime()).toBe(s.now + day / 2);
  const expected = hp - junkHitHp(20 * keep ** 0.25);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected, 8);
  await s.apply(event);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected, 8);
  await s.edge('ship_arrival', { shipId: id });
  expect((await hull(id)).hull_hp).toBeCloseTo(expected, 8);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'", [id])).toBe(1);
});

it('a scoop before passage prevents the hit, a scoop after it cannot undo the hit', async () => {
  for (const late of [false, true]) {
    const { s, id, owner, fly } = await site();
    const tug = await s.ship(owner, 'Picker', { category: 'cargo', size: 's', crew: 1 });
    await pool.query('UPDATE ships SET junk_collector=true WHERE id=$1', [tug]);
    await deposit(s, 0, 2);
    await fly();
    const result = await collectJunk(pool, owner, tug, { nowMs: s.now + day * (late ? 0.75 : 0.25) });
    expect(result.fieldLeftT).toBe(0);
    await s.edge('ship_arrival', { shipId: id });
    expect((await hull(id)).hull_hp).toBeCloseTo(hp - (late ? junkHitHp(2 * Math.sqrt(keep)) : 0), 8);
  }
});

it('settles only the flown interval at a turn, including an overdue impact and no second debit', async () => {
  const { chargeLeg } = await import('../../src/sim/legHazards.js');
  const { s, id, star, fly } = await site();
  await star();
  await deposit(s, -6, 10);
  await deposit(s, 6, 10);
  await fly();
  const charge = (from: number, to: number) => combatTransaction(pool, async c => {
    const row = (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0];
    return chargeLeg(c, row, s.now + from * day, s.now + to * day);
  });
  const half = hp - 4 * (10 * cold + 5) / 24 - junkHitHp(10 * keep ** 0.25);
  expect(await charge(0, 0.5)).toBeCloseTo(half, 8);
  expect(await charge(0, 0.5)).toBeCloseTo(half, 8);
  await s.edge('combat_crossing', { ship: id });
  expect((await hull(id)).hull_hp).toBeCloseTo(half, 8);
  expect(await charge(0.5, 1)).toBeCloseTo(half - 4 * (10 * cold + 5) / 24 - junkHitHp(10 * keep ** 0.75), 8);
});

it('never finishes a hull in flight: the toll of a star, then the densest field, leave the last point', async () => {
  const { s, id, star, fly } = await site(-12, 2);
  await star();
  await deposit(s, 0, DENSE);
  await fly();
  await s.edge('combat_crossing', { ship: id });
  expect((await hull(id)).hull_hp).toBe(1);
  await s.edge('ship_arrival', { shipId: id });
  expect(await hull(id)).toMatchObject({ status: 'idle', hull_hp: 1 });
  expect(await s.count('SELECT 1 FROM npcs WHERE bound_host_id=$1', [id])).toBe(1);
  const field = await s.row('SELECT amount_t,as_of FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [2*s.x,2*s.y]);
  expect(field).toEqual({ amount_t: DENSE, as_of: new Date(s.now) });
});

it('applies the stopped rule to every source and preserves independent rig, plating and damper rates', async () => {
  const { s, id, owner, star, hole } = await site(0);
  const sun = await star(2.5);
  await hole();
  await deposit(s, 0, 30);
  await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["ballast_shielding","flare_dampers"]'
                     WHERE id=$1`, [id]);
  await startHarvest(pool, owner, id, sun.id, { nowMs: s.now });
  // 20 heat + 3 separately damped radiative sources + the debris behind plating.
  const debris = junkWearHpPerDay(30, plates);
  expect((await hull(id)).hull_wear_hp_per_day).toBeCloseTo(-26 - debris, 8);
  expect((await fleet(pool, owner, s.now))[0]!.hull.kineticPerDay).toBeCloseTo(debris, 9);
  await stopHarvest(pool, owner, id, { nowMs: s.now });
  expect((await hull(id)).hull_wear_hp_per_day).toBeCloseTo(-6 - debris, 8);
});

it('wears an unwatched neighbour for two months before it is lost, and spares the ship that leaves', async () => {
  const { s, id, owner, fly, hole } = await site(0, 1);
  const other = await s.ship(owner, 'Wake', { category: 'cargo', size: 's', hp: 1 });
  await hole();
  await deposit(s, 0, DENSE);
  expect((await hull(id)).hull_wear_hp_per_day).toBeCloseTo(-most, 12);
  await fly();
  expect(await s.count("SELECT 1 FROM events WHERE kind='debris_loss' AND payload->>'shipId'=$1", [id])).toBe(0);
  const loss = await s.edge('debris_loss', { shipId: other });
  expect(Math.abs(loss.dueAt.getTime() - (s.now + day * finish(1)))).toBeLessThanOrEqual(1);
  expect(loss.dueAt.getTime()).toBeGreaterThanOrEqual(s.now + day * 60 - 1);
  expect(await hull(other)).toBeUndefined();
  // A hull worn away is no battle: the field gains nothing.
  expect((await s.row('SELECT amount_t FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [2*s.x,2*s.y]))!.amount_t).toBe(DENSE);
  await s.apply(loss);
  await s.edge('ship_arrival', { shipId: id });
  expect((await hull(id)).hull_hp).toBe(1);
});

it('schedules ignition, exposes ships already stopped on the rim, and clips the moving radio interval', async () => {
  const { s, owner, id, fly, star } = await site();
  const sun = await star(0, 6, 0);
  const rim = await s.ship(owner, 'Rim', { category: 'cargo', size: 's', dx: 5 });
  const distant = await s.ship(owner, 'Out', { category: 'cargo', size: 's', dx: 5.01 });
  const adapted = await s.ship(owner, 'Radio', { category: 'cargo', size: 's', dx: 1 });
  await pool.query('UPDATE ships SET shield_radio=true WHERE id=$1', [adapted]);
  for (const ship of [rim, distant, adapted]) await rebase(ship, s.now);
  await combatTransaction(pool, c => settleStarHarvest(c, sun, s.now, -2));
  await fly();
  const flare = await s.edge('star_flare', { bodyId: sun.id });
  // The neighbouring attribution unit owns the strict threshold comparison.
  const boundary = s.now + day / 2 + (starIsFlaring(100 * UNDRAWN_FLARE_FRACTION, 100, UNDRAWN_FLARE_FRACTION) ? 0 : 1);
  expect(flare.dueAt.getTime()).toBe(boundary);
  const ship = await hull(rim);
  expect(ship.hull_as_of.getTime()).toBe(boundary);
  expect(ship.hull_hp).toBe(hp);
  expect(ship.hull_wear_hp_per_day).toBe(-4);
  expect((await hull(distant)).hull_wear_hp_per_day).toBe(0);
  expect((await hull(adapted)).hull_wear_hp_per_day).toBe(0);
  // Changing the draw rate after ignition must not move that boundary.
  await combatTransaction(pool, async c => settleStarHarvest(c,
    (await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [sun.id])).rows[0], s.now + day*0.75, 2));
  await s.apply(flare);
  await s.edge('ship_arrival', { shipId: id });
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - 4 * (17/24 - (boundary-s.now)/day), 7);
  expect(evalShipHull(await hull(rim), s.now + day).hp).toBeCloseTo(hp - 4 * (1-(boundary-s.now)/day), 7);
});

it('cancels a forecast when harvesting ends early and ignores stale flares', async () => {
  const { s, id, star } = await site(0);
  const sun = await star(0, 6, 0);
  await rebase(id, s.now);
  await combatTransaction(pool, c => settleStarHarvest(c, sun, s.now, -2));
  const pending = await s.edge('star_flare', { bodyId: sun.id }, false);
  await combatTransaction(pool, async c => settleStarHarvest(c,
    (await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [sun.id])).rows[0], s.now + day/4, 2));
  expect(await s.count("SELECT 1 FROM events WHERE kind='star_flare' AND payload->>'bodyId'=$1", [sun.id])).toBe(0);
  await s.apply(pending);
  expect((await hull(id)).hull_wear_hp_per_day).toBe(0);
});

it('uses the current scope for the review, never exposing a hidden field, contact or flare schedule', async () => {
  const api = await buildServer({ pool, config });
  try {
    expect((await api.inject({ method:'GET', url:'/galaxy' })).statusCode).toBe(401);
    const auth = await api.inject({ method:'POST', url:'/auth/register', payload: {
      email: randomUUID() + '@test.local', password: randomUUID(), displayName: 'Aries', politics: 'industrialist',
    }});
    expect(auth.statusCode).toBe(201);
    const raw = auth.headers['set-cookie'];
    const headers = { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! };
    const get = async (url: string) => (await api.inject({ method:'GET', url, headers })).json();
    const hauler = (await get('/fleet')).ships.find((row: pg.QueryResultRow) => row.hullCategory==='cargo');
    const { s, star, hole } = await site();
    const visible = await star(1);
    const hidden = await hole(30);
    await deposit(s, 4, 8);
    await deposit(s, 30, 8);
    await pool.query("UPDATE ships SET x=$2,y=$3,docked_body_id=NULL,status='idle' WHERE id=$1",
      [hauler.id, s.x, s.y]);
    await rebase(hauler.id, Date.now());
    const sky = await get('/galaxy');
    const local = sky.bodies.find((b: pg.QueryResultRow) => b.id===visible.id);
    expect(local).toMatchObject({ flaring:true, starFieldPc:10 });
    expect(Object.keys(local).join(' ')).not.toMatch(/stock|initial|flareAt|asOf|rate/i);
    expect(JSON.stringify(sky)).not.toContain(hidden!.id);
    const scrap = sky.junkFields.filter((f: pg.QueryResultRow) => f.y===s.y+0.25 && Math.abs(f.x-s.x)<40);
    expect(scrap).toHaveLength(1);
    expect(scrap[0].x).toBe(s.x+4.25);
    expect((await get('/fleet')).ships.find((row: pg.QueryResultRow) => row.id===hauler.id).hull.kineticPerDay).toBe(0);
    await pool.query("UPDATE ships SET x=x+1000 WHERE id=$1", [hauler.id]);
    const lost = await get('/galaxy');
    expect(JSON.stringify(lost)).not.toContain(visible.id);
    expect(JSON.stringify(lost)).not.toContain(scrap[0].id);
  } finally { await api.close(); }
});

it('freezes the departure rate and materialises exactly the stopped portion, even when the worker is late', async () => {
  const { s, owner, id } = await site(0);
  await deposit(s, 0, 20);
  await rebase(id, s.now);
  await moveShip(pool, owner, id, { x:s.x + 24, y:s.y },
    { nowMs:s.now + day/4, timeScale:config.TIME_SCALE });
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - ground(20, 0.25), 6);
  expect((await hull(id)).hull_wear_hp_per_day).toBe(0);
  await s.edge('ship_arrival', { shipId:id });
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - ground(20, 0.25), 6);
});

it('preserves the first half of a flight after a nova removes the star behind it', async () => {
  const { s, id, fly, star } = await site();
  const sun = await star(-6, 4, 6);
  await combatTransaction(pool, c => settleStarHarvest(c, sun, s.now, -5));
  await fly();
  await s.edge('star_supernova', { bodyId:sun.id });
  expect(await s.row('SELECT id FROM bodies WHERE id=$1', [sun.id])).toBeUndefined();
  await s.edge('ship_arrival', { shipId:id });
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - 4 * (6 * cold + 10) / 24, 7);
});

it('charges exterior escorts with their own plating and radio shields, leaving berthed guests intact', async () => {
  const { s, owner, id, fly, hole } = await site();
  await hole();
  await deposit(s, 0, 30);
  await fly();
  const escort = await s.ship(owner,'Escort',{category:'cargo',size:'s',dx:-12,hp});
  const passenger = await s.ship(owner,'Passenger',{category:'cargo',size:'s',dx:-12,hp});
  await pool.query("UPDATE ships SET crusader_infra='{}'::jsonb WHERE id=$1", [id]);
  await pool.query(`UPDATE ships SET follow_ship_id=$1,created_at=$2,shield_radio=true,accessories='["ballast_shielding"]',
    status=CASE WHEN id=$3 THEN 'hovering' ELSE 'docked' END WHERE id IN ($3,$4)`, [id,new Date(s.now),escort,passenger]);
  await s.edge('combat_crossing',{ship:id});
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - junkHitHp(30 * Math.sqrt(keep), plates),7);
  await s.edge('ship_arrival',{shipId:id});
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - junkHitHp(30 * Math.sqrt(keep), plates),7);
  expect((await hull(passenger)).hull_hp).toBe(hp);
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - 4 * 10 / 24 - junkHitHp(30 * Math.sqrt(keep)),7);
});

it('keeps a worn carrier and its escort together through every field of the way', async () => {
  const { s, owner, id, fly, hole } = await site(-12, 2);
  await hole();
  await deposit(s, 0, 30);
  await deposit(s, 6, 60);
  await fly();
  const escort = await s.ship(owner,'Keeper',{category:'cargo',size:'s',dx:-12,hp});
  await pool.query("UPDATE ships SET crusader_infra='{}'::jsonb WHERE id=$1", [id]);
  await pool.query(`UPDATE ships SET follow_ship_id=$1,created_at=$2,status='hovering' WHERE id=$3`,
    [id,new Date(s.now),escort]);
  await s.edge('combat_crossing',{ship:id});
  expect(await hull(id)).toMatchObject({status:'transit', hull_hp:1});
  await s.edge('ship_arrival',{shipId:id});
  expect(await hull(id)).toMatchObject({status:'idle', hull_hp:1});
  const beside = await hull(escort);
  expect(beside).toMatchObject({status:'hovering', follow_ship_id:id});
  expect(beside.hull_hp).toBeCloseTo(
    hp - 4 * 10 / 24 - junkHitHp(30 * Math.sqrt(keep)) - junkHitHp(60 * keep ** 0.75),7);
});

it('keeps the production flight and chart queries indexable on the actual PostgreSQL schema', async () => {
  const { bodiesAlong, fieldsAlong, movingGrid, stoppedNear } = await import('../../src/sim/hazardGrid.js');
  const { visibleBodies } = await import('../../src/services/world.js');
  const { visibleJunkFields } = await import('../../src/services/junk.js');
  const c = await pool.connect();
  const p = { x: 63.95, y: -64 }, q = { x: 64.2, y: -65 };
  const id = randomUUID();
  try {
    await c.query('BEGIN');
    // Tiny fixtures normally favour scans. Verify expression eligibility
    // with the exact SQL and parameters used by the services (as in grid.test).
    // On a nearly empty table the planner may walk the primary key, already in
    // the order asked. A filled one, rolled back, always reads by condition.
    const { id: model } = await site(0, 1);
    await c.query(`INSERT INTO ships SELECT (jsonb_populate_record(s,jsonb_build_object(
        'id',gen_random_uuid(),'x',g*64,'y',g*64))).*
      FROM ships s, generate_series(1,3000) g WHERE s.id=$1`, [model]);
    await c.query('ANALYZE bodies');
    await c.query('ANALYZE ships');
    await c.query('SET LOCAL enable_seqscan = off');
    const plans: string[][] = [];
    function indexesIn(plan: pg.QueryResultRow): string[] {
      const current = plan['Index Cond'] ? [String(plan['Index Name'])] : [];
      return current.concat((plan.Plans ?? []).flatMap(indexesIn));
    }
    const explain = {
      async query(sql:string, args:unknown[]) {
        const plan = await c.query('EXPLAIN (FORMAT JSON) '+sql, args);
        plans.push(indexesIn(plan.rows[0]['QUERY PLAN'][0].Plan));
        return { rows: [] };
      },
    } as unknown as pg.PoolClient & pg.Pool;
    await bodiesAlong(explain,p,q,0);
    await fieldsAlong(explain,p,q);
    await stoppedNear(explain,p,5);
    await explain.query('SELECT id FROM ships WHERE '+movingGrid,[p.x,p.y,0.25]);
    await visibleJunkFields(explain,id,{baseSkyPc:60,telescopePcPerLevel:200,probePc:60,shipPc:20});
    await visibleBodies(explain,id);
    const indexes = ['bodies_grid','junk_fields_cell_x_cell_y_key','ships_contact_grid',
      'ships_hazard_routes','junk_fields_cell_x_cell_y_key','bodies_grid'];
    expect(plans).toHaveLength(indexes.length);
    for (const [i,index] of indexes.entries()) {
      expect(plans[i], index+' in scan '+i).toContain(index);
    }
  } finally { await c.query('ROLLBACK'); c.release(); }
});

it('does not let a late command fly a ship that the debris has already worn away', async () => {
  const { s, owner, id } = await site(0, 0.01);
  await deposit(s,0,DENSE);
  await expect(moveShip(pool, owner, id, {x:s.x+12, y:s.y},
    {nowMs:s.now + day * 0.75,timeScale:config.TIME_SCALE})).rejects.toMatchObject({code:'not_available'});
  await s.edge('debris_loss',{shipId:id});
  expect(await hull(id)).toBeUndefined();
});

it('settles a flare that is already due when the order to leave reaches the lock first', async () => {
  const { s, owner, id, star } = await site(0);
  const sun = await star(0,6,0);
  await rebase(id,s.now);
  await combatTransaction(pool,c => settleStarHarvest(c,sun,s.now,-2));
  const event = await s.edge('star_flare',{bodyId:sun.id},false);
  const launch = s.now + day * 0.75;
  await moveShip(pool,owner,id,{x:s.x+12,y:s.y},{nowMs:launch,timeScale:config.TIME_SCALE});
  const expected = hp - 4 * (launch - event.dueAt.getTime()) / day;
  expect((await hull(id)).hull_hp).toBeCloseTo(expected,7);
  await s.apply(event);
  expect((await hull(id)).hull_hp).toBeCloseTo(expected,7);
});

it('honours a paid crossing on a leg started before the hazard cursor was installed', async () => {
  const { s, id, owner, fly, star } = await site();
  await star();
  await deposit(s,0,10);
  await fly();
  const hit = await s.edge('combat_crossing',{ship:id},false);
  const oldHp = hp - 5 * Math.sqrt(0.9);
  // Before the upgrade, crossings debited debris only. The climate
  // chord remained due at arrival even after a combat HP write.
  await pool.query('UPDATE events SET processed_at=now() WHERE id=$1',[hit.id]);
  await pool.query(`UPDATE ships SET hazard_as_of=NULL, hull_hp=$2, hull_as_of=$3 WHERE id=$1`,
    [id,oldHp,hit.dueAt]);
  await pool.query(`INSERT INTO combat_reports(player_id,incident_id,event_at,kind,title,detail)
    VALUES($1,$2,$3,'hazard','Debris crossing','Paid')`,[owner,id,hit.dueAt]);
  await s.edge('ship_arrival',{shipId:id});
  expect((await hull(id)).hull_hp).toBeCloseTo(oldHp-4*(20*cold+10)/24,7);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'",[id])).toBe(1);
});

it('upgrades a populated save with an active draw and a hull holding in debris', async () => {
  const { readFile } = await import('node:fs/promises');
  const { baseHandlers } = await import('../../src/sim/handlers.js');
  const migration = await readFile(new URL('../../migrations/101_flight_hazards.sql',import.meta.url),'utf8');
  const { s, id, star } = await site(0, 0.01);
  const sun = await star(4,6,0);
  await deposit(s,0,DENSE);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    // Shadow the service tables for this connection only. All other
    // tests retain the schema built by the normal migration runner.
    await c.query(`
      CREATE TEMP TABLE bodies AS SELECT * FROM public.bodies WHERE false;
      CREATE TEMP TABLE ships AS SELECT * FROM public.ships WHERE false;
      CREATE TEMP TABLE events (LIKE public.events INCLUDING DEFAULTS);
    `);
    await c.query('INSERT INTO bodies SELECT * FROM public.bodies WHERE id=$1',[sun.id]);
    await c.query('INSERT INTO ships SELECT * FROM public.ships WHERE id=$1',[id]);
    await c.query(`
      ALTER TABLE pg_temp.bodies DROP COLUMN star_flare_at;
      ALTER TABLE pg_temp.ships DROP COLUMN hazard_as_of, DROP COLUMN hull_kinetic_hp_per_day,
        DROP COLUMN hull_repair_hp_per_day;
      UPDATE bodies SET star_fuel_rate_u_per_day=-2;
    `);
    await c.query(`INSERT INTO events(kind,due_at,payload) VALUES('star_supernova',$1,$2)`,
      [new Date(s.now+day*3),{bodyId:sun.id}]);
    await c.query(migration);
    const handlers = baseHandlers(config.TIME_SCALE);
    const initial = await c.query("SELECT * FROM events WHERE kind<>'star_supernova' ORDER BY due_at,id");
    expect(initial.rows.length).toBeGreaterThan(0);
    for (const e of initial.rows) {
      await handlers[e.kind]!(c,{...e,dueAt:e.due_at});
      await c.query('UPDATE events SET processed_at=now() WHERE id=$1',[e.id]);
    }
    const at = (await c.query('SELECT star_flare_at FROM bodies')).rows[0].star_flare_at;
    expect(at.getTime()).toBe(s.now + day/2 + (starIsFlaring(5,100,UNDRAWN_FLARE_FRACTION)?0:1));
    expect((await c.query('SELECT hull_kinetic_hp_per_day AS rate FROM ships')).rows[0].rate).toBeGreaterThan(0);
    const pending = (await c.query('SELECT kind FROM events WHERE processed_at IS NULL ORDER BY kind')).rows;
    expect(pending.map(r=>r.kind)).toEqual(['debris_loss','star_flare','star_supernova']);
  } finally { await c.query('ROLLBACK'); c.release(); }
});


it('reports only the slow wear of the debris once the other tolls have reached the last point', async () => {
  const { s, id, hole, owner } = await site(0,2);
  await hole();
  await deposit(s,0,DENSE);
  await rebase(id,s.now);
  expect((await fleet(pool,owner,s.now))[0]!.hull.wearPerDay).toBeCloseTo(4 + most, 9);
  const below = (await fleet(pool,owner,s.now + day*0.4))[0]!.hull;
  // Both sources take the first point, then only the field goes on, more slowly.
  expect(below.hp).toBe(1);
  expect(below.kineticPerDay).toBeCloseTo(junkWearDrive(DENSE) * keep ** 0.4, 9);
  expect(below.wearPerDay).toBeCloseTo(most * JUNK_LAST_POINT_SHARE, 9);
  await s.edge('debris_loss',{shipId:id});
  expect(await hull(id)).toBeUndefined();
});

it('ignores a watch for a leg replaced at the turn and charges the new heading from the turn', async () => {
  const { chargeLeg } = await import('../../src/sim/legHazards.js');
  const { s,id,fly,hole } = await site();
  await hole();
  await deposit(s,6,60);
  await fly();
  const stale = await s.edge('combat_crossing',{ship:id},false);
  const turn = s.now + day/2;
  await combatTransaction(pool,async c => {
    const row = (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE',[id])).rows[0];
    await chargeLeg(c,row,s.now,turn);
    await c.query(`UPDATE ships SET origin_x=$2, dest_x=$2, dest_y=$3, departed_at=$4 WHERE id=$1`,
      [id,s.x,s.y+12,new Date(turn)]);
  });
  const a = hp - 4 * 5/24;
  expect((await hull(id)).hull_hp).toBeCloseTo(a,7);
  await s.apply(stale);
  expect((await hull(id)).hull_hp).toBeCloseTo(a,7);
  await s.edge('ship_arrival',{shipId:id});
  expect((await hull(id)).hull_hp).toBeCloseTo(hp-4*10/24,7);
});

it('settles a real player turn once for the ship and its escort, impact included, then starts a clean leg', async () => {
  const { s, owner, id, fly, hole } = await site();
  await hole();
  await deposit(s, -6, 20);
  await deposit(s, 6, 60);
  const escort = await s.ship(owner, 'Wing', { category: 'cargo', size: 's', dx: -12, hp });
  await pool.query("UPDATE ships SET crusader_infra='{}'::jsonb WHERE id=$1", [id]);
  await pool.query(`UPDATE ships SET follow_ship_id=$1,created_at=$2,status='hovering',accessories='["ballast_shielding"]' WHERE id=$3`,
    [id, new Date(s.now), escort]);
  await fly();
  await s.edge('combat_crossing', { ship: id });
  const stale = await s.edge('ship_arrival', { shipId: id }, false);
  const turn = s.now + day / 2;
  const view = (await fleet(pool, owner, turn)).find(v => v.id === id)!;
  expect(view.hull.paidThrough).toBe(s.now + day / 4);
  const second = await moveShip(pool, owner, id, { x: s.x, y: s.y + 12, legId: view.mission!.payment!.id },
    { nowMs: turn, timeScale: config.TIME_SCALE });
  // Five parsecs in the zone, one half day in all, plus one impact at entry.
  const kinetic = junkHitHp(20 * keep ** 0.25), zone = 4 * 5 / 24;
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - zone - kinetic, 7);
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - zone - kinetic / 2, 7);
  expect((await hull(id)).hazard_as_of.getTime()).toBe(turn);
  expect(await s.count("SELECT 1 FROM events WHERE kind='combat_crossing' AND processed_at IS NULL AND payload->>'ship'=$1", [id])).toBe(0);
  await s.apply(stale);
  expect((await hull(id)).status).toBe('transit');
  await s.edge('ship_arrival', { shipId: id });
  // The rest of the zone is paid on the new heading only.
  const daily = 4 * (second.arrivesAt.getTime() - turn) / day;
  expect((await hull(id)).hull_hp).toBeCloseTo(hp - zone - kinetic - daily * 5 / 12, 7);
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - zone - kinetic / 2 - daily * 5 / 12, 7);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'", [id])).toBe(1);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'", [escort])).toBe(1);
});

it('refuses a turn over an impact that is due and leaves the leg, hull and plans as they were', async () => {
  const { s, owner, id, fly } = await site(-12, 4);
  await deposit(s, 0, 30);
  await fly();
  const before = await hull(id);
  await expect(moveShip(pool, owner, id, { x: s.x, y: s.y + 12 }, { nowMs: s.now + day * 0.75, timeScale: config.TIME_SCALE }))
    .rejects.toMatchObject({ code: 'not_available' });
  expect(await hull(id)).toEqual(before);
  await s.edge('combat_crossing', { ship: id });
  expect((await hull(id)).hull_hp).toBeCloseTo(4 - junkHitHp(30 * Math.sqrt(keep)), 8);
  expect(await s.count("SELECT 1 FROM combat_reports WHERE incident_id=$1 AND kind='hazard'", [id])).toBe(1);
});

it('moves the end of an unwatched hull when the Nox winch starts and stops above the same cell', async () => {
  const { startWinch, stopWinch } = await import('../../src/services/nox.js');
  const { NOX_MATERIAL, noxWearPerDay } = await import('@atg/shared');
  const { s, owner, id } = await site(0, 2);
  const world = await s.planet(owner);
  await pool.query("UPDATE bodies SET climate='poison' WHERE id=$1", [world]);
  await pool.query('INSERT INTO deposits(body_id,resource,initial_t,amount_t) VALUES($1,$2,30,30)',
    [world, NOX_MATERIAL]);
  await pool.query(`UPDATE ships SET status='hovering',hover_body_id=$2,harvest_rig=true,
    accessories='["harvest_rig"]'::jsonb WHERE id=$1`, [id, world]);
  await deposit(s, 0, DENSE);
  const deadline = async () => (await s.row(`SELECT due_at FROM events WHERE kind='debris_loss'
    AND processed_at IS NULL AND payload->>'shipId'=$1`, [id]))!.due_at.getTime();
  const near = async (days: number) =>
    expect(Math.abs(await deadline() - (s.now + day * days))).toBeLessThanOrEqual(2);
  await near(finish(2));
  const { work } = await startWinch(pool, owner, id, world, 1, s.now);
  const toxic = noxWearPerDay(hp, false), drive = junkWearDrive(DENSE);
  // Both sources take the first point. Only the debris takes the last one.
  await near(debrisLossDays(2, -most, drive, most, { days: (work.due - work.started) / day, wearPerDay: toxic })!);
  await stopWinch(pool, owner, id, work.id, s.now + day / 20);
  const basis = 2 - (toxic + most) / 20;
  expect((await hull(id)).hull_hp).toBeCloseTo(basis, 8);
  await near(1/20 + finish(basis, driveAfter(drive, 1/20)));
  expect(await s.count("SELECT 1 FROM events WHERE kind='debris_loss' AND payload->>'shipId'=$1", [id])).toBe(1);
});

it('lets a thinning field wear a hull only by what is left of it, long after it has dissipated', async () => {
  const { s, id } = await site(0);
  await deposit(s, 0, 10);
  // The whole field is worth under two HP and can never finish this hull.
  const total = junkWearHpPerDay(10) / -Math.log(keep);
  expect(total).toBeLessThan(2);
  expect(await s.count("SELECT 1 FROM events WHERE kind='debris_loss' AND payload->>'shipId'=$1", [id])).toBe(0);
  expect(evalShipHull(await hull(id), s.now + day * 10).hp).toBeCloseTo(hp - total * (1 - keep ** 10), 9);
  expect(evalShipHull(await hull(id), s.now + day * 4000).hp).toBeCloseTo(hp - total, 6);
  // Settling in the middle gives the same hull as one long reading.
  await rebase(id, s.now + day * 3);
  expect(evalShipHull(await hull(id), s.now + day * 10).hp).toBeCloseTo(hp - total * (1 - keep ** 10), 9);
});

it('two losses in one cell at once both leave their debris, and each hull ends at the full rate', async () => {
  const { s, id } = await site(0);
  const rival = await s.player();
  const other = await s.ship(rival, 'Rival', { category: 'cargo', size: 's', crew: 1 });
  await deposit(s, 0, 10);
  const gate = await pool.connect();
  const cell = [Math.floor(s.x * 2), Math.floor(s.y * 2)];
  let results: PromiseSettledResult<unknown>[];
  try {
    await gate.query('BEGIN');
    await gate.query('SELECT 1 FROM junk_fields WHERE cell_x=$1 AND cell_y=$2 FOR UPDATE', cell);
    const settled = Promise.allSettled([id, other].map(ship => combatTransaction(pool, async c => {
      await c.query('SELECT 1 FROM ships WHERE id=$1 FOR UPDATE', [ship]);
      await depositJunkAt(c, s.x, s.y, 10, s.now);
    })));
    // Both fights now hold their own hull and queue for the same field.
    for (;;) {
      const waiting = await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");
      if (waiting.rowCount! >= 2) break;
      await new Promise(r => setTimeout(r, 10));
    }
    await gate.query('COMMIT');
    results = await settled;
  } finally { gate.release(); }
  expect(results.map(r => r.status)).toEqual(['fulfilled', 'fulfilled']);
  for (;;) {
    const { rows: [due] } = await pool.query("SELECT 1 FROM events WHERE kind='hazard_rebase' AND processed_at IS NULL AND payload ? 'x' LIMIT 1");
    if (!due) break;
    await s.edge('hazard_rebase', { x: s.x });
  }
  for (const ship of [id, other]) expect((await hull(ship)).hull_kinetic_hp_per_day).toBeCloseTo(junkWearDrive(30), 9);
});

it('keeps a workshop repair in progress on a hull docked before the upgrade', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../../migrations/101_flight_hazards.sql', import.meta.url), 'utf8');
  const { id } = await site(0);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(`CREATE TEMP TABLE bodies AS SELECT * FROM public.bodies WHERE false;
      CREATE TEMP TABLE ships AS SELECT * FROM public.ships WHERE false;
      CREATE TEMP TABLE events (LIKE public.events INCLUDING DEFAULTS);`);
    await c.query('INSERT INTO ships SELECT * FROM public.ships WHERE id=$1', [id]);
    await c.query(`ALTER TABLE pg_temp.bodies DROP COLUMN star_flare_at;
      ALTER TABLE pg_temp.ships DROP COLUMN hazard_as_of, DROP COLUMN hull_kinetic_hp_per_day, DROP COLUMN hull_repair_hp_per_day;
      UPDATE ships SET status='docked', hull_wear_hp_per_day=96;`);
    await c.query(migration);
    expect((await c.query('SELECT hull_repair_hp_per_day AS rate FROM ships')).rows[0].rate).toBe(96);
  } finally { await c.query('ROLLBACK'); c.release(); }
});

it('a hit in combat does not refill the debris that has already thinned out', async () => {
  const { damageHull } = await import('../../src/services/combatDamage.js');
  const { s, id } = await site(0);
  await deposit(s, 0, 10);
  const struck = s.now + day * 10, later = s.now + day * 20;
  const at = evalShipHull(await hull(id), struck).hp;
  await combatTransaction(pool, c => damageHull(c, id, at - 5, struck));
  expect((await hull(id)).hull_kinetic_hp_per_day).toBeCloseTo(junkWearDrive(10) * keep ** 10, 9);
  expect(evalShipHull(await hull(id), later).hp).toBeCloseTo(hp - 5 - ground(10, 20), 6);
});

it('serves the whole workshop repair after a patch kit completes on the ground, under a debris field', async () => {
  const { settleConversion } = await import('../../src/services/conversions.js');
  const { s, owner, id } = await site(0, 20);
  const world = await s.planet(owner);
  await pool.query("UPDATE bodies SET climate='temperate' WHERE id=$1", [world]);
  await pool.query(`UPDATE ships SET status='docked',docked_body_id=$2,accessories='["hull_patch_kit"]',conversions=$3 WHERE id=$1`,
    [id, world, { hull_patch_kit: { runPct: 100, startedAtMs: s.now, processEndsAtMs: s.now } }]);
  await deposit(s, 0, 10);
  await combatTransaction(pool, async c => rebaseShipHull(c, await hull(id), s.now, { repairHpPerDay: 12 }));
  expect(await hull(id)).toMatchObject({ hull_wear_hp_per_day: 12, hull_kinetic_hp_per_day: 0, hull_repair_hp_per_day: 12 });
  await combatTransaction(pool, async c =>
    settleConversion(c, (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0], 'hull_patch_kit', s.now, config.TIME_SCALE));
  expect(await hull(id)).toMatchObject({ hull_hp: 40, hull_wear_hp_per_day: 12, hull_repair_hp_per_day: 12 });
});

it('brings a packed hull through a field intact, even aboard a carrier on its last points', async () => {
  for (const initial of [hp, 2]) {
    const { s, id, fly } = await site(-12, initial);
    const packed = await s.ship((await hull(id)).owner_id, 'Crated', { category: 'civil', size: 's', hp: 9 });
    await pool.query(`UPDATE ships SET status='cargo',freight_ship_id=$2,owner_id=NULL,cargo='{}' WHERE id=$1`, [packed, id]);
    await deposit(s, 0, DENSE);
    await fly();
    await s.edge('combat_crossing', { ship: id });
    expect((await hull(id)).hull_hp).toBeCloseTo(junkHitLeaves(initial, junkHitHp(DENSE)), 9);
    expect(await hull(packed)).toMatchObject({ status: 'cargo', hull_hp: 9, hull_kinetic_hp_per_day: 0 });
  }
});
