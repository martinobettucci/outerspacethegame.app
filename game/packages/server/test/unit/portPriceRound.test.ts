/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
import { describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, isStarFuel, POD_PRICE_BASE_T, POD_PRICE_FLOOR_T, PORT_MARGIN, PORT_SUPPLIES, REPAIR_STEEL_T_PER_HP,
  REPAIR_STEEL_H_T_PER_HP, STAR_FUELS, validFuelRate, type ResourceBundle,
} from '@atg/shared';
import { publicPrices } from '../pricePrivacy.js';
import { proposedRates, saleRates } from '../../src/services/fuelRates.js';
import type { Reader } from '../../src/services/exchangeBase.js';
import { blend, referenceDays, balancedRates } from '../../src/services/fairValue.js';
import { POCKET_MIN_ISOLATION_PC, POCKET_NEIGHBOR_MAX_PC, STARTER_FUEL_U, STARTER_STOCK } from '../../src/gen/spawn.js';
import { postedPrices, tariffs } from '../../src/services/portPrices.js';
import { portPriceRound, replacementInOtherFuels } from '../../../shared/src/balance/portPriceRound.js';
import { portRound } from '../../../shared/src/balance/portRound.js';

function quote(stock: ResourceBundle) {
  const totals = Object.fromEntries(Object.entries(stock).map(([k, totalT]) => [k, { totalT }]));
  return proposedRates({ query: async () => ({ rows: [{ totals }] }) } as unknown as Reader);
}

describe('one proposal for every exchange good', () => {
  it('distinguishes raw ore, light steel and heavy steel before the first census', async () => {
    const fair = await quote({});
    for (const fuel of STAR_FUELS) {
      expect(fair.steel_l[fuel]).toBeGreaterThan(fair.ore[fuel]);
      expect(fair.steel_h[fuel]).toBeGreaterThan(fair.steel_l[fuel]);
    }
  });

  it('keeps the posted rate within a factor of two when one world empties or hoards a good', async () => {
    const old = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100]));
    for (const changed of ALL_RESOURCE_IDS) {
      const empty = await quote({ ...old, [changed]: 0 });
      const hoard = await quote({ ...old, [changed]: 1e9 });
      for (const good of ALL_RESOURCE_IDS) for (const fuel of STAR_FUELS) {
        const ratio = empty[good][fuel] / hoard[good][fuel];
        expect(ratio, [changed, good, fuel].join('/')).toBeGreaterThanOrEqual(0.5);
        expect(ratio, [changed, good, fuel].join('/')).toBeLessThanOrEqual(2);
      }
    }
  });
});

it('prices every good from positive work, with energy, one delivery and each recipe yield', () => {
  const days = referenceDays();
  expect(Object.keys(days).sort()).toEqual([...ALL_RESOURCE_IDS].sort());
  expect(Object.values(days).every(n => Number.isFinite(n) && n > 0)).toBe(true);
  expect(days.ore).toBeGreaterThan(3.5);
  expect(days.steel_l).toBeGreaterThan(3 * 3.5);
  expect(days.water).toEqual(days.steel_l);
  expect(days.heavy_water).toBeGreaterThan(days.water + 3.5);
  expect(days.fuel_cells).toBeLessThan(days.crystal_hot);
  expect(days.junk).toBeGreaterThan(1 / 3);
  expect(days.fuel_hot).toBeGreaterThan(1 / 17);
});

it.each([0.5, 0.7, 0.9])('takes the two readings once with weight %s', weight => {
  expect(blend(4, 25, weight)).toBeCloseTo(Math.pow(4, weight) * Math.pow(25, 1 - weight), 12);
  const fair = balancedRates({}, weight);
  const days = referenceDays();
  for (const id of ALL_RESOURCE_IDS) for (const fuel of STAR_FUELS) {
    expect(fair[id][fuel]).toBe(Number(((days[id] / days[fuel]) ** weight).toPrecision(2)));
  }
});

const opening = { stock: STARTER_STOCK, fuel: STARTER_FUEL_U, near: POCKET_MIN_ISOLATION_PC, far: POCKET_NEIGHBOR_MAX_PC };
const open = [0, Infinity] as const;
const firstCap = [POD_PRICE_FLOOR_T, 10 * POD_PRICE_FLOOR_T] as const;
function run(weight?: number, bounds?: readonly [number, number], margin = PORT_MARGIN) {
  return portPriceRound(opening, stock => {
    const fair = balancedRates(stock, weight, bounds);
    return { fair, prices: postedPrices(fair, [], false, margin).prices };
  });
}

it('replays the losses that rule out the census alone, a single cap and an eighteen percent margin', () => {
  const market = run(0, open, 0.1);
  expect(market.peak).toBe(8000);
  const ordinary = { ore: 283, carbon: 228, fuel_hot: 240 };
  const oldRates = balancedRates(ordinary, 0, open);
  const previous = portRound(oldRates, postedPrices(oldRates, [], false, 0.1).prices, 1);
  expect(previous.full.net).toBeCloseTo(6.04416, 5);
  expect(previous.breakEven).toBe(126);
  expect(market.calls.find(c => c.size === 's' && c.fill === 1 && c.world === 'old')!.profit).toBeCloseTo(-19.61660, 5);
  const capped = run(0.9, firstCap, 0.1);
  expect(capped.changes.find(c => c.changed === 'water')!.profit).toBeCloseTo(-16.43777, 5);
  const workshop = (stock: ResourceBundle, margin: number) => {
    const fair = balancedRates(stock);
    return portRound(fair, postedPrices(fair, [], false, margin).prices, 1);
  };
  expect([0.1, 0.17, 0.18, PORT_MARGIN].map(margin => workshop(ordinary, margin).breakEven))
    .toEqual([254, 150, 141, 134]);
  const full = { ...Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100])), steel_l: 1e9 };
  expect(workshop(full, 0.18).full.net).toBeCloseTo(-149.07821, 5);
  expect(workshop(full, PORT_MARGIN).full.net).toBeGreaterThan(0);
});

it.each([
  [0.5, 846.153846, 3.333333, 2.040816, -18.10091],
  [0.7, 57, 2.0625, 1.583333, -11.02794],
  [0.9, 3.888889, 1.304348, 1.2, 39.02402],
])('replays the two corrections and the full trip at weight %s', (weight, raw, capped, selected, profit) => {
  expect(run(weight, open).peak).toBeCloseTo(raw, 5);
  expect(run(weight, firstCap).peak).toBeCloseTo(capped, 5);
  const study = run(weight);
  expect(study.peak).toBeCloseTo(selected, 5);
  expect(study.calls.find(v => v.size === 's' && v.fill === 1 && v.world === 'old')!.profit).toBeCloseTo(profit, 4);
});

it('charges the whole call and return for all three holds and leaves the fixed price up to the host', () => {
  const { calls, first, changes, peak } = run();
  expect(calls).toHaveLength(4 * 3 * 3);
  expect(peak).toBeCloseTo(1.2, 6);
  expect(changes).toHaveLength(ALL_RESOURCE_IDS.length);
  expect(Math.min(...changes.map(v => v.profit))).toBeCloseTo(15.05147, 5);
  for (const call of calls) {
    if (call.fill) expect(call.profit).toBeGreaterThan(0);
    else expect(call.profit).toBeLessThan(0);
    expect(call.pumpPaid).toBe(true);
    expect(call.soloFuel).toBeGreaterThan(0);
    expect(call.rich.refused).toEqual([]);
    expect(call.poor.refused).toEqual(['food_2', 'repair']);
    for (const host of [call.poor, call.rich]) expect(host.earned / host.replaced - 1).toBeCloseTo(PORT_MARGIN, 8);
    expect(call.costs).toMatchObject({ landing: 0, quay: 0, parking: 0 });
    if (call.world === 'old' && call.fill === 1) {
      expect(call.fixed).toBeCloseTo({ s: -4.476, m: 43.969, l: 390.945 }[call.size], 3);
      if (call.size === 's') {
        expect(call.shares.refill).toBeCloseTo(0.0441, 4);
        expect(call.shares.provisions).toBeCloseTo(0.0026, 4);
        expect(call.shares.repair).toBeCloseTo(0.0397, 4);
        expect(call.soloFuel).toBeCloseTo(31.73402, 5);
      }
    }
  }
  expect(first).toHaveLength(54);
  expect(first.filter(v => v.reaches)).toHaveLength(36);
  expect(first.filter(v => v.helped)).toHaveLength(18);
  expect(first.filter(v => v.homeEmpty)).toHaveLength(27);
  expect(first.find(v => v.engine === 'hot' && v.pc === opening.near && v.fill === 1)).toMatchObject({
    crewDays: 200, fromHome: 90, left: 3.75, refill: 66.9375, helped: false, homeEmpty: true,
  });
});

it('brings the small cargo home alone, even without the second ship that pays the pump', () => {
  const stress = run().changes.flatMap(change => change.trips);
  expect(stress).toHaveLength(62);
  expect(stress.every(trip => trip.pumpPaid)).toBe(true);
  expect(Math.max(...stress.map(trip => trip.costs.refill))).toBeCloseTo(11.781, 6);
  expect(Math.min(...stress.map(trip => trip.soloFuel ?? -Infinity))).toBeCloseTo(30.70742, 5);
  expect(Math.min(...stress.map(trip => trip.soloProfit ?? -Infinity))).toBeCloseTo(16.76147, 5);
});

it('keeps the posted margin on every material and feeds the oreless port at capacity', async () => {
  const old = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100]));
  let lowest = Infinity, worstTender = Infinity, minMarkup = Infinity, maxMarkup = -Infinity, payments = 0;
  for (const good of ALL_RESOURCE_IDS) for (const quantity of [0, 1e9]) {
    const stock = { ...old, [good]: quantity };
    const fair = await quote(stock);
    expect(fair).toEqual(balancedRates(stock));
    const { prices } = postedPrices(fair, [], false);
    for (const material of [...PORT_SUPPLIES, 'steel_l', 'steel_h'] as const) {
      const price = material === 'steel_l' || material === 'steel_h' ? prices.repair : prices[material];
      const used = material === 'steel_l' ? REPAIR_STEEL_T_PER_HP : material === 'steel_h' ? REPAIR_STEEL_H_T_PER_HP : 1;
      if (!isStarFuel(price.resource)) throw new Error('A proposal must ask for a star fuel');
      const ask = material === 'steel_h' ? price.heavyT! : price.unitT;
      expect(ask / used / fair[material][price.resource] - 1).toBeCloseTo(PORT_MARGIN, 8);
    }
    const { equivalent, markups } = replacementInOtherFuels({ fair, prices });
    minMarkup = Math.min(minMarkup, ...markups);
    maxMarkup = Math.max(maxMarkup, ...markups);
    payments += markups.length;
    worstTender = Math.min(worstTender, portRound(fair, equivalent, 1).full.net);
    const month = portRound(fair, prices, 1);
    expect(month.full.net).toBeGreaterThan(0);
    lowest = Math.min(month.full.net, lowest);
  }
  expect(lowest).toBeCloseTo(88.806336, 6);
  expect(payments).toBe(1178);
  expect(minMarkup).toBeCloseTo(0.129285714, 8);
  expect(maxMarkup).toBeCloseTo(0.28282, 8);
  expect(worstTender).toBeCloseTo(88.806336, 6);
});

it('follows a moderate change, bounds both ends and exposes only the resulting numbers', async () => {
  const old = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100]));
  const fair = await quote(old);
  const moved = await quote({ ...old, water: 50 });
  expect(moved.water.fuel_cold).toBeGreaterThan(fair.water.fuel_cold);
  expect(moved.water.fuel_cold).toBeLessThan((await quote({ ...old, water: 0 })).water.fuel_cold);
  expect(Object.keys(fair)).toEqual(ALL_RESOURCE_IDS);
  for (const good of ALL_RESOURCE_IDS) {
    expect(Object.keys(fair[good])).toEqual(STAR_FUELS);
    for (const fuel of STAR_FUELS) {
      const rate = fair[good][fuel];
      expect(validFuelRate(rate)).toBe(true);
      expect(Number(rate.toPrecision(2))).toBe(rate);
      if (good === fuel) expect(rate).toBe(1);
    }
  }
  expect(balancedRates(old, 0.9, [POD_PRICE_BASE_T / 2, POD_PRICE_BASE_T * 2])).toEqual(fair);
});

it('keeps the same proposal, private choice and sealed amounts distinct across all three desks', async () => {
  const totals = { ore: { totalT: 9876543.21 }, fuel_hot: { totalT: 1111 } };
  const db = { query: async (sql: string) => {
    if (sql.includes('census_snapshots')) return { rows: [{ totals }] };
    if (sql.includes('port_prices')) return { rows: [] };
    if (sql.includes('world_fuel_rates')) return { rows: [{ resource: 'ore', fuel: 'fuel_hot', rate: 0.125 }] };
    throw new Error(sql);
  } } as unknown as Reader;
  const port = { id: 'one', owner_id: 'host' };
  const fair = await proposedRates(db);
  const counter = await tariffs(db, port.id, false);
  const sale = saleRates(db);
  const own = await sale(port, 'host');
  const visitor = await sale(port, 'guest');
  const kept = { fuel_cold: 2, fuel_hot: 3, fuel_gas: 4 };
  const sealed = await sale(port, 'guest', 'ore', kept);
  expect(own).toEqual({ rateSource: 'port', fuelRates: counter.rates });
  expect(own.fuelRates.ore.fuel_hot).toBe(0.125);
  expect(visitor).toEqual({ rateSource: 'fair', fuelRates: fair });
  expect(visitor.fuelRates.ore.fuel_hot).not.toBe(0.125);
  expect(sealed).toEqual({ rateSource: 'fair', fuelRates: kept });
  expect(counter.proposed).toEqual(postedPrices(fair, [], false).prices);
  for (const result of [fair, counter, own, visitor, sealed]) {
    const body = JSON.stringify(result);
    expect(body).not.toContain('9876543.21');
    publicPrices({ body });
  }
});

it.each([{ weight: 0.9 }, { referenceDays: 11 }, { totals: { ore: { totalT: 17 } } }, { message: 'census' }])(
  'spots private terms in a nested refusal (%j)', privatePart => {
    expect(() => publicPrices({ body: JSON.stringify({ current: privatePart }) })).toThrow();
  },
);
