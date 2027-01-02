/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.98 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from './buildings.js';
import { farmLineLimit, farmLines, shareBatches, type FarmLine } from './farmLines.js';
import { FOODS, type FoodId } from './meals.js';
import { jobsOptimal } from './popv2.js';
import { computeRates, type RatesInput } from './production.js';
import type { ResourceBundle } from './resources.js';
import { SeededStream } from './rng.js';

const on = (recipe: FoodId, extra: Partial<FarmLine> = {}): FarmLine => ({ recipe, on: true, ...extra });

describe('the lines of a farm', () => {
  const farm = { key: 'farm', level: 1, recipe: 'food_2' };
  it('reads a farm without stored lines as one line on its food', () => {
    expect(farmLines(farm)).toEqual([on('food_2')]);
    expect(farmLines({ ...farm, level: 3, lines: null })).toEqual([on('food_2')]);
    expect(farmLines({ ...farm, key: 'lab', recipe: 'med_1' })).toBeNull();
    expect(farmLines({ ...farm, recipe: null })).toBeNull();
  });
  it('never runs more lines than its level, nor the same food twice', () => {
    const three = [on('food_2'), on('food_1'), on('food_3')];
    expect([1, 2, 3].map((level) => farmLines({ ...farm, level, lines: three })!.length)).toEqual([1, 2, 3]);
    expect(farmLines({ ...farm, level: 3, lines: [on('food_2'), on('food_2'), on('food_3')] })).toEqual([on('food_2'), on('food_3')]);
    expect([0, 1, 2, 3, 9].map(farmLineLimit)).toEqual([1, 1, 2, 3, 3]);
  });
});

describe('the share of each line', () => {
  const needs = FOODS.map((_, i) => ({ carbon: 1, water: 1, [(['phosphor', 'sulfur', 'silicon'] as const)[i]!]: 1 }));
  it('is equal while nothing is missing', () => {
    expect(shareBatches(30, needs, {})).toEqual({ batches: [10, 10, 10], lacks: [null, null, null] });
    expect(shareBatches(20, needs.slice(0, 2), {}).batches).toEqual([10, 10]);
  });
  it('gives the share of a starved line to the others in equal parts', () => {
    expect(shareBatches(30, needs, { phosphor: 0 })).toEqual({ batches: [0, 15, 15], lacks: ['phosphor', null, null] });
    expect(shareBatches(30, needs, { phosphor: 4 })).toEqual({ batches: [4, 13, 13], lacks: ['phosphor', null, null] });
    expect(shareBatches(30, needs, { phosphor: 0, silicon: 0 }).batches).toEqual([0, 30, 0]);
  });
  it('splits a resource that all of them need, and stops when nothing is left', () => {
    expect(shareBatches(30, needs, { water: 12 })).toEqual({ batches: [4, 4, 4], lacks: ['water', 'water', 'water'] });
    expect(shareBatches(30, needs, { carbon: 6, phosphor: 1 })).toEqual({ batches: [1, 2.5, 2.5], lacks: ['phosphor', 'carbon', 'carbon'] });
    expect(shareBatches(30, needs, { water: 0 }).batches).toEqual([0, 0, 0]);
    expect(shareBatches(0, needs, {}).batches).toEqual([0, 0, 0]);
  });
});

describe('a farm at work', () => {
  const workforce = Math.round(jobsOptimal('farm', 1, 0) * 0.7);
  const site = (level: 1 | 2 | 3, lines: FarmLine[], over: Partial<RatesInput['industries'][number]> = {}) => ({
    buildingId: 'farm', key: 'farm', level, recipe: lines[0]!.recipe, lines, workforce: Math.round(jobsOptimal('farm', level, 0) * 0.7),
    baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![level - 1]!, runPct: 100, ...over,
  });
  const all = { carbon: 50, water: 50, phosphor: 50, sulfur: 50, silicon: 50 };
  const run = (stocks: ResourceBundle, industries: RatesInput['industries'], over: Partial<RatesInput> = {}) =>
    computeRates({ planetMultiplier: 1, population: 0, storageCapT: 100_000, stocks, deposits: {}, industries, ...over });
  const mine = (resource: string, tonnes: number) => ({ buildingId: 'mine-' + resource, key: 'mine', level: 1 as const,
    recipe: 'extract:' + resource, workforce: Math.round(jobsOptimal('mine', 1, 0) * 0.7), baseBatchesPerDay: tonnes, runPct: 100 });

  it('keeps the rate of a farm that has one food', () => {
    const plain = { ...site(1, [on('food_1')]), workforce, lines: undefined };
    const rates = run(all, [plain]);
    expect(rates.stockRates.food_1).toBeCloseTo(10, 6);
    expect(rates.stockRates.phosphor).toBeCloseTo(-10, 6);
    expect(rates.industries[0]).toMatchObject({ limiting: 'ok', lines: [{ recipe: 'food_1', limiting: 'ok' }] });
  });
  it('makes two foods at ten batches each, and three at a third of forty', () => {
    const two = run(all, [site(2, [on('food_1'), on('food_2')])]).stockRates;
    expect(two.food_1).toBeCloseTo(10, 6);
    expect(two.food_2).toBeCloseTo(10, 6);
    expect(two.water).toBeCloseTo(-20, 6);
    const three = run(all, [site(3, FOODS.map((food) => on(food)))]).stockRates;
    for (const food of FOODS) expect(three[food]).toBeCloseTo(40 / 3, 6);
    expect(three.silicon).toBeCloseTo(-40 / 3, 6);
  });
  it('writes one line of the day for each good of the farm, whatever the number of its foods', () => {
    const { flows, stockRates } = run(all, [site(2, [on('food_1'), on('food_2')])]);
    const written = flows.filter((flow) => flow.source.kind === 'building').map((flow) => `${flow.made}:${flow.resource}`);
    expect(new Set(written).size).toBe(written.length);
    expect(flows.find((flow) => !flow.made && flow.resource === 'carbon')!.tPerDay).toBeCloseTo(-stockRates.carbon!);
  });

  it('says what share of its recipe a farm takes when its Vess save', () => {
    const farm = site(2, [on('food_1'), on('food_2')]);
    const plain = run(all, [farm]), spared = run(all, [farm], { team: { forged: 0, vess: 1 } });
    expect(plain.industries[0]!.inputShare).toBeUndefined();
    const { inputShare, lines } = spared.industries[0]!;
    expect(inputShare).toBeLessThan(1);
    expect(-spared.stockRates.phosphor!).toBeCloseTo(lines![0]!.effBatchesPerDay * inputShare!, 6);
    expect(-spared.stockRates.sulfur!).toBeCloseTo(lines![1]!.effBatchesPerDay * inputShare!, 6);
  });

  it('gives the share of a starved line away at once, and takes it back with the resource', () => {
    const farm = site(2, [on('food_1'), on('food_2')]);
    const dry = run({ ...all, phosphor: 0 }, [farm]);
    expect(dry.stockRates.food_1 ?? 0).toBe(0);
    expect(dry.stockRates.food_2).toBeCloseTo(20, 6);
    expect(dry.industries[0]).toMatchObject({ limiting: 'ok',
      lines: [{ limiting: 'input:phosphor', effBatchesPerDay: 0 }, { limiting: 'ok', effBatchesPerDay: expect.closeTo(20, 6) }] });
    expect(run(all, [farm]).stockRates.food_1).toBeCloseTo(10, 6);
  });
  it('uses exactly what arrives, so that the store neither fills nor empties', () => {
    const rates = run({ carbon: 50, water: 50 }, [mine('phosphor', 3), mine('sulfur', 8), site(2, [on('food_1'), on('food_2')])],
      { deposits: { phosphor: 1e6, sulfur: 1e6 } });
    expect(rates.stockRates.food_1).toBeCloseTo(3, 5);
    expect(rates.stockRates.food_2).toBeCloseTo(8, 5);
    expect(rates.stockRates.phosphor).toBeCloseTo(0, 5);
    expect(rates.stockRates.sulfur).toBeCloseTo(0, 5);
  });
  it('never takes more than what arrives, whatever the arrivals and the other users', () => {
    const rng = new SeededStream('o5-27', 'lines');
    for (let i = 0; i < 300; i++) {
      const dry = (['phosphor', 'sulfur', 'silicon', 'carbon', 'water'] as const).filter(() => rng.float() < 0.5);
      const stocks = { ...all, ...Object.fromEntries(dry.map((r) => [r, 0])) };
      const mines = dry.map((r) => mine(r, rng.uniform(0, 30)));
      const lab = { buildingId: 'lab', key: 'lab', level: 1 as const, recipe: 'med_2', baseBatchesPerDay: 10, runPct: 100,
        workforce: Math.round(jobsOptimal('lab', 1, 0) * 0.7) };
      const lines = FOODS.map((food) => on(food, { on: rng.float() < 0.8 }));
      const rates = run(stocks, [...mines, lab, site(3, lines)], { deposits: Object.fromEntries(dry.map((r) => [r, 1e6])) });
      for (const r of dry) expect(rates.stockRates[r] ?? 0).toBeGreaterThan(-1e-4);
      const farm = rates.industries.find((row) => row.buildingId === 'farm')!;
      expect(farm.effBatchesPerDay).toBeLessThanOrEqual(40 + 1e-6);
      expect(farm.effBatchesPerDay).toBeCloseTo(farm.lines!.reduce((sum, line) => sum + line.effBatchesPerDay, 0), 9);
      // The past does not count: the same state gives the same rates.
      expect(run(stocks, [...mines, lab, site(3, lines)], { deposits: Object.fromEntries(dry.map((r) => [r, 1e6])) })).toEqual(rates);
    }
  });
  it('leaves a stopped line and a line in refit out of the share', () => {
    const rates = run(all, [site(3, [on('food_1', { on: false }), on('food_2'), on('food_3', { readyAt: '2026-12-27T00:00:00Z' })])]);
    expect(rates.stockRates.food_2).toBeCloseTo(40, 6);
    expect(rates.industries[0]!.lines!.map((line) => line.limiting)).toEqual(['stopped', 'ok', 'retooling']);
    expect(run(all, [site(1, [on('food_1', { on: false })])]).industries[0]).toMatchObject({ limiting: 'stopped', effBatchesPerDay: 0 });
  });
  it('names what a paused line would lack', () => {
    const [row] = run({ carbon: 9, water: 9, sulfur: 9 }, [site(2, [on('food_1'), on('food_2')], { runPct: 0 })]).industries;
    expect(row!.lines!.map((line) => line.limiting)).toEqual(['input:phosphor', 'paused']);
  });
  it('feeds the Vess what a farm can grow from the silicon arriving today', () => {
    const vess = { children: 0, actives: 1000, seniors: 0 }, none = { children: 0, actives: 0, seniors: 0 };
    const world = { population: 1000, residents: { human: none, forged: none, vess }, deposits: { silicon: 1e6 } };
    const rates = run({ carbon: 50, water: 50 }, [mine('silicon', 0.5), site(1, [on('food_3')])], world);
    expect(rates.stockRates.silicon).toBeCloseTo(0, 5);
    expect(rates.eaten.vess.food_3).toBeCloseTo(rates.industries.find((r) => r.buildingId === 'farm')!.effBatchesPerDay, 5);
  });
});
