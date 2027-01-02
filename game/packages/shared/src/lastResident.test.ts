/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { expect, test } from 'vitest';
import { boardingCapacity, hasResidents, settlePyramid } from './popv2.js';
test('the last whole person is measured in aggregate, never by chart rounding', () => {
  expect(hasResidents(0.1)).toBe(false);
  expect(hasResidents(0.999)).toBe(false);
  expect(hasResidents(1 - Number.EPSILON)).toBe(true);
  expect(hasResidents(1)).toBe(true);
  expect(hasResidents(settlePyramid({ children: 0.031, actives: 0.69, seniors: 0.279 }).population)).toBe(
    true,
  );
  expect(boardingCapacity({ children: 1.999, actives: 5.999, seniors: 0.999 })).toEqual({
    children: 1,
    actives: 5,
    seniors: 0,
  });
  expect(boardingCapacity({ children: 0, actives: 2 - Number.EPSILON, seniors: 1 })).toEqual({
    children: 0,
    actives: 2,
    seniors: 1,
  });
});
test('round the population once and allocate residual thousandths in stable cohort order', () => {
  expect(settlePyramid({ children: 0.3105, actives: 0.6895, seniors: 0 })).toEqual({
    pyramid: { children: 0.311, actives: 0.689, seniors: 0 },
    population: 1,
  });
  expect(settlePyramid({ children: 0.0264, actives: 0.0494, seniors: 0.0252 })).toEqual({
    pyramid: { children: 0.027, actives: 0.049, seniors: 0.025 },
    population: 0.101,
  });
});
test('milliperson settlement preserves the rounded total exactly and is idempotent', () => {
  for (let i = 0; i < 1750; i++) {
    const p = { children: (i % 71) * 0.0315, actives: (i % 621) * 0.09997, seniors: i * 0.000079 };
    const settled = settlePyramid(p);
    const { children, actives, seniors } = settled.pyramid;
    expect(Math.round(children * 1000) + Math.round(actives * 1000) + Math.round(seniors * 1000)).toEqual(
      Math.round((p.children + p.actives + p.seniors) * 1000),
    );
    expect(settled.population).toBeCloseTo(children + actives + seniors, 11);
    expect(settlePyramid(settled.pyramid)).toEqual(settled);
  }
});
