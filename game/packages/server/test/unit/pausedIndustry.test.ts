/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_GUIDE.md §3.3/§3.4 | docs/DESIGN_SYSTEM_APP.md §14.129 */
import { describe, expect, it } from 'vitest';
import { computeRates, type IndustryState, type RatesInput } from '../../src/sim/production.js';

const world = (over: Partial<RatesInput> = {}): RatesInput => ({
  planetMultiplier: 1, population: 0, storageCapT: 1_000, stocks: {}, deposits: {}, industries: [], ...over,
});
const mine = (runPct: number, workforce = 35): IndustryState => ({
  buildingId: 'mine', key: 'mine', level: 1, recipe: 'extract:ore', baseBatchesPerDay: 10, workforce, runPct,
});
const furnace = (runPct: number): IndustryState => ({
  buildingId: 'furnace', key: 'smelter', level: 1, recipe: 'steel_l', baseBatchesPerDay: 10, workforce: 35, runPct,
});
const reason = (input: RatesInput, id: string) => computeRates(input).industries.find((i) => i.buildingId === id)!.limiting;
const deposits = { ore: 5_000 };

describe('what a building at 0% says', () => {
  it('says it is paused and makes nothing', () => {
    const r = computeRates(world({ deposits, industries: [mine(0)] }));
    expect(r.industries[0]).toMatchObject({ limiting: 'paused', effBatchesPerDay: 0 });
    expect(r.stockRates.ore ?? 0).toBe(0);
    expect(r.depositRates.ore ?? 0).toBeCloseTo(0, 9);
  });

  it('is paused rather than short of staff or slowed by the store, which would not stop it', () => {
    expect(reason(world({ deposits, industries: [mine(0, 2)] }), 'mine')).toBe('paused');
    expect(reason(world({ deposits, stocks: { water: 900 }, industries: [mine(0)] }), 'mine')).toBe('paused');
  });

  it('names a stop that would remain after resuming', () => {
    expect(reason(world({ deposits: { ore: 0 }, industries: [mine(0)] }), 'mine')).toBe('deposit_dry');
    expect(reason(world({ deposits, stocks: { water: 1_000 }, industries: [mine(0)] }), 'mine')).toBe('storage_full');
    expect(reason(world({ industries: [furnace(0)] }), 'furnace')).toMatch(/^input:/);
  });

  it('is only paused when its ingredients are in store or still arrive', () => {
    expect(reason(world({ stocks: { ore: 100, fuel_h2: 100, carbon: 100 }, industries: [furnace(0)] }), 'furnace')).toBe('paused');
    expect(reason(world({ deposits, stocks: { fuel_h2: 100, carbon: 100 }, industries: [mine(100), furnace(0)] }), 'furnace')).toBe('paused');
  });

  it('leaves a building that runs, however slowly, as it was', () => {
    expect(reason(world({ deposits, industries: [mine(5)] }), 'mine')).toBe('ok');
  });
});
