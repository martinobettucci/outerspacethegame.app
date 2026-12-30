/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import type { YardPart } from '../../src/i18n/yardTools';
import type { Workpiece, YardKey } from '../../src/scenes/three/architecture/yardOrders';

/** The four plots of yardMoves.sql in keyboard order. Touch offsets are
 * fractions of the canvas height measured from its centre. */
export type YardVisit = {
  key: YardKey;
  level: number;
  recipe: string | null;
  part: Workpiece;
  finger: [number, number, YardPart];
  list: YardPart;
};
export const yardVisits: YardVisit[] = [
  { key: 'shipyard', level: 1, recipe: 'engine_cold', part: { kind: 'hull', category: 'combat', size: 'm' },
    finger: [-.175,-.287,'coldTool'], list: 'keelReader' },
  { key: 'military_district', level: 3, recipe: null, part: { kind: 'unit', key: 'tank_combined', level: 3 },
    finger: [.181,.085,'unitBed'], list: 'proofFrame' },
  { key: 'weapon_foundry', level: 3, recipe: null, part: { kind: 'weapon', key: 'weapon_l3' },
    finger: [-.01,-.331,'fumeWheel'], list: 'boreGauge' },
  { key: 'stargate_yard', level: 3, recipe: null, part: { kind: 'sector' },
    finger: [.183,.083,'sectorBed'], list: 'rimSight' },
];
export const raisedYard: YardVisit = {
  ...yardVisits[0]!, level: 2, finger: [.217,-.167,'plateStand'], list: 'stocks',
};
