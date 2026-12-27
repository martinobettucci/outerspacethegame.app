/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
import { INSTANT_RETOOL_WINDOW_HOURS as hours } from '@atg/shared';

export const retoolWords = {
  en: {
    retool: (name: string) => 'Retool ' + name,
    retoolTo: (recipe: string) => 'Retool to ' + recipe,
    from: (before: string, after: string) => `It goes from ${before} to ${after}.`,
    retoolStops: 'Until the retool ends, this building does not work. The retool cannot be cancelled.',
    lineStops: 'Until the retool ends, this food stands still. The other foods of the farm keep working and take its share. The retool cannot be cancelled.',
    lineStopsAlone: 'Until the retool ends, the farm makes nothing: this is the only food at work. The retool cannot be cancelled.',
    now: 'At once',
    governors: 'Industrialist governors',
    ship: 'your docked personal ship (Industrialist)',
    both: 'Industrialist governors and your docked personal ship',
    privilege: (source: string) =>
      `This privilege comes from ${source}. The next instant change on this world is in ${hours} game hours.`,
    next: (wait: string) => `Next instant change on this world in ${wait}.`,
  },
  fr: {
    retool: (name: string) => 'Réoutiller\u00a0: ' + name,
    retoolTo: (recipe: string) => 'Réoutiller vers ' + recipe,
    from: (before: string, after: string) => `La production passe de ${before} à ${after}.`,
    retoolStops: 'Jusqu’à la fin du réoutillage, le bâtiment ne fonctionne pas. Le réoutillage ne s’annule pas.',
    lineStops: 'Jusqu’à la fin du réoutillage, cette nourriture s’arrête. Les autres nourritures de la ferme continuent et prennent sa part. Le réoutillage ne s’annule pas.',
    lineStopsAlone: 'Jusqu’à la fin du réoutillage, la ferme ne produit rien\u00a0: c’est la seule nourriture en service. Le réoutillage ne s’annule pas.',
    now: 'Immédiatement',
    governors: 'vos gouverneurs industriels',
    ship: 'votre vaisseau personnel à quai (industriel)',
    both: 'vos gouverneurs industriels et votre vaisseau personnel à quai',
    privilege: (source: string) =>
      `Privilège accordé par ${source}. Prochain changement immédiat sur ce monde dans ${hours} heures de jeu.`,
    next: (wait: string) => `Prochain changement immédiat sur ce monde dans ${wait}.`,
  },
};
