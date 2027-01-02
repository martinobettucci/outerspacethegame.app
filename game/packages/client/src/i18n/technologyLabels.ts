/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { purposeOf, refusals, TECH_NODES, technologySubject, type TechNodeKey, type UnitKey } from '@atg/shared';
import { crewWords, studySaving } from './construction';
import { gearNote, titleTerm, unitNote } from './catalogue';
import type { Language } from './terms';
import { landLabels } from './landLabels';

const en = {
  states: {
    'no-wind': {
      short: 'No wind', title: 'No wind on this world',
      description: refusals.notices.turbineNeedsWind.en, action: 'No wind',
    },
    'no-shore': {
      ...landLabels.en.schema.noShore, description: refusals.notices.artificialLandNotHere.en,
    },
    readable: landLabels.en.schema.state,
    unlocked: {
      short: 'Unlocked',
      title: 'Permanent Knowledge',
      description: 'This world knows this technology for good.',
      action: 'Technology unlocked',
    },
    unlockable: {
      short: 'Ready',
      title: 'Ready to Unlock',
      description: 'Every condition is met.',
      action: 'Unlock',
    },
    'resource-blocked': {
      short: 'Resources',
      title: 'Resources Required',
      description: 'The technology is within reach, but this world cannot pay for it yet.',
      action: 'Resources Required',
    },
    'prereq-blocked': {
      short: 'Prerequisite',
      title: 'Prerequisite Required',
      description: 'Unlock the technologies that lead to it first.',
      action: 'Complete Prerequisites',
    },
    'governance-blocked': {
      short: 'Governance',
      title: 'Governance Conflict',
      description: "This world's government does not allow this technology.",
      action: 'Denied by Governance',
    },
    'dna-absent': {
      short: 'No DNA',
      title: 'Absent From World DNA',
      description: "This world's DNA does not hold this technology.",
      action: 'Absent From World DNA',
    },
  },
  unlocking: 'Unlocking…',
  kinds: { building: 'building', unit_card: 'unit card', program: 'program', accessory: 'accessory', study: 'study' },
  accessories: 'Accessories made here',
  oneCopy: 'One copy',
  madeAt: 'Made at',
  filter: {
    search: 'Search a technology',
    clearSearch: 'Clear the search',
    kinds: 'Kinds',
    kindNames: { building: 'Buildings', unit_card: 'Units', accessory: 'Accessories', study: 'Studies' },
    none: 'Nothing matches.',
    clear: 'Clear everything',
    results: (n: number): string => (n === 0 ? 'Nothing matches.' : n === 1 ? '1 technology' : `${n} technologies`),
    host: 'holds a result',
  },
  colonyProgram:
    'An active spaceport issues a free colonizer once this world completes the program. Load it into a Civil M or L with settlers and provisions.',
};

const fr: typeof en = {
  states: {
    'no-wind': {
      short: 'Sans vent', title: 'Pas de vent sur ce monde',
      description: refusals.notices.turbineNeedsWind.fr, action: 'Sans vent',
    },
    'no-shore': {
      ...landLabels.fr.schema.noShore, description: refusals.notices.artificialLandNotHere.fr,
    },
    readable: landLabels.fr.schema.state,
    unlocked: {
      short: 'Débloqué',
      title: 'Savoir permanent',
      description: 'Ce monde connaît cette technologie pour toujours.',
      action: 'Technologie débloquée',
    },
    unlockable: {
      short: 'Prêt',
      title: 'Prêt à débloquer',
      description: 'Toutes les conditions sont réunies.',
      action: 'Débloquer',
    },
    'resource-blocked': {
      short: 'Matériaux',
      title: 'Matériaux insuffisants',
      description: 'La technologie est accessible, mais ce monde ne peut pas encore payer son déblocage.',
      action: 'Matériaux insuffisants',
    },
    'prereq-blocked': {
      short: 'Prérequis',
      title: 'Prérequis manquant',
      description: 'Débloquez d’abord les technologies qui y mènent.',
      action: 'Prérequis manquant',
    },
    'governance-blocked': {
      short: 'Gouvernement',
      title: 'Refusé par le gouvernement',
      description: 'Le gouvernement de ce monde ne permet pas cette technologie.',
      action: 'Refusé par le gouvernement',
    },
    'dna-absent': {
      short: 'Hors ADN',
      title: 'Absent de l’ADN de ce monde',
      description: 'L’ADN de ce monde n’a pas cette technologie.',
      action: 'Absent de l’ADN',
    },
  },
  unlocking: 'Déblocage…',
  kinds: { building: 'bâtiment', unit_card: 'unité', program: 'programme', accessory: 'accessoire', study: 'étude' },
  accessories: 'Accessoires fabriqués ici',
  oneCopy: 'Un exemplaire',
  madeAt: 'Fabriqué par',
  filter: {
    search: 'Chercher une technologie',
    clearSearch: 'Effacer la recherche',
    kinds: 'Types',
    kindNames: { building: 'Bâtiments', unit_card: 'Unités', accessory: 'Accessoires', study: 'Études' },
    none: 'Rien ne correspond.',
    clear: 'Tout effacer',
    results: (n) => (n === 0 ? 'Rien ne correspond.' : n === 1 ? '1 technologie' : `${n} technologies`),
    host: 'porte un résultat',
  },
  colonyProgram:
    'Une fois le programme achevé sur ce monde, un spatioport actif délivre un colonisateur gratuit. Chargez-le dans un vaisseau civil M ou L avec des colons et des provisions.',
};

export const technologyLabels = { en, fr };
export type TechState = keyof typeof en.states;

/** A unit card is named after the unit it unlocks, an accessory after itself. */
export function technologyName(lang: Language, key: TechNodeKey): string {
  return titleTerm(lang, technologySubject(key));
}

export function technologyNote(lang: Language, key: TechNodeKey): string {
  const { kind } = TECH_NODES[key];
  if (kind === 'study') return crewWords[lang].effect(studySaving(lang, key));
  // A building has no note: its file shows its table (§14.139).
  if (kind === 'building') return purposeOf('building', key, lang);
  if (kind === 'unit_card') return unitNote(lang, technologySubject(key) as UnitKey);
  if (kind === 'accessory') return gearNote(lang, technologySubject(key));
  return technologyLabels[lang].colonyProgram;
}
