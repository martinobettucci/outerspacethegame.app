/** @verifies docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4 */
import { describe, expect, it } from 'vitest';
import { textFor } from '../i18n/language';
import { stockOutLabel } from './PlanetStats';

describe('stock-out date of a survival alarm', () => {
  it('is a forecast while something is left and a fact once the clock runs', () => {
    expect(stockOutLabel('projected', textFor('en'))).toBe('Stock-out projected');
    expect(stockOutLabel('countdown', textFor('en'))).toBe('Ran out');
    expect(stockOutLabel('projected', textFor('fr'))).toBe('Rupture prévue');
    expect(stockOutLabel('countdown', textFor('fr'))).toBe('Réserve épuisée le');
  });
});
