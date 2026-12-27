/** @spec docs/BACKLOG.md#O4-25 | docs/BALANCE_LOG.md Round 58 | docs/DESIGN_GUIDE.md §10.1.1 */
/**
 * What a garrison holds and what it pays once a shot takes materials. The
 * assaults are those of the combat round: one hull against one unit, with the
 * power that the store of the world gives that unit.
 */
import { ammunition, shotCost, type AmmoStock } from '../ammunition.js';
import { COMBAT, groundFire } from '../combat.js';
import { DESCENT, descentPlan, descentShot } from '../descent.js';
import { armorHpMult } from '../items.js';
import { HULLS } from '../ships.js';
import { ALL_UNIT_KEYS, UNITS, type UnitKey } from '../units.js';
import { battleHull, defense, encounter } from './combatRound.js';

/** A new world as it is given, and a world after its industrial years (the
 * demonstration career of battles). Ore a day: one mine, level 1 then 2. */
export const AMMO_WORLDS = {
  starting: { stock: { ore: 100, carbon: 44, silicon: 28 } as AmmoStock, oreDayT: 10 },
  established: { stock: { ore: 257, carbon: 72, silicon: 56, steel_l: 145, steel_h: 49 } as AmmoStock, oreDayT: 20 },
} as const;
export type AmmoWorld = keyof typeof AMMO_WORLDS;

const sizes = ['s', 'm', 'l'] as const;
const marks = [1, 2, 3] as const;

/** Shots that a store holds for one unit, at any power. */
export const shotsHeld = (stock: AmmoStock, key: UnitKey, level: number) => ammunition(stock, key, level).shots;

/** Every hull and mark, with and without support, against one unit: a raid from
 * hover, or the same hull met as it lands. */
function assaults(key: UnitKey, level: number, share: number, target: 'hover' | 'landing' = 'hover') {
  const tally = { won: 0, lost: 0, mutual: 0, other: 0, rounds: 0, longest: 0, count: 0, shots: 0, most: 0 };
  for (const size of sizes) for (const mark of marks) for (const support of [false, true]) {
    const unit = { ...defense(key, level), power: groundFire(key, level, target, COMBAT.bandPc) };
    const battle = encounter(battleHull(size, mark, { support, ground: true }),
      { ...unit, power: unit.power * share });
    if (battle.result === 'escaped' || battle.result === 'silent') tally.other++;
    else tally[battle.result]++;
    tally.rounds += battle.rounds;
    // A unit that cannot fire at the range of the assault takes no material.
    const shots = unit.power > 0 ? battle.rounds : 0;
    tally.shots += shots;
    tally.most = Math.max(tally.most, shots);
    tally.longest = Math.max(tally.longest, battle.rounds);
    tally.count++;
  }
  return tally;
}

/** A medium combat hull with armour II coming down under one gun. */
function landing(key: UnitKey, level: number, share: number) {
  let arrived = 0;
  const sample = 101;
  for (let i = 0; i < sample; i++) {
    let hp = HULLS.combat_m.armorHp * armorHpMult({ armor: 2 }) * (0.5 + i / (2 * (sample - 1)));
    const plan = descentPlan(2, false, []);
    const gun = { id: 'g', key, level, ammo: share, fired: undefined as number | undefined };
    for (const [band, name] of DESCENT.bands.entries()) {
      const shot = descentShot([gun], name, plan, 0, COMBAT.armorMitigation, band === DESCENT.bands.length - 1);
      if (!shot) continue;
      gun.fired = band + 1;
      hp -= shot.damage;
    }
    if (hp > 1e-8) arrived++;
  }
  return Math.round(1000 * arrived / sample) / 10;
}

export function ammunitionRound() {
  const rows = ALL_UNIT_KEYS.flatMap((key) => Array.from({ length: UNITS[key].levels }, (_, i) => {
    const level = i + 1, cost = shotCost(key, level), before = assaults(key, level, 1);
    const worlds = Object.fromEntries((Object.keys(AMMO_WORLDS) as AmmoWorld[]).map((name) => {
      const { stock, oreDayT } = AMMO_WORLDS[name];
      const held = ammunition(stock, key, level);
      const after = assaults(key, level, held.power);
      return [name, {
        power: held.power, shots: held.shots, atPower: held.atPower, after,
        /** Ore of an average and of the longest assault, in days of the mine. */
        oreDays: after.shots / after.count * cost.ore / oreDayT,
        longestOreDays: after.most * cost.ore / oreDayT,
        /** The same hulls met as they land: the ground tank fires only there. */
        landed: assaults(key, level, held.power, 'landing'),
        landedOreDays: 0,
        landingBefore: landing(key, level, 1), landingAfter: landing(key, level, held.power),
      }];
    })) as Record<AmmoWorld, {
      power: number; shots: number; atPower: number; after: ReturnType<typeof assaults>;
      oreDays: number; longestOreDays: number; landed: ReturnType<typeof assaults>; landedOreDays: number;
      landingBefore: number; landingAfter: number;
    }>;
    for (const [name, world] of Object.entries(worlds)) {
      world.landedOreDays = world.landed.shots / world.landed.count * cost.ore / AMMO_WORLDS[name as AmmoWorld].oreDayT;
    }
    return { key, level, cost, before, worlds };
  }));
  return { rows };
}
