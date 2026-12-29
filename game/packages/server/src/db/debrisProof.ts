/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/OVERHAUL.md §O6.1 */
import type pg from 'pg';
import { config } from '../config.js';
import { combatTransaction } from '../services/combatRules.js';
import { depositJunkAt } from '../services/junk.js';
import { registerPlayer } from '../services/players.js';
import { visibleBodies } from '../services/world.js';
import { careers, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';
import { seedRecovery } from './recoveryProof.js';

/** Fields on an orbit and in deep space, for a captain whose hauler carries
 * the collector and for a new captain who has none. Every field is written by
 * the service that a lost cargo or a lost ship uses. */
export async function seedDebris(pool: pg.Pool) {
  await seedRecovery(pool, true);
  const newcomer = await registerPlayer(pool, {
    email: 'debris-67@atg.local',
    displayName: 'Tove',
    password: LOCAL_CAREER_PASSWORD,
    politics: 'civic',
    universeSeed: config.UNIVERSE_SEED,
    luckPepper: config.LUCK_PEPPER,
  });
  const { rows } = await pool.query<{ id: string }>('SELECT id FROM players WHERE email=$1', [careers.commerce.email]);
  const placed: unknown[] = [];
  // Each mass is unique. The captains can see each other's fields.
  for (const [playerId, over, orbit, deep, crowd] of [
    [rows[0]!.id, 15, 120, 60, 960],
    [newcomer.playerId, 30, 240, 480, 1920],
  ] as const) {
    const sky = await visibleBodies(pool, playerId);
    const home = sky.find((b) => b.owned && b.isStarter);
    if (!home) throw Error('The captain has no home world in sight.');
    const near = sky
      .filter((b) => b.bodyType === 'planet' && b.id !== home.id)
      .sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0];
    if (!near) throw Error('No neighbouring world in sight.');
    // The first one lies over the port: a landing and a take-off cross it.
    const spots = [
      { place: 'over home', x: home.x, y: home.y, tonnes: over },
      { place: 'home orbit', x: home.x + 0.6, y: home.y, tonnes: orbit },
      { place: 'neighbour orbit', x: near.x, y: near.y + 0.6, tonnes: crowd },
      { place: 'deep space', x: home.x + 14, y: home.y - 12, tonnes: deep },
    ];
    for (const spot of spots)
      await combatTransaction(pool, (db) => depositJunkAt(db, spot.x, spot.y, spot.tonnes, Date.now()));
    placed.push({ home: home.name, near: near.name, spots });
  }
  console.info(JSON.stringify({ phase: 'debris fields', placed }));
}
