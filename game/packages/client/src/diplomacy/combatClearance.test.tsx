/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §3 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DAT.md §14.203 */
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
const brief = (combatGrant: boolean, guestPlaces: PortBrief['guestPlaces'] = null, mayInstall: boolean = false): PortBrief => ({
  banner: null, charter: null, guestParking: !!guestPlaces, guestPlaces, ally: false, excluded: false,
  neutralGround: false, sanctuary: false, mayInstall, combatGrant, policies: [], free: null,
  hail: { world: 'open', faction: false },
});
const card = async (combatGrant: boolean, lang: 'en' | 'fr', guestPlaces: PortBrief['guestPlaces'] = null, mayInstall: boolean = false) => {
  screen = await mountScreen(<DiplomacyCard bodyId="velix" failed={() => {}} />, (r) =>
    r.path === '/diplomacy/brief/velix' ? { body: brief(combatGrant, guestPlaces, mayInstall) } : undefined, lang);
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

it.each([
  ['en', { s: true, m: false, l: false }, true],
  ['fr', { s: true, m: false, l: false }, true],
] as const)('without free, guest parking and allied garrison show (%s)', async (lang, guestPlaces, mayInstall) => {
  const text = await card(false, lang, guestPlaces, mayInstall);
  expect(text).toContain(lang === 'en' ? 'Guest parking' : 'Stationnement des visiteurs');
  expect(text).toContain(lang === 'en' ? 'Allied garrison' : 'Garnison alliée');
});

it('without free and without any right, there is no list', async () => {
  screen = await mountScreen(<DiplomacyCard bodyId="velix" failed={() => {}} />, (r) =>
    r.path === '/diplomacy/brief/velix' ? { body: brief(false, null, false) } : undefined, 'en');
  const cardEl = screen.all('.dip-card')[0]!;
  expect(cardEl.querySelector('dl')).toBeNull();
});

it('with free, the order of the rows is unchanged', async () => {
  const fullBrief: PortBrief = {
    banner: null, charter: null, guestParking: true, guestPlaces: { s: true, m: false, l: false },
    ally: false, excluded: false, neutralGround: false, sanctuary: false, mayInstall: true,
    combatGrant: true, policies: ['everyone'], free: { s: true, m: true, l: false },
    hail: { world: 'open', faction: false },
  };
  screen = await mountScreen(<DiplomacyCard bodyId="velix" failed={() => {}} />, (r) =>
    r.path === '/diplomacy/brief/velix' ? { body: fullBrief } : undefined, 'en');
  const cardEl = screen.all('.dip-card')[0]!;
  const dtElements = Array.from(cardEl.querySelectorAll('dt')).map(el => el.textContent);
  expect(dtElements).toEqual([
    'Admission',
    'Free berth sizes',
    'Guest parking',
    'Allied garrison',
    'Combat clearance',
  ]);
});
