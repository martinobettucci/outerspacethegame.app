/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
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
  const take = (key: SupplyLine['key'], tons: number, sources: readonly string[], optional = false) => {
    if (!(tons > 1e-9)) return 0;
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
  const unserved = take('cultured', rationsOfVess * PEOPLE_NEEDS.vess.cultured, ['food_3'], true) / PEOPLE_NEEDS.vess.cultured;
  take('food', heads.human * base.food + unserved * VESS_EMERGENCY.food, SURVIVAL_FOOD);
  take('silicon', unserved * VESS_EMERGENCY.silicon, ['silicon']);
  take('cells', ((heads.forged * base.food) / human.food) * PEOPLE_NEEDS.forged.cells, ['fuel_cells'], true);
  take('water', fitted(base.water, 'water'), ['water']);
  take('oxygen', fitted(base.oxygen, 'oxygen'), ['oxygen']);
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

/** A hull that can found a world on arrival. */
export function isExpedition(ship: {
  category: string; size: string | null; items: readonly string[] | null | undefined; settlers: number;
}): boolean {
  return canSettleWithHull(ship) &&
    hullCarriesColonizer(ship.items) &&
    ship.settlers >= COLONY_MIN_SETTLERS;
}
