/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104/§14.108 | docs/MANUAL_PLAN.md §10.87/§10.92 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/DESIGN_SYSTEM_APP.md §14.104/§14.108 | docs/MANUAL_PLAN.md §10.87/§10.92 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { HullSize, PortBrief } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { VaultOffer } from './AlliedVault';

const offer = (guestPlaces: PortBrief['guestPlaces'] | undefined, size: HullSize = 'm', lang: 'en' | 'fr' = 'en', withoutPort = false) =>
  renderToStaticMarkup(
    <LanguageScope lang={lang}>
      <VaultOffer brief={guestPlaces === undefined ? undefined : ({ guestPlaces } as PortBrief)} size={size} withoutPort={withoutPort} store={() => {}} />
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

/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DAT.md §14.92 */
it('says before the order that a world without a spaceport stores no hull', () => {
  const places = { s: true, m: true, l: true };
  expect(offer(places, 'm', 'en', true)).toContain('disabled');
  expect(offer(places, 'm', 'en', true)).toContain('Build a spaceport first');
  expect(offer(places, 'm', 'fr', true)).toContain('Construisez d’abord un spatioport');
});
