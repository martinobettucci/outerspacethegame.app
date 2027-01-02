/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/ANIMATION.md §20 */
import { SOUND_VISITS, soundAddress } from './soundWeather.js';
import type pg from 'pg';
import { daylight, GENERATOR_KEYS, SKY_DAY, worldSky } from '@atg/shared';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';
import { skySeed } from '../services/weather.js';
import { beginLocalCareer, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';
import { levelUpBuilding, placeBuilding, planetDetail } from '../services/planets.js';
import { finishWorks } from './finishWorks.js';

/** Search before registering. Both starter worlds read between seven and eight
 * at preparation, one in darkness and the other well past dawn. */
export function weatherAddress(universe: string, percent: number, at: number, speed: number, prefix = 'sky') {
  for (let n = 0; n < 300_000; n++) {
    const email = `${prefix}-${percent}-${n}@atg.local`;
    const seed = skySeed(universe, universe + ':starter:' + email);
    if (daylight(seed).sunMinutes !== SKY_DAY.minutes * percent / 100) continue;
    const { hour } = worldSky({ id: email, seed, climate: 'temperate', artificial: false }, at, speed);
    if (hour >= 7 && hour < 8) return email;
  }
  throw new Error('No matching starter for the weather demonstration.');
}

export const POWER_CAREERS = [
  { percent: 10, level: 1, displayName: 'Shortday' },
  { percent: 90, level: 2, displayName: 'Longday' },
  { percent: 50, level: 3, displayName: 'Equinox' },
  { percent: 25, level: 0, displayName: 'Surveyor' },
] as const;

/** Called only by the local career preparation. The two accounts have fixed
 * login addresses. Their worlds keep every draw from ordinary registration. */
export async function seedWeather(pool: pg.Pool, power: boolean | 'sound' = false) {
  const at = Date.now(), timeScale = config.TIME_SCALE;
  const cases = power === 'sound' ? SOUND_VISITS.map(scene => ({
    percent: null, displayName: 'Horizon ' + scene, level: 1, login: 'weather-' + scene,
    email: soundAddress(config.UNIVERSE_SEED, scene, at, timeScale), politics: 'civic' as const,
  })) : (power ? POWER_CAREERS : POWER_CAREERS.slice(0, 2)).map(c => ({
    ...c, login: 'weather-' + c.percent, email: weatherAddress(config.UNIVERSE_SEED, c.percent, at, timeScale), politics: 'civic' as const,
  }));
  // Register before the first order. All equipped worlds share one historical
  // clock. The ordinary weather visit keeps its two fresh, unequipped worlds.
  const clock = power ? await beginLocalCareer(pool, cases[0]!, at, 5) : null;
  const owners = [];
  for (const [i, career] of cases.entries()) {
    const { percent, level, email, displayName } = career;
    const { playerId, spawn } = i === 0 && clock ? clock : await registerPlayer(pool, {
      email, password: LOCAL_CAREER_PASSWORD, displayName, politics: career.politics,
      universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
    }, clock?.registeredAtMs ?? at);
    const bodyId = spawn.starterPlanetId;
    const { rows: [home] } = await pool.query('SELECT seed FROM bodies WHERE id=$1', [bodyId]);
    const d = daylight(skySeed(config.UNIVERSE_SEED, home.seed));
    if (percent !== null && d.sunMinutes !== SKY_DAY.minutes * percent / 100) throw new Error('Unexpected daylight on the starter.');
    await pool.query('UPDATE players SET email=$2 WHERE id=$1', [playerId, career.login + '@atg.local']);
    owners.push({ playerId, bodyId, level });
  }
  if (!clock) return;
  for (const grade of [1, 2, 3]) {
    const group = owners.filter(o => o.level >= grade);
    for (const { playerId, bodyId } of group) {
      const opts = { nowMs: clock.nowMs, timeScale };
      const world = await planetDetail(pool, playerId, bodyId, clock.nowMs);
      const free = Array.from({ length: world.tiles }, (_, n) => n)
        .filter(n => !world.buildings.some(b => b.tileIndex === n));
      for (const key of GENERATOR_KEYS) {
        if (grade === 1) {
          const tile = free.shift();
          if (tile == null) throw new Error('A generator needs a free plot.');
          await placeBuilding(pool, playerId, bodyId, key, tile, opts);
        } else {
          const site = world.buildings.find(b => b.key === key && b.level === grade - 1 && b.status === 'active');
          if (!site) throw new Error('Missing work before upgrading ' + key);
          await levelUpBuilding(pool, playerId, bodyId, site.id, opts);
        }
      }
    }
    for (const { playerId, bodyId } of group)
      await finishWorks(() => planetDetail(pool, playerId, bodyId, clock.nowMs), clock.tick);
  }
  await clock.tick(at);
  for (const { playerId, bodyId, level } of owners) {
    const { power: output } = await planetDetail(pool, playerId, bodyId, at);
    if (output.sites.length !== (level ? GENERATOR_KEYS.length : 0) ||
        output.sites.some(site => site.level !== level || site.stop))
      throw new Error('The prepared machines must deliver at the requested level.');
  }
}
