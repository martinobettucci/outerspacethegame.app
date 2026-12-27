/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/ANIMATION.md §20 */
import { expect, it } from 'vitest';
import { worldSky } from '@atg/shared';
import { weatherAddress } from '../../src/db/weatherProof.js';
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
