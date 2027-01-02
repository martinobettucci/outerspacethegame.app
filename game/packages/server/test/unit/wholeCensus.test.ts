/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
import { describe, expect, it } from 'vitest';
import { AGE_KEYS, headcount, residentTotals, type Residents } from '@atg/shared';
import { wholeCensus } from '../../src/services/mixedColony.js';

const world = (forged: number, worn: number): Residents => ({
  human: { children: 52.61, actives: 129.49, seniors: 68.4 },
  forged: { children: 0, actives: forged, seniors: worn },
  vess: { children: 11.454, actives: 33.848, seniors: 10.028 },
});

describe('the census a player reads', () => {
  it('never loses a Forged to a day of wear', () => {
    for (let worn = 0; worn <= 34; worn += 0.077) {
      const shown = wholeCensus(world(34 - worn, worn));
      expect(headcount(shown.forged)).toBe(34);
    }
  });

  it('keeps the whole figure of every age class', () => {
    for (let worn = 0; worn <= 20; worn += 0.31) {
      const residents = world(20 - worn, worn), shown = wholeCensus(residents);
      for (const age of AGE_KEYS) {
        expect(residentTotals(shown)[age]).toBe(Math.round(residentTotals(residents)[age]));
        for (const people of ['human', 'forged', 'vess'] as const) {
          expect(Number.isInteger(shown[people][age])).toBe(true);
          expect(shown[people][age]).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('reads a world of worn Forged and an empty world', () => {
    const none = { children: 0, actives: 0, seniors: 0 };
    expect(headcount(wholeCensus({ human: none, vess: none, forged: { ...none, seniors: 3 } }).forged)).toBe(3);
    expect(residentTotals(wholeCensus({ human: none, vess: none, forged: none }))).toEqual(none);
  });
});
