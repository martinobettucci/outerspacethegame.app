/** @spec docs/BACKLOG.md#O1-101 | docs/DESIGN_SYSTEM_APP.md §14.155 */
/** @spec docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { RESOURCES, type ResourceId } from '../resources.js';
import type { NpcRole, People } from '../types.js';

export type Language = 'en' | 'fr';

/** The percent sign after a figure: « 50% », « 50 % ». */
export const percentSign = (lang: Language) => (lang === 'fr' ? '\u00a0%' : '%');

const french: Record<ResourceId, string> = {
  oxygen: 'Oxygène',
  carbon: 'Carbone',
  hydrogen: 'Hydrogène',
  ore: 'Minerai',
  lithium: 'Lithium',
  sulfur: 'Soufre',
  gold: 'Or',
  uranium: 'Uranium',
  deuterium: 'Deutérium',
  aluminium: 'Aluminium',
  phosphor: 'Phosphore',
  silicon: 'Silicium',
  crystal_hot: 'Cristal Ignis',
  crystal_cold: 'Cristal Glace',
  crystal_temperate: 'Cristal Virid',
  crystal_nox: 'Cristal Nox',
  steel_l: 'Acier léger',
  steel_h: 'Acier lourd',
  water: 'Eau',
  heavy_water: 'Eau lourde',
  food_1: 'Rations de base',
  food_2: 'Conserves',
  food_3: 'Repas de culture',
  med_1: 'Soins de terrain',
  med_2: 'Soins cliniques',
  med_3: 'Médecine avancée',
  fuel_cells: 'Piles à combustible',
  fuel_cold: 'Carburant stellaire froid',
  fuel_hot: 'Carburant stellaire chaud',
  fuel_gas: 'Carburant stellaire gazeux',
  junk: 'Débris spatiaux',
};

export function isResource(id: string): id is ResourceId {
  return Object.hasOwn(french, id);
}

/** An unknown id comes back as it is: a gap must be seen, not tidied up. */
export function resourceName(lang: Language, id: string): string {
  if (!isResource(id)) return id;
  return lang === 'fr' ? french[id] : RESOURCES[id].name;
}

export const peopleNames: Record<Language, Record<People, string>> = {
  en: { human: 'Human', forged: 'Forged', vess: 'Vess' },
  fr: { human: 'Humain', forged: 'Forgé', vess: 'Vess' },
};

export const roleNames: Record<Language, Record<NpcRole, string>> = {
  en: {
    pilot: 'pilot',
    engineer: 'engineer',
    merchant: 'merchant',
    diplomat: 'diplomat',
    soldier: 'soldier',
    scientist: 'scientist',
  },
  fr: {
    pilot: 'pilote',
    engineer: 'ingénieur',
    merchant: 'marchand',
    diplomat: 'diplomate',
    soldier: 'soldat',
    scientist: 'scientifique',
  },
};
