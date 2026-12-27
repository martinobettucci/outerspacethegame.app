/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { isGenerator, type BuildingKey } from '@atg/shared';
import type { PlanetBuilding } from '../../src/api';
import type { SiteReading } from '../../src/scenes/three/worksite/site';
export type Ground = SiteReading['climate'] | 'orbital';
export function specimen(
  key: BuildingKey,
  zone: Ground,
  recipe: string | null,
  level: number,
  load: number,
): SiteReading {
  const b: PlanetBuilding = {
    id: 'training-' + key,
    key,
    recipe,
    level,
    tileIndex: 0,
    status: 'active',
    completesAt: null,
    workforce: isGenerator(key) ? 0 : Math.round(20 * load),
    workforceOptimal: isGenerator(key) ? 0 : 20,
    workforceU: isGenerator(key) ? null : load,
    runPct: isGenerator(key) ? (load ? 100 : 0) : load * 100,
    effBatchesPerDay: null,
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
