/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { flightTank, legPoint, legProgress, type FlightTank, type Plot } from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';
import { tankLabel } from '../i18n/displayUnits';
import type { ShipView } from '../api';

export type CourseShip = Pick<ShipView, 'status' | 'mission' | 'fuel' | 'x' | 'y'>;

export function currentCourse(ship: CourseShip, legId: string | undefined, now: number): boolean {
  if (ship.status !== 'transit') return legId === undefined;
  const flight = ship.mission;
  return !!flight?.payment && flight.payment.id === legId && now < Date.parse(flight.flightEndsAt ?? flight.arrivesAt);
}

/** The tank of a ship in flight at this instant, by the rule of the server.
 * Null at rest, where the fleet reply is the tank. */
export function tankInFlight(ship: Pick<CourseShip, 'status' | 'mission'>, now: number): FlightTank | null {
  const flight = ship.mission;
  if (ship.status !== 'transit' || !flight?.payment) return null;
  const { balance, draws, scoop, bends } = flight.payment;
  return flightTank(balance, draws, legProgress(Date.parse(flight.departedAt), Date.parse(flight.flightEndsAt ?? flight.arrivesAt), now, bends), scoop);
}

/** What the gauge shows now. */
export function tankNow(ship: Pick<CourseShip, 'status' | 'mission' | 'fuel'>, now: number): ShipView['fuel'] {
  return tankInFlight(ship, now)?.fuel ?? ship.fuel;
}

/** Project both gauges from the same clock, without mutating telemetry. */
export function courseDeparture(ship: CourseShip, now: number): Plot & {
  fuel: ShipView['fuel']; unburned?: ShipView['fuel'];
} {
  const flight = ship.mission;
  if (ship.status !== 'transit' || !flight?.payment)
    return { x: ship.x, y: ship.y, fuel: ship.fuel };
  const t = legProgress(Date.parse(flight.departedAt), Date.parse(flight.flightEndsAt ?? flight.arrivesAt), now, flight.payment.bends);
  const position = legPoint(
    { x: flight.originX, y: flight.originY }, { x: flight.destX, y: flight.destY }, t,
  );
  const { fuel, unburned } = tankInFlight(ship, now)!;
  return { ...position, fuel, unburned };
}

export function gradeList(tank: ShipView['fuel'], lang: 'en' | 'fr' = 'en'): string {
  return Object.entries(tank).map(([grade, units]) =>
    (units < 0.005 ? '<' + routeValue(0.01, lang, 2) : routeValue(units, lang, 2)) + ' u ' + tankLabel(lang, grade),
  ).join(' · ') || routeValue(0, lang, 2) + ' u';
}
