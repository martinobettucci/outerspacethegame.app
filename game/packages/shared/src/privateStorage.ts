/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import type { VehicleSize } from './types.js';
import { FREE_GROUND_BUFFER, WAREHOUSE_L1_CAPACITY, WAREHOUSE_LEVEL_MULT } from './units.js';

export type StorageKind = VehicleSize | 'items';

export interface ActiveRoom {
  id: string;
  level: number;
  public: boolean;
  guestParking?: boolean;
}

export interface StorageRequest {
  reserved?: number;
  allowBuffer?: boolean;
  guestParking?: boolean;
  requestedId?: string;
}

export function roomCapacity(kind: StorageKind, level: number) {
  return WAREHOUSE_L1_CAPACITY[kind] * (WAREHOUSE_LEVEL_MULT[level - 1] ?? 0);
}

/** Active rooms arrive in preference order. A null address is the owner's
 * buffer. An absent place means wait. Displaced stock and outstanding
 * reservations still consume capacity after a closure or downgrade. */
export function automaticStorage(
  kind: StorageKind, rooms: readonly ActiveRoom[], occupied: ReadonlyMap<string | null, number>,
  request: StorageRequest = {},
): { available: number; place?: { id: string | null } } {
  const buffer = FREE_GROUND_BUFFER[kind];
  const loose = occupied.get(null) ?? 0;
  let free = Math.max(0, buffer - loose);
  let excess = Math.max(0, loose - buffer) + (request.reserved ?? 0);
  let eligible = 0;
  let place: { id: string | null } | undefined;
  const active = new Set(rooms.map(room => room.id));
  for (const [id, count] of occupied) {
    if (id !== null && !active.has(id)) excess += count;
  }
  for (const room of rooms) {
    const remaining = roomCapacity(kind, room.level) - (occupied.get(room.id) ?? 0);
    if (remaining < 0) excess -= remaining;
    if (room.public || remaining <= 0) continue;
    free += remaining;
    if (request.guestParking && !room.guestParking) continue;
    if (request.requestedId && request.requestedId !== room.id) continue;
    eligible += remaining;
    place ??= { id: room.id };
  }
  if (!request.guestParking && request.allowBuffer !== false && !request.requestedId && loose < buffer) {
    eligible += buffer - loose;
    place ??= { id: null };
  }
  const available = Math.max(0, Math.min(eligible, free - excess));
  return available && place ? { available, place } : { available: 0 };
}
