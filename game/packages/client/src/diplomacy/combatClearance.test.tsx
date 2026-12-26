/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §3 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §3 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 | CLAUDE.md §18 */
/** The server sends a combat clearance at every observation level. The card of
 * the world shows it at once, before the port rules can be read. */
import { afterEach, expect, it, vi } from 'vitest';
import type { PortBrief } from '@atg/shared';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { DiplomacyCard } from './EntryPoints';

vi.mock('../state.tsx', () => ({ useAppState: () => ({ me: null, setView: () => {} }) }));

let screen: LiveScreen;
afterEach(() => screen?.close());

/** What a visitor at the first observation level receives. */
const brief = (combatGrant: boolean): PortBrief => ({
  banner: null, charter: null, guestParking: false, guestPlaces: null, ally: false, excluded: false,
  neutralGround: false, sanctuary: false, mayInstall: false, combatGrant, policies: [], free: null,
});
const card = async (combatGrant: boolean, lang: 'en' | 'fr') => {
  screen = await mountScreen(<DiplomacyCard bodyId="velix" />, (r) =>
    r.path === '/diplomacy/brief/velix' ? { body: brief(combatGrant) } : undefined, lang);
  return screen.all('.dip-card')[0]!.textContent;
};

it.each([
  ['en', 'Combat clearanceGranted', 'Better observation reveals port rules'],
  ['fr', 'Autorisation militaireAccordée', 'Un meilleur relevé'],
] as const)('shows a granted clearance before the port rules are readable (%s)', async (lang, line, hint) => {
  const text = await card(true, lang);
  expect(text).toContain(line);
  expect(text).toContain(hint);
});

it('shows no clearance line when the host granted none', async () => {
  expect(await card(false, 'en')).not.toContain('Combat clearance');
});
