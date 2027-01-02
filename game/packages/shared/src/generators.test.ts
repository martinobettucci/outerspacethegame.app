/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§5, 6.1–6.3 | docs/DESIGN_SYSTEM_APP.md §14.129 */
import { describe, it, expect } from 'vitest';
import { BUILDINGS } from './buildings.js';
import { levelChanges } from './levels.js';
import { jobsOptimal } from './popv2.js';
import { computeRates, type RatesInput } from './production.js';
import { recipesForBuilding } from './recipes.js';
import { isService } from './serviceCrew.js';
import { GENERATOR_CELLS, GENERATOR_KEYS, powerReading, powerSummary } from './skyPower.js';
import { gatherFlows } from './resourceLedger.js';
import { STARTER_PRE_UNLOCKED, planetTechAvailability } from './techtree.js';
import { purposeOf } from './vocabulary/purposes.js';

const sky = { weather: 'cloudy', sunMinutes: 144, windSpeed: .6 } as const;
const sites = GENERATOR_KEYS.map((key) => ({ key, level: 2 as const, buildingId: key, stop: null }));
const world: RatesInput = {
  population: 350, planetMultiplier: .5, storageCapT: 800, stocks: {}, deposits: {}, industries: [],
  generation: { sites, sky },
};

describe('Two single-plot buildings without a crew', () => {
  it.each(GENERATOR_KEYS)('%s belongs to basic knowledge and costs only starter minerals', (key) => {
    const def = BUILDINGS[key];
    expect(def).toMatchObject({ usesTile: true, maxInstances: 1, tier: 0, politics: null });
    expect(STARTER_PRE_UNLOCKED).toContain(key);
    expect(planetTechAvailability('starter').maxLevel.get(key)).toBe(3);
    const price = (k: number) => key === 'solar_field' ? { ore: 4 * k, silicon: 2 * k } : { ore: 3 * k, carbon: k };
    expect([def.unlockCost, def.placementCost, ...def.levelUpCost]).toEqual([2, 1, 3, 6].map(price));
    expect(isService(key)).toBe(false);
    expect(recipesForBuilding(key)).toEqual([]);
    expect(jobsOptimal(key, 3, 100000)).toBe(0);
    for (const from of [1, 2] as const) {
      const reading = levelChanges(key, from, { population: 350, tiles: 4 });
      expect(reading.needsStaff).toBe(false);
      expect(reading.rows).toContainEqual({ id: 'peakCells', from: { kind: 'count', n: GENERATOR_CELLS[from - 1] },
        to: { kind: 'count', n: GENERATOR_CELLS[from] } });
    }
    for (const lang of ['en', 'fr'] as const) expect(purposeOf('building', key, lang)).toMatch(/cells|piles/);
  });
  it('posts the actual rates separately with neither a recipe nor a governor multiplier', () => {
    const result = computeRates(world);
    expect(result.stockRates.fuel_cells).toBeCloseTo(.35 * (.7 * .4 + .6));
    expect(result.industries).toEqual([]);
    const lines = gatherFlows(result.flows).fuel_cells!;
    expect(lines.made).toHaveLength(2);
    for (const key of GENERATOR_KEYS) {
      const reading = powerReading(key, 2, [{ ...sky, fromMinute: 0, toMinute: 1440 }]);
      const line = lines.made.find((l) => l.source.kind === 'building' && l.source.id === key);
      expect(line?.tPerDay).toBe(reading.now);
      expect(reading.average).toBeCloseTo(reading.now);
      expect(reading.units).toBeCloseTo(reading.average / .2);
    }
  });
  it('retains the stopped line at zero on a full, sealed or deserted world', () => {
    for (const values of [{ stocks: { ore: 800 } }, { planetMultiplier: 0 },
      { generation: { sky, sites: sites.map((s) => ({ ...s, stop: 'sealed' as const })) } }]) {
      const { flows, stockRates } = computeRates({ ...world, ...values });
      expect(stockRates.fuel_cells).toBe(0);
      expect(gatherFlows(flows).fuel_cells?.made.map((line) => line.tPerDay)).toEqual([0, 0]);
    }
  });
});

it('gives the owner an average and comparison without copying tomorrow’s bulletin onto the card', () => {
  const day = [
    { ...sky, fromMinute: 0, toMinute: 150 },
    { ...sky, weather: 'thunderstorm' as const, windSpeed: .91, fromMinute: 150, toMinute: 1440 },
  ];
  const hand = powerSummary({ day, sites: [], placementStop: null });
  expect(JSON.stringify(hand)).not.toMatch(/sunMinutes|fromMinute|toMinute|thunderstorm|spells/);
  const detail = powerSummary({ day, sites, placementStop: null });
  for (const site of detail.sites) {
    expect(hand.preview[site.key]).toEqual(powerReading(site.key, 1, day));
    expect(site.reading).toEqual(powerReading(site.key, 2, day));
    expect(site.next).toEqual(powerReading(site.key, 3, day));
  }
  expect(JSON.stringify(detail)).not.toMatch(/fromMinute|toMinute|thunderstorm|spells/);
});
