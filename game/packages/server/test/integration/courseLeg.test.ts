/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/9/11/12/14/20/21 | docs/DESIGN_GUIDE.md §9.1/9.2 | docs/FLEET_INSTRUCTIONS.md §4 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  CRUSADER, CREW_OXYGEN_PER_DAY, GRAVITY_SLING, HULLS, HULL_WEAR_FRACTION_PER_DAY, PROBE,
  engineTravel, type ExpeditionWing, type FlightDestination,
} from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { survivalDeadline } from '../../src/sim/shipDrain.js';
import { fleet, moveShip, setProbeFuelOrder, dispatchFlight } from '../../src/services/ships.js';
import { signFlight, fleetProgrammes } from '../../src/services/flightProgrammes.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { organizeFleet } from '../../src/services/formations.js';
import { gateOnClient, traverseStargate } from '../../src/services/stargates.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const timeScale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, timeScale);
/** Every hull of this file burns cold fuel in a cold engine. */
const { burn, wear } = engineTravel('cargo', 'cold');

async function waitingFor(holder: pg.PoolClient) {
  for (let i = 0; i < 200; i++) {
    const locks = await holder.query(`SELECT 1 FROM pg_locks WHERE NOT granted
      AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`);
    if (locks.rowCount) return true;
  }
  return false;
}

async function setup() {
  const s = new CombatSite(pool);
  const captain = await s.player(), witness = await s.player('Tower');
  const id = await s.ship(captain, 'Swift', { category: 'cargo', size: 's', crew: 1 });
  const hull = async (ship = id) => (await s.row('SELECT * FROM ships WHERE id=$1', [ship]))!;
  const fly = (to: FlightDestination, at = s.now, ship = id) =>
    moveShip(pool, captain, ship, to, { nowMs: at, timeScale });
  const plot = (dx: number, dy = 0) => ({ x: s.x + dx, y: s.y + dy });
  const view = async (at: number, ship = id) => (await fleet(pool, captain, at)).find(v => v.id === ship)!;
  const plans = async (ship = id) => (await pool.query(
    `SELECT * FROM events WHERE processed_at IS NULL AND
       (payload->>'shipId'=$1 OR payload->>'target'=$1 OR payload->>'ship'=$1) ORDER BY id`, [ship],
  )).rows;
  const snapshot = async () => ({ ship: await hull(), events: await plans(), tape: await fleetProgrammes(pool, captain) });
  const star = (dx: number, radius: number, grade = 'hot') => pool.query(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_initial,star_fuel_stock)
       VALUES ('star','Sol',$1,$2,$3,'s',$4,$5,1000,1000)`, [s.x + dx, s.y, randomUUID(), grade, 2 * radius],
  );
  return { s, captain, witness, id, hull, fly, plot, view, plans, snapshot, star };
}

it('turns from the actual point on a fully prepaid flight, keeps all three stores and replaces each alarm', async () => {
  const { s, id, fly, plot, view, hull, plans } = await setup();
  await pool.query(`UPDATE ships SET fuel=$3, survival=$2 WHERE id=$1`,
    [id, { food_2: 1, water: 2, oxygen: CREW_OXYGEN_PER_DAY * 20 }, { cold: 6 * burn, hot: 99 }]);
  const first = await fly(plot(24));
  const old = await hull(), events = await plans();
  expect(old.fuel).toEqual({ cold: 0, hot: 99 });
  const death = survivalDeadline(old);
  const oldArrival = await s.edge('ship_arrival', { shipId: id }, false);
  const oldLow = await s.edge('survival_low', { shipId: id }, false);
  const oldDeath = await s.edge('survival_out', { shipId: id }, false);
  const t = s.now + day / 4;
  const readout = await view(t);
  const second = await fly({ ...plot(6, 12), legId: readout.mission!.payment!.id }, t);
  expect(second.distancePc).toBeCloseTo(12, 9);
  expect(second.arrivesAt.getTime()).toBe(t + day / 2);
  expect(second.turn).toEqual({ ...plot(6), unburned: { cold: expect.closeTo(4.5 * burn, 9) } });
  const fresh = await hull();
  expect(fresh).toMatchObject({
    status: 'transit', origin_x: s.x + 6, origin_y: s.y, dest_x: s.x + 6, dest_y: s.y + 12,
    fuel: { cold: expect.closeTo(1.5 * burn, 9), hot: 99 }, fuel_rate_u_per_day: 0,
  });
  const current = await view(t);
  expect(current.survival.food_2).toBeCloseTo(1 - 0.00025, 10);
  expect(current.survival.water).toBeCloseTo(2 - 0.00025, 10);
  expect(current.survival.oxygen).toBeCloseTo(CREW_OXYGEN_PER_DAY * 19.75, 12);
  expect(survivalDeadline(fresh)).toEqual(death);
  const after = await plans();
  expect(after.map(e => e.kind).sort()).toEqual(['ship_arrival', 'survival_low', 'survival_out']);
  for (const e of after) {
    expect(events.map(r => r.id)).not.toContain(e.id);
    expect(e.payload.legId).toBe(current.mission!.payment!.id);
    if (e.kind !== 'ship_arrival') expect(e.due_at).toEqual(events.find(r => r.kind === e.kind)!.due_at);
  }
  expect(first.arrivesAt > second.arrivesAt).toBe(true);
  for (const event of [oldArrival, oldDeath]) await s.apply(event);
  expect(await hull()).toEqual(fresh);
  await s.edge('ship_arrival', { shipId: id });
  const landed = await hull();
  expect(landed).toMatchObject({ status: 'idle', x: s.x + 6, y: s.y + 12, flight_leg: null });
  expect(landed.fuel_rate_u_per_day).toBeLessThan(0);
  await s.apply(oldLow);
  await s.apply(oldDeath);
  expect(await hull()).toEqual(landed);
});

it('returns only unflown probe grades, then prepays the next leg in the newly selected order', async () => {
  const { s, captain, plot, fly, hull, view } = await setup();
  const probe = await s.ship(captain, 'Scout', { category: 'probe' });
  await pool.query(`UPDATE ships SET fuel='{"gas":1,"hot":3,"cold":9}',fuel_order='["gas","hot","cold"]' WHERE id=$1`, [probe]);
  const first = await fly(plot(160), s.now, probe);
  expect(first.fuelBurned).toBeCloseTo(8);
  const t = s.now + (first.arrivesAt.getTime() - s.now) / 4;
  await setProbeFuelOrder(pool, captain, probe, ['cold','gas','hot'], t);
  const receipt = (await view(t, probe)).mission!.payment!;
  const leg = await fly({ ...plot(40, 200), legId: receipt.id }, t, probe);
  expect(leg.turn?.unburned).toEqual({ hot: 2, cold: 4 });
  expect(leg.fuelBurned).toBeCloseTo(200 * PROBE.burnUPerPc, 10);
  expect((await hull(probe)).fuel).toEqual({ cold: 0, gas: 0, hot: 1 });
  const mid = t + (leg.arrivesAt.getTime() - t) / 2;
  const last = await fly(plot(40, 80), mid, probe);
  expect(last.turn?.unburned).toEqual({ cold: 4, hot: 1 });
  expect((await hull(probe)).fuel).toEqual({ cold: 3, gas: 0, hot: 2 });
  await s.edge('ship_arrival', { shipId: probe });
  expect((await hull(probe)).fuel_rate_u_per_day).toBeLessThan(0);
});

it('prices the current load, expired primer and new gravity window, settling exposure on each segment once', async () => {
  const { s, captain, id, plot, fly, hull, star } = await setup();
  await star(12, 6);
  // A star assists a departure only while it is on the captain's chart.
  await s.ship(captain, 'Lookout', { category: 'personal', dx: 25 });
  await pool.query(`UPDATE ships SET accessories='["jump_primer","gravity_sling"]', conversions=$2 WHERE id=$1`,
    [id, { jump_primer: { boostUntilMs: s.now + day / 4 }, gravity_sling: { runPct: 100 } }]);
  const first = await fly(plot(24));
  // The boost covers 9 pc in a quarter of a day. The other 15 pc run at 24 pc a day.
  expect(first.arrivesAt.getTime() - s.now).toBe(Math.ceil(0.875 * day));
  const t = s.now + 0.375 * day;
  await pool.query(`UPDATE ships SET cargo='{"ore":3}' WHERE id=$1`, [id]);
  const second = await fly(plot(12, 12), t);
  const hp = HULLS.cargo_s.armorHp;
  const left = hp - hp * HULL_WEAR_FRACTION_PER_DAY * wear * (3 / 36 + 3 / 24) - GRAVITY_SLING.damageHpAt100;
  expect((await hull()).hull_hp).toBeCloseTo(left, 7);
  expect(second.turn?.unburned.cold).toBeCloseTo(3 * burn, 10);
  expect(second.fuelBurned).toBeCloseTo(12 * 0.25 * 1.5 * burn, 9);
  expect(second.arrivesAt.getTime() - t).toBe(Math.ceil(day * 12 / (24 * 0.85 * 1.5)));
  await s.edge('ship_arrival', { shipId: id });
  const daysInside = (second.arrivesAt.getTime() - t) / day / 2;
  expect((await hull()).hull_hp).toBeCloseTo(left - hp * HULL_WEAR_FRACTION_PER_DAY * wear * daysInside, 7);
});

it('cannot retain an advance for a ram scoop field the old course never reached', async () => {
  const { s, id, star, fly, plot, hull } = await setup();
  await star(18, 4, 'cold');
  await pool.query(`UPDATE ships SET accessories='["ram_scoop"]', conversions='{"ram_scoop":{"runPct":100}}' WHERE id=$1`, [id]);
  await fly(plot(24));
  expect((await hull()).fuel.cold).toBeCloseTo(50 - 6 * burn + 4, 8);
  await fly(plot(6, 8), s.now + day / 4);
  expect((await hull()).fuel.cold).toBeCloseTo(50 - 3.5 * burn, 8);
});

it('refuses late, backdated, stale, unaffordable, automated and foreign commands without changing the flight', async () => {
  const { s, witness, captain, id, star, fly, plot, snapshot } = await setup();
  await star(12, 8);
  await pool.query(`UPDATE ships SET fuel='{"cold":6,"hot":80}',accessories='["gravity_sling"]',
      conversions='{"gravity_sling":{"runPct":100}}' WHERE id=$1`, [id]);
  const first = await fly(plot(24));
  const expected = await snapshot();
  const at = s.now + day / 2;
  await expect(fly(plot(50), at)).rejects.toMatchObject({ code: 'insufficient_resources' });
  await expect(fly(plot(12), at)).rejects.toThrow(/close|distant/i);
  await expect(fly(plot(11), first.arrivesAt.getTime())).rejects.toThrow(/arrival/i);
  await expect(fly(plot(11), s.now - 1)).rejects.toThrow(/course|flight/i);
  await expect(fly({ ...plot(11), legId: randomUUID() }, at)).rejects.toThrow(/course|flight/i);
  await expect(fly({ ...plot(11), from: plot(0) }, at)).rejects.toThrow(/course|flight/i);
  await expect(moveShip(pool, witness, id, plot(11), { nowMs: at, timeScale })).rejects.toMatchObject({ code: 'forbidden' });
  for (const mode of ['programme', 'survival'] as const) {
    await expect(combatTransaction(pool, c => dispatchFlight(c, captain, id, plot(11), at, timeScale, mode)))
      .rejects.toMatchObject({ code: 'not_available' });
  }
  expect(await snapshot()).toEqual(expected);
});

it('rejects a turn at the life support deadline, then freezes a wreck on the replacement course', async () => {
  const { s, id, plot, fly, hull, snapshot } = await setup();
  await pool.query('UPDATE ships SET survival=$2 WHERE id=$1', [id, { food_2: 1, water: 1, oxygen: CREW_OXYGEN_PER_DAY / 2 }]);
  await fly(plot(24));
  const death = await s.edge('survival_out', { shipId: id }, false);
  await fly(plot(6, 12), s.now + day / 4);
  const expected = await snapshot();
  await s.apply(death);
  await expect(fly(plot(7), death.dueAt.getTime())).rejects.toThrow(/expired/i);
  expect(await snapshot()).toEqual(expected);
  await s.edge('survival_out', { shipId: id });
  const wreck = await hull();
  expect(wreck).toMatchObject({ status: 'derelict', owner_id: null, flight_leg: null, x: s.x + 6, y: s.y + 6 });
  expect(wreck.survival.food_2).toBeCloseTo(0.9995, 10);
  expect(wreck.survival.oxygen).toBeCloseTo(0, 10);
});

it('replaces patrol and debris plans even when two legs have exactly the same geometry and clock', async () => {
  const { s, witness, id, fly, plot, hull, plans, snapshot } = await setup();
  const patrol = await s.ship(witness, 'Sentinel', { dx: 16 });
  await pool.query("UPDATE ships SET combat_posture='unknown' WHERE id=$1", [patrol]);
  await combatTransaction(pool, c => depositJunkAt(c, s.x + 7, s.y, 3, s.now, null));
  await fly(plot(24));
  const contact = await s.edge('combat_contact', { watcher: patrol, target: id }, false);
  const debris = await s.edge('combat_crossing', { ship: id }, false);
  const arrival = await s.edge('ship_arrival', { shipId: id }, false);
  const old = await plans();
  await fly(plot(24));
  const fresh = await plans();
  expect(fresh.map(e => e.kind).sort()).toEqual(old.map(e => e.kind).sort());
  expect(fresh.every(e => !old.some(o => o.id === e.id))).toBe(true);
  const expected = await snapshot();
  for (const event of [debris, contact, arrival]) await s.apply(event);
  expect(await snapshot()).toEqual(expected);
  await s.edge('combat_crossing', { ship: id });
  expect((await hull()).hull_hp).toBeLessThan(HULLS.cargo_s.armorHp);
  const active = await s.edge('combat_contact', { watcher: patrol, target: id });
  expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [id])).toBeDefined();
  const locked = await snapshot();
  await expect(fly(plot(3), active.dueAt.getTime())).rejects.toThrow(/committed/i);
  expect(await snapshot()).toEqual(locked);
});

it('keeps sealed and besieging hulls committed, even with a valid prepayment', async () => {
  const { s, captain, witness, id, fly, plot, snapshot } = await setup();
  const bodyId = await s.planet(witness, { dx: 50 });
  const first = await fly(plot(24));
  await pool.query(
    `INSERT INTO combat_operations(kind,actor_id,body_id,owner_id,defender_id,started_at,due_at)
     VALUES ('occupy',$1,$2,$3,$4,$5,$6)`, [id,bodyId,captain,witness,new Date(s.now),first.arrivesAt],
  );
  const busy = await snapshot();
  await expect(fly(plot(0), s.now + day / 4)).rejects.toThrow(/committed/i);
  expect(await snapshot()).toEqual(busy);
  await pool.query('DELETE FROM combat_operations WHERE actor_id=$1', [id]);
  const seal = await pool.query(
    `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,label,phase,
             revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
     SELECT universe,$1,$2,'ship',$3,$4,'Swift','sealed',1,1,2,2,5184000002 FROM observation_origin`,
    [captain, randomUUID(), id, bodyId],
  );
  expect(seal.rowCount).toBe(1);
  const sealed = await snapshot();
  await expect(fly(plot(0), s.now + day / 4)).rejects.toThrow(/seal/i);
  expect(await snapshot()).toEqual(sealed);
});

it('shows only the current heading at telescope level one and never announces the change', async () => {
  const { s, witness, id, plot, fly } = await setup();
  const tower = await s.planet(witness, { dx: 2 });
  // Off the flight line: a world met on the way stops the hull (FLIGHT §29).
  await pool.query('UPDATE bodies SET y=y-5 WHERE id=$1', [tower]);
  await s.building(tower, 'telescope', 1);
  const inspect = async (now: number) => (await combatBoard(pool, witness, now)).contacts.find(c => c.id === id);
  const traffic = () => s.row(`SELECT (SELECT count(*) FROM messages) AS public,
    (SELECT count(*) FROM diplomatic_messages) AS private, (SELECT count(*) FROM combat_reports) AS reports,
    (SELECT count(*) FROM pings) AS pings`);
  await fly(plot(24));
  const at = s.now + day / 12;
  expect((await inspect(at))?.heading).toEqual({ x: 1, y: 0 });
  const before = await traffic();
  await fly(plot(2, 24), at);
  const seen = await inspect(at);
  expect(seen).toMatchObject({ tier: 1, ...plot(2), heading: { x: 0, y: 1 } });
  for (const k of ['destination','manifest','payment','legId','draws']) expect(seen).not.toHaveProperty(k);
  await pool.query('UPDATE bodies SET x=x+900 WHERE id=$1', [tower]);
  await fly(plot(4), at + day / 24);
  expect(await inspect(at + day / 24)).toBeUndefined();
  expect(await traffic()).toEqual(before);
});

it('suspends a running patrol only after a manual turn succeeds, then ignores its displaced wake', async () => {
  const { s, captain, fly, hull, plot, plans } = await setup();
  const home = await s.planet(captain), away = await s.planet(captain, { dx: 24 });
  const id = await s.ship(captain, 'Patrol', { size: 's', hover: home });
  const programme = await signFlight(pool, captain, id, {
    kind: 'patrol', period: 10, points: [{ id: away, ...plot(24) }, { id: home, ...plot(0) }],
    engage: 'retaliate', start: plot(0), checks: [],
  }, s.now);
  await s.edge('fleet_instruction', { shipId: id });
  const flight = await hull(id);
  expect(flight.status).toBe('transit');
  const wake = await s.edge('fleet_instruction', { shipId: id }, false);
  const at = s.now + Math.floor((flight.arrives_at.getTime() - s.now) / 4);
  const tape = () => fleetProgrammes(pool, captain);
  const running = await tape();
  await expect(fly(plot(1000), at, id)).rejects.toMatchObject({ code: 'insufficient_resources' });
  expect(await tape()).toEqual(running);
  await fly(plot(0), at, id);
  const suspended = await tape();
  expect(suspended).toMatchObject([{ id: programme.id, blocked: expect.stringMatching(/manual/i), due: null }]);
  expect((await plans(id)).some(e => e.kind === 'fleet_instruction')).toBe(false);
  const manual = await hull(id);
  await s.apply(wake);
  expect(await hull(id)).toEqual(manual);
  expect(await tape()).toEqual(suspended);
});

it('rejects a second reviewed order once another order used that leg, even after landing', async () => {
  const { s, id, fly, view, plot, snapshot } = await setup();
  await fly(plot(24));
  const at = s.now + day / 4;
  const legId = (await view(at)).mission!.payment!.id;
  await fly({ ...plot(6, 8), legId }, at);
  const underway = await snapshot();
  await expect(fly({ ...plot(0), legId }, at)).rejects.toThrow(/flight|course/i);
  expect(await snapshot()).toEqual(underway);
  await s.edge('ship_arrival', { shipId: id });
  const landed = await snapshot();
  await expect(fly({ ...plot(0), legId }, s.now + day)).rejects.toThrow(/flight|course/i);
  expect(await snapshot()).toEqual(landed);
});

it('does not erase an impact already due when the worker is late', async () => {
  const { s, id, fly, plot, snapshot, hull } = await setup();
  await combatTransaction(pool, c => depositJunkAt(c, s.x + 5, s.y, 3, s.now, null));
  await fly(plot(24));
  const pending = await snapshot();
  const at = s.now + day / 2;
  await expect(fly(plot(0), at)).rejects.toThrow(/clock/i);
  expect(await snapshot()).toEqual(pending);
  await s.edge('combat_crossing', { ship: id });
  const hp = (await hull()).hull_hp;
  await fly(plot(0), at);
  expect((await hull()).hull_hp).toBe(hp);
});

it('does not invent a payment for a legacy leg and still accepts its original arrival', async () => {
  const { s, id, fly, plot, snapshot, hull } = await setup();
  await pool.query(`UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+24,dest_y=y,
    departed_at=$2,arrives_at=$3 WHERE id=$1`, [id, new Date(s.now), new Date(s.now+day)]);
  const legacy = await snapshot();
  await expect(fly(plot(0), s.now + day / 2)).rejects.toThrow(/arrival/i);
  expect(await snapshot()).toEqual(legacy);
  await s.apply({ id: '0', kind: 'ship_arrival', payload: { shipId: id }, dueAt: new Date(s.now + day) });
  expect(await hull()).toMatchObject({ status: 'idle', ...plot(24), flight_leg: null });
});

it('applies each segment toll only to the exterior escort and takes its passengers to the replacement planet', async () => {
  const { s, captain, star, fly, hull, plot } = await setup();
  const home = await s.planet(captain);
  const old = await s.planet(captain, { dx: 24 });
  const host = await s.ship(captain, 'Ark', { size: 'l', fuel: 80 });
  const escort = await s.ship(captain, 'Outside', { category: 'civil', size: 'm', crew: 3 });
  const cabin = await s.ship(captain, 'Inside', { category: 'cargo', size: 's', crew: 1 });
  await pool.query("UPDATE ships SET crusader_infra=$2 WHERE id=$1", [host, CRUSADER.infra]);
  await pool.query(`UPDATE ships SET follow_ship_id=$1, status=CASE WHEN id=$2 THEN 'hovering' ELSE 'docked' END,
      created_at=$4 WHERE id IN ($2,$3)`, [host, escort, cabin, new Date(s.now)]);
  await pool.query(`UPDATE ships SET settlers=200,settlers_actives=200,settlers_origin_body_id=$2
    WHERE id=$1`, [escort, home]);
  await star(12, 4);
  const first = await fly({ bodyId: old }, s.now, host);
  const stale = await s.edge('ship_arrival', { shipId: host }, false);
  const at = (first.arrivesAt.getTime() + s.now) / 2;
  await expect(fly(plot(0), at, host)).rejects.toThrow(/planet/i);
  await fly({ bodyId: home, to: plot(0) }, at, host);
  const hp = HULLS.civil_m.armorHp;
  const toll = hp * HULL_WEAR_FRACTION_PER_DAY * wear / 3;
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - toll, 8);
  expect((await hull(escort)).settlers).toBe(200);
  await s.apply(stale);
  expect((await hull(host)).status).toBe('transit');
  await s.edge('ship_arrival', { shipId: host });
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - 2 * toll, 8);
  expect((await hull(cabin)).hull_hp).toBe(HULLS.cargo_s.armorHp);
  for (const id of [host, cabin, escort]) expect(await hull(id)).toMatchObject(plot(0));
});

it('prices a turn inside a scoop arc using only the part already earned, without publishing any arc', async () => {
  const { s, star, id, fly, view, plot, hull } = await setup();
  await star(12, 6, 'cold');
  await pool.query(`UPDATE ships SET accessories='["ram_scoop"]', conversions='{"ram_scoop":{"runPct":100}}' WHERE id=$1`, [id]);
  await fly(plot(24));
  const at = s.now + day / 2;
  const payment = (await view(at)).mission!.payment!;
  expect(payment.scoop).toEqual({ grade: 'cold', unearned: 3, limit: 60 });
  await pool.query("UPDATE ships SET conversions='{}' WHERE id=$1", [id]);
  const next = await fly({ ...plot(12, 8), legId: payment.id }, at);
  expect(next.turn?.unburned).toEqual({ cold: expect.closeTo(3 * burn, 9) });
  // Half the first leg and all of the second are burned. Half the scoop is earned.
  expect((await hull()).fuel.cold).toBeCloseTo(50 - 3 * burn + 3 - 2 * burn, 8);
});

it('serializes competing reviews so only one gets the credit and the next arrival', async () => {
  const { s, plot, fly, view, hull, plans } = await setup();
  await fly(plot(24));
  const at = s.now + day / 2;
  const legId = (await view(at)).mission!.payment!.id;
  const commands = await Promise.allSettled([fly({ ...plot(12, 4), legId }, at), fly({ ...plot(12, -4), legId }, at)]);
  expect(commands.filter(c => c.status === 'fulfilled')).toHaveLength(1);
  const refused = commands.find(c => c.status === 'rejected');
  expect(refused).toMatchObject({ reason: { code: 'not_available' } });
  expect((await hull()).fuel.cold).toBeCloseTo(50 - 4 * burn, 9);
  expect((await plans()).filter(e => e.kind === 'ship_arrival')).toHaveLength(1);
});

it('leaves no automatic departure armed after a manual order takes over a running programme at rest', async () => {
  const { s, captain, fly, plot, plans } = await setup();
  const home = await s.planet(captain), away = await s.planet(captain, { dx: 24 });
  const id = await s.ship(captain, 'Lookout', { size: 's', hover: home });
  const tape = await signFlight(pool, captain, id, {
    kind: 'patrol', period: 10, points: [{ id: away, ...plot(24) }, { id: home, ...plot(0) }],
    engage: 'retaliate', start: plot(0), checks: [],
  }, s.now);
  await fly(plot(7), s.now, id);
  expect(await fleetProgrammes(pool, captain)).toMatchObject([
    { id: tape.id, signature: tape.signature, due: null, blocked: expect.stringMatching(/manual/i) },
  ]);
  expect((await plans(id)).some(e => e.kind === 'fleet_instruction')).toBe(false);
});

it('ignores a displaced low alarm after landing but lets the new alarm send the ship home', async () => {
  const { s, captain, id, fly, plot, hull } = await setup();
  const home = await s.planet(captain, { dx: 8 });
  await pool.query('UPDATE ships SET survival=$2,flee_armed=true WHERE id=$1', [id, { food_2: 0.0045, water: 1 }]);
  await fly(plot(24));
  const alarm = await s.edge('survival_low', { shipId: id }, false);
  await fly(plot(6, 6), s.now + day / 4);
  await s.edge('ship_arrival', { shipId: id });
  await s.apply(alarm);
  expect(await hull()).toMatchObject({ status: 'idle', ...plot(6, 6) });
  await s.edge('survival_low', { shipId: id });
  expect(await hull()).toMatchObject({ status: 'transit', dest_body_id: home, origin_x: s.x + 6, origin_y: s.y + 6 });
});

it('resolves an oxygen tie against the replacement arrival even if arrival is delivered first', async () => {
  const { s, id, fly, plot, hull } = await setup();
  await pool.query('UPDATE ships SET survival=$2 WHERE id=$1', [
    id, { food_2: 1, water: 1, oxygen: CREW_OXYGEN_PER_DAY * 0.75 },
  ]);
  await fly(plot(24));
  const alarm = await s.edge('survival_out', { shipId: id }, false);
  const turned = await fly(plot(6, 12), s.now + day / 4);
  expect(turned.arrivesAt).toEqual(alarm.dueAt);
  await s.edge('ship_arrival', { shipId: id });
  expect(await hull()).toMatchObject({ status: 'derelict', owner_id: null, flight_leg: null, ...plot(6, 12) });
});

it('rechecks the crew and rejects a moved planetary fix without surrendering the leg', async () => {
  const { s, captain, id, fly, plot, snapshot } = await setup();
  const planet = await s.planet(captain, { dx: 42 });
  const first = await fly(plot(24));
  const at = first.arrivesAt.getTime() - 1;
  const before = await snapshot();
  await expect(fly({ bodyId: planet, to: plot(40) }, at)).rejects.toThrow(/moved/i);
  expect(await snapshot()).toEqual(before);
  await pool.query("DELETE FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", [id]);
  const uncrewed = await snapshot();
  await expect(fly(plot(0), at)).rejects.toThrow(/crew/i);
  expect(await snapshot()).toEqual(uncrewed);
});

it('keeps the Sovereign away from foreign worlds and open space during a fuel-free turn', async () => {
  const { s, captain, witness, fly, plot, hull } = await setup();
  const home = await s.planet(captain), away = await s.planet(captain, { dx: 30 });
  const foreign = await s.planet(witness, { dx: 50 });
  const personal = await s.ship(captain, 'Sovereign', { category: 'personal', dock: home, fuel: 0 });
  const first = await fly({ bodyId: away }, s.now, personal);
  const at = s.now + Math.floor((first.arrivesAt.getTime() - s.now) / 2);
  const before = await hull(personal);
  await expect(fly(plot(0), at, personal)).rejects.toMatchObject({ code: 'forbidden' });
  await expect(fly({ bodyId: foreign }, at, personal)).rejects.toMatchObject({ code: 'forbidden' });
  expect(await hull(personal)).toEqual(before);
  const rerouted = await fly({ bodyId: home, to: plot(0) }, at, personal);
  expect(rerouted).toMatchObject({ turn: { unburned: {} }, fuelBurned: 0 });
  // The due time is rounded up. An odd number of milliseconds has no exact midpoint.
  const fraction = (at - s.now) / (first.arrivesAt.getTime() - s.now);
  expect(rerouted.turn?.x).toBeCloseTo(s.x + 30 * fraction, 9);
  await s.edge('ship_arrival', { shipId: personal });
  expect(await hull(personal)).toMatchObject({ status: 'hovering', hover_body_id: home, flight_leg: null });
});

it('takes the fix after locking the hull and excludes the worker without blocking other orders', async () => {
  const { s, captain, id, plot, fly } = await setup();
  await fly(plot(24));
  const holder = await pool.connect();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(s.now + day / 4);
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE', [id]);
    const pending = moveShip(pool, captain, id, plot(12, 8), { timeScale });
    const queued = await waitingFor(holder);
    const locks = await holder.query('SELECT pg_try_advisory_xact_lock(727002) AS worker');
    const orders = await holder.query('SELECT pg_try_advisory_xact_lock_shared(727002) AS captain');
    clock.mockReturnValue(s.now + day / 2);
    await holder.query('COMMIT');
    const result = await pending;
    expect(queued).toBe(true);
    expect(locks.rows[0].worker).toBe(false);
    expect.soft(orders.rows[0].captain).toBe(true);
    expect(result.turn).toMatchObject(plot(12));
  } finally {
    clock.mockRestore();
    await holder.query('ROLLBACK');
    holder.release();
  }
});

it('keeps a departure queued during an atomic gate crossing from spending fuel at the exit', async () => {
  const { s, captain, id, plot, fly, hull, plans } = await setup();
  const home = await s.planet(captain), far = await s.planet(captain, { dx: 80 });
  const gate = (await s.row(`INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,completes_at)
    VALUES ($1,$2,$3,'active',$4) RETURNING id`, [home, far, captain, new Date(s.now)]))!.id;
  await pool.query("UPDATE ships SET status='hovering',hover_body_id=$2 WHERE id=$1", [id, home]);
  const holder = await pool.connect();
  try {
    await holder.query('BEGIN');
    const exit = await gateOnClient(holder, captain, id, gate, { nowMs: s.now });
    const pending = fly({ from: plot(0), ...plot(25) }).then(() => null, e => e);
    const queued = await waitingFor(holder);
    await holder.query('COMMIT');
    expect(await pending).toMatchObject({ code: 'not_available' });
    expect(queued).toBe(true);
    expect(await hull()).toMatchObject({
      status: 'idle', x: exit.x, y: exit.y, flight_leg: null, fuel: { cold: 50 },
    });
    expect((await plans()).some(e => e.kind === 'ship_arrival')).toBe(false);
    await fly({ from: { x: exit.x, y: exit.y }, ...plot(110) });
    const inFlight = await hull();
    await expect(traverseStargate(pool, captain, id, gate, { nowMs: s.now + 1 })).rejects.toThrow(/endpoint/i);
    expect(await hull()).toEqual(inFlight);
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
});

it('replaces an abandoned interception with a watch on the new heading only', async () => {
  const { s, witness, id, fly, plot, plans } = await setup();
  const east = await s.ship(witness, 'East', { dx: 16 });
  const north = await s.ship(witness, 'North', { dx: 6 });
  await pool.query('UPDATE ships SET y=y+18 WHERE id=$1', [north]);
  await pool.query("UPDATE ships SET combat_posture='unknown' WHERE id=ANY($1::uuid[])", [[east, north]]);
  const contacts = async () => (await plans()).filter(e => e.kind === 'combat_contact').map(e => e.payload.watcher);
  await fly(plot(24));
  expect(await contacts()).toEqual([east]);
  const old = await s.edge('combat_contact', { watcher: east, target: id }, false);
  await fly(plot(6, 24), s.now + day / 4);
  expect(await contacts()).toEqual([north]);
  await s.apply(old);
  expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [id])).toBeUndefined();
  await s.edge('combat_contact', { watcher: north, target: id });
  expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [id])).toBeDefined();
});

it('takes a lone ship out of its expedition at the turn, keeps a wing committed, and never lets the old muster act', async () => {
  const { s, captain, id, plot, hull, fly } = await setup();
  const goal = { kind: 'point' as const, ...plot(24) };
  const send = async (wing: ExpeditionWing) => {
    const draft = { wing, goal };
    const review = await reviewFlight(pool, captain, draft, s.now);
    return sendExpedition(pool, captain, draft, review.signature, s.now);
  };
  const mission = (key: string) => s.row('SELECT * FROM fleet_expeditions WHERE id=$1', [key]);
  const solo = await send({ solo: id });
  const [muster] = (await pool.query("SELECT id FROM events WHERE kind='fleet_muster' AND payload->>'id'=$1", [solo.id])).rows;
  expect(muster).toBeDefined();
  const old = await s.edge('ship_arrival', { shipId: id }, false);
  const second = await fly({ ...plot(6, 12), legId: (await hull()).flight_leg.id }, s.now + day / 10);
  expect(await mission(solo.id)).toMatchObject({ outcome: 'stopped' });
  expect((await s.row('SELECT released FROM fleet_passages WHERE ship_id=$1', [id]))!.released).toBe(true);
  await s.apply(old);
  expect((await hull()).status).toBe('transit');
  await s.edge('fleet_muster', { id: solo.id, leg: 1 });
  expect(await mission(solo.id)).toMatchObject({ outcome: 'stopped' });
  await s.edge('ship_arrival', { shipId: id });
  expect(second.arrivesAt.getTime()).toBeGreaterThan(0);
  expect(await hull()).toMatchObject({ status: 'idle', ...plot(6, 12), flight_leg: null });

  const pair = [await s.ship(captain, 'Lead'), await s.ship(captain, 'Wing')];
  const group = await organizeFleet(pool, captain, { name: 'Carina', members: pair });
  const sent = await send({ group: { id: group.id, revision: group.revision } });
  const before = await hull(pair[0]);
  await expect(fly({ ...plot(3, 9), legId: before.flight_leg.id }, s.now + 10, pair[0]))
    .rejects.toMatchObject({ code: 'not_available' });
  expect(await hull(pair[0])).toEqual(before);
  expect(await mission(sent.id)).toMatchObject({ outcome: 'flying' });
});
