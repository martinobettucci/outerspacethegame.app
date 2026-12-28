/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 */
import { CRYSTAL_RESOURCES, recipesForBuilding } from '@atg/shared';
import type { PlanetBuilding } from '../../api';
import { specimen } from '../../../studies/yard/specimen';
import type { WorkshopJob } from './architecture/workshopJob';
import type { Factory } from './colonyModels';

const made = (key: Factory) => recipesForBuilding(key).map(r => r.id);
/** What each factory can take in. The catalogue of the game gives the lists. */
export const factoryRecipes: Record<Factory, readonly (string | null)[]> = {
  smelter: made('smelter'),
  refinery: made('refinery'),
  crystal_extractor: CRYSTAL_RESOURCES.map(id => 'extract:' + id),
  fuelcell_plant: made('fuelcell_plant'),
  workshop: [null],
};
/** An empty fixture is a state of the workshop like its four orders. */
export const factoryJobs: readonly (WorkshopJob | null)[] = ['hull', 'item', 'vehicle', 'frame', null];
export const factoryPlant = (key: Factory, recipe: string | null, level: number): PlanetBuilding =>
  specimen(key, 'temperate', recipe, level, 1).building;
