/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
import { describe, expect, it } from 'vitest';
import { makerShare } from '@atg/shared';
import { makerLine, makerTerms, namedLine } from './makerLabels';

const terms = (over: Partial<makerShare.MakerTerms>): makerShare.MakerTerms => ({
  state: 'account', name: 'Nadia', own: false, shareBp: makerShare.MAKER_SHARE_BP, ...over,
});
const none = terms({ state: 'none', name: null, shareBp: 0 });
const unrecorded = terms({ state: 'unrecorded', name: null, shareBp: 0 });

describe('the maker on the custody screens', () => {
  it('names the maker and the share in both languages', () => {
    expect(makerLine(terms({ own: true }), 'en')).toBe('You · 5% of each resale');
    expect(makerLine(terms({}), 'en')).toBe('Nadia · 5% of each resale');
    expect(makerLine(terms({}), 'fr')).toMatch(/^Nadia · 5\s%\sde chaque revente$/);
  });
  it('tells nobody made it from not recorded, and gives neither a share', () => {
    expect(makerLine(none, 'en')).toBe('Nobody made it · no share');
    expect(makerLine(unrecorded, 'en')).toContain('Not recorded: made before');
    expect(makerLine(none, 'fr')).toBe('Personne ne l’a fabriqué · aucune part');
    expect(makerTerms(unrecorded, 'en')).toEqual([
      'Maker not recorded: this was made before the register kept makers. The receipt asks for no share.',
    ]);
    expect(makerLine(unrecorded, 'fr')).toContain('Non consigné');
    for (const maker of [none, unrecorded]) for (const lang of ['en', 'fr'] as const) {
      expect(makerTerms(maker, lang)).toHaveLength(1);
      expect(makerTerms(maker, lang).join()).not.toMatch(/\d/);
    }
  });
  it('says before the order that an outside marketplace may ignore the share', () => {
    expect(makerTerms(terms({ own: true }), 'en')).toEqual([
      'The receipt names you as maker and asks 5% of each resale for you.',
      'An outside marketplace may ignore this share. This local register pays nothing.',
    ]);
    expect(makerTerms(terms({}), 'fr').join(' ')).toMatch(/Nadia.*5\s%.*peut ignorer cette part\. Ce registre local ne verse rien/);
  });
  it('keeps the share written on an older receipt', () => {
    expect(makerLine(terms({ shareBp: 250 }), 'en')).toBe('Nadia · 2.5% of each resale');
  });
  it('counts the receipts that name a maker', () => {
    expect(namedLine({ shareBp: 500, claims: 1 }, 'en')).toBe('1 receipt under seal names you as maker · 5% of each resale');
    expect(namedLine({ shareBp: 500, claims: 3 }, 'fr')).toMatch(/^3 reçus sous scellés vous nomment comme fabricant/);
  });
});
