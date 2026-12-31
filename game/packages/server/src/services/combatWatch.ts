/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
import { refreshTracking } from './pursuitWatch.js';
import { currentLeg } from '../sim/courseLeg.js';
import { patrolGrid, sweptGrid } from './combatGrid.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3 | docs/DESIGN_GUIDE.md §9.1/§9.2/§10.4 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT,combatDistance, engagementRadius, debrisPassage, JUNK_CELL_PC,
  type Vec2,
} from '@atg/shared';
import type pg from 'pg';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { fieldsAlong, movingGrid } from '../sim/hazardGrid.js';
import { chargeLeg, hazardLeg } from '../sim/legHazards.js';
import { crossingWindows } from '../sim/probePassages.js';
import { enqueue, enqueueContacts, enqueueGroup, type ScheduledEdge, type GameEvent } from '../sim/events.js';
import { type ShipRow } from '../sim/shipDrain.js';
import { CommandError } from './planets.js';
import { combatMs } from './combatRules.js';
import { EXPOSED_HULL, exposed, hullPoint, hullRows, READY_STATES } from './combatHulls.js';
import { engageShip, fireFromGround } from './combatOrders.js';
import { lockFleets } from './hullLocks.js';
import { lockStrike } from './strikeGround.js';

const MAX_RADIUS = engagementRadius({ obs: 3 });

function watches(ship: ShipRow) {
  return exposed(ship) && ship.leader?.status!=='transit' && READY_STATES.includes(ship.status) && ship.hull_category === 'combat'
    && ['unknown','all'].includes(ship.combat_posture) && !ship.engagement_id;
}

/** Bounded, indexed search. An outpost can be within a radius of the
 * segment even when it is in none of the origin/destination buckets. */
function sweptBox(a: Vec2, b: Vec2, padding: number) {
  return [
    Math.min(a.x, b.x) - padding, Math.max(a.x, b.x) + padding,
    Math.min(a.y, b.y) - padding, Math.max(a.y, b.y) + padding,
  ];
}

function routeStamp(ship: ShipRow) {
  return {
    start: combatMs(ship.departed_at), finish: combatMs(ship.arrives_at),
    destX: Number(ship.dest_x), destY: Number(ship.dest_y),
  };
}

function routeMatches(ship: ShipRow, event: GameEvent) {
  if (ship.status !== 'transit' || !currentLeg(ship, event)) return false;
  return Object.entries(routeStamp(ship)).every(([key, value]) => Number(event.payload[key]) === value);
}

function routeEntry(watcher: ShipRow, ship: ShipRow, nowMs: number) {
  if (!watches(watcher) || watcher.owner_id === ship.owner_id || ship.status !== 'transit'
      || !ship.departed_at || !ship.arrives_at) return;
  const stamp = routeStamp(ship);
  const t0 = Math.max(nowMs, stamp.start);
  if (t0 >= stamp.finish) return;
  // The same relative course solver serves an armed radar and an
  // outpost. Only the outpost reacts to a ship already inside at t0.
  const leg = hazardLeg(ship);
  const [visit] = crossingWindows(hullPoint(watcher, t0), {
    ...leg.start, flight: { to: leg.end, departMs: stamp.start, arriveMs: stamp.finish, bends: [...(leg.bends ?? [])] },
  }, engagementRadius(watcher.upgrades ?? {}), t0, stamp.finish);
  if (!visit) return;
  return { watcher: watcher.id, target: ship.id, crossing: visit.first, ...stamp, legId: ship.flight_leg?.id };
}

async function observeRoute(c: pg.PoolClient, watcher: ShipRow, ship: ShipRow, nowMs: number) {
  const entry = routeEntry(watcher, ship, nowMs);
  if (entry) await enqueueContacts(c, [entry]);
}

/** A freshly written wing shares a route, one patrol search and one field
 * search. Its new leg ids cannot have pre-existing impact events. */
export async function planWingPath(c: pg.PoolClient, ships: ShipRow[], start: Vec2, end: Vec2, now: number) {
  const targets = ships.filter(s => exposed(s) && s.status === 'transit');
  if (!targets.length) return;
  const owner = targets[0]!.owner_id;
  await refreshTracking(c, owner, now);
  const watchers = await hullRows(c, patrolGrid, [...sweptBox(start, end, MAX_RADIUS), owner]);
  const fields = await fieldsAlong(c, start, end);
  const edges: ScheduledEdge[] = [];
  for (const ship of targets) {
    for (const watcher of watchers) {
      const payload = routeEntry(watcher, ship, now);
      if (payload) edges.push({ kind: 'combat_contact', dueAt: new Date(Math.ceil(payload.crossing)), payload });
    }
    const leg = hazardLeg(ship);
    for (const field of fields) {
      const when = debrisPassage(leg, field);
      if (when !== null && when >= now) edges.push({ kind: 'combat_crossing', dueAt: new Date(when),
        payload: { ship: ship.id, field: field.id, ...routeStamp(ship), legId: ship.flight_leg.id } });
    }
  }
  await enqueueGroup(c, edges);
}

/** Attach watches to a newly written leg. There is no leg on a gate exit.
 * Changing a course invalidates queued edges by route coordinates and
 * both deadlines. New fields can also register an edge while in flight. */
export async function planCombatPath(c: pg.PoolClient, shipId: string, nowMs: number) {
  const [ship] = await hullRows(c, 's.id=$1', [shipId]);
  if (!exposed(ship) || ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at) return;
  await refreshTracking(c,ship.owner_id,nowMs);
  const stamp = routeStamp(ship);
  const start = hullPoint(ship, nowMs);
  const end = { x: stamp.destX, y: stamp.destY };
  const watchers = await hullRows(c,
    patrolGrid,
    [...sweptBox(start, end, MAX_RADIUS), ship.owner_id],
  );
  for (const watcher of watchers) await observeRoute(c, watcher, ship, nowMs);
  const fields = await fieldsAlong(c, start, end);
  for (const field of fields) await watchField(c, field, ship, nowMs);
}

async function watchField(c: pg.PoolClient, field: pg.QueryResultRow, ship: ShipRow, nowMs: number) {
  if (!exposed(ship) || ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at) return;
  const stamp = routeStamp(ship);
  const when = debrisPassage(hazardLeg(ship), { x: field.x, y: field.y });
  if (when === null || when < nowMs) return;
  if ((await c.query(`SELECT 1 FROM events WHERE kind='combat_crossing' AND processed_at IS NULL
      AND payload->>'ship'=$1 AND payload->>'field'=$2 AND due_at=$3 AND payload @> $4::jsonb`,
    [ship.id, field.id, new Date(when), JSON.stringify(stamp)])).rowCount) return;
  await enqueue(c, 'combat_crossing', new Date(when), {
    ship: ship.id, field: field.id, ...stamp, legId: ship.flight_leg?.id,
  });
}

/** Called when debris creates a new occupied cell. A merge changes the
 * damage at the existing edge and must not schedule a second impact. */
export async function registerDebris(
  c: pg.PoolClient, field: { id: string; x: number; y: number }, nowMs: number,
) {
  const { rows } = await c.query(
    `SELECT * FROM ships WHERE ${movingGrid} ORDER BY id`,
    [field.x, field.y, JUNK_CELL_PC / 2],
  );
  for (const ship of rows) await watchField(c, field, ship, nowMs);
}

export async function watchGarrison(c: pg.PoolClient, bodyId: string, nowMs: number, against?: string) {
  const { rows } = await c.query(
    `SELECT u.id,u.owner_id,s.id AS target FROM ground_units u JOIN ships s
       ON ((s.hover_body_id=u.body_id AND s.status='hovering') OR (s.docked_body_id=u.body_id AND s.status='docked')
         OR (s.status='hovering' AND s.follow_ship_id IS NOT NULL AND EXISTS(
          SELECT 1 FROM ships h WHERE h.id=s.follow_ship_id AND h.status='hovering' AND h.hover_body_id=u.body_id)))
       JOIN bodies b ON b.id=u.body_id
       WHERE u.body_id=$1 AND u.powered AND u.status='installed' AND u.posture IN ('all','unknown')
         AND ${EXPOSED_HULL} AND s.owner_id<>u.owner_id AND s.owner_id<>b.owner_id
         AND ($2::uuid IS NULL OR s.owner_id=$2)
       ORDER BY s.id,u.id`, [bodyId,against ?? null],
  );
  for (const row of rows) {
    await enqueue(c, 'combat_contact', new Date(nowMs), {
      unit: row.id, bodyId, owner: row.owner_id, target: row.target,
    });
  }
}

/** Cover present contacts and approaching flights when the commander
 * switches posture or an outpost reaches station. */
export async function contactAtRest(c: pg.PoolClient, shipId: string, nowMs: number,
  resume?: { against:string; seen:ReadonlySet<string> }) {
  const against = resume?.against;
  const [arriving] = await hullRows(c, 's.id=$1', [shipId]);
  if (!exposed(arriving) || arriving.status === 'transit') return;
  if (!against) await refreshTracking(c,arriving.owner_id,nowMs);
  const site = hullPoint(arriving, nowMs);
  const local = await hullRows(c,
    `${EXPOSED_HULL} AND s.owner_id<>$5 AND s.status<>'transit'
       AND (${sweptGrid} OR s.follow_ship_id IS NOT NULL)`,
    [...sweptBox(site, site, MAX_RADIUS), arriving.owner_id],
  );
  for (const other of local) {
    if (resume && (other.owner_id !== against || resume.seen.has(other.id))) continue;
    const distance = combatDistance(site, hullPoint(other, nowMs));
    for (const [watcher, target] of [[arriving, other], [other, arriving]] as const) {
      if (!watches(watcher) || distance > engagementRadius(watcher.upgrades ?? {})) continue;
      await enqueue(c, 'combat_contact', new Date(nowMs), { watcher: watcher.id, target: target.id });
    }
  }
  if (watches(arriving)) {
    const approaching = await hullRows(c,
      `${EXPOSED_HULL} AND s.owner_id<>$1 AND s.status='transit'
        AND $2::float8 BETWEEN least(s.origin_x,s.dest_x)-$4 AND greatest(s.origin_x,s.dest_x)+$4
        AND $3::float8 BETWEEN least(s.origin_y,s.dest_y)-$4 AND greatest(s.origin_y,s.dest_y)+$4`,
      [arriving.owner_id, site.x, site.y, MAX_RADIUS],
    );
    for (const moving of approaching) if (!against || moving.owner_id === against) await observeRoute(c, arriving, moving, nowMs);
  }
  if (against) return;
  const bodyId = arriving.leader?.hover_body_id ?? arriving.hover_body_id ?? arriving.docked_body_id;
  if(arriving.hull_category==='combat' && READY_STATES.includes(arriving.status) && arriving.leader?.status!=='transit'){
    // A defender can enter the control band at an unnamed point in space.
    const {contestOccupation}=await import('./combatOperations.js');
    const {rows}=await c.query(`
      SELECT o.body_id FROM combat_operations o JOIN bodies b ON b.id=o.body_id
       WHERE o.kind='occupy' AND (o.body_id=$1 OR (b.x-$2)^2+(b.y-$3)^2 <= $4::float8^2)
       ORDER BY o.body_id`,[bodyId??null,site.x,site.y,COMBAT.bandPc]);
    for(const hold of rows) await contestOccupation(c,hold.body_id,nowMs);
  }
  if(bodyId) await watchGarrison(c, bodyId, nowMs);
}

/** Recheck current contacts once at the end of talks. A ship that slipped out
 * of reach during the truce owes no missed shot. Only this pair wakes. */
export async function resumeGroundWatch(c: pg.PoolClient, body: string, visitor: string, host: string, at: number) {
  const { rows } = await c.query(`SELECT s.id,s.owner_id FROM ships s LEFT JOIN ships l ON l.id=s.follow_ship_id
    WHERE s.owner_id IN ($1,$2) AND ${EXPOSED_HULL}
      AND (s.status='docked' AND s.docked_body_id=$3 OR s.status='hovering' AND
        (s.follow_ship_id IS NULL AND s.hover_body_id=$3 OR l.status='hovering' AND l.hover_body_id=$3))
    ORDER BY s.id`, [visitor,host,body]);
  const seen = new Set<string>();
  for (const row of rows) {
    await contactAtRest(c,row.id,at,{ against:row.owner_id === visitor ? host : visitor, seen });
    seen.add(row.id);
  }
  await watchGarrison(c,body,at,visitor);
}

export async function onContact(c: pg.PoolClient, event: GameEvent) {
  const payload = event.payload;
  const targetId = String(payload.target ?? '');
  if (!targetId) return;
  const nowMs = event.dueAt.getTime();
  if (payload.unit && payload.owner && payload.bodyId) {
    await fireFromGround(c, String(payload.owner), String(payload.bodyId), String(payload.unit), targetId, nowMs, true);
    return;
  }
  if (!payload.watcher) return;
  const watch = async (lock: boolean) => {
    const rows = await hullRows(c, 's.id=ANY($1::uuid[])', [[payload.watcher, targetId]], lock);
    const watcher = rows.find((s) => s.id === payload.watcher);
    const target = rows.find((s) => s.id === targetId);
    if (!watcher || !target || !watches(watcher) || !exposed(target)) return null;
    if (payload.start !== undefined ? !routeMatches(target, event) : target.status === 'transit') return null;
    return watcher;
  };
  // A stale contact is told without any lock. A true one is read again under them.
  const seen = await watch(false);
  if (!seen) return;
  const crossing = Number(payload.crossing ?? nowMs);
  const strike = await lockStrike(c, seen.owner_id, [seen.id], { targetId }, crossing);
  const watcher = await watch(true);
  if (watcher && watcher.owner_id === seen.owner_id)
    await engageShip(c, watcher.owner_id, [watcher.id], targetId, crossing, true, undefined, strike);
}

export async function onCrossing(c: pg.PoolClient, event: GameEvent) {
  const nowMs = event.dueAt.getTime();
  // The debris may break the hull, and a carrier takes its escorts with it.
  await lockFleets(c, [String(event.payload.ship)]);
  const { rows } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [event.payload.ship]);
  const ship = rows[0];
  if (!ship || !routeMatches(ship, event) || !exposed(ship)) return;
  await chargeLeg(c, ship, combatMs(ship.departed_at), nowMs);
}

/** Refusals such as a late treaty, sale or arrival are expected in a
 * catch-up batch. A stale command cannot leave half an engagement behind. */
export async function staleSafe(c: pg.PoolClient, fn: () => Promise<void>) {
  await c.query('SAVEPOINT combat_order');
  try {
    await fn();
    await c.query('RELEASE SAVEPOINT combat_order');
  } catch (error) {
    await c.query('ROLLBACK TO SAVEPOINT combat_order');
    await c.query('RELEASE SAVEPOINT combat_order');
    if (!(error instanceof CommandError)) throw error;
  }
}
