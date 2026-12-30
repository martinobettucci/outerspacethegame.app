/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import type { CivicPart } from '../../src/i18n/civicTools';
import type { CivicKey } from '../../src/scenes/three/architecture/civicWork';

/** Occupied plots in keyboard order on each of the four council worlds.
 * The land has its own control after the plots. Points are offsets from
 * the centre in units of canvas height, in the default machinery view. */
export type CivicVisit = {
  world: 'Aster' | 'Beryl' | 'Cirrus' | 'Dione';
  plot: number;
  key: CivicKey;
  level: 1 | 2 | 3;
  finger: [number, number, CivicPart];
  list: CivicPart;
};
export const civicVisits: CivicVisit[] = [
  { world: 'Aster', plot: 0, key: 'diplomatic_district', level: 1, finger: [-.342,.144,'hailBank'], list: 'hailHorns' },
  { world: 'Aster', plot: 1, key: 'faction_hq', level: 3, finger: [-.018,-.234,'charterFiles'], list: 'sealRack' },
  { world: 'Beryl', plot: 0, key: 'casino', level: 3, finger: [-.18,.18,'houseIndex'], list: 'feeDrum' },
  { world: 'Beryl', plot: 1, key: 'artificial_land', level: 3, finger: [-.09,-.216,'cellBank'], list: 'pumpThree' },
  { world: 'Cirrus', plot: 0, key: 'terraformer', level: 3, finger: [.198,.126,'airReturn'], list: 'airCrown' },
  { world: 'Dione', plot: 0, key: 'artificial_planet_yard', level: 3, finger: [.288,-.234,'hullBridge'], list: 'seamTrack' },
];
export const raisedDistrict: CivicVisit = {
  ...civicVisits[0]!, level: 2, finger: [0,-.27,'linkRack'], list: 'grantKeys',
};
