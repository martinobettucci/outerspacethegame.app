/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow } from '../sim/devClock.js';
import { PORT_LEAVE_HOURS, isStanding, type PortOrder } from '@atg/shared';
import { collectVisit } from './portSale.js';
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/FLIGHT.md §5 | docs/DIPLOMACY.md §4 | docs/GAME_BOOK.md §9/14 | docs/DESIGN_GUIDE.md §6 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-42 | docs/DAT.md §14.85 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices, type Notice } from '../messages/catalogue.js';
import { lockWithCarrier } from './hullLocks.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { requireLiveCrew } from './lifeSupport.js';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4–§5 | docs/DESIGN_GUIDE.md §6/§8.6 | docs/MANUAL_PLAN.md §5. */
import {
  activeCrew, commandDays, crewSize, emptyWatch,
  canAcceptLanding, COMBAT, DOCK_DWELL_HOURS_DEFAULT, dwellMult, landingWearMult,
  INTEL_TIER_DEVELOPMENT, MIN_CREW, occupiesDock, permitsVisit,
  type DockedHull, type HullSize, type LandingMode, type PortBrief, type SpaceportDockConfig,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { surfaceStrike } from '../sim/debrisHit.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { evalShipHull, evalShipSurvival, readCrews, rebaseShipDrain, rebaseShipHull } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { bodyIntel, visibleBodies } from './world.js';
import { awaitedHails } from './awaitedHails.js';
import { isSanctuary, assertOffSiege, assertShipFree, deferSiegeEvent, gameHoursMs, shipBusy } from './combatRules.js';
import { visitorRule, visitorRules } from './diplomacyAccess.js';
import { privilegesAt, type Db } from './diplomacyCore.js';
import { batchProcessRunning } from './conversions.js';
import { groundBalances, groundSpace } from './combatStorage.js';
import { assertShipUnlisted, canLaunchPurchase } from './exchangeInventory.js';

interface Port extends SpaceportDockConfig { mode: LandingMode; dwellHours: number }

/** Match the body → ship lock order used by landing, including when
 * the berth belongs to another player. Recheck title under the ship lock. */
export async function lockStationedShip(
  client: pg.PoolClient, actor: string, shipId: string,
  unmoored: Notice = notices.berthChangedCheckFleetRetrying,
) {
  const { rows: snapshot } = await client.query(
    'SELECT owner_id FROM ships WHERE id=$1', [shipId],
  );
  if (!snapshot[0]) throw new CommandError('not_found', notices.shipNotFound);
  if (snapshot[0].owner_id !== actor) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  const ship = await lockWithCarrier(client, shipId, unmoored, { owner: actor, port: true });
  if (!ship || ship.owner_id !== actor) {
    throw new CommandError('not_available', notices.berthChangedCheckFleetRetrying);
  }
  return ship;
}

/** Operators count once, irrespective of profession. A probe is automated
 * and the Sovereign is always aboard the personal craft. A flight lives on its
 * own reserve, so a Forged without cells or coolant is not a hand (O2.38). */
export async function requireCrewForFlight(
  client: Db, ship: pg.QueryResultRow, nowMs = gameNow(),
): Promise<void> {
  if (ship.hull_category === 'probe' || ship.hull_category === 'personal') return;
  const required = MIN_CREW[ship.hull_size as HullSize];
  const crew = (await readCrews(client as pg.PoolClient, [ship.id])).get(ship.id) ?? emptyWatch();
  if (!required || crewSize(crew) < required) {
    throw new CommandError('not_available',
      notices.launchCrewRequired(crewSize(crew), required));
  }
  const stores = evalShipSurvival(ship, nowMs);
  if (activeCrew(stores, crew) < required) {
    throw new CommandError('not_available',
      commandDays(stores, crew, true)?.key === 'water' ? notices.crewStandbyWater : notices.crewStandbyCells);
  }
}

export async function requirePortMovement(
  client: pg.PoolClient, ship: pg.QueryResultRow, nowMs: number, stationaryFreight = false,
) {
  requireLiveCrew(ship,nowMs);
  await assertShipFree(client, ship.id);
  if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
  await assertShipUnlisted(client, ship.id);
  // The ship must stay still. It must remain possible to supply a
  // stopped batch from its berth, even when another batch is active.
  const processes = stationaryFreight ? { conversions: Object.fromEntries(
    Object.entries(ship.conversions ?? {}).filter(([, state]) => !(state as { workId?: string })?.workId)) } : ship;
  if (ship.nox_work || ship.installing_item || ship.morphing_shield || batchProcessRunning(processes, nowMs)) {
    throw new CommandError('not_available', notices.finishWorkUnderWayAboard);
  }
}

export async function requireClearLines(client: pg.PoolClient, vessels: pg.QueryResultRow[]) {
  const { rowCount } = await client.query(
    'SELECT 1 FROM ships WHERE transfer_target_id=ANY($1::uuid[]) LIMIT 1',[vessels.map(s=>s.id)],
  );
  if (rowCount || vessels.some(s=>s.transfer_target_id)) {
    throw new CommandError('not_available',notices.disconnectFuelLineFirst);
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

/** A port being built or demolished still counts: its berths come back, or
 * it goes. A world with none has no berth that a stored hull could wait for.
 * @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DAT.md §14.92. */
export async function hasSpaceport(db: Db, bodyId: string): Promise<boolean> {
  return !!(await db.query(
    `SELECT 1 FROM buildings WHERE body_id=$1 AND key='spaceport' LIMIT 1`, [bodyId],
  )).rowCount;
}

/** Which of these worlds have a standing port, by the rule that gives a port
 * its berths. The sheets of the captain's own craft say it, so that a screen
 * never writes « at the dock » for a craft in a field.
 * @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230. */
export async function standingPortWorlds(db: Db, bodyIds: readonly string[]): Promise<Set<string>> {
  if (!bodyIds.length) return new Set();
  const { rows } = await db.query(
    `SELECT body_id,status,config->>'upgradeTo' AS upgrade_to FROM buildings
       WHERE key='spaceport' AND body_id=ANY($1::uuid[])`, [bodyIds],
  );
  return new Set(rows.filter((r) => isStanding({ status: r.status, upgradeTo: r.upgrade_to }))
    .map((r) => String(r.body_id)));
}

/** Include a reserved ship in the dock ledger as soon as its launch starts.
 * Authorization never relies on the preflight projection cached by a visitor. */
export async function dockingBay(db: Db, bodyId: string, playerId: string) {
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
  if (!visitor) throw new CommandError('not_found', notices.noPortLocation);
  const docked: DockedHull[] = rows
    .filter((r) => occupiesDock(r.hull_category, r.hull_size))
    .map((r) => ({ size: r.hull_size, isOwner: !!people.get(r.owner_id)?.owner,
      isAlly: !!people.get(r.owner_id)?.ally }));
  const admission = (size: HullSize) => canAcceptLanding(ports, docked, {
    size, isOwner: visitor.owner, isAlly: visitor.ally,
  });
  return { visitor, ports, docked, admission };
}

export async function portBrief(db: Db, actor: string, bodyId: string): Promise<PortBrief> {
  const body = (await visibleBodies(db, actor)).find((b) => b.id === bodyId);
  if (!body?.ownerId || body.bodyType !== 'planet') throw new CommandError('not_found', notices.noPortSight);
  const { visitor, ports, admission } = await dockingBay(db, bodyId, actor);
  // A port notice follows live sight: an old scan says nothing of the dock (O2.42).
  const intel = await bodyIntel(db, actor, bodyId, gameNow(), { liveOnly: true });
  const detailed = intel.tier >= INTEL_TIER_DEVELOPMENT || visitor.ally;
  const { neutralGround } = await privilegesAt(db, bodyId, body.ownerId);
  const faction = body.banner
    ? (await db.query('SELECT charter,owner_id FROM factions WHERE id=$1 AND minted_at IS NOT NULL', [body.banner.id])).rows[0]
    : null;
  // The owner of the world is named on its card, the founder of its banner is not.
  const awaited = await awaitedHails(db, actor);
  const factionAwaits = !!faction && awaited.faction(faction.owner_id);
  const hail: PortBrief['hail'] = {
    world: !awaited.captain(body.ownerId) ? 'open'
      : factionAwaits && faction.owner_id === body.ownerId ? 'said' : 'waiting',
    faction: factionAwaits,
  };
  const guestParking = visitor.parking && !!(await db.query(
    `SELECT 1 FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'
       AND config->>'visibility' IS DISTINCT FROM 'public'
       AND config @> '{"guestParking":true}'::jsonb LIMIT 1`, [bodyId],
  )).rowCount;
  let guestPlaces: PortBrief['guestPlaces'] = null;
  if (guestParking) {
    const balances = await groundBalances(db, bodyId);
    const place = (size: HullSize) => !!groundSpace(balances, size, { guestParking: true }).place;
    guestPlaces = { s: place('s'), m: place('m'), l: place('l') };
  }
  return {
    banner: body.banner, charter: faction?.charter ?? null, hail, guestParking, guestPlaces, ally: visitor.ally, excluded: visitor.excluded,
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
    throw new CommandError('not_available',notices.toxicAtmosphereRemainOrbit);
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
      throw new CommandError('not_available', notices.wildWorldNoPort);
    }
    const sanctuary = ship.hull_category === 'combat' && await isSanctuary(client, bodyId);
    if (!permitsVisit({
      policies: ports.map((p) => p.mode), ally: visitor.ally, excluded: visitor.excluded,
      directDistancePc: origin ? Number(origin.distance) : null,
      neutralGround: perks.neutralGround, sanctuary, combatGrant: visitor.combat,
      category: ship.hull_category, size: ship.hull_size,
    })) {
      throw new CommandError('forbidden',
        sanctuary && !visitor.combat ? notices.combatHullsNeedExplicitClearance
          : visitor.excluded ? notices.hostDeniedLandingRights
          : !ports.length ? notices.noActiveSpaceportHere
          : notices.portDoesNotGrantLanding);
    }
  }
  // A hull may settle on its owner's bare world. A stored hull leaves into a
  // berth, except on a world with no spaceport at all: it comes out onto the
  // same bare ground, or it could never be used again.
  const bareExit = launching && !ports.length && !await hasSpaceport(client, bodyId);
  if (!bareExit && occupiesDock(ship.hull_category, ship.hull_size) && (launching || ports.length > 0 || !visitor.owner)) {
    const size = ship.hull_size as HullSize;
    const { ok, total } = admission(size);
    if (!ok) {
      if (launching) throw new CommandError('not_available', notices.waitFreeDockRedeployingShip);
      const available = total.l + (size !== 'l' ? total.m : 0) + (size === 's' ? total.s : 0);
      throw new CommandError('not_available', available
        ? notices.docksBusy(size.toUpperCase())
        : notices.docksTooSmall(size.toUpperCase()));
    }
  }
  return { visitor, ports, perks };
}

export async function armVisitorEviction(
  client: pg.PoolClient, ship: pg.QueryResultRow, bodyId: string, nowMs: number,
  timeScale = config.TIME_SCALE, ports?: Port[], paidDays?: number,
) {
  const berths = ports ?? await activePorts(client, bodyId);
  const base = berths.length ? Math.max(...berths.map((p) => p.dwellHours)) : DOCK_DWELL_HOURS_DEFAULT;
  const ordinary = base * dwellMult(Array.isArray(ship.accessories) ? ship.accessories : []);
  const dwell = paidDays ? Math.min(ordinary, paidDays * 24 + PORT_LEAVE_HOURS) : ordinary;
  await enqueue(client, 'dock_eviction', new Date(nowMs + dwell * 3_600_000 / Math.max(timeScale, 1e-9)),
    { shipId: ship.id, bodyId, landedAtMs: nowMs });
}

export async function completeLanding(
  client: pg.PoolClient, ship: pg.QueryResultRow, bodyId: string, nowMs: number, timeScale: number,
  order?: PortOrder,
) {
  const { ports, perks, visitor } = await checkBerth(client, bodyId, ship, false);
  const base = ports.length ? Math.max(...ports.map(p => p.dwellHours)) : DOCK_DWELL_HOURS_DEFAULT;
  const paidDays = await collectVisit(client, ship, bodyId, visitor, 'landing', nowMs, order,
    base * dwellMult(ship.accessories ?? []));
  await surfaceStrike(client, ship, 'landing', nowMs);
  const { hp, maxHp } = evalShipHull(ship, nowMs);
  const after = maxHp > 0 && ship.hull_category !== 'personal'
    ? Math.max(Math.min(1, hp), hp - maxHp * perks.landingWear
      * landingWearMult(Array.isArray(ship.accessories) ? ship.accessories : [])) : null;
  const { rows } = await client.query(
    `UPDATE ships SET status='docked',docked_body_id=$2,hover_body_id=NULL,docked_at=$3,
      hull_hp=COALESCE($4,hull_hp),hull_as_of=$3,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0
      WHERE id=$1 RETURNING *`, [ship.id, bodyId, new Date(nowMs), after],
  );
  if (!visitor.owner && visitor.ownerId) {
    await armVisitorEviction(client, ship, bodyId, nowMs, timeScale, ports, paidDays);
  }
  await rebaseShipDrain(client, rows[0], nowMs, 'none');
  if (visitor.ownerId) await recomputePlanetRates(client, bodyId, nowMs);
  const {contactAtRest}=await import('./combatWatch.js');
  await contactAtRest(client,ship.id,nowMs);
}

/** Use the same physical ledger as ground vehicles. A named room never
 * bypasses privacy or guest consent, even with an empty buffer. */
export async function selectWarehouse(
  client: pg.PoolClient, bodyId: string, actor: string, size: HullSize, requestedId?: string,
) {
  await requireWorldService(client, bodyId, 'civilLanding');
  const visitor = await visitorRule(client, bodyId, actor);
  if (!visitor.owner && !visitor.parking) {
    throw new CommandError('forbidden', notices.storageRequiresFriendlyPort);
  }
  // A stored hull leaves into a berth: never accept one without a port.
  // @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DAT.md §14.92.
  if (!(await activePorts(client, bodyId)).length) {
    throw new CommandError('not_available', notices.storageNeedsSpaceport);
  }
  const balances = await groundBalances(client, bodyId);
  const { place } = groundSpace(balances, size, {
    allowBuffer: visitor.owner, guestParking: !visitor.owner, requestedId,
  });
  if (place) return { warehouseId: place.id, guest: !visitor.owner };
  if (!visitor.owner) throw new CommandError('not_available', notices.noGuestHullSpace);
  if (!balances.capacity[size]) throw new CommandError('not_available', notices.largeHullsNeedPrivateRoom);
  throw new CommandError('not_available',
    requestedId ? notices.choosePrivateRoomHull : notices.privateHullStorageFull(size.toUpperCase()));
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
  throw new CommandError('forbidden', notices.shipBeOwnPortAllied);
}
