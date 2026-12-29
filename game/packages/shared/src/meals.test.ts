/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §9/§12 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  bestFed, closedPantry, DINERS, FINE_FOOD, flowingPantry, FOOD_VALUE, foodOrder, foodRoom, FOODS, localBalance, mealDays, mealOutlook, mealsOf, packMeals,
  serveMeals, STAPLE_FOOD, type FoodStock, type Meals,
} from './meals.js';
import { computeRates, worldTable } from './production.js';
import { residentsOf } from './residents.js';
import { SeededStream } from './rng.js';

const PACKAGES = join(dirname(fileURLToPath(import.meta.url)), '../..');
function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'captures', 'public', 'test-results'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.(ts|tsx|mjs|js|sql)$/.test(entry.name)) yield path;
  }
}

describe('one table of the value of each food', () => {
  it('holds the figures of the owner', () => {
    expect(FOOD_VALUE).toEqual({
      food_1: { human: 0.75, vess: 0.75 }, food_2: { human: 1, vess: 0.5 }, food_3: { human: 0.5, vess: 1 },
    });
    expect(FINE_FOOD).toEqual({ human: 'food_2', vess: 'food_3' });
    expect(STAPLE_FOOD).toBe('food_1');
    expect(foodOrder('human')).toEqual(['food_2', 'food_1', 'food_3']);
    expect(foodOrder('vess')).toEqual(['food_3', 'food_1', 'food_2']);
    expect(FOODS.map(bestFed)).toEqual([null, 'human', 'vess']);
  });
  it('is the only one in the game', () => {
    const second: string[] = [];
    for (const path of sources(PACKAGES)) {
      // The tests and their fixtures write amounts of food by people, never a value the game reads.
      if (path.endsWith('shared/src/meals.ts') || /\.test\.tsx?$|\/testkit\//.test(path)) continue;
      const text = readFileSync(path, 'utf8');
      // A people with a share beside a food, or a constant named like a second table.
      if (/food_[123]['"]?\s*[:,]\s*\{\s*(human|vess)\s*:\s*[\d.]/.test(text)
        || /(human|vess)['"]?\s*[:,]\s*\{\s*food_[123]\s*:\s*0?\.\d/.test(text)
        || /\b(FOOD|MEAL|STAPLE|CULTURED|PRESERVED)_(VALUE|FACTOR|WORTH|YIELD|EFFICIENCY)\w*\s*(:[^=\n]*)?=\s*[\d{]/.test(text)
        || /VESS_EMERGENCY/.test(text)) second.push(relative(PACKAGES, path));
    }
    expect(second).toEqual([]);
  });
});

const DAY: Meals = { human: 1, vess: 1 };
const table = (needs: Meals, stock: FoodStock) => serveMeals(needs, closedPantry({ ...stock }));

describe('the order at the table', () => {
  it('gives each people its fine food first', () => {
    expect(table(DAY, { food_1: 9, food_2: 9, food_3: 9 })).toEqual({
      served: { human: 1, vess: 1 }, eaten: { human: { food_2: 1 }, vess: { food_3: 1 } } });
  });
  it('then the staple rations, which weigh more for the same meals', () => {
    const { served, eaten } = table(DAY, { food_1: 9, food_2: 0.4 });
    expect(served).toEqual({ human: 1, vess: 1 });
    expect(eaten.human).toEqual({ food_2: 0.4, food_1: expect.closeTo(0.6 / 0.75, 12) });
    expect(eaten.vess.food_1).toBeCloseTo(1 / 0.75, 12);
  });
  it('shares staple rations by what each people still lacks', () => {
    // The humans lack a quarter of what the Vess lack.
    const { served, eaten } = table(DAY, { food_1: 1, food_2: 0.75 });
    expect(eaten.human.food_1! / eaten.vess.food_1!).toBeCloseTo(0.25, 12);
    expect(served.human).toBeCloseTo(0.75 + 0.2 * 0.75, 12);
    expect(served.vess).toBeCloseTo(0.8 * 0.75, 12);
  });
  it('gives the fine food of the other people last, and only what it leaves', () => {
    const { served, eaten } = table(DAY, { food_2: 1.6 });
    expect(eaten).toEqual({ human: { food_2: 1 }, vess: { food_2: expect.closeTo(0.6, 12) } });
    expect(served.vess).toBeCloseTo(0.3, 12);
    expect(table(DAY, { food_2: 0.9 }).eaten.vess).toEqual({});
  });
  it('never feeds more than the need, and creates no meal', () => {
    const rng = new SeededStream('o5-27', 'table');
    for (let i = 0; i < 500; i++) {
      const needs = { human: rng.uniform(0, 2), vess: rng.uniform(0, 2) };
      const stock = { food_1: rng.uniform(0, 2), food_2: rng.uniform(0, 2), food_3: rng.uniform(0, 2) };
      const { served, eaten } = table(needs, stock);
      for (const diner of DINERS) {
        expect(served[diner]).toBeLessThanOrEqual(needs[diner] + 1e-9);
        expect(FOODS.reduce((sum, food) => sum + (eaten[diner][food] ?? 0) * FOOD_VALUE[food][diner], 0)).toBeCloseTo(served[diner], 9);
      }
      for (const food of FOODS)
        expect((eaten.human[food] ?? 0) + (eaten.vess[food] ?? 0)).toBeLessThanOrEqual(stock[food] + 1e-9);
    }
  });
  it('takes a whole flow while a stock lasts, else what arrives', () => {
    const { eaten } = serveMeals(DAY, flowingPantry({ food_1: 0.001 }, { food_2: 0.5, food_3: 3 }));
    expect(eaten).toEqual({ human: { food_2: 0.5, food_1: expect.closeTo(0.5 / 0.75, 12) }, vess: { food_3: 1 } });
  });
});

describe('days of real meals', () => {
  it('counts what each food is worth for who eats it', () => {
    expect(mealDays({ food_2: 10 }, { human: 1, vess: 0 })).toBeCloseTo(10, 9);
    expect(mealDays({ food_1: 10 }, { human: 1, vess: 0 })).toBeCloseTo(7.5, 9);
    expect(mealDays({ food_3: 10 }, { human: 1, vess: 0 })).toBeCloseTo(5, 9);
    expect(mealDays({ food_1: 10, food_2: 10, food_3: 10 }, { human: 0, vess: 1 })).toBeCloseTo(22.5, 9);
  });
  it('follows a mixed table to the first ration that is missing', () => {
    // Ten days of cultured meals, then both on preserved food: 90 T at 1 + 2 a day.
    expect(mealDays({ food_2: 100, food_3: 10 }, DAY)).toBeCloseTo(40, 9);
  });
  it('never ends when enough arrives, and counts the arrivals before', () => {
    expect(mealDays({}, DAY, { food_1: 3 })).toBe(Infinity);
    expect(mealDays({ food_1: 8 }, { human: 1, vess: 0 }, { food_2: 0.4 })).toBeCloseTo(10, 9);
    expect(mealDays({}, DAY, { food_1: 1 })).toBe(0);
    expect(mealDays({ food_1: 1 }, { human: 0, vess: 0 })).toBe(Infinity);
  });
  it('never shrinks when any food is added', () => {
    const rng = new SeededStream('o5-27', 'more');
    for (let i = 0; i < 500; i++) {
      const needs = { human: rng.uniform(0, 2), vess: rng.uniform(0.01, 2) };
      const stock = { food_1: rng.uniform(0, 5), food_2: rng.uniform(0, 5), food_3: rng.uniform(0, 5) };
      const days = mealDays(stock, needs);
      for (const food of FOODS) expect(mealDays({ ...stock, [food]: stock[food] + rng.uniform(0, 3) }, needs)).toBeGreaterThanOrEqual(days - 1e-9);
    }
  });
});

describe('a store that also feeds crews in orbit', () => {
  const crew: Meals = { human: 1, vess: 0 };
  it('ends sooner while they eat, and dates the empty store apart from the hunger', () => {
    // The harvest covers the residents. The crews take the store down.
    expect(mealOutlook({ food_2: 4 }, DAY, { food_2: 1, food_3: 1 }, crew)).toEqual({ days: Infinity, emptyDays: 4 });
    expect(mealOutlook({ food_2: 4 }, DAY, { food_2: 1, food_3: 1 })).toEqual({ days: Infinity, emptyDays: Infinity });
  });
  it('stops feeding them before a resident goes hungry', () => {
    // Four tonnes for two mouths, then two residents alone on what arrives.
    expect(mealDays({ food_2: 4 }, { human: 1, vess: 0 }, {}, crew)).toBe(2);
    expect(mealDays({}, { human: 1, vess: 0 }, { food_2: 1.5 }, crew)).toBe(Infinity);
  });
  it('dates an empty store at once, and nothing when nobody eats', () => {
    expect(mealOutlook({}, DAY, { food_1: 1 })).toEqual({ days: 0, emptyDays: 0 });
    expect(mealOutlook({ food_1: 1 }, { human: 0, vess: 0 })).toEqual({ days: Infinity, emptyDays: Infinity });
  });
});

describe('the table of a world', () => {
  it('reads what the residents need, what each food receives, and what the crews eat', () => {
    const residents = residentsOf({ children: 0, actives: 1_000, seniors: 0 }, null);
    residents.vess.actives = 1_000;
    const rates = computeRates({ planetMultiplier: 1, population: 2_000, residents, storageCapT: 1e4, deposits: {},
      stocks: { food_1: 50, food_2: 50, water: 50 }, industries: [],
      hoverCrews: [{ watch: { human: 10, forged: 2, vess: 0 }, air: false }] });
    const table = worldTable(rates);
    expect(table.needs).toEqual({ human: expect.closeTo(1, 9), vess: expect.closeTo(0.8, 9) });
    expect(table.guests).toEqual({ human: expect.closeTo(0.01, 9), vess: 0 });
    for (const food of FOODS) expect(table.arrivals[food] ?? 0).toBeCloseTo(0, 9);
  });
});

describe('the local balance', () => {
  it('gives the served share of a hungry people, and the days of a full harvest', () => {
    expect(localBalance({ food_2: 1.6 }, DAY)).toEqual({ human: 1, vess: expect.closeTo(0.3, 12) });
    expect(localBalance({ food_1: 4 }, DAY).human).toBeCloseTo(1.5, 12);
    expect(localBalance({ food_1: 4 }, DAY).vess).toBeCloseTo(1.5, 12);
    expect(localBalance({}, DAY)).toEqual({ human: 0, vess: 0 });
    expect(localBalance({}, { human: 0, vess: 0 })).toEqual({ human: 1, vess: 1 });
  });
});

describe('room in a reserve', () => {
  it('fits more tonnes of a food that is worth less', () => {
    const human = { human: 0.001, vess: 0 };
    expect(foodRoom({}, human, 14, 'food_2')).toBeCloseTo(0.014, 9);
    expect(foodRoom({}, human, 14, 'food_1')).toBeCloseTo(0.014 / 0.75, 9);
    expect(foodRoom({ food_2: 0.007 }, human, 14, 'food_1')).toBeCloseTo(0.007 / 0.75, 9);
    expect(foodRoom({ food_2: 0.02 }, human, 14, 'food_1')).toBe(0);
    expect(foodRoom({}, { human: 0, vess: 0 }, 14, 'food_1')).toBe(0);
  });
  it('fills a mixed reserve to its days, whatever is loaded', () => {
    const needs = { human: 0.002, vess: 0.0008 };
    for (const food of FOODS) {
      const room = foodRoom({ food_3: 0.004 }, needs, 14, food);
      expect(mealDays({ food_3: 0.004, [food]: room + (food === 'food_3' ? 0.004 : 0) }, needs)).toBeCloseTo(14, 6);
    }
  });
});

describe('the load of a group', () => {
  it('takes the fine foods, then replaces them, and names what is missing', () => {
    expect(packMeals({ food_1: 9, food_2: 9, food_3: 9 }, DAY, 2).draw).toEqual({ food_2: 2, food_3: 2 });
    expect(packMeals({ food_1: 9 }, DAY, 3)).toMatchObject({ draw: { food_1: expect.closeTo(8, 9) }, short: 0 });
    const { short } = packMeals({ food_1: 1 }, DAY, 3);
    expect(short).toBeCloseTo(mealsOf(DAY) * 3 - 0.75, 9);
  });
});
