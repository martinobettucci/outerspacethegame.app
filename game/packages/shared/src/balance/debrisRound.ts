/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/BALANCE_LOG.md Round 92 */
/** @spec docs/BACKLOG.md#O4-26 | docs/BALANCE_LOG.md Round 86 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 */
import { battleFragments } from '../battleCargo.js';
import { COMBAT } from '../combat.js';
import { debrisLossDays, stoppedHull } from '../courseHazards.js';
import {
  JUNK_COLLECTOR_COST, JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, JUNK_HIT_HP_PER_T, JUNK_HIT_MAX_HP, JUNK_SCOOP_T,
  junkHitHp, junkWearDrive, junkWearHpPerDay, junkWearMost,
} from '../junk.js';
import { ALL_HULL_KEYS, HULLS, MIN_CREW } from '../ships.js';
import { unitBuildCost, UNITS } from '../units.js';
import { HULL_WEAR_FRACTION_PER_DAY } from '../wear.js';
import { battleHull, encounter, MATERIAL_CAP } from './combatRound.js';

const total = (bundle: object) => Object.values(bundle).reduce<number>((sum, tons) => sum + Number(tons), 0);
type Size = 's' | 'm' | 'l';
const SIZES = ['s', 'm', 'l'] as const;

/** Debris of one lost hull, empty or with a full hold. The same share of the
 * mass as in a battle on the server. */
export function wreckT(key: keyof typeof HULLS, full = false) {
  const hull = HULLS[key];
  const cargoT = full ? hull.containers : 0;
  return battleFragments(total(hull.buildCost) + cargoT, cargoT * COMBAT.cargoSurvival);
}

/** Both sides hold with bare hulls and an external observer. `crew` compares
 * 24 crew on each side, `materials` the whole material budget of Round 16. */
export function battleT(left: Size, right: Size, budget: 'duel' | 'crew' | 'materials') {
  const a = battleHull(left, 1, { support: true }), b = battleHull(right, 1, { support: true });
  const count = (fit: typeof a) => budget === 'duel' ? 1
    : budget === 'crew' ? 24 / MIN_CREW[fit.size as Size] : Math.floor(MATERIAL_CAP / fit.cost);
  const result = encounter(a, b, { attackers: count(a), defenders: count(b) });
  return (count(a) - result.attackers) * wreckT(`combat_${left}`) + (count(b) - result.defenders) * wreckT(`combat_${right}`);
}

/** An assault of 24 crew of small hulls that breaks on a garrison, each day:
 * the whole wave and one heavy turret of the defence. */
export function assaultT() {
  return 24 / MIN_CREW.s * wreckT('combat_s') + total(unitBuildCost('turret_heavy', UNITS.turret_heavy.levels)) * COMBAT.salvageFraction;
}

/** Mass day by day. The day's battle falls first, then the collector passes. */
export function fieldOver(days: number, first: number, daily: number, collectedT = 0) {
  const mass: number[] = [];
  let tons = first;
  for (let day = 0; day <= days; day++) {
    if (day) tons = tons * JUNK_DECAY_KEEP_PER_DAY + daily;
    tons = Math.max(0, tons - collectedT);
    if (tons <= JUNK_FIELD_EPSILON_T) tons = 0;
    mass.push(tons);
  }
  return mass;
}

/** Days before the chart stops drawing a field that nobody touches. */
export function fieldLifeDays(tons: number, keep = JUNK_DECAY_KEEP_PER_DAY) {
  return tons > JUNK_FIELD_EPSILON_T ? Math.log(JUNK_FIELD_EPSILON_T / tons) / Math.log(keep) : 0;
}

export interface Exposure {
  hp: number;
  accessories?: readonly string[];
  /** Unshielded tolls of 5 % of the hull a day: climate, star, flare. */
  tolls?: number;
}

/** One hull in orbit over a field that is left to thin, or that new battles
 * keep at the same mass. */
export function orbit({ hp, accessories = [], tolls = 0 }: Exposure, tons: number, kept = false) {
  const most = junkWearMost(accessories);
  // A field kept at its mass never leaves the ceiling or its own rate.
  const drive = kept ? Number.MAX_VALUE : junkWearDrive(tons, accessories);
  const top = kept ? junkWearHpPerDay(tons, accessories) : most;
  const net = -tolls * HULL_WEAR_FRACTION_PER_DAY * hp - Math.min(drive, top);
  const lossDays = debrisLossDays(hp, net, drive, top);
  const after = (days: number) => stoppedHull(hp, net, drive, top, days);
  const until = (share: number) => {
    const left = hp * (1 - share);
    if (after(20_000) > left) return null;
    let low = 0, high = 20_000;
    for (let n = 0; n < 60; n++) {
      const mid = (low + high) / 2;
      if (after(mid) <= left) high = mid;
      else low = mid;
    }
    return high;
  };
  return { after, tenth: until(0.1), half: until(0.5), lossDays };
}

export const HULL_SAMPLES = [60, 70, 150, 380] as const;
export const PLATINGS = [[], ['ballast_shielding'], ['ballast_shielding_enhanced']] as const;

/** Every field and every hull of the round, as printed in the log. */
export function debrisRound() {
  const wrecks = ALL_HULL_KEYS.map(key => ({ key, empty: wreckT(key), full: wreckT(key, true) }));
  const battles = SIZES.flatMap((a, i) => SIZES.slice(i).map(b => ({
    pair: `${a} ${b}`, duel: battleT(a, b, 'duel'), crew: battleT(a, b, 'crew'), materials: battleT(a, b, 'materials'),
  })));
  const daily = assaultT();
  const siege = { daily, alone: fieldOver(60, daily, daily), collected: fieldOver(60, daily, daily, JUNK_SCOOP_T) };
  const worst = Math.max(...battles.flatMap(b => [b.crew, b.materials]));
  const densest = Math.max(...fieldOver(60, worst, worst));
  const common = [...wrecks.map(w => w.empty)].sort((a, b) => a - b)[4]!;
  const fields = { small: wreckT('combat_s'), common, large: wreckT('combat_l'), fleet: worst, siege: siege.alone.at(-1)!, densest };
  const passages = Object.entries(fields).map(([name, tons]) => ({
    name, tons, hit: PLATINGS.map(fit => junkHitHp(tons, fit)), wear: PLATINGS.map(fit => junkWearHpPerDay(tons, fit)),
    lifeDays: fieldLifeDays(tons), before: fieldLifeDays(tons, 0.9),
  }));
  const collector = {
    costT: total(JUNK_COLLECTOR_COST),
    /** Smelting gives one tonne of light steel for two of debris. */
    steelT: (tons: number) => Math.min(tons, JUNK_SCOOP_T) / 2,
    /** Scoops that bring a field below one HP a hit. */
    scoops: (tons: number) => {
      let n = 0;
      for (let left = tons; left * JUNK_HIT_HP_PER_T > 1; left = left * JUNK_DECAY_KEEP_PER_DAY) { left -= JUNK_SCOOP_T; n++; }
      return n;
    },
  };
  return { wrecks, battles, siege, fields, passages, collector, ceilingT: JUNK_HIT_MAX_HP / JUNK_HIT_HP_PER_T };
}
