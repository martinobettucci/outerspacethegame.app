/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/BOURSE.md §§3, 5 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  bourseRules as rules, type BourseFuelQuote, type BourseOfferReceipt, type BourseOptionReceipt,
  type BoursePaidLine, type BourseReceipt, type StarFuel,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { setFuelLimits } from '../../src/services/fuelLimits.js';
import { proposedRates } from '../../src/services/fuelRates.js';
import { BourseSite, exchangeLab, world, type Trader } from './bourseFixtures.js';
import { publicPrices } from '../pricePrivacy.js';

let lab: Awaited<ReturnType<typeof exchangeLab>>;
let s: BourseSite;
const original = config.TIME_SCALE;
beforeAll(async () => { lab = await exchangeLab(); });
afterAll(async () => {
  config.TIME_SCALE = original;
  await lab?.close();
});

const FUELS = ['fuel_cold', 'fuel_hot', 'fuel_gas'] as const;
const tons = (body: string, resource: string) => s.tons(body, resource);
const t = (mt: number) => mt / 1000;
const line = (lines: BoursePaidLine[] | undefined, resource: string) => {
  const found = lines?.find((l) => l.resource === resource);
  if (!found) throw new Error('No paid line for ' + resource);
  return found;
};
const taken = (lines: BoursePaidLine[] | undefined, resource: string) => {
  const found = line(lines, resource);
  return found.principalMt + found.bondMt;
};
const cost = (quote: BourseFuelQuote | undefined, fuel: StarFuel) => {
  publicPrices({ body: JSON.stringify(quote) });
  return quote!.costs.find((c) => c.resource === fuel)!;
};
const signed = (quote: BourseFuelQuote | undefined, resource: StarFuel) => ({ resource, maxT: t(cost(quote, resource).mT) });
const trips = async (player: string, resource: string) => (await lab.pool.query(
  `SELECT coalesce(sum(owed_mt),0)::int AS owed, coalesce(sum(bond_mt),0)::int AS bond
   FROM bourse_trips WHERE player_id=$1 AND resource=$2`, [player, resource],
)).rows[0] as { owed: number; bond: number };
const title = async (who: Trader, resource: string) => (await s.desk(who)).positions
  .find((p) => p.resource === resource && p.bodyId === s.place)?.mT ?? 0;
async function fuelled(who: Trader, amount = 100) {
  for (const fuel of FUELS) await s.stock(who.home, fuel, amount);
}
async function census(...keys: ('carbon' | 'ore' | StarFuel)[]) {
  const reading = await s.measureBalances();
  return keys.map((key) => reading.totals[key].totalT);
}
function expectSame(before: number[], after: number[]) {
  after.forEach((value, i) => expect(value).toBeCloseTo(before[i]!, 6));
}

describe.each([1, 3600])('Fuel on the Exchange at ×%i', (scale) => {
  beforeEach(async () => {
    config.TIME_SCALE = scale;
    s = await new BourseSite(lab.pool, lab.server).setup();
    // Deposits and titles have their own signed amount. A hull at that
    // depot cannot authorise or forbid an order, premium, exercise or reward.
    for (const trader of [s.visitor, s.owner, s.pilot]) {
      await setFuelLimits(lab.pool, trader.id, trader.ship, { maxFuelT: 0, reserveU: 60 });
    }
  });

  /** The owner rests a purchase of carbon for ore. The visitor gives carbon. */
  const resting = () => ({
    bodyId: s.place, give: 'ore', get: 'carbon', mT: 1000, price: 1_000_000, hours: 24, depot: world(s.owner.home),
  });
  const immediate = () => ({
    bodyId: s.place, give: 'carbon', get: 'ore', mT: 1000, price: 1_000_000, hours: 0, depot: world(s.visitor.home),
  });

  it('pays an immediate order with the good first, then one fuel, each with its bond', async () => {
    const { owner, visitor } = s;
    await s.stock(visitor.home, 'carbon', 0.6);
    await fuelled(visitor);
    await s.sign(owner, resting());
    const rates = (await proposedRates(lab.pool)).carbon;
    const before = await census('carbon', 'ore', 'fuel_cold');

    const asked = await s.post<BourseReceipt>(visitor, 'preview', immediate());
    expect(asked).toMatchObject({ ok: false, refusal: 'share_cap', missingMt: 800, lockMt: 1000, bondMt: 100 });
    // Half of 0.6 T may leave: 0.272 T and its bond of 0.028 T.
    expect(asked.fuel!.missingMt).toBe(728);
    expect(asked.fuel!.costs.map((c) => c.resource)).toEqual([...FUELS]);
    for (const c of asked.fuel!.costs) {
      const mt = rules.bourseFuelMt(728, rates[c.resource]);
      expect(c).toMatchObject({ mT: mt + Math.ceil(mt / 10), roomMt: 50_000 });
    }

    expect((await s.sign(visitor, immediate())).receipt).toMatchObject({ ok: false, refusal: 'share_cap' });
    const low = { resource: 'fuel_cold', maxT: t(cost(asked.fuel, 'fuel_cold').mT - 1) };
    expect((await s.sign(visitor, { ...immediate(), fuel: low })).receipt.refusal).toBe('fuel_cost_changed');
    expect(await tons(visitor.home, 'carbon')).toBeCloseTo(0.6, 9);
    expect(await tons(visitor.home, 'fuel_cold')).toBeCloseTo(100, 9);
    expectSame(before, await census('carbon', 'ore', 'fuel_cold'));

    const fuel = signed(asked.fuel, 'fuel_cold');
    const preview = await s.post<BourseReceipt>(visitor, 'preview', { ...immediate(), fuel });
    expect(preview).toMatchObject({ ok: true, refusal: null });
    const fuelMt = rules.bourseFuelMt(728, rates.fuel_cold);
    expect(preview.paid).toEqual([
      { resource: 'carbon', principalMt: 272, bondMt: 28 },
      { resource: 'fuel_cold', principalMt: fuelMt, bondMt: Math.ceil(fuelMt / 10) },
    ]);
    expect(await tons(visitor.home, 'fuel_cold')).toBeCloseTo(100, 9);

    const done = await s.sign(visitor, { ...immediate(), fuel });
    expect(done.receipt).toMatchObject({ ok: true, paid: preview.paid, fills: [{ price: 1_000_000, mT: 1000 }] });
    expect(await tons(visitor.home, 'carbon')).toBeCloseTo(0.3, 9);
    expect(await tons(visitor.home, 'fuel_cold')).toBeCloseTo(100 - t(taken(done.receipt.paid, 'fuel_cold')), 9);
    expect(await trips(visitor.id, 'carbon')).toEqual({ owed: 272, bond: 28 });
    expect(await trips(visitor.id, 'fuel_cold')).toEqual({ owed: fuelMt, bond: Math.ceil(fuelMt / 10) });
    // The owner of the place receives both, without a house fee on his own receipt.
    expect(await title(owner, 'carbon')).toBe(272);
    expect(await title(owner, 'fuel_cold')).toBe(fuelMt);
    expectSame(before, await census('carbon', 'ore', 'fuel_cold'));
  });

  it('refuses fuel where nothing may be paid with it, without reading another depot', async () => {
    const { owner, visitor } = s;
    await s.stock(visitor.home, 'carbon', 0.6);
    await s.sign(owner, resting());
    // Sign enough to check the empty depot, even when the quote goes up.
    const fuel = { resource: 'fuel_cold', maxT: 100 };
    const rest = await s.sign(visitor, { ...immediate(), hours: 24, fuel });
    expect(rest.receipt).toMatchObject({ ok: false, refusal: 'fuel_immediate_only' });
    await s.post(visitor, 'order', { ...immediate(), fuel: { resource: 'ore', maxT: 10 } }, 400);
    await s.post(visitor, 'order', { ...immediate(), fuel: { resource: 'fuel_cold', maxT: -1 } }, 400);
    await s.post(visitor, 'order', { ...immediate(), fuel: { ...fuel, cross: { maxFuelT: 0 } } }, 400);
    const own = { ...immediate(), get: 'fuel_hot', fuel: { resource: 'fuel_hot', maxT: 10 } };
    expect((await s.sign(visitor, own)).receipt.refusal).toBe('fuel_buys_itself');
    const foreign = await s.post<BourseReceipt>(visitor, 'preview', { ...immediate(), depot: world(owner.home), fuel });
    expect(foreign).toMatchObject({ ok: false, refusal: 'invalid_depot' });
    expect(foreign.fuel).toBeUndefined();
    // No fuel at all: the quote says what each would take and what is there.
    const none = await s.sign(visitor, { ...immediate(), fuel });
    expect(none.receipt).toMatchObject({ ok: false, refusal: 'fuel_short' });
    const empty = await s.post<BourseReceipt>(visitor, 'preview', immediate());
    expect(empty.fuel!.costs.every((c) => c.roomMt === 0 && c.mT > 0)).toBe(true);
    expect(await tons(visitor.home, 'carbon')).toBeCloseTo(0.6, 9);
    expect((await s.desk(owner)).orders[0]).toMatchObject({ openMt: 1000, filledMt: 0 });
  });

  it('pays with the titles held at the place when the depot is the titles', async () => {
    const { owner, visitor } = s;
    await fuelled(owner);
    // The visitor first buys cold fuel and carbon there, paying in ore.
    const sells = (get: string, mT: number) => ({
      bodyId: s.place, give: get, get: 'ore', mT, price: 1_000_000, hours: 24, depot: world(owner.home),
    });
    const buys = (get: string, mT: number) => ({
      bodyId: s.place, give: 'ore', get, mT, price: 1_000_000, hours: 0, depot: world(visitor.home),
    });
    // Half the world stock must cover the ore for both lots and their bonds.
    await s.stock(visitor.home, 'ore', 60);
    for (const [good, mT] of [['fuel_cold', 20_000], ['carbon', 500]] as const) {
      await s.sign(owner, sells(good, mT));
      expect((await s.sign(visitor, buys(good, mT))).receipt.ok).toBe(true);
    }
    const carbon = await title(visitor, 'carbon'), cold = await title(visitor, 'fuel_cold');
    await s.sign(owner, resting());
    const order = { ...immediate(), depot: { kind: 'title' } };
    const asked = await s.post<BourseReceipt>(visitor, 'preview', order);
    expect(asked).toMatchObject({ ok: false, refusal: 'insufficient_title', missingMt: 1000 - carbon });
    expect(cost(asked.fuel, 'fuel_cold').roomMt).toBe(cold);
    const done = await s.sign(visitor, { ...order, fuel: signed(asked.fuel, 'fuel_cold') });
    expect(done.receipt.ok, done.receipt.refusal ?? '').toBe(true);
    expect(line(done.receipt.paid, 'carbon')).toMatchObject({ principalMt: carbon, bondMt: 0 });
    expect(await title(visitor, 'carbon')).toBe(0);
    expect(await title(visitor, 'fuel_cold')).toBe(cold - taken(done.receipt.paid, 'fuel_cold'));
  });

  /** The visitor writes a right to deliver 1 T of ore for 2 T of water. */
  const written = () => ({
    action: 'write', bodyId: s.place, base: 'ore', quote: 'water', mT: 1000, strike: 2_000_000, kind: 'put',
    days: 7, premium: { resource: 'carbon', mT: 503 }, depot: world(s.visitor.home),
  });
  const act = (who: Trader, input: object, status = 200) => s.post<BourseOptionReceipt>(who, 'option', input, status);
  const look = (who: Trader, input: object) => s.post<BourseOptionReceipt>(who, 'option/preview', input);
  async function listed() {
    const right = await act(s.visitor, written());
    expect(right.ok, right.refusal ?? '').toBe(true);
    await s.stop(s.pilot, s.place);
    await s.stop(s.pilot, s.pilot.home);
    return { bodyId: s.place, optionId: right.optionId!, revision: right.revision! };
  }
  const premiumRow = async (id: string) => (await lab.pool.query(
    'SELECT resource,amount_mt::int,fee_mt::int,fuel,fuel_mt::int FROM bourse_premiums WHERE option_id=$1', [id],
  )).rows;

  it('pays a premium and an exercise in two goods, and posts the exercise once', async () => {
    const { owner, visitor, pilot, place } = s;
    const ref = await listed();
    await s.stock(pilot.home, 'carbon', 0.2);
    await fuelled(pilot);
    const before = await census('carbon', 'ore', 'fuel_hot', 'fuel_gas');
    const buying = { ...ref, action: 'buy', depot: world(pilot.home) };

    const asked = await look(pilot, buying);
    expect(asked).toMatchObject({ ok: false, refusal: 'share_cap', lock: { principalMt: 503, bondMt: 51 } });
    expect(asked.fuel!.missingMt).toBe(503 - 90);
    expect((await act(pilot, buying)).refusal).toBe('share_cap');
    const bought = await act(pilot, { ...buying, fuel: signed(asked.fuel, 'fuel_hot') });
    expect(bought.ok, bought.refusal ?? '').toBe(true);
    const hot = line(bought.paid, 'fuel_hot');
    expect(line(bought.paid, 'carbon')).toEqual({ resource: 'carbon', principalMt: 90, bondMt: 9 });
    expect(await tons(pilot.home, 'carbon')).toBeCloseTo(0.2 - 0.099, 9);
    expect(await tons(pilot.home, 'fuel_hot')).toBeCloseTo(100 - t(taken(bought.paid, 'fuel_hot')), 9);
    expect(await trips(pilot.id, 'carbon')).toEqual({ owed: 90, bond: 9 });
    expect(await trips(pilot.id, 'fuel_hot')).toEqual({ owed: hot.principalMt, bond: hot.bondMt });
    const fee = (mt: number) => rules.bourseHouseFeeMt(mt, visitor.id, owner.id);
    expect(await title(visitor, 'carbon')).toBe(90 - fee(90));
    expect(await title(visitor, 'fuel_hot')).toBe(hot.principalMt - fee(hot.principalMt));
    expect(await premiumRow(ref.optionId)).toEqual([
      { resource: 'carbon', amount_mt: 90, fee_mt: fee(90), fuel: 'fuel_hot', fuel_mt: hot.principalMt },
    ]);
    // The same signature sent again takes nothing.
    expect((await act(pilot, { ...buying, fuel: signed(asked.fuel, 'fuel_hot') })).refusal).toBe('option_changed');
    expectSame(before, await census('carbon', 'ore', 'fuel_hot', 'fuel_gas'));

    await s.stock(pilot.home, 'ore', 0.8);
    const beforeStrike = await census('carbon', 'ore', 'fuel_hot', 'fuel_gas');
    const striking = { ...ref, revision: bought.revision!, action: 'exercise', depot: world(pilot.home) };
    const terms = await look(pilot, striking);
    expect(terms.fuel!.missingMt).toBe(1000 - 363);
    const struck = await act(pilot, { ...striking, fuel: signed(terms.fuel, 'fuel_gas') });
    expect(struck).toMatchObject({ ok: true, pending: true });
    const gas = line(struck.paid, 'fuel_gas');
    expect(await tons(pilot.home, 'ore')).toBeCloseTo(0.8 - 0.4, 9);
    expect(await tons(pilot.home, 'fuel_gas')).toBeCloseTo(100 - t(taken(struck.paid, 'fuel_gas')), 9);
    const { rows: locks } = await lab.pool.query(
      `SELECT resource,locked_mt::int AS locked,bond_mt::int AS bond FROM bourse_locks
       WHERE body_id=$1 AND kind='exercise' ORDER BY resource`, [place]);
    expect(locks).toEqual([
      { resource: 'fuel_gas', locked: gas.principalMt, bond: gas.bondMt }, { resource: 'ore', locked: 363, bond: 37 },
    ]);
    expect((await s.desk(pilot)).options).toMatchObject([{ pending: true, cover: {
      resource: 'ore', lockedMt: 363, bondMt: 37,
      fuel: { resource: 'fuel_gas', principalMt: gas.principalMt, bondMt: gas.bondMt },
    } }]);
    // The writer never reads what the holder deposited.
    expect((await s.desk(visitor)).options[0]!.cover).toMatchObject({ resource: 'water' });
    expectSame(beforeStrike, await census('carbon', 'ore', 'fuel_hot', 'fuel_gas'));

    const edge = await s.edge('bourse_exercise', { optionId: ref.optionId }, false);
    await s.apply(edge);
    await s.check();
    await s.apply(edge);
    await s.check();
    expect(await trips(pilot.id, 'ore')).toEqual({ owed: 363, bond: 37 });
    expect(await trips(pilot.id, 'fuel_gas')).toEqual({ owed: gas.principalMt, bond: gas.bondMt });
    expect(await title(visitor, 'ore')).toBe(363 - fee(363));
    expect(await title(visitor, 'fuel_gas')).toBe(gas.principalMt - fee(gas.principalMt));
    expect(await title(pilot, 'water')).toBe(2000 - rules.bourseHouseFeeMt(2000, pilot.id, owner.id));
    expectSame(beforeStrike, await census('carbon', 'ore', 'fuel_hot', 'fuel_gas'));
  });

  it('pays a whole premium in fuel when the depot holds none of the good', async () => {
    const { pilot } = s;
    const ref = await listed();
    await s.stock(pilot.home, 'carbon', 0);
    await fuelled(pilot);
    const buying = { ...ref, action: 'buy', depot: world(pilot.home) };
    const asked = await look(pilot, buying);
    const bought = await act(pilot, { ...buying, fuel: signed(asked.fuel, 'fuel_hot') });
    expect(bought.ok, bought.refusal ?? '').toBe(true);
    expect(bought.paid!.map((l) => l.resource)).toEqual(['fuel_hot']);
    expect(await premiumRow(ref.optionId)).toMatchObject([{ resource: 'fuel_hot', fuel: null, fuel_mt: null }]);
  });

  const rewardStock = 30;
  async function shipment() {
    await s.cross();
    await fuelled(s.visitor, rewardStock);
    await s.stock(s.visitor.home, 'carbon', 0.4);
    return (await s.shipment(s.visitor)).id;
  }
  const offered = (tripId: string) => ({ tripId, reward: { resource: 'carbon', mT: 503, depotBodyId: s.visitor.home } });
  async function offer(tripId: string) {
    const asked = await s.post<BourseOfferReceipt>(s.visitor, 'offer/preview', offered(tripId));
    const fuel = signed(asked.fuel, 'fuel_cold');
    await s.post(s.visitor, 'offer', { ...offered(tripId), fuel });
    return { asked, fuel, fuelMt: cost(asked.fuel, 'fuel_cold').mT };
  }
  const held = async () => ({
    carbon: await tons(s.visitor.home, 'carbon'), fuel: await tons(s.visitor.home, 'fuel_cold'),
  });
  async function expectHeld(carbon: number, fuel: number) {
    const now = await held();
    expect(now.carbon).toBeCloseTo(carbon, 9);
    expect(now.fuel).toBeCloseTo(fuel, 9);
  }

  it('shares a haulage reward, gives it back exactly and pays it in both', async () => {
    const { visitor, pilot, place } = s;
    const tripId = await shipment();
    const rate = (await proposedRates(lab.pool)).carbon.fuel_cold;
    const asked = await s.post<BourseOfferReceipt>(visitor, 'offer/preview', offered(tripId));
    expect(asked).toMatchObject({ ok: false, refusal: 'insufficient_stock', missingMt: 303 });
    // A reward has no bond: the fuel is the missing part at the rate.
    expect(cost(asked.fuel, 'fuel_cold')).toMatchObject({ mT: rules.bourseFuelMt(303, rate), roomMt: rewardStock * 1000 / 2 });
    await s.post(visitor, 'offer', offered(tripId), 409);
    const low = { resource: 'fuel_cold', maxT: t(cost(asked.fuel, 'fuel_cold').mT - 1) };
    await s.post(visitor, 'offer', { ...offered(tripId), fuel: low }, 409);
    await s.post(pilot, 'offer/preview', offered(tripId), 404);
    await expectHeld(0.4, rewardStock);

    const { fuelMt, fuel } = await offer(tripId);
    const preview = await s.post<BourseOfferReceipt>(visitor, 'offer/preview', offered(tripId), 409);
    expect(preview).toBeTruthy();
    expect(await s.shipment(visitor)).toMatchObject({
      reward: { resource: 'carbon', mT: 200 }, rewardFuel: { resource: 'fuel_cold', mT: fuelMt },
    });
    await expectHeld(0.2, rewardStock - t(fuelMt));
    await s.post(visitor, 'unoffer', { tripId });
    await s.post(visitor, 'unoffer', { tripId }, 409);
    await expectHeld(0.4, rewardStock);

    await s.post(visitor, 'offer', { ...offered(tripId), fuel });
    await s.stop(pilot, place);
    await s.stop(pilot, visitor.home);
    expect((await s.desk(pilot)).carrierOffers).toMatchObject([{ rewardFuel: { resource: 'fuel_cold', mT: fuelMt } }]);
    await s.post(pilot, 'accept', { tripId, shipId: pilot.ship });
    const part = await s.post(pilot, 'load', { tripId, shipId: pilot.ship, mT: 400 });
    const share = Math.floor(fuelMt * 400 / 1000);
    expect(await s.row('SELECT reward_mt::int AS good,reward_fuel_mt::int AS fuel FROM bourse_trips WHERE id=$1',
      [part.tripId])).toEqual({ good: 80, fuel: share });
    expect(await s.row('SELECT reward_mt::int AS good,reward_fuel_mt::int AS fuel FROM bourse_trips WHERE id=$1',
      [tripId])).toEqual({ good: 120, fuel: fuelMt - share });
    await expectHeld(0.2, rewardStock - t(fuelMt));
    await s.stop(pilot, place);
    await s.post(pilot, 'deliver', { tripId: part.tripId });
    await s.post(pilot, 'deliver', { tripId: part.tripId }, 404);
    expect(await s.claims(pilot, place, 'carbon', 'bourse_freight')).toBeCloseTo(0.08, 9);
    expect(await s.claims(pilot, place, 'fuel_cold', 'bourse_freight')).toBeCloseTo(t(share), 9);
    // The sender takes back what was not loaded, to the kilogram.
    await s.post(visitor, 'unoffer', { tripId });
    await expectHeld(0.32, rewardStock - t(share));
  });

  it('returns both parts of a reward when its convoy burns', async () => {
    const { visitor, pilot, place } = s;
    const tripId = await shipment();
    await offer(tripId);
    await s.stop(pilot, place);
    await s.stop(pilot, visitor.home);
    await s.post(pilot, 'accept', { tripId, shipId: pilot.ship });
    await s.post(pilot, 'load', { tripId, shipId: pilot.ship, mT: 1000 });
    await exchangeTransaction(lab.pool, async (c) => {
      const { rows: [hull] } = await c.query('SELECT * FROM ships WHERE id=$1', [pilot.ship]);
      const point = { x: Number(hull.x), y: Number(hull.y) };
      await destroyShip(c, hull, point, Date.now());
      await destroyShip(c, hull, point, Date.now());
    });
    await s.check();
    await expectHeld(0.4, rewardStock);
    expect(await s.shipment(visitor)).toMatchObject({ reward: null });
    expect((await s.shipment(visitor)).rewardFuel).toBeUndefined();
  });

  it('returns both parts to the sender when the depot of the reward is conquered', async () => {
    const { visitor, pilot } = s;
    const tripId = await shipment();
    await offer(tripId);
    const conquest = () => exchangeTransaction(lab.pool, async (c) => {
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [visitor.home]);
      await conquer(c, { id: randomUUID(), body_id: visitor.home, owner_id: pilot.id, defender_id: visitor.id,
        actor_id: pilot.ship }, 'Warehouse', Date.now());
    });
    await conquest();
    await s.check();
    expect((await s.shipment(visitor)).reward).toBeNull();
    for (const [resource, total] of [['carbon', 0.4], ['fuel_cold', rewardStock]] as const) {
      expect(await tons(visitor.home, resource) + await s.claims(visitor, visitor.home, resource, 'plunder'))
        .toBeCloseTo(total, 6);
    }
  });
});
