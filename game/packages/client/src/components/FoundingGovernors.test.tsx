/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageScope } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { hull } from '../testkit/fixtures';
import { GovernorList, type Officer } from './FoundingGovernors';

const ship = hull({ name: 'Charter' });
const officer = (id: string, role: Officer['role'], rarity: Officer['rarity'], over: Partial<Officer> = {}): Officer => ({
  id, role, rarity, people: 'human', gender: 'she', face: 1, statRolls: {},
  boundHostType: 'ship', boundHostId: ship.id, accountBoundUntil: null, ...over,
});
const roster = [
  officer('b', 'diplomat', 'rare'),
  officer('a', 'soldier', 'legendary', { statRolls: { combat_bonus: 0.2 } }),
  officer('c', 'merchant', 'common'),
  officer('d', 'scientist', 'epic', { boundHostId: 'another-ship' }),
];
const read = (size: 's' | 'm' | 'l', people: Officer[] | null = roster, lang: Language = 'en', failed = false) =>
  renderToStaticMarkup(<LanguageScope lang={lang}>
    <GovernorList world="Dawn" size={size} ships={[ship]} roster={people} failed={failed} />
  </LanguageScope>);
const named = (page: string) => page.match(/data-testid="founding-governor"/g)?.length ?? 0;

describe('the governors named before a founding', () => {
  it('names those aboard that the world seats, with the effect of each one', () => {
    const page = read('m');
    expect(named(page)).toBe(1);
    expect(page).toContain('If Charter founds Dawn, this crew member becomes its governor for good.');
    expect(page).toContain('legendary');
    expect(page).toMatch(/soldier[^<]*→[^<]*Militarist/i);
    expect(page).toContain('Fire of your ground weapons');
    expect(page).toContain('unload that officer in port before the ship leaves');
  });

  it('names every one of them on a large world, and the voices they make together', () => {
    const page = read('l');
    expect(named(page)).toBe(2);
    expect(page).toContain('these crew members become its governors for good.');
    expect(page).toMatch(/Militarist \+ Diplomatic · G ×/i);
  });

  it('says nothing when nobody becomes a governor', () => {
    expect(read('s')).toBe('');
    expect(read('l', [roster[2]!, roster[3]!])).toBe('');
  });

  it('does not stay silent while the crew is unread', () => {
    expect(read('m', null)).toContain('Reading the crew');
    expect(read('m', null, 'en', true)).toContain('could not be read');
    expect(read('s', null)).toBe('');
  });

  it('speaks French', () => {
    const page = read('m', roster, 'fr');
    expect(page).toContain('Si Charter fonde Dawn, ce membre d’équipage devient son gouverneur pour de bon.');
    expect(page).toContain('Tir de vos armes au sol');
  });
});
