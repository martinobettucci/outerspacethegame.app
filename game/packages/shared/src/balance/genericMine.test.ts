/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 */
import { describe, expect, it } from 'vitest';
import {
  BASIC_RESOURCES, BUILDINGS, GENERIC_MINE, computeRates, jobsOptimal, recommendedCrew,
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

describe('Round 84 · one level 3 team at a steady census', () => {
  it('replays the three prices and the lost days of Round 62 with the team counted', () => {
    expect([posts, crew, price, days]).toEqual([250, 175, 96, 3]);
    const daily = output(shift(crew));
    expect([dry(crew), trace(crew), daily, rich(crew)]).toEqual([0, 2, 24, 40]);
    for (const [payment, delay, fromDry, fromTrace, dayTen] of [
      [48, 1, 3, 3.27, 168], [price, days, 7, 7.64, 72], [192, 6, 14, 15.27, -96],
    ] as const) {
      expect(round(crossing(daily, dry(crew), payment, delay))).toBe(fromDry);
      expect(round(crossing(daily, trace(crew), payment, delay))).toBe(fromTrace);
      expect((10 - delay) * daily - payment).toBe(dayTen);
    }
    const each = daily / BASIC_RESOURCES.length;
    expect(crossing(output(shift(crew, recipe, 50)), 0)).toBe(11);
    expect(Object.values(cost).map(t => days + t / each)).toEqual([27, 15, 15]);
    expect(crossing(daily, rich(crew))).toBe(Infinity);
    expect([price + days * rich(crew), rich(crew) - daily, rich(crew) - each]).toEqual([216, 16, 38]);
  });

  it('compares the same crew at three seams and measures what still has to be imported', () => {
    const pair = [shift(crew, 'extract:ore'), shift(crew, 'extract:carbon')];
    expect(output(...pair, shift(crew, 'extract:silicon'))).toBe(80);
    expect(output(...pair, shift(crew, 'extract:gold'))).toBe(120);
    expect(output(...pair, shift(crew))).toBe(104);
    const each = output(shift(crew)) / BASIC_RESOURCES.length;
    expect((BASIC_RESOURCES.length - 3) * each).toBe(18);
    expect(20 - each).toBe(18);
    // Compare spending the crew elsewhere, including the unusually cheap single trace.
    expect(output(...pair, shift(0))).toBe(80);
    expect(output(pair[0]!, shift(0, 'extract:carbon'), shift(crew))).toBe(64);
    expect(trace(1)).toBe(2);
  });

  it('measures staffing on both sides of the peak, including the first returning hand', () => {
    const readings = Array.from({ length: 351 }, (_, hands) => {
      const rate = output(shift(hands));
      const fromDry = crossing(rate, dry(hands)), fromTrace = crossing(rate, trace(hands));
      expect(rate).toBeLessThanOrEqual(24);
      if (hands) expect(rate).toBeLessThan(rich(hands));
      return { hands, rate, fromDry, fromTrace };
    });
    expect(readings.filter(r => r.rate === 24).map(r => r.hands)).toEqual([crew]);
    for (const [hands, daily, dryDay, traceDay] of [
      [0, 0, Infinity, Infinity], [1, 3.32, 31.89, 80.10], [35, 6.67, 17.39, 24.83],
      [100, 16.62, 8.78, 9.98], [125, 20.38, 7.71, 8.55], [crew, 24, 7, 7.64],
      [200, 19.22, 8, 8.92], [250, 3.25, 32.56, 84.73], [350, 2.88, 36.33, 118.91],
    ] as const) {
      const r = readings[hands]!;
      expect([r.rate, r.fromDry, r.fromTrace].map(round)).toEqual([daily, dryDay, traceDay]);
    }
    const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);
    expect(readings.filter(r => r.fromDry <= 10).map(r => r.hands)).toEqual(range(83, 214));
    expect(readings.filter(r => r.fromTrace <= 10).map(r => r.hands)).toEqual(range(100, 207));
  });
});
