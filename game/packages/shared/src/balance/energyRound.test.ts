/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/BALANCE_LOG.md Round 59 */
import { beforeAll, describe, expect, it } from 'vitest';
import { UNIT_UPKEEP_CELLS_PER_DAY } from '../units.js';
import { powerDay, averagePower } from '../skyPower.js';
import { daylight } from '../worldSky.js';
import { energyRound } from './energyRound.js';

describe('Round 59 • thirty days of sun and wind', () => {
  let round: ReturnType<typeof energyRound>;
  beforeAll(() => { round = energyRound(); }, 120_000);

  it('keeps a little over one unit at first, two to three at the top on average, never four', () => {
    const { full, upkeep } = round;
    expect(full[0].worlds).toBe(1200);
    expect(full[0].pair.mean).toBeGreaterThan(upkeep[0]);
    expect(full[0].pair.mean).toBeLessThan(upkeep[1]);
    expect(full[2].pair.mean).toBeGreaterThanOrEqual(upkeep[1]);
    expect(full[2].pair.bestWorld).toBeLessThanOrEqual(upkeep[2]);
    for (const { levels } of round.bands) for (const { pair } of levels)
      expect(pair.bestWorld).toBeLessThanOrEqual(upkeep[2]);
  });

  it('keeps both together near one percent of a working first refinery, even below trace tonnage', () => {
    const { full, refinery, trace } = round;
    expect(refinery).toBe(40);
    expect(trace).toBe(2);
    expect(full[2].pair.mean / refinery).toBeGreaterThan(0.008);
    expect(full[2].pair.mean / refinery).toBeLessThan(0.015);
    expect(full[2].pair.bestWorld).toBeLessThan(trace);
  });

  it('samples each climate at the shortest day, the threshold and the longest day', () => {
    expect(round.bands).toHaveLength(12);
    for (const row of round.bands) {
      expect(row.levels).toHaveLength(3);
      for (const { solar, wind, pair } of row.levels) {
        expect(solar.low).toBeGreaterThan(0);
        expect(wind.low).toBeGreaterThan(0);
        expect(pair.low).toBeLessThan(pair.mean);
        expect(pair.mean).toBeCloseTo(solar.mean + wind.mean, 10);
      }
      if (row.percent === 10) expect(row.levels[2].solar.mean).toBeLessThan(0.18);
    }
  });
});

// Independent validation, including a sample restricted to windy worlds.
// Take the most productive seed in each climate without running two more
// full surveys on every edit. Reproduce the search with "energy check".
it.each([
  ['check-59', 'temperate', 1056], ['check-59', 'cold', 1616],
  ['check-59', 'hot', 3254], ['check-59', 'poison', 1795],
  ['wind-59', 'temperate', 6790], ['wind-59', 'cold', 15508],
  ['wind-59', 'hot', 10450], ['wind-59', 'poison', 15725],
] as const)('keeps the best %s/%s/%i below the upkeep of three', (sample, climate, n) => {
  const seed = [sample, climate, n].join('/');
  expect(daylight(seed).sunMinutes).toBeGreaterThanOrEqual(360);
  const world = { seed, climate, id: seed, artificial: false };
  let fuel = 0;
  for (let d = 1; d <= 30; d++) {
    const day = powerDay(world, Date.UTC(2027, sample === 'check-59' ? 2 : 4, d), 1);
    fuel += averagePower('solar_field', 3, day) + averagePower('wind_turbine', 3, day);
  }
  expect(fuel / 30).toBeLessThanOrEqual(3 * UNIT_UPKEEP_CELLS_PER_DAY);
});
