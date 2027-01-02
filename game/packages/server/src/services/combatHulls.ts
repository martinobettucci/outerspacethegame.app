/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/9 | docs/DESIGN_GUIDE.md §10.1 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§3/§5 | docs/DESIGN_GUIDE.md §6/§8–§10 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, POST_MAX, combatDistance, combatStats, earnsSanctuary, legRate, MIN_CREW,
  type AtmosphericTarget, type BattleFit, type Combatant, type HullSize, type Vec2,
} from '@atg/shared';
import { cryoStasisActive, evalShipFuel, evalShipFuelTotal, evalShipHull, forgedAsleep, type ShipRow } from '../sim/shipDrain.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { batchProcessRunning } from './conversions.js';
import { type CombatReader, shieldCovers, shieldsFor } from './combatRules.js';
import { isPlanetAlly, isPlayerAlly } from './diplomacyAccess.js';
import { holdBalance } from './combatStorage.js';
import { config } from '../config.js';
import { shipPosition } from './ships.js';
import { bestRoll } from './speciality.js';
import { rateSql } from './serviceRates.js';

export const READY_STATES = ['idle','hovering'];
export const EXPOSED_HULL = `s.owner_id IS NOT NULL AND s.hull_category <> 'personal'
  AND s.status NOT IN ('warehoused','derelict') AND (s.follow_ship_id IS NULL OR s.status<>'docked')`;

/** Include the operational dependencies in the hull read, rather than
 * deciding eligibility from the fleet panel (which may already be stale).
 * The predicate is always module-owned SQL with separate bound values. */
export async function hullRows(
  c: CombatReader, predicate: string, values: unknown[], lock = false,
): Promise<ShipRow[]> {
  const { rows } = await c.query(
    `SELECT s.*,p.display_name,
       (SELECT count(*)::int FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id) AS crew,
       ARRAY(SELECT json_build_object('people',n.people,'role',n.role,'rarity',n.rarity,'own',n.owner_id=s.owner_id,'rolls',n.stat_rolls)
         FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id ORDER BY n.role) AS members,
       (s.transfer_target_id IS NOT NULL OR EXISTS (SELECT 1 FROM ships a WHERE a.transfer_target_id=s.id)) AS anchored,
       COALESCE(o.id,gl.operation_id) AS operation_id,o.kind AS operation_kind,
       part.engagement_id,part.automatic_order,part.side,part.focus_ship_id,part.retreat,part.joined_round,part.entry_cohort,
       part.fired_round,part.stalled_round,part.guns_hit,part.sensors_hit,part.intent_round,part.intent_tactic,part.intent_target,
       e.mode,e.next_at,e.round_no,e.body_id AS battle_world,
       CASE WHEN leader.id IS NOT NULL THEN json_build_object(
         'status',leader.status,'hover_body_id',leader.hover_body_id,'x',leader.x,'y',leader.y,'origin_x',leader.origin_x,'origin_y',leader.origin_y,
         'dest_x',leader.dest_x,'dest_y',leader.dest_y,'departed_at',leader.departed_at,'arrives_at',leader.arrives_at,
         'flight_leg',leader.flight_leg)
       END AS leader
      FROM ships s LEFT JOIN players p ON p.id=s.owner_id
      LEFT JOIN ships leader ON leader.id=s.follow_ship_id
      LEFT JOIN combat_operations o ON o.actor_id=s.id AND NOT o.interrupted
      LEFT JOIN ground_landings gl ON gl.ship_id=s.id AND gl.phase='descent'
      LEFT JOIN combat_participants part ON part.ship_id=s.id
      LEFT JOIN combat_engagements e ON e.id=part.engagement_id
     WHERE ${predicate} ORDER BY s.id${lock ? ' FOR UPDATE OF s' : ''}`, values,
  );
  return rows;
}

export function hullPoint(row: ShipRow, nowMs: number): Vec2 {
  return shipPosition((row.leader ?? row) as Parameters<typeof shipPosition>[0], nowMs);
}

export function exposed(row: ShipRow | undefined): row is ShipRow {
  return !!row?.owner_id && row.hull_category !== 'personal' && !['derelict','warehoused'].includes(row.status)
    && !(row.follow_ship_id && row.status==='docked');
}

export function atmosphericState(ship: ShipRow, bodyId: string): AtmosphericTarget {
  if (ship.status === 'hovering' && (ship.leader??ship).status==='hovering'
      && (ship.leader??ship).hover_body_id === bodyId) return 'hover';
  if (ship.status === 'docked' && ship.docked_body_id === bodyId) {
    return ship.operation_kind === 'occupy' ? 'landing' : 'landed';
  }
  return 'space';
}

/** Crusaders in space near one of the points. The stored coordinates of a
 * hull under way are those of its departure, so its route only narrows the
 * search. The shared projection then gives the position at this instant. */
async function flagships(c: CombatReader, points: Vec2[], nowMs: number) {
  const rows = await hullRows(c,
    `s.hull_category='combat' AND s.hull_size='l' AND s.owner_id IS NOT NULL
       AND s.status IN ('idle','hovering','transit') AND s.installing_item IS NULL
       AND EXISTS (SELECT 1 FROM unnest($1::float8[],$2::float8[]) AS v(x,y)
         CROSS JOIN LATERAL (SELECT coalesce(leader.status,s.status)='transit' AS moving,
           coalesce(leader.x,s.x) AS x, coalesce(leader.y,s.y) AS y,
           coalesce(leader.origin_x,s.origin_x) AS ox, coalesce(leader.origin_y,s.origin_y) AS oy,
           coalesce(leader.dest_x,s.dest_x) AS dx, coalesce(leader.dest_y,s.dest_y) AS dy) h
         WHERE CASE WHEN h.moving
           THEN v.x BETWEEN least(h.ox,h.dx)-$3::float8 AND greatest(h.ox,h.dx)+$3::float8
            AND v.y BETWEEN least(h.oy,h.dy)-$3::float8 AND greatest(h.oy,h.dy)+$3::float8
           ELSE (h.x-v.x)^2+(h.y-v.y)^2 <= $3::float8^2 END)`,
    [points.map((p) => p.x), points.map((p) => p.y), COMBAT.flagshipRadiusPc],
  );
  return rows.map((row) => ({ id: row.id, owner_id: row.owner_id, level: 0, ...hullPoint(row, nowMs) }));
}

async function supportFor(c: CombatReader, rows: ShipRow[], nowMs: number) {
  const needy = rows.filter((s) => s.hull_category === 'combat' && s.hull_size === 's');
  const supported = new Set<string>();
  if (!needy.length) return supported;
  const points = needy.map((s) => hullPoint(s, nowMs));
  const { rows: supports } = await c.query(
    `WITH points AS (SELECT * FROM unnest($1::float8[],$2::float8[]) AS p(x,y))
     SELECT b.id,b.x,b.y,b.owner_id,max(d.level)::int AS level,${rateSql('b','obs_station')} AS rate FROM buildings d JOIN bodies b ON b.id=d.body_id
       WHERE d.key='obs_station' AND d.status='active' AND b.owner_id IS NOT NULL
         AND EXISTS (SELECT 1 FROM points v WHERE (b.x-v.x)^2+(b.y-v.y)^2 <= $3::float8^2)
       GROUP BY b.id`,
    [points.map((p) => p.x), points.map((p) => p.y), Math.max(...COMBAT.stationRadiiPc) * (1 + POST_MAX)],
  );
  supports.push(...await flagships(c, points, nowMs));
  // One reading per station and captain, however many of its hulls are near.
  const friends = new Map<string, boolean>();
  for (const [i, hull] of needy.entries()) {
    for (const station of supports) {
      const radius = station.level ? COMBAT.stationRadiiPc[station.level - 1]! * station.rate : COMBAT.flagshipRadiusPc;
      if (combatDistance(points[i]!, station) > radius) continue;
      const key = station.id + '/' + hull.owner_id;
      if (!friends.has(key)) friends.set(key, station.owner_id === hull.owner_id || (station.level
        ? await isPlanetAlly(c, station.id, hull.owner_id)
        : await isPlayerAlly(c, station.owner_id, hull.owner_id)));
      if (friends.get(key)) { supported.add(hull.id); break; }
    }
  }
  return supported;
}

/** One read for all the docks in the survey. Only the owner, exclusions
 * and combat clearance from visitorRules matter to sanctuary. */
export async function sanctuaryDocks(c: CombatReader, ships: ShipRow[]) {
  const docks = ships.filter(s => s.status === 'docked' && s.docked_body_id && s.operation_kind !== 'occupy');
  const protectedIds = new Set<string>();
  if (!docks.length) return protectedIds;
  const { rows } = await c.query(`
    WITH sites AS MATERIALIZED (
      SELECT b.id,b.owner_id,b.size,
        ARRAY(SELECT n.role FROM npcs n WHERE n.bound_host_type='planet' AND n.bound_host_id=b.id) AS roles,
        (SELECT max(d.level) FROM buildings d WHERE d.body_id=b.id
          AND d.key='diplomatic_district' AND d.status='active') AS level
      FROM bodies b WHERE b.id=ANY($1::uuid[]) AND b.owner_id IS NOT NULL AND b.body_type='planet'
    )
    SELECT s.id,b.size,b.roles,b.level FROM sites b
      JOIN unnest($2::uuid[],$3::uuid[],$4::uuid[],$5::boolean[]) s(id,body,guest,military) ON b.id=s.body
      LEFT JOIN planet_permits p ON p.body_id=b.id AND p.guest_id=s.guest
      LEFT JOIN hostilities h ON h.player_a=least(b.owner_id,s.guest) AND h.player_b=greatest(b.owner_id,s.guest)
    WHERE b.owner_id=s.guest OR (NOT coalesce(p.banned,false) AND h.player_a IS NULL
      AND (NOT s.military OR p.combat))`,
  [[...new Set(docks.map(s => s.docked_body_id))], docks.map(s => s.id), docks.map(s => s.docked_body_id),
    docks.map(s => s.owner_id), docks.map(s => s.hull_category === 'combat')]);
  for (const r of rows) if (earnsSanctuary(r.size, r.roles, Number(r.level ?? 0))) protectedIds.add(r.id);
  return protectedIds;
}

export async function sanctuaryDock(c: CombatReader, row: ShipRow): Promise<boolean> {
  return (await sanctuaryDocks(c, [row])).has(row.id);
}

/** Launch assist, primer and load are already reflected in the recorded leg. */
export function recordedSpeed(ship: ShipRow, nowMs: number) {
  const route=ship.leader??ship;
  if(route.status!=='transit'||!route.arrives_at||!route.departed_at) return undefined;
  const rate=legRate(new Date(route.departed_at).getTime(),new Date(route.arrives_at).getTime(),nowMs,route.flight_leg?.bends);
  const pc=Math.hypot(route.dest_x-route.origin_x,route.dest_y-route.origin_y);
  return rate>0 && Number.isFinite(pc) ? pc*rate*gameDaysToRealMs(1,config.TIME_SCALE) : undefined;
}

export async function fighters(c: CombatReader, rows: ShipRow[], nowMs: number) {
  const support = await supportFor(c, rows, nowMs);
  const shields = await shieldsFor(c, rows.map((r) => r.owner_id).filter(Boolean));
  const result = [];
  for (const ship of rows) {
    const position = hullPoint(ship, nowMs);
    // A Forged on standby holds no post, fires no gun and repels no boarding.
    const asleep = forgedAsleep(ship, nowMs);
    const hands = ((ship.members ?? []) as { people: string; role: string; own: boolean; rolls: Record<string, unknown> | null }[])
      .filter((n) => !(asleep && n.people === 'forged'));
    ship.posts = [...new Set(hands.filter((n) => n.own).map((n) => n.role))];
    const { containers, used } = holdBalance(ship);
    const inTransit = (ship.leader?.status ?? ship.status) === 'transit';
    const fuel = ship.hull_category === 'probe'
      ? evalShipFuelTotal(ship, nowMs) : evalShipFuel(ship, nowMs).units;
    const occupied = !!ship.installing_item || !!ship.operation_id || !!batchProcessRunning(ship, nowMs)
      || cryoStasisActive(ship, nowMs);
    const fit: BattleFit = {
      category: ship.hull_category, size: ship.hull_size, crew: hands.length, fuel,
      upgrades: ship.upgrades ?? {}, anchored: !!ship.anchored, externalObs: support.has(ship.id),
      occupied: occupied || !['idle','hovering','transit'].includes(ship.status),
      cargoUsed: used, cargoCapacity: containers, accessories: ship.accessories ?? [],
      flightSpeed: recordedSpeed(ship, nowMs),
      fireBonus: bestRoll('soldier', hands.filter((n) => n.own && n.role === 'soldier').map((n) => n.rolls)),
    };
    const stats = combatStats(fit);
    const { hp, maxHp } = evalShipHull(ship, nowMs);
    const actor: Combatant = {
      id: ship.id, name: ship.name, hp, mitigation: stats.mitigation, threat: stats.air,
    };
    const mobile = (!ship.hull_size || fit.crew >= MIN_CREW[ship.hull_size as HullSize])
      && !fit.anchored && !occupied && !ship.follow_ship_id
      && ['idle','hovering','transit','docked'].includes(ship.status)
      && (fuel > 0 || inTransit);
    result.push({
      ...actor, row: ship, position, fit, maxHp, stats, occupied, mobile, containers, used,
      protected: !exposed(ship) || (!ship.berth_exposed && shieldCovers(shields.get(ship.owner_id), position, nowMs))
        || await sanctuaryDock(c, ship),
    });
  }
  return result;
}

export type Fighter = Awaited<ReturnType<typeof fighters>>[number];

export function inReach(ship: Fighter, target: Vec2) {
  return combatDistance(ship.position, target) <= ship.stats.rangePc + 1e-8;
}

export function readyForOrder(ship: Fighter) {
  return ship.stats.canFire && READY_STATES.includes(ship.row.status)
    && ship.row.leader?.status !== 'transit' && ship.hp > 0;
}
