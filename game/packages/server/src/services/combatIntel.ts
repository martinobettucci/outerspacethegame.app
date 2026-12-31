/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
import { gameNow } from '../sim/devClock.js';
import { reviewDescent, landingRights } from './combatDescent.js';
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§5, 7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1/§2/§4/§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10/§11.3 | docs/MANUAL_PLAN.md §6 */
import { guards, notices } from '../messages/catalogue.js';
import { instrumentGrid, movingContacts } from './combatGrid.js';
import { workingRigs } from './harvest.js';
import {
  siteRate, colonyGraceUntilMs, combatDistance, evalJunkAmount, isLiveJunk, INTEL_TIER_STRATEGIC, shieldDeadlineMs,
  type CombatBoard, type CombatOperation, type CombatShip, type DefenseWorld, type GroundWorld,
  type RaidWorld, type ShipContact, type Vec2,
  refusalDetail,
} from '@atg/shared';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { evalShipHull } from '../sim/shipDrain.js';
import { CommandError } from './planets.js';
import {
  combatMs, type CombatReader, groundGuard, isSanctuary,
  receivedToday, shieldCovers, shieldsFor,
} from './combatRules.js';
import { EXPOSED_HULL, fighters, hullPoint, hullRows, sanctuaryDocks } from './combatHulls.js';
import { standingPortWorlds } from './diplomacyPorts.js';
import { asGroundVehicle, freightAccess, groundBalances, groundSlots, privateVehicleSpace } from './combatStorage.js';
import { districtAuthority, hasMilitaryAuthority, unitCards, unitLines } from './combatIndustry.js';
import { visitorRule } from './diplomacyAccess.js';
import {fleetRegister} from './fleetRoster.js';
import {localPlan} from './colonyPlan.js';
import {activeBattles} from './activeBattles.js';
import { stationInfo } from './fleetTactics.js';
import { shipVoices, unitVoices } from './voices.js';
import { recentGround } from './groundReports.js';
import { recentSalvo } from './combatReports.js';
import { ammoStore, ammoView } from './garrisonAmmo.js';

import { contactTier,instruments,paintHostiles,type Scope } from './fleetRadar.js';
import { awaitedHails } from './awaitedHails.js';

export async function visibleShipOwner(
  c: CombatReader, playerId: string, shipId: string, nowMs = gameNow(),
): Promise<string | null> {
  const [ship] = await hullRows(c, `${EXPOSED_HULL} AND s.owner_id<>$1 AND s.id=$2`, [playerId, shipId]);
  if (!ship) return null;
  const tier = contactTier(await instruments(c, playerId, nowMs), hullPoint(ship, nowMs));
  return tier === undefined ? null : ship.owner_id;
}

export async function chartContacts(c: CombatReader, player: string, now: number) {
  return scopedContacts(c, player, now, await instruments(c, player, now));
}

async function scopedContacts(
  c: CombatReader, playerId: string, nowMs: number, scopes: Scope[], bodyId?: string,
  /** Given by the reading whose contacts offer a hail. */
  awaited?: Awaited<ReturnType<typeof awaitedHails>>,
): Promise<ShipContact[]> {
  if (!scopes.length) return [];
  // Bound stationary candidates by instrument and indexed grid. A route
  // can begin far outside a scope, so always interpolate moving candidates.
  const rows = await hullRows(c,
    `${EXPOSED_HULL} AND s.owner_id<>$1
     AND ($2::uuid IS NULL OR s.docked_body_id=$2 OR s.hover_body_id=$2 OR (s.status='hovering' AND leader.status='hovering' AND leader.hover_body_id=$2))
     AND s.id IN (${instrumentGrid} UNION ALL ${movingContacts})`,
    [playerId, bodyId ?? null, scopes.map((s) => s.x), scopes.map((s) => s.y), scopes.map((s) => s.radius)],
  );
  const visible = rows.flatMap((row) => {
    const point = hullPoint(row, nowMs);
    const tier = contactTier(scopes, point);
    return tier === undefined ? [] : [{ row, point, tier }];
  });
  if (!visible.length) return [];
  const shields = await shieldsFor(c, visible.map(({ row }) => row.owner_id));
  const sanctuary = await sanctuaryDocks(c, visible.map(v => v.row));
  const manifests = visible.filter(v => v.tier === 3).map(v => v.row.id);
  const { rows: units } = manifests.length ? await c.query(
    "SELECT ship_id,unit_key,level FROM ground_units WHERE ship_id=ANY($1::uuid[]) AND status='cargo' ORDER BY id", [manifests],
  ) : { rows: [] };
  const { rows: hulls } = manifests.length ? await c.query(
    'SELECT freight_ship_id,hull_category,hull_size FROM ships WHERE freight_ship_id=ANY($1::uuid[]) ORDER BY id',
    [manifests],
  ) : { rows: [] };
  const rigs = visible.filter(v => v.tier === INTEL_TIER_STRATEGIC && v.row.harvesting_star_id);
  const pumping = new Set<string>();
  if (rigs.length) {
    const { rows } = await c.query(
      `SELECT ship_id FROM (${workingRigs('$1')}) active WHERE ship_id=ANY($2::uuid[])`,
      [new Date(nowMs), rigs.map(v => v.row.id)],
    );
    for (const rig of rows) pumping.add(rig.ship_id);
  }
  const contacts: ShipContact[] = [];
  for (const { row, point, tier } of visible) {
    const ship: ShipContact = {
      id: row.id, name: row.name, category: row.hull_category, size: row.hull_size, status: row.status,
      ...(row.hull_category === 'probe' && tier === 3 && { probeLevel: Number(row.probe_level ?? 1) }),
      ...point, ownerName: row.display_name, tier,
      ...(awaited?.captain(row.owner_id) && { hailAwaits: true as const }),
      protected: (!row.berth_exposed && shieldCovers(shields.get(row.owner_id), point, nowMs)) || sanctuary.has(row.id),
    };
    const flight = row.leader ?? row;
    const dx = flight.dest_x - point.x;
    const dy = flight.dest_y - point.y;
    const distance = Math.hypot(dx, dy);
    const enRoute = flight.status === 'transit' && distance > 0;
    if (tier >= 1) ship.heading = enRoute ? { x: dx / distance, y: dy / distance } : null;
    if (tier >= 2) ship.destination = enRoute ? { x: Math.round(flight.dest_x), y: Math.round(flight.dest_y) } : null;
    if (tier >= 3) {
      const { hp, maxHp } = evalShipHull(row, nowMs);
      ship.manifest = {
        cargo: row.cargo ?? {}, items: row.item_cargo ?? [], accessories: row.accessories ?? [],
        hulls: hulls.filter(h => h.freight_ship_id === row.id).map(h => ({ category: h.hull_category, size: h.hull_size })),
        units: units.filter((u) => u.ship_id === row.id).map((u) => ({ key: u.unit_key, level: u.level })),
        upgrades: row.upgrades ?? {}, engineType: row.engine_type ?? undefined,
        harvesting: pumping.has(row.id), hp, maxHp,
      };
    }
    contacts.push(ship);
  }
  await paintHostiles(c,playerId,nowMs,contacts,scopes);
  return contacts;
}

async function visibleHarvests(c: CombatReader, playerId: string, scopes: Scope[], nowMs: number): Promise<CombatBoard['harvesting']> {
  const strategic = scopes.filter(s => s.level === INTEL_TIER_STRATEGIC);
  if (!strategic.length) return [];
  const { rows } = await c.query(
    `SELECT b.name AS "starName", b.x, b.y, r.owner_name AS "ownerName", r.ship_name AS "shipName",
       CASE WHEN r.owner_id=$5 THEN r.issued_name END AS "issuedName"
     FROM (${workingRigs('$4')}) r JOIN bodies b ON b.id=r.star_id AND b.body_type='star'
     WHERE EXISTS (SELECT 1 FROM unnest($1::float8[],$2::float8[],$3::float8[]) AS v(x,y,radius)
       WHERE (b.x-v.x)^2+(b.y-v.y)^2 <= v.radius^2)
     ORDER BY b.id,r.owner_name,r.ship_name`,
    [strategic.map(s => s.x), strategic.map(s => s.y), strategic.map(s => s.radius), new Date(nowMs), playerId],
  );
  return rows.map(({ issuedName, ...site }) => ({ ...site, ...(issuedName && { issuedName }) }));
}

async function operations(c: CombatReader, playerId: string): Promise<CombatOperation[]> {
  const { rows } = await c.query(
    `SELECT o.*,s.name AS actor,coalesce(t.name,b.name) AS target FROM combat_operations o
       JOIN ships s ON s.id=o.actor_id LEFT JOIN ships t ON t.id=o.target_id
       LEFT JOIN bodies b ON b.id=o.body_id WHERE (o.owner_id=$1 OR o.defender_id=$1)
        AND NOT EXISTS (SELECT FROM ground_operations g WHERE g.id=o.id)
       ORDER BY o.due_at,o.id`, [playerId],
  );
  return rows.map((o) => ({
    id: o.id, own: o.owner_id === playerId, kind: o.kind, actorId: o.actor_id, actorName: o.actor,
    ...(o.target_id && { targetId: o.target_id }), targetName: o.target, dueAt: combatMs(o.due_at), interrupted: o.interrupted,
  }));
}

async function ownFleet(c: CombatReader, playerId: string, nowMs: number): Promise<CombatShip[]> {
  const rows = await hullRows(c, "s.owner_id=$1 AND s.hull_category<>'personal'", [playerId]);
  const { rows: units } = await c.query(
    `SELECT u.*,p.display_name FROM ground_units u JOIN players p ON p.id=u.owner_id
       WHERE u.ship_id=ANY($1::uuid[]) ORDER BY u.id`, [rows.map((r) => r.id)],
  );
  const { rows: engagements } = await c.query(
    `SELECT part.ship_id,coalesce(t.name,b.name) AS target
       FROM combat_participants part JOIN combat_engagements e ON e.id=part.engagement_id
       LEFT JOIN ships t ON t.id=part.focus_ship_id LEFT JOIN bodies b ON b.id=e.body_id
       WHERE part.ship_id=ANY($1::uuid[])`, [rows.map((s) => s.id)],
  );
  const ships: CombatShip[] = [];
  const { rows: refits } = rows.some((s) => s.installing_item) ? await c.query(
    `SELECT payload->>'shipId' AS ship_id, due_at FROM events WHERE processed_at IS NULL
        AND kind IN ('item_installed','item_uninstalled') AND payload->>'shipId'=ANY($1::text[])`,
    [rows.filter((s) => s.installing_item).map((s) => s.id)],
  ) : { rows: [] };
  const voices = await shipVoices(c, rows, nowMs);
  const standing = await standingPortWorlds(c,
    rows.filter((s) => s.status === 'docked' && s.docked_body_id).map((s) => s.docked_body_id));
  const crews = await unitVoices(c, playerId, units.map((u) => u.id));
  for (const f of await fighters(c, rows, nowMs)) {
    const s = f.row;
    const view: CombatShip = {
      ...(s.issued_name && { issuedName: s.issued_name }),
      id: s.id, name: s.name, category: s.hull_category, size: s.hull_size, ...f.position,
      ...(s.hull_category === 'probe' && { probeLevel: Number(s.probe_level ?? 1) }),
      status: s.status, protected: f.protected, hp: f.hp, maxHp: f.maxHp, crew: f.fit.crew,
      voice: voices.get(s.id) ?? null,
      fuel: f.fit.fuel, stats: f.stats, anchored: f.fit.anchored, occupied: f.occupied,
      posture: s.combat_posture, priority: s.combat_priority, retaliate: s.combat_retaliate, evade: s.combat_evade,
      bodyId: s.docked_body_id ?? s.hover_body_id ?? null,
      followShipId: s.follow_ship_id ?? null,
      ...(s.status === 'docked' && s.docked_body_id && { standingPort: standing.has(s.docked_body_id) }),
      engineType: s.engine_type ?? undefined, upgrades: f.fit.upgrades,
      accessories: s.accessories ?? [], installing: s.installing_item ?? null,
      containers: f.containers, used: f.used,
      ...(s.hull_category==='combat'&&{station:stationInfo(f)}),
      freight: units.filter((u) => u.ship_id === s.id).map((u) => asGroundVehicle(u, playerId, crews.get(u.id))),
    };
    if (s.hull_category === 'combat' && s.hull_size === 'm' && s.hover_body_id) {
      view.descent = await reviewDescent(c, f, nowMs);
    }
    const refit = refits.find((order) => order.ship_id === s.id);
    if (refit) view.refitReadyAt = combatMs(refit.due_at);
    if (s.engagement_id) view.engagement = {
      id:s.engagement_id,mode: s.mode, side: s.side, round: s.round_no, joined: s.joined_round, nextAt: combatMs(s.next_at),
      mobile:f.mobile,retreating: s.retreat, target: engagements.find((e) => e.ship_id === s.id)?.target ?? '',
    };
    if (s.hull_category === 'combat' && s.hull_size === 'l' && s.status === 'hovering' && s.hover_body_id) {
      const { rows: inventory } = await c.query(
        `SELECT b.name,i.item_key,count(i.id)::int AS n FROM bodies b LEFT JOIN planet_items i ON i.body_id=b.id
          WHERE b.id=$1 AND b.owner_id=$2 AND b.body_type='planet' GROUP BY b.id,i.item_key ORDER BY i.item_key`,
        [s.hover_body_id, playerId],
      );
      if (inventory.length) view.refit = {
        bodyId: s.hover_body_id, name: inventory[0].name,
        items: inventory.filter((i) => i.item_key).map((i) => ({ key: i.item_key, count: i.n })),
      };
    }
    ships.push(view);
  }
  return ships.sort((a, b) => Number(b.category === 'combat') - Number(a.category === 'combat')
    || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

async function managedWorlds(c: CombatReader, playerId: string): Promise<DefenseWorld[]> {
  const { rows } = await c.query(
    `SELECT b.id,b.name,b.x,b.y,b.owner_id,
         EXISTS (SELECT 1 FROM combat_engagements ce WHERE ce.body_id=b.id) AS siege
       FROM bodies b WHERE b.body_type='planet' AND (
         b.owner_id=$1 OR EXISTS (SELECT 1 FROM ground_units u WHERE u.body_id=b.id AND u.owner_id=$1)
           OR EXISTS (SELECT 1 FROM ships s WHERE s.docked_body_id=b.id AND s.status='docked' AND s.owner_id=$1))
       ORDER BY (b.owner_id=$1) DESC NULLS LAST,b.name,b.id`, [playerId],
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, x: r.x, y: r.y, own: r.owner_id === playerId, siege: r.siege,
  }));
}

async function raidTargets(
  c: CombatReader, playerId: string, nowMs: number, scopes: Scope[],
): Promise<RaidWorld[]> {
  const { rows } = await c.query(
    `SELECT b.id,b.owner_id,b.x,b.y,b.name,p.display_name,b.climate,b.size,
          b.config @> '{"artificial":true}' AS artificial
       FROM bodies b JOIN players p ON p.id=b.owner_id
       WHERE b.owner_id<>$1 AND b.body_type='planet' AND EXISTS (
         SELECT 1 FROM ships s WHERE s.hover_body_id=b.id AND s.status='hovering'
            AND s.owner_id=$1 AND s.hull_category='combat') ORDER BY b.name,b.id`, [playerId],
  );
  const shields = await shieldsFor(c, rows.map((b) => b.owner_id));
  const targets: RaidWorld[] = [];
  for (const row of rows) {
    const accountShield = shieldCovers(shields.get(row.owner_id), row, nowMs);
    const raid = accountShield ? guards.protectedColony : await groundGuard(c, row.id, nowMs, false);
    const occupy = raid ?? await groundGuard(c, row.id, nowMs, true)
      ?? await landingRights(c, row.id, playerId);
    const target: RaidWorld = {
      id: row.id, name: row.name, ownerName: row.display_name, x: row.x, y: row.y,
      raidLock: raid?.en ?? null, raidDetail: raid && refusalDetail(raid),
      appearance:{climate:row.climate,size:row.size,artificial:!!row.artificial},
      occupyLock: occupy?.en ?? null, occupyDetail: occupy && refusalDetail(occupy),
    };
    if (contactTier(scopes, row) === 3) {
      const { rows: buildings } = await c.query(
        'SELECT id,key,level FROM buildings WHERE body_id=$1 ORDER BY tile_index,id', [row.id],
      );
      target.buildings = buildings.map((b) => ({ id: b.id, key: b.key, level: b.level }));
    }
    targets.push(target);
  }
  return targets;
}

export async function visibleBuilding(
  c: CombatReader, playerId: string, bodyId: string, buildingId: string, nowMs: number,
) {
  return (await raidTargets(c, playerId, nowMs, await instruments(c, playerId, nowMs)))
    .some((world) => world.id === bodyId && world.buildings?.some((building) => building.id === buildingId));
}

export async function combatBoard(c: CombatReader, playerId: string, nowMs = gameNow()): Promise<CombatBoard> {
  const scopes = await instruments(c, playerId, nowMs);
  const shield = (await shieldsFor(c, [playerId])).get(playerId);
  if (!shield) throw new CommandError('not_found', notices.noActiveSovereign);
  const ships=await ownFleet(c,playerId,nowMs)
  const wings=await fleetRegister(c,playerId)
  const known=new Set(ships.map(s=>s.id))
  const unlisted=wings.flatMap(w=>w.members).filter(id=>!known.has(id))
  const wingSupport=unlisted.length?(await c.query<{id:string;name:string;category:'personal'}>(
    "SELECT id,name,hull_category AS category FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2 AND hull_category='personal'",
    [unlisted,playerId])).rows:[]
  const contacts=await scopedContacts(c,playerId,nowMs,scopes,undefined,await awaitedHails(c,playerId))
  const seen=new Set(contacts.map(c=>c.id))
  for(const ship of ships){
    if(ship.station?.plan?.targetId&&!seen.has(ship.station.plan.targetId))delete ship.station.plan.targetId
  }
  const targets=await raidTargets(c, playerId, nowMs, scopes);
  return {
    nowMs, timeScale: config.TIME_SCALE, shieldUntil: shieldDeadlineMs(shield.createdMs),
    primary: shield.primary, shieldVoided: shield.voided,
    receivedToday: await receivedToday(c, playerId, nowMs),
    militaryAuthority: await hasMilitaryAuthority(c, playerId),
    ships,wings,...(wingSupport.length&&{wingSupport}),contacts,battles:await activeBattles(c,playerId,nowMs,ships,contacts,wings,targets),
    worlds: await managedWorlds(c, playerId), targets,
    groundAlert: await recentGround(c, playerId, nowMs),
    operations: await operations(c, playerId),
    harvesting: await visibleHarvests(c, playerId, scopes, nowMs),
    latestSalvo: await recentSalvo(c, playerId, nowMs),
  };
}

export async function garrisonWorld(
  c: CombatReader, playerId: string, bodyId: string, nowMs = gameNow(),
): Promise<GroundWorld> {
  const world = (await managedWorlds(c, playerId)).find((candidate) => candidate.id === bodyId);
  if (!world) throw new CommandError('not_found', notices.noLocalGarrisonOrDocked);
  const { rows } = await c.query(
    "SELECT * FROM bodies WHERE id=$1 AND body_type='planet'", [bodyId],
  );
  const body = rows[0];
  if (!body) throw new CommandError('not_found', notices.worldUnavailable);
  const privileges = await visitorRule(c, bodyId, playerId);
  const canInstall = privileges.owner || privileges.garrison;
  const visibleStorage = canInstall || privileges.parking;
  const { rows: units } = await c.query(
    `SELECT u.*,p.display_name,(SELECT phase FROM custody_receipts r
       WHERE r.kind='unit' AND r.subject_id=u.id AND r.owner_id=$2 AND r.phase IN ('packing','sealed')) AS custody
        FROM ground_units u JOIN players p ON p.id=u.owner_id
        WHERE u.body_id=$1 AND (u.owner_id=$2 OR ($3 AND u.status<>'escrow'))
        ORDER BY u.created_at,u.id`, [bodyId, playerId, world.own],
  );
  const balances = await groundBalances(c, bodyId);
  const crews = await unitVoices(c, playerId, units.map((u) => u.id));
  const { delivery, pickupPaused } = await freightAccess(c, bodyId, privileges, balances);
  const supplies: Record<string, number> = {};
  const result: GroundWorld = {
    ...world, nowMs, timeScale: config.TIME_SCALE, canInstall, sanctuary: await isSanctuary(c, bodyId),
    military: false, bindUntil: null, graceUntil: null,
    freight: { delivery: delivery.unit, pickupPaused },
    capacity: visibleStorage ? balances.capacity : { s: 0, m: 0, l: 0 },
    stored: visibleStorage ? balances.stored : { s: 0, m: 0, l: 0 },
    ...(canInstall ? await groundSlots(c, bodyId) : { slots: 0, occupied: 0, transitions: 0 }),
    units: units.map((u) => ({
      ...asGroundVehicle(u, playerId, crews.get(u.id)),
      ...(u.warehouse_id && u.owner_id === playerId && {
        retrievalRate: siteRate(body.service_rates, 'warehouse', u.warehouse_id),
      }),
    })), cards: [], lines: [], structures: [], supplies,
    visitors: canInstall ? await scopedContacts(c, playerId, nowMs, await instruments(c, playerId, nowMs), bodyId) : [],
  };
  // What the store gives each unit. A guest reads it for a unit that guards
  // this world, never a tonne of the store.
  const firing = (u: { status: string }) => u.status === 'installed' || u.status === 'returning';
  if (units.some((u) => world.own || firing(u))) {
    const { stock } = await ammoStore(c, bodyId, nowMs);
    units.forEach((u, index) => {
      if (world.own || firing(u)) result.units[index]!.ammo = ammoView(stock, u.unit_key, u.level, world.own);
    });
  }
  if(world.own||canInstall||units.some(u=>u.owner_id===playerId&&u.status==='installed')){
    result.terrain={climate:body.climate,size:body.size,artificial:body.config?.artificial===true,...(world.own&&{plots:body.tiles,plan:await localPlan(c,playerId,bodyId)})};
  }
  if (!world.own) return result;
  result.privateFree = privateVehicleSpace(balances);
  result.bindUntil = body.account_bound_until ? combatMs(body.account_bound_until) : null;
  result.graceUntil = body.colonized_at ? colonyGraceUntilMs(combatMs(body.colonized_at), config.TIME_SCALE) : null;
  const authority = await districtAuthority(c, body);
  result.military = authority.military;
  result.cards = await unitCards(c, body);
  result.lines = await unitLines(c, body, authority, nowMs);
  const { rows: stock } = await c.query('SELECT * FROM planet_stock WHERE body_id=$1', [bodyId]);
  for (const item of stock) {
    supplies[item.resource] = evalLazy({
      amount: item.amount_t, ratePerDay: item.rate_t_per_day, asOfMs: combatMs(item.as_of),
    }, nowMs, config.TIME_SCALE, { min: 0 });
  }
  const { rows: damaged } = await c.query(
    `SELECT key,level,combat_hp,recipe='generic_mine' OR config @> '{"genericMine":true}' AS separator
       FROM buildings WHERE body_id=$1 AND combat_hp IS NOT NULL ORDER BY tile_index,id`, [bodyId],
  );
  result.structures = damaged.map((b) => ({ name: b.key, level: b.level, hp: b.combat_hp, ...(b.separator && { genericMine: true }) }));
  return result;
}

/** Bound a quiet departure by what a single working scope actually
 * covers around this point. Never infer an empty sky past the rim. */
export async function watchContacts(c:CombatReader,player:string,nowMs:number,origin:Vec2){
  const scopes=await instruments(c,player,nowMs);
  const scannedRadius=scopes.reduce((r,s)=>Math.max(r,s.radius-Math.hypot(s.x-origin.x,s.y-origin.y)),0);
  if(scannedRadius<=0)return null;
  let nearestContact:number|null=null;
  for(const p of await scopedContacts(c,player,nowMs,scopes)){
    const d=Math.hypot(p.x-origin.x,p.y-origin.y);
    if(d<=scannedRadius&&(nearestContact===null||d<nearestContact))nearestContact=d;
  }
  return {scannedRadius,nearestContact};
}
