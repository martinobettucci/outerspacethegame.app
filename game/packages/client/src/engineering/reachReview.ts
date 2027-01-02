/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 | docs/FLIGHT.md §8 */
import { returnPassage, type Plot } from '@atg/shared';
import type { GalaxyBody, ShipView } from '../api';
import { flightReading } from '../components/CourseReview';

export interface StationedFlight {
  id: string;
  name: string;
  days: number;
  burn: number;
  /** In the tank, with what the port adds at departure. */
  usable: number;
  enough: boolean;
}
type Yard = Plot & { id: string; stock: Partial<Record<string, { amount: number }>> };

/** Time and fuel over this distance for each ship that would leave from the
 * yard world, with the same reading as the review of an ordinary course. */
export function stationedHulls(world: Yard, fleet: readonly ShipView[], bodies: GalaxyBody[], pc: number, scale: number): StationedFlight[] {
  return fleet.flatMap((ship) => {
    const docked = ship.status === 'docked' && ship.dockedBodyId === world.id;
    const hovering = ship.status === 'hovering' && ship.hoverBodyId === world.id;
    if (!(docked || hovering) || ship.followShipId) return [];
    const port = docked && ship.tankU > 0 ? world.stock['fuel_' + ship.fuelType]?.amount ?? 0 : 0;
    const leg = flightReading(ship, bodies, scale, port);
    if (!leg) return [];
    const { outboundDays: days, burn, arrivalFuel } = returnPassage(pc, leg);
    return [{ id: ship.id, name: ship.name, days, burn, usable: leg.usable, enough: arrivalFuel >= -1e-9 }];
  });
}
