/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 */
import type { Gender } from '../characters.js';
import { term } from './catalogue.js';
import type { Language } from './terms.js';

/** Only the French words that change with the person. The masculine is the
 * ordinary table. Without agreement means a wording that fits anybody, never
 * two endings in one word. */
const french: Record<Exclude<Gender, 'he'>, Record<string, string>> = {
  she: {
    engineer: 'ingénieure',
    merchant: 'marchande',
    soldier: 'soldate',
    human: 'Humaine',
    forged: 'Forgée',
    uncommon: 'peu commune',
  },
  androgynous: {
    engineer: 'spécialiste technique',
    merchant: 'spécialiste du commerce',
    soldier: 'militaire',
    human: 'Peuple humain',
    forged: 'Peuple forgé',
    uncommon: 'peu ordinaire',
  },
};

/** A role, a people or a rarity said of one character. When the gender is not
 * known, the words that need no agreement are the only safe ones. */
export function characterTerm(lang: Language, gender: Gender | undefined, key: string): string {
  const word = term(lang, key);
  if (lang === 'en' || gender === 'he') return word;
  const words = french[gender ?? 'androgynous'];
  return Object.hasOwn(words, key) ? words[key]! : word;
}

export function characterTitle(lang: Language, gender: Gender | undefined, key: string): string {
  const word = characterTerm(lang, gender, key);
  return word.charAt(0).toUpperCase() + word.slice(1);
}
