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
import {config} from '../config.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3 | docs/DESIGN_GUIDE.md §9.1/§9.2/§10.4 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT,combatDistance, contactFraction, engagementRadius, evalJunkAmount, fieldFraction,
  JUNK_CELL_PC, JUNK_FIELD_EPSILON_T, junkDamageMult, junkHazardHpPerDay,
  type Vec2,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue, type GameEvent } from '../sim/events.js';
import { evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { CommandError } from './planets.js';
import { combatMs } from './combatRules.js';
import { EXPOSED_HULL, exposed, hullPoint, hullRows, READY_STATES } from './combatHulls.js';
import { engageShip, fireFromGround } from './combatOrders.js';
import { reportCombat } from './combatReports.js';
import { destroyShip, damageHull } from './combatDamage.js';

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

async function observeRoute(c: pg.PoolClient, watcher: ShipRow, ship: ShipRow, nowMs: number) {
  if (!watches(watcher) || watcher.owner_id === ship.owner_id || ship.status !== 'transit'
      || !ship.departed_at || !ship.arrives_at) return;
  const stamp = routeStamp(ship);
  const t0 = Math.max(nowMs, stamp.start);
  if (t0 >= stamp.finish) return;
  const fraction = contactFraction(
    hullPoint(ship, t0), { x: stamp.destX, y: stamp.destY },
    hullPoint(watcher, t0), engagementRadius(watcher.upgrades ?? {}),
  );
  if (fraction === null) return;
  const crossing = t0 + (stamp.finish - t0) * fraction;
  await enqueue(c, 'combat_contact', new Date(Math.ceil(crossing)), {
    watcher: watcher.id, target: ship.id, crossing, ...stamp, legId: ship.flight_leg?.id,
  });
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
  const { rows: fields } = await c.query(
    `SELECT id,x,y FROM junk_fields WHERE x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4 ORDER BY id`,
    sweptBox(start, end, JUNK_CELL_PC / 2),
  );
  for (const field of fields) await watchField(c, field, ship, nowMs);
}

async function watchField(c: pg.PoolClient, field: pg.QueryResultRow, ship: ShipRow, nowMs: number) {
  if (!exposed(ship) || ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at) return;
  const stamp = routeStamp(ship);
  const from = Math.max(stamp.start, nowMs);
  if (stamp.finish <= from) return;
  const fraction = fieldFraction(hullPoint(ship, from), { x: stamp.destX, y: stamp.destY }, field as Vec2, JUNK_CELL_PC);
  // Departing from inside a cell isn't a second entry into that field.
  if (!fraction) return;
  const when = Math.ceil(from + (stamp.finish - from) * fraction);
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
    `SELECT * FROM ships WHERE status='transit' AND hull_category<>'personal' AND owner_id IS NOT NULL
       AND $1::float8 BETWEEN least(origin_x,dest_x)-$3 AND greatest(origin_x,dest_x)+$3
       AND $2::float8 BETWEEN least(origin_y,dest_y)-$3 AND greatest(origin_y,dest_y)+$3 ORDER BY id`,
    [field.x, field.y, JUNK_CELL_PC / 2],
  );
  for (const ship of rows) await watchField(c, field, ship, nowMs);
}

export async function watchGarrison(c: pg.PoolClient, bodyId: string, nowMs: number) {
  const { rows } = await c.query(
    `SELECT u.id,u.owner_id,s.id AS target FROM ground_units u JOIN ships s
       ON ((s.hover_body_id=u.body_id AND s.status='hovering') OR (s.docked_body_id=u.body_id AND s.status='docked')
         OR (s.status='hovering' AND s.follow_ship_id IS NOT NULL AND EXISTS(
          SELECT 1 FROM ships h WHERE h.id=s.follow_ship_id AND h.status='hovering' AND h.hover_body_id=u.body_id)))
       JOIN bodies b ON b.id=u.body_id
       WHERE u.body_id=$1 AND u.powered AND u.status='installed' AND u.posture IN ('all','unknown')
         AND ${EXPOSED_HULL} AND s.owner_id<>u.owner_id AND s.owner_id<>b.owner_id
       ORDER BY s.id,u.id`, [bodyId],
  );
  for (const row of rows) {
    await enqueue(c, 'combat_contact', new Date(nowMs), {
      unit: row.id, bodyId, owner: row.owner_id, target: row.target,
    });
  }
}

/** Cover present contacts and approaching flights when the commander
 * switches posture or an outpost reaches station. */
export async function contactAtRest(c: pg.PoolClient, shipId: string, nowMs: number) {
  const [arriving] = await hullRows(c, 's.id=$1', [shipId]);
  if (!exposed(arriving) || arriving.status === 'transit') return;
  await refreshTracking(c,arriving.owner_id,nowMs);
  const site = hullPoint(arriving, nowMs);
  const local = await hullRows(c,
    `${EXPOSED_HULL} AND s.owner_id<>$5 AND s.status<>'transit'
       AND (${sweptGrid} OR s.follow_ship_id IS NOT NULL)`,
    [...sweptBox(site, site, MAX_RADIUS), arriving.owner_id],
  );
  for (const other of local) {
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
    for (const moving of approaching) await observeRoute(c, arriving, moving, nowMs);
  }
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
  const rows = await hullRows(c, 's.id=ANY($1::uuid[])', [[payload.watcher, targetId]], true);
  const watcher = rows.find((s) => s.id === payload.watcher);
  const target = rows.find((s) => s.id === targetId);
  if (!watcher || !target || !watches(watcher) || !exposed(target)) return;
  if (payload.start !== undefined ? !routeMatches(target, event) : target.status === 'transit') return;
  const crossing = Number(payload.crossing ?? nowMs);
  await engageShip(c, watcher.owner_id, [watcher.id], target.id, crossing, true);
}

export async function onCrossing(c: pg.PoolClient, event: GameEvent) {
  const nowMs = event.dueAt.getTime();
  const { rows } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [event.payload.ship]);
  const ship = rows[0];
  if (!ship || !routeMatches(ship, event) || !exposed(ship)) return;
  const { rows: fields } = await c.query('SELECT * FROM junk_fields WHERE id=$1 FOR UPDATE', [event.payload.field]);
  const field = fields[0];
  if (!field) return;
  const amount = evalJunkAmount(field.amount_t, combatMs(field.as_of), nowMs,config.TIME_SCALE);
  if (amount <= JUNK_FIELD_EPSILON_T) return;
  const damage = junkHazardHpPerDay(amount) * junkDamageMult(ship.accessories ?? []);
  const hp = evalShipHull(ship, nowMs).hp - damage;
  const point = hullPoint(ship, nowMs);
  if (hp <= 0) await destroyShip(c, ship, point, nowMs);
  else await damageHull(c, ship.id, hp, nowMs);
  await reportCombat(c, [ship.owner_id], {
    incident: ship.id, when: nowMs, kind: 'hazard', title: `Debris crossing · ${ship.name}`,
    detail: `${damage.toFixed(1)} HP lost${hp <= 0 ? '. The hull broke apart.' : '.'}`,
  });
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
