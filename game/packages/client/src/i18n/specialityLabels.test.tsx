/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_SYSTEM_APP.md §14.116 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RARITY_TIER_INDEX, ROLE_STAT, specialityEffects, type NpcRole, type Rarity } from '@atg/shared';
import { SpecialityLines } from '../components/SpecialityLines';
import { LanguageScope } from './session';
import { specialityLines, specialityLabels } from './specialityLabels';

const roles = Object.keys(ROLE_STAT) as NpcRole[];
const rarities = Object.keys(RARITY_TIER_INDEX) as Rarity[];
const card = (role: NpcRole, roll: number, rarity: Rarity = 'rare', boundHostType: string | null = null) =>
  ({ role, rarity, boundHostType, statRolls: { [ROLE_STAT[role]]: roll } });
const read = (...args: Parameters<typeof card>) => specialityLines('en', card(...args)).map((l) => `${l.effect} | ${l.where}`);

describe('the sentences of a card', () => {
  it.each(['en', 'fr'] as const)('has one for each effect the server applies and no other · %s', (lang) => {
    for (const role of roles) for (const rarity of rarities) for (const host of [null, 'ship', 'planet']) {
      const person = card(role, 0.05, rarity, host);
      const lines = specialityLines(lang, person);
      expect(lines.map((l) => l.kind)).toEqual(specialityEffects(person).map((e) => e.kind));
      for (const { effect, where } of lines) {
        expect(effect).toMatch(/\d/);
        expect(where.length).toBeGreaterThan(8);
        expect(effect + where).not.toMatch(/undefined|NaN|_/);
      }
    }
  });

  it('prints the exact figure drawn, in the format of the language', () => {
    expect(read('engineer', 0.1234, 'common')).toEqual([
      'Construction time −12.34% | On your world where their ship is docked']);
    expect(specialityLines('fr', card('engineer', 0.1234, 'common'))[0]!.effect.replace(/\s/g, ' '))
      .toBe('Durée de construction −12,34 %');
    // The card gives the points removed: a sixth of the draw.
    expect(read('pilot', 0.024, 'common')).toEqual(['Settler losses in flight −0.4 points | On their ship']);
    expect(read('pilot', 0.06, 'common')[0]).toContain('−1 point |');
    expect(read('pilot', 0.3, 'legendary')[0]).toContain('−5 points |');
    expect(specialityLines('fr', card('pilot', 0.04, 'common'))[0]!.effect.replace(/\s/g, ' '))
      .toBe('Pertes de colons en vol −0,67 point');
    expect(read('diplomat', 0.02, 'common')[0]).toContain('+1 hail per');
    expect(specialityLines('fr', card('diplomat', 0.12))[0]!.effect).toBe('+6 appels par période');
  });

  it('mentions an office only to a person who can hold one', () => {
    for (const role of roles) expect(read(role, 0.05, 'uncommon').join()).not.toMatch(/govern/);
    expect(read('scientist', 0.05)[0]).toMatch(/or that they govern/);
    expect(read('soldier', 0.05, 'rare', 'planet')).toEqual([
      'Fire of your ground weapons +5% | On the world they govern']);
  });

  it('says that a pilot in office has no effect, and stays silent without a statistic', () => {
    const show = (person: Parameters<typeof SpecialityLines>[0]['person']) =>
      renderToStaticMarkup(<LanguageScope lang="en"><SpecialityLines person={person} /></LanguageScope>);
    expect(show(card('pilot', 0.05, 'rare', 'planet'))).toContain(specialityLabels.en.idle);
    expect(show({ ...card('engineer', 0), statRolls: {} })).toBe('');
  });
});
