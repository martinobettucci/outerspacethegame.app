/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_RESOURCE_IDS } from '@atg/shared';
import { nextResource, StockReadings } from './StockMonitor';
describe('a stock key never issues an order', () => {
  it('steps through all grades and reverses the selection across family boundaries', () => {
    let key = ALL_RESOURCE_IDS[0]!;
    const seen = [];
    for (const expected of ALL_RESOURCE_IDS) {
      expect(key).toBe(expected);
      seen.push(key);
      const next = nextResource(key, 1);
      expect(nextResource(next, -1)).toBe(key);
      key = next;
    }
    expect(key).toBe(seen[0]);
    expect(seen).toEqual(ALL_RESOURCE_IDS);
  });
  for (const lang of ['fr', 'en'] as const) {
    const view = (amount: number, ratePerDay: number) =>
      renderToStaticMarkup(
        <StockReadings stock={{ ore: { amount, ratePerDay } }} selected="ore" lang={lang} />,
      );
    it('preserves empty stock, fractional mass and the sign of a very small flow in ' + lang, () => {
      const empty = view(0, 0);
      expect(empty).toContain(lang === 'fr' ? 'Stock vide' : 'Out of stock');
      expect(empty).toContain('data-tone="idle"');
      const below = view(15.75, -0.0005);
      expect(below).toContain(lang === 'fr' ? '15,75' : '15.75');
      expect(below).toContain(lang === 'fr' ? '−&lt;0,01' : '−&lt;0.01');
      expect(below).toContain('data-tone="minus"');
      expect(view(1, 0.012)).toContain(lang === 'fr' ? '+0,01' : '+0.01');
    });
  }
});
