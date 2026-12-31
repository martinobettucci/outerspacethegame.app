/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/BOURSE.md §3 */
/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { COMBAT, junkCellOf } from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { BourseSite, exchangeLab, type Trader } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
beforeEach(async () => { s = await new BourseSite(lab.pool, lab.server).setup(); });

const reward = (shipper: Trader, mT = 503) => ({ resource: 'carbon', mT, depotBodyId: shipper.home });

async function openRoute() {
  const { pilot, visitor, place } = s;
  await s.cross();
  const tripId = (await s.shipment(visitor)).id;
  await s.post(visitor, 'offer', { tripId, reward: reward(visitor) });
  await s.stop(pilot, place);
  await s.stop(pilot, visitor.home, true);
  return tripId;
}

async function sink(ship: string) {
  await exchangeTransaction(lab.pool, async (c) => {
    await lockFleets(c, [ship]);
    const { rows: [hull] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [ship]);
    const point = { x: Number(hull.x), y: Number(hull.y) };
    const now = Date.now();
    await destroyShip(c, hull, point, now);
    await destroyShip(c, hull, point, now);
    const { rows: [field] } = await c.query('SELECT floating FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
      [junkCellOf(point.x), junkCellOf(point.y)]);
    expect(field).toBeDefined();
    expect(field.floating).not.toHaveProperty('ore');
  });
  await s.check();
}

describe('Sealed convoys', () => {
  it('refuses a reward that would leave the residents under three days of real meals', async () => {
    const { visitor } = s;
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    // 1000 adult Vess need 2.4 T of real meals for three days. The staple rations at home give 1.2.
    await lab.pool.query(
      `UPDATE bodies SET population=1000,pop_children=0,pop_seniors=0,peoples='{"vess":{"actives":1000}}' WHERE id=$1`,
      [visitor.home]);
    await s.stock(visitor.home, 'food_1', 1.6);
    await s.stock(visitor.home, 'food_2', 0);
    await s.stock(visitor.home, 'food_3', 3);
    const offer = (mT: number) => ({ tripId, reward: { resource: 'food_3', mT, depotBodyId: visitor.home } });
    await s.post(visitor, 'offer', offer(1801), 409);
    // The residents eat while the test runs: a little less than the exact 1.8 T.
    await s.post(visitor, 'offer', offer(1500));
  });

  it('shares the hold with ground units, splits a lien, then unloads only at the destination', async () => {
    const { owner, visitor, place } = s;
    const shipId = visitor.ship;
    await s.cross(visitor, owner, 3500);
    const trip = await s.shipment(visitor);
    expect(trip).toMatchObject({ containers: 4, status: 'ready', from: { bodyId: visitor.home }, to: { bodyId: place } });
    const still = await s.oreCensus();
    const tank = await s.unit(visitor.id, visitor.home, 'tank_ground');
    await lab.pool.query("UPDATE ground_units SET status='cargo',body_id=NULL,ship_id=$1 WHERE id=$2", [shipId, tank]);
    const count = async () => (await s.row('SELECT vehicle_containers FROM ships WHERE id=$1', [shipId]))!.vehicle_containers;
    expect(await count()).toBe(2);
    await s.post(visitor, 'load', { tripId: trip.id, shipId, mT: 1001 }, 409);
    const part = await s.post(visitor, 'load', { tripId: trip.id, shipId, mT: 1000 });
    expect(part.tripId).not.toBe(trip.id);
    expect(await count()).toBe(3);
    const manifest = await s.desk(visitor);
    expect(manifest.ships.find((h) => h.id === shipId)?.freeContainers).toBe(0);
    expect(manifest.trips).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: part.tripId, mT: 1000, containers: 1, shipId, status: 'aboard', dueAt: trip.dueAt }),
      expect.objectContaining({ id: trip.id, mT: 2500, status: 'ready', dueAt: trip.dueAt }),
    ]));
    expect((await s.row('SELECT cargo FROM ships WHERE id=$1', [shipId]))!.cargo).toEqual({});
    await s.post(visitor, 'deliver', { tripId: part.tripId }, 409);
    await s.post(owner, 'deliver', { tripId: part.tripId }, 404);
    await s.stop(visitor, place, true);
    await lab.pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES($1,$2,true)', [place, visitor.id]);
    await s.post(visitor, 'deliver', { tripId: part.tripId });
    await s.post(visitor, 'deliver', { tripId: part.tripId }, 404);
    expect(await count()).toBe(2);
    expect(await s.tons(visitor.home)).toBeCloseTo(20 - 3.85 + 0.1);
    expect((await s.book(owner)).vault.ore).toBe(1000);
    expect((await s.desk(visitor)).positions.find((p) => p.resource === 'ore')).toMatchObject({
      mT: -2500, bondMt: 250, lockedMt: 2500,
    });
    await s.edge('bourse_delivery', { tripId: part.tripId });
    await s.check();
    expect(await s.oreCensus()).toBeCloseTo(still);
  });

  it('seals only the unpledged local amount and creates one shipper claim, without a new receipt', async () => {
    const { owner, visitor, place } = s;
    await s.cross(owner, visitor);
    const before = await s.oreCensus();
    const allowance = await tradeAllowance(lab.pool, visitor.id);
    const title = { bodyId: place, resource: 'ore', mT: 2000 };
    await s.post(visitor, 'seal', { ...title, toBodyId: place }, 409);
    const sealed = await s.post(visitor, 'seal', { ...title, toBodyId: visitor.home });
    expect(sealed.mT).toBe(997);
    const tripId = sealed.tripId!;
    expect(await s.shipment(visitor)).toMatchObject({ id: tripId, dueAt: null, mT: 997, containers: 1 });
    await s.post(visitor, 'withdraw', title, 409);
    const load = { tripId, shipId: visitor.ship, mT: 997 };
    await s.post(visitor, 'load', load, 409);
    await s.stop(visitor, place);
    await s.post(visitor, 'load', load);
    await s.post(visitor, 'load', load, 409);
    await s.stop(visitor, visitor.home);
    await s.post(visitor, 'deliver', { tripId });
    expect(await s.claims(visitor, visitor.home, 'ore', 'bourse_parcel')).toBeCloseTo(0.997);
    expect((await s.book(owner)).vault.ore).toBe(3);
    expect(await tradeAllowance(lab.pool, visitor.id)).toEqual(allowance);
    expect(await s.oreCensus()).toBeCloseTo(before);
  });

  it('shows no shipper accounts and requires visits to both ends even with the offer id', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    const accept = { tripId, shipId: pilot.ship };
    await s.post(visitor, 'offer', { tripId, reward: reward(visitor) });
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(19.497);
    expect((await s.desk(pilot)).carrierOffers).toEqual([]);
    await s.stop(pilot, place, true);
    await s.post(pilot, 'accept', accept, 404);
    expect((await s.desk(pilot)).carrierOffers).toEqual([]);
    await s.stop(pilot, visitor.home);
    const offers = (await s.desk(pilot)).carrierOffers;
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({
      id: tripId, shipId: null, mine: false, status: 'offered', atDestination: false, reward: { resource: 'carbon', mT: 503 },
    });
    expect(JSON.stringify(offers)).not.toContain(visitor.id);
    expect(JSON.stringify(offers)).not.toContain(visitor.ship);
    expect(JSON.stringify(offers)).not.toContain('depotBodyId');
    await s.post(pilot, 'accept', { tripId, shipId: owner.ship }, 404);
    await s.post(pilot, 'accept', accept);
    await s.stop(owner, visitor.home);
    await s.post(owner, 'accept', { tripId, shipId: owner.ship }, 404);
    expect((await s.desk(visitor)).trips[0]).toMatchObject({ status: 'accepted', shipId: null });
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 }, 403);
    await s.post(visitor, 'unoffer', { tripId });
    await s.post(visitor, 'unoffer', { tripId }, 409);
    await s.post(pilot, 'load', { ...accept, mT: 1000 }, 404);
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20);
    expect(await s.shipment(visitor)).toMatchObject({ status: 'ready', reward: null });
  });

  it('allocates the entire locked reward between two parcels and charges the carrier only once per part', async () => {
    const { pilot, visitor, place } = s;
    const tripId = await openRoute();
    const before = await s.oreCensus();
    const accept = { tripId, shipId: pilot.ship };
    await s.post(pilot, 'accept', accept);
    await s.post(pilot, 'load', { ...accept, mT: 1 }, 409);
    const part = await s.post(pilot, 'load', { ...accept, mT: 400 });
    expect((await s.desk(pilot)).trips).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: part.tripId, status: 'aboard', reward: { resource: 'carbon', mT: 201 } }),
      expect.objectContaining({ id: tripId, status: 'accepted', reward: { resource: 'carbon', mT: 302 } }),
    ]));
    await s.post(pilot, 'load', { ...accept, mT: 600 });
    await s.post(visitor, 'unoffer', { tripId }, 409);
    const paid = await tradeAllowance(lab.pool, pilot.id);
    expect(paid.remainingT).toBeCloseTo(COMBAT.receiptLimitT - 0.503);
    expect(await s.claims(pilot, place, 'carbon', 'bourse_freight')).toBe(0);
    // The shipper can acknowledge arrival without learning whose ship
    // is in orbit, its route or its identity. A reading can go stale.
    const arrival = async (there: boolean) => {
      const byShipper = (await s.desk(visitor)).trips.find(row => row.id === tripId)!;
      const byPilot = (await s.desk(pilot)).trips.find(row => row.id === tripId)!;
      expect(byShipper).toMatchObject({ mine: true, atDestination: there, shipId: null, status: 'aboard' });
      expect(JSON.stringify(byShipper)).not.toContain(pilot.ship);
      expect(JSON.stringify(byShipper)).not.toContain(pilot.id);
      expect(byPilot).toMatchObject({ mine: false, atDestination: there, shipId: pilot.ship, status: 'aboard' });
    };
    await arrival(false);
    await s.stop(pilot, place, true);
    await arrival(true);
    await s.stop(pilot, visitor.home);
    await arrival(false);
    await s.post(visitor, 'deliver', { tripId }, 409);
    expect(await s.claims(pilot, place, 'carbon', 'bourse_freight')).toBe(0);
    await s.stop(pilot, place);
    await arrival(true);
    await s.post(visitor, 'deliver', { tripId: part.tripId });
    await s.post(pilot, 'deliver', { tripId });
    expect(await s.claims(pilot, place, 'carbon', 'bourse_freight')).toBeCloseTo(0.503);
    expect(await tradeAllowance(lab.pool, pilot.id)).toEqual(paid);
    expect(await s.tons(visitor.home)).toBeCloseTo(19);
    expect(await s.oreCensus()).toBeCloseTo(before);
    expect((await s.desk(pilot)).trips).toHaveLength(0);
  });

  it('keeps the physical surplus sealed when opposite obligations net in flight', async () => {
    const { visitor, owner, place } = s;
    await s.cross();
    const before = await s.oreCensus();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    await s.cross(owner, visitor, 500);
    const balance = (await s.desk(visitor)).positions.find((p) => p.resource === 'ore');
    expect(balance?.mT).toBe(-502);
    expect((await s.desk(visitor)).trips.find((t) => t.id === tripId)).toMatchObject({ mT: 1000, status: 'aboard' });
    expect(await s.oreCensus()).toBeCloseTo(before);
    await s.stop(visitor, place);
    await s.post(visitor, 'deliver', { tripId });
    expect(await s.claims(visitor, place, 'ore', 'bourse_parcel')).toBeCloseTo(0.498);
    expect((await s.book(owner)).vault.ore).toBe(1002);
    expect(await s.oreCensus()).toBeCloseTo(before);
  });

  it('burns a destroyed convoy once, returns its reward, writes off an uncovered title and cancels its resale', async () => {
    const { visitor, owner, pilot } = s;
    await s.stock(visitor.home, 'ore', 2.2);
    const tripId = await openRoute();
    // The local works spend only the unpledged half before loss of the cargo.
    expect(await s.tons(visitor.home)).toBeCloseTo(1.1);
    await s.stock(visitor.home, 'ore', 0);
    const before = await s.oreCensus();
    const resale = await s.sign(owner, { ...s.sell(owner, 500), depot: { kind: 'title' } });
    expect(resale.orderId).toBeTruthy();
    await s.post(pilot, 'accept', { tripId, shipId: pilot.ship });
    await s.post(pilot, 'load', { tripId, shipId: pilot.ship, mT: 1000 });
    expect(await s.oreCensus()).toBeCloseTo(before);
    await sink(pilot.ship);
    expect(await s.oreCensus()).toBeCloseTo(before - 1);
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20);
    expect(await s.shipment(visitor)).toMatchObject({ mT: 100, status: 'ready', reward: null });
    const book = await s.desk(owner);
    expect(book.orders).toHaveLength(0);
    expect(book.positions.find((p) => p.resource === 'ore')?.mT).toBe(100);
    expect(await s.claims(pilot, s.place, 'carbon', 'bourse_freight')).toBe(0);
  });

  it('loses sealed warehouse freight before conquest divides the remaining ordinary stock', async () => {
    const { pilot, visitor } = s;
    const before = await s.oreCensus();
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    const depot = visitor.home;
    const store = await s.building(depot, 'warehouse');
    await lab.pool.query("UPDATE ships SET status='warehoused',warehouse_id=$2 WHERE id=$1", [visitor.ship, store]);
    await exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [depot]);
      await conquer(c, { id: randomUUID(), body_id: depot, owner_id: pilot.id, defender_id: visitor.id,
        actor_id: pilot.ship }, 'Warehouse', Date.now());
    });
    await s.check();
    expect(await s.row('SELECT owner_id,vehicle_containers FROM ships WHERE id=$1', [visitor.ship]))
      .toMatchObject({ owner_id: pilot.id, vehicle_containers: 0 });
    expect(await s.tons(depot)).toBeCloseTo(18 * COMBAT.plunderFraction);
    expect(await s.claims(visitor, depot, 'ore', 'plunder')).toBeCloseTo(18 * (1 - COMBAT.plunderFraction));
    expect(await s.shipment(visitor)).toMatchObject({ id: tripId, mT: 1000, status: 'ready' });
    expect(await s.oreCensus()).toBeCloseTo(before - 1);
  });

  it('burns a boarded parcel before ownership transfer and funds replacement from bond then free stock', async () => {
    const { pilot, visitor } = s;
    const before = await s.oreCensus();
    await s.cross();
    const targetId = visitor.ship;
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: targetId, mT: 1000 });
    const shipId = await s.ship(pilot.id, 'Prize crew');
    await lab.pool.query(
      `UPDATE ships SET status='idle',docked_body_id=NULL,docked_at=NULL,x=$2,y=$3,
          hull_hp=80,fuel='{}' WHERE id=$1`, [targetId, s.x + 0.3, s.y],
    );
    await s.order(pilot.id, { action: 'board', shipId, targetId }, Date.now());
    const hold = await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId]);
    const event = await s.edge('combat_operation', { id: hold!.id });
    await s.apply(event);
    await s.check();
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [targetId])).toMatchObject({
      owner_id: pilot.id, vehicle_containers: 0, cargo: {},
    });
    expect((await s.desk(pilot)).trips).toHaveLength(0);
    expect(await s.shipment(visitor)).toMatchObject({ id: tripId, mT: 1000, status: 'ready' });
    expect((await s.desk(visitor)).positions.find((p) => p.resource === 'ore')?.bondMt).toBe(0);
    expect(await s.tons(visitor.home)).toBeCloseTo(18);
    expect(await s.oreCensus()).toBeCloseTo(before - 1);
  });
});
