/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 | docs/SCHEMA.md §118 */
import { STAR_FLARE_MAX_FRACTION, STAR_FLARE_MIN_FRACTION } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { pocketLuckStream, rollStarFlareFraction } from '../../src/gen/rolls.js';
import { flareFraction, UNDRAWN_FLARE_FRACTION } from '../../src/sim/hazardGrid.js';

const pepper = 'test-only-pepper-0123456789abcdef';
const seeds = Array.from({ length: 4000 }, (_, i) => `universe:star:captain-${i}`);

describe('the secret threshold of a star', () => {
  it('is uniform between one and twenty per cent', () => {
    const drawn = seeds.map((seed) => rollStarFlareFraction(pepper, seed));
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(STAR_FLARE_MIN_FRACTION);
    expect(Math.max(...drawn)).toBeLessThan(STAR_FLARE_MAX_FRACTION);
    expect(Math.min(...drawn)).toBeLessThan(0.015);
    expect(Math.max(...drawn)).toBeGreaterThan(0.195);
    const mean = drawn.reduce((a, b) => a + b, 0) / drawn.length;
    expect(mean).toBeGreaterThan(0.1);
    expect(mean).toBeLessThan(0.11);
  });

  it('is stable for one star and changes with the secret, never with the public seed alone', () => {
    const seed = seeds[0]!;
    expect(rollStarFlareFraction(pepper, seed)).toBe(rollStarFlareFraction(pepper, seed));
    const moved = seeds.slice(0, 100).filter(
      (s) => Math.abs(rollStarFlareFraction(pepper, s) - rollStarFlareFraction(pepper + 'x', s)) > 0.005);
    expect(moved.length).toBeGreaterThan(85);
  });

  it('draws in its own domain, apart from the luck of a captain named like a seed', () => {
    const span = STAR_FLARE_MAX_FRACTION - STAR_FLARE_MIN_FRACTION;
    const luck = pocketLuckStream(pepper, seeds[0]!).float();
    expect(rollStarFlareFraction(pepper, seeds[0]!)).not.toBeCloseTo(STAR_FLARE_MIN_FRACTION + span * luck, 9);
  });

  it('reads a star not drawn yet under the former rule', () => {
    expect(UNDRAWN_FLARE_FRACTION).toBe(0.05);
    expect(flareFraction({ star_flare_fraction: null })).toBe(0.05);
    expect(flareFraction({ star_flare_fraction: 0.17 })).toBe(0.17);
  });
});
