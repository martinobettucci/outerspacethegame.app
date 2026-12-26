/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { bourseRules as rules, exchangeDeadline } from '@atg/shared';
import { deliverTrip } from '../../src/bourse/freight.js';
import { config } from '../../src/config.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { processDueEvents, type GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { BourseSite, exchangeLab } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });

async function early(s: BourseSite, event: GameEvent) {
  await s.apply({ ...event, id: '0', dueAt: new Date(event.dueAt.getTime() - 1) });
  await s.check();
}

async function replay(s: BourseSite, event: GameEvent) {
  await s.apply(event);
  await s.check();
  await s.apply(event);
  await s.check();
}

describe('Worker deadlines and idempotence', () => {
  it('drains a real expiry with the timeline worker and does not process it again', async () => {
    const s = await new BourseSite(lab.pool, lab.server).setup();
    const { visitor } = s;
    const { orderId } = await s.sign(visitor, s.sell(visitor));
    const event = await s.edge('bourse_expiry', { orderId }, false);
    const drain = () => processDueEvents(lab.pool, baseHandlers(config.TIME_SCALE),
      { batchSize: 1, nowMs: event.dueAt.getTime() });
    const first = await drain();
    expect(first.processed).toBeGreaterThan(0);
    expect(first.failed).toBe(0);
    expect(await drain()).toEqual({ processed: 0, failed: 0 });
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    await s.apply(event);
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    await s.check();
  });

  it.each([1, 3600])('schedules expiry, acceptance and default in game time at ×%i', async (scale) => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = scale;
      const s = await new BourseSite(lab.pool, lab.server).setup();
      const { visitor, pilot, place, owner } = s;
      const before = await s.oreCensus();
      const { orderId } = await s.sign(visitor, { ...s.sell(visitor), hours: 72 });
      const order = await s.row('SELECT placed_at,expires_at FROM bourse_orders WHERE id=$1', [orderId]);
      const expiry = await s.edge('bourse_expiry', { orderId }, false);
      expect(expiry.dueAt.getTime()).toBe(exchangeDeadline(order!.placed_at.getTime(), 72, scale));
      expect(expiry.dueAt).toEqual(order!.expires_at);
      await early(s, expiry);
      expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
      await replay(s, expiry);
      expect(await s.tons(visitor.home)).toBeCloseTo(20);
      expect((await s.desk(visitor)).orders).toHaveLength(0);

      const { taker } = await s.cross();
      const { id: tripId } = await s.shipment(visitor);
      const trip = await s.row('SELECT created_at,due_at FROM bourse_trips WHERE id=$1', [tripId]);
      const delivery = await s.edge('bourse_delivery', { tripId }, false);
      expect(delivery.dueAt.getTime()).toBe(exchangeDeadline(trip!.created_at.getTime(), 24 * rules.BOURSE_DELIVERY_DAYS, scale));
      expect(delivery.dueAt.toISOString()).toBe(taker.receipt.dueAt);
      expect(trip!.due_at).toEqual(delivery.dueAt);
      const allowance = await tradeAllowance(lab.pool, owner.id);
      await s.stop(pilot, place);
      await s.stop(pilot, visitor.home);
      await s.post(visitor, 'offer', { tripId, reward: { depotBodyId: visitor.home, resource: 'carbon', mT: 200 } });
      const reservation = { tripId, shipId: pilot.ship };
      const start = Date.now();
      await s.post(pilot, 'accept', reservation);
      const end = Date.now();
      const window = await s.edge('bourse_load_window', reservation, false);
      expect(window.dueAt.getTime()).toBeGreaterThanOrEqual(exchangeDeadline(start, rules.BOURSE_LOAD_HOURS, scale));
      expect(window.dueAt.getTime()).toBeLessThanOrEqual(exchangeDeadline(end, rules.BOURSE_LOAD_HOURS, scale));
      await early(s, window);
      expect((await s.shipment(visitor)).status).toBe('accepted');
      await replay(s, window);
      expect((await s.shipment(visitor)).status).toBe('offered');
      const other = await s.ship(pilot.id, 'Relief', { category: 'cargo', size: 's', crew: 1, dock: visitor.home });
      await s.post(pilot, 'accept', { tripId, shipId: other });
      await s.apply(window);
      expect((await s.desk(pilot)).trips[0]).toMatchObject({ status: 'accepted', shipId: other });
      await early(s, delivery);
      expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBe(0);
      await replay(s, delivery);
      expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
      expect((await s.desk(visitor)).trips).toHaveLength(0);
      expect((await s.desk(owner)).positions.find((p) => p.resource === 'ore')).toBeUndefined();
      expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20);
      expect(await tradeAllowance(lab.pool, owner.id)).toEqual(allowance);
      expect(await s.oreCensus()).toBeCloseTo(before);
    } finally {
      config.TIME_SCALE = original;
    }
  });

  it.each([0,5])('retires expired or uncovered cross-book orders when paying the oldest title (pledged on day %i)', async (day) => {
    const s = await new BourseSite(lab.pool, lab.server).setup();
    const { owner, visitor, pilot, place } = s;
    const before = await s.oreCensus();
    await s.cross();
    const trip = await s.shipment(visitor);
    await s.stop(pilot, place);
    await s.cross(owner, pilot);
    const due = await s.edge('bourse_delivery', { tripId: trip.id }, false);
    const at = exchangeDeadline(Date.now(), day * 24, config.TIME_SCALE);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(at);
    try {
      const resale = await s.sign(owner, { ...s.sell(owner, 500), get: 'steel_l', hours: 168, depot: { kind: 'title' } });
      expect(resale.orderId).toBeTruthy();
      const expiry = await s.edge('bourse_expiry', { orderId: resale.orderId }, false);
      expect(expiry.dueAt < due.dueAt).toBe(day === 0);
      await replay(s, due);
      await replay(s, expiry);
    } finally {
      clock.mockRestore();
    }
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    expect(await s.claims(pilot, visitor.home, 'ore', 'bourse_default')).toBe(0);
    expect((await s.desk(pilot)).positions.find((p) => p.resource === 'ore')?.mT).toBe(997);
    expect((await s.desk(owner)).orders).toHaveLength(0);
    expect((await s.book(owner)).vault.ore).toBe(1000);
    expect(await s.oreCensus()).toBeCloseTo(before);
  });

  it('never counts the principal twice when a late ship arrives seven game days after default', async () => {
    const s = await new BourseSite(lab.pool, lab.server).setup();
    const { owner, visitor, place } = s;
    const before = await s.oreCensus();
    await s.cross();
    const tripId = (await s.shipment(visitor)).id;
    await s.post(visitor, 'load', { tripId, shipId: visitor.ship, mT: 1000 });
    const due = await s.edge('bourse_delivery', { tripId }, false);
    await replay(s, due);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    expect((await s.desk(visitor)).trips[0]).toMatchObject({ status: 'aboard', mT: 1000 });
    expect(await s.oreCensus()).toBeCloseTo(before);
    await s.stop(visitor, place);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(
      exchangeDeadline(due.dueAt.getTime(), 24 * rules.BOURSE_LATE_DAYS, config.TIME_SCALE),
    );
    try {
      await deliverTrip(lab.pool, visitor.id, tripId);
    } finally {
      clock.mockRestore();
    }
    await s.check();
    await s.apply(due);
    expect(await s.claims(visitor, place, 'ore', 'bourse_parcel')).toBeCloseTo(1);
    expect((await s.book(owner)).vault.ore ?? 0).toBe(0);
    expect(await s.tons(visitor.home)).toBeCloseTo(17.9);
    expect(await s.oreCensus()).toBeCloseTo(before);
  });
});
