/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/BALANCE_LOG.md Round 45 */
import { ACCESSORY_NODES, planetTechAvailability, TECH_NODES, type AccessoryNodeKey } from '../techtree.js';

export interface DrawnWorld { seed: string; richness?: number }
/** The planets of one captain. The seeds have the shape of the real spawn. */
export type Pocket = (universe: string, player: number) => DrawnWorld[];

/** The poorest pocket the spawn can give: one starting world and two wild ones,
 * without a lucky draw and without the rich worlds beyond. */
export const smallestPocket: Pocket = (universe, player) => [
  { seed: `${universe}:starter:captain-${player}` },
  { seed: `${universe}:wild:captain-${player}:0` },
  { seed: `${universe}:wild:captain-${player}:1` },
];

export const startersOnly: Pocket = (universe, player) => smallestPocket(universe, player).slice(0, 1);

/** Count, in each galaxy, the worlds that can learn each accessory. */
export function discoveryRound(galaxies: number, players = 100, pocket: Pocket = smallestPocket, prefix = 'accessory-discovery') {
  const counts = new Map<AccessoryNodeKey, number[]>(ACCESSORY_NODES.map((key) => [key, []]));
  const perWorld: number[] = [];
  let worlds = 0, incomplete = 0;
  for (let g = 0; g < galaxies; g++) {
    const here = new Map<AccessoryNodeKey, number>(ACCESSORY_NODES.map((key) => [key, 0]));
    for (let p = 0; p < players; p++) for (const world of pocket(`${prefix}-${g}`, p)) {
      const { available } = planetTechAvailability(world.seed, world.richness ?? 0);
      const learnable = ACCESSORY_NODES.filter((key) => available.has(key));
      for (const key of learnable) here.set(key, here.get(key)! + 1);
      perWorld.push(learnable.length);
      worlds++;
    }
    for (const [key, n] of here) counts.get(key)!.push(n);
    if ([...here.values()].some((n) => n === 0)) incomplete++;
  }
  perWorld.sort((x, y) => x - y);
  const at = (share: number) => perWorld[Math.floor((perWorld.length - 1) * share)]!;
  return {
    galaxies, players, worlds, incomplete,
    perWorld: { min: at(0), p10: at(0.1), median: at(0.5), p90: at(0.9), max: at(1) },
    accessories: ACCESSORY_NODES.map((key) => {
      const row = counts.get(key)!, total = row.reduce((sum, n) => sum + n, 0);
      return {
        key, host: TECH_NODES[key].prerequisites[0]!, tier: TECH_NODES[key].tier,
        share: total / worlds, mean: total / galaxies, fewest: Math.min(...row),
        missing: row.filter((n) => n === 0).length,
      };
    }).sort((x, y) => x.share - y.share),
  };
}
