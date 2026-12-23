/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { autoTradeDestination } from './autoTrade.js';
import { HULLS, rationRatio, survivalCapacityT, type Stores } from './ships.js';
import { survivalCapacityMult } from './passives.js';
import type { ResourceId } from './resources.js';

export interface ReserveGauge {
  hullCategory: string;
  hullSize: string | null;
  accessories: readonly string[];
  fuelType: string;
  fuel: Record<string, number>;
  tankU: number;
  crewCount: number;
  survival: Stores;
}

/** Fuel types never mix on crew ships. Automated probes keep their
 * dedicated multi-fuel transfer line and cannot use a cargo hose. */
export function reserveGauge(ship: ReserveGauge, resource: ResourceId) {
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  if (!hull) return null;
  const target = autoTradeDestination(resource, ship.fuelType);
  if (target === 'cargo') return null;
  if (target === 'tank') {
    const amount = ship.fuel[ship.fuelType] ?? 0;
    return {
      target,
      amount,
      capacity: ship.tankU,
      room: Math.max(0, ship.tankU - amount),
      slot: 'fuel' as const,
    };
  }
  if (ship.crewCount <= 0) return null;
  const slot = target === 'survival_food' ? 'food' : target === 'survival_water' ? 'water' : 'oxygen';
  const amount = ship.survival[slot] ?? 0;
  const capacity =
    survivalCapacityT(hull.survivalCrewDays, ship.crewCount) *
    survivalCapacityMult(ship.accessories) *
    rationRatio(slot);
  return { target, amount, capacity, room: Math.max(0, capacity - amount), slot } as const;
}

/** A hose can be deployed only between these stationary positions.
 * Attached vessels are checked against the carrier by the service. */
export const SERVICE_DISTANCE_PC = 1;
export const SERVICE_POSITIONS = ['idle', 'stranded', 'hovering', 'docked'];
export function insideServiceRange(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= SERVICE_DISTANCE_PC + 1e-9;
}
