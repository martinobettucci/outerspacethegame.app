/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import type { Language } from './terms';

export const crewSliderWords = {
  en: {
    name: 'Crew',
    best: (crew: string) => `Best crew ${crew}`,
    fit: (have: string, crew: string) => `Fit ${have} of ${crew}`,
    remedy: 'Free people elsewhere to reach it.',
    pastService: 'Past the mark, more people add nothing.',
    pastLine: 'Past the mark, the work slows down.',
    idle: (people: string) => `${people} add nothing here. Use them elsewhere.`,
    free: 'These people are more useful elsewhere.',
    mineStops: 'Without a crew it stops.',
  },
  fr: {
    name: 'Équipe',
    best: (crew: string) => `Meilleure équipe ${crew}`,
    fit: (have: string, crew: string) => `Ajuster à ${have} sur ${crew}`,
    remedy: 'Libérez du personnel ailleurs pour l’atteindre.',
    pastService: 'Au-delà du repère, personne de plus n’apporte rien.',
    pastLine: 'Au-delà du repère, le travail ralentit.',
    idle: (people: string) => `${people} n’apportent rien ici. Affectez-les ailleurs.`,
    free: 'Ces personnes sont plus utiles ailleurs.',
    mineStops: 'Sans équipe, elle s’arrête.',
  },
} satisfies Record<Language, object>;
