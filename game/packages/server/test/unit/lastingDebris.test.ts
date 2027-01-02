/** @spec docs/BACKLOG.md#O4-26 | docs/SCHEMA.md §169 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/SCHEMA.md §169 | docs/DAT.md §14.193 */
import { describe, expect, it } from 'vitest';
import { FORMER_KEEP_PER_DAY, formerWear } from '../../src/db/lastingDebris.js';

describe('the wear of the rule before migration 169', () => {
  it('is nothing at once, and close to the rate over a short time', () => {
    expect(formerWear(50, 0)).toBeCloseTo(0, 12);
    expect(formerWear(50, -3)).toBeCloseTo(0, 12);
    expect(formerWear(50, 1e-6) / 1e-6).toBeCloseTo(50, 3);
  });

  it('thins with the field, so that two halves make the whole', () => {
    for (const [a, b] of [[0.25, 1], [1, 6], [10, 30]] as const) {
      expect(formerWear(8, a) + formerWear(8 * FORMER_KEEP_PER_DAY ** a, b)).toBeCloseTo(formerWear(8, a + b), 10);
    }
    expect(formerWear(8, 10_000)).toBeCloseTo(8 / -Math.log(FORMER_KEEP_PER_DAY), 8);
  });
});
