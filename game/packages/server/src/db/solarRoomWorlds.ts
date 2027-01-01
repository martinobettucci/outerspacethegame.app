/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { powerReasons, powerSky, worldSky } from '@atg/shared';
import { skySource } from '../sim/skyGeneration.js';

const visits = [
  { name: null, level: 1, state: 'running', weather: 'clear', climate: 'temperate' },
  { name: 'Sarn', level: 2, state: 'damaged', weather: 'overcast', climate: 'temperate' },
  { name: 'Ilmar', level: 3, state: 'running', weather: 'clear', climate: 'temperate' },
  { name: 'Doran', level: 3, state: 'running', weather: 'thunderstorm', climate: 'temperate' },
  { name: 'Mira', level: 3, state: 'night', weather: 'clear', climate: 'temperate' },
  { name: 'Tovik', level: 1, state: 'upgrade', weather: 'snowfall', climate: 'cold' },
  { name: 'Oryn', level: 2, state: 'repair', weather: 'rain', climate: 'temperate' },
  { name: 'Vale', level: 2, state: 'abandoned', weather: 'cloudy', climate: 'temperate' },
] as const;

/** Select ordinary worlds before registering. One stable spell for at
 * least twice the visit timeout at the normal clock, including the night
 * when the sun is down and the world still credits its daily share. */
export function selectSolarWorlds(universe: string, at: number) {
  const clock = { UNIVERSE_SEED: universe, TIME_SCALE: 1 };
  const end = at + 40 * 60_000;
  return visits.map(visit => {
    for (let n = 0; n < 100_000; n++) {
      const email = 'field-' + n + '@atg.local';
      const seed = visit.name ? 'solar-room-' + visit.name + '-' + n : universe + ':starter:' + email;
      const source = skySource({ seed, id: '', climate: visit.climate, artificial: false }, clock);
      const sky = worldSky(source, at, 1);
      if (sky.weather !== visit.weather || sky.parts.length !== 1 || (sky.spellEndsAt ?? 0) <= end) continue;
      if (powerReasons('solar_field', powerSky(sky)).sun < 1) continue;
      if (visit.name === null && (sky.hour < 11.4 || sky.hour > 12.2)) continue;
      if (visit.name === 'Ilmar' && (sky.hour < 13.5 || sky.hour > 15)) continue;
      const night = visit.state === 'night';
      const last = worldSky(source, end, 1);
      if (![sky, last].every(s => night ? s.sun.height < -.4 : s.sun.height > .25)) continue;
      return { ...visit, seed, email };
    }
    throw Error('Could not find a steady sky for ' + (visit.name ?? 'the starter'));
  });
}
