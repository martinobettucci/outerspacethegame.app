/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @verifies docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
/** @verifies docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
import { describe, it, expect } from 'vitest';
import { HULLS } from '../ships.js';
import { planSupplies } from './rationPlanner.js';
import { diets, watches, watchTrials, stocks, colonyTrial, type Priority } from './compareWatches.js';

describe('O6.18 • days, not fungible weight', () => {
  it('exposes the incompatible starter before enabling a new diet', () => {
    const tests = watchTrials();
    expect(tests.map((t) => t.starterDays)).toEqual([14, 0, 0, 0]);
    expect(tests[1]?.missing).toEqual(['charge']);
    expect(tests[2]?.missing).toEqual(['cultured']);
    expect(tests.map((t) => t.pioneerDays)).toEqual([200, 200, 200, 200]);
    expect(tests.map((t) => t.nominalKg)).toEqual([288.4, 77, 228.2, 593.6]);
    expect(tests[1]!.equalMassDays).toBeCloseTo(52.43636, 4);
    expect(tests[2]!.equalMassDays).toBeCloseTo(17.69325, 4);
    expect(tests[3]!.equalMassDays).toBeCloseTo(20.40566, 4);
    expect(tests.map((t) => t.siliconPerDay)).toEqual([0, 1.25, 8, 9.25]);
  });
  for (const [h, c] of [
    [HULLS.combat_s, watches.forged],
    [HULLS.cargo_m, watches.mixed],
    [HULLS.cargo_s, watches.vess],
    [HULLS.cargo_l, { general: 3, adapted: 2, synthetic: 3 }],
  ] as const) {
    it('honors ' + h.survivalCrewDays + ' scheduled days with specially packed rations', () => {
      const s = stocks(h.survivalCrewDays, c);
      expect(planSupplies(c, s, diets, h.survivalCrewDays, false)).toMatchObject({
        feasible: true,
        used: s,
        shortage: [],
      });
      expect(planSupplies(c, s, diets, h.survivalCrewDays + 1, false).feasible).toBe(false);
    });
  }
  it('does not silently allocate cells owned by a customer or reserve food twice', () => {
    const crew = watches.mixed;
    const stores = { ...stocks(9, crew), charge: 7.5 };
    const cargo = { charge: 170 };
    expect(planSupplies(crew, stores, diets, 9, false)).toMatchObject({
      supportedDays: 3,
      shortage: ['charge'],
    });
    expect(planSupplies({ ...crew, synthetic: 0 }, stores, diets, 9, false).feasible).toBe(true);
    expect(cargo.charge).toBe(170);
  });
  it('quantifies the hidden silicon substitution incentive at equal endurance', () => {
    const crew = watches.mixed;
    const rations = stocks(9, crew, true);
    expect(planSupplies(crew, rations, diets, 9, false).feasible).toBe(false);
    const rescue = planSupplies(crew, rations, diets, 9, true);
    expect(rescue.adaptedEmergencyDays).toBe(9);
    expect(rescue.used).toEqual({ ...rations, silicon: 9, regular: 180 });
    expect(stocks(9, crew).cultured).toBe(72);
    expect(planSupplies(crew, { ...rations, silicon: 8 }, diets, 9, true).supportedDays).toBe(8);
  });
});
describe('O6.19 • one raw stock, three different services', () => {
  for (const [p, idle, meals, charge] of [
    ['shared', 105, 132, 72],
    ['parts', 0, 138, 144],
    ['meals', 210, 54, 144],
    ['fleet', 0, 210, 0],
  ] as const satisfies readonly [Priority, number, number, number][]) {
    it('splits the same shortfall under ' + p, () => {
      const r = colonyTrial(p);
      expect(r.day).toBe(70);
      expect(r.idle).toBe(idle);
      expect(r.missedMeals).toBe(meals);
      expect(r.missedCharge).toBe(charge);
      expect(idle * 0.4 + meals + charge / 2).toBe(210);
      expect(r.report.firstShort.meals).toBe(6); // seventh day
      expect(r.online[5]).toMatchObject({ parts: 1, meals: 1, fleet: 1 });
      expect([r.recovery, r.fullReserve]).toEqual([13, 14]);
      expect(r.report.finalBuffers).toEqual(r.demand);
      expect(r.report.rawEnd).toBe(70);
      // Six days without a single hand cost the entire shift each day.
      if (p === 'meals') expect(r.online.filter(d => d.parts === 0)).toHaveLength(6);
      expect(r.lostShifts).toBeCloseTo(p === 'meals' ? 6 : p === 'shared' ? 2.361 : 0, 3);
    });
  }
});
