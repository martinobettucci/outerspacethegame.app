/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_RESOURCE_IDS } from '@atg/shared';
import type { LedgerWorld } from './ResourceLedger';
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
    const water = lang === 'fr' ? 'Eau' : 'Water';
    const view = (amount: number, ratePerDay: number, ledger: LedgerWorld['ledger'] = {}) =>
      renderToStaticMarkup(
        <StockReadings world={{ stock: { ore: { amount, ratePerDay } }, ledger, buildings: [] }} selected="ore" lang={lang} />,
      ).replace(/[\u00a0\u202f]/g, ' ');
    it('prints the four figures and the sign of a kilogram flow in ' + lang, () => {
      const empty = view(0, 0);
      expect(empty).toContain('data-tone="idle">0 ');
      expect(empty).not.toContain('resource-breakdown');
      const eaten = view(15.75, -0.05, { ore: { made: [], used: [{ source: { kind: 'repair' }, tPerDay: 0.05 }], daily: [] } });
      expect(eaten).toContain(lang === 'fr' ? '15,8 T' : '15.8 T');
      expect(eaten).toMatch(/data-tone="minus">[-−]50 kg</);
      expect(eaten).toContain(lang === 'fr' ? 'Réparations de vos vaisseaux au port' : 'Repairs of your ships in port');
      expect(eaten).not.toContain(water);
    });
    it('names a burning in the used lines in ' + lang, () => {
      const fire = { id: 'fire', kind: 'burn', state: 'running', totalMs: 1000, doneMs: 0, asOf: new Date().toISOString(), price: { ore: 40 },
        taken: {}, perDay: { ore: 40 }, returns: {}, waitingFor: [], endsAt: null, stop: null, subject: { name: 'ore', hostId: 'h' } } as unknown as NonNullable<LedgerWorld['orders']>[number];
      const burning = renderToStaticMarkup(<StockReadings selected="ore" lang={lang} world={{ stock: { ore: { amount: 200, ratePerDay: -40 } },
        ledger: { ore: { made: [], used: [{ source: { kind: 'works', id: 'fire' }, tPerDay: 40 }], daily: [] } }, buildings: [], orders: [fire] }} />);
      expect(burning).toContain(lang === 'fr' ? 'Incinération · Minerai' : 'Burn · Ore');
      expect(burning).not.toContain(lang === 'fr' ? 'Sans explication' : 'Not explained');
    });
  }
});
