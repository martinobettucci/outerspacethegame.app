/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_GUIDE.md §§3.2, 6, 8, 11.5 | docs/BALANCE_LOG.md Rounds 64–66 */
import {
  ALL_RESOURCE_IDS, BUILDINGS, EFFICIENCY_MU, industryEfficiency, flightDrive, FUEL_RATE_MAX, FUEL_RATE_MIN,
  GAME_DAY_SECONDS, HARVEST_D_SAFE_PC, harvestYieldPerDay, hoverIdleFuelUPerDay, HULLS, jobsOptimal,
  JUNK_SCOOP_COOLDOWN_HOURS, junkScoop, MIN_CREW, NOX_MATERIAL, NOX_PULL_HOURS, NOX_PULL_T, noxWearPerDay,
  POD_PRICE_BASE_T, podPrices, RECIPES, REPAIR_STEEL_T_PER_HP, RESOURCES, STAR_FUELS, STARTER_POP,
  type BuildingKey, type FuelRates, type ResourceBundle, type ResourceId,
} from '@atg/shared';

type Days = Record<ResourceId, number>;

/** Person-days per batch at the peak of an ordinary starter's staffed line. */
function work(key: BuildingKey) {
  const posts = jobsOptimal(key, 1, STARTER_POP);
  const hands = Math.round(posts * EFFICIENCY_MU);
  return hands / (BUILDINGS[key].batchesPerDayByLevel![0] * industryEfficiency(hands / posts));
}

/** One bare small freighter, one day's nominal range to the site. Bring a
 * full tank back from the safe harvesting distance. Pay for both legs and
 * the station keeping. Use this same energy cost to deliver one full hold. */
function carriage() {
  const hull = HULLS.cargo_s;
  const pc = hull.speedPcPerDay;
  const drive = (used: number) => flightDrive({ hullCategory: hull.category, hullSize: hull.size,
    containers: hull.containers, used, engineType: 'hot', accessories: [], conversions: {}, upgrades: {} },
  0, false, GAME_DAY_SECONDS * 1000)!;
  const empty = drive(0), loaded = drive(hull.containers);
  const idle = hoverIdleFuelUPerDay(hull.category, hull.size);
  const days = 2 * pc / empty.speed + empty.tank / (harvestYieldPerDay(HARVEST_D_SAFE_PC) - idle);
  const fuel = MIN_CREW.s * days / (empty.tank - 2 * pc * empty.burnPerPc);
  const crew = MIN_CREW.s * (pc / empty.speed + pc / loaded.speed);
  const freight = (crew + pc * (empty.burnPerPc + loaded.burnPerPc) * fuel) / hull.containers;
  return { fuel, freight, idle };
}

/** All inputs are made on site. Only the finished tonne pays carriage.
 * Choose the least costly working line when more than one makes a good.
 * Fuel has already travelled in the tank. No price list to keep in sync. */
export function referenceDays(): Days {
  const { fuel, freight, idle } = carriage();
  const hull = HULLS.cargo_s;
  const cache: ResourceBundle = {};
  function source(good: ResourceId): number {
    if (good === NOX_MATERIAL) {
      const steel = noxWearPerDay(hull.armorHp, false) * REPAIR_STEEL_T_PER_HP;
      return NOX_PULL_HOURS / 24 / NOX_PULL_T * (MIN_CREW.s + idle * fuel + steel * local('steel_l'));
    }
    switch (RESOURCES[good].tier) {
      case 'basic': return work('mine');
      case 'crystal': return work('crystal_extractor');
      case 'propulsion': return fuel;
      case 'salvage': {
        const { load } = junkScoop(Infinity, [], { containers: hull.containers, cargo: {} });
        return MIN_CREW.s * JUNK_SCOOP_COOLDOWN_HOURS / 24 / load;
      }
      case 'refined': {
        const choices = Object.values(RECIPES).flatMap(({ inputs, outputs, buildings }) => {
          const yieldT = outputs[good];
          if (!yieldT) return [];
          const bill = (Object.keys(inputs) as ResourceId[]).reduce((sum, id) => sum + inputs[id]! * local(id), 0);
          return buildings.map(key => (bill + work(key)) / yieldT);
        });
        return Math.min(...choices);
      }
    }
  }
  function local(good: ResourceId): number {
    return cache[good] ??= source(good);
  }
  return Object.fromEntries(ALL_RESOURCE_IDS.map(id => {
    const days = local(id) + (RESOURCES[id].tier === 'propulsion' ? 0 : freight);
    if (!Number.isFinite(days) || days <= 0) throw new RangeError('Missing production rule for ' + id);
    return [id, days];
  })) as Days;
}

const days = referenceDays();

// [TUNE] Rounds 64–66. Ratios span at most 1/4 to 4. After blending
// and rounding to two significant digits the swing stays below 1.46.
const WORK_WEIGHT = 0.9;
const BASKET_RANGE = [POD_PRICE_BASE_T / 2, POD_PRICE_BASE_T * 2] as const;
const DIGITS = 2;

/** A ratio of days and a ratio of basket prices, both in fuel per good. */
export function blend(reference: number, market: number, weight: number) {
  return reference ** weight * market ** (1 - weight);
}

export function balancedRates(
  stock: ResourceBundle, weight = WORK_WEIGHT, [low, high]: readonly [number, number] = BASKET_RANGE,
): FuelRates {
  const prices = podPrices(stock);
  const basket = (id: ResourceId) => Math.max(low, Math.min(prices[id], high));
  return Object.fromEntries(ALL_RESOURCE_IDS.map(good => [good, Object.fromEntries(STAR_FUELS.map(fuel => {
    const rate = blend(days[good] / days[fuel], basket(fuel) / basket(good), weight);
    return [fuel, Math.min(FUEL_RATE_MAX, Math.max(FUEL_RATE_MIN, Number(rate.toPrecision(DIGITS))))];
  }))])) as FuelRates;
}
