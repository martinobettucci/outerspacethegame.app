/** @spec docs/BACKLOG.md#O2-40 | docs/BALANCE_LOG.md Round 38 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/BALANCE_LOG.md Round 38 | docs/DESIGN_GUIDE.md §§6, 11.4 */
import { describe, expect, it } from 'vitest';
import { MAX_RESEARCH_DISCOUNT } from '../diplomacy.js';
import { drawnPairs, outcome, specialitySpread, strongestStacks } from './specialityRound.js';

describe('Round 38 · worst and best draw', () => {
  const none = outcome(0);
  it('keeps the best draw at three times the worst for every rarity', () => {
    for (const { worst, best } of specialitySpread()) expect(best.roll / worst.roll).toBeCloseTo(3);
  });

  it('makes every draw better than nobody, and the best never free', () => {
    for (const { worst, best } of specialitySpread()) {
      for (const key of ['buildHours', 'unlockTons', 'feePaidT', 'settlersLost'] as const) {
        expect(worst[key]).toBeLessThan(none[key]);
        expect(best[key]).toBeLessThanOrEqual(worst[key]);
      }
      for (const key of ['buildHours', 'unlockTons', 'feePaidT'] as const)
        expect(best[key]).toBeGreaterThanOrEqual(0.69 * none[key]);
      expect(worst.hails).toBeGreaterThan(none.hails);
      expect(best.hails).toBeGreaterThan(worst.hails);
      expect(best.salvoes).toBeLessThanOrEqual(worst.salvoes);
    }
  });

  it('keeps the strongest stacks inside the limits already in force', () => {
    const top = strongestStacks();
    expect(top.buildTime).toBeCloseTo(0.35);
    expect(top.unlockCost).toBe(1 - MAX_RESEARCH_DISCOUNT);
  });

  it('separates ordinary pairs of pods', () => {
    const drawn = drawnPairs(5_000);
    expect(drawn.pairs).toBeGreaterThan(2_000);
    expect(drawn.median).toBeGreaterThan(1.2);
    expect(drawn.widest).toBeLessThanOrEqual(3.01);
  });
});
