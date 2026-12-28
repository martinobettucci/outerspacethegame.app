/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { expect, it } from 'vitest';
import { worldSky } from '@atg/shared';
import { soundAddress } from '../../src/db/soundWeather.js';
import { skySeed } from '../../src/sim/skyGeneration.js';

for (const speed of [1, 3600]) it('chooses the three skies before registration at ×' + speed, () => {
  const at = Date.UTC(2026, 11, 28, 12);
  for (const scene of ['day', 'dusk', 'storm'] as const) {
    const email = soundAddress('visit', scene, at, speed);
    const seed = skySeed('visit', 'visit:starter:' + email);
    for (let minute = 0; minute <= 30; minute++) {
      const sky = worldSky({ id: 'shore', climate: 'temperate', artificial: false, seed }, at + minute * 60000 / speed, speed);
      expect(sky.parts).toHaveLength(1);
      expect(sky.weather).toBe(scene === 'storm' ? 'thunderstorm' : 'clear');
      if (scene === 'day') expect(sky.sun.height).toBeGreaterThan(0.24);
      if (scene === 'storm') expect(sky.sun.height).toBeLessThan(-0.16);
      if (scene === 'dusk') {
        expect(sky.sun.x).toBeLessThan(0);
        expect(Math.abs(sky.sun.height - 0.04)).toBeLessThan(0.09);
      }
    }
  }
});
