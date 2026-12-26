/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
import type { IssuedName } from './ships.js';
import type { HullCategory, VehicleSize } from './types.js';
import { VEHICLE_CARGO_CONTAINERS, type UnitKey } from './units.js';

export type FreightBlock =
  | 'dock' | 'siege' | 'paused' | 'parking' | 'full' | 'space' | 'hulls'
  | 'sale' | 'sealed' | 'busy' | 'crew' | 'hold' | 'location';

export type FreightKind = 'unit' | 'ship';
export type FreightStop = 'full' | 'parking' | 'paused' | 'hulls';

export interface FreightCarrier {
  id: string;
  name: string;
  issuedName?: IssuedName;
  category: HullCategory;
  size: VehicleSize;
  /** Used includes vehicles and sealed parcels once, alongside loose cargo. */
  used: number;
  sealedContainers: number;
  containers: number;
  blocked: FreightBlock | null;
}

export type FreightVehicle = {
  id: string;
  size: VehicleSize;
  hp: number;
  carrierId: string | null;
  blocked: FreightBlock | null;
} & (
  | { kind: 'unit'; key: UnitKey; level: number; escrow: boolean }
  | { kind: 'ship'; name: string; issuedName?: IssuedName; category: HullCategory }
);

export interface FreightPort {
  id: string;
  /** A world, or the own flying colony the hull is moored to. */
  site: 'world' | 'carrier';
  name: string;
  own: boolean;
  siege: boolean;
  pickupPaused: boolean;
  /** Guests learn only whether their own vehicle would be accepted. A
   * garrison permit admits ground units. Stored hulls need guest parking. */
  delivery: Record<FreightKind, Record<VehicleSize, FreightStop | null>>;
}

export interface FreightDeck {
  port: FreightPort | null;
  carriers: FreightCarrier[];
  vehicles: FreightVehicle[];
}

/** The port the captain was reading: a world or their own Crusader. */
export type FreightSite = { bodyId: string; carrierId?: undefined } | { carrierId: string; bodyId?: undefined };

export type FreightOrder = FreightSite & {
  vehicleId: string;
  kind: FreightKind;
  direction: 'load' | 'unload';
};

/** The order pins the source as well as the destination. A repeated click
 * must never turn last turn's load into an unload (or vice versa). */
export function freightRefusal(
  port: FreightPort | null, carrier: FreightCarrier, vehicle: FreightVehicle,
  direction: FreightOrder['direction'],
): FreightBlock | null {
  if (!port) return 'dock';
  if (port.siege) return 'siege';
  if (carrier.blocked || vehicle.blocked) return carrier.blocked ?? vehicle.blocked;
  if (direction === 'unload') {
    if (vehicle.carrierId !== carrier.id) return 'location';
    return port.delivery[vehicle.kind][vehicle.size];
  }
  if (vehicle.carrierId || (vehicle.kind === 'ship' && vehicle.id === carrier.id)) return 'location';
  if (port.pickupPaused) return 'paused';
  return carrier.used + VEHICLE_CARGO_CONTAINERS[vehicle.size] > carrier.containers ? 'space' : null;
}
