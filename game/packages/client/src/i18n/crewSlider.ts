/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import type { Language } from './terms';

export const crewSliderWords = {
  en: {
    name: 'Crew',
    best: 'Best crew',
    everyone: 'Take everyone free',
    pastService: 'People past the mark add nothing.',
    pastLine: 'Past the mark, the work slows down.',
    idle: (people: string) => `${people} add nothing here.`,
    free: 'A crew changes nothing here.',
  },
  fr: {
    name: 'Équipe',
    best: 'Meilleure équipe',
    everyone: 'Prendre tout le personnel libre',
    pastService: 'Au-delà du repère, le personnel n’apporte rien.',
    pastLine: 'Au-delà du repère, le travail ralentit.',
    idle: (people: string) => `${people} n’apportent rien ici.`,
    free: 'Une équipe ne change rien ici.',
  },
} satisfies Record<Language, object>;
