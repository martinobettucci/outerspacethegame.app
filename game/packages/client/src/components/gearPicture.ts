/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
import { GEAR, planStockKey } from '@atg/shared';

/** One picture serves the three levels of a plan: its name gives the level. */
export function gearPicture(key: string) {
  const design = GEAR[key]?.design;
  return '/generated/models/gear-' + (design ? planStockKey(design) : key) + '.webp';
}
