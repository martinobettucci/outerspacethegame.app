/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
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
  { level: 1, recipe: 'extract:carbon', finger: [.029, .125, 'hopper'], list: 'lift' },
  { level: 2, recipe: 'extract:lithium', finger: [.158, .146, 'split'], list: 'belt' },
  { level: 3, recipe: 'extract:ore', finger: [.20, -.154, 'jaw'], list: 'collector' },
  { level: 1, recipe: 'extract:hydrogen', finger: [-.094, .034, 'compressor'], list: 'hydrogen' },
  { level: 2, recipe: 'extract:oxygen', finger: [-.094, .034, 'compressor'], list: 'column' },
  { level: 3, recipe: 'extract:deuterium', finger: [-.094, .034, 'compressor'], list: 'cooler' },
  { level: GENERIC_MINE.level, recipe: GENERIC_MINE.recipe, finger: [-.104, -.267, 'head'], list: 'bins' },
  { level: 1, recipe: 'food_1', finger: [.071, .087, 'gutter'], list: 'food_1' },
  { level: 2, recipe: 'food_1', finger: [-.037, -.304, 'nursery'], list: 'vent' },
  { level: 3, recipe: 'food_1', finger: [-.183, -.346, 'tanks'], list: 'food_3' },
  { level: 1, recipe: 'extract:gold', finger: [.029, .125, 'hopper'], list: 'face' },
];
