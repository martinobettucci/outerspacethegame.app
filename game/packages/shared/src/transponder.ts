/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §4 | docs/DAT.md §14.135 */

import type { IssuedName } from './ships.js';
import type { HullSize } from './types.js';

export const TRANSPONDER_KEYS = ['beacon_transponder', 'beacon_transponder_enhanced'] as const;

export function carriesTransponder(accessories: readonly string[]): boolean {
  return TRANSPONDER_KEYS.some((key) => accessories.includes(key));
}

export interface TransponderShip {
  on: boolean;
  accessories: readonly string[];
  status: string;
  followShipId: string | null;
}

/** What links a reader to the captain of a ship, as the server reads it now. */
export interface TransponderRelation {
  captain: boolean;
  friend: boolean;
  faction: boolean;
  blocked: boolean;
}

export type TransponderAudience = 'friend' | 'faction';

/** A hull stored, abandoned or carried inside another emits nothing. */
export function transponderEmits(ship: TransponderShip): boolean {
  return ship.on && carriesTransponder(ship.accessories)
    && ship.status !== 'warehoused' && ship.status !== 'derelict'
    && !(ship.status === 'docked' && ship.followShipId);
}

/** By which link a reader sees this ship, or null. The captain reads their own fleet elsewhere. */
export function transponderAudience(ship: TransponderShip, relation: TransponderRelation): TransponderAudience | null {
  if (relation.captain || relation.blocked || !transponderEmits(ship)) return null;
  if (relation.friend) return 'friend';
  return relation.faction && ship.accessories.includes('beacon_transponder_enhanced') ? 'faction' : null;
}

/** All that a transponder gives away. No hold, crew, fuel, hull or combat state. */
export interface TransponderBeacon {
  id: string;
  name: string;
  issuedName?: IssuedName;
  category: string;
  size: HullSize | null;
  ownerName: string;
  link: TransponderAudience;
  x: number;
  y: number;
  /** The world the ship stands at, only when the reader has discovered it. */
  at?: { id: string; name: string };
  /** Present under way. The world of the destination is named under the same condition. */
  to?: { x: number; y: number; body?: { id: string; name: string } };
}
