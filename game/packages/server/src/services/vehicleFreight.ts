/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow } from '../sim/devClock.js';
import type { PortOrder } from '@atg/shared';
import { recomputePlanetRates } from '../sim/rebase.js';
import { leaveParking } from './portLedger.js';
import { collectVisit } from './portSale.js';
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-46 | docs/VEHICLE_FREIGHT.md | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
import {
  crusaderVehicleCapacity, freightRefusal, isCrusader, type FreightBlock, type FreightCarrier, type FreightDeck,
  type FreightKind, type FreightOrder, type FreightPort, type FreightStop, type FreightVehicle, type VehicleSize,
} from '@atg/shared';
import type pg from 'pg';
import { activeSubjects } from '../custody/mobileGuard.js';
import { requireWorldService } from '../custody/worldAccess.js';
import { stored } from '../observatory/clocks.js';
import { transition } from '../observatory/journal.js';
import { evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { assertOffSiege, assertShipFree, isUnderSiege, type CombatReader } from './combatRules.js';
import { freeGroundPosition, freightAccess, groundBalances, holdBalance } from './combatStorage.js';
import type { ConversionState } from './conversions.js';
import { atRest, lockFlyingBerth, vehiclePlaces } from './crusaderWorkshops.js';
import { visitorRule } from './diplomacyAccess.js';
import { assertShipUnlisted, assertUnitUnlisted } from './exchangeInventory.js';
import { lockGround } from './hullLocks.js';
import { CommandError } from './planets.js';
import { requireOpenQuay } from './quay.js';
import { notices } from '../messages/catalogue.js';
import type { Notice } from '../messages/catalogue.js';

type Row = pg.QueryResultRow;
type Scope = { shipId: string } | { bodyId: string };
const missing = () => new CommandError('not_found', notices.freightNotHere);
const noCarrier = () => new CommandError('not_found', notices.dockCarrierCargoSpaceHere);

/** Sale, seal, siege and pause have their own guards, which name the exact
 * commitment. These entries stay as the last word if a reading disagrees. */
const plain: Record<Exclude<FreightBlock, 'parking' | 'full'>, Notice> = {
  hulls: notices.freightHullsStayDocked,
  dock: notices.dockCarrierCargoSpaceHere,
  siege: notices.freightSiege,
  paused: notices.freightPaused,
  space: notices.carrierTooFewEmptyContainers,
  sale: notices.freightOnSale,
  sealed: notices.freightSealed,
  busy: notices.freightBusy,
  crew: notices.freightCrewed,
  hold: notices.freightLaden,
  location: notices.freightElsewhere,
};
function refusal(reason: FreightBlock, own: boolean, kind: FreightKind): Notice {
  if (reason === 'parking') return kind === 'unit' ? notices.worldDoesNotAcceptReserves : notices.storageRequiresFriendlyPort;
  if (reason !== 'full') return plain[reason];
  return own ? notices.vehicleStorageFull : kind === 'unit' ? notices.noGuestVehicleSpace : notices.noGuestHullSpace;
}

/** A ground order names the side it expected the unit on. */
const misplaced = (direction: FreightOrder['direction']): Notice =>
  direction === 'load' ? notices.reserveOrUnitAwaitingCollection : notices.vehicleNotAboardCarrier;

function storedHullBlock(row: Row): FreightBlock | null {
  if (row.crew || row.settlers) return 'crew';
  if (row.vehicle_containers || row.item_cargo?.length || row.item_cargo_ids?.length ||
      Object.values(row.cargo ?? {}).some(n => Number(n) !== 0)) return 'hold';
  if (row.busy || row.installing_item || row.morphing_shield || row.follow_ship_id ||
      row.auto_trade?.length || row.nox_work || row.crusader_infra || row.claiming_target_id || row.transfer_target_id ||
      Object.values<ConversionState>(row.conversions ?? {}).some(
        state => state?.runPct > 0 || state?.processEndsAtMs != null || state?.waking,
      )) return 'busy';
  return null;
}

/** Never resolve a vehicle by serial alone. A cargo hull has no separate
 * owner. Its only authority is the carrier in this owner's manifest. */
async function manifest(
  c: CombatReader, player: string, carrierIds: string[], body: string | null, at: number,
  pick?: FreightOrder, colony: string | null = null,
): Promise<FreightVehicle[]> {
  const args = [player, body, carrierIds, pick?.vehicleId ?? null];
  const units = pick?.kind === 'ship' ? [] : (await c.query(
    `SELECT * FROM ground_units WHERE owner_id=$1 AND ($4::uuid IS NULL OR id=$4)
      AND ((body_id=$2 AND status IN ('stored','escrow')) OR (status='cargo' AND ship_id=ANY($3::uuid[]))
        OR (status='stored' AND ship_id=$5))
      ORDER BY unit_key,level,id`, [...args, colony],
  )).rows;
  const hulls = pick?.kind === 'unit' ? [] : (await c.query(
    `SELECT s.*,
       EXISTS (SELECT FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id) AS crew,
       (EXISTS (SELECT FROM events e WHERE e.kind='ship_retrieved' AND e.processed_at IS NULL
          AND lower(e.payload->>'shipId')=s.id::text)
        OR EXISTS (SELECT FROM ships g WHERE g.follow_ship_id=s.id)
        OR EXISTS (SELECT FROM ship_programmes p WHERE p.ship_id=s.id)
        OR EXISTS (SELECT FROM combat_participants p WHERE p.ship_id=s.id)
        OR EXISTS (SELECT FROM combat_operations p WHERE p.actor_id=s.id AND NOT p.interrupted)
        OR EXISTS (SELECT FROM bourse_trips t WHERE t.reserved_ship_id=s.id)
        OR EXISTS (SELECT FROM manual_offers o WHERE o.ship_id=s.id AND o.status='open')) AS busy
     FROM ships s WHERE ($4::uuid IS NULL OR s.id=$4)
       AND ((s.owner_id=$1 AND s.docked_body_id=$2 AND s.status='warehoused'
         AND s.hull_category IN ('cargo','civil','combat') AND s.crusader_stock IS NULL)
        OR (s.status='cargo' AND s.freight_ship_id=ANY($3::uuid[])))
     ORDER BY s.name,s.id`, args,
  )).rows;
  return [
    ...units.map((u): FreightVehicle => ({
      kind: 'unit', id: u.id, size: u.size, hp: u.hp, level: u.level, key: u.unit_key,
      carrierId: u.status === 'cargo' ? u.ship_id : null, escrow: u.status === 'escrow',
      blocked: u.powered || u.transition_at || u.service_at ? 'busy' : null,
    })),
    ...hulls.filter(s => !isCrusader(s.hull_category, s.hull_size)).map((s): FreightVehicle => ({
      kind: 'ship', id: s.id, size: s.hull_size, name: s.name, category: s.hull_category,
      ...(s.issued_name && { issuedName: s.issued_name }),
      hp: evalShipHull(s as ShipRow, at).hp, carrierId: s.freight_ship_id,
      blocked: s.freight_ship_id ? null : storedHullBlock(s),
    })),
  ];
}

function carrierView(s: Row): FreightCarrier {
  return {
    id: s.id, name: s.name, category: s.hull_category, size: s.hull_size, ...holdBalance(s),
    ...(s.issued_name && { issuedName: s.issued_name }),
    sealedContainers: s.sealed_containers ?? 0,
    blocked: s.status !== 'docked' || !(s.docked_body_id || s.follow_ship_id) ? 'dock'
      : s.installing_item || s.morphing_shield || s.busy ? 'busy' : null,
  };
}

async function portState(c: CombatReader, player: string, id: string) {
  const { rows: [body] } = await c.query(
    "SELECT id,name FROM bodies WHERE id=$1 AND body_type='planet'", [id],
  );
  if (!body) throw missing();
  const visitor = await visitorRule(c, id, player);
  const { position, pickupPaused, delivery } = await freightAccess(c, id, visitor, await groundBalances(c, id));
  const port: FreightPort = {
    id, site: 'world', name: body.name, own: visitor.owner, siege: await isUnderSiege(c, id), pickupPaused, delivery,
  };
  return { port, position };
}

/** @spec docs/BACKLOG.md#O2-46 | docs/VEHICLE_FREIGHT.md | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** The own Crusader that a hull is moored to. Its warehouses take ground
 * vehicles. Hulls keep the flying docks, so none is stored aboard. */
async function flyingPort(c: CombatReader, player: string, id: string) {
  const { rows: [colony] } = await c.query(
    'SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND crusader_infra IS NOT NULL', [id, player],
  );
  if (!colony) return null;
  const moving = !atRest(colony);
  const siege = !!colony.hover_body_id && await isUnderSiege(c, colony.hover_body_id);
  const taken = (await vehiclePlaces(c, [id])).get(id)!;
  const capacity = crusaderVehicleCapacity();
  const stop = (size: VehicleSize): FreightStop | null =>
    moving ? 'paused' : taken[size] < capacity[size] ? null : 'full';
  const port: FreightPort = {
    id, site: 'carrier', name: colony.name, own: true, siege, pickupPaused: moving,
    delivery: {
      unit: { s: stop('s'), m: stop('m'), l: stop('l') }, ship: { s: 'hulls', m: 'hulls', l: 'hulls' },
    },
  };
  return port;
}

/** The API supplies a repeatable, read-only snapshot. An in-flight owner
 * sees their own manifest, never reserves at a source or destination. */
export async function vehicleDeck(
  c: CombatReader, player: string, scope: Scope, at = gameNow(),
): Promise<FreightDeck> {
  const byShip = 'shipId' in scope;
  if (!byShip && !(await c.query(
    "SELECT FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet'", [scope.bodyId, player],
  )).rowCount) throw missing();
  const { rows } = await c.query(
    `SELECT s.*,
       (SELECT coalesce(sum(p.containers),0)::int FROM bourse_parcels p WHERE p.ship_id=s.id) AS sealed_containers,
       (EXISTS (SELECT FROM combat_participants p WHERE p.ship_id=s.id) OR
        EXISTS (SELECT FROM combat_operations p WHERE p.actor_id=s.id AND NOT p.interrupted)) AS busy
       FROM ships s WHERE s.owner_id=$1 AND s.hull_category IN ('cargo','civil','combat')
        AND (s.id=$2 OR (s.docked_body_id=$3 AND s.status='docked'))
       ORDER BY s.name,s.id`,
    [player, byShip ? scope.shipId : null, byShip ? null : scope.bodyId],
  );
  if (byShip && !rows.length) throw missing();
  const bodyId = byShip ? (rows[0].status === 'docked' ? rows[0].docked_body_id : null) : scope.bodyId;
  const moored = byShip && rows[0].status === 'docked' && !bodyId ? rows[0].follow_ship_id : null;
  const port = bodyId ? (await portState(c, player, bodyId)).port
    : moored ? await flyingPort(c, player, moored) : null;
  const carriers = rows.map(carrierView);
  const vehicles = await manifest(c, player, carriers.map(s => s.id), bodyId, at, undefined, port && moored);
  const assets = [...carriers, ...vehicles];
  const ids = assets.map(a => a.id);
  const held = await activeSubjects(c, ids);
  const sales = new Set((await c.query(
    "SELECT asset_kind,asset_id FROM exchange_listings WHERE status='open' AND asset_id=ANY($1::uuid[])", [ids],
  )).rows.map(r => r.asset_kind + ':' + r.asset_id));
  for (const asset of assets) {
    const key = ('kind' in asset ? asset.kind : 'ship') + ':' + asset.id;
    if (held.has(key)) asset.blocked = 'sealed';
    else if (sales.has(key)) asset.blocked = 'sale';
  }
  return { port, carriers, vehicles };
}

/** Restore the title before the guest flag. 044 clears guest_parked on every
 * change of title, and a revoked guest must keep the right to collect. */
async function landHull(
  c: pg.PoolClient, hull: string, player: string, body: string, at: number,
  berth: { warehouse: string | null; guest: boolean },
) {
  const { rows: [packed] } = await c.query(
    "SELECT freight_orders FROM ships WHERE id=$1 AND status='cargo' FOR UPDATE", [hull],
  );
  if (!packed) throw missing();
  await c.query(
    `UPDATE ships s SET status='warehoused',port_collection=false,freight_ship_id=NULL,freight_orders=NULL,owner_id=$2,
       docked_body_id=b.id,warehouse_id=$4,x=b.x,y=b.y
     FROM bodies b WHERE b.id=$3 AND s.id=$1 AND s.status='cargo'`, [hull, player, body, berth.warehouse],
  );
  // The title triggers have just restored the defaults. Only the captain
  // who stowed this hull gets their own standing orders back (COMBAT §14).
  const orders = packed.freight_orders;
  if (orders?.captain === player) {
    await c.query(
      `UPDATE ships SET combat_posture=$2,combat_priority=$3,combat_retaliate=$4,combat_evade=$5,combat_tactic=$6
         WHERE id=$1`, [hull, orders.posture, orders.priority, orders.retaliate, orders.evade, orders.tactic],
    );
  }
  if (berth.guest) await c.query('UPDATE ships SET guest_parked=true WHERE id=$1', [hull]);
  await stored(c, at, { vessel: hull });
}

/** The carrier is consumed by a landing expedition. Fill private places like
 * ground units, then keep any excess in the owner's overflow. */
export async function landFreightHulls(
  c: pg.PoolClient, carrier: string, player: string, body: string, at: number,
) {
  const { rows } = await c.query(
    'SELECT id,hull_size FROM ships WHERE freight_ship_id=$1 ORDER BY id FOR UPDATE', [carrier],
  );
  for (const hull of rows) {
    const place = await freeGroundPosition(c, body, hull.hull_size);
    await landHull(c, hull.id, player, body, at, { warehouse: place?.id ?? null, guest: false });
  }
}

/** Serialize room claims at the world, then hold claims at the hull. */
async function lockWorldBerth(c: pg.PoolClient, player: string, shipId: string, bodyId: string) {
  const { rows: [body] } = await c.query(
    "SELECT owner_id FROM bodies WHERE id=$1 AND body_type='planet' FOR UPDATE", [bodyId],
  );
  if (!body) throw noCarrier();
  const { rows: [ship] } = await c.query(
    `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND docked_body_id=$3 AND status='docked'
       AND hull_category IN ('cargo','civil','combat') FOR UPDATE`, [shipId, player, bodyId],
  );
  if (!ship) throw noCarrier();
  return { ship, host: body.owner_id };
}

/** Caller owns the transaction. Serialize room claims at the port, then
 * hold claims at the carrier. Inspect commitments AFTER the last lock. */
export async function moveVehicleFreight(
  c: pg.PoolClient, player: string, shipId: string, order: FreightOrder, at = gameNow(), sale?: PortOrder,
) {
  const { vehicleId, kind, direction } = order;
  const bodyId = order.bodyId ?? null;
  await lockGround(c, {
    worlds: [bodyId], port: kind === 'ship' && !!bodyId,
    hulls: async () => (await c.query<{ id: string }>(
      'SELECT id FROM ships WHERE id=ANY($1::uuid[]) AND (owner_id=$2 OR freight_ship_id=$3)',
      [[shipId, sale?.payerId, order.carrierId, kind === 'ship' ? vehicleId : null].filter(Boolean), player, shipId],
    )).rows.map((hull) => hull.id),
  });
  const berth = order.carrierId
    ? await lockFlyingBerth(c, player, shipId, order.carrierId, at)
    : { ...await lockWorldBerth(c, player, shipId, order.bodyId!), carrier: null };
  const { ship, carrier: colony } = berth;
  if (ship === colony) throw noCarrier();
  const lock = kind === 'unit'
    ? await c.query('SELECT FROM ground_units WHERE id=$1 AND owner_id=$2 FOR UPDATE', [vehicleId, player])
    : await c.query(
      `SELECT FROM ships WHERE id=$1 AND ((owner_id=$2 AND status='warehoused' AND docked_body_id=$3)
         OR freight_ship_id=$4) FOR UPDATE`, [vehicleId, player, bodyId, ship.id],
    );
  if (!lock.rowCount) throw kind === 'unit' ? new CommandError('not_found', notices.vehicleNoLongerYours) : missing();
  if (bodyId) {
    await assertOffSiege(c, bodyId);
    const pickup = direction === 'load' && 'host' in berth && berth.host !== player;
    await requireWorldService(c, bodyId, pickup ? 'guestPickup' : 'garrison', true);
  }
  await assertShipFree(c, ship.id);
  await assertShipUnlisted(c, ship.id);
  if (bodyId) await requireOpenQuay(c, ship, at);
  const [vehicle] = await manifest(c, player, [ship.id], bodyId, at, order, colony?.id);
  // Installed, withdrawing, or held elsewhere by the same captain.
  if (!vehicle) throw kind === 'unit' ? new CommandError('not_available', misplaced(direction)) : missing();
  if (kind === 'unit') await assertUnitUnlisted(c, vehicle.id);
  else await assertShipUnlisted(c, vehicle.id);
  const world = bodyId ? await portState(c, player, bodyId) : null;
  const port = world?.port ?? await flyingPort(c, player, colony!.id);
  const reason = freightRefusal(port, carrierView(ship), vehicle, direction);
  if (reason === 'location' && kind === 'unit') throw new CommandError('not_available', misplaced(direction));
  if (reason === 'full' && colony) {
    throw new CommandError('not_available',
      notices.carrierVehiclesFull(vehicle.size.toUpperCase(), crusaderVehicleCapacity()[vehicle.size]));
  }
  if (reason) throw new CommandError(reason === 'parking' ? 'forbidden' : 'not_available', refusal(reason, !!port?.own, kind));

  if (direction === 'load') {
    if (kind === 'unit') {
      await c.query(
        `UPDATE ground_units SET status='cargo',ship_id=$2,body_id=NULL,warehouse_id=NULL,
           powered=false,service_at=NULL,transition_at=NULL WHERE id=$1`, [vehicle.id, ship.id],
      );
    } else {
      await c.query(
        `UPDATE ships SET status='cargo',freight_ship_id=$2,owner_id=NULL,docked_body_id=NULL,
           freight_orders=jsonb_build_object('captain',owner_id,'posture',combat_posture,'priority',combat_priority,
             'retaliate',combat_retaliate,'evade',combat_evade,'tactic',combat_tactic),docked_at=NULL,warehouse_id=NULL,hover_body_id=NULL,cargo='{}' WHERE id=$1`, [vehicle.id, ship.id],
      );
      await transition(c, 'storage', vehicle.id, at, { active: false });
      if (bodyId && world && !world.port.own) {
        await leaveParking(c, vehicle.id, at);
        await recomputePlanetRates(c, bodyId, at);
      }
    }
  } else if (!world) {
    await c.query("UPDATE ground_units SET status='stored',ship_id=$2 WHERE id=$1", [vehicle.id, colony!.id]);
  } else {
    const room = world.position(kind, vehicle.size);
    if (!room) throw new CommandError('not_available', refusal('full', world.port.own, kind));
    if (kind === 'unit') {
      await c.query(
        "UPDATE ground_units SET status='stored',ship_id=NULL,body_id=$2,warehouse_id=$3 WHERE id=$1",
        [vehicle.id, bodyId, room.id],
      );
    } else {
      if (!world.port.own || sale) await collectVisit(c, ship, world.port.id,
        await visitorRule(c, world.port.id, player), 'parking', at, sale);
      await landHull(c, vehicle.id, player, world.port.id, at, { warehouse: room.id, guest: !world.port.own });
      if (sale) await recomputePlanetRates(c, world.port.id, at);
    }
  }
}
