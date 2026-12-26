/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/BALANCE_LOG.md Round 43 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/DAT.md §14.88 */
import { canSettleWithHull, hullCarriesColonizer } from './colonization.js';
import { COLONY_MIN_SETTLERS, COLONY_SEED_STOCK, SURVIVAL_FOOD } from './recipes.js';
import { PEOPLE_NEEDS, VESS_EMERGENCY } from './crewSupplies.js';
import { weightedHeads } from './popv2.js';
import { emptyResidents, rations, residentTotals, type Residents } from './residents.js';
import type { ResourceBundle } from './resources.js';
import { PEOPLES } from './types.js';

/** Stores of a founding group, in tonnes for a group of humans. */
export interface Provisions { food: number; water: number; oxygen: number }
const FOUNDING: Provisions = {
  food: COLONY_SEED_STOCK.food_1!, water: COLONY_SEED_STOCK.water!, oxygen: COLONY_SEED_STOCK.oxygen!,
};

export interface SupplyLine {
  key: 'food' | 'cultured' | 'silicon' | 'cells' | 'water' | 'oxygen';
  tons: number;
  available: number;
  missing: number;
  /** Its absence never holds the departure: the Vess fall back on ordinary
   * food and silicon, and the Forged wait on standby. */
  optional?: true;
}

/** The stocks that each line of the supplies is read from. */
const LINE_SOURCES: Readonly<Record<SupplyLine['key'], readonly string[]>> = {
  cultured: ['food_3'], food: SURVIVAL_FOOD, silicon: ['silicon'], cells: ['fuel_cells'], water: ['water'], oxygen: ['oxygen'],
};

/** What each group takes from one stock, fitted to its peoples: the tonnes that
 * last as many days as `base` lasts the same number of humans. Cultured meals go
 * to the Vess. Missing ones are replaced by ordinary food and silicon. Meals of
 * any grade feed the humans, the simplest grade first. */
export function packProvisions(stock: Readonly<Record<string, number>>, groups: readonly Residents[], base: Provisions): {
  lines: SupplyLine[];
  draw: ResourceBundle;
} {
  const human = PEOPLE_NEEDS.human;
  const heads = { human: 0, forged: 0, vess: 0 };
  for (const group of groups) {
    const shares = rations(group);
    const all = shares.human + shares.forged + shares.vess;
    if (!(all > 0)) heads.human++;
    else for (const people of PEOPLES) heads[people] += shares[people] / all;
  }
  const fitted = (tons: number, need: 'water' | 'oxygen') =>
    PEOPLES.reduce((sum, people) => sum + (heads[people] * tons * PEOPLE_NEEDS[people][need]) / human[need], 0);
  const left: Record<string, number> = {};
  for (const [key, tons] of Object.entries(stock)) left[key] = Math.max(0, tons ?? 0);
  const draw: Record<string, number> = {};
  const lines: SupplyLine[] = [];
  const take = (key: SupplyLine['key'], tons: number, optional = false) => {
    if (!(tons > 1e-9)) return 0;
    const sources = LINE_SOURCES[key];
    const available = sources.reduce((sum, source) => sum + (left[source] ?? 0), 0);
    let due = tons;
    for (const source of sources) {
      const taken = Math.min(due, left[source] ?? 0);
      if (taken <= 0) continue;
      draw[source] = (draw[source] ?? 0) + taken;
      left[source]! -= taken;
      due -= taken;
    }
    const missing = due > 1e-9 ? due : 0;
    lines.push({ key, tons, available, missing, ...(optional && { optional: true as const }) });
    return missing;
  };
  const rationsOfVess = (heads.vess * base.food) / human.food;
  const unserved = take('cultured', rationsOfVess * PEOPLE_NEEDS.vess.cultured, true) / PEOPLE_NEEDS.vess.cultured;
  take('food', heads.human * base.food + unserved * VESS_EMERGENCY.food);
  take('silicon', unserved * VESS_EMERGENCY.silicon);
  take('cells', ((heads.forged * base.food) / human.food) * PEOPLE_NEEDS.forged.cells, true);
  take('water', fitted(base.water, 'water'));
  take('oxygen', fitted(base.oxygen, 'oxygen'));
  return { lines, draw: draw as ResourceBundle };
}

/** Provisions of a starting world, rounded to 10 kg. Water and air are not cut:
 * a mixed world only keeps them longer. The spare parts of the Forged come from
 * the silicon every starting world already has. */
export function starterProvisions(residents: Residents, human: Provisions): ResourceBundle {
  const shares = rations(residents);
  const days = human.food / (weightedHeads(residentTotals(residents)) * PEOPLE_NEEDS.human.food);
  const pack = (tonsPerDay: number) => Math.round(tonsPerDay * days * 100) / 100;
  const bundle: ResourceBundle = {
    food_1: shares.forged + shares.vess > 0 ? pack(shares.human * PEOPLE_NEEDS.human.food) : human.food,
    food_3: pack(shares.vess * PEOPLE_NEEDS.vess.cultured),
    fuel_cells: pack(shares.forged * PEOPLE_NEEDS.forged.cells),
    water: human.water, oxygen: human.oxygen,
  };
  for (const key of ['food_3', 'fuel_cells'] as const) if (!bundle[key]) delete bundle[key];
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

/** Hand what was drawn for several expeditions out to each of them, the Vess
 * served first. The parts of a resource add up to what was drawn. */
export function shareFoundingSupplies(draw: ResourceBundle, groups: readonly Residents[]): ResourceBundle[] {
  // With nothing in stock, each line is the whole need, every meal replaced.
  const needs = groups.map((group) => new Map(
    packProvisions({}, [group], FOUNDING).lines.map((line) => [line.key, line.tons] as const)));
  const of = (key: SupplyLine['key']) => needs.map((need) => need.get(key) ?? 0);
  const sum = (values: readonly number[]) => values.reduce((n, value) => n + value, 0);
  const meals = of('cultured');
  const eaten = Math.min(draw.food_3 ?? 0, sum(meals));
  const served = meals.map((tons) => (tons > 0 ? (eaten * tons) / sum(meals) : 0));
  const ordinary = of('food').map((tons, i) => {
    const due = tons - (served[i]! * VESS_EMERGENCY.food) / PEOPLE_NEEDS.vess.cultured;
    return due > 1e-9 ? due : 0;
  });
  const rest = (draw.food_3 ?? 0) - eaten;
  const weights: Partial<Record<keyof ResourceBundle, number[]>> = {
    food_1: ordinary, food_2: ordinary,
    food_3: served.map((tons, i) => tons + (rest > 0 ? (rest * ordinary[i]!) / sum(ordinary) : 0)),
    silicon: meals, fuel_cells: of('cells'), water: of('water'), oxygen: of('oxygen'),
  };
  const parts: ResourceBundle[] = groups.map(() => ({}));
  for (const [resource, tons] of Object.entries(draw) as [keyof ResourceBundle, number][]) {
    const weight = weights[resource]!;
    const all = sum(weight);
    let before = 0, reached = 0;
    weight.forEach((value, i) => {
      reached += value;
      const upTo = tons * (reached / all);
      if (upTo - before > 1e-12) parts[i]![resource] = upTo - before;
      before = upTo;
    });
  }
  return parts;
}

/** The lines of one expedition, read from its own part of the debit. Nothing
 * is sized again: the part is the stock, and a line is what that stock gives.
 * @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.98 */
export function takenLines(part: ResourceBundle, group: Residents): Pick<SupplyLine, 'key' | 'tons'>[] {
  return packProvisions(part, [group], FOUNDING).lines
    .map(({ key, tons, missing }) => ({ key, tons: tons - missing }))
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
  stock: Readonly<Record<string, { amount: number; ratePerDay: number }>>;
  /** The residents breathe from the stock, not from the sky. */
  breathes: boolean;
}
/** What one departure takes: the passengers of each expedition, then fuel by
 * type. A count of expeditions stands for groups of humans. */
export interface LaunchDraw {
  expeditions: number | readonly Residents[];
  fuel?: Readonly<Record<string, number>>;
}
export interface HomeShortage {
  key: SupplyLine['key'] | 'fuel';
  fuelType?: string;
  left: number;
  /** Game days at the current rate, null when the stock does not fall. */
  days: number | null;
}

/** The reserves that a departure leaves too low at home. It reads each line
 * that the travellers take, at the rate of the residents who stay. It informs
 * and never refuses. A load that the stock cannot give is refused elsewhere. */
export function homeAfterLaunch({ stock, breathes }: HomeReserves, { expeditions, fuel = {} }: LaunchDraw): HomeShortage[] {
  const low: HomeShortage[] = [];
  const amounts = Object.fromEntries(Object.entries(stock).map(([key, line]) => [key, line.amount]));
  const { lines, draw } = foundingSupplies(amounts, expeditions);
  if (!draw) return [];
  const taken = draw as Readonly<Record<string, number>>;
  for (const { key, available } of lines) {
    // A line with nothing to take changes nothing at home.
    if (!(available > 0) || (key === 'oxygen' && !breathes)) continue;
    let left = 0, rate = 0;
    for (const source of LINE_SOURCES[key]) {
      left += Math.max(0, stock[source]?.amount ?? 0) - (taken[source] ?? 0);
      rate += stock[source]?.ratePerDay ?? 0;
    }
    // A reserve drawn to its end reads zero, not the dust of the subtraction.
    if (left < 1e-9) left = 0;
    const days = stockRunway(left, rate);
    if (days !== null && days < HOME_RESERVE_WARNING_DAYS) low.push({ key, left, days });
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
