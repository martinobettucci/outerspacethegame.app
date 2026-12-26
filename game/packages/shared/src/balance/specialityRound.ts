/** @spec docs/BACKLOG.md#O2-40 | docs/BALANCE_LOG.md Round 38 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 */
/** What the worst and the best draw of one speciality change, in the units of
 * the player. Every figure goes through the rule that the server applies. */
import { BUILD_HOURS_BY_LEVEL } from '../buildings.js';
import { settlerTripRisk } from '../colonization.js';
import { combatStats } from '../combat.js';
import { PINGS_PER_DAY, diplomaticAllowance, governancePrivileges, researchCostFactor } from '../diplomacy.js';
import { exchangeHouseFeeBp } from '../exchange.js';
import { RARITY_BASELINE_BONUS, RARITY_TIER_INDEX, ROLE_STAT, STAT_ROLL_RANGE, rollPodNpc } from '../pods.js';
import { SeededStream } from '../rng.js';
import { HULLS, MIN_CREW } from '../ships.js';
import { specialityHails, specialityRoll } from '../speciality.js';
import { TECH_NODES } from '../techtree.js';
import type { Rarity } from '../types.js';

export const drawRange = (rarity: Rarity) =>
  STAT_ROLL_RANGE.map((luck) => RARITY_BASELINE_BONUS * RARITY_TIER_INDEX[rarity] * luck) as [number, number];

const allUnlocks = Object.values(TECH_NODES)
  .reduce((sum, node) => sum + Object.values(node.unlockCost).reduce((a, b) => a + b, 0), 0);
const buildingHours = BUILD_HOURS_BY_LEVEL.reduce((a, b) => a + b, 0);

/** Salvoes that one medium warship needs against the bare hull of its twin. */
function salvoes(fireBonus: number) {
  const { air } = combatStats({ category: 'combat', size: 'm', crew: MIN_CREW.m, fuel: 1,
    upgrades: {}, anchored: false, externalObs: false, fireBonus });
  return Math.ceil(HULLS.combat_m.armorHp / air);
}

/** One building from the ground to its last level, every unlock of the tree,
 * the fee on 1,000 T, a day of hails, a duel, and 1,000 settlers on one flight. */
export function outcome(roll: number) {
  return {
    buildHours: buildingHours * (1 - roll),
    unlockTons: allUnlocks * researchCostFactor([], 0, roll),
    feePaidT: exchangeHouseFeeBp(0, 0, roll) / 10,
    feeEarnedT: exchangeHouseFeeBp(0, roll) / 10,
    hails: diplomaticAllowance(0, 0, specialityHails(roll)).maxPings,
    salvoes: salvoes(roll),
    settlersLost: 1000 * settlerTripRisk([roll]),
  };
}

export function specialitySpread() {
  return (Object.keys(RARITY_TIER_INDEX) as Rarity[]).map((rarity) => {
    const [worst, best] = drawRange(rarity);
    return { rarity, worst: { roll: worst, ...outcome(worst) }, best: { roll: best, ...outcome(best) } };
  });
}

/** The strongest effects that can meet on one world. */
export function strongestStacks() {
  const best = drawRange('legendary')[1];
  const industry = governancePrivileges(['industrialist', 'industrialist', 'industrialist', 'industrialist']);
  return {
    buildTime: industry.industrialDuration * (1 - best),
    unlockCost: researchCostFactor(['scientific', 'scientific', 'scientific'], 3, best),
    hailsShare: specialityHails(best) / PINGS_PER_DAY,
  };
}

/** How far apart two pods of one role and rarity fall in practice. */
export function drawnPairs(pods = 20_000) {
  const seen = new Map<string, number>();
  const gaps: number[] = [];
  for (let i = 0; i < pods; i += 1) {
    const npc = rollPodNpc(new SeededStream('round-38', String(i)));
    const key = `${npc.role}/${npc.rarity}`;
    const roll = specialityRoll(npc.role, { [ROLE_STAT[npc.role]]: npc.statRolls[ROLE_STAT[npc.role]] });
    const before = seen.get(key);
    if (before) { gaps.push(Math.max(before, roll) / Math.min(before, roll)); seen.delete(key); }
    else seen.set(key, roll);
  }
  gaps.sort((a, b) => a - b);
  return { pairs: gaps.length, median: gaps[Math.floor(gaps.length / 2)]!, widest: gaps.at(-1)! };
}
