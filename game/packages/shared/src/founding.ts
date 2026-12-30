/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2/§12 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/DAT.md §14.88 */
import { canSettleWithHull, hullCarriesColonizer } from './colonization.js';
import { closedPantry, FINE_FOOD, FOODS, mealDays, mealsOf, packMeals, serveMeals, STAPLE_FOOD, type FoodStock, type Meals } from './meals.js';
import { COLONY_MIN_SETTLERS, COLONY_SEED_STOCK } from './recipes.js';
import { PEOPLE_NEEDS } from './crewSupplies.js';
import { weightedHeads } from './popv2.js';
import { emptyResidents, hasLivingResidents, rations, residentTotals, type Residents } from './residents.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import { afterSchool, type SchoolUse } from './school.js';
import { PEOPLES } from './types.js';

/** Stores of a founding group, in tonnes for a group of humans. The food is in
 * real meals: what is loaded weighs more when it is not their fine food. */
export interface Provisions { food: number; water: number; oxygen: number }
const FOUNDING: Provisions = {
  food: COLONY_SEED_STOCK[FINE_FOOD.human]!, water: COLONY_SEED_STOCK.water!, oxygen: COLONY_SEED_STOCK.oxygen!,
};

export interface SupplyLine {
  key: 'food' | 'cells' | 'water' | 'oxygen';
  /** Tonnes, or real meals for the food. */
  tons: number;
  available: number;
  missing: number;
  /** The tonnes of each food that make these meals. */
  foods?: FoodStock;
  /** Its absence never holds the departure: the Forged wait on standby. */
  optional?: true;
}

/** The stock that a line is read from, the food apart. */
const LINE_SOURCE: Readonly<Record<Exclude<SupplyLine['key'], 'food'>, ResourceId>> = {
  cells: 'fuel_cells', water: 'water', oxygen: 'oxygen',
};

/** The full load of some groups: what lasts as many days as `base` lasts the
 * same number of humans. */
function loadOf(groups: readonly Residents[], base: Provisions) {
  const human = PEOPLE_NEEDS.human;
  const heads = { human: 0, forged: 0, vess: 0 };
  for (const group of groups) {
    const shares = rations(group);
    const all = shares.human + shares.forged + shares.vess;
    if (all > 0) for (const people of PEOPLES) heads[people] += shares[people] / all;
    // An unspecified party stands for humans. A real party of worn chassis takes nothing.
    else if (!group.forged.seniors) heads.human++;
  }
  const fitted = (tons: number, need: 'water' | 'oxygen') =>
    PEOPLES.reduce((sum, people) => sum + (heads[people] * tons * PEOPLE_NEEDS[people][need]) / human[need], 0);
  const days = base.food / human.food;
  const meals: Meals = { human: heads.human * base.food, vess: heads.vess * days * PEOPLE_NEEDS.vess.food };
  return { meals, cells: heads.forged * days * PEOPLE_NEEDS.forged.cells,
    water: fitted(base.water, 'water'), oxygen: fitted(base.oxygen, 'oxygen') };
}

/** What each group takes from one stock, fitted to its peoples. The food follows
 * the order of the table: the fine food of each people, then staple rations,
 * then what the other people leaves of its fine food. */
export function packProvisions(stock: Readonly<Record<string, number>>, groups: readonly Residents[], base: Provisions): {
  lines: SupplyLine[];
  draw: ResourceBundle;
} {
  const load = loadOf(groups, base);
  const draw: ResourceBundle = {};
  const lines: SupplyLine[] = [];
  const tons = mealsOf(load.meals);
  if (tons > 1e-9) {
    const { draw: foods, short } = packMeals(stock, load.meals);
    // The days of a store whose day is this whole load: how many loads it holds.
    lines.push({ key: 'food', tons, available: mealDays(stock, load.meals) * tons, missing: short, foods });
    Object.assign(draw, foods);
  }
  for (const key of ['cells', 'water', 'oxygen'] as const) {
    const wanted = load[key], resource = LINE_SOURCE[key];
    if (!(wanted > 1e-9)) continue;
    const available = Math.max(0, stock[resource] ?? 0), taken = Math.min(wanted, available);
    if (taken > 0) draw[resource] = taken;
    lines.push({ key, tons: wanted, available, missing: wanted - taken > 1e-9 ? wanted - taken : 0,
      ...(key === 'cells' && { optional: true as const }) });
  }
  return { lines, draw };
}

/** Provisions of a starting world, rounded to 10 kg: staple rations for the
 * humans, their fine food for the Vess. The tonnes did not change with the value
 * of the foods (owner, 2026-12-27), so the humans have fewer days of meals. Water and air are not cut:
 * a mixed world only keeps them longer. The spare parts of the Forged come from
 * the silicon every starting world already has. */
export function starterProvisions(residents: Residents, human: Provisions): ResourceBundle {
  const shares = rations(residents);
  const days = human.food / (weightedHeads(residentTotals(residents)) * PEOPLE_NEEDS.human.food);
  const pack = (tonsPerDay: number) => Math.round(tonsPerDay * days * 100) / 100;
  const bundle: ResourceBundle = {
    [STAPLE_FOOD]: shares.forged + shares.vess > 0 ? pack(shares.human * PEOPLE_NEEDS.human.food) : human.food,
    [FINE_FOOD.vess]: pack(shares.vess * PEOPLE_NEEDS.vess.food),
    fuel_cells: pack(shares.forged * PEOPLE_NEEDS.forged.cells),
    water: human.water, oxygen: human.oxygen,
  };
  for (const key of [FINE_FOOD.vess, 'fuel_cells'] as const) if (!bundle[key]) delete bundle[key];
  return bundle;
}

/** What the founding supplies take from a stock. The draw is null as soon as a
 * line that keeps someone alive is short: a partial load never leaves. */
export function foundingSupplies(stock: Readonly<Record<string, number>>, expeditions: number | readonly Residents[] = 1): {
  lines: SupplyLine[];
  draw: ResourceBundle | null;
} {
  const groups = typeof expeditions === 'number' ? Array.from({ length: expeditions }, emptyResidents) : expeditions;
  const { lines, draw } = packProvisions(stock, groups, FOUNDING);
  return { lines, draw: lines.some((line) => line.missing && !line.optional) ? null : draw };
}

/** Hand what was drawn for several expeditions out to each of them: the plates
 * of each people, shared by the need of each group. The parts of a resource add
 * up to what was drawn. */
export function shareFoundingSupplies(draw: ResourceBundle, groups: readonly Residents[]): ResourceBundle[] {
  const loads = groups.map((group) => loadOf([group], FOUNDING));
  const sum = (values: readonly number[]) => values.reduce((n, value) => n + value, 0);
  const total: Meals = { human: sum(loads.map((load) => load.meals.human)), vess: sum(loads.map((load) => load.meals.vess)) };
  const { eaten } = serveMeals(total, closedPantry({ ...draw }));
  const weights: Partial<Record<ResourceId, number[]>> = {
    fuel_cells: loads.map((load) => load.cells), water: loads.map((load) => load.water), oxygen: loads.map((load) => load.oxygen),
  };
  for (const food of FOODS) weights[food] = loads.map(({ meals }) => (['human', 'vess'] as const).reduce((tons, diner) =>
    tons + (total[diner] > 0 ? ((eaten[diner][food] ?? 0) * meals[diner]) / total[diner] : 0), 0));
  const parts: ResourceBundle[] = groups.map(() => ({}));
  for (const [resource, tons] of Object.entries(draw) as [ResourceId, number][]) {
    const weight = weights[resource]!;
    const all = sum(weight);
    let before = 0, reached = 0;
    weight.forEach((value, i) => {
      reached += value;
      const upTo = all > 0 ? tons * (reached / all) : tons;
      if (upTo - before > 1e-12) parts[i]![resource] = upTo - before;
      before = upTo;
    });
  }
  return parts;
}

/** The lines of one expedition, read from its own part of the debit. Nothing
 * is sized again: the part is the stock, and a line is what that stock gives.
 * @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.98 */
export function takenLines(part: ResourceBundle, group: Residents): Pick<SupplyLine, 'key' | 'tons' | 'foods'>[] {
  return packProvisions(part, [group], FOUNDING).lines
    .map(({ key, tons, missing, foods }) => ({ key, tons: tons - missing, ...(foods && { foods }) }))
    .filter((line) => line.tons > 1e-9);
}

/** A hull that can found a world on arrival. */
export function isExpedition(ship: {
  category: string; size: string | null; items: readonly string[] | null | undefined; settlers: number;
}): boolean {
  return canSettleWithHull(ship) &&
    hullCarriesColonizer(ship.items) &&
    ship.settlers >= COLONY_MIN_SETTLERS;
}

/** Under this many game days of one good, a departure says that too little stays
 * at home. [TUNE] It covers the flight, the landing work of the colony and the
 * time to open a farm or a well after it. */
export const HOME_RESERVE_WARNING_DAYS = 14;

/** Game days before a stock is empty at its current rate, null when it holds. */
export function stockRunway(amount: number, ratePerDay: number): number | null {
  return ratePerDay < -1e-9 ? Math.max(0, amount) / -ratePerDay : null;
}

/** The home world as its own screen reads it. */
export interface HomeReserves {
  /** Exact census where known, separate from the passengers already aboard. */
  residents?: Residents;
  stock: Readonly<Record<string, { amount: number; ratePerDay: number }>>;
  /** The residents breathe from the stock, not from the sky. */
  breathes: boolean;
  /** What the residents eat a day and what each food receives (`worldTable`). */
  table: { needs: Meals; arrivals: FoodStock; guests?: Meals; training?: SchoolUse };
}
/** What one departure takes: the passengers of each expedition, then fuel by
 * type. A count of expeditions stands for groups of humans. */
export interface LaunchDraw {
  expeditions: number | readonly Residents[];
  fuel?: Readonly<Record<string, number>>;
}
export interface HomeShortage {
  /** Only the Forged at home depend on this reserve. */
  forgedOnly?: true;
  key: SupplyLine['key'] | 'fuel';
  fuelType?: string;
  /** Tonnes, or real meals for the food. */
  left: number;
  /** Game days at the current rate, null when the stock does not fall. */
  days: number | null;
}

/** The reserves that a departure leaves too low at home. It reads each line
 * that the travellers take, at the rate of the residents who stay. It informs
 * and never refuses. A load that the stock cannot give is refused elsewhere. */
export function homeAfterLaunch({ stock, breathes, table, residents }: HomeReserves, { expeditions, fuel = {} }: LaunchDraw): HomeShortage[] {
  const low: HomeShortage[] = [];
  const living = !residents || hasLivingResidents(residents);
  const amounts = Object.fromEntries(Object.entries(stock).map(([key, line]) => [key, line.amount]));
  const { lines, draw } = foundingSupplies(amounts, expeditions);
  if (!draw) return [];
  const taken = draw as Readonly<Record<string, number>>;
  for (const { key, available } of lines) {
    // A line with nothing to take changes nothing at home.
    if (!(available > 0) || (key === 'oxygen' && !breathes)) continue;
    if (!living && (key === 'food' || key === 'oxygen' || !residents.forged.actives)) continue;
    const rest = (source: string) => {
      const left = Math.max(0, stock[source]?.amount ?? 0) - (taken[source] ?? 0);
      // A reserve drawn to its end reads zero, not the dust of the subtraction.
      return left < 1e-9 ? 0 : left;
    };
    if (key === 'food') {
      const meals = mealsOf(table.needs);
      const kept: FoodStock = Object.fromEntries(FOODS.map((food) => [food, rest(food)]));
      const days = meals > 0 ? mealDays(afterSchool(kept, table.training), table.needs, table.arrivals, table.guests) : Infinity;
      if (days < HOME_RESERVE_WARNING_DAYS) low.push({ key, left: mealDays(kept, table.needs) * meals, days });
      continue;
    }
    const source = LINE_SOURCE[key];
    const left = rest(source);
    const cells = key === 'cells' ? table.training : undefined;
    const days = stockRunway(cells ? afterSchool({ fuel_cells: left }, cells).fuel_cells! : left,
      (stock[source]?.ratePerDay ?? 0) + (cells?.cellsPerDay ?? 0));
    if (days !== null && days < HOME_RESERVE_WARNING_DAYS)
      low.push({ key, left, days, ...(!living && { forgedOnly: true as const }) });
  }
  for (const [fuelType, taken] of Object.entries(fuel)) {
    if (taken <= 1e-9) continue;
    const line = stock['fuel_' + fuelType] ?? { amount: 0, ratePerDay: 0 };
    const left = Math.max(0, line.amount - taken), days = stockRunway(left, line.ratePerDay);
    // An empty port cannot send the next ship, even when nothing else burns there.
    if (left < 0.05 || (days !== null && days < HOME_RESERVE_WARNING_DAYS)) low.push({ key: 'fuel', fuelType, left, days });
  }
  return low;
}
