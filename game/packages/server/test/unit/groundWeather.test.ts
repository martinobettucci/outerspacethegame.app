/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { expect, it } from 'vitest';
import { SKY_WEATHERS, worldSky } from '@atg/shared';
import { groundChoices } from '../../src/db/groundChoices.js';
import { rollPlanet } from '../../src/gen/rolls.js';
import { skySeed } from '../../src/sim/skyGeneration.js';

it.each([1, 3600])('selects one actual daylight coast per climate and weather, for a full hour at ×%i', speed => {
  const at = Date.UTC(2026, 11, 28, 12), universe = 'visit';
  const choices = groundChoices(universe, at, speed);
  const pairs = Object.entries(SKY_WEATHERS).flatMap(([climate, list]) => list.map(w => climate + '-' + w));
  expect(choices.map(c => c.climate + '-' + c.weather)).toEqual(pairs);
  expect(new Set(choices.map(c => c.email)).size).toBe(pairs.length);
  for (const { email, climate, weather } of choices) {
    const draw = universe + ':wild:' + email + ':0';
    const world = rollPlanet(draw);
    expect(world.climate).toBe(climate);
    if (climate === 'poison') expect(world.tiles).toBe(0);
    else expect(world.tiles).toBeGreaterThanOrEqual(6);
    const seed = skySeed(universe, draw);
    for (let minute = 0; minute <= 75; minute += 5) {
      const now = worldSky({ id: 'shore', climate, artificial: false, seed }, at + minute * 60_000 / speed, speed);
      expect(now.weather).toBe(weather);
      expect(now.parts).toHaveLength(1);
      expect(now.strength).toBeGreaterThanOrEqual(.75);
      expect(now.sun.height).toBeGreaterThan(.32);
      if (weather === 'blizzard') expect(Math.min(now.ground.snow, now.ground.ice)).toBeGreaterThan(.46);
      if (weather === 'sandstorm') expect(now.ground.sand).toBeGreaterThan(.66);
      if (weather === 'thunderstorm') expect(now.ground.wet).toBeGreaterThan(.66);
      if (!minute && climate === 'hot' && weather === 'clear') expect(now.ground.sand).toBeGreaterThan(.2);
      if (!minute && climate === 'cold' && weather === 'clear') expect(now.ground.snow).toBeGreaterThan(.2);
      if (!minute && climate === 'temperate' && weather === 'cloudy') expect(now.ground.wet).toBeGreaterThan(.15);
    }
  }
}, 30_000);
