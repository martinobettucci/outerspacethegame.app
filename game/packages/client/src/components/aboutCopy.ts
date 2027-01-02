/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
import type { BuildingKey } from '@atg/shared';

/** The limit under the table of a building, and what stays of it once the window
 * already says one of its facts. */
type Limits = Partial<Record<BuildingKey, { full: string; one?: string; plot?: string; cores?: string }>>;

const oneRecipe = { full: 'One recipe at a time.' };
const uneRecette = { full: 'Une seule recette à la fois.' };

const limits: Limits = {
  solar_field: { full: 'One per planet, no crew.', one: 'No crew.' },
  wind_turbine: { full: 'One per planet, no crew. Needs weather.', one: 'No crew. Needs weather.' },
  artificial_land: { full: 'One per planet, no crew.', one: 'No crew.' },
  telescope: { full: 'One per planet.', one: '' },
  clinic: { full: 'One per planet.', one: '' },
  probe_pad: { full: 'One per planet, takes no plot.', one: 'Takes no plot.', plot: 'One per planet.' },
  mine: { full: 'One per deposit.' },
  crystal_extractor: { full: 'One per deposit.' },
  waterworks: oneRecipe,
  smelter: oneRecipe,
  lab: oneRecipe,
  workshop: { full: 'Colonizers are made at the spaceport.' },
  residential: { full: 'No births without it.' },
  research_center: { full: 'All discounts together: half price at most.' },
  diplomatic_district: { full: 'Sanctuary needs level 3 and only Diplomat governors.' },
  terraformer: { full: 'Its research uses up stored colonizers.', cores: '' },
};

const limites: Limits = {
  solar_field: { full: 'Un par planète, sans équipe.', one: 'Sans équipe.' },
  wind_turbine: { full: 'Une par planète, sans équipe. Il faut une météo.', one: 'Sans équipe. Il faut une météo.' },
  artificial_land: { full: 'Une par planète, sans équipe.', one: 'Sans équipe.' },
  telescope: { full: 'Un par planète.', one: '' },
  clinic: { full: 'Une par planète.', one: '' },
  probe_pad: { full: 'Une par planète, ne prend aucune parcelle.', one: 'Ne prend aucune parcelle.', plot: 'Une par planète.' },
  mine: { full: 'Une par gisement.' },
  crystal_extractor: { full: 'Un par gisement.' },
  waterworks: uneRecette,
  smelter: uneRecette,
  lab: uneRecette,
  workshop: { full: 'Les colonisateurs se font au spatioport.' },
  residential: { full: 'Aucune naissance sans lui.' },
  research_center: { full: 'Toutes les remises réunies : moitié prix au mieux.' },
  diplomatic_district: { full: 'Sanctuaire : niveau 3 et seulement des gouverneurs diplomates.' },
  terraformer: { full: 'Sa recherche consomme des colonisateurs en stock.', cores: '' },
};

export const aboutCopy = {
  en: {
    column: (level: number) => `Level ${level}`,
    none: 'none',
    limits,
    changes: 'What it changes',
    standard: (effect: string) => `Standard grade: ${effect}`,
    level: (mark: string, effect: string) => `${mark}: ${effect}`,
    fits: (hulls: string) => `Fits: ${hulls}.`,
    everyHull: 'every hull',
    fitted: (cost: string) =>
      `Each copy is fitted on one ship, for ${cost}. The ship must be stored in a warehouse or docked on your large combat hull.`,
    freight: 'Carried in a hold as freight. It is never fitted on a hull.',
  },
  fr: {
    column: (level: number) => `Niveau ${level}`,
    none: 'aucun',
    limits: limites,
    changes: 'Ce que ça change',
    standard: (effect: string) => `Grade standard : ${effect}`,
    level: (mark: string, effect: string) => `${mark} : ${effect}`,
    fits: (hulls: string) => `Se monte sur : ${hulls}.`,
    everyHull: 'toutes les coques',
    fitted: (cost: string) =>
      `Chaque exemplaire se monte sur un seul vaisseau, pour ${cost}. Le vaisseau doit être rangé dans un entrepôt ou amarré à votre grand vaisseau de combat.`,
    freight: 'Voyage en soute comme fret. Ne se monte jamais sur une coque.',
  },
} as const;
