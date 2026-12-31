/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/MOVEMENTS.md §02 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { GENERIC_MINE, isGenerator, isGenericMine, type BuildingKey } from '@atg/shared';
import type { PlanetBuilding } from '../../src/api';
import { mechanisms, type SiteReading } from '../../src/scenes/three/worksite/site';
export type Ground = SiteReading['climate'] | 'orbital';
const list = (Object.keys(mechanisms) as BuildingKey[])
  .map((key) => ({ key, recipe: key === 'mine' ? 'extract:ore' : null, design: 'building-' + key }))
  .concat(
    ['hydrogen', 'oxygen', 'deuterium'].map((gas) => ({
      key: 'mine' as const,
      recipe: 'extract:' + gas,
      design: 'well-' + gas,
    })),
  );

/** The lesson offers only levels and settings the player can actually meet. */
export function yardModels(level: number, ground: Ground) {
  return level === GENERIC_MINE.level && ground !== 'orbital'
    ? list.concat({ key: 'mine', recipe: GENERIC_MINE.recipe, design: 'generic-mine' })
    : list;
}

export function specimen(
  key: BuildingKey,
  zone: Ground,
  recipe: string | null,
  level: number,
  load: number,
): SiteReading {
  const separator = isGenericMine(key, recipe);
  const automatic = separator || isGenerator(key);
  const b: PlanetBuilding = {
    id: 'training-' + key,
    key,
    recipe,
    level,
    tileIndex: 0,
    status: 'active',
    completesAt: null,
    workforce: automatic ? 0 : Math.round(20 * load),
    workforceOptimal: automatic ? 0 : 20,
    workforceU: automatic ? null : load,
    runPct: isGenerator(key) ? (load ? 100 : 0) : (separator ? load ** 2 : load) * 100,
    effBatchesPerDay: separator ? GENERIC_MINE.totalPerDay * load ** 2 : null,
    limiting: null,
    landing: null,
    dwellHours: null,
    reservedForSelf: null,
    visibility: null,
    marketSlots: null,
  };
  return {
    building: b,
    name: 'ATG · ' + (zone === 'orbital' ? 'A09' : 'A03'),
    climate: zone === 'orbital' ? 'cold' : zone,
    orbital: zone === 'orbital',
    staffed: true,
    frozenAt: null,
    scale: 1,
    load,
  };
}
