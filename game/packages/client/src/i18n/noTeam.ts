/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
import type { Language } from './terms';

export const noTeam = {
  en: {
    edit: 'Review crew',
    stop: 'No team · output zero',
    assign: 'Assign workers, check the rate and select Apply.',
    shortage: 'Free a worker or bring settlers, then assign a team and select Apply.',
    away: 'Wait for class to end or supply water and fuel cells to wake the Forged.',
    index: 'Open the building to check its team and assign workers.',
    relief: 'Bring supplies before the reserve runs out.',
    example: (hands: string) => `With a team of ${hands} at full speed`,
  },
  fr: {
    edit: 'Régler l’équipe',
    stop: 'Sans équipe · production nulle',
    assign: 'Affectez du personnel, vérifiez le régime et choisissez Appliquer.',
    shortage: 'Libérez du personnel ou faites venir des colons, puis affectez une équipe et choisissez Appliquer.',
    away: 'Attendez la fin du cours ou livrez de l’eau et des piles pour réveiller les Forgés.',
    index: 'Ouvrez le bâtiment pour vérifier son équipe et affecter du personnel.',
    relief: 'Livrez des provisions avant l’épuisement de la réserve.',
    example: (hands: string) => `Avec une équipe de ${hands} à plein régime`,
  },
} as const;

/** The rate already says why it stopped. The roster only selects the remedy. */
export function teamRemedy(lang: Language, assigned: number, limit?: number) {
  const words = noTeam[lang];
  return assigned ? words.away : limit === 0 ? words.shortage : words.assign;
}

export function teamAdvice(lang: Language, assigned: number, limit?: number) {
  return noTeam[lang].stop + '. ' + teamRemedy(lang, assigned, limit);
}
