/** @verifies docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { COMBAT, type BourseReceipt } from '@atg/shared';
import { inspectWorld } from '../../src/custody/worldAccess.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { collectExchangeClaim, exchangeTransaction } from '../../src/services/exchangeBase.js';
import { undockShip } from '../../src/services/ships.js';
import { BourseSite, exchangeLab, world } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
beforeEach(async () => { s = await new BourseSite(lab.pool, lab.server).setup(); });

describe('Titles and physical settlement', () => {
  it('resells 7 T of a 10 T title at Ornev, nets the second payment and releases only the matching bond', async () => {
    const { owner, visitor, place } = s;
    const initial = await s.oreCensus();
    await s.cross(owner, visitor, 10_000);
    const sale = { ...s.sell(visitor, 7_000, 2_500_000), depot: { kind: 'title' } };
    expect((await s.sign(visitor, sale)).receipt).toMatchObject({ ok: true, lockMt: 7000, bondMt: 0 });
    const extra = await s.post<BourseReceipt>(visitor, 'preview', { ...sale, get: 'steel_l', mT: 3000 });
    expect(extra).toMatchObject({ ok: false, refusal: 'insufficient_title', missingMt: 25 });
    expect((await s.desk(visitor)).positions.find((p) => p.resource === 'ore')).toMatchObject({
      mT: 9975, lockedMt: 7000, onSiteMt: 2975,
    });
    const purchase = await s.sign(owner, { ...s.buy(owner, 7000, 2_500_000), hours: 0, depot: { kind: 'title' } });
    expect(purchase.receipt).toMatchObject({ ok: true, fills: [{ price: 2_500_000, mT: 7000 }], feeMt: 0 });
    const desk = await s.desk(visitor);
    expect(desk.positions).toEqual(expect.arrayContaining([
      expect.objectContaining({ resource: 'ore', mT: 2975, lockedMt: 0 }),
      expect.objectContaining({ resource: 'water', mT: -2544, lockedMt: 2544, bondMt: 255 }),
    ]));
    expect(desk.trips).toHaveLength(1);
    expect(desk.trips[0]).toMatchObject({ resource: 'water', mT: 2544 });
    expect(await s.oreCensus()).toBeCloseTo(initial);
    const allowance = await tradeAllowance(lab.pool, visitor.id);
    // A later trade ban cannot confiscate a withdrawal or make it count twice.
    await lab.pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES($1,$2,true)', [place, visitor.id]);
    expect((await s.sign(visitor, s.sell(visitor))).receipt.refusal).toBe('trade_excluded');
    expect(await s.post(visitor, 'withdraw', { bodyId: place, resource: 'ore', mT: 3000 })).toMatchObject({ mT: 2975 });
    expect(await s.claims(visitor, place, 'ore', 'bourse_withdrawal')).toBeCloseTo(2.975);
    expect(await tradeAllowance(lab.pool, visitor.id)).toEqual(allowance);
    await s.post(visitor, 'withdraw', { bodyId: place, resource: 'ore', mT: 1 }, 409);
    expect(await s.oreCensus()).toBeCloseTo(initial);
  });

  it('keeps positions separate across places and forbids a title debit at the wrong exchange', async () => {
    const { owner, visitor, pilot } = s;
    await s.cross(owner, visitor);
    await s.npc(pilot.id, pilot.home, 'planet', 'merchant');
    await s.stop(visitor, pilot.home, true);
    await s.post(pilot, 'place', { bodyId: pilot.home, open: true });
    const foreign = { ...s.sell(visitor, 500), bodyId: pilot.home, depot: { kind: 'title' } };
    expect((await s.sign(visitor, foreign)).receipt).toMatchObject({ refusal: 'insufficient_title', missingMt: 500 });
    await s.sign(visitor, { ...foreign, depot: world(visitor.home) });
    await s.sign(pilot, { ...s.buy(pilot, 500), bodyId: pilot.home, hours: 0 });
    const desk = await s.desk(visitor);
    expect(desk.positions.filter((p) => p.resource === 'ore')).toEqual(expect.arrayContaining([
      expect.objectContaining({ bodyId: s.place, mT: 997 }),
      expect.objectContaining({ bodyId: pilot.home, mT: -500 }),
    ]));
    expect(desk.trips).toHaveLength(2);
  });

  it('cancels the entire book when the last Merchant undocks and preserves existing rights', async () => {
    const { visitor, owner } = s;
    const body = await s.planet(owner.id, { dx: 120 });
    await lab.pool.query("UPDATE players SET politics='mercantile' WHERE id=$1", [owner.id]);
    const governor = await s.ship(owner.id, 'Council', { category: 'personal', dock: body, dx: 120 });
    await s.stock(body, 'water', 500);
    await s.stock(body, 'food_1', 500);
    await s.stop(visitor, body);
    await s.stop(visitor, visitor.home);
    s.place = body;
    await s.post(owner, 'place', { bodyId: body, open: true });
    await s.cross({ ...visitor }, { ...owner, home: body });
    await s.sign(visitor, s.sell(visitor, 500));
    expect(await s.tons(visitor.home)).toBeCloseTo(18.35);
    await undockShip(lab.pool, owner.id, governor);
    await s.check();
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
    expect((await s.desk(owner)).places.find((p) => p.bodyId === body))
      .toMatchObject({ suspended: true, open: false, canOpen: false });
    expect((await s.sign(visitor, s.sell(visitor))).receipt.refusal).toBe('suspended');
    expect((await s.shipment(visitor)).mT).toBe(1000);
    await s.post(visitor, 'withdraw', { bodyId: body, resource: 'water', mT: 1000 });
    expect(await s.claims(visitor, body, 'water', 'bourse_withdrawal')).toBeCloseTo(1);
  });

  it('keeps the book open when a permanent Merchant remains, then suspends it on a voluntary close', async () => {
    const { owner, visitor, place } = s;
    await lab.pool.query("UPDATE players SET politics='mercantile' WHERE id=$1", [owner.id]);
    const personal = await s.ship(owner.id, 'Temporary governor', { category: 'personal', dock: place });
    await s.sign(visitor, s.sell(visitor));
    await undockShip(lab.pool, owner.id, personal);
    expect((await s.book(visitor)).asks).toHaveLength(1);
    await s.post(owner, 'place', { bodyId: place, open: false });
    expect((await s.book(visitor)).asks).toEqual([]);
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    await s.post(owner, 'place', { bodyId: place, open: true });
    expect((await s.book(visitor)).asks).toEqual([]);
  });

  it('unwinds unsold cover before conquest, retains the executed lien and pays the old owner after delivery', async () => {
    const { visitor, owner, pilot } = s;
    const initial = await s.oreCensus();
    await s.cross();
    await s.sign(visitor, s.sell(visitor, 2000));
    const depot = visitor.home;
    const trip = await s.shipment(visitor);
    await exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [depot]);
      await conquer(c, { id: randomUUID(), body_id: depot, owner_id: pilot.id, defender_id: visitor.id,
        actor_id: pilot.ship }, 'Mine', Date.now());
    });
    await s.check();
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    expect(await s.tons(depot)).toBeCloseTo(18.9 * COMBAT.plunderFraction);
    expect(await s.claims(visitor, depot, 'ore', 'plunder')).toBeCloseTo(18.9 * (1 - COMBAT.plunderFraction));
    expect(await s.oreCensus()).toBeCloseTo(initial);
    await s.post(visitor, 'load', { tripId: trip.id, shipId: visitor.ship, mT: 1000 });
    await s.stop(visitor, s.place, true);
    await s.post(visitor, 'deliver', { tripId: trip.id });
    expect(await s.claims(visitor, depot, 'ore', 'bourse_refund')).toBeCloseTo(0.1);
    expect((await s.book(owner)).vault.ore).toBe(1000);
    expect(await s.oreCensus()).toBeCloseTo(initial);
  });

  async function fall(depot: string, name: string) {
    const { visitor, pilot } = s;
    await exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [depot]);
      await conquer(c, { id: randomUUID(), body_id: depot, owner_id: pilot.id, defender_id: visitor.id,
        actor_id: pilot.ship }, name, Date.now());
    });
    await s.check();
  }

  it('opens the whole stock, keeps signed orders, and lets a conquest take only what is left or resting', async () => {
    const { visitor, owner } = s;
    const depot = visitor.home;
    expect((await s.sign(visitor, s.sell(visitor, 10_000))).receipt)
      .toMatchObject({ ok: false, refusal: 'share_cap', missingMt: 1000 });
    await s.post(visitor, 'share', { bodyId: depot, resource: 'ore', pct: 100 });
    await s.cross(visitor, owner, 10_000);
    const resting = await s.sign(visitor, s.sell(visitor, 5000));
    expect(resting.receipt).toMatchObject({ ok: true, lockMt: 5000, bondMt: 500, restingMt: 5000 });
    // Lowering the cap never moves an order in force.
    await s.post(visitor, 'share', { bodyId: depot, resource: 'ore', pct: 0 });
    expect((await s.desk(visitor)).orders.map(o => o.id)).toEqual([resting.orderId]);
    expect(await s.tons(depot)).toBeCloseTo(3.5);
    await fall(depot, 'Mine');
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    // 3.5 T left and 5.5 T returned by the resting order are exposed. The 11 T lien is not.
    expect(await s.tons(depot)).toBeCloseTo(9 * COMBAT.plunderFraction);
    expect(await s.claims(visitor, depot, 'ore', 'plunder')).toBeCloseTo(9 * (1 - COMBAT.plunderFraction));
    expect((await s.shipment(visitor)).mT).toBe(10_000);
  });

  it('returns a reward nobody accepted to the stock before a conquest', async () => {
    const { visitor, owner } = s;
    const depot = visitor.home;
    await s.post(visitor, 'share', { bodyId: depot, resource: 'ore', pct: 100 });
    await s.cross(visitor, owner);
    const trip = await s.shipment(visitor);
    await s.post(visitor, 'offer', { tripId: trip.id, reward: { resource: 'ore', mT: 18_000, depotBodyId: depot } });
    expect(await s.tons(depot)).toBeCloseTo(0.9);
    await fall(depot, 'Mine');
    expect(await s.tons(depot)).toBeCloseTo(18.9 * COMBAT.plunderFraction);
    expect(await s.claims(visitor, depot, 'ore', 'plunder')).toBeCloseTo(18.9 * (1 - COMBAT.plunderFraction));
    // The shipment itself stays due, without its offer.
    expect(await s.shipment(visitor)).toMatchObject({ status: 'ready', reward: null, mT: trip.mT });
    await s.post(visitor, 'unoffer', { tripId: trip.id }, 409);
  });

  it('keeps the reward a pilot has accepted out of a conquest', async () => {
    const { visitor, owner, pilot, place } = s;
    const depot = visitor.home;
    await s.post(visitor, 'share', { bodyId: depot, resource: 'ore', pct: 100 });
    await s.cross(visitor, owner);
    const trip = await s.shipment(visitor);
    await s.post(visitor, 'offer', { tripId: trip.id, reward: { resource: 'ore', mT: 18_000, depotBodyId: depot } });
    await s.stop(pilot, place, true);
    await s.stop(pilot, depot);
    await s.post(pilot, 'accept', { tripId: trip.id, shipId: pilot.ship });
    await fall(depot, 'Mine');
    expect(await s.tons(depot)).toBeCloseTo(0.9 * COMBAT.plunderFraction);
    expect(await s.shipment(visitor)).toMatchObject({ status: 'accepted', reward: { resource: 'ore', mT: 18_000 } });
    await s.post(visitor, 'unoffer', { tripId: trip.id });
    expect(await s.claims(visitor, depot, 'ore', 'bourse_refund')).toBeCloseTo(18);
  });

  it('suspends a conquered place even with the same permanent Merchant and drops old share instructions', async () => {
    const { visitor, owner, pilot, place } = s;
    await s.post(owner, 'share', { bodyId: place, resource: 'ore', pct: 42 });
    await s.sign(visitor, s.sell(visitor));
    await exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [place]);
      await conquer(c, { id: randomUUID(), body_id: place, owner_id: pilot.id, defender_id: owner.id,
        actor_id: pilot.ship }, 'Ornev', Date.now());
    });
    await s.check();
    const desk = await s.desk(pilot);
    expect(desk.places.find((p) => p.bodyId === place)).toMatchObject({ open: false, suspended: true, canOpen: true });
    expect(desk.depots.find((d) => d.bodyId === place)?.sharePct.ore).toBe(50);
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    await s.post(owner, 'place', { bodyId: place, open: true }, 403);
    await s.post(pilot, 'place', { bodyId: place, open: true });
  });

  it.each(['place', 'depot'])('recovers the lost %s through ordinary claims on a surviving owned world', async (lost) => {
    const { owner, visitor, place } = s;
    await s.cross();
    expect((await inspectWorld(lab.pool, place, owner.id, Date.now())).problem).toBe('outstandingContract');
    const ash = lost === 'place' ? place : visitor.home;
    const x = Number((await s.row('SELECT x FROM bodies WHERE id=$1', [ash]))!.x);
    const star = await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
       VALUES('star','Spent',$1,$2,$3,'m',0,100,now(),2) RETURNING id`, [x + 1, s.y, randomUUID()],
    );
    await s.apply({ id: '0', kind: 'star_supernova', dueAt: new Date(), payload: { bodyId: star!.id } });
    await s.check();
    const home = await s.planet(owner.id, { dx: 200 });
    const parcel = await s.row(
      `SELECT id,tons FROM exchange_claims WHERE body_id=$1 AND player_id=$2
        AND resource='ore' AND reason='bourse_default'`, [ash, owner.id],
    );
    expect(parcel?.tons).toBeCloseTo(1.1);
    await collectExchangeClaim(lab.pool, owner.id, { claimId: parcel!.id, targetBodyId: home });
    expect(await s.tons(home)).toBeCloseTo(1.1);
    expect((await s.desk(visitor)).trips).toEqual([]);
    if (lost === 'place') {
      expect(await s.claims(visitor, ash, 'water', 'bourse_recovery')).toBeCloseTo(1.995);
      await s.get(visitor, `/${ash}/book?base=ore&quote=water`, 404);
    }
  });
});
