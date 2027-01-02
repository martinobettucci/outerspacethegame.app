/** @verifies docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §12/20 | docs/SCHEMA.md §095 | docs/DAT.md §14.150 */
/** A trip burns its fuel along the way, for every craft and every kind of trip. */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CLAIM_RADIUS_PC, CREW_OXYGEN_PER_DAY, CRUSADER, PROBE,
  engineTravel, type ExpeditionWing, type FlightDestination, type Objective,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { setConversion, settleConversion } from '../../src/services/conversions.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { organizeFleet } from '../../src/services/formations.js';
import { startClaim } from '../../src/services/junk.js';
import { fleet, moveShip, transferFuel } from '../../src/services/ships.js';
import { traverseStargate } from '../../src/services/stargates.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(() => pool.end());
const timeScale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, timeScale);
const { burn } = engineTravel('cargo', 'cold');
const lane = 24 * 0.25 * burn;

async function setup() {
  const s = new CombatSite(pool);
  const captain = await s.player();
  const cargo = (name: string, fuel = 50, dx = 0) =>
    s.ship(captain, name, { category: 'cargo', size: 's', crew: 1, fuel, dx });
  const id = await cargo('Swift');
  const hull = async (ship = id) => (await s.row('SELECT * FROM ships WHERE id=$1', [ship]))!;
  const plot = (dx: number, dy = 0) => ({ x: s.x + dx, y: s.y + dy });
  const fly = (to: FlightDestination, at = s.now, ship = id) =>
    moveShip(pool, captain, ship, to, { nowMs: at, timeScale });
  const view = async (at: number, ship = id) => (await fleet(pool, captain, at)).find(v => v.id === ship)!;
  const send = async (wing: ExpeditionWing, goal: Objective) => {
    const draft = { wing, goal };
    const review = await reviewFlight(pool, captain, draft, s.now);
    return sendExpedition(pool, captain, draft, review.signature, s.now);
  };
  /** Reads the tank along a trip of one speed, then lands. The arrival must
   * leave to the unit what the launch had stored. */
  const falls = async (before: number, ship = id) => {
    const row = await hull(ship);
    const start = row.departed_at.getTime(), end = row.arrives_at.getTime();
    const total = row.flight_leg.draws.reduce((sum: number, d: { units: number }) => sum + d.units, 0);
    expect(total).toBeGreaterThan(0);
    for (const share of [0, 0.25, 0.5, 0.75]) {
      const v = await view(start + (end - start) * share, ship);
      expect(v.fuel.cold).toBeCloseTo(before - total * share, 5);
      expect(v.fuelRatePerDay).toBeCloseTo(-total * day / (end - start), 5);
    }
    expect((await view(end, ship)).fuel).toEqual(row.fuel);
    await s.edge('ship_arrival', { shipId: ship });
    expect((await hull(ship)).fuel).toEqual(row.fuel);
    expect(row.fuel.cold).toBeCloseTo(before - total, 9);
  };
  return { s, captain, id, cargo, hull, plot, fly, view, send, falls };
}

describe('Every kind of trip', () => {
  it('lowers the tank of a lone ship with the distance', async () => {
    const { fly, plot, falls } = await setup();
    const r = await fly(plot(24));
    expect(r.fuelBurned).toBeCloseTo(lane, 9);
    await falls(50);
  });

  it('empties the grades of a probe one after the other', async () => {
    const { s, captain, fly, plot, view, hull } = await setup();
    const probe = await s.ship(captain, 'Scout', { category: 'probe' });
    await pool.query(`UPDATE ships SET fuel='{"gas":1,"hot":3,"cold":9}',fuel_order='["gas","hot","cold"]' WHERE id=$1`, [probe]);
    const r = await fly(plot(8 / PROBE.burnUPerPc), s.now, probe);
    expect(r.fuelBurned).toBeCloseTo(8, 9);
    const at = async (share: number) => (await view(s.now + (r.arrivesAt.getTime() - s.now) * share, probe)).fuel;
    const near = (v: number) => expect.closeTo(v, 5);
    expect(await at(0)).toEqual({ gas: near(1), hot: near(3), cold: near(9) });
    expect(await at(0.25)).toEqual({ gas: near(0), hot: near(2), cold: near(9) });
    expect(await at(0.75)).toEqual({ gas: near(0), hot: near(0), cold: near(7) });
    expect(await at(1)).toEqual((await hull(probe)).fuel);
  });

  it('lowers each tank of a formation on its own burn', async () => {
    const { captain, id, cargo, plot, send, falls } = await setup();
    const mate = await cargo('Second', 20);
    const wing = await organizeFleet(pool, captain, { name: 'Carina', members: [id, mate] });
    await send({ group: { id: wing.id, revision: wing.revision } }, { kind: 'point', ...plot(24) });
    await falls(50);
    await falls(20, mate);
  });

  it('lowers the tank of a pursuit and of a rescue', async () => {
    const { s, captain, send, view, hull } = await setup();
    const enemy = await s.player('Nova');
    const guard = await s.ship(captain, 'Watcher');
    const target = await s.ship(enemy, 'Quartz', { dx: 0.5 });
    await s.order(enemy, { action: 'attack', shipIds: [target], targetId: guard });
    const board = await combatBoard(pool, captain, s.now);
    const sightingId = board.contacts.find(c => c.id === target)!.hostile!.sightingId;
    for (const goal of [
      { kind: 'vengeance' as const, sightingId, reserve: 2, extraPc: 4 },
      { kind: 'relief' as const, battleId: board.battles![0]!.id },
    ]) {
      const helper = await s.ship(captain, 'Reserve', { dx: 6 });
      await send({ solo: helper }, goal);
      const row = await hull(helper);
      const [start, end] = [row.departed_at.getTime(), row.arrives_at.getTime()];
      const total = row.flight_leg.draws[0].units;
      expect(total).toBeGreaterThan(0);
      for (const share of [0, 0.5, 1]) {
        expect((await view(start + (end - start) * share, helper)).fuel.cold).toBeCloseTo(50 - total * share, 5);
      }
      expect(row.fuel.cold).toBeCloseTo(50 - total, 9);
    }
  });

  it('burns the tank of the carrier and keeps the one of the craft aboard', async () => {
    const { s, captain, cargo, fly, plot, view, falls } = await setup();
    const host = await s.ship(captain, 'Ark', { size: 'l', fuel: 80 });
    const cabin = await cargo('Inside', 12);
    await pool.query('UPDATE ships SET crusader_infra=$2 WHERE id=$1', [host, CRUSADER.infra]);
    await pool.query("UPDATE ships SET follow_ship_id=$1,status='docked' WHERE id=$2", [host, cabin]);
    const r = await fly(plot(24), s.now, host);
    const middle = await view((s.now + r.arrivesAt.getTime()) / 2, cabin);
    expect(middle.fuel).toEqual({ cold: 12 });
    expect(middle.fuelRatePerDay).toBe(0);
    await falls(80, host);
  });

  it('spends nothing on the crossing of a gate, then burns the next trip along the way', async () => {
    const { s, captain, id, hull, falls } = await setup();
    const from = await s.planet(captain), to = await s.planet(captain, { dx: 300 });
    const gate = (await s.row(
      "INSERT INTO stargates(a_body_id,b_body_id,owner_id,status) VALUES($1,$2,$3,'active') RETURNING id",
      [from, to, captain],
    ))!.id;
    await pool.query("UPDATE ships SET status='hovering',hover_body_id=$2 WHERE id=$1", [id, from]);
    await traverseStargate(pool, captain, id, gate);
    const out = await hull();
    expect(out.fuel).toEqual({ cold: 50 });
    // The clock starts again on the far side: the wait there burns as before.
    await pool.query("UPDATE ships SET status='idle',hover_body_id=NULL,fuel_rate_u_per_day=0 WHERE id=$1", [id]);
    await moveShip(pool, captain, id, { x: Number(out.x) + 24, y: Number(out.y) }, { nowMs: s.now, timeScale });
    await falls(50);
  });

  it('refuses at the launch a tank that does not cover the trip', async () => {
    const { id, fly, plot, hull } = await setup();
    await pool.query('UPDATE ships SET fuel=$2 WHERE id=$1', [id, { cold: lane - 0.01 }]);
    const before = await hull();
    await expect(fly(plot(24))).rejects.toMatchObject({ code: 'insufficient_resources' });
    expect(await hull()).toEqual(before);
  });
});

describe('A trip that does not end as planned', () => {
  it('starts a new course from the real tank', async () => {
    const { s, fly, plot, view, falls } = await setup();
    await fly(plot(24));
    const at = s.now + day / 4;
    const real = 50 - lane / 4;
    expect((await view(at)).fuel.cold).toBeCloseTo(real, 9);
    const next = await fly(plot(6, 12), at);
    expect(next.turn!.unburned.cold).toBeCloseTo(lane * 0.75, 9);
    expect((await view(at)).fuel.cold).toBeCloseTo(real, 9);
    await falls(real);
  });

  it('covers a new course with the fuel not burned yet, and nothing more', async () => {
    const { s, id, fly, plot, view } = await setup();
    await pool.query('UPDATE ships SET fuel=$2 WHERE id=$1', [id, { cold: lane }]);
    await fly(plot(24));
    const at = s.now + day / 2;
    await expect(fly(plot(12, 12.1), at)).rejects.toMatchObject({ code: 'insufficient_resources' });
    const next = await fly(plot(12, 12), at);
    expect((await view(at)).fuel.cold).toBeCloseTo(lane / 2, 9);
    expect((await view(next.arrivesAt.getTime())).fuel.cold).toBeCloseTo(0, 9);
  });

  it('leaves in the wreck what was not burned, and hands it to the salvor', async () => {
    const { s, captain, id, fly, plot, hull, view } = await setup();
    await pool.query('UPDATE ships SET survival=$2,fuel=$3 WHERE id=$1',
      [id, { food_2: 1, water: 1, oxygen: CREW_OXYGEN_PER_DAY / 2 }, { cold: 20, hot: 7 }]);
    await fly(plot(24));
    const death = await s.edge('survival_out', { shipId: id });
    const wreck = await hull();
    const real = 20 - lane * (death.dueAt.getTime() - s.now) / day;
    expect(wreck).toMatchObject({ status: 'derelict', owner_id: null, flight_leg: null });
    expect(wreck.fuel.hot).toBe(7);
    expect(wreck.fuel.cold).toBeCloseTo(real, 5);
    expect(real).toBeCloseTo(20 - lane / 2, 1);

    const tug = await s.ship(captain, 'Tug', { category: 'cargo', size: 's', crew: 1 });
    await pool.query(`UPDATE ships SET claim_rig=true,accessories='["claim_rig"]',x=$2,y=$3 WHERE id=$1`,
      [tug, Number(wreck.x) + CLAIM_RADIUS_PC / 2, wreck.y]);
    const { claimsAt } = await startClaim(pool, captain, tug, id, { nowMs: death.dueAt.getTime(), timeScale });
    await s.edge('salvage_claimed', { shipId: tug });
    expect((await hull()).owner_id).toBe(captain);
    expect((await view(claimsAt.getTime())).fuel.cold).toBeCloseTo(wreck.fuel.cold, 5);
  });

  it('counts a pickup of the scoop only once it is made', async () => {
    const { s, id, fly, plot, hull, view } = await setup();
    await pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_initial,star_fuel_stock)
       VALUES ('star','Sol',$1,$2,$3,'s','cold',6,1000,1000)`, [s.x + 12, s.y, `trip-fuel-${id}`]);
    await pool.query(`UPDATE ships SET accessories='["ram_scoop"]',conversions='{"ram_scoop":{"runPct":100}}' WHERE id=$1`, [id]);
    await fly(plot(24));
    const { fuel, flight_leg } = await hull();
    const pickup = flight_leg.scoop.credited;
    expect(pickup).toBeGreaterThan(0);
    const cold = async (share: number) => (await view(s.now + day * share)).fuel.cold;
    expect(await cold(0)).toBeCloseTo(50, 5);
    expect(await cold(0.25)).toBeCloseTo(50 - lane / 4, 5);
    expect(await cold(0.5)).toBeCloseTo(50 - lane / 2 + pickup / 2, 5);
    expect(await cold(1)).toBeCloseTo(fuel.cold, 9);
    expect(fuel.cold).toBeCloseTo(50 - lane + pickup, 9);
  });
});

describe('Trips under way at the change', () => {
  it('reads a leg launched by the previous version without creating or losing fuel', async () => {
    const { s, id, view, hull } = await setup();
    // As the previous version stored it: the tank already without the burn,
    // the receipt with its draws, nothing else.
    const { id: legId } = (await s.row('SELECT gen_random_uuid() AS id'))!;
    await pool.query(`UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+24,dest_y=y,
      departed_at=$2,arrives_at=$3,fuel=$4,fuel_rate_u_per_day=0,fuel_as_of=$2,flight_leg=$5 WHERE id=$1`,
      [id, new Date(s.now), new Date(s.now + day), { cold: 50 - lane }, { id: legId, draws: [{ grade: 'cold', units: lane }] }]);
    expect((await view(s.now + day / 2)).fuel.cold).toBeCloseTo(50 - lane / 2, 9);
    expect((await view(s.now + day)).fuel.cold).toBeCloseTo(50 - lane, 9);
    await s.apply({ id: '0', kind: 'ship_arrival', payload: { shipId: id, legId }, dueAt: new Date(s.now + day) });
    expect((await hull()).fuel.cold).toBeCloseTo(50 - lane, 9);
  });

  it('keeps the stored figure of a leg which has no receipt', async () => {
    const { s, id, view } = await setup();
    await pool.query(`UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+24,dest_y=y,
      departed_at=$2,arrives_at=$3,flight_leg=NULL WHERE id=$1`, [id, new Date(s.now), new Date(s.now + day)]);
    for (const share of [0, 0.5, 1]) {
      const v = await view(s.now + day * share);
      expect(v.fuel).toEqual({ cold: 50 });
      expect(v.fuelRatePerDay).toBeCloseTo(0, 9);
    }
  });
});

describe('Fuel promised to the trip', () => {
  it('refuses a gift of fuel in flight and says why', async () => {
    const { s, captain, id, cargo, fly, plot, hull } = await setup();
    const mate = await cargo('Second');
    await fly(plot(24));
    const before = await hull();
    for (const [from, to] of [[id, mate], [mate, id]] as const) {
      await expect(transferFuel(pool, captain, from, { toShipId: to, units: 1, nowMs: s.now + day / 2 }))
        .rejects.toThrow(/promised to the trip/);
    }
    expect(await hull()).toEqual(before);
  });

  it('lets a system burn only what the trip leaves free', async () => {
    const { s, captain, id, fly, plot, hull, view } = await setup();
    await pool.query(`UPDATE ships SET accessories='["electrolyzer"]',fuel=$2 WHERE id=$1`,
      [id, { cold: lane }]);
    await fly(plot(24));
    await pool.query(`UPDATE ships SET cargo='{"water":10}' WHERE id=$1`, [id]);
    const load = { itemKey: 'electrolyzer', runPct: 100 };
    const start = () => setConversion(pool, captain, id, load, { nowMs: s.now + day / 4, timeScale });
    await expect(start()).rejects.toThrow(/will burn all the fuel/);
    expect((await hull()).conversions).toEqual({});

    // A tenth of a unit free: the system stops there, and the trip still lands.
    await pool.query('UPDATE ships SET fuel=$2 WHERE id=$1', [id, { cold: 0.1 }]);
    await start();
    const at = s.now + day * 0.75;
    await combatTransaction(pool, async c => {
      const { rows } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id]);
      await settleConversion(c, rows[0], 'electrolyzer', at, timeScale);
    });
    expect((await hull()).fuel.cold).toBeCloseTo(0, 6);
    expect((await view(at)).fuel.cold).toBeCloseTo(lane / 4, 5);
    await s.edge('ship_arrival', { shipId: id });
    expect(await hull()).toMatchObject({ ...plot(24) });
  });
});
