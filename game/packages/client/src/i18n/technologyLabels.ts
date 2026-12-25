/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { TECH_NODES, type BuildingKey, type TechNodeKey, type UnitKey } from '@atg/shared';
import { buildingEffect, titleTerm, unitNote } from './catalogue';
import type { Language } from './terms';

const en = {
  states: {
    unlocked: {
      short: 'Unlocked',
      title: 'Permanent Knowledge',
      description: 'This protocol is permanently known on this world.',
      action: 'Protocol Unlocked',
    },
    unlockable: {
      short: 'Ready',
      title: 'Ready to Unlock',
      description: 'Every active requirement is satisfied.',
      action: 'Unlock Protocol',
    },
    'resource-blocked': {
      short: 'Resources',
      title: 'Resources Required',
      description: 'The protocol is reachable, but this world cannot pay the unlock cost yet.',
      action: 'Resources Required',
    },
    'prereq-blocked': {
      short: 'Prerequisite',
      title: 'Prerequisite Required',
      description: 'Unlock the preceding protocols to energize this branch.',
      action: 'Complete Prerequisites',
    },
    'governance-blocked': {
      short: 'Governance',
      title: 'Governance Conflict',
      description: "This world's effective political mask denies the protocol.",
      action: 'Denied by Governance',
    },
    'dna-absent': {
      short: 'No DNA',
      title: 'Absent From World DNA',
      description: "This branch does not exist in this planet's deterministic technology DNA.",
      action: 'Absent From World DNA',
    },
  },
  unlocking: 'Unlocking…',
  kinds: { building: 'building', unit_card: 'unit card', program: 'program' },
  colonyProgram:
    'An active spaceport issues a free colonizer once this world completes the program. Load it into a Civil M or L with settlers and provisions.',
};

const fr: typeof en = {
  states: {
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
      description: 'Ce monde ne pourra jamais apprendre cette technologie.',
      action: 'Absent de l’ADN',
    },
  },
  unlocking: 'Déblocage…',
  kinds: { building: 'bâtiment', unit_card: 'unité', program: 'programme' },
  colonyProgram:
    'Une fois le programme achevé sur ce monde, un port spatial actif délivre un colonisateur gratuit. Chargez-le dans un vaisseau civil M ou L avec des colons et des provisions.',
};

export const technologyLabels = { en, fr };
export type TechState = keyof typeof en.states;

const unitOf = (key: TechNodeKey) => key.replace(/^unit_/, '');

/** A unit card is named after the unit it unlocks. */
export function technologyName(lang: Language, key: TechNodeKey): string {
  return titleTerm(lang, unitOf(key));
}

export function technologyNote(lang: Language, key: TechNodeKey): string {
  const { kind } = TECH_NODES[key];
  if (kind === 'building') return buildingEffect(lang, key as BuildingKey);
  if (kind === 'unit_card') return unitNote(lang, unitOf(key) as UnitKey);
  return technologyLabels[lang].colonyProgram;
}
