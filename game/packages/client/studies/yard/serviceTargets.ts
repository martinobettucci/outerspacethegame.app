/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import type { ServicePart } from '../../src/i18n/serviceTools';

/** In the order of the plots in storeMoves.sql. Magnitudes are fractions
 * of the visible glass height from the centre of the first close view.
 * Keep the first touch on a fitted face even when the line is at rest. */
export const serviceVisits: {
  key: 'residential' | 'depot' | 'warehouse';
  level: number;
  finger: [number, number, ServicePart];
  list: ServicePart;
}[] = [
  { key: 'residential', level: 1, finger: [0.174, -0.16, 'kitchen'], list: 'liftShaft' },
  { key: 'residential', level: 2, finger: [-0.03, -0.148, 'bunks'], list: 'laundry' },
  { key: 'residential', level: 3, finger: [-0.016, -0.185, 'lounge'], list: 'heatWheel' },
  { key: 'depot', level: 1, finger: [0.229, -0.211, 'pressureCell'], list: 'feedScrew' },
  { key: 'depot', level: 2, finger: [-0.127, -0.333, 'screenDeck'], list: 'agitator' },
  { key: 'depot', level: 3, finger: [0.238, -0.227, 'gasCooler'], list: 'circulator' },
  { key: 'warehouse', level: 1, finger: [-0.2, -0.255, 'rackAisle'], list: 'stacker' },
  { key: 'warehouse', level: 2, finger: [0.178, -0.262, 'secondTier'], list: 'bandPress' },
  { key: 'warehouse', level: 3, finger: [0.144, -0.22, 'coldRoom'], list: 'coldShutter' },
];

/** A shortcut in the development catalogue, with the same level and
 * fittings as the played scene. It makes no claim about stocks. */
export const serviceScene = (name: string | null) =>
  serviceVisits.find(v => name === v.key + '-' + v.level);

/** Each step starts at the end of the last one. Share the camera
 * movements between the film and the check of the swept projection. */
export const serviceAngles = [
  { view: 'cut', moves: [['ArrowLeft',1],['ArrowDown',1]] },
  { view: 'side', moves: [['ArrowUp',2],['ArrowRight',5]] },
  { view: 'rear', moves: [['ArrowRight',6]] },
] as const;
