/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/BALANCE_LOG.md Round 62 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/BALANCE_LOG.md Round 62 */
import { describe, expect, it } from 'vitest';
import {
  BASIC_RESOURCES, GENERIC_MINE, RECIPES, TRACE_MINING_T_PER_DAY, abandonReturns, advanceWorks, computeRates,
  firstMineShortfall, hasOreIncome, jobsOptimal, newWork, outlook, storageBrake,
  type IndustryState, type RatesInput,
} from './index.js';

const mine: IndustryState = {
  key: 'mine', level: 3, recipe: 'generic_mine', buildingId: 'ring',
  workforce: 175, runPct: 100, baseBatchesPerDay: 40,
};
const rates = (input: Partial<RatesInput> = {}, change: Partial<IndustryState> = {}) => computeRates({
  planetMultiplier: 1, population: 0, stocks: {}, storageCapT: 1000,
  deposits: { ore: 500, silicon: 0, crystal_hot: 700 }, industries: [{ ...mine, ...change }], ...input,
});
const made = (r: ReturnType<typeof rates>) => r.flows.filter(f => f.source.kind === 'building' && f.source.id === 'ring');

describe('one generic mine', () => {
  it('gives every basic good together, including dry, rich and absent seams, never crystal', () => {
    const r = rates();
    expect(made(r)).toHaveLength(12);
    expect(made(r).map(f => f.resource).sort()).toEqual([...BASIC_RESOURCES].sort());
    for (const f of made(r)) {
      expect(f.made).toBe(true);
      expect(f.tPerDay).toBe(2);
      expect(r.stockRates[f.resource]).toBe(2);
    }
    expect(r.depositRates).toEqual({});
    expect(r.industries[0]).toMatchObject({ effBatchesPerDay: 24, limiting: 'ok', workforceU: 0.7 });
    expect(RECIPES).not.toHaveProperty(mine.recipe);
  });

  it.each([0, 1, 25, 50, 100, 120])('uses only the run setting (%s) and pooled storage brake', runPct => {
    const r = rates({ planetMultiplier: 1.4, stocks: { ore: 600 }, pooledT: 250, team: { vess: 1, forged: 0 } },
      { workforce: 0, staffedDays: 99, runPct });
    const daily = TRACE_MINING_T_PER_DAY * Math.min(1, runPct / 100) * storageBrake(0.85);
    expect(made(r)).toHaveLength(12);
    for (const f of made(r)) expect(f.tPerDay).toBeCloseTo(daily, 12);
    expect(r.industries[0]!.effBatchesPerDay).toBeCloseTo(12 * daily, 12);
    expect(r.industries[0]!.limiting).toBe(runPct ? 'storage_brake' : 'paused');
    expect(r.depositRates).toEqual({});
  });

  it('has a trace floor, stops at capacity, on a sealed or artificial world and on invalid hosts', () => {
    expect(rates({ planetMultiplier: 0.5 }, { workforce: 0 }).industries[0]!.effBatchesPerDay).toBe(24);
    for (const r of [rates({ artificial: true }), rates({ planetMultiplier: 0 }), rates({ stocks: { ore: 1000 } }),
      rates({}, { level: 2 }), rates({}, { key: 'crystal_extractor' })]) {
      expect(made(r).some(f => f.tPerDay !== 0)).toBe(false);
      expect(r.depositRates).toEqual({});
    }
  });

  it('shares the stock with the real extractor and feeds a consumer immediately, conserving every good', () => {
    const ore = { ...mine, buildingId: 'shaft', recipe: 'extract:ore' };
    const plant = { ...mine, buildingId: 'mill', key: 'smelter', recipe: 'steel_l' };
    const r = rates({ industries: [mine, ore, plant] });
    expect(r.depositRates).toEqual({ ore: -40 });
    expect(r.stockRates.steel_l).toBeCloseTo(2);
    expect(r.stockRates.carbon).toBeCloseTo(0);
    expect(r.stockRates.ore).toBeCloseTo(38);
    for (const [resource, net] of Object.entries(r.stockRates)) {
      const accounted = r.flows.filter(f => f.resource === resource)
        .reduce((sum, f) => sum + (f.made ? 1 : -1) * f.tPerDay, 0);
      expect(accounted, resource).toBeCloseTo(net!, 10);
    }
  });

  it('recognises current and future ore without claiming the original deposit', () => {
    const world = { id: 'one', tiles: 2, buildings: [{ status: 'active', recipe: mine.recipe }],
      stock: { ore: { amount: 8 } }, deposits: [], tech: { unlocked: ['mine'] } };
    expect(hasOreIncome(world)).toBe(true);
    expect(firstMineShortfall(world, { oreT: 8 }, false)).toBeNull();
    expect(hasOreIncome({ buildings: [{ status: 'demolishing', recipe: mine.recipe }] })).toBe(false);
    const work = newWork({ ore: 48 }, 72000, 'paid');
    const pending = { ...world, worksStore: { queue: [work] }, buildings: [
      { status: 'constructing', recipe: 'extract:silicon', works: { kind: 'generic', id: work.id } },
    ] };
    expect(hasOreIncome(pending)).toBe(true);
    expect(firstMineShortfall(pending, { oreT: 1 }, false)).toMatchObject({ underWay: true, needsT: 48 });
  });
});

describe('Round 62', () => {
  it.each([1, 3600])('pays to the gram or waits, at clock speed %s', speed => {
    const day = 86_400_000 / speed;
    expect(GENERIC_MINE).toMatchObject({ recipe: mine.recipe, level: 3, limit: 1, hours: 72,
      cost: { ore: 48, carbon: 24, silicon: 24 } });
    const { cost, hours } = GENERIC_MINE;
    const days = hours / 24, work = newWork(cost, days * day, 'mine');
    const stock = { stock: cost, base: {}, kept: {} };
    const midway = advanceWorks([work], stock, days * day / 2, day);
    expect(midway.stock).toEqual({ ore: 24, carbon: 12, silicon: 12 });
    expect(abandonReturns(midway.works[0]!)).toEqual({ ore: 12, carbon: 6, silicon: 6 });
    expect(advanceWorks([work], stock, days * day, day).stock).toEqual({ ore: 0, carbon: 0, silicon: 0 });
    expect(outlook([work], { ...stock, stock: {} }, day).get('mine')!.endMs).toBeNull();
    for (const silicon of [0, 12, 24]) {
      const preview = outlook([work], { ...stock, stock: { ...cost, silicon }, base: { silicon: 2 } }, day);
      expect(preview.get('mine')!.endMs).toBe(day * Math.max(days, (cost.silicon - silicon) / 2));
    }
    const daily = rates().industries[0]!.effBatchesPerDay;
    expect(jobsOptimal('mine', GENERIC_MINE.level, 1000)).toBe(250);
    expect(days + Object.values(cost).reduce((sum, n) => sum + n, 0) / daily).toBe(7);
    expect(days + Math.max(...Object.values(cost)) / TRACE_MINING_T_PER_DAY).toBe(27);
    expect(daily).toBeLessThan(40);
  });
});
