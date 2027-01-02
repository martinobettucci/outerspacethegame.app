/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import { describe, expect, it } from 'vitest';
import { armourAt, siteQuote, conditionAt } from './structures.js';

describe('surviving sites', () => {
  it('quotes both repair and reclamation independently, including fractional HP', () => {
    expect(siteQuote(1, null, false)).toEqual({ maxHp: 1500, hp: 1500, repairOre: 0 });
    expect(siteQuote(3, null, true).repairOre).toBe(3);
    expect(siteQuote(2, 2800, true).repairOre).toBe(3);
    expect(siteQuote(2, 2799.99, true).repairOre).toBe(4);
    expect(siteQuote(2, 0, true).repairOre).toBe(0);
    expect(() => armourAt(4)).toThrow();
  });
  it.each([1, 60, 3600, 10500])('times fire, cooling and work in simulated hours at ×%i', (scale) => {
    const hour = 3600000 / scale;
    const hit = {
      ...siteQuote(2, 2215, false),
      revision: 1,
      incidentAt: 5000,
      abandoned: false,
      repairDueAt: 5000 + Math.round(2 * hour),
    };
    expect(conditionAt(hit, 5000, scale).hot).toBe(1);
    expect(conditionAt(hit, 5000, scale).repair).toBe(0);
    expect(conditionAt(hit, 5000 + hour, scale).repair).toBeCloseTo(0.5, 3);
    expect(conditionAt(hit, hit.repairDueAt, scale).remainingMs).toBe(0);
    const edge = 5000 + Math.round(6 * hour);
    expect(conditionAt(hit, edge - 1, scale).hot).toBeGreaterThan(0);
    expect(conditionAt(hit, edge, scale).hot).toBe(0);
    expect(conditionAt(hit, edge + hour, scale).severity).toBeCloseTo(785 / 3000);
    expect(conditionAt({ ...hit, incidentAt: null }, 5000, scale).hot).toBe(0);
  });
});
