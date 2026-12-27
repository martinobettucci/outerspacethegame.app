/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/DESIGN_GUIDE.md §9.3 */
/** The founding world of the lost gate career. Its stellar collector needs a
 * workshop at level 2, which not every world allows, so the account is chosen
 * for its world. The preparation and the played journey read the same draw. */
import { planetTechAvailability } from '@atg/shared';
import { config } from '../config.js';
import { pocketLuckStream, rollName, rollPlanet, rollPocketLuck, rollStarterPlanet } from '../gen/rolls.js';

/** Depth the career builds to, on a founding world of the same size and grade. */
const DEPTH = {
  workshop: 2, shipyard: 3, spaceport: 3, depot: 3, mine: 3, telescope: 3, residential: 3, farm: 1,
  smelter: 3, crystal_extractor: 3, refinery: 3, warehouse: 1, waterworks: 1, colony_program: 3,
  stargate_yard: 3,
} as const;
/** The first address that fits. The search resumes here, so that a change of
 * the draw leads to the next world that does. */
const FIRST = 98_749;

export function lostGateWorld() {
  const universe = config.UNIVERSE_SEED;
  for (let n = FIRST; n < FIRST + 1_000_000; n++) {
    const email = `jump-${n}@atg.local`;
    const home = `${universe}:starter:${email}`;
    const depth = planetTechAvailability(home).maxLevel;
    if (Object.entries(DEPTH).some(([key, level]) => (depth.get(key as keyof typeof DEPTH) ?? 0) < level)) continue;
    const ground = rollStarterPlanet(home);
    if (ground.size !== 'm' || ground.quality !== 'D' || ground.tiles < 12) continue;
    const luck = rollPocketLuck(pocketLuckStream(config.LUCK_PEPPER, email));
    if (luck.starters !== 1 || luck.wilds !== 2) continue;
    const wilds = [0, 1].map((i) => `${universe}:wild:${email}:${i}`);
    const temperate = wilds.filter((seed) => rollPlanet(seed).climate === 'temperate');
    if (temperate.length !== 1) continue;
    return {
      email,
      home: rollName(home, 'planet'),
      far: rollName(temperate[0]!, 'planet'),
      star: rollName(`${universe}:star:${email}`, 'star'),
    };
  }
  throw Error('No founding world lets the lost gate career be played.');
}
