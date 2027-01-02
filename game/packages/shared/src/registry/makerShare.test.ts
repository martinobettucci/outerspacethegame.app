/** @verifies docs/BACKLOG.md#O5-24 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DAT.md §14.103 */
import { describe, expect, it } from 'vitest';
import { makerShare } from '../index.js';

describe('the share of the maker', () => {
  it('is five per cent, in whole basis points', () => {
    expect(makerShare.MAKER_SHARE_BP).toBe(500);
    expect(makerShare.sharePercent(makerShare.MAKER_SHARE_BP, 'en')).toBe('5%');
    expect(makerShare.sharePercent(makerShare.MAKER_SHARE_BP, 'fr')).toMatch(/^5\s%$/);
  });
  it('keeps the fraction of another setting', () => {
    expect(makerShare.sharePercent(250, 'en')).toBe('2.5%');
    expect(makerShare.sharePercent(250, 'fr')).toMatch(/^2,5\s%$/);
    expect(makerShare.sharePercent(0, 'en')).toBe('0%');
  });
  it('exists only when an account made the article', () => {
    expect(makerShare.shareFor('account')).toBe(500);
    expect(makerShare.shareFor('none')).toBe(0);
    expect(makerShare.shareFor('unrecorded')).toBe(0);
  });
});
