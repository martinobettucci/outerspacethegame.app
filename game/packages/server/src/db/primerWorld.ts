/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O2-30 | docs/DAT.md §14.16 | docs/DESIGN_GUIDE.md §8.3 */
/** The founding world of the jump primer career. It must teach the primer and
 * allow every level of the flight plan, so the account is chosen for its world.
 * The preparation and the played journey read the same draw. */
import { planetTechAvailability } from '@atg/shared';
import { config } from '../config.js';
import { rollStarterPlanet } from '../gen/rolls.js';

/** Depth the flight plan builds to, on a founding world of the same size and grade. */
const DEPTH = {
  workshop: 2, spaceport: 2, shipyard: 1, telescope: 2, farm: 1, waterworks: 1, refinery: 3,
  smelter: 3, warehouse: 1, mine: 3, depot: 3, residential: 3, crystal_extractor: 3,
} as const;
/** The first address that fits. The search resumes here, so that a change of
 * the draw leads to the next world that does. */
const FIRST = 860;

export function primerWorld() {
  for (let n = FIRST; n < FIRST + 1_000_000; n++) {
    const email = `primer-${n}@atg.local`;
    const home = `${config.UNIVERSE_SEED}:starter:${email}`;
    const { available, maxLevel } = planetTechAvailability(home);
    if (!available.has('gear_jump_primer')) continue;
    if (Object.entries(DEPTH).some(([key, level]) => (maxLevel.get(key as keyof typeof DEPTH) ?? 0) < level)) continue;
    const ground = rollStarterPlanet(home);
    if (ground.size !== 'm' || ground.quality !== 'D' || ground.tiles < 12) continue;
    return { email };
  }
  throw Error('No founding world lets the jump primer career be played.');
}
