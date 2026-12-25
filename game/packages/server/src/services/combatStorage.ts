/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices } from '../messages/catalogue.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §4 | docs/DESIGN_GUIDE.md §6/§10.1 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, automaticStorage, containersUsedTotal, effectiveContainers, GARRISON_SLOTS_PER_TILE,
  HULLS, VEHICLE_CARGO_CONTAINERS, vehicleCapacity, type StorageRequest,
  type GroundVehicle, type VehicleSize, type HullCategory, type HullSize,
} from '@atg/shared';
import type pg from 'pg';
import { type CombatReader, combatMs, assertOffSiege, assertShipFree } from './combatRules.js';
import { activeRooms } from './storageRooms.js';
import { visitorRule } from './diplomacyAccess.js';
import { CommandError } from './planets.js';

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

export function asGroundVehicle(row: pg.QueryResultRow, playerId: string): GroundVehicle {
  return {
    id: row.id, name: row.display_name, own: row.owner_id === playerId,
    key: row.unit_key, level: row.level, hp: row.hp, size: row.size,
    status: row.status, powered: row.powered,
    ...(row.owner_id===playerId&&row.custody?{custody:row.custody}:{}),
    transitionAt: row.transition_at ? combatMs(row.transition_at) : null,
    serviceAt: row.service_at ? combatMs(row.service_at) : null,
    warehouse: !!row.warehouse_id,
    posture: row.posture, priority: row.priority,
    ...(row.ship_id && { carrierId: row.ship_id }),
  };
}

export function holdBalance(row: pg.QueryResultRow) {
  const hull = HULLS[`${row.hull_category}_${row.hull_size}` as `${HullCategory}_${HullSize}`];
  return {
    containers: effectiveContainers(hull?.containers ?? 0, row.accessories ?? []),
    used: containersUsedTotal(row.cargo ?? {}, row.item_cargo ?? [], Number(row.vehicle_containers ?? 0)),
  };
}

export async function moveUnitFreight(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string, shipId: string,
  direction: 'load' | 'unload',
) {
  const { rows: bodies } = await c.query(
    "SELECT owner_id FROM bodies WHERE id=$1 AND body_type='planet' FOR UPDATE", [bodyId],
  );
  const { rows: ships } = await c.query(
    `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND docked_body_id=$3 AND status='docked'
       AND hull_category IN ('cargo','civil','combat') FOR UPDATE`, [shipId, playerId, bodyId],
  );
  const ship = ships[0];
  if (!ship || !bodies[0]) throw new CommandError('not_found', notices.dockCarrierCargoSpaceHere);
  const { rows } = await c.query(
    'SELECT * FROM ground_units WHERE id=$1 AND owner_id=$2 FOR UPDATE', [unitId, playerId],
  );
  const unit = rows[0];
  if (!unit) throw new CommandError('not_found', notices.vehicleNoLongerYours);
  await assertOffSiege(c, bodyId);
  // A paid vehicle already belongs to its visitor. Loading that exact
  // property is an exit. Unloading would create a new local obligation.
  const collecting=direction==='load'&&bodies[0].owner_id!==playerId
  await requireWorldService(c,bodyId,collecting?'guestPickup':'garrison',true);
  await assertShipFree(c, shipId);
  const { assertUnitUnlisted, assertShipUnlisted } = await import('./exchange.js');
  await assertShipUnlisted(c, shipId);
  await assertUnitUnlisted(c, unitId);
  if (direction === 'load') {
    if (unit.body_id !== bodyId || !['stored','escrow'].includes(unit.status)) {
      throw new CommandError('not_available', notices.reserveOrUnitAwaitingCollection);
    }
    // The carrier is actually docked and both it and this unlisted unit
    // belong to the same player. This covers purchases and collection
    // after eviction. A revoked guest cannot deliver new reserves.
    const { containers, used } = holdBalance(ship);
    if (used + VEHICLE_CARGO_CONTAINERS[unit.size as VehicleSize] > containers) {
      throw new CommandError('not_available', notices.carrierTooFewEmptyContainers);
    }
    await c.query(
      `UPDATE ground_units SET status='cargo',ship_id=$2,body_id=NULL,warehouse_id=NULL,
          powered=false,service_at=NULL,transition_at=NULL WHERE id=$1`, [unitId, shipId],
    );
  } else {
    if (unit.status !== 'cargo' || unit.ship_id !== shipId) {
      throw new CommandError('not_available', notices.vehicleNotAboardCarrier);
    }
    const privileges = await visitorRule(c, bodyId, playerId);
    if (!privileges.owner && !privileges.garrison && !privileges.parking) {
      throw new CommandError('forbidden', notices.worldDoesNotAcceptReserves);
    }
    const { place } = groundSpace(await groundBalances(c, bodyId), unit.size, {
      allowBuffer: privileges.owner,
      guestParking: !privileges.owner && !privileges.garrison,
    });
    if (!place) throw new CommandError('not_available',
      privileges.owner ? notices.vehicleStorageFull : notices.noGuestVehicleSpace);
    await c.query(
      `UPDATE ground_units SET status='stored',ship_id=NULL,body_id=$2,warehouse_id=$3 WHERE id=$1`,
      [unitId, bodyId, place.id],
    );
  }
}
