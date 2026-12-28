/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { GENERIC_MINE } from '@atg/shared';
import type { ProductionPart } from '../../src/i18n/productionTools';

/** In proof plot order. Offsets from the middle of the opening Machinery
 * picture in units of canvas height, positive down. The projection tests
 * use these same fingers before a visit is entrusted to a player. */
type Visit = {
  level: number;
  recipe: string;
  finger: [number, number, ProductionPart];
  list: ProductionPart;
};
export const visits: Visit[] = [
  { level: 1, recipe: 'extract:carbon', finger: [.045, .09, 'hopper'], list: 'lift' },
  { level: 2, recipe: 'extract:lithium', finger: [.18, .09, 'split'], list: 'belt' },
  { level: 3, recipe: 'extract:ore', finger: [.135, -.135, 'jaw'], list: 'collector' },
  { level: 1, recipe: 'extract:hydrogen', finger: [-.09, .135, 'compressor'], list: 'hydrogen' },
  { level: 2, recipe: 'extract:oxygen', finger: [-.09, .135, 'compressor'], list: 'column' },
  { level: 3, recipe: 'extract:deuterium', finger: [-.09, .135, 'compressor'], list: 'cooler' },
  { level: GENERIC_MINE.level, recipe: GENERIC_MINE.recipe, finger: [0, -.045, 'head'], list: 'bins' },
  { level: 1, recipe: 'food_1', finger: [-.28, -.18, 'vent'], list: 'food_1' },
  { level: 2, recipe: 'food_1', finger: [-.26, -.18, 'vent'], list: 'nursery' },
  { level: 3, recipe: 'food_1', finger: [.26, -.12, 'tanks'], list: 'food_3' },
  { level: 1, recipe: 'extract:gold', finger: [.045, .09, 'hopper'], list: 'face' },
];
