/** @spec docs/BACKLOG.md#O2-38 | docs/BALANCE_LOG.md Round 35 | docs/DESIGN_GUIDE.md §4.2 */
/** Off-line round: one basis for a person aboard and on a world, then range and
 * first departure by people. No database, no server, no serving path. */
import { ALL_HULL_KEYS, HULLS, MIN_CREW } from '../ships.js';
import {
  crewNeeds, crewOutlook, crewSize, PEOPLE_NEEDS, starterStores, storesAfter,
  SUPPLY_KEYS, STARTER_ALLOWANCE_DAYS, type Supplies, type Watch,
} from '../crewSupplies.js';
import { FINE_FOOD } from '../meals.js';
import { flightDrive, fuelAndStores } from '../flight.js';
import { weightedHeads } from '../popv2.js';
import { RECIPES } from '../recipes.js';
import { starterWorld } from './starterWorld.js';

export const CREW_BASES = { resident: PEOPLE_NEEDS.human.food, crew: 0.01 } as const;
export const CREWS: Record<string, Watch> = {
  human: { human: 1, forged: 0, vess: 0 },
  forged: { human: 0, forged: 1, vess: 0 },
  vess: { human: 0, forged: 0, vess: 1 },
  mixed: { human: 1, forged: 1, vess: 1 },
};
const total = (s: Supplies) => SUPPLY_KEYS.reduce((sum, key) => sum + s[key], 0);

/** Days the opening food and water of a starter world last, per basis. */
export function basisRound(samples = 1024) {
  const worlds = Array.from({ length: samples }, (_, i) => starterWorld(i));
  return Object.entries(CREW_BASES).map(([basis, ration]) => {
    const days = worlds.map((w) => {
      const draw = weightedHeads(w.pyramid) * ration;
      return Math.min(w.stock.food_1!, w.stock.water!) / draw;
    }).sort((a, b) => a - b);
    const daily = weightedHeads(worlds[0]!.pyramid) * ration;
    return { basis, ration, dailyT: daily, shortest: days[0]!, median: days[Math.floor(samples / 2)]!,
      longest: days.at(-1)!, crewCargoS: HULLS.cargo_s.survivalCrewDays * ration };
  });
}

/** Rated provisions of every hull at minimum crew, one people at a time. */
export function enduranceRound() {
  return ALL_HULL_KEYS.flatMap((hull) => {
    const { size, survivalCrewDays, containers } = HULLS[hull];
    return Object.entries(CREWS).filter(([name]) => name !== 'mixed').map(([people, one]) => {
      const hands = MIN_CREW[size];
      const watch = { human: one.human * hands, forged: one.forged * hands, vess: one.vess * hands };
      const load = starterStores(watch, survivalCrewDays);
      const drive = flightDrive({ hullCategory: HULLS[hull].category, hullSize: size, engineType: 'hot',
        containers, used: 0, accessories: [], upgrades: {}, conversions: {} }, 0, false, 86_400_000)!;
      const passage = fuelAndStores({ hullCategory: HULLS[hull].category, hullSize: size, engineType: 'hot',
        containers, used: 0, accessories: [], upgrades: {}, conversions: {} }, drive,
      { engineType: 'hot', fuel: { hot: drive.tank }, crewPeople: watch, survival: load });
      return { hull, people, kg: total(load) * 1000, days: passage.crewDays!,
        crewRangePc: passage.crewRange!, fuelRangePc: passage.fuelRange!,
        limit: passage.crewRange! < passage.fuelRange! ? passage.limiting! : 'fuel' };
    });
  });
}

/** Can the first pilot leave, on the former stores and on the allowance? */
export function departureRound() {
  const former = { [FINE_FOOD.human]: 2, water: 2, oxygen: 2 };
  const meal = RECIPES.food_3.inputs.silicon! / RECIPES.food_3.outputs.food_3!;
  const cell = RECIPES.cells_from_temperate.inputs.silicon! / RECIPES.cells_from_temperate.outputs.fuel_cells!;
  return Object.entries(CREWS).map(([people, watch]) => {
    const pack = starterStores(watch);
    const end = crewOutlook(pack, watch).next!;
    const daily = crewNeeds(watch);
    return { people, heads: crewSize(watch), formerNext: crewOutlook(former, watch).next,
      formerStandby: crewOutlook(former, watch).standby, allowanceDays: end.days, first: end,
      allowanceKg: total(pack) * 1000, refillKg: total(starterStores(watch, HULLS.cargo_s.survivalCrewDays)) * 1000,
      siliconKgPerDay: 1000 * (daily.cells * cell + watch.vess * PEOPLE_NEEDS.vess.food * meal),
      left: storesAfter(pack, watch, STARTER_ALLOWANCE_DAYS) };
  });
}

export const crewRound = () => ({ basis: basisRound(), endurance: enduranceRound(), departure: departureRound() });
