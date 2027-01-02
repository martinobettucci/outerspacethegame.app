/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { PlanetBuilding } from '../../../api';
import { isTradeSite } from '../../../tradeSites';
import type { StoreWorld } from './stockReadings';

/** A service can have a floor and a shared rate. Neither proves that a
 * particular post is occupied. Rate, attendance and production have already
 * been settled on the server, so take presence only as an on/off condition. */
export function presentAtStation(b: PlanetBuilding, shift?: StoreWorld['shift']) {
  if (!(b.workforce > 0) || b.workforceU === 0 || b.limiting === 'no_team') return false;
  if (shift && shift.assigned > 0 && shift.attending >= shift.assigned) return false;
  const staffed = shift && shift.assigned > 0 ? Math.min(1, shift.actives / shift.assigned) : 1;
  return (!b.service || b.service.present > 0) && b.workforce * staffed > (b.service?.standby ?? 0);
}

export function unattended(b: PlanetBuilding, shift?: StoreWorld['shift']) {
  return isTradeSite(b.key) && !presentAtStation(b, shift);
}
