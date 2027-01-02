/** @spec docs/BACKLOG.md#O1-120 | docs/DESIGN_SYSTEM_APP.md §14.215 | docs/MANUAL_PLAN.md §10.193 */
/** @verifies docs/BACKLOG.md#O1-120 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.215 | docs/MANUAL_PLAN.md §10.193 */
/** The head of the Governance block, on the three sizes of world, with and
 * without the landed personal ship, in both languages. */
import { afterEach, expect, it, vi } from 'vitest';
import { GOVERNORS_MAX, GOVERNORS_REQUIRED, governanceMultiplier, type PlanetSize } from '@atg/shared';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { GovernanceStanding } from './GovernanceStanding';

vi.mock('../state.tsx', () => ({ useAppState: () => ({ setView: () => {} }) }));

let screen: LiveScreen;
afterEach(() => screen?.close());

async function head(size: PlanetSize, parked: boolean, lang: 'en' | 'fr') {
  const { required, g, fullyGoverned } = governanceMultiplier({ size, installedTiers: [], personalShipParked: parked });
  screen = await mountScreen(<GovernanceStanding governance={{
    required, max: GOVERNORS_MAX[size], governors: [], personalShipParked: parked, g, fullyGoverned,
  }} />, () => undefined, lang);
  return {
    count: screen.all('[data-testid="governance-g"]').map(e => e.textContent.replace(/\s/gu, ' ')),
    notes: screen.all('.insp-note').map(e => e.textContent.replace(/\s/gu, ' ')),
  };
}

const small = {
  en: { alone: ['A small world needs no governor'],
    parked: ['A small world needs no governor', 'Personal ship on the ground · your voice counts while it stays'] },
  fr: { alone: ['Un petit monde n’a pas besoin de gouverneur'],
    parked: ['Un petit monde n’a pas besoin de gouverneur',
      'Vaisseau personnel au sol · votre voix compte tant qu’il reste'] },
};

it.each(['en', 'fr'] as const)('a small world says it needs no governor, without a count or a factor (%s)', async lang => {
  expect(GOVERNORS_REQUIRED.s).toBe(0);
  expect(await head('s', false, lang)).toEqual({ count: [], notes: small[lang].alone });
  expect(screen.all('.insp-note').map(e => e.getAttribute('data-tone'))).toEqual([null]);
});

it.each(['en', 'fr'] as const)('on a small world the landed ship brings its voice, not a required post (%s)', async lang => {
  expect(await head('s', true, lang)).toEqual({ count: [], notes: small[lang].parked });
});

it.each([
  ['m', false, 'en', '0/1 seats · G ×0.75', 1], ['m', true, 'en', '0/1 seats · G ×1', 1],
  ['l', false, 'en', '0/3 seats · G ×0.5', 1], ['l', true, 'en', '0/3 seats · G ×0.5', 2],
  ['m', false, 'fr', '0/1 sièges · G ×0,75', 1], ['m', true, 'fr', '0/1 sièges · G ×1', 1],
  ['l', false, 'fr', '0/3 sièges · G ×0,5', 1], ['l', true, 'fr', '0/3 sièges · G ×0,5', 2],
] as const)('a %s world keeps its count and factor (ship %s, %s)', async (size, parked, lang, count, notes) => {
  const read = await head(size, parked, lang);
  expect(read.count).toEqual([count]);
  expect(read.notes).toHaveLength(notes);
  expect(read.notes.join()).not.toContain(small[lang].alone[0]);
});
