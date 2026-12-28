/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/BALANCE_LOG.md Round 62 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/BALANCE_LOG.md Round 62 */
import { describe, expect, it } from 'vitest';
import {
  BASIC_RESOURCES, GENERIC_MINE, RECIPES, TRACE_MINING_T_PER_DAY, abandonReturns, advanceWorks, computeRates,
  draftShift, efficiency, emptyResidents, firstMineShortfall, gatherFlows, hasOreIncome, jobsOptimal,
  newWork, outlook, settleShift, storageBrake, type ShiftInput,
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

  it.each([0, 0.001, 1, 70, 87.5, 125, 175, 200, 250, 350])('follows a worked level 3 seam with %s present', workforce => {
    const normal = rates({}, { workforce, recipe: 'extract:ore' }).industries[0]!;
    const basket = rates({}, { workforce });
    const output = basket.industries[0]!;
    expect(output.workforceU).toBe(workforce / 250);
    expect(output.limiting).toBe(normal.limiting);
    expect(output.effBatchesPerDay).toBeCloseTo(normal.effBatchesPerDay * 24 / 40, 12);
    expect(output.effBatchesPerDay).toBeLessThanOrEqual(24);
    const ledger = gatherFlows(basket.flows);
    for (const resource of BASIC_RESOURCES) {
      expect(ledger[resource]?.made[0]?.tPerDay).toBeCloseTo(workforce ? 2 * efficiency(workforce / 250) : 0, 12);
    }
    expect(basket.depositRates).toEqual({});
    expect(rates({}, { workforce, recipe: 'extract:gold' }).industries[0]!.effBatchesPerDay).toBe(workforce ? 2 : 0);
  });

  it('keeps the empty roster and the idle post distinct from the example of a staffed team', () => {
    const residents = emptyResidents();
    residents.human.actives = 8000;
    const shift: ShiftInput = {
      posts: [{ ...mine, workforce: 350 }], services: [], repairs: [], assigned: 350, actives: 8000,
      attending: 0, storageBaseT: 1000, depotBonusT: 0,
      world: { population: 8000, residents, planetMultiplier: 1, stocks: {}, deposits: {} },
    };
    const roster = (workforce: number) => draftShift(shift, { buildingId: 'ring', workforce, runPct: 100 });
    const actual = (input: ShiftInput) => settleShift(input).rates.industries[0]!;
    expect(actual(shift)).toMatchObject({ workforceU: 0.7, effBatchesPerDay: 24 });
    expect(actual({ ...shift, attending: 175 })).toEqual(actual(roster(175)));
    expect(actual({ ...shift, actives: 175 })).toEqual(actual(roster(175)));
    const empty = { workforceU: 0, limiting: 'no_team', effBatchesPerDay: 0 };
    expect(actual({ ...shift, attending: 350 })).toMatchObject(empty);
    expect(actual({ ...shift, actives: 0 })).toMatchObject(empty);
    expect(actual(roster(0))).toMatchObject(empty);
    const held = { ...shift, posts: [] };
    expect(actual(draftShift(held, { buildingId: 'ring', workforce: 0, runPct: 100 }, shift.posts[0]))).toMatchObject(empty);
    expect(actual(shift).effBatchesPerDay).toBe(24);
  });

  it('keeps the posted Forged on standby until cells actually arrive', () => {
    const residents = emptyResidents();
    residents.forged.actives = 175;
    const shift: ShiftInput = {
      posts: [mine], services: [], repairs: [], assigned: 175, actives: 175,
      attending: 0, storageBaseT: 1000, depotBonusT: 0,
      world: { population: 175, residents, planetMultiplier: 1, stocks: { water: 10, silicon: 10 }, deposits: {} },
    };
    expect(settleShift(shift).rates.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    shift.world.stocks.fuel_cells = 1;
    expect(settleShift(shift).rates.industries[0]).toMatchObject({ limiting: 'ok', effBatchesPerDay: 24 });
  });

  it('gives no free inputs to another factory and leaves both sky generators running', () => {
    const mill = { ...mine, buildingId: 'mill', key: 'smelter', recipe: 'steel_l' };
    const r = rates({ industries: [{ ...mine, workforce: 0 }, mill], generation: {
      sky: { weather: 'clear', sunMinutes: 720, windSpeed: 1 },
      sites: [{ buildingId: 'sun', level: 1, key: 'solar_field', stop: null },
        { buildingId: 'wind', level: 1, key: 'wind_turbine', stop: null }],
    } });
    expect(r.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    expect(r.industries[1]?.effBatchesPerDay).toBe(0);
    expect(made(r)).toHaveLength(BASIC_RESOURCES.length);
    expect(made(r).every(f => f.tPerDay === 0)).toBe(true);
    expect(gatherFlows(r.flows).fuel_cells?.made.map(f => f.tPerDay)).toEqual([0.25, 0.25]);
    for (const runPct of [0, 100]) {
      const idle = rates({ stocks: { ore: 1000 } }, { workforce: 0, runPct, postBonus: 0.12 });
      expect(idle.industries[0]?.limiting).toBe('no_team');
    }
  });

  it.each([0, 1, 25, 50, 100, 120])('applies run (%s) and pooled storage once, with no bonuses', runPct => {
    const r = rates({ planetMultiplier: 1.4, stocks: { ore: 600 }, pooledT: 250, team: { vess: 1, forged: 0 } },
      { workforce: 125, staffedDays: 99, postBonus: 0.25, runPct });
    const daily = TRACE_MINING_T_PER_DAY * efficiency(0.5) * Math.min(1, runPct / 100) * storageBrake(0.85);
    expect(made(r)).toHaveLength(12);
    for (const f of made(r)) expect(f.tPerDay).toBeCloseTo(daily, 12);
    expect(r.industries[0]!.effBatchesPerDay).toBeCloseTo(12 * daily, 12);
    expect(r.industries[0]!.limiting).toBe(runPct ? 'storage_brake' : 'paused');
    expect(r.depositRates).toEqual({});
  });

  it('caps a staffed shift at the trace rate, stops at capacity, on a sealed or artificial world and on invalid hosts', () => {
    expect(rates({ planetMultiplier: 0.5 }).industries[0]!.effBatchesPerDay).toBe(24);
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

describe('Rounds 62 and 84', () => {
  it.each([1, 3600])('pays to the gram or waits, at clock speed %s', speed => {
    const day = 86_400_000 / speed;
    expect(GENERIC_MINE).toMatchObject({ recipe: mine.recipe, level: 3, limit: 1, hours: 72,
      cost: { ore: 48, carbon: 24, silicon: 24 } });
    const { cost, hours } = GENERIC_MINE;
    const days = hours / 24, work = newWork(cost, days * day, 'mine');
    const stock = { stock: cost, base: {}, kept: {} };
    expect(advanceWorks([work], stock, day, day).stock).toEqual({ ore: 32, carbon: 16, silicon: 16 });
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
