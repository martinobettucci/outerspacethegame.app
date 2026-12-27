/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §§5/8.3/9.3 | docs/FLIGHT.md §8 | docs/DAT.md §14.16 */
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { fitCollector } from './flareProof.js';
import { primerWorld } from './primerWorld.js';
import { seedIndustry, Settlement } from './proofIndustry.js';

/** Its home teaches the jump primer. The home of the flight career does not. */
const captain = { email: primerWorld().email, displayName: 'Kindler', politics: 'industrialist' } as const;

/** The flight plan on this world mines a little gold, builds a jump primer in its own
 * yard and fits it to the first hauler. Every step is an ordinary order.
 * The hauler waits in port with its pilot, with no charge started. */
export async function seedPrimer(pool: pg.Pool) {
  const { rows } = await pool.query('SELECT current_database() AS name');
  if (config.ATG_TEST_ENDPOINTS || !/^atg_dev_proof_primer_[0-9]+$/.test(rows[0].name))
    throw Error('Use an empty local primer career');
  const end = Date.now();
  const host = await seedIndustry(pool, 'flight', end - Math.ceil(gameDaysToRealMs(20, config.TIME_SCALE)),
    undefined, undefined, captain);
  const work = new Settlement(pool, host, 'flight', end, 'primer');
  // Every tile is taken. The refinery has done its work and makes room.
  await work.close((site) => site.key === 'refinery');
  await work.build(['mine', 1, 'extract:gold']);
  await work.produce({ gold: 5, silicon: 20, steel_l: 40 }, ['gear_jump_primer']);
  await work.close((site) => site.recipe === 'extract:gold');
  await fitCollector(pool, host, 'jump_primer');
  await host.tick(end);
  await work.mark('primer fitted');
  console.info(JSON.stringify({ login: captain.email, world: (await host.detail()).name }));
}
