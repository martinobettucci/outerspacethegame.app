/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
import { hullRadar, PROBE_SCAN_PC, radarRunning, surveyIntelCap, type RadarHull } from '@atg/shared';

type Point = { x: number; y: number };
type Observer = Point & RadarHull & { id: string; status: string; followShipId?: string | null; meetingAway?: boolean };

/** The fleet poll supplies current positions, including escorts. Invalidate
 * the card on a change of cover or grade, never on every metre travelled.
 * Only the server decides what is visible and which details to return. */
export function surveyObservers(world: Point, fleet: readonly Observer[]): string {
  const keys: string[] = [];
  for (const ship of fleet) {
    if (ship.meetingAway || !radarRunning(ship.status, ship.followShipId)) continue;
    const distance = Math.hypot(ship.x - world.x, ship.y - world.y);
    if (distance > hullRadar(ship).radiusPc) continue;
    const close = ship.hullCategory === 'probe' && distance <= PROBE_SCAN_PC;
    keys.push(ship.id + ':' + (close ? 'probe' : surveyIntelCap(ship.accessories ?? [])));
  }
  return keys.sort().join(',');
}
