/** @spec docs/BACKLOG.md#O5-28 | docs/BALANCE_LOG.md Round 57 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/BALANCE_LOG.md Round 57 */
import { describe, expect, it } from 'vitest';
import { ARCHETYPES } from '../types.js';
import { BUILD_ORDERS, bestAbandon, tenDays, worksRound } from './worksRound.js';

describe('Round 57 · the first ten days, paid as they go', () => {
  const round = worksRound(4);
  const row = (speciality: string, payment: string, pace: string) =>
    round.find((r) => r.speciality === speciality && r.payment === payment && r.pace === pace)!;

  it('plays every speciality', () => {
    expect(new Set(round.map((r) => r.speciality))).toEqual(new Set(ARCHETYPES));
    for (const order of Object.values(BUILD_ORDERS)) expect(order.length).toBeGreaterThanOrEqual(10);
  });

  it.each(ARCHETYPES)('never leaves a %s captain who reads the review behind', (speciality) => {
    for (const pace of ['many', 'one']) {
      const before = row(speciality, 'at the order', pace), after = row(speciality, 'as it goes', pace);
      expect(after.finished).toBeGreaterThanOrEqual(before.finished);
      expect(after.meanEnd).toBeLessThanOrEqual(before.meanEnd + 0.05);
    }
  });

  it('never takes the goods kept for people, whatever the captain does', () => {
    for (const r of round) expect([r.breaches, r.hungry, r.deaths], `${r.speciality} ${r.payment} ${r.pace}`).toEqual([0, 0, 0]);
  });

  // The cost of not reading the warning, and the way out of it.
  it('stops nearly everything for a captain who starts all at once, until works are abandoned', () => {
    const blind = row('mercantile', 'as it goes', 'blind'), rescued = row('mercantile', 'as it goes', 'rescued');
    expect(blind.finished).toBeLessThan(blind.orders * 0.75);
    expect(rescued.finished).toBe(rescued.orders);
    expect(rescued.lost).toBeGreaterThan(0);
    expect(rescued.lost).toBeLessThan(15);
  });

  it('gives back half at most, for every building, level and moment', () => {
    const { best, tried } = bestAbandon();
    expect(tried).toBeGreaterThan(5000);
    expect(best).toBeLessThanOrEqual(0.5);
  });

  it('is the same on each reading of the same world', () => {
    expect(tenDays(0, 'civic', 'as it goes', 'many')).toEqual(tenDays(0, 'civic', 'as it goes', 'many'));
  });
});
