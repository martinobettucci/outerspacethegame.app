/** @verifies docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
import { describe, expect, it } from 'vitest';
import { planSupplies } from './rationPlanner.js';
import type { Basket, Needs, Party } from './rationPlanner.js';

const NOBODY: Party = { general: 0, synthetic: 0, adapted: 0 };
const EMPTY: Basket = { water: 0, air: 0, regular: 0, cultured: 0, charge: 0, silicon: 0 };
/** Ample life support, so food tests must state their own food and silicon. */
const NO_FOOD: Basket = { ...EMPTY, water: 1000, air: 1000, charge: 1000 };

type FoodNeeds = { food?: number; cultured?: number; substitute?: number; silicon?: number };
const needsWith = ({ food = 1, cultured = 1, substitute = 1, silicon = 1 }: FoodNeeds): Needs => ({
  general: { water: 1, air: 1, food },
  synthetic: { water: 1, charge: 1 },
  adapted: { water: 1, air: 1, cultured, substitute, silicon },
});
const UNIT = needsWith({});
const COUPLE: Party = { general: 1, synthetic: 0, adapted: 1 };

describe('duration and life support', () => {
  it('accepts a zero-length leg with empty stores', () => {
    expect(planSupplies({ general: 2, synthetic: 2, adapted: 2 }, EMPTY, UNIT, 0, true)).toEqual({
      feasible: true,
      supportedDays: 0,
      used: EMPTY,
      shortage: [],
      adaptedEmergencyDays: 0,
    });
  });

  it('lets an empty ship travel for the whole request without using stock', () => {
    const plan = planSupplies(NOBODY, EMPTY, UNIT, 12.5, true);
    expect(plan).toMatchObject({ feasible: true, supportedDays: 12.5, used: EMPTY, shortage: [] });
  });

  it('names every tied bottleneck when all stores are empty at departure', () => {
    const plan = planSupplies({ general: 1, synthetic: 1, adapted: 1 }, EMPTY, UNIT, 1, true);
    expect(plan).toMatchObject({ feasible: false, supportedDays: 0, used: EMPTY });
    expect(plan.shortage).toEqual(['water', 'air', 'regular', 'cultured', 'charge', 'silicon']);
  });

  it('never replaces charge with another resource', () => {
    const stock = { ...NO_FOOD, regular: 1000, cultured: 1000, silicon: 1000, charge: 0 };
    const plan = planSupplies({ general: 1, synthetic: 1, adapted: 0 }, stock, UNIT, 2, true);
    expect(plan).toMatchObject({ supportedDays: 0, used: EMPTY, shortage: ['charge'] });
  });

  it('shares water between cohorts and stops at a fractional day', () => {
    const stock = { ...NO_FOOD, water: 4, regular: 50, cultured: 50 };
    const plan = planSupplies({ general: 1, synthetic: 2, adapted: 5 }, stock, UNIT, 3, false);
    expect(plan).toEqual({
      feasible: false,
      supportedDays: 0.5,
      used: { water: 4, air: 3, regular: 0.5, cultured: 2.5, charge: 1, silicon: 0 },
      shortage: ['water'],
      adaptedEmergencyDays: 0,
    });
  });
});

describe('decimal precision', () => {
  const tenth: Needs = { ...UNIT, general: { water: 0.1, air: 0.1, food: 0.1 } };
  const loner: Party = { ...NOBODY, general: 1 };

  it('treats 0.3 kg at 0.1 kg/day as exactly three days', () => {
    const stock = { ...EMPTY, water: 0.3, air: 0.3, regular: 0.3 };
    const plan = planSupplies(loner, stock, tenth, 3, false);
    expect(plan).toMatchObject({ feasible: true, supportedDays: 3, used: stock, shortage: [] });
  });

  it('detects a shortfall of one floating-point step', () => {
    const stock = { ...EMPTY, water: 0.3, air: 0.3, regular: 0.29999999999999993 };
    const plan = planSupplies(loner, stock, tenth, 3, false);
    expect(plan).toMatchObject({ feasible: false, supportedDays: 2.9999999999999993 });
    expect(plan.used.regular).toBe(stock.regular);
    expect(plan.shortage).toEqual(['regular', 'cultured']);
  });

  it('recognises ties that binary division would miss', () => {
    const needs: Needs = { ...UNIT, synthetic: { water: 0.1, charge: 1 } };
    const stock = { ...EMPTY, water: 0.3, charge: 3 };
    const plan = planSupplies({ ...NOBODY, synthetic: 1 }, stock, needs, 10, false);
    expect(plan).toMatchObject({ supportedDays: 3, shortage: ['water', 'charge'] });
  });

  it('keeps the smallest and largest representable quantities', () => {
    const tiny = Number.MIN_VALUE;
    const stock = { ...EMPTY, water: tiny, air: tiny, regular: tiny };
    const plan = planSupplies(loner, stock, UNIT, Number.MAX_VALUE, false);
    expect(plan).toMatchObject({ feasible: false, supportedDays: tiny, used: stock });
  });
});

describe('food allocation', () => {
  it('lets general passengers eat cultured food before forcing substitution', () => {
    const stock = { ...NO_FOOD, regular: 3, cultured: 3, silicon: 9 };
    const plan = planSupplies(COUPLE, stock, needsWith({ food: 2, substitute: 2 }), 2, true);
    expect(plan).toMatchObject({ feasible: true, adaptedEmergencyDays: 0 });
    expect(plan.used).toMatchObject({ regular: 3, cultured: 3, silicon: 0 });
  });

  it('substitutes only the missing cultured meals', () => {
    const needs = needsWith({ food: 2, substitute: 2, silicon: 0.5 });
    const stock = { ...NO_FOOD, regular: 7, cultured: 1, silicon: 9 };
    const plan = planSupplies(COUPLE, stock, needs, 2, true);
    expect(plan).toMatchObject({ feasible: true, adaptedEmergencyDays: 1 });
    expect(plan.used).toMatchObject({ regular: 6, cultured: 1, silicon: 0.5 });
  });

  it('resolves equal food costs in favour of ordinary meals', () => {
    const needs = needsWith({ food: 2, cultured: 2, substitute: 2 });
    const rich = planSupplies(COUPLE, { ...NO_FOOD, regular: 2, cultured: 6, silicon: 9 }, needs, 2, true);
    expect(rich).toMatchObject({ feasible: true, adaptedEmergencyDays: 0 });
    expect(rich.used).toMatchObject({ regular: 2, cultured: 6, silicon: 0 });
    const poor = planSupplies(COUPLE, { ...NO_FOOD, regular: 6, cultured: 2, silicon: 9 }, needs, 2, true);
    expect(poor).toMatchObject({ feasible: true, adaptedEmergencyDays: 1 });
    expect(poor.used).toMatchObject({ regular: 6, cultured: 2, silicon: 1 });
  });

  it('crosses preferences when a lighter substitute keeps everyone alive', () => {
    const needs = needsWith({ food: 2, cultured: 3, substitute: 1, silicon: 0.5 });
    const stock = { ...NO_FOOD, regular: 1, cultured: 2, silicon: 0.5 };
    const equipped = planSupplies(COUPLE, stock, needs, 1, true);
    expect(equipped).toMatchObject({ feasible: true, adaptedEmergencyDays: 1 });
    expect(equipped.used).toMatchObject({ regular: 1, cultured: 2, silicon: 0.5 });
    expect(planSupplies(COUPLE, stock, needs, 2, true)).toMatchObject({
      feasible: false,
      supportedDays: 1,
      shortage: ['regular', 'cultured', 'silicon'],
    });
    const unequipped = planSupplies(COUPLE, stock, needs, 1, false);
    expect(unequipped).toMatchObject({ supportedDays: 0.6, adaptedEmergencyDays: 0 });
    expect(unequipped.used).toMatchObject({ regular: 1, cultured: 2, silicon: 0 });
  });

  it('ends the leg for everyone together when a costly substitute drains regular food', () => {
    const stock = { ...NO_FOOD, regular: 4, cultured: 1, silicon: 100 };
    const plan = planSupplies(COUPLE, stock, needsWith({ substitute: 3 }), 5, true);
    expect(plan).toMatchObject({ supportedDays: 1.75, adaptedEmergencyDays: 0.75 });
    expect(plan.used).toMatchObject({ water: 3.5, regular: 4, cultured: 1, silicon: 0.75 });
    expect(plan.shortage).toEqual(['regular', 'cultured']);
  });

  it('requires both silicon and the adapter for substitution', () => {
    const crew: Party = { ...NOBODY, adapted: 1 };
    const stock = { ...NO_FOOD, regular: 100, cultured: 1, silicon: 0.5 };
    const needs = needsWith({ silicon: 0.5 });
    const equipped = planSupplies(crew, stock, needs, 5, true);
    expect(equipped).toMatchObject({ supportedDays: 2, shortage: ['cultured', 'silicon'] });
    const unequipped = planSupplies(crew, stock, needs, 5, false);
    expect(unequipped).toMatchObject({ supportedDays: 1, shortage: ['cultured'] });
  });

  it('does not blame resources that nobody aboard can use', () => {
    const needs = needsWith({ cultured: 2 });
    const general = planSupplies({ ...NOBODY, general: 1 }, NO_FOOD, needs, 1, true);
    expect(general.shortage).toEqual(['regular', 'cultured']);
    const adapted = planSupplies({ ...NOBODY, adapted: 1 }, NO_FOOD, needs, 1, false);
    expect(adapted.shortage).toEqual(['cultured']);
  });
});

/**
 * Independent oracle: tries every split in half units, least substitution first.
 * With rates of 1 or 2 and whole stocks, preferred splits fall on this grid.
 */
function search(party: Party, stock: Basket, needs: Needs, days: number, adapter: boolean) {
  const { cultured, substitute } = needs.adapted;
  const meals = party.general * days;
  const members = party.adapted * days;
  for (let emergency = 0; emergency <= (adapter ? members : 0); emergency += 0.5) {
    for (let shared = 0; shared <= meals; shared += 0.5) {
      const used = {
        regular: meals - shared + substitute * emergency,
        cultured: cultured * (members - emergency) + shared,
        silicon: emergency,
      };
      const fits = used.regular <= stock.regular && used.cultured <= stock.cultured;
      if (fits && used.silicon <= stock.silicon) return { emergency, used };
    }
  }
  return undefined;
}

it('matches an exhaustive search on every tiny scenario', () => {
  const mismatches: unknown[] = [];
  let compared = 0;
  for (const general of [0, 1, 2])
    for (const adapted of [0, 1, 2])
      for (const cultured of [1, 2])
        for (const substitute of [1, 2])
          for (const regularStock of [0, 1, 2, 3])
            for (const culturedStock of [0, 1, 2, 3])
              for (const silicon of [0, 1, 2])
                for (const adapter of [false, true]) {
                  const party = { general, synthetic: 0, adapted };
                  const stock = { ...NO_FOOD, regular: regularStock, cultured: culturedStock, silicon };
                  const needs = needsWith({ cultured, substitute });
                  const longest = planSupplies(party, stock, needs, 3, adapter);
                  for (const days of [1, 2, 3]) {
                    const expected = search(party, stock, needs, days, adapter);
                    const plan = planSupplies(party, stock, needs, days, adapter);
                    const { used } = plan;
                    const sameVerdict =
                      plan.feasible === (expected !== undefined) &&
                      plan.feasible === longest.supportedDays >= days &&
                      plan.feasible === (plan.shortage.length === 0);
                    const sameSplit =
                      expected === undefined ||
                      (plan.adaptedEmergencyDays === expected.emergency &&
                        used.regular === expected.used.regular &&
                        used.cultured === expected.used.cultured &&
                        used.silicon === expected.used.silicon);
                    if (!sameVerdict || !sameSplit)
                      mismatches.push({ party, stock, needs, days, adapter, plan, expected });
                    compared += 1;
                  }
                }
  expect(compared).toBe(10_368);
  expect(mismatches).toEqual([]);
});

describe('input validation', () => {
  const call = (change: Record<string, unknown>) => () => {
    const input = { party: COUPLE, stock: NO_FOOD, needs: UNIT, days: 1, adapter: true, ...change };
    return planSupplies(input.party, input.stock, input.needs, input.days, input.adapter);
  };

  it.each([
    ['party', { party: null }],
    ['party.adapted', { party: { general: 1, synthetic: 1 } }],
    ['stock.water', { stock: { ...NO_FOOD, water: Number.NaN } }],
    ['stock.air', { stock: { ...NO_FOOD, air: '4' } }],
    ['needs.general', { needs: undefined }],
    ['needs.synthetic', { needs: { ...UNIT, synthetic: 3 } }],
    ['days', { days: Number.POSITIVE_INFINITY }],
    ['adapter', { adapter: 'yes' }],
  ])('rejects malformed %s', (path, change) => {
    expect(call(change)).toThrow(TypeError);
    expect(call(change)).toThrow(`${path} must be`);
  });

  it.each([
    ['party.general', { party: { ...NOBODY, general: 1.5 } }],
    ['party.synthetic', { party: { ...NOBODY, synthetic: -1 } }],
    ['stock.silicon', { stock: { ...NO_FOOD, silicon: -0.1 } }],
    ['needs.adapted.silicon', { needs: needsWith({ silicon: 0 }) }],
    ['days', { days: -1 }],
  ])('rejects out-of-range %s', (path, change) => {
    expect(call(change)).toThrow(RangeError);
    expect(call(change)).toThrow(`${path} must`);
  });
});
