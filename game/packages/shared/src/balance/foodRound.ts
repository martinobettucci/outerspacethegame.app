/** @spec docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 | docs/DESIGN_GUIDE.md §2.3/§4.2/§5.1 */
/** Off-line round: how long a starting world eats under the values of the foods,
 * what its first farm feeds, and how many residents each level of a farm feeds
 * with the resources a world has. No database, no server. */
import { BUILDINGS, BUILD_HOURS_BY_LEVEL } from '../buildings.js';
import { farmLineLimit, shareBatches } from '../farmLines.js';
import { starterProvisions } from '../founding.js';
import { DINERS, FOODS, FOOD_VALUE, localBalance, mealDays, mealsOf, serveMeals, closedPantry, type Diner, type FoodId, type FoodStock, type Meals } from '../meals.js';
import { RECIPES } from '../recipes.js';
import { headcount, residentNeeds, residentsOf, residentTotals, type Residents } from '../residents.js';
import { ALL_RESOURCE_IDS, resolveCost, type ResourceBundle, type ResourceId } from '../resources.js';
import { TECH_NODES } from '../techtree.js';
import { mass, starterWorld } from './starterWorld.js';

const spread = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b), at = (p: number) => v[Math.max(0, Math.ceil(p * v.length) - 1)] ?? null;
  return { n: v.length, min: v[0] ?? null, p10: at(0.1), median: at(0.5), p90: at(0.9) };
};
/** The resource that tells one food from another at the farm. */
export const FARM_SOURCE = Object.fromEntries(FOODS.map((food) => [food,
  (Object.keys(RECIPES[food].inputs) as ResourceId[]).find((id) => id !== 'carbon' && id !== 'water')!])) as Record<FoodId, ResourceId>;

/** The people of a starting world, whole or of one people only. */
export const STARTS = ['human', 'vess', 'forged', 'mixed'] as const;
export type Start = (typeof STARTS)[number];

/** One starting world with the stock the game gives to these residents. */
export function startOf(index: number, start: Start) {
  const human = starterWorld(index), mixed = starterWorld(index, true);
  const totals = residentTotals(mixed.folk!);
  const none = { children: 0, actives: 0, seniors: 0 };
  const folk: Residents = start === 'mixed' ? mixed.folk!
    : start === 'forged' ? residentsOf(totals, { forged: totals, vess: none })
    : residentsOf(totals, start === 'vess' ? { vess: totals } : {});
  const { food_1: food, water, oxygen } = human.stock;
  const stock: ResourceBundle = { ...human.stock };
  delete stock.food_1;
  Object.assign(stock, starterProvisions(folk, { food: food!, water: water!, oxygen: oxygen! }));
  return { folk, stock, deposits: human.deposits, needs: residentNeeds(folk, false, 0).meals };
}

/** The first farm of a starting world: paid from the starting stock, it makes
 * the food of a resource that every starting world has. */
export function firstFarm(stock: ResourceBundle, needs: Meals, food: FoodId) {
  const left: ResourceBundle = { ...stock };
  let paid = true;
  for (const bill of [TECH_NODES.farm.unlockCost, BUILDINGS.farm.placementCost])
    for (const [id, tons] of Object.entries(resolveCost(bill, 'temperate')) as [ResourceId, number][]) {
      left[id] = (left[id] ?? 0) - tons;
      if (left[id]! < -1e-9) paid = false;
    }
  const opensAt = BUILD_HOURS_BY_LEVEL[0] / 24;
  const inputs = RECIPES[food].inputs as Partial<Record<ResourceId, number>>;
  // What the stock alone allows, before any mine.
  const batches = Math.max(0, Math.min(...(Object.entries(inputs) as [ResourceId, number][]).map(([id, n]) => (left[id] ?? 0) / n)));
  const { served } = serveMeals(needs, closedPantry({ [food]: BUILDINGS.farm.batchesPerDayByLevel![0]! }));
  return { paid, opensAt, batches, days: opensAt + mealDays({ ...stockFoods(stock), [food]: (stock[food] ?? 0) + batches }, needs),
    feeds: mealsOf(needs) > 0 ? mealsOf(served) / mealsOf(needs) : 1 };
}
const stockFoods = (stock: ResourceBundle): FoodStock => Object.fromEntries(FOODS.map((food) => [food, stock[food] ?? 0]));

export function startRound(samples = 1024) {
  return Object.fromEntries(STARTS.map((start) => {
    const worlds = Array.from({ length: samples }, (_, i) => startOf(i, start));
    const eaters = worlds.filter((w) => mealsOf(w.needs) > 0);
    const farms = eaters.map((w) => firstFarm(w.stock, w.needs, 'food_3'));
    return [start, { residents: spread(worlds.map((w) => headcount(residentTotals(w.folk)))), stock: spread(worlds.map((w) => mass(w.stock))),
      foodDays: spread(eaters.map((w) => mealDays(stockFoods(w.stock), w.needs))),
      farm: { paid: farms.filter((f) => f.paid).length, opensAtDay: farms[0]?.opensAt ?? null,
        days: spread(farms.map((f) => f.days)), feeds: spread(farms.map((f) => f.feeds)) } }];
  })) as Record<Start, { residents: ReturnType<typeof spread>; stock: ReturnType<typeof spread>; foodDays: ReturnType<typeof spread>;
    farm: { paid: number; opensAtDay: number | null; days: ReturnType<typeof spread>; feeds: ReturnType<typeof spread> } }>;
}

/** Residents by people, for a thousand heads that each weigh one ration. */
export const CROWDS: Readonly<Record<string, Meals>> = {
  humans: residentNeeds(residentsOf({ children: 0, actives: 1000, seniors: 0 }, {}), false, 0).meals,
  vess: residentNeeds(residentsOf({ children: 0, actives: 1000, seniors: 0 }, { vess: { actives: 1000 } }), false, 0).meals,
  half: residentNeeds(residentsOf({ children: 0, actives: 1000, seniors: 0 }, { vess: { actives: 500 } }), false, 0).meals,
};

const subsets = <T>(items: readonly T[]): T[][] => items.reduce<T[][]>((all, item) => [...all, ...all.map((s) => [...s, item])], [[]]);

/** The most residents one farm at its best staff feeds, with the sources that a
 * world has. `flow` limits each source to so many tonnes a day. */
export function farmFeeds(level: 1 | 2 | 3, sources: readonly FoodId[], crowd: Meals, flow?: number) {
  const capacity = BUILDINGS.farm.batchesPerDayByLevel![level - 1]!;
  let best = { residents: 0, lines: [] as FoodId[] };
  for (const lines of subsets(sources)) {
    if (!lines.length || lines.length > farmLineLimit(level)) continue;
    const budget = flow === undefined ? {} : Object.fromEntries(lines.map((food) => [FARM_SOURCE[food], flow]));
    const { batches } = shareBatches(capacity, lines.map((food) => RECIPES[food].inputs as Partial<Record<ResourceId, number>>), budget);
    const harvest: FoodStock = Object.fromEntries(lines.map((food, i) => [food, batches[i]!]));
    const fed = (n: number) => {
      const day = localBalance(harvest, { human: crowd.human * n, vess: crowd.vess * n });
      return DINERS.every((diner) => day[diner] >= 1 - 1e-9);
    };
    let low = 0, high = (4 * capacity) / mealsOf(crowd);
    for (let i = 0; i < 60; i++) { const n = (low + high) / 2; if (fed(n)) low = n; else high = n; }
    if (low * 1000 > best.residents + 1e-6) best = { residents: low * 1000, lines };
  }
  return best;
}

/** Every level, every choice of sources and every crowd. */
export function farmRound() {
  return subsets(FOODS).filter((s) => s.length).map((sources) => ({
    sources: sources.map((food) => FARM_SOURCE[food]),
    ...Object.fromEntries(Object.entries(CROWDS).map(([name, crowd]) => [name, {
      levels: ([1, 2, 3] as const).map((level) => farmFeeds(level, sources, crowd)),
      best: Object.fromEntries(DINERS.map((diner) => [diner, bestValue(sources, diner)])),
    }])),
  }));
}
/** The best value that a people finds in some foods, zero without any. */
export const bestValue = (foods: readonly FoodId[], diner: Diner) => Math.max(0, ...foods.map((food) => FOOD_VALUE[food][diner]));
/** The foods that a farm can make from the deposits of a world. */
export const foodsFrom = (deposits: Iterable<ResourceId>): FoodId[] => {
  const found = new Set(deposits);
  return FOODS.filter((food) => found.has(FARM_SOURCE[food]));
};

export function foodRound(samples = 1024) {
  if (!ALL_RESOURCE_IDS.includes(FARM_SOURCE.food_1)) throw new Error('A food without a resource of its own');
  return { samples, sources: FARM_SOURCE, starts: startRound(samples), farms: farmRound() };
}
