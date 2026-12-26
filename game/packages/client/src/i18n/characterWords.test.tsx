/** @spec docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/BROADCAST.md §7.1 | docs/MANUAL_PLAN.md §10.101 */
import { describe, expect, it } from 'vitest';
import { GENDERS, POD_ROLES, PEOPLES, characterTerm, type Gender, type NpcRole } from '@atg/shared';
import { bulletinCopy } from '../broadcast/copy';
import { readCrew, tellCrew } from '../components/crewNotice';
import { lotName } from '../exchange/controls';
import { governorNamed } from './characterWords';
import { fr } from './fr';
import { heldLabel } from './storedLabels';
import { portTexts } from '../exchange/portText';
import { specialityLines } from './specialityLabels';

const governor = (gender: Gender | undefined, role: NpcRole = 'engineer') => ({
  id: 'a', at: 0, kind: 'governor' as const, world: 'Tamar', people: 'human' as const, role, gender: gender as Gender, face: 1 });

describe('sentences about one character', () => {
  it('agree in the bulletin of a new governor', () => {
    const fr = (gender?: Gender) => bulletinCopy(governor(gender), 'fr').story;
    expect(fr('she')).toContain('Une ingénieure du peuple Humain vient de prendre les fonctions de gouverneure sur Tamar.');
    expect(fr('he')).toContain('Un ingénieur du peuple Humain vient de prendre les fonctions de gouverneur sur Tamar.');
    expect(fr('androgynous')).toContain('Une personne du peuple Humain gouverne désormais Tamar. Métier : spécialiste technique.');
    expect(fr(undefined)).toBe(fr('androgynous'));
    for (const gender of GENDERS) expect(bulletinCopy(governor(gender), 'en').story).toContain('Human engineer');
  });

  it('never leave a form of a man or a woman about an androgynous character', () => {
    for (const role of POD_ROLES) {
      const text = bulletinCopy(governor('androgynous', role), 'fr').story;
      const he = characterTerm('fr', 'he', role), she = characterTerm('fr', 'she', role);
      if (he !== she) expect(text).not.toMatch(new RegExp(`(${he}|${she})(?![a-zé])`));
      expect(text).not.toMatch(/gouverneure?(?![a-z])/);
    }
  });

  it('agree in the answer to a nomination', () => {
    expect(GENDERS.map((g) => governorNamed('fr', g))).toEqual([
      'Gouverneure nommée à vie.', 'Gouverneur nommé à vie.', 'Nomination à vie enregistrée.']);
    expect(new Set([...GENDERS, undefined].map((g) => governorNamed('en', g))).size).toBe(1);
    expect(governorNamed('fr', undefined)).toBe(governorNamed('fr', 'androgynous'));
  });

  it('agree when somebody boards', () => {
    const say = (lang: 'en' | 'fr', gender?: string) => readCrew(lang, tellCrew('aboard', 'engineer', gender, 'AB12CD', 'Gull'));
    expect(say('fr', 'she')).toBe('Ingénieure nº AB12CD à bord de Gull.');
    expect(say('fr', 'androgynous')).toBe('Spécialiste technique nº AB12CD à bord de Gull.');
    expect(say('en', 'she')).toBe('engineer #AB12CD is aboard Gull.');
  });

  it('read the gender kept by a receipt, and never print it', () => {
    expect(heldLabel('npc', 'engineer · human · uncommon · she', 'fr')).toBe('Ingénieure · Humaine · Peu commune');
    expect(heldLabel('npc', 'engineer · human · uncommon · he', 'fr')).toBe('Ingénieur · Humain · Peu commun');
    expect(heldLabel('npc', 'engineer · human · uncommon', 'fr')).toBe('Spécialiste technique · Peuple humain · Peu ordinaire');
    for (const end of ['', ' · she', ' · he', ' · androgynous'])
      expect(heldLabel('npc', 'engineer · human · uncommon' + end, 'en')).toBe('Engineer · Human · Uncommon');
  });

  it('agree on a lot of the exchange', () => {
    const lot = (gender: Gender) => ({ kind: 'npc', key: 'merchant', name: 'merchant',
      npc: { role: 'merchant', people: 'forged', rarity: 'common', rolls: {}, gender, face: 1 } }) as const;
    expect(GENDERS.map((g) => lotName(portTexts.fr, lot(g)))).toEqual(['Marchande', 'Marchand', 'Spécialiste du commerce']);
    expect(lotName(portTexts.en, lot('she'))).toBe('Merchant');
  });

  it('use she, he or they in English for the place where a gift works', () => {
    const where = (gender?: Gender) => specialityLines('en',
      { role: 'engineer', rarity: 'rare', boundHostType: null, statRolls: { industry_bonus: 0.1 }, gender })[0]!.where;
    expect(where('she')).toMatch(/her ship.*she governs/);
    expect(where('he')).toMatch(/his ship.*he governs/);
    expect(where('androgynous')).toMatch(/their ship.*they govern(?!s)/);
    expect(where()).toBe(where('androgynous'));
    for (const people of PEOPLES) expect(people).toBeTruthy();
  });
  it('say of anybody, without agreement, how long they stay with the account', () => {
    // The card of a woman carried « lié au compte ». One line serves everyone.
    const lines = [fr.market.recruitBoundUntil, fr.market.recruitBoundHost, fr.market.recruitFree];
    expect(lines).toEqual(['lien au compte jusqu’au', 'affectation :', 'sans affectation']);
  });
});
