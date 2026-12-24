/** @verifies docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
import { describe, expect, it } from 'vitest';
import { entryWindow } from './expeditions.js';
describe('Forecast while reviewing a relief order', () => {
  const first = Date.UTC(2026, 11, 24, 17, 15);
  const plan = { firstShot: first, firstRound: 3, intervalMs: 60000, delayMs: 18000 };
  it('rolls forward on an exact tie and never forecasts an earlier slot', () => {
    for (const n of [0, 1, 2, 17, 300]) {
      const cut = first + n * 60000 - plan.delayMs;
      expect(entryWindow(plan, cut - 1)).toEqual({ round: 3 + n, at: first + 60000 * n });
      for (const dt of [0, 1, 59999])
        expect(entryWindow(plan, cut + dt)).toEqual({ round: 4 + n, at: first + 60000 * (n + 1) });
    }
    expect(entryWindow(plan, first - 300000)).toEqual({ round: 3, at: first });
  });
  it('supports a local order or a destination without battle', () => {
    expect(entryWindow({ ...plan, delayMs: 0 }, first)).toEqual({ round: 4, at: first + 60000 });
    expect(entryWindow({ delayMs: 0 }, first)).toBeNull();
  });
});
