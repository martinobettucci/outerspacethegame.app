/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/BALANCE_LOG.md Round 94 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/BALANCE_LOG.md Round 94 */
import { describe, expect, it } from 'vitest';
import {
  BASE_STORAGE_ALLOWANCE_T, BASIC_RESOURCES, BUILDINGS, GENERIC_MINE, GROWTH_EFF_NEUTRAL, POP_BASE,
  computeRates, emptyResidents, gatherFlows, jobsOptimal, populationIndicators, recommendedCrew, stableSplit,
  type IndustryState,
} from '../index.js';

const { cost, hours, level, recipe } = GENERIC_MINE;
const posts = jobsOptimal('mine', level, 1000), crew = recommendedCrew(posts);
const days = hours / 24, price = Object.values(cost).reduce((sum, n) => sum + n, 0);
const shift = (workforce: number, product: string = recipe, runPct = 100): IndustryState => ({
  key: 'mine', level, recipe: product, workforce, runPct, buildingId: product,
  baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![level - 1]!,
});

// Count gross tonnes at constant census, with neither a price for a good nor a wage.
function output(...industries: IndustryState[]) {
  const result = computeRates({
    industries, population: 1000, storageCapT: 800, stocks: {}, planetMultiplier: 1,
    deposits: { silicon: 0, ore: 500, carbon: 500, gold: 500 },
  });
  return result.industries.reduce((sum, site) => sum + site.effBatchesPerDay, 0);
}
const rich = (hands: number) => output(shift(hands, 'extract:ore'));
const trace = (hands: number) => output(shift(hands, 'extract:lithium'));
const dry = (hands: number) => output(shift(hands, 'extract:silicon'));
function crossing(rate: number, prior: number, payment = price, delay = days) {
  return rate > prior ? delay + (payment + prior * delay) / (rate - prior) : Infinity;
}
const round = (n: number) => Math.round(n * 100) / 100;

describe('Rounds 62 and 84 · level 3 conversion at a steady census', () => {
  it('replays the three prices and the lost days of Round 62 with the original seam staffed', () => {
    expect([posts, crew, price, days]).toEqual([250, 175, 96, 3]);
    const daily = output(shift(0));
    expect([dry(crew), trace(crew), daily, rich(crew)]).toEqual([0, 2, 24, 40]);
    for (const [payment, delay, fromDry, fromTrace, dayTen] of [
      [48, 1, 3, 3.27, 168], [price, days, 7, 7.64, 72], [192, 6, 14, 15.27, -96],
    ] as const) {
      expect(round(crossing(daily, dry(crew), payment, delay))).toBe(fromDry);
      expect(round(crossing(daily, trace(crew), payment, delay))).toBe(fromTrace);
      expect((10 - delay) * daily - payment).toBe(dayTen);
    }
    const each = daily / BASIC_RESOURCES.length;
    expect(crossing(output(shift(0, recipe, 50)), 0)).toBe(11);
    expect(Object.values(cost).map(t => days + t / each)).toEqual([27, 15, 15]);
    expect(crossing(daily, rich(crew))).toBe(Infinity);
    expect([price + days * rich(crew), rich(crew) - daily, rich(crew) - each]).toEqual([216, 16, 38]);
  });

  it('compares three plots and measures what still has to be imported', () => {
    const pair = [shift(crew, 'extract:ore'), shift(crew, 'extract:carbon')];
    expect(output(...pair, shift(crew, 'extract:silicon'))).toBe(80);
    expect(output(...pair, shift(crew, 'extract:gold'))).toBe(120);
    expect(output(...pair, shift(0))).toBe(104);
    const each = output(shift(0)) / BASIC_RESOURCES.length;
    expect((BASIC_RESOURCES.length - 3) * each).toBe(18);
    expect(20 - each).toBe(18);
    expect(output(pair[0]!, shift(0, 'extract:carbon'), shift(0))).toBe(64);
    expect(trace(1)).toBe(2);
  });
});

// [TUNE] Same age mix, level and weather. Each world uses its own base census
// and storage. Measure the effect of this one job change, holding other jobs fixed.
describe('Round 94 · the Autonomous Generic Mine', () => {
  it.each([
    ['s', 175, 16.04, 1.64], ['m', 350, 5.35, 9.82], ['l', 350, 1.07, 49.09],
  ] as const)('compares a staffed seam, dry seam, generators and food on %s', (size, hands, points, need) => {
    const population = POP_BASE[size], storageCapT = BASE_STORAGE_ALLOWANCE_T[size];
    const pyramid = stableSplit(population), residents = { ...emptyResidents(), human: pyramid };
    expect(recommendedCrew(jobsOptimal('mine', level, population))).toBe(hands);
    const account = (line: IndustryState, toFarm = 0) => {
      const industries = [line];
      if (toFarm) industries.push({ ...shift(toFarm, 'food_2'), key: 'farm',
        baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![level - 1]! });
      const stocks = { water: 100 };
      const rates = computeRates({ industries, population, residents, storageCapT, stocks,
        planetMultiplier: 1, deposits: { silicon: 0, ore: 500 }, generation: {
          sky: { weather: 'clear', sunMinutes: 720, windSpeed: 1 },
          sites: [{ buildingId: 'sun', key: 'solar_field', level, stop: null },
            { buildingId: 'wind', key: 'wind_turbine', level, stop: null }],
        } });
      const stats = populationIndicators({ population, pyramid, residents, rates, stocks, hands: 1,
        workforce: pyramid.actives, shift: null, serviceRates: {}, clockDeadlines: {},
        chassisOrder: 0, chassisRecycle: 0, illness: 0, unempOverDays: 0, colonizedAtMs: null,
        buildings: industries.map(i => ({ ...i, status: 'active', key: i.key === 'farm' ? 'farm' : 'mine' })),
      });
      return { stats, rates, total: rates.industries[0]!.effBatchesPerDay };
    };
    const vein = account(shift(hands, 'extract:ore')), spent = account(shift(hands, 'extract:silicon'));
    const alone = account(shift(0)), fed = account(shift(0), hands);
    expect([vein.total, spent.total, alone.total, fed.total]).toEqual([40, 0, 24, 24]);
    expect(gatherFlows(alone.rates.flows).fuel_cells?.made.map(f => f.tPerDay)).toEqual([0.42, 0.42]);
    expect(alone.rates.depositRates).toEqual({});
    expect(vein.stats.employedActives).toBe(hands);
    expect(spent.stats.employedActives).toBe(hands);
    expect(alone.stats).toMatchObject({ employedActives: 0, onShift: 0, meanEfficiency: GROWTH_EFF_NEUTRAL });
    expect(account(shift(hands)).stats).toEqual(alone.stats);
    expect(round((alone.stats.unemploymentRate - spent.stats.unemploymentRate) * 100)).toBe(points);
    expect(fed.stats.unemploymentRate).toBe(spent.stats.unemploymentRate);
    expect(round(alone.rates.popNeeds.food)).toBe(need);
    expect(fed.rates.popNeeds).toEqual(spent.rates.popNeeds);
    expect(alone.rates.popConsumption.food).toBe(0);
    expect(fed.rates.popConsumption.food).toBeCloseTo(Math.min(2, fed.rates.popNeeds.food));
    expect(fed.rates.stockRates.carbon).toBeCloseTo(0);
    expect(fed.rates.stockRates.sulfur).toBeCloseTo(0);
    expect(fed.rates.stockRates.food_2! + fed.rates.popConsumption.food).toBeCloseTo(2);
  });
});
