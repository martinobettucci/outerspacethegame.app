/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { BASIC_RESOURCES, CRYSTAL_RESOURCES, farmLineLimit, GENERIC_MINE, isFood, recipeEngine, recipesForBuilding, type FoodId } from '@atg/shared';
import { isYard, yardOrders } from '../../src/scenes/three/architecture/yardOrders';
import { specimen, yardModels, type Ground } from './specimen';

export type Choice = ReturnType<typeof yardModels>[number] & { foods?: FoodId[] };

/** A study opens the same equipment as an inspection. Only accept
 * complete, playable arrangements, including the order of the beds.
 * The catalogue illustration is the map shell for this kind of site. */
export function sectionScene(name: string | null): { level: number; choice: Choice } | undefined {
  const match = /^(mine|waterworks|farm|solar_field|wind_turbine|smelter|refinery|crystal_extractor|fuelcell_plant|workshop|spaceport|probe_pad|telescope|obs_station|artificial_land|shipyard|military_district|weapon_foundry|stargate_yard)-([123])(?:-([a-z0-9_-]+))?$/.exec(name ?? '');
  if (!match) return;
  const [, key, tier, product] = match;
  const level = Number(tier);
  let recipe: string | null = null, foods: FoodId[] | undefined;
  if (key === 'shipyard') {
    if (!product || !recipeEngine(product)) return;
    recipe = product;
  } else if (key === 'crystal_extractor') {
    if (!CRYSTAL_RESOURCES.some(item => item === product)) return;
    recipe = 'extract:' + product;
  } else if (key === 'waterworks' || key === 'smelter' || key === 'refinery' || key === 'fuelcell_plant') {
    if (!product || !recipesForBuilding(key).some(r => r.id === product)) return;
    recipe = product;
  } else if (key === 'farm') {
    const list = product?.split('-');
    if (!list?.length || list.length > farmLineLimit(level) || !list.every(isFood) ||
      new Set(list).size !== list.length) return;
    recipe = list[0]!;
    foods = list;
  } else if (key === 'mine') {
    if (product === GENERIC_MINE.recipe && level === GENERIC_MINE.level) recipe = product;
    else if (BASIC_RESOURCES.some(item => item === product)) recipe = 'extract:' + product;
    else return;
  } else if (product) return;
  const list = yardModels(level, 'temperate').filter(item => item.key === key);
  const design = list.find(item => item.recipe === recipe) ?? list[0];
  if (design) return { level, choice: { ...design, recipe, foods } };
}

export function study(choice: Choice, ground: Ground, level: number, load: number) {
  const site = specimen(choice.key, ground, choice.recipe, level, load);
  if (choice.foods) site.building.lines = choice.foods.map(recipe => ({
    recipe, startedAt: null, readyAt: null, on: true, limiting: 'ok', effBatchesPerDay: load,
  }));
  if (isYard(site.building.key)) {
    site.yard = yardOrders(site.building, { population: site.building.workforce });
    site.load = site.yard.load;
  }
  return site;
}
