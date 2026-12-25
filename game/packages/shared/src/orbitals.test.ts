/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { expect, test } from 'vitest';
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
} from './orbitals.js';
import { popCap } from './formulas.js';
import { UNIVERSE_SIZE_PC } from './constants.js';
import { weightedHeads } from './popv2.js';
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

test('inclusive placement limits respect the half-open galactic boundary', () => {
  for (const [x, allowed] of [
    [100.99, false],
    [101, true],
    [160, true],
    [160.00001, false],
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
