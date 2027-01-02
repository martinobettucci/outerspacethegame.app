/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_GUIDE.md §5.1 */
/** The refusal that gear.ts sends below the host level names the level, in both languages. */
import { describe, expect, it } from 'vitest';
import { notices } from '../../src/messages/catalogue.js';

describe('workshop level refusal wording', () => {
  it('names the workshop and its level in English and in French', () => {
    const refusal = notices.fabricationSite('workshop', ' L2+');
    expect(refusal.en).toBe('Fabrication requires an active workshop L2+.');
    expect(refusal.fr).toContain('atelier');
    expect(refusal.fr).toContain('N2+');
  });

  it('adds no level when the accessory needs only the first one', () => {
    const refusal = notices.fabricationSite('workshop', '');
    expect(refusal.en).toBe('Fabrication requires an active workshop.');
    expect(refusal.fr).not.toMatch(/N\d/);
  });
});
