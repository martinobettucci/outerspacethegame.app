/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { legPoint, legProgress, returnUnflown, type Plot } from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';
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
  const t = legProgress(Date.parse(flight.departedAt), Date.parse(flight.arrivesAt), now, flight.payment.bends);
  const position = legPoint(
    { x: flight.originX, y: flight.originY }, { x: flight.destX, y: flight.destY }, t,
  );
  return { ...position, ...returnUnflown(ship.fuel, flight.payment.draws, t, flight.payment.scoop) };
}

export function gradeList(returned: ShipView['fuel'], lang: 'en' | 'fr' = 'en'): string {
  return Object.entries(returned).map(([grade, units]) =>
    (units < 0.005 ? '<' + routeValue(0.01, lang, 2) : routeValue(units, lang, 2)) + ' u ' + tankLabel(lang, grade),
  ).join(' · ') || routeValue(0, lang, 2) + ' u';
}
