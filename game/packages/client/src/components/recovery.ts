/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import {
  HULLS,
  OXYGEN_RATION_RATIO,
  CLAIM_RADIUS_PC,
  survivalCapacityT,
  survivalCapacityMult,
  survivalDrainMult,
  survivalDrainTPerDay,
  limitingReserve,
  fleeAlarmFraction,
  SURVIVAL_ALARM_FRACTION,
  junkCellOf,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import type { ShipView, DerelictView, JunkFieldView } from '../api';

export type Signal = { kind: 'wreck' | 'junk'; id: string };
export type RecoveryMark =
  | (Signal & { kind: 'wreck'; point: DerelictView })
  | (Signal & { kind: 'junk'; point: JunkFieldView });

export function recoveryMark(
  last: Signal | null,
  hulls: DerelictView[],
  scrap: JunkFieldView[],
): RecoveryMark | null {
  if (last?.kind === 'wreck') {
    const point = hulls.find((h) => h.id === last.id);
    return point ? { point, id: point.id, kind: 'wreck' } : null;
  }
  if (last?.kind === 'junk') {
    const point = scrap.find((f) => f.id === last.id);
    return point ? { point, id: point.id, kind: 'junk' } : null;
  }
  return null;
}

export function sameCell(a: { x: number; y: number }, b: { x: number; y: number }) {
  return junkCellOf(a.x) === junkCellOf(b.x) && junkCellOf(a.y) === junkCellOf(b.y);
}

/** A survey can propose a ship. Only the flight and recovery services
 * authorize a change of state. Never borrow the position of a carrier. */
export function recoveryCraft(mark: RecoveryMark, fleet: ShipView[]) {
  const point = mark.point;
  const list = fleet
    .filter(
      (s) =>
        (mark.kind === 'wreck' ? s.claimRig : s.junkCollector) &&
        ['docked', 'idle', 'hovering', 'stranded'].includes(s.status) &&
        !s.followShipId &&
        !s.mission &&
        (!s.claimingTargetId || s.claimingTargetId === mark.id),
    )
    .map((ship) => {
      const distance = Math.hypot(ship.x - point.x, ship.y - point.y);
      const here = mark.kind === 'wreck' ? distance <= CLAIM_RADIUS_PC : sameCell(ship, point);
      return {
        ship,
        distance,
        here,
        // A stranded rig needs tank service first. A ship in port at
        // the location must undock before it can work the site.
        available: ship.status !== 'stranded' && (here ? ship.status !== 'docked' : ship.crewCount > 0),
        bearing: ((Math.atan2(point.x - ship.x, ship.y - point.y) * 180) / Math.PI + 360) % 360,
      };
    });
  list.sort(
    (a, b) =>
      Number(b.available) - Number(a.available) ||
      Number(b.here) - Number(a.here) ||
      a.distance - b.distance ||
      a.ship.id.localeCompare(b.ship.id),
  );
  return list[0];
}

/** Full identifiers authorize commands. Short codes label observed contacts. */
export function recoveryChoices(
  wrecks: readonly DerelictView[],
  ship: Pick<ShipView, 'x' | 'y'>,
  reviewed: string | null,
) {
  return wrecks
    .map((w) => ({ w, d: Math.hypot(w.x - ship.x, w.y - ship.y), reviewed: w.id === reviewed }))
    .filter((o) => o.d <= CLAIM_RADIUS_PC)
    .sort((a, b) => Number(b.reviewed) - Number(a.reviewed) || a.d - b.d || a.w.id.localeCompare(b.w.id));
}
export function pressure(
  s: Pick<ShipView, 'crewCount' | 'hullCategory' | 'hullSize' | 'survival' | 'accessories'>,
) {
  const hull = HULLS[(s.hullCategory + '_' + s.hullSize) as `${HullCategory}_${HullSize}`];
  if (!hull || !s.crewCount) return null;
  const target =
    survivalCapacityT(hull.survivalCrewDays, s.crewCount) * survivalCapacityMult(s.accessories);
  const daily =
    survivalDrainTPerDay(s.hullCategory, 'transit', s.crewCount) * survivalDrainMult(s.accessories);
  if (!(target > 0 && daily > 0)) return null;
  const { food, water, oxygen } = s.survival;
  const threshold = fleeAlarmFraction(s.accessories, SURVIVAL_ALARM_FRACTION);
  const actual = limitingReserve(s.survival).amount;
  return {
    food: food / target,
    water: water / target,
    air: oxygen == null ? null : oxygen / (target * OXYGEN_RATION_RATIO),
    days: actual / daily,
    target,
    nominal: target / daily,
    extra: Math.max(0, (actual - target) / daily),
    alarm: (target * threshold) / daily,
    threshold,
  };
}
