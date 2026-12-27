/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 | docs/DAT.md §14.146 */
import { describe, expect, it } from 'vitest';
import { SKY_DAY, observedSky, worldSky } from './worldSky.js';
import { averagePower, powerDay, solarOutput, turbineOutput } from './skyPower.js';

const noon = { weather: 'clear', sunMinutes: 360, windSpeed: 0.1 } as const;
describe('Cells from the weather of a world', () => {
  it('uses the length of the day even at night and the four sky factors', () => {
    expect(solarOutput(1, noon)).toBe(0.25);
    expect(solarOutput(1, { ...noon, sunMinutes: 144 })).toBeCloseTo(0.1);
    expect(solarOutput(1, { ...noon, sunMinutes: 1296 })).toBe(0.25);
    for (const [weather, share] of [['heat_haze', 1], ['none', 1], ['cloudy', .7], ['rain', .4], ['blizzard', .15]] as const)
      expect(solarOutput(2, { ...noon, weather })).toBeCloseTo(.35 * share);
  });
  it('uses wind, including at night, without generating on an airless or shut site', () => {
    expect(turbineOutput(1, noon)).toBeCloseTo(.025);
    expect(turbineOutput(2, { ...noon, sunMinutes: 144, windSpeed: 1 })).toBe(.35);
    expect(turbineOutput(2, { ...noon, weather: 'none' })).toBe(0);
    for (const stop of ['sealed', 'stopped', 'storage_full'] as const) {
      expect(solarOutput(1, noon, stop)).toBe(0);
      expect(turbineOutput(2, noon, stop)).toBe(0);
    }
  });
  it('weights the clipped ends and every wind change without revealing them in a public picture', () => {
    const world = { seed: 'round-59-private', id: 'public', climate: 'cold', artificial: false } as const;
    for (const speed of [1, 3600]) {
      const now = Date.UTC(2027, 0, 1, 3, 5);
      const periods = powerDay(world, now, speed);
      expect(periods[0]!.fromMinute).toBe(0);
      expect(periods.at(-1)!.toMinute).toBe(SKY_DAY.minutes);
      let total = 0, last = 0;
      for (const p of periods) {
        expect(p.fromMinute).toBe(last);
        const mid = now + (p.fromMinute + p.toMinute) * 30_000 / speed;
        const sky = worldSky(world, mid, speed);
        expect(p.weather).toBe(sky.weather);
        expect(p.windSpeed).toBe(sky.spellWind);
        expect(observedSky(sky)).not.toHaveProperty('spellEndsAt');
        total += (p.toMinute - p.fromMinute) * p.windSpeed * .25;
        last = p.toMinute;
      }
      expect(averagePower('wind_turbine', 1, periods)).toBeCloseTo(total / SKY_DAY.minutes, 12);
      expect(JSON.stringify(periods)).not.toContain(world.seed);
    }
  });
});
