/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { legPoint, legProgress, returnUnflown, type Plot } from '@atg/shared';
import { tankLabel } from '../i18n/displayUnits';
import type { ShipView } from '../api';

export type CourseShip = Pick<ShipView, 'status' | 'mission' | 'fuel' | 'x' | 'y'>;

export function currentCourse(ship: CourseShip, legId: string | undefined, now: number): boolean {
  if (ship.status !== 'transit') return legId === undefined;
  const flight = ship.mission;
  return !!flight?.payment && flight.payment.id === legId && now < Date.parse(flight.arrivesAt);
}

/** Project both gauges from the same clock, without mutating telemetry. */
export function courseDeparture(ship: CourseShip, now: number): Plot & {
  fuel: ShipView['fuel']; returned?: ShipView['fuel'];
} {
  const flight = ship.mission;
  if (ship.status !== 'transit' || !flight?.payment)
    return { x: ship.x, y: ship.y, fuel: ship.fuel };
  const t = legProgress(Date.parse(flight.departedAt), Date.parse(flight.arrivesAt), now);
  const position = legPoint(
    { x: flight.originX, y: flight.originY }, { x: flight.destX, y: flight.destY }, t,
  );
  return { ...position, ...returnUnflown(ship.fuel, flight.payment.draws, t, flight.payment.scoop) };
}

export function gradeList(returned: ShipView['fuel'], lang: 'en' | 'fr' = 'en'): string {
  return Object.entries(returned).map(([grade, units]) =>
    (units < 0.005 ? '<0.01' : units.toFixed(2)) + ' u ' + tankLabel(lang, grade),
  ).join(' · ') || '0.00 u';
}
