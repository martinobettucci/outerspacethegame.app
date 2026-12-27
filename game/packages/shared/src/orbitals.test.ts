/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/DESIGN_GUIDE.md §13 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, expect, test } from 'vitest';
import {
  HABITAT,
  blankHabitat,
  populationLimit,
  driftQuote,
  freeCorridor,
  stepDeadline,
  stepPosition,
  distancePc,
  validDeployment,
  habitatManifest,
  cabinEndurance,
  sameCabin,
} from './orbitals.js';
import { popCap } from './formulas.js';
import { UNIVERSE_SIZE_PC } from './constants.js';
import { weightedHeads } from './popv2.js';
import { PEOPLE_NEEDS, VESS_EMERGENCY } from './crewSupplies.js';
import { emptyResidents, residentNeeds, residentsOf, residentTotals, type Residents } from './residents.js';
import type { ResourceBundle } from './resources.js';
const origin = { x: 100, y: 100 };
const dest = { x: 106, y: 108 };
const rations = { food_1: 10.25, food_2: 34.5, food_3: 7, water: 52, fuel_cells: 200 };
const split = { children: 100, actives: 200, seniors: 100 };

test('independent ledgers, a sealed cap and unchanged planetary grades', () => {
  const first = blankHabitat();
  first.paid.cores = 4;
  first.total.steel--;
  expect(blankHabitat()).toMatchObject({
    revision: 0,
    id: null,
    readyAt: null,
    startedAt: null,
    paid: { cores: 0 },
    total: { steel: 15000 },
  });
  expect(populationLimit('m', 'C', true)).toBe(21120);
  expect(populationLimit('l', 'A', true)).toBe(21120);
  expect(populationLimit('l', 'A', false)).toBe(popCap('l', 'A'));
});

test('cargo is taken in ration order and leaves the parent its own exact weighted daily reserve', () => {
  const trip = habitatManifest(split, rations, 'temperate');
  expect(trip.refusal).toBeNull();
  expect(trip.residents).toEqual({ children: 50, actives: 100, seniors: 50 });
  expect(trip.supplies).toEqual({ food_1: 10.25, food_2: 34.5, food_3: 5.25, water: 50, fuel_cells: 200 });
  const heads = weightedHeads(trip.residents) / 1000;
  const exact = { food_1: 50 + heads, water: 50 + heads, fuel_cells: 200, oxygen: heads * 0.6 };
  expect(habitatManifest(split, exact, 'poison').refusal).toBeNull();
  for (const k of ['food_1', 'water', 'oxygen', 'fuel_cells'] as const) {
    const short = { ...exact, [k]: exact[k] - 0.000001 };
    expect(habitatManifest(split, short, 'cold').refusal).toBeTruthy();
  }
  expect(habitatManifest(split, rations, 'hot').refusal?.en).toMatch(/oxygen/);
  expect(rations.food_3).toBe(7);
});

/** @verifies docs/BACKLOG.md#O5-21 | docs/BACKLOG.md#O2-39 | docs/ARTIFICIAL_WORLDS.md §3 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.104 */
describe('how long the supplies aboard last, people by people', () => {
  const human = PEOPLE_NEEDS.human;
  /** A home of 600 actives, all of one people or mixed, with full stores. */
  const home = (forged = 0, vess = 0) => residentsOf({ children: 0, actives: 600, seniors: 0 },
    { forged: { actives: forged }, vess: { actives: vess } });
  const stores = { food_1: 500, food_3: 100, silicon: 5, water: 500, fuel_cells: 400 };
  const sail = (from: Residents, stock: ResourceBundle = stores) => {
    const plan = habitatManifest(residentTotals(from), stock, 'temperate', from);
    return { plan, last: cabinEndurance(plan.peoples, plan.supplies) };
  };
  const days = HABITAT.food / (HABITAT.population * human.food);

  test('humans only: food and water of the manifest', () => {
    const { plan, last } = sail(home());
    expect(plan.refusal).toBeNull();
    expect(plan.peoples.human.actives).toBe(HABITAT.population);
    expect(last.peoples.map((line) => line.people)).toEqual(['human']);
    const [crew] = last.peoples;
    expect(crew).toMatchObject({ count: 200, ration: { days }, water: { days } });
    expect(crew!.ration.takes).toEqual({ food_1: HABITAT.food });
    expect(crew!.water.tons).toBeCloseTo(plan.supplies.water!, 9);
    expect(last).toMatchObject({ drive: HABITAT.cells, course: HABITAT.cells / HABITAT.cellsPerDay });
  });

  test('Forged only: the cells above the reserve of the drive, and their coolant', () => {
    const { plan, last } = sail(home(600));
    expect(plan.refusal).toBeNull();
    expect(last.peoples.map((line) => line.people)).toEqual(['forged']);
    const [chassis] = last.peoples;
    const cells = plan.supplies.fuel_cells! - HABITAT.cells;
    expect(cells).toBeCloseTo(HABITAT.population * PEOPLE_NEEDS.forged.cells * days, 9);
    expect(chassis!.ration.takes.fuel_cells).toBeCloseTo(cells, 9);
    expect(chassis!.ration.days).toBe(days);
    expect(chassis!.water.tons).toBeCloseTo(HABITAT.population * PEOPLE_NEEDS.forged.water * days, 9);
    expect(chassis!.water.days).toBe(days);
    expect(last.course).toBe(HABITAT.cells / HABITAT.cellsPerDay);
  });

  test('Vess only: their cultured meals, not the ration of a human', () => {
    const { plan, last } = sail(home(0, 600));
    expect(plan.refusal).toBeNull();
    const [vess] = last.peoples;
    expect(last.peoples.map((line) => line.people)).toEqual(['vess']);
    expect(Object.keys(vess!.ration.takes)).toEqual(['food_3']);
    expect(vess!.ration.takes.food_3).toBeCloseTo(HABITAT.population * PEOPLE_NEEDS.vess.cultured * days, 9);
    expect(vess!.ration.days).toBe(days);
    expect(vess!.water.tons).toBeCloseTo(HABITAT.population * PEOPLE_NEEDS.vess.water * days, 9);
    expect(vess!.water.days).toBe(days);
  });

  test('mixed: each people takes its own supplies, and they add up to what leaves', () => {
    const { plan, last } = sail(home(120, 90));
    expect(plan.refusal).toBeNull();
    expect(last.peoples.map((line) => [line.people, line.count])).toEqual([['human', 130], ['forged', 40], ['vess', 30]]);
    const [people, chassis, vess] = last.peoples;
    expect(people!.ration.takes.food_1).toBeCloseTo(130 * human.food * people!.ration.days, 9);
    expect(chassis!.ration.takes.fuel_cells).toBeCloseTo(40 * PEOPLE_NEEDS.forged.cells * chassis!.ration.days, 9);
    expect(vess!.ration.takes.food_3).toBeCloseTo(30 * PEOPLE_NEEDS.vess.cultured * vess!.ration.days, 9);
    for (const line of last.peoples) {
      expect(line.ration.days).toBeCloseTo(days, 9);
      expect(line.water.days).toBeCloseTo(days, 9);
    }
    const water = last.peoples.reduce((sum, line) => sum + line.water.tons, 0);
    expect(water).toBeCloseTo(plan.supplies.water!, 9);
    expect((people!.ration.takes.food_1 ?? 0) + (vess!.ration.takes.food_1 ?? 0)).toBeCloseTo(plan.supplies.food_1!, 9);
  });

  test('mixed with few cultured meals: the Vess go on with ordinary food and silicon', () => {
    const half = 30 * PEOPLE_NEEDS.vess.cultured * days / 2;
    const { plan, last } = sail(home(120, 90), { ...stores, food_3: half + 1e-9 });
    expect(plan.refusal).toBeNull();
    const [people, , vess] = last.peoples;
    expect(vess!.ration.takes.food_3).toBeCloseTo(half, 6);
    expect(vess!.ration.takes.food_1).toBeCloseTo(30 * VESS_EMERGENCY.food * days / 2, 6);
    expect(vess!.ration.takes.silicon).toBeCloseTo(30 * VESS_EMERGENCY.silicon * days / 2, 6);
    expect(vess!.ration.days).toBeCloseTo(days, 6);
    expect(people!.ration.days).toBeCloseTo(days, 6);
  });

  test('mixed with few spare cells: the Forged run short first, and nobody else', () => {
    const own = 40 * PEOPLE_NEEDS.forged.cells * days / 5;
    const { plan, last } = sail(home(120, 90), { ...stores, fuel_cells: HABITAT.cells + own });
    expect(plan.refusal).toBeNull();
    const [people, chassis, vess] = last.peoples;
    expect(chassis!.ration.days).toBeCloseTo(days / 5, 6);
    expect(people!.ration.days).toBeCloseTo(days, 6);
    expect(vess!.ration.days).toBeCloseTo(days, 6);
    // The water is shared, and counted as if the Forged stayed in service.
    expect(chassis!.water.days).toBeCloseTo(days, 6);
    expect(sail(home(120, 90), { ...stores, fuel_cells: HABITAT.cells }).last.peoples[1]!.ration).toEqual({ takes: {}, days: 0 });
  });

  test('children and seniors eat less, and nobody aboard takes nothing', () => {
    const settlers = residentsOf({ children: 14, actives: 182, seniors: 4 }, null);
    const last = cabinEndurance(settlers, { food_1: HABITAT.food, water: HABITAT.water, fuel_cells: HABITAT.cells });
    const need = residentNeeds(settlers, false, 0);
    expect(last.peoples[0]!.ration.days).toBeCloseTo(HABITAT.food / need.food, 9);
    expect(last.peoples[0]!.water.days).toBeCloseTo(HABITAT.water / need.water, 9);
    expect(cabinEndurance(emptyResidents(), {})).toEqual({ peoples: [], drive: 0, course: 0 });
  });
});

test('both worlds require a whole adult and two hundred residents', () => {
  expect(habitatManifest({ ...split, actives: 199.999 }, rations, 'temperate').refusal).toBeTruthy();
  expect(
    habitatManifest({ children: 400, actives: 1.999, seniors: 100 }, rations, 'temperate').refusal,
  ).toBeTruthy();
  expect(
    habitatManifest({ children: NaN, actives: 200, seniors: 200 }, rations, 'temperate').refusal,
  ).toBeTruthy();
  for (let n = 0; n < 200; n++) {
    const source = { children: n + 0.975, actives: 2 + (n % 10) * 3.125, seniors: 400 - n + 0.025 };
    const trip = habitatManifest(source, rations, 'temperate');
    const group = trip.residents;
    expect(trip.refusal).toBeNull();
    expect(group.children + group.actives + group.seniors).toBe(200);
    for (const k of ['children', 'actives', 'seniors'] as const) {
      expect(Number.isInteger(group[k])).toBe(true);
      expect(source[k] - group[k]).toBeGreaterThanOrEqual(k === 'actives' ? 1 : 0);
    }
    expect(group.actives).toBeGreaterThanOrEqual(1);
  }
});

test('any distance from the yard world is allowed, inside the half-open galactic boundary', () => {
  for (const [x, allowed] of [
    [100.99, false],
    [101, true],
    [160, true],
    [160.00001, true],
    [48_100, true],
    [NaN, false],
  ] as const)
    expect(validDeployment(origin, { x, y: 100 })).toBe(allowed);
  expect(validDeployment({ x: 1, y: 0 }, { x: 0, y: 0 })).toBe(true);
  expect(validDeployment({ x: UNIVERSE_SIZE_PC - 1, y: 8 }, { x: UNIVERSE_SIZE_PC, y: 8 })).toBe(false);
});

test('a galactic displacement measured in microunits is rounded once, including at the rim', () => {
  const rim = { x: UNIVERSE_SIZE_PC - 1, y: 0 };
  expect(driftQuote(rim, { x: rim.x + 0.1, y: 0 })).toMatchObject({ cells: 40, steps: 2 });
  expect(driftQuote(origin, { x: 100.100000001, y: 100 })?.cells).toBe(40.000001);
  expect(driftQuote(origin, { x: 100.09999999, y: 100 })).toBeNull();
  expect(driftQuote(origin, dest)).toEqual({ pc: 10, cells: 4000, steps: 200, days: 20 });
  expect(driftQuote(origin, { x: 106, y: 108.00001 })).toBeNull();
  expect(driftQuote(origin, origin)).toBeNull();
  expect(driftQuote(rim, { x: UNIVERSE_SIZE_PC + 0.1, y: 0 })).toBeNull();
  expect(driftQuote(rim, { x: NaN, y: 0 })).toBeNull();
});

test('route steps use absolute coordinates and dates with no cumulative tick drift', () => {
  let last = origin;
  for (let n = 1; n <= 200; n++) {
    const point = stepPosition(origin, dest, n, 200);
    expect(distancePc(point, last)).toBeCloseTo(HABITAT.stepPc, 9);
    expect(stepDeadline(213, 8440, n, 200)).toBe(213 + Math.ceil((8227 * n) / 200));
    last = point;
  }
  expect(last).toEqual(dest);
  expect(stepPosition(origin, dest, 0, 200)).toEqual(origin);
});

test('continuous corridors protect against crossing, collinear overlap, touch, grazing and degenerate points', () => {
  const a = { x: 0, y: 0 },
    b = { x: 5, y: 0 };
  for (const [c, d, open] of [
    [{ x: 2, y: -10 }, { x: 2, y: 10 }, false],
    [{ x: 1, y: 0 }, { x: 8, y: 0 }, false],
    [{ x: 5, y: 4 }, b, false],
    [{ x: 6, y: 0 }, { x: 7, y: 0 }, true],
    [{ x: 2, y: 0.999 }, { x: 5, y: 0.999 }, false],
    [{ x: 1, y: 1 }, { x: 2, y: 1 }, true],
  ] as const) {
    expect(freeCorridor(a, b, c, d)).toBe(open);
    expect(freeCorridor(d, c, b, a)).toBe(open);
  }
  expect(freeCorridor(a, a, a)).toBe(false);
  expect(freeCorridor(a, a, b)).toBe(true);
});

describe('sameCabin: drift tolerance for reviewed passenger lists', () => {
  test('the same list gives true', () => {
    expect(sameCabin({ children: 50, actives: 100, seniors: 50 }, { children: 50, actives: 100, seniors: 50 })).toBe(true);
  });

  test('one unit from actives to children gives true', () => {
    expect(sameCabin({ children: 50, actives: 100, seniors: 50 }, { children: 51, actives: 99, seniors: 50 })).toBe(true);
  });

  test('two units give true', () => {
    expect(sameCabin({ children: 50, actives: 100, seniors: 50 }, { children: 52, actives: 98, seniors: 50 })).toBe(true);
  });

  test('three units give false', () => {
    expect(sameCabin({ children: 50, actives: 100, seniors: 50 }, { children: 53, actives: 97, seniors: 50 })).toBe(false);
  });

  test('NaN gives false', () => {
    expect(sameCabin({ children: NaN, actives: 100, seniors: 50 }, { children: 50, actives: 100, seniors: 50 })).toBe(false);
  });
});
