/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { bourseRules as rules, exchangeDeadline, type BourseQuoteRow, type BourseReceipt } from '@atg/shared';
import { config } from '../../src/config.js';
import { inspectWorld } from '../../src/custody/worldAccess.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import type { GameEvent } from '../../src/sim/events.js';
import { BourseSite, exchangeLab } from './bourseFixtures.js';

const fee = (mt: number) => rules.bourseHouseFeeMt(mt, 'visitor', 'owner');
let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
const original = config.TIME_SCALE;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
afterEach(() => {
  vi.restoreAllMocks();
  config.TIME_SCALE = original;
});

async function replay(edge: GameEvent) {
  await s.apply(edge);
  await s.check();
  await s.apply(edge);
  await s.check();
}

describe.each([1, 3600])('Fully funded forward books at ×%i', (scale) => {
  beforeEach(async () => {
    config.TIME_SCALE = scale;
    s = await new BourseSite(lab.pool, lab.server).setup();
  });

  it.each(rules.BOURSE_TERM_DAYS)('isolates %i game days through execution, promotion and default', async (termDays) => {
    const { owner, visitor, pilot, place } = s;
    const before = await s.oreCensus();
    const sale = { ...s.sell(visitor), termDays, hours: 168, expectedMaturityAt: null };
    await s.get(pilot, `/${place}/book?base=ore&quote=water&termDays=${termDays}`, 404);
    await s.post(pilot, 'order', { ...s.buy(pilot), termDays, expectedMaturityAt: null }, 404);
    const preview = await s.post<BourseReceipt>(visitor, 'preview', sale);
    expect(preview).toMatchObject({ ok: true, lockMt: 1000, bondMt: 100, restingMt: 1000 });
    expect((await s.book(owner, termDays)).maturityAt).toBeNull();
    expect((await s.sign(owner, { ...s.buy(owner), hours: 0, termDays })).orderId).toBeNull();
    expect(await s.row('SELECT FROM bourse_series WHERE body_id=$1', [place])).toBeUndefined();
    const made = await s.sign(visitor, { ...sale, expectedMaturityAt: null });
    const date = made.receipt.maturityAt!;
    const maturityMs = Date.parse(date);
    const stored = await s.row('SELECT * FROM bourse_orders WHERE id=$1', [made.orderId]);
    expect(maturityMs).toBe(exchangeDeadline(stored!.placed_at.getTime(), termDays * 24, scale));
    expect(stored!.maturity_at.toISOString()).toBe(date);
    expect(stored!.expires_at.getTime()).toBeLessThanOrEqual(maturityMs);
    expect((await s.desk(visitor)).orders[0]).toMatchObject({ maturityAt: date, lockedMt: 1000, bondMt: 100 });
    expect((await s.sign(owner, { ...s.buy(owner), termDays, expectedMaturityAt: null })).receipt.refusal)
      .toBe('series_changed');
    expect((await s.book(owner)).asks).toEqual([]);
    const book = await s.book(owner, termDays);
    expect(book).toMatchObject({ maturityAt: date, asks: [{ price: 2_000_000, mT: 1000 }], last: null });
    expect(JSON.stringify(book)).not.toContain(visitor.id);
    expect(JSON.stringify(book)).not.toContain(visitor.home);
    const query = '/compare?give=water&get=ore&mT=1000&termDays=' + termDays;
    expect((await s.get<{ rows: BourseQuoteRow[] }>(owner, query)).rows).toMatchObject([
      { bodyId: place, maturityAt: date, averagePrice: 2_000_000, executableMt: 1000 },
    ]);
    const bought = await s.sign(owner, { ...s.buy(owner), termDays, hours: 0, expectedMaturityAt: date });
    expect(bought.receipt).toMatchObject({ ok: true, maturityAt: date, fills: [{ price: 2_000_000, mT: 1000 }] });
    const due = exchangeDeadline(maturityMs, rules.BOURSE_DELIVERY_DAYS * 24, scale);
    expect(Date.parse(bought.receipt.dueAt)).toBe(due);
    expect(await s.book(owner)).toMatchObject({ last: null, vault: {} });
    expect(await s.book(owner, termDays)).toMatchObject({ last: { price: 2_000_000 }, vault: { water: 2000 } });
    expect((await s.desk(visitor)).positions).toEqual(expect.arrayContaining([
      expect.objectContaining({ resource: 'ore', mT: -1000, lockedMt: 1000, bondMt: 100, maturityAt: date, dueAt: null }),
      expect.objectContaining({ resource: 'water', mT: 1995, onSiteMt: 0, maturityAt: date }),
    ]));
    expect((await s.desk(visitor)).trips).toHaveLength(0);
    expect((await inspectWorld(lab.pool, visitor.home, visitor.id, Date.now())).problem).toBe('outstandingContract');
    const pickup = { bodyId: place, resource: 'water', mT: 2000 };
    await s.post(visitor, 'withdraw', pickup, 409);
    await s.post(visitor, 'seal', { ...pickup, toBodyId: visitor.home }, 409);
    const lien = await s.row('SELECT id FROM bourse_forward_liens WHERE body_id=$1', [place]);
    await s.post(visitor, 'load', { tripId: lien!.id, shipId: visitor.ship, mT: 1000 }, 404);
    expect(await s.oreCensus()).toBeCloseTo(before, 6);
    const allowance = await tradeAllowance(lab.pool, visitor.id);
    await s.post(owner, 'place', { bodyId: place, open: false });
    const edge = await s.edge('bourse_maturity', { bodyId: place, maturityMs }, false);
    expect(edge.dueAt.getTime()).toBe(maturityMs);
    await s.apply({ ...edge, id: '0', dueAt: new Date(maturityMs - 1) });
    await s.apply({ ...edge, id: '0', payload: { bodyId: place, maturityMs: maturityMs + 1 } });
    expect((await s.desk(visitor)).trips).toHaveLength(0);
    await replay(edge);
    const shipment = await s.shipment(visitor);
    expect(shipment).toMatchObject({ mT: 1000, dueAt: new Date(due).toISOString() });
    expect((await s.desk(visitor)).positions.every((p) => p.maturityAt === null)).toBe(true);
    expect((await s.book(owner)).last).toBeNull();
    expect((await s.book(owner)).vault.water).toBe(2000);
    expect(await s.post(visitor, 'withdraw', pickup)).toMatchObject({ mT: 1995 });
    expect(await tradeAllowance(lab.pool, visitor.id)).toEqual(allowance);
    const delivery = await s.edge('bourse_delivery', { tripId: shipment.id }, false);
    expect(delivery.dueAt.getTime()).toBe(due);
    await replay(delivery);
    await s.apply(edge);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    expect(await s.oreCensus()).toBeCloseTo(before, 6);
  });

  it('nets only a matching date, preserves another date and shortens the last resting order', async () => {
    const { owner, visitor, place } = s;
    const before = await s.oreCensus();
    const sell = await s.sign(visitor, { ...s.sell(visitor), termDays: 7 });
    const date = sell.receipt.maturityAt!;
    const maturity = Date.parse(date);
    await s.sign(owner, { ...s.buy(owner), termDays: 7 });
    await s.sign(owner, { ...s.sell(owner, 500), termDays: 14 });
    await s.sign(visitor, { ...s.buy(visitor, 500), termDays: 14 });
    await s.cross(owner, visitor, 400);
    const net = async () => (await s.desk(visitor)).positions.filter((p) => p.resource === 'ore');
    expect((await net()).map((p) => p.mT)).toEqual([399, -1000, 500 - fee(500)]);
    const pledge = { ...s.sell(owner, 600), get: 'steel_l', depot: { kind: 'title' } };
    expect((await s.sign(owner, pledge)).receipt).toMatchObject({ refusal: 'insufficient_title', missingMt: 599 });
    expect((await s.sign(owner, { ...pledge, termDays: 7 })).receipt.ok).toBe(true);
    expect((await s.sign(owner, { ...pledge, termDays: 7 })).receipt)
      .toMatchObject({ refusal: 'insufficient_title', missingMt: 200 });
    const edge = await s.edge('bourse_maturity', { bodyId: place, maturityMs: maturity }, false);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(maturity - 1);
    const tail = await s.sign(visitor, { ...s.sell(visitor, 200), hours: 168, termDays: 7 });
    expect((await s.desk(visitor)).orders.find((o) => o.id === tail.orderId)?.expiresAt).toBe(date);
    clock.mockReturnValue(maturity);
    // Reach maturity through the next signed command before the worker.
    const stale = await s.sign(owner, { ...s.buy(owner), termDays: 7, expectedMaturityAt: date });
    expect(stale.receipt.refusal).toBe('series_changed');
    expect((await net()).map((p) => p.mT)).toEqual([-601, 500 - fee(500)]);
    expect((await net())[0]).toMatchObject({ lockedMt: 601, bondMt: 61, maturityAt: null });
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    expect(await s.tons(visitor.home)).toBeCloseTo(20 - 0.662, 6);
    expect((await s.desk(visitor)).trips).toHaveLength(1);
    await replay(edge);
    expect(await s.oreCensus()).toBeCloseTo(before, 6);
    const reopened = await s.sign(visitor, { ...s.sell(visitor), termDays: 7, expectedMaturityAt: null });
    expect(reopened.receipt.maturityAt).not.toBe(date);
    await s.apply(edge);
    expect((await s.book(owner, 7)).asks).toHaveLength(1);
  });

  it('uses a single ledger and promotion when two tenors land on exactly the same instant', async () => {
    const { owner, visitor, place } = s;
    const before = await s.oreCensus();
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    const sale = await s.sign(visitor, { ...s.sell(visitor), termDays: 14 });
    const end = sale.receipt.maturityAt!;
    expect((await s.sign(owner, { ...s.buy(owner), termDays: 14 })).receipt.ok).toBe(true);
    clock.mockReturnValue(exchangeDeadline(start, 7 * 24, scale));
    const offer = await s.sign(owner, { ...s.sell(owner, 400), termDays: 7 });
    expect(offer.receipt.maturityAt).toBe(end);
    expect((await s.book(visitor, 14)).asks).toMatchObject([{ mT: 400 }]);
    const taker = await s.sign(visitor, { ...s.buy(visitor, 400), termDays: 7, expectedMaturityAt: end });
    expect(taker.receipt.fills).toMatchObject([{ mT: 400 }]);
    expect((await s.desk(visitor)).positions.filter((p) => p.resource === 'ore')).toMatchObject([
      { maturityAt: end, mT: -601, lockedMt: 601, bondMt: 61 },
    ]);
    expect(await s.count('SELECT FROM bourse_series WHERE body_id=$1', [place])).toBe(2);
    expect(await s.count("SELECT FROM events WHERE kind='bourse_maturity' AND payload->>'bodyId'=$1", [place])).toBe(1);
    clock.mockReturnValue(Date.parse(end));
    await replay(await s.edge('bourse_maturity', { bodyId: place }, false));
    expect(await s.count('SELECT FROM bourse_series WHERE body_id=$1', [place])).toBe(0);
    expect(await s.shipment(visitor)).toMatchObject({ mT: 601 });
    expect(await s.oreCensus()).toBeCloseTo(before, 6);
  });

  it('catches up both promotion and the missed spot deadline without extending delivery', async () => {
    const { owner, visitor, place } = s;
    const before = await s.oreCensus();
    const maker = await s.sign(visitor, { ...s.sell(visitor), termDays: 7 });
    const bought = await s.sign(owner, { ...s.buy(owner), termDays: 7 });
    expect(bought.receipt.fills).toHaveLength(1);
    const edge = await s.edge('bourse_maturity', { bodyId: place }, false);
    const due = exchangeDeadline(edge.dueAt.getTime(), 24 * rules.BOURSE_DELIVERY_DAYS, scale);
    expect(Date.parse(maker.receipt.dueAt)).toBe(due);
    vi.spyOn(Date, 'now').mockReturnValue(due + 1);
    expect((await s.sign(owner, { ...s.sell(owner), hours: 0 })).receipt.ok).toBe(true);
    expect(await s.count('SELECT FROM bourse_trips WHERE body_id=$1', [place])).toBe(0);
    expect(await s.count('SELECT FROM bourse_maturities WHERE body_id=$1', [place])).toBe(0);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    await replay(edge);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    expect(await s.oreCensus()).toBeCloseTo(before, 6);
  });

  it('resells a dated title, nets only matching collateral and preserves a separately pledged spot title', async () => {
    const { visitor, owner, place } = s;
    await s.cross(owner, visitor, 1200);
    const pledge = { ...s.sell(visitor, 1000), get: 'steel_l', depot: { kind: 'title' } };
    const spot = await s.sign(visitor, pledge);
    expect(spot.receipt.ok).toBe(true);
    await s.sign(owner, { ...s.sell(owner, 1000), termDays: 28 });
    await s.sign(visitor, { ...s.buy(visitor), termDays: 28 });
    const back = { ...s.sell(visitor, 700), termDays: 28, depot: { kind: 'title' } };
    expect((await s.sign(visitor, back)).receipt.ok).toBe(true);
    expect((await s.sign(owner, { ...s.buy(owner, 700), termDays: 28, depot: { kind: 'title' } })).receipt.ok)
      .toBe(true);
    const desk = await s.desk(visitor);
    expect(desk.orders.map((o) => o.id)).toEqual([spot.orderId]);
    expect(desk.positions.filter((p) => p.resource === 'ore').map((p) => p.mT)).toEqual([1197, 300 - fee(1000)]);
    expect(desk.positions.filter((p) => p.resource === 'water').map((p) => p.mT)).toEqual([-2400, -600 - fee(1400)]);
    expect(await s.count("SELECT FROM events WHERE kind='bourse_maturity' AND payload->>'bodyId'=$1", [place])).toBe(1);
  });

  it('protects the locked order and the executed debt on a concurrent depot, then resolves a destroyed depot', async () => {
    const { visitor, owner, place } = s;
    await s.stock(visitor.home, 'ore', 2.2);
    await s.post(visitor, 'share', { bodyId: visitor.home, resource: 'ore', pct: 50 });
    const outcomes = await Promise.all([7, 14].map((termDays) => s.sign(visitor, { ...s.sell(visitor), termDays })));
    expect(outcomes.filter((r) => r.receipt.ok)).toHaveLength(1);
    expect(outcomes.find((r) => !r.receipt.ok)?.receipt).toMatchObject({ refusal: 'share_cap', missingMt: 1100 });
    const termDays = outcomes[0]!.receipt.ok ? 7 : 14;
    await s.sign(owner, { ...s.buy(owner), termDays });
    const edge = await s.edge('bourse_maturity', { bodyId: place }, false);
    const x = Number((await s.row('SELECT x FROM bodies WHERE id=$1', [visitor.home]))!.x);
    const star = await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
       VALUES('star','Spent',$1,$2,$3,'m',0,100,now(),2) RETURNING id`, [x + 1, s.y, randomUUID()],
    );
    await s.apply({ id: '0', kind: 'star_supernova', dueAt: new Date(), payload: { bodyId: star!.id } });
    await s.check();
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    await replay(edge);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo(1.1);
    expect((await s.desk(visitor)).trips).toHaveLength(0);
  });
});
