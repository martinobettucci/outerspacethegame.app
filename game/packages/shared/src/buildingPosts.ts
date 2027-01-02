/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** One catalogue for the simulation, the decisions in the panel and the manual. */
import type { BuildingKey } from './buildings.js';
import { FOOD_RESOURCES, type ResourceBundle, type ResourceId } from './resources.js';
import { SPECIALITY_MAX_ROLL, specialityRoll } from './speciality.js';
import type { Look } from './characters.js';
import type { NpcRole, People, Rarity } from './types.js';

/** [TUNE] Round 60. The three existing specialities compete at full strength. */
export const POST_SHARE = 0.4;
export const POST_MAX = POST_SHARE * SPECIALITY_MAX_ROLL;
const post = <K extends string>(effect: K, ...roles: NpcRole[]) => ({ effect, roles });
const line = post('batches', 'engineer', 'scientist');
export const BUILDING_POSTS = {
  mine: line, crystal_extractor: line, waterworks: line, smelter: line, refinery: line, fuelcell_plant: line,
  farm: post('batches', 'scientist', 'engineer'),
  lab: post('batches', 'scientist'),
  clinic: post('care', 'scientist'),
  depot: post('storage', 'merchant', 'engineer'),
  warehouse: post('retrieval', 'merchant', 'engineer'),
  spaceport: post('articles', 'engineer', 'pilot'),
  workshop: post('repairs', 'engineer', 'scientist'),
  shipyard: post('hulls', 'engineer', 'pilot'),
  weapon_foundry: post('arms', 'engineer', 'soldier'),
  military_district: post('units', 'soldier', 'pilot'),
  telescope: post('sight', 'scientist', 'pilot'),
  obs_station: post('support', 'scientist', 'pilot'),
  probe_pad: post('probes', 'scientist', 'pilot'),
  research_center: post('studies', 'scientist'),
  market: post('limits', 'merchant', 'diplomat'),
  commerce_district: post('limits', 'merchant', 'diplomat'),
  casino: post('fee', 'merchant', 'diplomat'),
  residential: post('births', 'diplomat', 'merchant'),
  diplomatic_district: post('hails', 'diplomat'),
  faction_hq: null,
  // They run with nobody on site: a holder would have nothing to improve.
  solar_field: null, wind_turbine: null, artificial_land: null,
  stargate_yard: post('gates', 'engineer', 'scientist'),
  artificial_planet_yard: post('habitats', 'engineer', 'scientist'),
  terraformer: post('cycles', 'scientist', 'engineer'),
} satisfies Record<BuildingKey, { effect: string; roles: NpcRole[] } | null>;
export type BuildingEffect = NonNullable<(typeof BUILDING_POSTS)[BuildingKey]>['effect'];
export type PostCandidate = { role: NpcRole; statRolls: Record<string, unknown> | null };

/** Only the owner sees the identity. The figure is zero while off duty. */
export interface BuildingHolder extends PostCandidate, Look {
  id: string;
  people: People;
  rarity: Rarity;
  supplied: boolean;
  bonus: number;
}
export interface PostAddress { world: string; name: string | null; key: BuildingKey; tileIndex: number | null; genericMine?: true }

export const competesForSpeciality = (effect: BuildingEffect) =>
  effect === 'studies' || effect === 'fee' || effect === 'hails';

/** A share, never a duration or a number of hails. A post has no second draw. */
export function buildingBonus(key: BuildingKey, holder: PostCandidate | null | undefined, working = true): number {
  const rule = BUILDING_POSTS[key];
  if (!working || !holder || !rule?.roles.includes(holder.role)) return 0;
  const roll = specialityRoll(holder.role, holder.statRolls);
  return competesForSpeciality(rule.effect) ? roll : POST_SHARE * roll;
}

const EMPTY = 1e-9;
const requirements = (people: People, needsAir: boolean): readonly (readonly ResourceId[])[] =>
  people === 'forged' ? [['water'], ['fuel_cells']]
    : needsAir ? [['water'], ['oxygen'], FOOD_RESOURCES] : [['water'], FOOD_RESOURCES];

/** Loose stores only. No pool reserve and no second ration taken from the world. */
export function buildingPostSupply(people: People, stocks: ResourceBundle, needsAir: boolean): boolean {
  return requirements(people, needsAir).every((choices) => choices.some((key) => (stocks[key] ?? 0) > EMPTY));
}

/** The next instant after this many game days. A family needs its first
 * available good, the holder needs every family. Any earlier exhaustion
 * or change of rate replaces the projection. */
export function postRecoveryDays(
  people: People, stocks: ResourceBundle, rates: ResourceBundle, needsAir: boolean,
): number | null {
  if (buildingPostSupply(people, stocks, needsAir)) return null;
  const wait = (key: ResourceId) => {
    const have = Math.max(0, stocks[key] ?? 0), rate = rates[key] ?? 0;
    if (have > EMPTY) return 0;
    return rate > EMPTY ? (EMPTY - have) / rate : Infinity;
  };
  const last = Math.max(...requirements(people, needsAir).map((choices) => Math.min(...choices.map(wait))));
  return Number.isFinite(last) ? last : null;
}
