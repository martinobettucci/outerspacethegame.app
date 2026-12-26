/** @verifies docs/BACKLOG.md#O1-40 | docs/EXCHANGE.md §2 | docs/DESIGN_SYSTEM_APP.md §14.47 */
import { expect, it } from 'vitest';
import { t } from './en.js';
import { fr } from './fr.js';

/** Sales by auction and trades between players are served: no dictionary announces them for later. */
it('keeps no promise of a later auction or trade in either language', () => {
  for (const nav of [t.nav, fr.nav]) {
    expect(Object.keys(nav)).not.toContain('comingAuctions');
    expect(Object.keys(nav)).not.toContain('comingTrading');
  }
});
