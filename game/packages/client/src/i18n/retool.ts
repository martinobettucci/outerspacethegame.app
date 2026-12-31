/** @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
import { INSTANT_RETOOL_WINDOW_HOURS as hours } from '@atg/shared';

export const retoolWords = {
  en: {
    retool: (name: string) => 'Retool ' + name,
    retoolTo: (recipe: string) => 'Retool to ' + recipe,
    from: (before: string, after: string) => `It goes from ${before} to ${after}.`,
    retoolStops: 'Until the retool ends, this building does not work.',
    lineStops: 'Until the retool ends, this food stands still. The other foods of the farm keep working and take its share.',
    lineStopsAlone: 'Until the retool ends, the farm makes nothing: this is the only food at work.',
    now: 'At once',
    governors: 'Industrialist governors',
    ship: 'your personal ship on the ground (Industrialist)',
    both: 'Industrialist governors and your personal ship on the ground',
    privilege: (source: string) =>
      `This privilege comes from ${source}. The next instant change on this world is in ${hours} game hours.`,
    next: (wait: string) => `Next instant change on this world in ${wait}.`,
  },
  fr: {
    retool: (name: string) => 'Réoutiller\u00a0: ' + name,
    retoolTo: (recipe: string) => 'Réoutiller vers ' + recipe,
    from: (before: string, after: string) => `La production passe de ${before} à ${after}.`,
    retoolStops: 'Jusqu’à la fin du réoutillage, le bâtiment ne fonctionne pas.',
    lineStops: 'Jusqu’à la fin du réoutillage, cette nourriture s’arrête. Les autres nourritures de la ferme continuent et prennent sa part.',
    lineStopsAlone: 'Jusqu’à la fin du réoutillage, la ferme ne produit rien\u00a0: c’est la seule nourriture en service.',
    now: 'Immédiatement',
    governors: 'vos gouverneurs industriels',
    ship: 'votre vaisseau personnel au sol (industriel)',
    both: 'vos gouverneurs industriels et votre vaisseau personnel au sol',
    privilege: (source: string) =>
      `Privilège accordé par ${source}. Prochain changement immédiat sur ce monde dans ${hours} heures de jeu.`,
    next: (wait: string) => `Prochain changement immédiat sur ce monde dans ${wait}.`,
  },
};
