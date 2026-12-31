/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_SYSTEM_APP.md §14.116 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { GENERIC_MINE } from '../genericMine.js';
import type { Archetype, Climate, HullCategory, People, Rarity } from '../types.js';
import type { ItemSlot } from '../items.js';
import type { RecipeId } from '../recipes.js';
import type { ResourceTier } from '../resources.js';
import { buildingNames, gearNames, hullNames, recipeNames, slotNames, unitNames } from './names.js';
import { isResource, peopleNames, resourceName, roleNames, type Language } from './terms.js';

const french = {
  basic: 'de base',
  crystal: 'cristal',
  refined: 'raffiné',
  propulsion: 'propulsion',
  salvage: 'récupération',
  common: 'ordinaire',
  uncommon: 'peu commun',
  rare: 'rare',
  epic: 'épique',
  legendary: 'légendaire',
  hot: 'chaud',
  cold: 'froid',
  temperate: 'tempéré',
  poison: 'toxique',
  militarist: 'militariste',
  industrialist: 'industriel',
  mercantile: 'marchand',
  scientific: 'scientifique',
  civic: 'civique',
  diplomatic: 'diplomatique',
  ...roleNames.fr,
  ...peopleNames.fr,
  planet: 'planète',
  body: 'monde',
  building: 'bâtiment',
  ship: 'vaisseau',
  unit: 'unité',
  probe: 'sonde',
  vehicle: 'véhicule',
  colony_program: 'programme colonial',
  prefabrication_1: 'préfabrication I',
  prefabrication_2: 'préfabrication II',
  prefabrication_3: 'préfabrication III',
  combat: 'combat',
  cargo: 'cargo',
  civil: 'civil',
  idle: 'à l’arrêt',
  in_flight: 'en vol',
  flying: 'en vol',
  moving: 'en vol',
  hovering: 'en vol stationnaire',
  docked: 'à quai',
  landed: 'posé',
  stranded: 'à la dérive',
  destroyed: 'détruit',
  stored: 'au dépôt',
  building_up: 'en construction',
  constructing: 'en construction',
  active: 'en activité',
  damaged: 'endommagé',
  abandoned: 'abandonné',
  ruined: 'en ruine',
  repairing: 'en réparation',
  retooling: 'en rééquipement',
  occupied: 'fermé par les combats',
  unpowered: 'sans énergie',
  upgrading: 'en amélioration',
  installing: 'en déploiement',
  installed: 'en position',
  available: 'en réserve',
  returning: 'en retour',
  impounded: 'saisi',
  escrow: 'sous séquestre',
  accessory: 'accessoire',
  engine: 'moteur',
  cold_engine: 'moteur froid',
  hot_engine: 'moteur chaud',
  gas_engine: 'moteur à gaz',
  armor: 'blindage',
  obs: 'OBS',
  weapon: 'arme',
  fuel: 'carburant',
  fabricator: 'unité de fabrication',
  placeable: 'prêt à placer',
  unlockable: 'à débloquer',
  blocked: 'bloqué',
  demolishing: 'en démolition',
  idle_line: 'chaîne libre',
  offline: 'hors ligne',
  calibrating: 'en réglage',
  building_site: 'chantier',
  research: 'recherche',
  programme: 'programme',
  upgrade: 'amélioration',
  raid: 'bombardement',
  boarding: 'abordage',
  seal: 'scellé',
  occupation: 'occupation',
  warehoused: 'en dépôt',
  sovereign: 'souverain',
  fabricating: 'en fabrication',
  disabled: 'désactivé',
  assembling: 'en assemblage',
  outbound: 'en route',
  inbound: 'en approche',
  transit: 'en transit',
  empty: 'vide',
} as const satisfies Record<
  ResourceTier | Rarity | Climate | Archetype | HullCategory | People,
  string
> &
  Record<string, string>;

/** The English words of the same states. Only these differ from their key. */
const english: Record<string, string> = {
  cold_engine: 'cold engine',
  hot_engine: 'hot engine',
  gas_engine: 'gas engine',
  occupied: 'closed by fighting',
  unpowered: 'without power',
  obs: 'OBS',
  colony_program: 'colony program',
  prefabrication_1: 'prefabrication I',
  prefabrication_2: 'prefabrication II',
  prefabrication_3: 'prefabrication III',
  in_flight: 'in flight',
  building_up: 'building up',
  idle_line: 'idle line',
  building_site: 'building site',
};

const kinds: readonly Record<Language, Record<string, string>>[] = [buildingNames, unitNames, gearNames, hullNames];

/** « d’entrepôt », « de fonderie »: a French name of the catalogue after « de ». */
export const frenchOf = (name: string): string => (/^(?!hangar)[aeiouyhàâéèêîôœ]/i.test(name) ? 'd’' : 'de ') + name;

/** The name of a catalogue key, or undefined when nobody wrote it. */
export function knownTerm(lang: Language, key: string): string | undefined {
  if (key === GENERIC_MINE.recipe) return lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine';
  // Only a schema that the catalogue holds: `engine_l2` keeps its own name.
  // Its level is the limit it carries, so every list, hold and offer shows it.
  if (key.startsWith('plan_')) {
    const [, building, level] = /^plan_(.+?)(?:_l([23]))?$/.exec(key)!;
    const design = knownTerm(lang, building!);
    return design && (lang === 'fr' ? 'plan ' + frenchOf(design) : design + ' plan') + '\u00a0' + levelMark(lang, level ?? 1);
  }
  if (key.endsWith('_enhanced')) {
    const base = knownTerm(lang, key.slice(0, -9));
    return base && base + (lang === 'fr' ? '\u00a0+' : ' enhanced');
  }
  for (const names of kinds) if (Object.hasOwn(names[lang], key)) return names[lang][key];
  if (Object.hasOwn(french, key))
    return lang === 'fr' ? french[key as keyof typeof french] : (english[key] ?? key);
  if (Object.hasOwn(recipeNames[lang], key)) return recipeNames[lang][key as RecipeId];
  if (!isResource(key)) return undefined;
  const name = resourceName(lang, key);
  // Inside a sentence a resource has no capital, except the four named crystals.
  return key.startsWith('crystal_') ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

/** Translate an internal catalogue key, never free text or a proper name.
 * An unknown key comes back as it is: a gap must be seen, not tidied up. */
export function term(lang: Language, key: string): string {
  return knownTerm(lang, key) ?? key;
}

/** A line makes a resource or an engine, or digs a resource out of a deposit. */
export function recipeName(lang: Language, recipe: string): string {
  if (recipe.startsWith('extract:')) return term(lang, recipe.slice(8));
  if (/^engine_(cold|hot|gas)$/.test(recipe)) return term(lang, recipe.slice(7) + '_engine');
  return Object.hasOwn(recipeNames[lang], recipe) ? recipeNames[lang][recipe as RecipeId] : term(lang, recipe);
}

export function slotName(lang: Language, slot: string): string {
  return Object.hasOwn(slotNames[lang], slot) ? slotNames[lang][slot as ItemSlot] : term(lang, slot);
}

/** Grade and level mark: L2 in English, N2 in French. */
export function levelMark(lang: Language, level: number | string): string {
  return (lang === 'fr' ? 'N' : 'L') + level;
}

export function titleTerm(lang: Language, key: string): string {
  const label = term(lang, key);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
export function localeFor(lang: Language) {
  return lang === 'fr' ? 'fr-FR' : 'en-US';
}
