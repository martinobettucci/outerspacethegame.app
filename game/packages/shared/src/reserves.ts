/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { crewNeeds, crewSize, supplyRoom, supplySlot, type Stores, type Supplies, type Watch } from './crewSupplies.js';
import { HULLS } from './ships.js';
import { survivalCapacityMult } from './passives.js';
import type { ResourceId } from './resources.js';

export interface ReserveGauge {
  hullCategory: string;
  hullSize: string | null;
  accessories: readonly string[];
  fuelType: string;
  fuel: Record<string, number>;
  tankU: number;
  crewPeople: Watch;
  survival: Stores;
}

/** Rated provisions of a hull for its crew, larder included. */
export function crewCapacity(
  ship: Pick<ReserveGauge, 'hullCategory' | 'hullSize' | 'accessories' | 'crewPeople'>,
): Supplies | null {
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  return hull
    ? supplyRoom(ship.crewPeople, hull.survivalCrewDays * survivalCapacityMult(ship.accessories))
    : null;
}

/** Share of the rated provisions aboard, for the gauges of a flight programme.
 * Meals of either diet count together. A reserve that nobody aboard lives on
 * is never missing. Null without a crew, or without a record of the air. */
export function reserveFill(
  ship: Pick<ReserveGauge, 'hullCategory' | 'hullSize' | 'accessories' | 'crewPeople' | 'survival'>,
  gauge: 'food' | 'water' | 'oxygen',
): number | null {
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  if (!hull || !crewSize(ship.crewPeople)) return null;
  const needs = crewNeeds(ship.crewPeople, hull.survivalCrewDays * survivalCapacityMult(ship.accessories));
  const need = gauge === 'food' ? needs.food + needs.cultured : needs[gauge];
  if (!need) return 1;
  const { food, cultured, [gauge]: stock } = ship.survival;
  if (stock == null) return null;
  return (gauge === 'food' ? food + (cultured ?? 0) : stock) / need;
}

/** Fuel types never mix on crew ships. Automated probes keep their
 * dedicated multi-fuel transfer line and cannot use a cargo hose. Fuel cells
 * and silicon enter a crew reserve only when somebody aboard lives on them. */
export function reserveGauge(ship: ReserveGauge, resource: ResourceId) {
  const room = crewCapacity(ship);
  if (!room) return null;
  if (resource === `fuel_${ship.fuelType}`) {
    const amount = ship.fuel[ship.fuelType] ?? 0;
    return { amount, capacity: ship.tankU, room: Math.max(0, ship.tankU - amount), slot: 'fuel' as const };
  }
  const slot = supplySlot(resource, ship.crewPeople);
  if (!slot) return null;
  const amount = ship.survival[slot] ?? 0;
  return { amount, capacity: room[slot], room: Math.max(0, room[slot] - amount), slot };
}

/** A hose can be deployed only between these stationary positions.
 * Attached vessels are checked against the carrier by the service. */
export const SERVICE_DISTANCE_PC = 1;
export const SERVICE_POSITIONS = ['idle', 'stranded', 'hovering', 'docked'];
export function insideServiceRange(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= SERVICE_DISTANCE_PC + 1e-9;
}
