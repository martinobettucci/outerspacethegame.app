/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/ANIMATION.md §20 */
import type pg from 'pg';
import { daylight, SKY_DAY, worldSky } from '@atg/shared';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';
import { skySeed } from '../services/weather.js';
import { LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/** Search before registering. Both starter worlds read between seven and eight
 * at preparation, one in darkness and the other well past dawn. */
export function weatherAddress(universe: string, percent: number, at: number, speed: number) {
  for (let n = 0; n < 300_000; n++) {
    const email = `sky-${percent}-${n}@atg.local`;
    const seed = skySeed(universe, universe + ':starter:' + email);
    if (daylight(seed).sunMinutes !== SKY_DAY.minutes * percent / 100) continue;
    const { hour } = worldSky({ id: email, seed, climate: 'temperate', artificial: false }, at, speed);
    if (hour >= 7 && hour < 8) return email;
  }
  throw new Error('No matching starter for the weather demonstration.');
}

/** Called only by the local career preparation. The two accounts have fixed
 * login addresses. Their worlds keep every draw from ordinary registration. */
export async function seedWeather(pool: pg.Pool) {
  const at = Date.now();
  for (const [percent, name] of [[10, 'Shortday'], [90, 'Longday']] as const) {
    const email = weatherAddress(config.UNIVERSE_SEED, percent, at, config.TIME_SCALE);
    const { playerId, spawn } = await registerPlayer(pool, {
      email, password: LOCAL_CAREER_PASSWORD, displayName: name, politics: 'civic',
      universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
    });
    const { rows: [home] } = await pool.query('SELECT seed FROM bodies WHERE id=$1', [spawn.starterPlanetId]);
    const d = daylight(skySeed(config.UNIVERSE_SEED, home.seed));
    if (d.sunMinutes !== SKY_DAY.minutes * percent / 100) throw new Error('Unexpected daylight on the starter.');
    await pool.query('UPDATE players SET email=$2 WHERE id=$1', [playerId, 'weather-' + percent + '@atg.local']);
  }
}
