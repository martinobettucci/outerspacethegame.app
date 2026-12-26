/** @spec docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/BROADCAST.md §7.1 */
import { characterTerm, isGender, type Gender } from '@atg/shared';
import { peopleNames, type Language } from './terms';

/** A gender read from a reply or a receipt, or nothing when it is not known. */
export const genderOf = (value: unknown): Gender | undefined => (isGender(value) ? value : undefined);

/** Whole sentences about one character. The French form without agreement
 * serves an androgynous character and anybody whose gender is not known. */
const governor: Record<Gender, { named: string; office: (role: string, people: string, world: string) => string }> = {
  she: {
    named: 'Gouverneure nommée à vie.',
    office: (role, people, world) =>
      `Une ${role} du peuple ${people} vient de prendre les fonctions de gouverneure sur ${world}.`,
  },
  he: {
    named: 'Gouverneur nommé à vie.',
    office: (role, people, world) =>
      `Un ${role} du peuple ${people} vient de prendre les fonctions de gouverneur sur ${world}.`,
  },
  androgynous: {
    named: 'Nomination à vie enregistrée.',
    office: (role, people, world) =>
      `Une personne du peuple ${people} gouverne désormais ${world}. Métier : ${role}.`,
  },
};

export function governorNamed(lang: Language, gender: Gender | undefined): string {
  return lang === 'fr' ? governor[gender ?? 'androgynous'].named : 'Governor installed — permanently.';
}

export function governorInOffice(e: { role: string; people: keyof typeof peopleNames.fr; world: string; gender?: Gender }): string {
  return governor[e.gender ?? 'androgynous'].office(characterTerm('fr', e.gender, e.role), peopleNames.fr[e.people], e.world);
}
