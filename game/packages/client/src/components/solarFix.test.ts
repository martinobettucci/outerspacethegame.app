/** @verifies docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import { describe, it, expect } from 'vitest';
import { collectorFix, WORK_DEFAULT, WORK_MAX, approachRates, COLLECTOR_STEP } from './solarFix';
describe('Sun approach', () => {
  it('ends outside the heat threshold at any bearing even far from coordinate zero', () => {
    const star = { x: 894531.04, y: 711355.458 };
    for (let i = 0; i < 180; i++) {
      const ship = { x: star.x + 40 * Math.cos(i), y: star.y + 40 * Math.sin(i) };
      const point = collectorFix(ship, star, WORK_DEFAULT);
      const range = Math.hypot(star.x - point.x, star.y - point.y);
      expect(range).toBeCloseTo(WORK_DEFAULT, 6);
      expect(Math.hypot(point.x - ship.x, point.y - ship.y)).toBeCloseTo(40 - WORK_DEFAULT, 6);
      expect(approachRates(range).wear).toBe(0);
      expect(approachRates(range).yieldPerDay).toBeCloseTo(16.875, 5);
    }
  });
  it('works at the centre, avoids an accidental hover and rejects impossible distances', () => {
    const p = { x: 12, y: 49 };
    expect(collectorFix(p, p, COLLECTOR_STEP)).toEqual({ x: p.x + COLLECTOR_STEP, y: p.y });
    expect(approachRates(COLLECTOR_STEP).wear).toBeGreaterThan(0);
    expect(approachRates(WORK_MAX).yieldPerDay).toBeGreaterThan(0);
    for (const d of [NaN, 0, -1, WORK_MAX + COLLECTOR_STEP, Infinity])
      expect(() => collectorFix(p, p, d)).toThrow();
  });
});
