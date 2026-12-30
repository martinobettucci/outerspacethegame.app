/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import type { FlightPart } from '../../src/i18n/flightTools';
import type { FlightKey } from '../../src/scenes/three/architecture/flightService';

/** Placements on the seeded world, in keyboard order. The depot sits
 * before the pad, which has a pier of its own. The finger coordinates
 * are offsets from the centre of Machinery in units of canvas height. */
export type FlightVisit = {
  key: FlightKey;
  level: number;
  plot: number;
  finger: [number, number, FlightPart];
  list: FlightPart;
};
export const flightVisits: FlightVisit[] = [
  { key: 'telescope', level: 1, plot: 0, finger: [-.133, -.152, 'skyRing'], list: 'focusBed' },
  { key: 'spaceport', level: 3, plot: 1, finger: [-.152, -.304, 'largeGates'], list: 'smallGates' },
  { key: 'obs_station', level: 3, plot: 2, finger: [-.152, .133, 'aimRule'], list: 'longFeed' },
  { key: 'probe_pad', level: 3, plot: 4, finger: [-.019, .114, 'captive'], list: 'tankLock' },
];
export const raisedTelescope: FlightVisit = { ...flightVisits[0]!, level: 2, finger: [-.114, -.114, 'skyRing'], list: 'weatherDisc' };
