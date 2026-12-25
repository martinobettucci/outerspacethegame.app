/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { HullSize, PortBrief } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { VaultOffer } from './AlliedVault';

const offer = (guestPlaces: PortBrief['guestPlaces'] | undefined, size: HullSize = 'm', lang: 'en' | 'fr' = 'en') =>
  renderToStaticMarkup(
    <LanguageScope lang={lang}>
      <VaultOffer brief={guestPlaces === undefined ? undefined : ({ guestPlaces } as PortBrief)} size={size} store={() => {}} />
    </LanguageScope>,
  );

it('stays hidden while the port is unread or takes no guest hull', () => {
  expect(offer(undefined)).toBe('');
  expect(offer(null)).toBe('');
});

it('offers the vault only for a size with a free place and says why it is closed', () => {
  const places = { s: false, m: true, l: false };
  expect(offer(places)).toContain('Store at this ally');
  expect(offer(places)).not.toContain('disabled');
  for (const size of ['s', 'l'] as const) {
    expect(offer(places, size)).toContain('disabled');
    expect(offer(places, size)).toContain('No room open to guests has a free place of this size');
  }
  expect(offer(places, 'l', 'fr')).toContain('Remiser chez cet allié');
});
