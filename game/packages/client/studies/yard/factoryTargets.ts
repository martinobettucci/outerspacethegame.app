/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { FactoryPart } from '../../src/i18n/factoryTools';
import type { Factory } from '../../src/scenes/three/colonyModels';

/** In the order of the plots in factoryMoves.sql. Offsets from the middle of the
 * opening Machinery picture in units of canvas height, positive down. */
export type FactoryVisit = {
  key: Factory;
  level: number;
  recipe: string | null;
  finger: [number, number, FactoryPart];
  list: FactoryPart;
};
export const factoryVisits: FactoryVisit[] = [
  { key: 'smelter', level: 1, recipe: 'steel_l', finger: [-.225, .18, 'caster'], list: 'taphole' },
  { key: 'smelter', level: 3, recipe: 'steel_h', finger: [.27, -.15, 'fumeTower'], list: 'rollStand' },
  { key: 'refinery', level: 1, recipe: 'cells_from_temperate', finger: [.12, -.165, 'stillB'], list: 'crystalCup' },
  { key: 'refinery', level: 3, recipe: 'cells_from_nox', finger: [.306, .072, 'thirdReceiver'], list: 'flareReturn' },
  { key: 'crystal_extractor', level: 1, recipe: 'extract:crystal_hot', finger: [-.18, 0, 'shaker'], list: 'cutterOne' },
  { key: 'crystal_extractor', level: 3, recipe: 'extract:crystal_nox', finger: [-.3, .225, 'cutterTwo'], list: 'sortComb' },
  { key: 'fuelcell_plant', level: 2, recipe: 'cells_from_cold', finger: [.144, 0, 'coreBank'], list: 'busBridge' },
  { key: 'fuelcell_plant', level: 3, recipe: 'cells_from_hot', finger: [.288, -.144, 'highCoil'], list: 'cellTurret' },
  { key: 'workshop', level: 3, recipe: null, finger: [-.18, -.03, 'jig'], list: 'railHoist' },
];
/** The first smelter once its second level is ready. */
export const raisedVisit: FactoryVisit = { ...factoryVisits[0]!, level: 2, list: 'rollStand' };
