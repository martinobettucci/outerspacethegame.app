/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { SKY_WEATHERS, type Climate, type SkyWeather, worldSky } from '@atg/shared';
import { rollPlanet } from '../gen/rolls.js';
import { skySeed } from '../sim/skyGeneration.js';

type Choice = { climate: Climate; weather: SkyWeather; email: string };

/** Look at the first wild world of each candidate before registering.
 * Keep its own climate, seed and clock. Find all the skies in one pass. */
export function groundChoices(universe: string, at: number, speed: number): Choice[] {
  const wants = Object.entries(SKY_WEATHERS).flatMap(([climate, list]) => list.map(w => climate + '-' + w));
  const seen = new Map<string, Choice>();
  const minute = 60_000 / speed;
  for (let n = 0; n < 100_000 && seen.size < wants.length; n++) {
    const email = 'shore-' + n + '@atg.local';
    const draw = universe + ':wild:' + email + ':0';
    const { climate, tiles } = rollPlanet(draw);
    if (climate !== 'poison' && tiles < 6) continue;
    const world = { id: email, seed: skySeed(universe, draw), climate, artificial: false };
    const now = worldSky(world, at, speed);
    const { weather, ground } = now, pair = climate + '-' + weather;
    if (weather === 'none' || seen.has(pair) || now.parts.length !== 1 || now.strength < .76 ||
        now.sun.height < .36 || !now.spellEndsAt || now.spellEndsAt < at + 80 * minute) continue;
    // Keep a visible trace after the rain, snow or sand has passed.
    if (climate === 'temperate' && weather === 'cloudy' && ground.wet <= .15) continue;
    if (climate === 'cold' && weather === 'clear' && ground.snow <= .2) continue;
    if (climate === 'hot' && weather === 'clear' && ground.sand <= .2) continue;
    // Allow time for the banks to build. Stay in the same fully established
    // wind throughout the visit, even where adjacent spells have one name.
    const earlier = worldSky(world, at - 36 * minute, speed);
    if (earlier.spellEndsAt !== now.spellEndsAt || earlier.parts.length !== 1) continue;
    const end = worldSky(world, at + 75 * minute, speed);
    if (end.sun.height <= .36 || end.strength < .76) continue;
    if (weather === 'blizzard' && Math.min(ground.snow, ground.ice) <= .46) continue;
    if (weather === 'sandstorm' && ground.sand <= .66) continue;
    if (weather === 'thunderstorm' && ground.wet <= .66) continue;
    seen.set(pair, { climate, weather, email });
  }
  return wants.map(pair => {
    const choice = seen.get(pair);
    if (!choice) throw Error('No matching daylight shore for ' + pair);
    return choice;
  });
}
