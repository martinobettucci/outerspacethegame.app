/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
import './TripFuel.css';
import { totalFuelUnits } from '@atg/shared';
import type { ShipView } from '../api';
import { fleetLabels } from '../i18n/fleetLabels';
import { formatMetric } from '../i18n/displayUnits';
import { tankInFlight } from './courseTurn';

/** Below what the figures can show, the tank reads as empty. */
const TRACE = 0.05;

export function tripFuel(ship: Pick<ShipView, 'status' | 'mission' | 'tankU'>, now: number) {
  const tank = ship.tankU > 0 ? tankInFlight(ship, now) : null;
  if (!tank) return null;
  const left = totalFuelUnits(tank.fuel), burn = totalFuelUnits(tank.unburned);
  const arrival = totalFuelUnits(ship.mission!.payment!.balance);
  return { left, burn, pickup: Math.max(0, arrival + burn - left), arrival };
}

/** What the trip still takes from the tank, and what it leaves. */
export function TripFuel({ ship, now, lang }: { ship: ShipView; now: number; lang: 'en' | 'fr' }) {
  const legends = fleetLabels[lang];
  const trip = tripFuel(ship, now);
  if (!trip) return null;
  const units = (n: number) => formatMetric(lang, n, '', 1) + ' u';
  const dry = trip.arrival < TRACE;
  return (
    <dl className="trip-fuel" aria-label={legends.tripFuel}>
      <div><dt>{legends.tripStillBurns}</dt><dd>{units(trip.burn)}</dd></div>
      {trip.pickup >= TRACE && <div><dt>{legends.tripStillCollects}</dt><dd>{units(trip.pickup)}</dd></div>}
      <div data-low={dry || undefined}>
        <dt>{legends.tripArrival}</dt><dd>{units(trip.arrival)}{dry && ' · ' + legends.tripDry}</dd>
      </div>
    </dl>
  );
}
