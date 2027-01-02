/** @verifies docs/BACKLOG.md#O6-33 | docs/OVERHAUL.md §O6.33 | docs/DESIGN_GUIDE.md §11.5 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMBAT, bourseRules as rules, exchangeDeadline, type BourseOptionKind, type BourseOptionReceipt } from '@atg/shared';
import { config } from '../../src/config.js';
import { inspectWorld } from '../../src/custody/worldAccess.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { processDueEvents, type GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { BourseSite, exchangeLab, world, type Trader } from './bourseFixtures.js';

const fee = (mt: number) => rules.bourseHouseFeeMt(mt, 'visitor', 'owner');
const paidMt = 503 - fee(503);
let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
const original = config.TIME_SCALE;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
afterEach(() => {
  vi.restoreAllMocks();
  config.TIME_SCALE = original;
});

const terms = (writer: Trader, kind: BourseOptionKind = 'call') => ({
  action: 'write', bodyId: s.place, base: 'ore', quote: 'water', mT: 1000, strike: 2_000_000,
  kind, days: 7, premium: { resource: 'carbon', mT: 503 }, depot: world(writer.home),
});
function act(trader: Trader, input: object, status = 200) {
  return s.post<BourseOptionReceipt>(trader, 'option', input, status);
}
function ref(r: BourseOptionReceipt) {
  expect(r.ok, r.refusal ?? 'expected a live right').toBe(true);
  expect(r.optionId).toBeTruthy();
  expect(r.revision).toBeGreaterThan(0);
  return { bodyId: s.place, optionId: r.optionId!, revision: r.revision! };
}
const buy = (who: Trader, r: BourseOptionReceipt) => ({ ...ref(r), action: 'buy', depot: world(who.home) });
const exercise = (who: Trader, r: BourseOptionReceipt) => ({
  ...ref(r), action: 'exercise', depot: world(who.home),
});
async function census() {
  const snapshot = await s.measureBalances();
  const published = await lab.pool.query('SELECT 1 FROM census_snapshots WHERE id=$1', [snapshot.id]);
  expect(published.rowCount).toBe(0);
  return { ore: snapshot.totals.ore.totalT, carbon: snapshot.totals.carbon.totalT };
}
async function conserved(before: Awaited<ReturnType<typeof census>>) {
  const current = await census();
  expect(current.ore).toBeCloseTo(before.ore, 6);
  expect(current.carbon).toBeCloseTo(before.carbon, 6);
}
async function replay(edge: GameEvent) {
  await s.apply(edge);
  await s.check();
  await s.apply(edge);
  await s.check();
}

describe.each([1, 3600])('Covered rights, physical premiums and exercise at ×%i', (scale) => {
  beforeEach(async () => {
    config.TIME_SCALE = scale;
    s = await new BourseSite(lab.pool, lab.server).setup();
  });

  it.each(['call', 'put'] as const)('funds a %s, exercises once and honors it through expiry', async (kind) => {
    const { owner, visitor, pilot, place } = s;
    const before = await census();
    const call = kind === 'call';
    const input = terms(visitor, kind);
    const cover = call ? { resource: 'ore', principalMt: 1000, bondMt: 100 }
      : { resource: 'water', principalMt: 2000, bondMt: 200 };
    const preview = await s.post<BourseOptionReceipt>(visitor, 'option/preview', input);
    expect(preview).toMatchObject({ ok: true, optionId: null, lock: cover,
      receive: { resource: 'carbon', grossMt: 503, feeMt: fee(503) } });
    expect((await s.desk(visitor)).options).toHaveLength(0);
    const written = await act(visitor, input);
    expect(written).toMatchObject({ lock: cover, revision: 1 });
    const row = await s.row('SELECT * FROM bourse_options WHERE id=$1', [written.optionId]);
    const expiry = await s.edge('bourse_option_expiry', { optionId: written.optionId }, false);
    expect(expiry.dueAt.getTime()).toBe(exchangeDeadline(row!.written_at.getTime(), 7 * 24, scale));
    expect(expiry.dueAt.toISOString()).toBe(written.expiresAt);
    expect((await inspectWorld(lab.pool, visitor.home, visitor.id, Date.now())).problem).toBe('openMarket');
    const page = await s.book(owner);
    expect(page.options).toMatchObject([{ kind, strike: 2_000_000, premium: input.premium,
      mT: 1000, quoteMt: 2000, listed: true, resale: false, cover: null, holder: false, writer: false }]);
    expect(JSON.stringify(page)).not.toContain(visitor.id);
    expect(JSON.stringify(page)).not.toContain(visitor.home);
    expect((await s.desk(visitor)).options[0]?.cover).toMatchObject({ depot: world(visitor.home), bondMt: cover.bondMt });
    await act(pilot, buy(pilot, written), 404);
    await act(pilot, { ...terms(pilot), bodyId: place }, 404);
    expect((await s.desk(pilot)).options).toEqual([]);
    expect((await act(visitor, buy(visitor, written))).refusal).toBe('self_match');
    expect((await tradeAllowance(lab.pool, visitor.id)).protected).toBe(true);
    await conserved(before);
    const request = buy(owner, written);
    const receipt = await s.post<BourseOptionReceipt>(owner, 'option/preview', request);
    expect(receipt).toMatchObject({ ok: true, lock: { resource: 'carbon', principalMt: 503, bondMt: 0 } });
    expect(receipt.protection).toBeTruthy();
    expect((await tradeAllowance(lab.pool, owner.id)).protected).toBe(true);
    const bought = await act(owner, request);
    expect(bought).toMatchObject({ ok: true, revision: 2 });
    expect((await inspectWorld(lab.pool, visitor.home, visitor.id, Date.now())).problem).toBe('outstandingContract');
    expect((await tradeAllowance(lab.pool, visitor.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - paidMt / 1000, 6);
    expect((await tradeAllowance(lab.pool, owner.id)).protected).toBe(false);
    expect((await s.desk(visitor)).positions).toMatchObject([{ resource: 'carbon', mT: paidMt, onSiteMt: paidMt }]);
    expect(await s.book(owner)).toMatchObject({ last: null, options: [], vault: { carbon: 503 } });
    expect((await act(visitor, { ...ref(bought), action: 'cancel' })).refusal).toBe('not_listed');
    const strike = exercise(owner, bought);
    const projected = await s.post<BourseOptionReceipt>(owner, 'option/preview', strike);
    expect(projected.lock).toMatchObject({ resource: call ? 'water' : 'ore', principalMt: call ? 2000 : 1000, bondMt: 0 });
    expect(projected.receive).toMatchObject({ resource: call ? 'ore' : 'water', grossMt: call ? 1000 : 2000, feeMt: 0 });
    const signed = await act(owner, strike);
    expect(signed).toMatchObject({ ok: true, pending: true });
    const allowance = await tradeAllowance(lab.pool, owner.id);
    const id = { optionId: written.optionId };
    const edge = await s.edge('bourse_exercise', id, false);
    expect(signed.dueAt).toBe(new Date(exchangeDeadline(edge.dueAt.getTime(), rules.BOURSE_DELIVERY_DAYS * 24, scale)).toISOString());
    expect((await s.desk(owner)).options).toMatchObject([{ pending: true, listed: false,
      cover: { resource: call ? 'water' : 'ore', lockedMt: call ? 2000 : 1000, bondMt: 0,
        depot: world(owner.home) } }]);
    await conserved(before);
    await s.apply({ ...edge, id: '0', dueAt: new Date(edge.dueAt.getTime() - 1) });
    await s.apply({ ...edge, id: '0', payload: { ...id, exerciseId: randomUUID() } });
    expect((await s.book(owner)).last).toBeNull();
    const result = await processDueEvents(lab.pool, baseHandlers(scale), { batchSize: 1, nowMs: edge.dueAt.getTime() });
    expect(result.processed).toBeGreaterThan(0);
    expect(result.failed).toBe(0);
    await replay(edge);
    const affected = call ? 'ore' : 'water';
    const trip = await s.shipment(visitor, affected);
    expect(trip).toMatchObject({ mT: cover.principalMt, dueAt: signed.dueAt });
    expect((await s.desk(visitor)).positions.find((p) => p.resource === affected))
      .toMatchObject({ mT: -cover.principalMt, bondMt: cover.bondMt });
    expect((await s.desk(owner)).positions.find((p) => p.resource === affected)?.mT).toBe(cover.principalMt);
    expect((await s.desk(visitor)).options).toHaveLength(0);
    expect((await s.book(owner)).last?.price).toBe(input.strike);
    await act(owner, strike, 404);
    await replay(expiry);
    expect(await tradeAllowance(lab.pool, owner.id)).toEqual(allowance);
    expect(await s.count('SELECT FROM bourse_trades WHERE maker_id=$1', [written.optionId])).toBe(1);
    expect(await s.count('SELECT FROM bourse_premiums WHERE option_id=$1', [written.optionId])).toBe(1);
    await conserved(before);
  });

  it('honors a signature one millisecond before expiry when the expiry event arrives first', async () => {
    const { owner, visitor } = s;
    const before = await census();
    const written = await act(visitor, terms(visitor));
    const bought = await act(owner, buy(owner, written));
    const expiry = await s.edge('bourse_option_expiry', { optionId: written.optionId }, false);
    const at = expiry.dueAt.getTime() - 1;
    vi.spyOn(Date, 'now').mockReturnValue(at);
    const signed = await act(owner, exercise(owner, bought));
    expect(signed).toMatchObject({ ok: true, pending: true });
    const strike = await s.edge('bourse_exercise', { optionId: written.optionId }, false);
    expect(strike.dueAt.getTime()).toBe(at);
    const debits = await s.count("SELECT FROM bourse_locks WHERE body_id=$1 AND kind IN ('writer','exercise')", [s.place]);
    expect(debits).toBe(2);
    await conserved(before);
    await replay(expiry);
    await replay(strike);
    expect(await s.count('SELECT FROM bourse_trades WHERE maker_id=$1', [written.optionId])).toBe(1);
    expect(await s.count('SELECT FROM bourse_options WHERE id=$1', [written.optionId])).toBe(0);
    expect((await s.book(owner)).last?.at).toBe(new Date(at).toISOString());
    const due = exchangeDeadline(at, 24 * rules.BOURSE_DELIVERY_DAYS, scale);
    expect((await s.shipment(visitor)).dueAt).toBe(new Date(due).toISOString());
    await conserved(before);
  });

  it('pays every resale immediately, fences old signatures and retains the original right through suspension', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.stop(pilot, place);
    await s.stop(pilot, pilot.home);
    const before = await census();
    const written = await act(owner, terms(owner));
    const first = await act(visitor, buy(visitor, written));
    const premiumTrip = await s.shipment(visitor, 'carbon');
    expect(premiumTrip).toMatchObject({ mT: 503, to: { bodyId: place } });
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(19.446, 6);
    expect((await s.desk(owner)).positions).toMatchObject([{ resource: 'carbon', mT: 503, onSiteMt: 0 }]);
    await act(visitor, { ...ref(first), action: 'resell', premiumMt: 650, mT: 500 }, 400);
    const offer = await act(visitor, { ...ref(first), action: 'resell', premiumMt: 650 });
    expect((await s.book(pilot)).options[0]).toMatchObject({ resale: true, premium: { resource: 'carbon', mT: 650 } });
    expect((await s.desk(owner)).options[0]).toMatchObject({ listed: true, writer: true, resale: true });
    expect((await act(owner, { ...ref(offer), action: 'cancel' })).refusal).toBe('not_listed');
    expect((await act(owner, buy(owner, offer))).refusal).toBe('self_match');
    const withdrawn = await act(visitor, { ...ref(offer), action: 'cancel' });
    expect(withdrawn.lock).toBeNull();
    expect((await s.book(pilot)).options).toHaveLength(0);
    const listed = await act(visitor, { ...ref(withdrawn), action: 'resell', premiumMt: 650 });
    expect((await act(pilot, buy(pilot, offer))).refusal).toBe('option_changed');
    const final = await act(pilot, buy(pilot, listed));
    expect(final.expiresAt).toBe(written.expiresAt);
    expect((await s.desk(visitor)).options).toHaveLength(0);
    await act(visitor, exercise(visitor, first), 404);
    expect((await s.desk(visitor)).positions).toMatchObject([{ resource: 'carbon', mT: 650 - fee(650) - 503 }]);
    expect((await s.desk(visitor)).trips).toHaveLength(0);
    expect(await s.tons(visitor.home, 'carbon')).toBeCloseTo(20);
    expect((await s.shipment(pilot, 'carbon')).mT).toBe(650);
    expect(await s.count('SELECT FROM bourse_premiums WHERE option_id=$1', [written.optionId])).toBe(2);
    expect(await s.tons(place)).toBeCloseTo(19);
    await conserved(before);
    await s.post(owner, 'place', { bodyId: place, open: false });
    await lab.pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES($1,$2,true)', [place, pilot.id]);
    expect((await act(pilot, { ...ref(final), action: 'resell', premiumMt: 800 })).refusal).toBe('suspended');
    const strike = await act(pilot, exercise(pilot, final));
    expect(strike).toMatchObject({ ok: true, pending: true, lock: { resource: 'water', principalMt: 2000, bondMt: 200 } });
    await replay(await s.edge('bourse_exercise', { optionId: written.optionId }, false));
    expect((await s.desk(pilot)).positions.find((p) => p.resource === 'ore')).toMatchObject({ mT: 1000 - fee(1000), onSiteMt: 1000 - fee(1000) });
    expect((await s.shipment(pilot, 'water')).mT).toBe(2000);
    await conserved(before);
  });

  it('releases unsold or unexercised cover exactly once and never reverses the paid premium', async () => {
    const { owner, visitor, place } = s;
    const before = await census();
    const first = await act(visitor, terms(visitor));
    const abandoned = await s.edge('bourse_option_expiry', { optionId: first.optionId }, false);
    const cancelled = await act(visitor, { ...ref(first), action: 'cancel' });
    expect(cancelled.lock).toEqual({ resource: 'ore', principalMt: 1000, bondMt: 100 });
    await replay(abandoned);
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    const unsold = await act(visitor, terms(visitor));
    const written = await act(visitor, terms(visitor));
    const bought = await act(owner, buy(owner, written));
    const resale = await act(owner, { ...ref(bought), action: 'resell', premiumMt: 900 });
    expect(await s.tons(visitor.home)).toBeCloseTo(17.8);
    await s.post(owner, 'place', { bodyId: place, open: false });
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
    expect((await s.desk(owner)).options).toMatchObject([{ id: resale.optionId, listed: false, holder: true }]);
    await replay(await s.edge('bourse_option_expiry', { optionId: unsold.optionId }, false));
    const expiry = await s.edge('bourse_option_expiry', { optionId: bought.optionId }, false);
    await s.apply({ ...expiry, id: '0', dueAt: new Date(expiry.dueAt.getTime() - 1) });
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(expiry.dueAt.getTime());
    const held = (await s.row('SELECT revision FROM bourse_options WHERE id=$1', [bought.optionId]))!;
    const expired = await s.post<BourseOptionReceipt>(owner, 'option/preview',
      { ...exercise(owner, resale), revision: held.revision });
    expect(expired.refusal).toBe('option_expired');
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
    const late = await act(owner, { ...exercise(owner, resale), revision: held.revision });
    expect(late.refusal).toBe('option_expired');
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    expect(await s.row('SELECT FROM bourse_options WHERE id=$1', [bought.optionId])).toBeUndefined();
    clock.mockRestore();
    await replay(expiry);
    expect(await s.tons(visitor.home)).toBeCloseTo(20);
    expect((await s.desk(owner)).options).toHaveLength(0);
    expect((await s.desk(visitor)).positions).toMatchObject([{ resource: 'carbon', mT: paidMt }]);
    expect((await s.book(owner)).last).toBeNull();
    await conserved(before);
  });

  it('reserves only available vaulted titles and atomically spends a holder title against the strike', async () => {
    const { owner, visitor, place } = s;
    const before = await census();
    await s.cross(visitor, owner);
    const title = { kind: 'title' };
    const attempt = { ...terms(owner), days: 14, depot: title };
    expect((await act(owner, attempt))).toMatchObject({ refusal: 'insufficient_title', missingMt: 1000 });
    const asset = await act(owner, { ...terms(owner), strike: 1_500_000 });
    const right = await act(visitor, buy(visitor, asset));
    const paid = await act(visitor, { ...exercise(visitor, right), depot: title });
    expect(paid).toMatchObject({ ok: true, pending: false, lock: { resource: 'water', principalMt: 1500, bondMt: 0 } });
    expect((await s.desk(visitor)).positions).toEqual(expect.arrayContaining([
      expect.objectContaining({ resource: 'ore', mT: -fee(1000), bondMt: 1 }),
      expect.objectContaining({ resource: 'water', mT: 495 }),
    ]));
    expect((await s.book(owner)).vault.ore).toBe(1000);
    const pledged = await s.sign(owner, { ...s.sell(owner, 600), depot: title });
    expect(pledged.receipt.ok).toBe(true);
    // The owner holds the initial 1,000 plus the exercise fee.
    expect((await act(owner, { ...attempt, mT: 500 }))).toMatchObject({ refusal: 'insufficient_title', missingMt: 100 - fee(1000) });
    await s.post(owner, 'cancel', { orderId: pledged.orderId });
    const written = await act(owner, attempt);
    expect(written.lock).toEqual({ resource: 'ore', principalMt: 1000, bondMt: 0 });
    expect((await s.book(owner)).vault.ore).toBe(0);
    await s.post(owner, 'withdraw', { bodyId: place, resource: 'ore', mT: 1 }, 409);
    expect((await act(owner, attempt)).refusal).toBe('insufficient_title');
    await conserved(before);
    await replay(await s.edge('bourse_option_expiry', { optionId: written.optionId }, false));
    expect((await s.book(owner)).vault.ore).toBe(1000);
    // The earlier residual spot debt has already defaulted before day 14.
    expect((await s.desk(owner)).positions.find((p) => p.resource === 'ore')?.mT).toBe(1000);
    expect(await s.claims(owner, visitor.home, 'ore', 'bourse_default')).toBeCloseTo((fee(1000) + 1) / 1000, 6);
    await conserved(before);
  });

  it('serializes competing claims on one writer stock and two buyers of the same right', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.stop(pilot, place);
    await s.stop(pilot, pilot.home);
    await s.stock(visitor.home, 'ore', 2.2);
    await s.post(visitor, 'share', { bodyId: visitor.home, resource: 'ore', pct: 50 });
    const before = await census();
    const [a, b] = await Promise.all([act(visitor, terms(visitor)), act(visitor, terms(visitor))]);
    expect([a, b].filter((r) => r.ok)).toHaveLength(1);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ refusal: 'share_cap', missingMt: 1100 });
    const written = a.ok ? a : b;
    expect((await s.sign(visitor, s.sell(visitor))).receipt).toMatchObject({ refusal: 'share_cap', missingMt: 1100 });
    const results = await Promise.all([owner, pilot].map((buyer) => lab.server.inject({
      method: 'POST', url: '/bourse/option', headers: { cookie: buyer.cookie }, payload: buy(buyer, written),
    })));
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 404]);
    expect(await s.count('SELECT FROM bourse_premiums WHERE option_id=$1', [written.optionId])).toBe(1);
    expect(await s.tons(visitor.home)).toBeCloseTo(1.1);
    await s.check();
    await conserved(before);
  });

  it('enforces reserve, share and receipt gates for the writer, premium payer and holder without partial debits', async () => {
    const { owner, visitor, place } = s;
    await s.post(visitor, 'share', { bodyId: visitor.home, resource: 'ore', pct: 5 });
    expect(await act(visitor, terms(visitor))).toMatchObject({ refusal: 'share_cap', missingMt: 100 });
    await s.post(visitor, 'share', { bodyId: visitor.home, resource: 'ore', pct: 50 });
    await s.stock(visitor.home, 'water', 3);
    expect(await act(visitor, terms(visitor, 'put'))).toMatchObject({ refusal: 'vital_minimum', missingMt: 2200 });
    const written = await act(visitor, terms(visitor));
    await s.stock(place, 'carbon', 0.502);
    expect(await act(owner, buy(owner, written))).toMatchObject({ refusal: 'insufficient_stock', missingMt: 1 });
    await s.stock(place, 'carbon', 20);
    const quota = async (id: string, tons: number) => {
      const { utcDay } = await tradeAllowance(lab.pool, id);
      await lab.pool.query(
        `INSERT INTO combat_receipts(player_id,utc_day,tons) VALUES($1,$2,$3)
         ON CONFLICT(player_id,utc_day) DO UPDATE SET tons=excluded.tons`, [id, utcDay, tons],
      );
    };
    await quota(visitor.id, COMBAT.receiptLimitT);
    expect((await act(owner, buy(owner, written))).refusal).toBe('transfer_not_available');
    expect((await tradeAllowance(lab.pool, owner.id)).protected).toBe(true);
    expect(await s.tons(place, 'carbon')).toBeCloseTo(20);
    await quota(visitor.id, 0);
    const bought = await act(owner, buy(owner, written));
    const strike = exercise(owner, bought);
    await s.stock(place, 'water', 3);
    expect(await act(owner, strike)).toMatchObject({ refusal: 'vital_minimum', missingMt: 2000 });
    await s.stock(place, 'water', 500);
    await quota(visitor.id, COMBAT.receiptLimitT);
    expect((await act(owner, strike)).refusal).toBe('transfer_not_available');
    expect((await s.desk(owner)).options).toMatchObject([{ id: bought.optionId, pending: false }]);
    expect(await s.tons(place, 'water')).toBeCloseTo(500);
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9);
    expect(await s.row('SELECT FROM bourse_trades WHERE body_id=$1', [place])).toBeUndefined();
    await quota(owner.id, COMBAT.receiptLimitT);
    expect((await act(owner, strike)).refusal).toBe('receive_limit');
  });

  it('returns a conquered writer’s bond and principal to the original owner when the held option expires', async () => {
    const { visitor, pilot, owner } = s;
    const before = await census();
    const held = await act(owner, buy(owner, await act(visitor, terms(visitor))));
    await act(visitor, terms(visitor));
    await exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [visitor.home]);
      await conquer(c, { id: randomUUID(), body_id: visitor.home, owner_id: pilot.id, defender_id: visitor.id,
        actor_id: pilot.ship }, 'Mine', Date.now());
    });
    await s.check();
    expect((await s.desk(visitor)).options).toMatchObject([{ id: held.optionId, writer: true }]);
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9 * COMBAT.plunderFraction);
    await replay(await s.edge('bourse_option_expiry', { optionId: held.optionId }, false));
    expect(await s.claims(visitor, visitor.home, 'ore', 'bourse_refund')).toBeCloseTo(1.1);
    expect(await s.tons(visitor.home)).toBeCloseTo(18.9 * COMBAT.plunderFraction);
    await conserved(before);
  });
});
