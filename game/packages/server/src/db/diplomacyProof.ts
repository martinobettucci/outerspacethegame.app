/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §7 | docs/OVERHAUL.md §O6.1 | docs/FLIGHT.md §5 | docs/DESIGN_GUIDE.md §3.2/§3.3/§3.4/§4/§5/§6. */
/** The host has paid for its headquarters. Both neighbours are ordinary
 * new starters. All contact, consent and ratification await the player. */
/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1/§3 | docs/GAME_BOOK.md §11 */
/** The court stage adds a fourth starter outside the future faction. That
 * Sovereign hails the banner from the outside. */
import type pg from 'pg';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';
import { visibleBodies } from '../services/world.js';
import { LOCAL_CAREER_PASSWORD, seedIndustry } from './proofIndustry.js';

export async function seedDiplomacy(pool: pg.Pool, court = false): Promise<void> {
  const seat = await seedIndustry(pool, 'diplomacy');
  const neighbours = [['north', 'Northwatch'], ['south', 'Southwatch']];
  if (court) neighbours.push(['east', 'Eastwatch']);
  for (const [direction, name] of neighbours) {
    const peer = await registerPlayer(pool, {
      email: `embassy-${direction}@atg.local`, password: LOCAL_CAREER_PASSWORD, displayName: name!,
      politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
    });
    const target = (await visibleBodies(pool, seat.playerId)).find((p) => p.id === peer.spawn.starterPlanetId);
    if (!target) throw new Error(`Meridian cannot see ${name}. Check this universe's pocket geometry.`);
    console.log(JSON.stringify({ career: 'diplomacy', neighbour: name, home: target.name }));
  }
}
