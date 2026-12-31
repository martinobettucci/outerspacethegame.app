/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, CHASSIS_COST, foundingSupplies, HULLS, minimumEmbarkation, PEOPLE_NEEDS, podPrices,
  POD_PRICE_BASE_T, POD_PRICE_EXPONENT, RESCUE, rescueParty, rescueStores, SETTLER_TRIP_RISK_BASE, settlerLosses,
  type FuelRates, type ResourceBundle, type ResourceId,
} from '@atg/shared';
import { balancedRates } from '../../src/services/fairValue.js';
import { rescueBill, rescueFare } from '../../src/services/rescuePrice.js';

const equal = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 10]));
const rates = balancedRates(equal);
const worth = (goods: ResourceBundle, reading: FuelRates = rates) =>
  Object.entries(goods).reduce((a, [g, t]) => a + t * reading[g as ResourceId].fuel_cold, 0);
const ore = (goods: ResourceBundle) => worth(goods) / rates.ore.fuel_cold;
const offer = (tons: number, key: ResourceId = 'ore') => ({ key, tons });

describe('Round 93 • fair cost of a civilian rescue', () => {
  it('compares four fares with rations, a pod and sending settlers on a Civil M', () => {
    const { water, oxygen, food } = PEOPLE_NEEDS.human;
    const day = ore({ water, food_2: food, oxygen });
    expect([5, 60, 120, 180].map(d => +(day * 200 * d).toFixed(3))).toEqual([7.876, 94.51, 189.021, 283.531]);
    expect(rescueFare(rates) / rates.ore.fuel_cold).toBeCloseTo(day * 120, 9);
    expect(ore(rescueStores(200)) * 60 / RESCUE.supplyDays).toBeCloseTo(82.105, 3);
    const supplies = foundingSupplies({ food_2: 40, food_3: 40, water: 40, oxygen: 40 }, [rescueParty(200)]);
    expect(ore(supplies.draw!)).toBeCloseTo(89.945, 3);
    expect(ore(HULLS.civil_m.buildCost)).toBeCloseTo(325.862, 3);
    expect(minimumEmbarkation()).toBe(211);
    expect(settlerLosses(200, SETTLER_TRIP_RISK_BASE, 0).deaths).toBe(10);
    expect([podPrices({}).ore, podPrices(equal).ore]).toEqual([5, 40]);
  });
  it('returns the rest to both poor and rich, at the exact gram and in the order offered', () => {
    expect(rescueBill(rates, [])).toEqual({ count: 0, paid: [] });
    expect(rescueBill(rates, [offer(3.780413)])).toEqual({ count: 0, paid: [] });
    for (const n of [3.780414, 4]) expect(rescueBill(rates, [offer(n)]))
      .toEqual({ count: 4, paid: [offer(3.780414)] });
    expect(rescueBill(rates, [offer(1, 'food_2')]).count).toBe(4);
    expect(rescueBill(rates, [offer(500), offer(3, 'water')]))
      .toEqual({ count: 200, paid: [offer(189.02069)] });
    const batch = [offer(1), offer(2, 'food_2')];
    const { paid, count } = rescueBill(rates, batch);
    expect(paid[0]).toEqual(batch[0]);
    expect(paid[1]!.tons).toBeLessThan(2);
    expect(rescueBill(rates, paid)).toEqual({ paid, count });
    expect(rescueBill(rates, [paid[0]!, offer(+(paid[1]!.tons - 1e-6).toFixed(6), 'food_2')]).count).toBe(count - 1);
    expect(rescueBill(rates, batch.reverse()).paid).toHaveLength(2);
  });
  it('takes any good, including all star-fuels, with no overflow on a full hold', () => {
    for (const id of ALL_RESOURCE_IDS) {
      const reading = rescueBill(rates, [offer(1_000_000, id)]);
      expect(reading.count).toBe(200);
      expect(reading.paid).toHaveLength(1);
      expect(rescueBill(rates, reading.paid)).toEqual(reading);
      const grams = Math.round(reading.paid[0]!.tons * 1e6);
      expect(rescueBill(rates, [offer((grams - 1) / 1e6, id)]).count).toBe(199);
    }
  });
  it('crosses all 6,107 thresholds on the last gram at an even census', () => {
    const { water, oxygen, food } = PEOPLE_NEEDS.human;
    const daily = worth({ water, food_2: food, oxygen });
    const cost = Math.round(daily * RESCUE.priceDays * 1e6);
    let tried = 0;
    for (const id of ALL_RESOURCE_IDS) {
      const rate = rates[id].fuel_cold;
      for (let n = RESCUE.min; n <= RESCUE.max; n++) {
        const grams = Math.ceil(cost * n / rate);
        const exact = offer(grams / 1e6, id);
        const less = offer((grams - 1) / 1e6, id);
        expect(rescueBill(rates, [exact])).toEqual({ count: n, paid: [exact] });
        expect(rescueBill(rates, [less]).count).toBe(n === RESCUE.min ? 0 : n - 1);
        tried++;
      }
    }
    expect(tried).toBe(6107);
  });
  const markets = [equal, {}, ...ALL_RESOURCE_IDS.flatMap(g =>
    [{ [g]: 1e10 }, { ...equal, [g]: 1e8 }, { ...equal, [g]: 0 }])];
  it('bounds the returned supplies and cost after resale for 95 markets and all 197 groups', () => {
    let worst = 0, cheapest = Infinity, tried = 0;
    const inOre: number[] = [], inFood: number[] = [];
    for (const market of markets) {
      const fair = balancedRates(market);
      const seat = rescueFare(fair);
      inOre.push(4 * seat / fair.ore.fuel_cold);
      inFood.push(4 * seat / fair.food_2.fuel_cold);
      for (let n = 4; n <= 200; n++) {
        const cargo = worth(rescueStores(n), fair);
        worst = Math.max(worst, cargo / (seat * n));
        cheapest = Math.min(cheapest, (seat - cargo / n) / worth(CHASSIS_COST, fair));
        tried++;
      }
    }
    expect(tried).toBe(95 * 197);
    expect(worst).toBeLessThan(0.04);
    expect(cheapest).toBeGreaterThan(2);
    expect(Math.min(...inOre)).toBeCloseTo(3.537, 3);
    expect(Math.max(...inOre)).toBeCloseTo(4.060, 3);
    expect(Math.min(...inFood)).toBeCloseTo(0.817, 3);
    expect(Math.max(...inFood)).toBeCloseTo(0.874, 3);
  });

  function afterCrossing(quotes: { low: FuelRates; high: FuelRates }[]) {
    // At departure let the buyer pay at the best rate for each good, without rounding.
    const best = ALL_RESOURCE_IDS.map(id => ({
      id, tons: Math.min(...quotes.map(({ low, high }) => rescueFare(low) / high[id].fuel_cold)),
    }));
    let worst = 0, leastChassis = Infinity, leastDays = Infinity;
    for (const { low, high } of quotes) {
      // No mix costs less than its cheapest ingredient per seat.
      const seat = Math.min(...best.map(g => g.tons * low[g.id].fuel_cold));
      for (let n = RESCUE.min; n <= RESCUE.max; n++) {
        const cargo = worth(rescueStores(n), high);
        const net = seat * n - cargo;
        worst = Math.max(worst, cargo / (seat * n));
        leastChassis = Math.min(leastChassis, net / (n * worth(CHASSIS_COST, high)));
        leastDays = Math.min(leastDays, net / cargo * RESCUE.supplyDays);
      }
    }
    return { worst, leastChassis, leastDays };
  }

  it('still costs over 100 days of rations after a free crossing and a change of prices', () => {
    const quotes = markets.map(m => balancedRates(m));
    const { worst, leastChassis, leastDays } = afterCrossing(quotes.map(m => ({ low: m, high: m })));
    expect(worst).toBeLessThan(0.0473);
    expect(leastChassis).toBeGreaterThan(1.84);
    expect(leastDays).toBeGreaterThan(100);
  });

  it('bounds every pair of censuses, even with the best rate for each good on both shores', () => {
    const base = POD_PRICE_BASE_T;
    // Keep the trimmed mean at 10. Only fuel and one other stock differ.
    // Ask the real proposal for the extreme rates in each one-tonne band.
    function edge(fuel: number, stock: number) {
      const reading = balancedRates(equal);
      const fuel_cold = 10 * (fuel / base) ** (1 / POD_PRICE_EXPONENT);
      for (const id of ALL_RESOURCE_IDS) {
        if (id === 'fuel_cold') continue;
        const census = { ...equal, fuel_cold, [id]: stock };
        const baskets = podPrices(census);
        expect(baskets.fuel_cold).toBe(fuel);
        expect(stock ? baskets[id] >= base * 2 : baskets[id] <= base / 2).toBe(true);
        reading[id] = balancedRates(census)[id];
      }
      return reading;
    }
    const bands = [];
    for (let floor = base / 2; floor < base * 2; floor++) {
      bands.push({ low: edge(floor, 1e8), high: edge(floor + 1, 0) });
    }
    const { worst, leastChassis, leastDays } = afterCrossing(bands);
    expect(worst).toBeLessThan(0.0588);
    expect(leastChassis).toBeGreaterThan(1.47);
    expect(leastDays).toBeGreaterThan(80);
  });
});
