/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/COMBAT.md §4 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/**
 * What a Crusader builds with its own workshops. The orders are the
 * paced jobs of `workOrders.ts` and the probes those of `buildProbe`. This
 * file holds what only a ship needs, its authority, its berths and the
 * places of its warehouses.
 */
import { gameNow } from '../sim/devClock.js';
import {
  ALL_UNIT_KEYS, CRUSADER_UNIT_HOURS, crusaderVehicleCapacity, isCrusader, term, UNITS, unitBuildCost, unitStats,
  type CrusaderWorkshops, type UnitKey, type VehicleSize,
} from '@atg/shared';
import type pg from 'pg';
import { orderTransaction } from './orderTransaction.js';
import { notices, type Notice } from '../messages/catalogue.js';
import type { EventHandler } from '../sim/events.js';
import { recordMaker } from '../custody/makers.js';
import { reportCombat } from './combatReports.js';
import { assertOffSiege, assertShipFree, type CombatReader } from './combatRules.js';
import { requireClearLines, requirePortMovement } from './diplomacyPorts.js';
import { assertShipUnlisted } from './exchangeInventory.js';
import { carrierProbeQuotas } from './flightIndustry.js';
import { lockGround, lockHulls } from './hullLocks.js';
import { CommandError } from './planets.js';
import { deliverOrder } from './orderDelivery.js';
import { createWorkOrder } from './workOrders.js';

type Places = Record<VehicleSize, number>;

/** Lock the Crusader for an order of its captain. A stranger, a smaller
 * hull, a ship in combat and a ship on sale are refused. */
export async function commandWorkshops(
  c: pg.PoolClient, player: string, shipId: string, otherwise: Notice,
) {
  const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== player) throw new CommandError('forbidden', notices.doNotCommandShip);
  if (!isCrusader(ship.hull_category, ship.hull_size) || !ship.crusader_infra) {
    throw new CommandError('not_available', otherwise);
  }
  await assertShipFree(c, shipId);
  await assertShipUnlisted(c, shipId);
  return ship;
}

/** The pair moves goods only while both are at rest at the same berth. */
export async function lockFlyingBerth(
  c: pg.PoolClient, player: string, shipId: string, carrierId: string, nowMs: number, stationaryFreight = false,
) {
  await lockGround(c, { hulls: [shipId, carrierId], owner: player });
  const rows = await lockHulls(c, [shipId, carrierId]);
  const ship = rows.find(s => s.id === shipId);
  const carrier = rows.find(s => s.id === carrierId);
  if (!ship || !carrier) throw new CommandError('not_found', notices.berthNoLongerExists);
  if (ship.owner_id !== player || carrier.owner_id !== player) {
    throw new CommandError('forbidden', notices.bothShipsBelong);
  }
  if (!atRest(carrier)) throw new CommandError('not_available', notices.waitFlyingColonyStop);
  if (ship !== carrier && !mooredTo(ship, carrier.id)) {
    throw new CommandError('not_available', notices.moorShipSelectedFlyingDock);
  }
  for (const participant of rows) {
    await requirePortMovement(c, participant, nowMs, stationaryFreight);
    if (participant.nox_work || participant.claiming_target_id || participant.harvesting_star_id)
      throw new CommandError('not_available', notices.stopCurrentCollectionFirst);
  }
  if (carrier.hover_body_id) await assertOffSiege(c, carrier.hover_body_id);
  await requireClearLines(c, rows);
  return { ship, carrier };
}

/** A working Crusader that neither flies nor follows another ship. */
export function atRest(ship: pg.QueryResultRow) {
  return isCrusader(ship.hull_category, ship.hull_size) && !!ship.crusader_infra && !ship.follow_ship_id
    && ['idle', 'hovering'].includes(ship.status);
}

export function mooredTo(ship: pg.QueryResultRow, carrierId: string) {
  return ship.follow_ship_id === carrierId && ship.status === 'docked' && !ship.docked_body_id && !ship.hover_body_id;
}

/** Every place taken or promised. A vehicle on order holds its place from
 * the order, so a finished one always has somewhere to go. */
export async function vehiclePlaces(c: CombatReader, carriers: string[]) {
  const places = new Map(carriers.map((id): [string, Places] => [id, { s: 0, m: 0, l: 0 }]));
  if (!carriers.length) return places;
  const { rows } = await c.query<{ ship: string; size: VehicleSize; n: number }>(
    `SELECT ship,size,count(*)::int AS n FROM (
       SELECT ship_id::text AS ship,size FROM ground_units WHERE status='stored' AND ship_id=ANY($1::uuid[])
       UNION ALL
       SELECT ship_id::text,payload->>'size' FROM works WHERE closed_at IS NULL AND kind='unit' AND ship_id=ANY($1::uuid[])
       UNION ALL
       SELECT payload->>'shipId',payload->>'size' FROM events
         WHERE processed_at IS NULL AND kind='unit_built' AND NOT (payload ? 'workId') AND payload->>'shipId'=ANY($2::text[])
     ) taken GROUP BY ship,size`, [carriers, carriers],
  );
  for (const row of rows) places.get(row.ship)![row.size] = row.n;
  return places;
}

/** A vehicle back from a hold needs a place that no order has taken. */
export async function hasVehiclePlace(c: CombatReader, carrierId: string, size: VehicleSize) {
  return (await vehiclePlaces(c, [carrierId])).get(carrierId)![size] < crusaderVehicleCapacity()[size];
}

/**
 * Order one ground vehicle aboard. The ship knows every card and answers to
 * no local government, as it already does for weapons. The stores pay as work progresses. The vehicle joins the single queue of the workshops.
 */
export async function orderUnitAboard(
  pool: pg.Pool, player: string, shipId: string, input: { unit: string; level: number },
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date; cost: Record<string, number> }> {
  const key = input.unit as UnitKey;
  if (!ALL_UNIT_KEYS.includes(key) || !Number.isInteger(input.level) || input.level < 1 || input.level > UNITS[key].levels) {
    throw new CommandError('not_found', notices.variantDoesNotExist);
  }
  const { size } = UNITS[key];
  const cost = unitBuildCost(key, input.level) as Record<string, number>;
  return orderTransaction(pool, async (c) => {
    await commandWorkshops(c, player, shipId, notices.crusaderBuildVehiclesAboard);
    if (!await hasVehiclePlace(c, shipId, size)) {
      throw new CommandError('not_available',
        notices.carrierVehiclesFull(size.toUpperCase(), crusaderVehicleCapacity()[size]));
    }
    const { completesAt } = await createWorkOrder(c, {
      bodyId: null, factoryBuildingId: null, shipId, kind: 'unit',
      payload: { shipId, playerId: player, unitKey: key, level: input.level, size },
      cost, totalHours: CRUSADER_UNIT_HOURS,
      nowMs: opts.nowMs ?? gameNow(), timeScale: Math.max(opts.timeScale ?? 1, 1e-9),
    });
    return { completesAt, cost };
  });
}

/** unit_built { shipId, playerId, unitKey, level, size }: the vehicle takes
 * the place its order kept. A ship lost or taken meanwhile gets nothing. */
export const unitBuilt: EventHandler = async (c, event) => {
  if (event.payload.workId) return deliverOrder(c, event, unitBuilt);
  const { shipId, playerId } = event.payload;
  const { rows: [ship] } = await c.query(
    'SELECT name,owner_id FROM ships WHERE id=$1 AND crusader_infra IS NOT NULL FOR UPDATE', [shipId],
  );
  if (!ship?.owner_id || ship.owner_id !== playerId) return;
  const key = event.payload.unitKey as UnitKey;
  const level = Number(event.payload.level);
  const nowMs = event.dueAt.getTime();
  const { rows: [unit] } = await c.query(
    `INSERT INTO ground_units(ship_id,owner_id,unit_key,level,hp,created_at)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [shipId, playerId, key, level, unitStats(key, level).hp, new Date(nowMs)],
  );
  await recordMaker(c, 'unit', unit.id, ship.owner_id, nowMs);
  await reportCombat(c, [ship.owner_id], {
    incident: unit.id, when: nowMs, kind: 'ground', title: `Reserve ready · ${ship.name}`,
    detail: `${term('en', key)} L${level} entered the onboard warehouses.`,
  });
};

/** One owner-scoped reading for all the Crusaders of a fleet. */
export async function workshopsOf(
  c: CombatReader, owner: string, carriers: string[], nowMs: number,
): Promise<Map<string, CrusaderWorkshops>> {
  if (!carriers.length) return new Map();
  const [probes, places, { rows }] = await Promise.all([
    carrierProbeQuotas(c, carriers, nowMs),
    vehiclePlaces(c, carriers),
    c.query(
      `SELECT ship_id,unit_key AS key,level,count(*)::int AS count FROM ground_units
         WHERE status='stored' AND owner_id=$2 AND ship_id=ANY($1::uuid[])
         GROUP BY ship_id,unit_key,level ORDER BY unit_key,level`, [carriers, owner],
    ),
  ]);
  return new Map(carriers.map(id => [id, {
    probes: probes.get(id)!,
    vehicles: rows.filter(r => r.ship_id === id).map(({ key, level, count }) => ({ key, level, count })),
    vehiclePlaces: places.get(id)!,
  }]));
}
