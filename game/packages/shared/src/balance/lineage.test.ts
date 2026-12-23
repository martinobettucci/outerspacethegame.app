/** @verifies docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
import { it, expect } from 'vitest';
import { compareShop, rosterTrials, settlers, emptyCensus } from './lineage.js';
import { total, employees, transfer, settle } from './cohorts.js';
it('sends actual whole passengers and keeps non-working residents on the rolls', () => {
  const { arrival, origin, manifest } = settlers();
  expect(total(origin)).toBe(300);
  expect(total(arrival)).toBe(200);
  expect(arrival).toEqual({
    human: { child: 16, active: 48, senior: 24 },
    forged: { child: 0, active: 44, senior: 0 },
    vess: { child: 16, active: 40, senior: 12 },
  });
  expect(manifest).toEqual(arrival);
  expect(employees(arrival, 1)).toBe(132);
  expect(employees(arrival, 0)).toBe(88);
  const returned = transfer(arrival, origin, 200);
  expect(total(returned.arrival)).toBe(500);
  expect(returned.origin).toEqual(emptyCensus());
});
it('can keep a station open by employing the next available workers during a shutdown', () => {
  const { arrival } = settlers();
  const offline = compareShop(arrival, ['forged', 'human', 'vess'], 12, 0);
  expect(offline.jobs).toEqual({ forged: 0, human: 35, vess: 0 });
  expect(offline.output).toBe(12);
  const half = compareShop(arrival, ['forged', 'vess', 'human'], 12, 0.5);
  expect(half.jobs).toEqual({ forged: 22, human: 0, vess: 13 });
  expect(half.parts).toBeCloseTo(105.6);
  expect(half.vacancies).toBe(0);
  expect(half.output).toBeGreaterThan(12);
  expect(half.inputs).toBeLessThan(half.output);
});
it('distinguishes changing orders from sustained throughput and material economy', () => {
  const rows = rosterTrials();
  expect(rows.map((r) => r.output.toFixed(2))).toEqual([
    '12.00',
    '12.00',
    '10.80',
    '12.34',
    '10.80',
    '11.90',
  ]);
  expect(rows.map((r) => r.inputs.toFixed(2))).toEqual([
    '12.00',
    '12.00',
    '10.80',
    '12.34',
    '10.80',
    '11.42',
  ]);
  for (const r of rows) {
    expect(r.assigned).toBe(35);
    expect(r.available).toBe(132);
    expect(r.parts).toBeCloseTo(211.2);
  }
});
it('compares maturation at equal incoming childhood and the long-term active pool separately', () => {
  const c = emptyCensus();
  c.human.child = 100;
  c.vess.child = 100;
  const births = { human: 0, vess: 0, forged: 0 };
  const early = settle(c, 20, births, 1).population;
  const late = settle(c, 100, births, 1).population;
  expect(early.human.active).toBeGreaterThan(early.vess.active);
  expect(late.human.active).toBeLessThan(late.vess.active);
});
it('cannot reorder a single dominant group into extra staff', () => {
  const c = emptyCensus();
  c.vess.active = 10;
  const v = compareShop(c, ['vess', 'human', 'forged'], 1, 1);
  expect(v.assigned).toBe(10);
  expect(v.vacancies).toBe(25);
  expect(v.output).toBeLessThan(10);
  expect(() => compareShop(c, ['vess', 'human', 'vess'], 1, 1)).toThrow();
  expect(() => compareShop(c, ['vess', 'human', 'forged'], 0, 1)).toThrow();
});
