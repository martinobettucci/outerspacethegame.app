/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The words of the line that draws a people: its ages and what passes between them. */
import type { Pyramid } from '@atg/shared';

const en = {
  residents: 'Residents',
  capacity: (now: string, cap: string) => `${now} of ${cap}`,
  perDay: 'Arrows count one game day.',
  ages: { children: 'Children', actives: 'Adults', seniors: 'Seniors' } satisfies Record<keyof Pyramid, string>,
  chassis: { children: '', actives: 'In service', seniors: 'Worn out' } satisfies Record<keyof Pyramid, string>,
  pass: {
    born: 'born', toActives: 'grow up', toSeniors: 'grow old', seniorDeaths: 'die of age',
    built: 'built', worn: 'wear out', overhauled: 'overhauled', recycled: 'recycled',
  },
  noWorkshop: 'No workshop',
  showWorkshop: 'Show the workshop',
};
const fr: typeof en = {
  residents: 'Habitants',
  capacity: (now, cap) => `${now} sur ${cap}`,
  perDay: 'Les flèches comptent un jour de jeu.',
  ages: { children: 'Enfants', actives: 'Adultes', seniors: 'Seniors' },
  chassis: { children: '', actives: 'En service', seniors: 'Usés' },
  pass: {
    born: 'naissent', toActives: 'grandissent', toSeniors: 'vieillissent', seniorDeaths: 'meurent âgés',
    built: 'construits', worn: 's’usent', overhauled: 'révisés', recycled: 'recyclés',
  },
  noWorkshop: 'Pas d’atelier',
  showWorkshop: 'Voir l’atelier',
};
export const flowLabels = { en, fr };
