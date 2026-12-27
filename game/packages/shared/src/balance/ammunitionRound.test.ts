/** @spec docs/BACKLOG.md#O4-25 | docs/BALANCE_LOG.md Round 58 | docs/DESIGN_GUIDE.md §10.1.1 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/BALANCE_LOG.md Round 58 */
import { describe, expect, it } from 'vitest';
import { ammunitionRound } from './ammunitionRound.js';

const { rows } = ammunitionRound();

describe('Round 58: what a garrison holds and pays to fire', () => {
  it('leaves the assaults on an established world as they were', () => {
    for (const row of rows) {
      expect(row.worlds.established.power, row.key).toBe(1);
      expect(row.worlds.established.after).toEqual(row.before);
    }
  });

  it('never silences a unit in the middle of an assault on a usual store', () => {
    for (const row of rows) for (const world of Object.values(row.worlds)) {
      expect(world.power, row.key).toBeGreaterThan(0);
      expect(world.shots, row.key).toBeGreaterThanOrEqual(Math.max(world.after.most, world.landed.most) * 5);
    }
  });

  it('costs an average assault less than a day of ore of one mine', () => {
    for (const row of rows) for (const world of Object.values(row.worlds)) {
      expect(Math.max(world.oreDays, world.landedOreDays), row.key + ' ' + row.level).toBeLessThan(1);
    }
  });
});
