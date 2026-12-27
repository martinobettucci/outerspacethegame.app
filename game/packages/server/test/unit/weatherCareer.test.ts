/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/ANIMATION.md §20 */
import { expect, it } from 'vitest';
import { BUILDINGS, GENERATOR_KEYS, planetTechAvailability, worldSky } from '@atg/shared';
import { POWER_CAREERS, weatherAddress } from '../../src/db/weatherProof.js';
import { STARTER_STOCK } from '../../src/gen/spawn.js';
import { skySeed } from '../../src/services/weather.js';

it('selects real starters with opposite light at the same local hour in an isolated career', () => {
  const atMs = Date.UTC(2027, 0, 2, 1, 23);
  const universe = 'isolated-proof';
  for (const [percent, minutes] of [[10, 144], [90, 1296]] as const) {
    const email = weatherAddress(universe, percent, atMs, 4);
    expect(email.endsWith('@atg.local')).toBe(true);
    const seed = skySeed(universe, universe + ':starter:' + email);
    const sky = worldSky({ id: 'public', seed, climate: 'temperate', artificial: false }, atMs, 4);
    expect(sky.daylight.sunMinutes).toBe(minutes);
    expect(sky.hour).toBeGreaterThanOrEqual(7);
    expect(sky.hour).toBeLessThan(8);
    expect(sky.sun.height > 0).toBe(percent === 90);
  }
});

it('the power career covers all three levels and a fresh hand within the opening grant alone', () => {
  const atMs = Date.UTC(2027, 0, 2, 1, 23), universe = 'isolated-proof';
  expect(POWER_CAREERS.map(c => c.level).sort()).toEqual([0, 1, 2, 3]);
  expect(POWER_CAREERS.filter(c => c.level > 0).map(c => c.percent)).toEqual(expect.arrayContaining([10, 90]));
  for (const { level, percent } of POWER_CAREERS) {
    const email = weatherAddress(universe, percent, atMs, 4);
    const seed = universe + ':starter:' + email;
    const available = planetTechAvailability(seed);
    const total = new Map<string, number>();
    for (const key of GENERATOR_KEYS) {
      expect(available.maxLevel.get(key)).toBeGreaterThanOrEqual(level);
      const { placementCost, levelUpCost } = BUILDINGS[key];
      for (const bill of [placementCost, ...levelUpCost].slice(0, level))
        for (const [good, n] of Object.entries(bill)) total.set(good, (total.get(good) ?? 0) + n);
    }
    for (const [good, n] of total)
      expect(STARTER_STOCK[good as keyof typeof STARTER_STOCK], good).toBeGreaterThanOrEqual(n);
  }
});
