/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { requireLiveCrew } from './lifeSupport.js';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4–§5 | docs/DESIGN_GUIDE.md §6/§8.6 | docs/MANUAL_PLAN.md §5. */
import {
  canAcceptLanding, COMBAT, DOCK_DWELL_HOURS_DEFAULT, dwellMult, FREE_GROUND_BUFFER,
  INTEL_TIER_DEVELOPMENT, MIN_CREW, occupiesDock, permitsVisit, vehicleCapacity,
  WAREHOUSE_L1_CAPACITY, WAREHOUSE_LEVEL_MULT,
  type DockedHull, type HullSize, type LandingMode, type PortBrief, type SpaceportDockConfig,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { evalShipHull, rebaseShipDrain, rebaseShipHull } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { bodyIntel, visibleBodies } from './world.js';
import { isSanctuary, assertOffSiege, assertShipFree, deferSiegeEvent, gameHoursMs, shipBusy } from './combatRules.js';
import { visitorRule, visitorRules } from './diplomacyAccess.js';
import { privilegesAt, type Db } from './diplomacyCore.js';
import { batchProcessRunning } from './conversions.js';
import { assertShipUnlisted, canLaunchPurchase } from './exchangeInventory.js';

interface Port extends SpaceportDockConfig { mode: LandingMode; dwellHours: number }

/** Match the body → ship lock order used by landing, including when
 * the berth belongs to another player. Recheck title under the ship lock. */
export async function lockStationedShip(client: pg.PoolClient, actor: string, shipId: string) {
  const { rows: snapshot } = await client.query(
    'SELECT owner_id,docked_body_id,hover_body_id FROM ships WHERE id=$1', [shipId],
  );
  if (!snapshot[0]) throw new CommandError('not_found', 'Ship not found.');
  if (snapshot[0].owner_id !== actor) {
    throw new CommandError('forbidden', 'You do not command this ship.');
  }
  const bodyId = snapshot[0].docked_body_id ?? snapshot[0].hover_body_id;
  if (bodyId) await client.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [bodyId]);
  const { rows } = await client.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
  const ship = rows[0];
  if (!ship || ship.owner_id !== actor || (ship.docked_body_id ?? ship.hover_body_id) !== bodyId) {
    throw new CommandError('not_available', 'This berth changed. Check the fleet before retrying.');
  }
  return ship;
}

/** Operators count once, irrespective of profession. A probe is automated
 * and the Sovereign is always aboard the personal craft. */
export async function requireCrewForFlight(client: Db, ship: pg.QueryResultRow): Promise<void> {
  if (ship.hull_category === 'probe' || ship.hull_category === 'personal') return;
  const required = MIN_CREW[ship.hull_size as HullSize];
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1`,
    [ship.id],
  );
  if (!required || rows[0]!.n < required) {
    throw new CommandError('not_available',
      `Crew aboard ${rows[0]!.n}/${required}. Assign crew in the fleet before launch.`);
  }
}

export async function requirePortMovement(
  client: pg.PoolClient, ship: pg.QueryResultRow, nowMs: number,
) {
  requireLiveCrew(ship,nowMs);
  await assertShipFree(client, ship.id);
  if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
  await assertShipUnlisted(client, ship.id);
  if (ship.nox_work || ship.installing_item || ship.morphing_shield || batchProcessRunning(ship, nowMs)) {
    throw new CommandError('not_available', 'Finish the work under way aboard this ship before moving it.');
  }
}

/** Reissue the exact authorized order, preserving the original timestamp
 * used by the eviction guard. A siege postpones the call to its next round. */
export async function deferPortMovement(
  client: pg.PoolClient, event: GameEvent, ship: pg.QueryResultRow,
) {
  if (await deferSiegeEvent(client, event, ship.docked_body_id)) return true;
  if (!await shipBusy(client, ship.id)) return false;
  const next = event.dueAt.getTime() + gameHoursMs(COMBAT.roundSeconds / 3600);
  await enqueue(client, event.kind, new Date(next), event.payload);
  return true;
}

/** After setting a course, settle wear and paid repairs only up to the
 * departure time. The host now owes no steel for this craft in transit. */
export async function releaseDockRates(
  client: pg.PoolClient, ship: pg.QueryResultRow, nowMs: number,
) {
  await rebaseShipHull(client, { ...ship, status: 'transit', docked_body_id: null }, nowMs);
  if (!ship.docked_body_id) return;
  const { rows } = await client.query(
    'SELECT owner_id FROM bodies WHERE id=$1', [ship.docked_body_id],
  );
  if (rows[0]?.owner_id) await recomputePlanetRates(client, ship.docked_body_id, nowMs);
}

export async function activePorts(db: Db, bodyId: string): Promise<Port[]> {
  const { rows } = await db.query(
    `SELECT level,config FROM buildings WHERE body_id=$1 AND key='spaceport' AND status='active'
       ORDER BY tile_index,id`, [bodyId],
  );
  return rows.map((r) => ({
    level: Number(r.level),
    reservedForSelf: Number(r.config?.reservedForSelf ?? 0),
    reservedForAllies: Number(r.config?.reservedForAllies ?? 0),
    mode: r.config?.landing ?? 'self',
    dwellHours: Number(r.config?.dwellHours ?? DOCK_DWELL_HOURS_DEFAULT),
  }));
}

/** Include a reserved ship in the dock ledger as soon as its launch starts.
 * Authorization never relies on the preflight projection cached by a visitor. */
async function dockingBay(db: Db, bodyId: string, playerId: string) {
  const ports = await activePorts(db, bodyId);
  const { rows } = await db.query(
    `SELECT s.hull_category,s.hull_size,s.owner_id FROM ships s
       WHERE s.docked_body_id=$1
       AND NOT EXISTS(SELECT 1 FROM combat_operations o WHERE o.actor_id=s.id AND o.kind='occupy' AND NOT o.interrupted)
       AND (s.status='docked' OR
         (s.status='warehoused' AND EXISTS (SELECT 1 FROM events e
           WHERE e.kind='ship_retrieved' AND e.processed_at IS NULL
             AND lower(e.payload->>'shipId')=s.id::text)))`, [bodyId],
  );
  const people = await visitorRules(db, bodyId, [playerId, ...rows.map((r) => r.owner_id).filter(Boolean)]);
  const visitor = people.get(playerId);
  if (!visitor) throw new CommandError('not_found', 'No port at this location.');
  const docked: DockedHull[] = rows
    .filter((r) => occupiesDock(r.hull_category, r.hull_size))
    .map((r) => ({ size: r.hull_size, isOwner: !!people.get(r.owner_id)?.owner,
      isAlly: !!people.get(r.owner_id)?.ally }));
  const admission = (size: HullSize) => canAcceptLanding(ports, docked, {
    size, isOwner: visitor.owner, isAlly: visitor.ally,
  });
  return { visitor, ports, admission };
}

export async function portBrief(db: Db, actor: string, bodyId: string): Promise<PortBrief> {
  const body = (await visibleBodies(db, actor)).find((b) => b.id === bodyId);
  if (!body?.ownerId || body.bodyType !== 'planet') throw new CommandError('not_found', 'No port in sight.');
  const { visitor, ports, admission } = await dockingBay(db, bodyId, actor);
  const intel = await bodyIntel(db, actor, bodyId, Date.now());
  const detailed = intel.tier >= INTEL_TIER_DEVELOPMENT || visitor.ally;
  const { neutralGround } = await privilegesAt(db, bodyId, body.ownerId);
  const charter = body.banner
    ? (await db.query('SELECT charter FROM factions WHERE id=$1 AND minted_at IS NOT NULL', [body.banner.id])).rows[0]?.charter ?? null
    : null;
  const guestParking = visitor.parking && !!(await db.query(
    `SELECT 1 FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'
       AND config @> '{"guestParking":true}'::jsonb LIMIT 1`, [bodyId],
  )).rowCount;
  return {
    banner: body.banner, charter, guestParking, ally: visitor.ally, excluded: visitor.excluded,
    neutralGround, sanctuary: await isSanctuary(db, bodyId),
    mayInstall: visitor.garrison, combatGrant: visitor.combat,
    policies: detailed ? [...new Set(ports.map((p) => p.mode))] : [],
    free: detailed ? { s: admission('s').ok, m: admission('m').ok, l: admission('l').ok } : null,
  };
}

export async function checkBerth(
  client: pg.PoolClient, bodyId: string, ship: pg.QueryResultRow, launching: boolean,
) {
  await assertShipFree(client, ship.id);
  await assertOffSiege(client, bodyId);
  if (!launching) await requireWorldService(client,bodyId,'civilLanding',true);
  if((await client.query("SELECT 1 FROM bodies WHERE id=$1 AND climate='poison'",[bodyId])).rowCount)
    throw new CommandError('not_available','Toxic atmosphere. Remain in orbit.');
  const { ports, visitor, admission } = await dockingBay(client, bodyId, ship.owner_id);
  const perks = await privilegesAt(client, bodyId, visitor.ownerId);
  if (!visitor.owner && !launching) {
    const origin = ship.flight_origin_id && ship.flight_origin_id !== bodyId
      ? (await client.query(
          `SELECT sqrt((source.x-dest.x)^2+(source.y-dest.y)^2) AS distance
           FROM bodies source JOIN bodies dest ON dest.id=$2
           WHERE source.id=$1 AND source.body_type='planet'`, [ship.flight_origin_id, bodyId],
        )).rows[0] : null;
    if (!visitor.ownerId && !(ship.hull_category === 'combat' && ship.hull_size === 's')) {
      throw new CommandError('not_available', 'This wild world has no port.');
    }
    const sanctuary = ship.hull_category === 'combat' && await isSanctuary(client, bodyId);
    if (!permitsVisit({
      policies: ports.map((p) => p.mode), ally: visitor.ally, excluded: visitor.excluded,
      directDistancePc: origin ? Number(origin.distance) : null,
      neutralGround: perks.neutralGround, sanctuary, combatGrant: visitor.combat,
      category: ship.hull_category, size: ship.hull_size,
    })) {
      throw new CommandError('forbidden',
        sanctuary && !visitor.combat ? 'Combat hulls need explicit clearance to land in a sanctuary.'
          : visitor.excluded ? 'The host has denied you landing rights.'
          : !ports.length ? 'No active spaceport here.'
          : 'This port does not grant landing rights for that flight.');
    }
  }
  if (occupiesDock(ship.hull_category, ship.hull_size) && (ports.length > 0 || !visitor.owner)) {
    const size = ship.hull_size as HullSize;
    const { ok, total } = admission(size);
    if (!ok) {
      if (launching) throw new CommandError('not_available', 'Wait for a free dock before redeploying this ship.');
      const available = total.l + (size !== 'l' ? total.m : 0) + (size === 's' ? total.s : 0);
      throw new CommandError('not_available', available
        ? `No free dock for a size ${size.toUpperCase()} hull. Wait in orbit or try another port.`
        : `This spaceport has no dock large enough for a size ${size.toUpperCase()} hull. Try another port.`);
    }
  }
  return { visitor, ports, perks };
}

export async function armVisitorEviction(
  client: pg.PoolClient, ship: pg.QueryResultRow, bodyId: string, nowMs: number,
  timeScale = config.TIME_SCALE, ports?: Port[],
) {
  const berths = ports ?? await activePorts(client, bodyId);
  const base = berths.length ? Math.max(...berths.map((p) => p.dwellHours)) : DOCK_DWELL_HOURS_DEFAULT;
  const dwell = base * dwellMult(Array.isArray(ship.accessories) ? ship.accessories : []);
  await enqueue(client, 'dock_eviction', new Date(nowMs + dwell * 3_600_000 / Math.max(timeScale, 1e-9)),
    { shipId: ship.id, bodyId, landedAtMs: nowMs });
}

export async function completeLanding(
  client: pg.PoolClient, ship: pg.QueryResultRow, bodyId: string, nowMs: number, timeScale: number,
) {
  const { ports, perks, visitor } = await checkBerth(client, bodyId, ship, false);
  const { hp, maxHp } = evalShipHull(ship, nowMs);
  const after = maxHp > 0 && ship.hull_category !== 'personal'
    ? Math.max(Math.min(1, hp), hp - maxHp * perks.landingWear) : null;
  const { rows } = await client.query(
    `UPDATE ships SET status='docked',docked_body_id=$2,hover_body_id=NULL,docked_at=$3,
      hull_hp=COALESCE($4,hull_hp),hull_as_of=$3,hull_wear_hp_per_day=0
      WHERE id=$1 RETURNING *`, [ship.id, bodyId, new Date(nowMs), after],
  );
  if (!visitor.owner && visitor.ownerId) {
    await armVisitorEviction(client, ship, bodyId, nowMs, timeScale, ports);
  }
  await rebaseShipDrain(client, rows[0], nowMs, 'none');
  if (visitor.ownerId) await recomputePlanetRates(client, bodyId, nowMs);
  const {contactAtRest}=await import('./combatWatch.js');
  await contactAtRest(client,ship.id,nowMs);
}

/** Physical per-room occupancy never spills across sizes. The owner uses
 * the buffer before an actual warehouse. A guest has only opted-in rooms. */
export async function selectWarehouse(
  client: pg.PoolClient, bodyId: string, actor: string, size: HullSize, requestedId?: string,
) {
  await requireWorldService(client,bodyId,'civilLanding');
  const visitor = await visitorRule(client, bodyId, actor);
  if (!visitor.owner && !visitor.parking) {
    throw new CommandError('forbidden', 'Store ships on your own worlds or at an allied port that allows parking.');
  }
  const { rows: rooms } = await client.query(
    `SELECT id,level,config FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'
       ORDER BY COALESCE(config->>'visibility'='public',false),tile_index,id`, [bodyId],
  );
  const { rows: occupied } = await client.query(
    `SELECT warehouse_id,count(*)::int AS n FROM ships
       WHERE docked_body_id=$1 AND status='warehoused' AND hull_size=$2 GROUP BY warehouse_id`,
    [bodyId, size],
  );
  const { storedGroundCount } = await import('./combatGround.js');
  const stored = occupied.reduce((n, r) => n + r.n, 0) + await storedGroundCount(client, bodyId, size);
  const cap = vehicleCapacity(rooms.map((w) => Number(w.level)))[size];
  if (stored >= cap) {
    throw new CommandError('not_available', cap === 0
      ? 'Large vehicles need an active warehouse here.'
      : `Size ${size.toUpperCase()} vehicle storage is full (${stored}/${cap}).`);
  }
  const inRoom = async (id: string | null) =>
    Number(occupied.find((r) => r.warehouse_id === id)?.n ?? 0) +
      await storedGroundCount(client, bodyId, size, id);
  if (visitor.owner && !requestedId && await inRoom(null) < FREE_GROUND_BUFFER[size]) {
    return { warehouseId: null, guest: false };
  }
  for (const room of rooms) {
    if (requestedId && room.id !== requestedId) continue;
    if (!visitor.owner && room.config?.guestParking !== true) continue;
    const roomCap = WAREHOUSE_L1_CAPACITY[size] * (WAREHOUSE_LEVEL_MULT[room.level - 1] ?? 0);
    if (await inRoom(room.id) < roomCap) return { warehouseId: room.id, guest: !visitor.owner };
  }
  throw new CommandError('not_available', 'No eligible warehouse has room for this hull size.');
}

/** These are exit rights. A political change must never give the host the
 * authority to commandeer a stored vessel or to take a buyer hostage. */
export async function requireVesselAccess(
  client: pg.PoolClient, actor: string, ship: pg.QueryResultRow,
) {
  await assertShipFree(client, ship.id);
  await assertOffSiege(client, ship.docked_body_id);
  await assertShipUnlisted(client, ship.id);
  const visitor = await visitorRule(client, ship.docked_body_id, actor);
  if (visitor.owner || visitor.ally || ship.guest_parked) return;
  if (await canLaunchPurchase(client, ship.id, actor, ship.docked_body_id)) return;
  throw new CommandError('forbidden', 'This ship must be at your own port, an allied port or its purchase berth.');
}
