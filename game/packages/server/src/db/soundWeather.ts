/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { worldSky } from '@atg/shared';
import { skySeed } from '../sim/skyGeneration.js';

export const SOUND_VISITS = ['day', 'dusk', 'storm'] as const;

/** The weather career selects the starter before registration. Leave half
 * a game hour for both languages, without setting a clock in the client. */
export function soundAddress(universe: string, scene: typeof SOUND_VISITS[number], at: number, speed: number) {
  for (let n = 0; n < 30000; n++) {
    const email = 'listening-' + scene + '-' + n + '@atg.local';
    const seed = skySeed(universe, universe + ':starter:' + email);
    const world = { id: email, seed, climate: 'temperate', artificial: false } as const;
    if ([0, 15, 30].every(minute => {
      const sky = worldSky(world, at + minute * 60000 / speed, speed);
      if (sky.parts.length !== 1) return false;
      if (scene === 'storm') return sky.weather === 'thunderstorm' && sky.strength >= 0.8 && sky.sun.height < -0.24;
      if (sky.weather !== 'clear') return false;
      return scene === 'day' ? sky.sun.height > 0.4 : sky.sun.x < 0 && Math.abs(sky.sun.height - 0.04) < 0.075;
    })) return email;
  }
  throw Error('No matching starter for the ' + scene + ' sound visit.');
}
