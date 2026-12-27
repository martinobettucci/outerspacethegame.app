/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { deniedDuring } from '../custody/holdPolicy.js';
import { holdCapacity } from './hold.js';
import { worldMode } from '../custody/worldAccess.js';
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §4 | docs/DESIGN_GUIDE.md §6/§10.1 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, automaticStorage, containersUsedTotal, GARRISON_SLOTS_PER_TILE,
  vehicleCapacity, type FreightKind, type FreightStop, type StorageRequest,
  type GroundVehicle, type VehicleSize, type Voice,
} from '@atg/shared';
import type pg from 'pg';
import { type CombatReader, combatMs } from './combatRules.js';
import { activeRooms } from './storageRooms.js';
import type { visitorRule } from './diplomacyAccess.js';

/** Null addresses the unbuilt buffer. Omitting the last argument counts
 * all balances. Installing and withdrawing reserve their physical home
 * until completion, closing double-booking across ships and vehicles. */
export async function storedGroundCount(
  c: CombatReader, bodyId: string, size: VehicleSize, warehouseId?: string | null,
) {
  const { rows } = await c.query(
    `SELECT count(*)::int AS n FROM ground_units WHERE body_id=$1 AND size=$2
        AND status IN ('stored','installing','returning')
        AND ($3::boolean OR warehouse_id IS NOT DISTINCT FROM $4::uuid)`,
    [bodyId, size, warehouseId === undefined, warehouseId ?? null],
  );
  return Number(rows[0]?.n ?? 0);
}

type Balances = Record<VehicleSize, number>;

export async function groundBalances(c: CombatReader, bodyId: string) {
  const warehouses = await activeRooms(c, bodyId);
  const { rows: counts } = await c.query(
    `SELECT warehouse_id,size,count(*)::int AS n FROM (
         SELECT warehouse_id,size FROM ground_units WHERE body_id=$1 AND status IN ('stored','installing','returning')
         UNION ALL SELECT warehouse_id,hull_size FROM ships WHERE docked_body_id=$1 AND status='warehoused'
           AND NOT port_collection
       ) reserved WHERE size IN ('s','m','l') GROUP BY warehouse_id,size`, [bodyId],
  );
  const stored: Balances = { s: 0, m: 0, l: 0 };
  const perStore = new Map<string | null, Balances>();
  for (const row of counts) {
    const size = row.size as VehicleSize;
    const store = perStore.get(row.warehouse_id) ?? { s: 0, m: 0, l: 0 };
    store[size] += row.n;
    stored[size] += row.n;
    perStore.set(row.warehouse_id, store);
  }
  const capacity = vehicleCapacity(warehouses.map((w) => w.level));
  return { stored, capacity, perStore, warehouses };
}

export function groundSpace(
  balances: Awaited<ReturnType<typeof groundBalances>>, size: VehicleSize, request?: StorageRequest,
) {
  const occupied = new Map(Array.from(balances.perStore, ([id, counts]) => [id, counts[size]] as const));
  return automaticStorage(size, balances.warehouses, occupied, request);
}

export function privateVehicleSpace(balances: Awaited<ReturnType<typeof groundBalances>>): Balances {
  return {
    s: groundSpace(balances, 's').available,
    m: groundSpace(balances, 'm').available,
    l: groundSpace(balances, 'l').available,
  };
}

export async function freeGroundPosition(
  c: CombatReader, bodyId: string, size: VehicleSize, allowBuffer = true,
) {
  return groundSpace(await groundBalances(c, bodyId), size, { allowBuffer }).place;
}

type Storage = Awaited<ReturnType<typeof groundBalances>>;
type Visitor = Awaited<ReturnType<typeof visitorRule>>;

/** Hulls follow guest parking, units follow the garrison rule of
 * privateStorage. The same request answers the reading and the delivery. */
export async function freightAccess(c: CombatReader, bodyId: string, visitor: Visitor, storage: Storage) {
  const mode = await worldMode(c, bodyId);
  const position = (kind: FreightKind, size: VehicleSize) => {
    const garrison = kind === 'unit' && visitor.garrison;
    if (!visitor.owner && !visitor.parking && !garrison) return;
    return groundSpace(storage, size, {
      allowBuffer: visitor.owner, guestParking: !visitor.owner && !garrison,
    }).place;
  };
  const stop = (kind: FreightKind, size: VehicleSize): FreightStop | null => {
    if (deniedDuring(mode, 'garrison')) return 'paused';
    if (position(kind, size)) return null;
    return visitor.owner || visitor.parking || (kind === 'unit' && visitor.garrison) ? 'full' : 'parking';
  };
  const delivery = (kind: FreightKind) => ({ s: stop(kind, 's'), m: stop(kind, 'm'), l: stop(kind, 'l') });
  return {
    position,
    pickupPaused: deniedDuring(mode, visitor.owner ? 'garrison' : 'guestPickup'),
    delivery: { unit: delivery('unit'), ship: delivery('ship') },
  };
}

export async function groundSlots(c: CombatReader, bodyId: string) {
  const { rows } = await c.query(
    `SELECT b.tiles,
       (SELECT coalesce(sum(level),0)::int FROM buildings d WHERE d.body_id=b.id
          AND d.key='military_district' AND d.status='active') AS districts,
       (SELECT coalesce(sum(level),0)::int FROM ground_units u WHERE u.body_id=b.id
          AND u.status IN ('installing','installed','returning','impounded')) AS occupied,
       (SELECT count(*)::int FROM ground_units t WHERE t.body_id=b.id
          AND t.status IN ('installing','returning')) AS transitions
      FROM bodies b WHERE b.id=$1`, [bodyId],
  );
  const row = rows[0];
  return {
    slots: Math.floor(row.tiles * GARRISON_SLOTS_PER_TILE * (1 + COMBAT.districtSlotsPerLevel * row.districts)),
    occupied: Number(row.occupied), transitions: Number(row.transitions),
  };
}

export function asGroundVehicle(row: pg.QueryResultRow, playerId: string, voice?: Voice | null): GroundVehicle {
  return {
    id: row.id, name: row.display_name, own: row.owner_id === playerId,
    key: row.unit_key, level: row.level, hp: row.hp, size: row.size,
    status: row.status, powered: row.powered,
    ...(row.owner_id===playerId&&row.custody?{custody:row.custody}:{}),
    ...(row.owner_id===playerId&&{voice:voice??null}),
    transitionAt: row.transition_at ? combatMs(row.transition_at) : null,
    serviceAt: row.service_at ? combatMs(row.service_at) : null,
    warehouse: !!row.warehouse_id,
    posture: row.posture, priority: row.priority,
    ...(row.ship_id && { carrierId: row.ship_id }),
  };
}

export function holdBalance(row: pg.QueryResultRow) {
  return {
    containers: holdCapacity(row),
    used: containersUsedTotal(row.cargo ?? {}, row.item_cargo ?? [], Number(row.vehicle_containers ?? 0)),
  };
}

export async function moveUnitFreight(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string, shipId: string,
  direction: 'load' | 'unload',
) {
  // The Garrison order and the physical hold use one locked command.
  const { moveVehicleFreight } = await import('./vehicleFreight.js');
  await moveVehicleFreight(c, playerId, shipId, { bodyId, kind: 'unit', vehicleId: unitId, direction });
}
