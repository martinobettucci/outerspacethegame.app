/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { programmeTape, type FlightRecord, type FuelLimits, type Passage, type ResourceBundle, type StarFuel } from '@atg/shared';
import { fuelLimitInput, fuelSignature } from '../../src/api/exchange.js';
import { config } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { tripReserve } from '../../src/services/flightCargo.js';
import { flightSignature } from '../../src/services/flightSignature.js';
import type { FlightContext } from '../../src/services/flightSnapshot.js';
import { fuelGuard } from '../../src/services/fuelLimits.js';
import { settlePayment, unattendedTender, type Tender } from '../../src/services/fuelPayment.js';

const now = Date.UTC(2026, 11, 28);
const resource: StarFuel = 'fuel_hot';
const signed = { resource, maxT: 29 };
const depot = (pc: number, amount_t = 100, rate_t_per_day = 0) => ({ pc, amount_t, rate_t_per_day, as_of: new Date(now) });

/** Exercise the real split, reserve and debit without starting a database.
 * The query double exposes a nearer, empty landing and the available fuel. */
function counter(units = 60, limits: FuelLimits = {}, cargo: ResourceBundle = {},
  homes = [depot(6, 0), depot(24)], stars: number[] = []) {
  const ship = { id: 's', x: 10, y: 1, owner_id: 'p', hull_category: 'cargo', hull_size: 's', engine_type: 'hot',
    cargo, fuel: { hot: units }, fuel_limits: limits };
  const writes: string[] = [];
  const c = { query: async (sql: string) => {
    if (sql.includes('FROM visible v JOIN bodies')) return { rows: stars.map(pc =>
      ({ body_type: 'star', x: ship.x + pc, y: ship.y, star_fuel_type: 'cold' })) };
    if (sql.includes('FROM census_snapshots')) return { rows: [] };
    if (sql.includes('FROM bodies b LEFT JOIN planet_stock')) return { rows: homes };
    if (!/^(UPDATE ships SET fuel|DELETE FROM events|INSERT INTO events|INSERT INTO economic_observations)/.test(sql)) throw Error(sql);
    writes.push(sql);
    return { rows: sql.startsWith('INSERT INTO events') ? [{ id: '1' }] : [], rowCount: 1 };
  } } as unknown as pg.PoolClient;
  const pay = (tender: Tender, channel = 'pair', dueT = 1, rate = 29) => settlePayment(c, {
    ship, resource: 'ore', bodyId: 'w', dueT, nowMs: now, tender, channel,
    delivery: { resource: 'carbon', tons: 1 }, rates: { fuel_hot: rate, fuel_cold: 40, fuel_gas: 50 },
  });
  const auto = (order?: FuelLimits, reserveT?: number, gotT = 1) =>
    unattendedTender(c, { get: 'carbon', gotT, limits: order, reserveT });
  return { c, ship, writes, pay, auto };
}

describe('settlement above the effective floor', () => {
  it('uses the post-trade box and skips a depot that runs dry before arrival', async () => {
    const { c, ship, auto, pay, writes } = counter(36, {}, {}, [depot(2, 0.001, -1), depot(24)]);
    const guard = await fuelGuard(c, ship, now);
    expect(guard.byLoadU).toEqual([6.2, 7.2, 8.2, 9.2]);
    await expect(pay(await auto({}))).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect(ship.fuel.hot).toBe(36);
    expect(writes).toEqual([]);
  });

  it('protects the onward trip from a visible gate without giving away a hidden endpoint', async () => {
    const { ship } = counter(60);
    Object.assign(ship, { docked_body_id: 'entrance' });
    const read = (visible: boolean, x: number) => {
      const c = { query: async (sql: string, values: readonly unknown[]) => {
        if (sql.includes('FROM stargates')) return { rows: [{ far: 'exit' }] };
        if (sql.includes('FROM visible v JOIN bodies')) return { rows: visible
          ? [{ id: 'exit', body_type: 'planet', x, y: 1 }] : [] };
        if (sql.includes('FROM bodies b LEFT JOIN planet_stock')) return { rows: [depot(Number(values[1]) - 9)] };
        throw Error(sql);
      } } as unknown as pg.PoolClient;
      return fuelGuard(c, ship, now, { gateId: 'gate' });
    };
    const seen = await read(true, 89);
    expect(seen.byLoadU[0]).toBeCloseTo((80 + 15) * 0.25 + 0.2, 9);
    expect(seen.byLoadU[3]).toBeCloseTo((80 + 15) * 0.375 + 0.2, 9);
    const hidden = await read(false, 89);
    expect(hidden).toEqual(await read(false, 59));
    expect(hidden.byLoadU[0]).toBeCloseTo(15 * 0.25 + 0.2, 9);
  });

  it('does not count a trace of fuel the pump cannot deliver', async () => {
    const { c, ship } = counter(60, {}, {}, [depot(2, 1e-10), depot(24)]);
    expect((await fuelGuard(c, ship, now)).reserveU).toBe(6.2);
  });

  it('keeps the way home when a payment from cargo alone adds a box', async () => {
    const { c, ship, auto, writes } = counter(8.5, {}, { fuel_hot: 1 }, [depot(24)]);
    const order = { ship, resource: 'ore', bodyId: 'w', dueT: 1, nowMs: now, channel: 'pair',
      tender: await auto({}), delivery: { resource: 'carbon' as const, tons: 3 },
      rates: { fuel_hot: 1, fuel_cold: 2, fuel_gas: 3 } };
    await expect(settlePayment(c, order)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect(writes).toEqual([]);
    expect(ship.cargo).toEqual({ fuel_hot: 1 });
    await expect(settlePayment(c, { ...order, delivery: { resource: 'carbon', tons: 1 } }))
      .resolves.toMatchObject({ fuel: { fromHoldT: 1, fromTankT: 0 } });
  });

  it('keeps the circuit reserve for an extra box even when fuel in the hold funds the purchase', async () => {
    const { ship, c, auto, writes } = counter(8.5, { reserveU: 40 }, { fuel_hot: 2 });
    const payment = { ship, resource: 'ore', bodyId: 'w', dueT: 1, nowMs: now, channel: 'pair',
      tender: await auto({}, 9.2), rates: { fuel_hot: 1, fuel_cold: 2, fuel_gas: 3 } };
    const buy = (tons: number) => settlePayment(c, { ...payment, delivery: { resource: 'carbon', tons } });
    await expect(buy(2)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect(ship.cargo).toEqual({ fuel_hot: 2 });
    expect(writes).toEqual([]);
    // No net increase. The captain's higher tank floor forbids a debit, not a swap.
    await expect(buy(1)).resolves.toMatchObject({ fuel: { fromHoldT: 1, fromTankT: 0 } });
  });

  it('does not exchange a viable return for a slower arrival after the last depot runs dry', async () => {
    // The empty ship is just in time. A box slows it down.
    const { auto, pay, writes } = counter(60, {}, {}, [depot(1, 0), depot(24, 1.01, -1)]);
    await expect(pay(await auto({}))).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect(writes).toEqual([]);
  });

  it('keeps the previous allowance on a standing order even if the only world can no longer serve', async () => {
    const mobile = { ...depot(40), excluded: true };
    const { pay, auto, writes } = counter(10, {}, {}, [mobile]);
    await expect(pay(await auto(), 'pair', 1, 1)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    await expect(pay({ signed: { ...signed, rate: 1 }, refusal: notices.signedFuelShort }))
      .rejects.toMatchObject({ refusal: notices.signedFuelShort });
    expect(writes).toEqual([]);
    await expect(pay(await auto({}), 'pair', 1, 1)).resolves.toMatchObject({ received: { fuel_hot: 1 } });
  });

  it('protects the way to a star for a probe, not the pump next door, counting all active slots once', async () => {
    const { ship, c, pay, writes } = counter(3, {}, {}, [depot(1)], [108, 158]);
    Object.assign(ship, { engine_type: null, hull_category: 'probe', hull_size: null,
      fuel: { hot: 3, cold: 4 }, fuel_order: ['hot', 'cold', 'gas'] });
    const guard = await fuelGuard(c, ship, now);
    expect(guard.reserveU).toBeCloseTo(100 * 0.05 + 0.06);
    expect(guard.otherU).toBe(4);
    await expect(pay({ fuel: signed }, 'toll', 1, 2)).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    expect(writes).toEqual([]);
    await expect(pay({ fuel: signed }, 'toll', 1, 1)).resolves.toMatchObject({ fuel: { fromTankT: 1 } });
    expect(ship.fuel).toEqual({ hot: 2, cold: 4 });
    Object.assign(ship, { hull_hp: 10 });
    expect((await fuelGuard(c, ship, now)).reserveU).toBeCloseTo(0.05 + 0.06);
  });

  it('never restores a probe slot drained before paying an immediate toll', async () => {
    const { ship, pay } = counter();
    Object.assign(ship, { engine_type: null, hull_category: 'probe', hull_size: null,
      fuel: { cold: 1, hot: 6 }, fuel_order: ['cold', 'hot', 'gas'], fuel_rate_u_per_day: -2,
      fuel_as_of: new Date(now - 86_400_000 / config.TIME_SCALE) });
    await pay({ fuel: { resource: 'fuel_hot', maxT: 1 } }, 'toll', 1, 1);
    expect(ship.fuel).toEqual({ cold: 0, hot: 4 });
  });

  it.each([-1e-10, 0, 1e-10])('checks both floors before any side effect with margin %s', async margin => {
    const { auto, pay, writes, ship } = counter(60 + margin, { reserveU: 26 });
    const payment = pay(await auto({ reserveU: 31 }, 27));
    if (margin < 0) {
      await expect(payment).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
      expect(writes).toEqual([]);
    } else {
      await expect(payment).resolves.toMatchObject({ received: { fuel_hot: 29 } });
      expect(ship.fuel.hot).toBe(60 + margin - 29);
      expect(writes.filter(s => s.startsWith('UPDATE ships'))).toHaveLength(1);
    }
  });

  it('keeps the earlier basket and the gross ask check without barring a freshly approved fair rate', async () => {
    const { auto, pay, writes } = counter();
    await expect(pay(await auto())).rejects.toMatchObject({ refusal: notices.fuelAboveLimit });
    await expect(pay(await auto({}, 0, 0.2))).rejects.toMatchObject({ refusal: notices.fuelAboveLimit });
    expect(writes).toEqual([]);
    await expect(pay(await auto({}))).resolves.toMatchObject({ received: { fuel_hot: 29 } });
  });

  it('tries a cheaper tank after an over-limit carried type and never pays for itself', async () => {
    const { auto, pay, ship } = counter(60, {}, { fuel_cold: 41 });
    await expect(pay(await auto({}))).resolves.toMatchObject({ received: { fuel_hot: 29 } });
    expect(ship.cargo).toEqual({ fuel_cold: 41 });
  });

  it('does not silently switch a pre-existing order from carried fuel to the tank', async () => {
    const { pay, ship, auto, writes } = counter(60, {}, { fuel_cold: 40 });
    await expect(pay(await auto(), 'pair', 1, 1)).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
    expect(writes).toEqual([]);
    expect(ship.fuel.hot).toBe(60);
  });

  it('names the price limit even if the whole toll would also exceed the available tank', async () => {
    const { pay, auto, writes } = counter(60);
    await expect(pay(await auto({}, 10), 'toll', 0.25, 1000)).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
    expect(writes).toEqual([]);
  });

  it('can sign the exact calculated route even when it exceeds an editable floor', () => {
    const cross = { reserveU: 1130 };
    expect(fuelLimitInput.safeParse(cross).success).toBe(false);
    expect(fuelSignature.safeParse({ ...signed, cross }).success).toBe(true);
    for (const bad of [{}, { reserveU: -1 }, { reserveU: Infinity }, { force: true }, { maxFuelT: 1001 }])
      expect(fuelSignature.safeParse({ ...signed, cross: bad }).success).toBe(false);
  });

  it('takes a fully funded named good despite a zero ceiling, then refuses substitution', async () => {
    const { auto, pay, ship } = counter(60, { maxFuelT: 0 }, { ore: 1, fuel_cold: 40 });
    await expect(pay(await auto({}))).resolves.toMatchObject({ received: { ore: 1 } });
    await expect(pay(await auto({ maxFuelT: 90 }))).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
    expect(ship.cargo).toEqual({ fuel_cold: 40 });
    expect(ship.fuel.hot).toBe(60);
  });

  it.each(['toll', 'report', 'port_landing', 'port_berth', 'port_parking', 'port_repair', 'port_water'])(
    'checks the whole fuel payment on %s including the hold', async channel => {
      const { pay, ship, writes } = counter(60, {}, { ore: 0.5, fuel_hot: 20 });
      const fuel = { ...signed, maxT: 40 };
      await expect(pay({ fuel }, channel, 2.5, 20)).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
      expect(writes).toEqual([]);
      expect(ship.cargo.ore).toBe(0.5);
      await expect(pay({ fuel: { ...fuel, cross: { maxFuelT: 30 } } }, channel, 2.5, 20))
        .resolves.toMatchObject({ received: { ore: 0.5, fuel_hot: 40 }, fuel: { fromHoldT: 20, fromTankT: 20 } });
      expect(ship.fuel.hot).toBe(40);
    },
  );

  it('keeps the exact signed maximum even on a delayed offer', async () => {
    const { pay, ship, writes } = counter(60);
    await expect(pay({ signed: { ...signed, rate: 29, maxT: 29 - 1e-10 }, refusal: notices.signedFuelShort }))
      .rejects.toMatchObject({ refusal: notices.signedFuelShort });
    expect(writes).toEqual([]);
    expect(ship.fuel.hot).toBe(60);
  });

  it('rechecks the ship and both exceptions, never extending the signed amount', async () => {
    const { pay, ship, writes } = counter(60, { maxFuelT: 25, reserveU: 40 });
    const cross = { maxFuelT: 25, reserveU: 40 };
    await expect(pay({ fuel: { ...signed, cross: { maxFuelT: 25 } } })).rejects.toMatchObject({ refusal: notices.fuelReserveKept });
    ship.fuel_limits.maxFuelT = 23;
    await expect(pay({ fuel: { ...signed, cross } })).rejects.toMatchObject({ refusal: notices.fuelPriceKept });
    cross.maxFuelT = 23;
    await expect(pay({ fuel: { ...signed, cross, maxT: 28 } })).rejects.toMatchObject({ refusal: notices.fuelCostChanged });
    await expect(pay({ fuel: { ...signed, cross, maxT: 29 - 1e-10 } })).rejects.toMatchObject({ refusal: notices.fuelCostChanged });
    await expect(pay({ signed: { ...signed, rate: 29, cross }, refusal: notices.signedFuelShort }))
      .rejects.toMatchObject({ refusal: notices.signedFuelShort });
    expect(writes).toEqual([]);
    await pay({ fuel: { ...signed, cross } });
    expect(ship.fuel.hot).toBe(31);
    expect(ship.fuel_limits).toEqual(cross);
  });
});

describe('the trade circuit signs one order and keeps the remaining trip', () => {
  const spot = (i: number, x: number) => ({ id: 'a0000000-0000-4000-8000-00000000000' + i, x, y: 1 });
  const direct: Passage = {
    kind: 'trade', start: { x: 10, y: 1 }, period: 1, checks: [], home: spot(1, 10), away: spot(2, 34),
    out: { resource: 'ore', tons: 1, floor: 0, minimum: 1 },
    back: { resource: 'carbon', tons: 1, maximum: 3 }, gate: null, refillBelow: 10,
  };
  it('distinguishes an earlier signature, cleared fields, zero and a forged exception', () => {
    expect(flightSignature.parse(direct)).not.toHaveProperty('fuelLimits');
    for (const fuelLimits of [{}, { maxFuelT: 0, reserveU: 6.25 }])
      expect(flightSignature.parse({ ...direct, fuelLimits })).toMatchObject({ fuelLimits });
    for (const fuelLimits of [null, { cross: { reserveU: 5 } }, { reserveU: -1 }, { maxFuelT: '2' }])
      expect(flightSignature.safeParse({ ...direct, fuelLimits }).success).toBe(false);
  });

  it('covers both remaining gate approaches then keeps the onward leg from a dry home', async () => {
    const { c, ship } = counter(60, {}, {}, [depot(0, 0), depot(20)]);
    const ctx = { ship, c, now, player: ship.owner_id, worlds: new Map(), moved: false } as FlightContext;
    const via: Passage = { ...direct, gate: { id: spot(3, 0).id, resource: 'ore', tollCap: 1 } };
    const read = (p: Passage, type: 'gate' | 'buy') => {
      const index = programmeTape(p).findIndex(s => s.kind === type);
      return tripReserve(ctx, p, { progress: { index } } as FlightRecord);
    };
    expect(await read(via, 'gate')).toBeCloseTo((15 * 2 + 20) * 0.375 + 0.2, 10);
    ship.x = direct.away.x;
    expect(await read(via, 'buy')).toBeCloseTo((15 + 20) * 0.375 + 0.2, 10);
    expect(await read(direct, 'buy')).toBeCloseTo((24 + 20) * 0.375 + 0.2, 10);
  });
});
