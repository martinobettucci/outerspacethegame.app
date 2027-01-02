/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bourseRules as rules, COMBAT, engineTravel, type BourseQuoteRow, type BourseReceipt } from '@atg/shared';
import { inspectWorld } from '../../src/custody/worldAccess.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { executeTrade, setMarketSlot } from '../../src/services/market.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createWorkOrder } from '../../src/services/workOrders.js';
import { tradeAllowance } from '../../src/services/combatRules.js';
import { BourseSite, exchangeLab, world } from './bourseFixtures.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => { await lab?.close(); });
beforeEach(async () => { s = await new BourseSite(lab.pool, lab.server).setup(); });

describe('Known places, signing and atomic custody', () => {
  it('authenticates, rejects forged commands and gives probes and uncrewed hulls no visit', async () => {
    const { pilot, place } = s;
    const url = `/${place}/book?base=ore&quote=water`;
    await s.get(null, url, 401);
    await s.post(null, 'order', {}, 401);
    await s.post(pilot, 'order', { ...s.sell(pilot), playerId: s.owner.id }, 400);
    await s.post(pilot, 'order', { ...s.sell(pilot), price: 1.1 }, 400);
    await s.post(pilot, 'order', { ...s.sell(pilot), mT: 1.1 }, 400);
    await s.post(pilot, 'preview', { ...s.sell(pilot), depot: { kind: 'title', bodyId: place } }, 400);
    await s.ship(pilot.id, 'Observer', { category: 'probe', hover: place });
    const empty = await s.ship(pilot.id, 'Empty', { category: 'cargo', hover: place });
    expect(await s.get(pilot, url, 404)).toEqual(await s.get(pilot, `/${randomUUID()}/book?base=ore&quote=water`, 404));
    expect((await s.desk(pilot)).places.some((p) => p.bodyId === place)).toBe(false);
    expect(await s.get(pilot, '/compare?give=water&get=ore&mT=500')).toEqual({ rows: [] });
    expect(await s.post(pilot, 'preview', s.buy(pilot), 404)).toMatchObject({ error: 'not_found' });
    expect(await s.post(pilot, 'order', s.buy(pilot), 404)).toMatchObject({ error: 'not_found' });
    await s.npc(pilot.id, empty, 'ship', 'pilot');
    await lab.pool.query("UPDATE ships SET status='idle',hover_body_id=NULL WHERE id=$1", [empty]);
    expect((await s.book(pilot)).bodyId).toBe(place);
    await s.post(pilot, 'place', { bodyId: place, open: false }, 403);
    expect((await s.sign(pilot, { ...s.buy(pilot), depot: world(place) })).receipt.refusal).toBe('invalid_depot');
  });

  it('quotes anonymous depth, clears at the resting price, and never trades against another order of the signer', async () => {
    const { visitor, owner, place } = s;
    const sell = await s.sign(owner, s.sell(owner, 2000, 1_500_000));
    expect(sell.orderId).toBeTruthy();
    const first = await s.book(visitor);
    expect(first).toMatchObject({ asks: [{ price: 1_500_000, mT: 2000 }], bids: [], last: null });
    expect(JSON.stringify(first)).not.toContain(owner.id);
    const conflict = await s.sign(owner, s.buy(owner));
    expect(conflict.receipt.ok).toBe(false);
    expect(conflict.receipt.refusal).toContain(sell.orderId!);
    const quote = await s.get<{ rows: BourseQuoteRow[] }>(visitor,
      `/compare?give=water&get=ore&mT=3000&shipId=${visitor.ship}`);
    expect(quote.rows).toHaveLength(1);
    expect(quote.rows[0]).toMatchObject({ bodyId: place, averagePrice: 1_500_000,
      executableMt: 2000, feeMt: 5, netMt: 1995, feeBp: rules.BOURSE_HOUSE_BP, last: null, trip: { distancePc: 80, tolls: {} } });
    expect(quote.rows[0]!.trip!.fuelU).toBeGreaterThan(0);
    await s.get(visitor, `/compare?give=water&get=ore&mT=1000&shipId=${owner.ship}`, 404);
    const requested = { ...s.buy(visitor), hours: 0 };
    const preview = await s.post<BourseReceipt>(visitor, 'preview', requested);
    expect(preview).toMatchObject({ ok: true, lockMt: 2000, bondMt: 200, feeMt: 3,
      fills: [{ price: 1_500_000, mT: 1000 }], restingMt: 0 });
    expect(preview.protection).toBeTruthy();
    expect((await tradeAllowance(lab.pool, visitor.id)).protected).toBe(true);
    expect(await s.book(visitor)).toEqual(first);
    const signed = await s.sign(visitor, requested);
    expect(signed.orderId).toBeNull();
    expect(signed.receipt.fills).toEqual(preview.fills);
    expect(signed.receipt.feeMt).toBe(preview.feeMt);
    expect(await s.book(visitor)).toMatchObject({ asks: [{ price: 1_500_000, mT: 1000 }],
      last: { price: 1_500_000 }, vault: { ore: 1000 } });
    expect((await s.desk(owner)).orders[0]).toMatchObject({ openMt: 1000, filledMt: 1000, lockedMt: 1000 });
    expect((await s.desk(visitor)).orders).toHaveLength(0);
    expect((await s.desk(visitor)).positions).toEqual(expect.arrayContaining([
      expect.objectContaining({ resource: 'ore', mT: 997, onSiteMt: 997 }),
      expect.objectContaining({ resource: 'water', mT: -1500, lockedMt: 1500, bondMt: 150 }),
    ]));
    expect((await tradeAllowance(lab.pool, visitor.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 0.997);
    expect((await tradeAllowance(lab.pool, owner.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 1.5);
    await s.post(owner, 'cancel', { orderId: sell.orderId });
    const after = await s.book(visitor);
    expect(after.asks).toEqual([]);
    expect(after.last?.price).toBe(1_500_000);
    const empty = await s.sign(visitor, { ...s.buy(visitor), hours: 0 });
    expect(empty).toMatchObject({ orderId: null, receipt: { fills: [], restingMt: 0 } });
    expect((await s.book(visitor)).last).toEqual(after.last);
  });

  it('counts a primer boost on the way out only, until it ends', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.stop(pilot, place);
    await s.stop(pilot, visitor.home);
    await s.sign(owner, s.sell(owner));
    const days = async () =>
      (await s.get<{ rows: BourseQuoteRow[] }>(pilot, `/compare?give=water&get=ore&mT=500&shipId=${pilot.ship}`)).rows[0]!.trip!.days;
    const plain = await days();
    const boost = async (gameDays: number) => {
      await lab.pool.query(`UPDATE ships SET accessories='["jump_primer"]',conversions=$2 WHERE id=$1`,
        [pilot.ship, { jump_primer: { runPct: 0, boostUntilMs: Date.now() + gameDaysToRealMs(gameDays, config.TIME_SCALE) } }]);
      return days();
    };
    // Half of the trip is outbound. A boost that outlasts it saves a third of that half.
    expect(await boost(1_000)).toBeCloseTo((plain * 5) / 6, 2);
    // At half speed more, each day of boost saves half a day. Real time runs during the read.
    const short = plain - (await boost(0.4));
    expect(short).toBeGreaterThan(0.1);
    expect(short).toBeLessThanOrEqual(0.201);
  });

  it('compares a private gate only with permission and keeps actual tolls separate from the quote', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.stop(pilot, place);
    await s.stop(pilot, visitor.home);
    await s.sign(owner, s.sell(owner));
    const gate = await s.row(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount,restricted)
       VALUES($1,$2,$3,'active','carbon',0.4,true) RETURNING id`, [visitor.home, place, visitor.id],
    );
    const quote = async (trader: typeof pilot) =>
      (await s.get<{ rows: BourseQuoteRow[] }>(trader, `/compare?give=water&get=ore&mT=500&shipId=${trader.ship}`)).rows[0]!;
    expect((await quote(pilot)).trip).toMatchObject({ distancePc: 80, tolls: {} });
    expect((await quote(visitor)).trip?.tolls).toEqual({});
    await lab.pool.query('INSERT INTO gate_permits(gate_id,guest_id) VALUES($1,$2)', [gate!.id, pilot.id]);
    await lab.pool.query(`UPDATE ships SET accessories='["stargate_caller"]' WHERE id=$1`, [pilot.ship]);
    const viaGate = await quote(pilot);
    expect(viaGate.averagePrice).toBe(2_000_000);
    expect(viaGate.trip).toMatchObject({ tolls: { carbon: 600 }, fuelType: 'cold' });
    expect(viaGate.trip!.distancePc).toBeLessThan(80);
    expect(viaGate.trip!.fuelU).toBeCloseTo(viaGate.trip!.distancePc * 0.25 * engineTravel('cargo', 'cold').burn, 2);
    await lab.pool.query(
      'INSERT INTO hostilities(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))',
      [pilot.id, owner.id],
    );
    expect(await s.get(pilot, '/compare?give=water&get=ore&mT=500')).toEqual({ rows: [] });
    expect((await s.sign(pilot, s.buy(pilot))).receipt.refusal).toBe('trade_excluded');
    expect((await s.desk(pilot)).orders).toHaveLength(0);
  });

  it('accounts once for both fees as titles when a third Sovereign is the house', async () => {
    const { owner, visitor, pilot, place } = s;
    await s.stop(pilot, place);
    await s.stop(pilot, pilot.home);
    await s.cross(visitor, pilot);
    const desk = await s.desk(owner);
    expect(desk.positions).toEqual(expect.arrayContaining([
      expect.objectContaining({ resource: 'ore', mT: 3 }),
      expect.objectContaining({ resource: 'water', mT: 5 }),
    ]));
    expect((await tradeAllowance(lab.pool, owner.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 0.008, 6);
    expect((await tradeAllowance(lab.pool, visitor.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 1.995, 6);
    expect((await tradeAllowance(lab.pool, pilot.id)).remainingT).toBeCloseTo(COMBAT.receiptLimitT - 0.997, 6);
  });

  it('serializes competing orders on a single stock even on two different books', async () => {
    const { visitor, pilot } = s;
    await s.npc(pilot.id, pilot.home, 'planet', 'merchant');
    await s.post(pilot, 'place', { bodyId: pilot.home, open: true });
    await s.stop(visitor, pilot.home);
    await s.stock(visitor.home, 'ore', 2.2);
    const initial = await s.oreCensus();
    const results = await Promise.all([s.place, pilot.home].map((bodyId) =>
      s.sign(visitor, { ...s.sell(visitor), bodyId })));
    expect(results.filter((r) => r.receipt.ok)).toHaveLength(1);
    expect(results.find((r) => !r.receipt.ok)?.receipt).toMatchObject({ refusal: 'share_cap', missingMt: 1100 });
    expect(await s.tons(visitor.home)).toBeCloseTo(1.1);
    expect(await s.oreCensus()).toBeCloseTo(initial);
    const orderId = results.find((r) => r.receipt.ok)!.orderId;
    await s.post(pilot, 'cancel', { orderId }, 404);
    await s.post(visitor, 'cancel', { orderId });
    await s.post(visitor, 'cancel', { orderId }, 404);
    expect(await s.tons(visitor.home)).toBeCloseTo(2.2);
    expect(await s.oreCensus()).toBeCloseTo(initial);
  });

  it('prevents a second debit by local fixed barter and by a paced factory order', async () => {
    const { place, visitor, owner } = s;
    const market = await s.building(place, 'market');
    await setMarketSlot(lab.pool, owner.id, place, market, 0,
      { give: 'carbon', get: 'ore', rate: 1, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] });
    await s.stop(visitor, place);
    await lab.pool.query(`UPDATE ships SET cargo='{"carbon":1}' WHERE id=$1`, [visitor.ship]);
    await s.stock(place, 'ore', 1);
    const deal = await s.sign(owner, s.sell(owner));
    expect(deal.receipt).toMatchObject({ ok: true, bondMt: 0 });
    await expect(executeTrade(lab.pool, visitor.id, market, 0, visitor.ship, 1))
      .rejects.toMatchObject({ code: 'insufficient_resources' });
    const { orderId } = await exchangeTransaction(lab.pool, c => createWorkOrder(c, {
      bodyId: place, kind: 'item', payload: { bodyId: place, itemKey: 'cargo_netting' },
      cost: { ore: 1, carbon: 1 }, totalMs: 1000, nowMs: Date.now(),
    }));
    const work = async () => (await lab.pool.query('SELECT state,due_at FROM works WHERE id=$1', [orderId])).rows[0];
    expect((await work()).state).toBe('waiting');
    expect(await s.tons(place, 'carbon')).toBeCloseTo(20);
    await s.post(owner, 'cancel', { orderId: deal.orderId });
    await exchangeTransaction(lab.pool, c => recomputePlanetRates(c, place, Date.now()));
    const next = await work();
    expect(next.state).toBe('running');
    await exchangeTransaction(lab.pool, c => recomputePlanetRates(c, place, +next.due_at));
    expect(await s.tons(place, 'carbon')).toBeCloseTo(19);
    expect(await s.tons(place)).toBeCloseTo(0);
  });

  it('combines the share, existing bond and vital reserve and rejects a sealed depot', async () => {
    const { visitor, owner, place } = s;
    const bodyId = visitor.home;
    await s.post(owner, 'share', { bodyId, resource: 'ore', pct: 10 }, 404);
    await s.stop(owner, bodyId, true);
    await s.post(owner, 'share', { bodyId, resource: 'ore', pct: 10 }, 403);
    for (const pct of [-1, 0.1, 101]) {
      await s.post(visitor, 'share', { bodyId, resource: 'ore', pct }, 400);
    }
    expect((await s.desk(visitor)).depots.find(d => d.bodyId === bodyId)?.sharePct.ore).toBe(50);
    // The screen names only the reserves that this world keeps.
    const { rows: [before] } = await lab.pool.query('SELECT climate, peoples FROM bodies WHERE id=$1', [bodyId]);
    const keeps = async (climate: string, peoples: object) => {
      await lab.pool.query('UPDATE bodies SET climate=$2, peoples=$3 WHERE id=$1', [bodyId, climate, peoples]);
      return (await s.desk(visitor)).depots.find(d => d.bodyId === bodyId)?.keeps;
    };
    expect(await keeps('temperate', {})).toEqual({ oxygen: false });
    expect(await keeps('hot', { vess: { actives: 1 } })).toEqual({ oxygen: true });
    await keeps(before.climate, before.peoples);
    await s.post(visitor, 'share', { bodyId, resource: 'ore', pct: 100 });
    await expect(lab.pool.query(
      "UPDATE bourse_shares SET pct=101 WHERE body_id=$1 AND resource='ore'", [bodyId],
    )).rejects.toMatchObject({ code: '23514' });
    expect((await s.desk(visitor)).depots.find(d => d.bodyId === bodyId)?.sharePct.ore).toBe(100);
    await s.post(visitor, 'share', { bodyId, resource: 'ore', pct: 10 });
    const posted = await s.sign(visitor, s.sell(visitor));
    expect(posted.receipt).toMatchObject({ ok: true, lockMt: 1000, bondMt: 100 });
    expect((await s.sign(visitor, s.sell(visitor))).receipt).toMatchObject({ ok: false, refusal: 'share_cap', missingMt: 200 });
    expect((await inspectWorld(lab.pool, bodyId, visitor.id, Date.now())).problem).toBe('openMarket');
    expect((await inspectWorld(lab.pool, place, owner.id, Date.now())).problem).toBe('openMarket');
    await s.post(visitor, 'cancel', { orderId: posted.orderId });
    await s.stock(bodyId, 'water', 3);
    await s.post(visitor, 'share', { bodyId, resource: 'water', pct: 100 });
    const dry = await s.post<BourseReceipt>(visitor, 'preview', s.buy(visitor));
    expect(dry).toMatchObject({ ok: false, refusal: 'vital_minimum', missingMt: 2200 });
    const sealed = Date.now();
    await lab.pool.query(
      `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,label,phase,
           revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
       SELECT universe,$1,$2,'world',$3,$3,'Cold depot','sealed',1,$4,$5,$5,$6 FROM observation_origin`,
      [visitor.id, randomUUID(), bodyId, sealed - 1, sealed, sealed + 5_184_000_000],
    );
    expect((await s.sign(visitor, s.sell(visitor))).receipt).toMatchObject({ ok: false, refusal: 'market_unavailable' });
    expect((await s.desk(visitor)).depots.some((d) => d.bodyId === bodyId)).toBe(false);
  });

  it('rolls back both sides if a resting account has exhausted its receipt allowance', async () => {
    const { owner, visitor } = s;
    await s.sign(owner, s.sell(owner));
    const { utcDay } = await tradeAllowance(lab.pool, owner.id);
    await lab.pool.query('INSERT INTO combat_receipts(player_id,utc_day,tons) VALUES($1,$2,$3)',
      [owner.id, utcDay, COMBAT.receiptLimitT]);
    const prior = await s.book(visitor);
    const result = await s.sign(visitor, s.buy(visitor));
    expect(result.receipt).toMatchObject({ ok: false, refusal: 'transfer_not_available' });
    expect(JSON.stringify(result)).not.toContain(owner.id);
    expect((await tradeAllowance(lab.pool, visitor.id)).protected).toBe(true);
    expect((await tradeAllowance(lab.pool, owner.id)).protected).toBe(true);
    expect(await s.book(visitor)).toEqual(prior);
    expect((await s.desk(visitor)).positions).toEqual([]);
  });
});
