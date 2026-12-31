/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/BALANCE_LOG.md Round 92 | docs/EXCHANGE.md §13.3 */
import { battleFragments, splitBattleCargo } from '../battleCargo.js';
import { COMBAT } from '../combat.js';
import { GAME_DAY_SECONDS } from '../constants.js';
import { censusValue } from '../exchange.js';
import { flightDrive } from '../flight.js';
import { ALL_RESOURCE_IDS, type ResourceId } from '../resources.js';
import { ALL_HULL_KEYS, containersUsed, HULLS, shipBuildCost } from '../ships.js';
import type { HullSize } from '../types.js';
import { ambush, ambushRound, salvageSteel } from './ambushRound.js';

/** [TUNE] Study assumptions only. The bargain is the one in Round 66. */
export const PRIZE_STUDY = {
  near: 10, far: 40, common: 10_000, rare: 200, barter: 4 / 5, goods: ['ore', 'gold'],
} as const;
const { near, far, common, rare, barter, goods } = PRIZE_STUDY;
const census = { ...Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, common])), gold: rare, food_2: rare };
const price = (id: ResourceId, t: number) => censusValue({ [id]: t }, census);

function burn(category: 'cargo' | 'combat', size: HullSize, tons: number) {
  const { containers } = HULLS[`${category}_${size}`];
  return flightDrive({ hullCategory: category, hullSize: size, engineType: 'hot', containers,
    used: containersUsed({ ore: tons }), upgrades: {}, accessories: [], conversions: {} },
  0, false, GAME_DAY_SECONDS * 1000)!.burnPerPc;
}

/** All five original escort settings. For the matched escort experiment,
 * repeat the unguarded fights with one pilot covering in the gun's class. */
export function battleCargoRound(
  share: number = COMBAT.cargoSurvival, matched = false, guns?: readonly HullSize[],
) {
  const fights = ambushRound(far, guns).filter(f => !matched || f.guard === 'alone');
  return fights.flatMap(fight => {
    const { hauler, gun, raiders } = fight;
    const battle = matched
      ? ambush({ hauler, gun, raiders, escorts: 1, escortGun: gun, order: 'cover' }) : fight;
    const { saved, raidersLost, escortsLost, raiderLoss, victimLoss } = battle;
    const survivors = raiders - raidersLost;
    const boxes = HULLS[`combat_${gun}`].containers;
    const load = HULLS[`cargo_${hauler}`].containers;
    const bought = load * barter;
    const empty = burn('combat', gun, 0);
    return goods.flatMap(good => {
      const { separatedT, floating } = splitBattleCargo({ [good]: saved ? 0 : load }, share);
      const steel = salvageSteel(battleFragments(victimLoss + raiderLoss, separatedT));
      const intact = floating[good] ?? 0;
      const taken = Math.min(intact, survivors * boxes);
      let burnPerPc = raiders * empty;
      for (let i = 0; i < survivors; i++) {
        const aboard = Math.max(0, Math.min(boxes, taken - i * boxes));
        burnPerPc += burn('combat', gun, aboard);
      }
      return [near, far].map(pc => ({
        hauler, gun, raiders, good, pc, guard: matched ? 'matched' : fight.guard, saved, raidersLost, escortsLost, taken,
        gain: price(good, taken) - price('fuel_hot', pc * burnPerPc) - raiderLoss,
        ceiling: price(good, intact) + price('steel_l', steel) - raiderLoss -
          price('fuel_hot', pc * (raiders + survivors) * empty),
        haul: price('food_2', bought) - price('water', load) -
          price('fuel_hot', pc * (burn('cargo', hauler, load) + burn('cargo', hauler, bought))),
      }));
    });
  });
}

/** One purse on both sides. Even give it all the fragments and free passage. */
export function pairedLosses() {
  return (['s', 'm', 'l'] as const).flatMap(hauler => goods.map(good => {
    const load = HULLS[`cargo_${hauler}`].containers;
    // Give both accounts the yard discount. Debris still uses the
    // undiminished frame, as on the server.
    const lose = (key: keyof typeof HULLS, tons: number) => {
      const frame = HULLS[key];
      const hull = Object.values(frame.buildCost).reduce<number>((sum, t) => sum + (t ?? 0), 0);
      const cost = censusValue(shipBuildCost(frame, 3), census);
      const { separatedT, floating } = splitBattleCargo({ [good]: tons });
      const received = floating[good] ?? 0;
      const steel = salvageSteel(battleFragments(hull + tons, separatedT));
      return { key, received, net: price('steel_l', steel) - cost - price(good, tons - received) };
    };
    const first = lose(`cargo_${hauler}`, load);
    // The other account can lose a cheaper hull than the first one.
    const back = ALL_HULL_KEYS.filter(key => HULLS[key].containers >= first.received)
      .map(key => lose(key, first.received)).sort((a, b) => b.net - a.net)[0]!;
    return { hauler, good, relay: back.key, received: first.received, returned: back.received,
      first: first.net, both: first.net + back.net };
  }));
}
