/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { describe, expect, it } from 'vitest';
import { planetTechAvailability, powerReasons, powerSky, worldSky } from '@atg/shared';
import { skySource } from '../../src/sim/skyGeneration.js';
import { selectSolarWorlds } from '../../src/db/solarRoomWorlds.js';

describe('the skies of the filmed solar fields', () => {
  for (const [epoch, universe] of [[0, 'copper'], [1_798_790_400_000, 'brass']] as const) {
    it('keeps eight distinct fields through the visit at ' + epoch, () => {
      const clock = { UNIVERSE_SEED: universe, TIME_SCALE: 1 };
      const worlds = selectSolarWorlds(universe, epoch);
      expect(worlds.map(w => w.name)).toEqual([null, 'Sarn', 'Ilmar', 'Doran', 'Mira', 'Tovik', 'Oryn', 'Vale']);
      expect(new Set(worlds.map(w => w.seed)).size).toBe(worlds.length);
      expect(worlds[0]!.seed).toBe(universe + ':starter:' + worlds[0]!.email);
      expect(worlds.map(w => [w.level, w.state, w.weather])).toEqual([
        [1, 'running', 'clear'], [2, 'damaged', 'overcast'], [3, 'running', 'clear'],
        [3, 'running', 'thunderstorm'], [3, 'night', 'clear'], [1, 'upgrade', 'snowfall'],
        [2, 'repair', 'rain'], [2, 'abandoned', 'cloudy'],
      ]);
      for (const world of worlds) {
        expect(planetTechAvailability(world.seed).maxLevel.get('solar_field')).toBe(3);
        const reading = skySource({ ...world, id: 'drawn after registration', artificial: false }, clock);
        for (let minutes = 0; minutes <= 40; minutes += 5) {
          const sky = worldSky(reading, epoch + 60_000 * minutes, 1);
          expect(sky.weather).toBe(world.weather);
          expect(sky.parts.map(p => p.weather)).toEqual([world.weather]);
          expect(sky.sun.height > 0).toBe(world.state !== 'night');
          const sun = powerReasons('solar_field', powerSky(sky));
          expect(sun.sun).toBe(1);
          if (!world.name) expect(Math.abs(sky.hour - 12)).toBeLessThan(1);
          if (world.name === 'Ilmar') expect(sky.hour).toBeGreaterThan(13);
          if (world.state === 'night') expect(sun.factor).toBe(1);
        }
      }
    });
  }
});
