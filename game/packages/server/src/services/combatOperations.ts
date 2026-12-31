/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { flyDescent, landingRights, reviewDescent, scheduleDescent } from './combatDescent.js';
import { lockSovereigns } from './diplomacyCore.js';
import { guards } from '../messages/catalogue.js';
import { notices, type Notice } from '../messages/catalogue.js';
import { burnFreight } from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { observe } from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1/§3/§5 | docs/DESIGN_GUIDE.md §6/§9.2/§10.3 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, MIN_CREW, type DescentPlan, canBoardTarget, combatDistance, type CombatOrder, type HullSize,
} from '@atg/shared';
import type pg from 'pg';
import { surfaceStrike } from '../sim/debrisHit.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { rebaseShipDrain, survivalOverdue } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { localTruce } from './groundTruce.js';
import { declareHostility, isPlanetAlly } from './diplomacyAccess.js';
import { separateHull } from './combatDamage.js';
import { lockDiplomaticGround, type DiplomaticGround } from './diplomaticGround.js';
import { lockFleets, lockGround } from './hullLocks.js';
import { visibleShipOwner } from './combatIntel.js';
import { fighters, hullRows, READY_STATES, type Fighter } from './combatHulls.js';
import {
  combatMs, gameHoursMs, groundGuard, isUnderSiege, shieldCovers, shieldsFor, voidShield,
} from './combatRules.js';
import { hasMilitaryAuthority } from './combatIndustry.js';
import { reportCombat } from './combatReports.js';
import { conquer } from './combatPlunder.js';

type Hold = pg.QueryResultRow;
type Operation = Extract<CombatOrder, { action: 'board' | 'occupy' | 'cancel' }>;

export function actorReason(ship: Fighter | undefined, ownerId: string, hold?: Hold, partyAt?: number): Notice | null {
  if (!ship || ship.row.owner_id !== ownerId || ship.row.hull_category !== 'combat') {
    return guards.actorHull;
  }
  if (partyAt !== undefined && (ship.hp <= 0 || survivalOverdue(ship.row,partyAt)))
    return guards.groundCorridor;
  if (ship.row.engagement_id || ship.row.installing_item || ship.fit.anchored || ship.row.follow_ship_id ||
      (ship.occupied && (!hold || ship.row.operation_id !== hold.id))) return guards.alreadyEngaged;
  if (ship.fit.fuel <= 0 || ship.fit.crew < MIN_CREW[ship.row.hull_size as HullSize]) {
    return guards.vacantCrew;
  }
  if (hold?.kind === 'occupy') {
    if (ship.row.status !== 'docked' || ship.row.docked_body_id !== hold.body_id) return guards.interruptedLanding;
  } else if (!READY_STATES.includes(ship.row.status)) return guards.overTarget;
  return null;
}

function boardReason(actor: Fighter, target: Fighter | undefined): Notice | null {
  if (!target || target.protected || target.row.owner_id === actor.row.owner_id) return guards.noTarget;
  if (!['idle','hovering','stranded','docked'].includes(target.row.status)
      || target.row.engagement_id || target.row.operation_id || target.row.installing_item
      || target.row.leader?.status === 'transit') return guards.cannotSeize;
  if (combatDistance(actor.position, target.position) > COMBAT.boardingPc) {
    return guards.boardingRange(COMBAT.boardingPc);
  }
  if (!canBoardTarget(target.fit)) {
    return guards.protectedShip;
  }
  return null;
}

/** Reads the orbit without holding it: the lock of the world already orders the
 * landings, the takeoffs and the end of the hold (DAT §14.134). */
export async function defenseReason(c: pg.PoolClient, world: Hold, ownerId: string, nowMs: number) {
  const { rows } = await c.query(
    `SELECT 1 FROM ground_units WHERE body_id=$1 AND status IN ('installed','returning')
         AND powered LIMIT 1`, [world.id],
  );
  if (rows.length) return guards.strongGarrison;
  return orbitReason(c, world, ownerId, nowMs);
}

export async function orbitReason(c: pg.PoolClient, world: Hold, ownerId: string, nowMs: number) {
  const orbital = await hullRows(c,
    `s.hull_category='combat' AND s.status IN ('idle','hovering') AND s.owner_id<>$1
       AND leader.status IS DISTINCT FROM 'transit'
       AND (s.hover_body_id=$2 OR (s.x-$3)^2+(s.y-$4)^2 <= $5::float8^2)`,
    [ownerId, world.id, world.x, world.y, COMBAT.bandPc],
  );
  for (const defender of await fighters(c, orbital, nowMs)) {
    if (defender.stats.canFire && (defender.row.owner_id === world.owner_id
        || await isPlanetAlly(c, world.id, defender.row.owner_id))) {
      return guards.defenderInOrbit;
    }
  }
  return null;
}

async function occupationReason(c: pg.PoolClient, actor: Fighter, world: Hold, nowMs: number, started?: Date) {
  if (actor.row.hull_size !== 'm') return guards.needsMedium;
  if (!world.owner_id || world.owner_id === actor.row.owner_id) return guards.foreignColony;
  if (actor.row.status === 'hovering' && actor.row.hover_body_id !== world.id) return guards.directlyAbove;
  if (!['hovering','docked'].includes(actor.row.status)) return guards.directlyAbove;
  if (await isUnderSiege(c, world.id)) return guards.activeSiege;
  const reason = await groundGuard(c, world.id, nowMs, true);
  if (reason) return reason;
  if (shieldCovers((await shieldsFor(c, [world.owner_id])).get(world.owner_id),
      { x: world.x, y: world.y }, nowMs)) return guards.protectedColony;
  if (!(await hasMilitaryAuthority(c, actor.row.owner_id))) {
    return guards.occupyingAuthority;
  }
  await lockSovereigns(c, [actor.row.owner_id, world.owner_id]);
  return landingRights(c, world.id, actor.row.owner_id, started);
}

/** Cancel without relocating a hull that has already left the planet.
 * It remains possible to break an occupation by attacking the occupier. */
async function terminate(c: pg.PoolClient, hold: Hold, nowMs: number, reason: string) {
  const { rowCount } = await c.query('DELETE FROM combat_operations WHERE id=$1', [hold.id]);
  if (!rowCount) return;
  if (hold.kind === 'occupy') {
    const { rows } = await c.query(
      `UPDATE ships SET status='hovering',docked_body_id=NULL,docked_at=NULL,hover_body_id=$3
          WHERE id=$1 AND owner_id=$2 AND status='docked' AND docked_body_id=$3 RETURNING *`,
      [hold.actor_id, hold.owner_id, hold.body_id],
    );
    if (rows[0]) {
      await surfaceStrike(c, rows[0], 'takeoff', nowMs);
      await rebaseShipDrain(c, rows[0], nowMs, 'tank');
    }
    await recomputePlanetRates(c, hold.body_id, nowMs);
  }
  await reportCombat(c, [hold.owner_id, hold.defender_id], {
    incident: hold.id, when: nowMs, kind: 'cancel',
    title: hold.kind === 'board' ? 'Boarding interrupted' : 'Occupation interrupted', detail: reason,
  });
}

/** An interruption is permanent even when a new escort takes off again
 * before the scheduled title transfer. Invoked at the defense edge. */
export async function contestOccupation(c: pg.PoolClient, bodyId: string, nowMs: number) {
  const { rows } = await c.query(
    `SELECT o.*,b.x,b.y,b.owner_id AS current_owner FROM combat_operations o JOIN bodies b ON b.id=o.body_id
       WHERE o.body_id=$1 AND o.kind='occupy' FOR UPDATE OF o`, [bodyId],
  );
  const hold = rows[0];
  if (!hold) return;
  const { rows: [ground] } = await c.query(
    'SELECT phase FROM ground_operations WHERE id=$1 AND ended_at IS NULL', [hold.id]);
  if (ground) {
    // Surface guns take their turns against the Civil. An orbital interruption
    // before touchdown is permanent, even if the escort leaves again.
    if (ground.phase === 'descent' && await orbitReason(c,
      { id: bodyId, x: hold.x, y: hold.y, owner_id:hold.current_owner }, hold.owner_id, nowMs))
      await c.query('UPDATE combat_operations SET interrupted=true WHERE id=$1', [hold.id]);
    return;
  }
  const why = hold.interrupted || hold.current_owner !== hold.defender_id
    ? 'The site changed hands.' : await defenseReason(c,
        { id: bodyId, x: hold.x, y: hold.y, owner_id: hold.current_owner }, hold.owner_id, nowMs);
  if (why) await terminate(c, hold, nowMs, typeof why === 'string' ? why : why.en);
}

async function clearInterrupted(
  c: pg.PoolClient, actorId: string, targetId: string | null, bodyId: string | null, nowMs: number,
) {
  const { rows } = await c.query(
    `SELECT * FROM combat_operations o WHERE interrupted AND (actor_id=$1 OR target_id=$2 OR body_id=$3)
         AND NOT EXISTS (SELECT FROM ground_operations g WHERE g.id=o.id)
       ORDER BY id FOR UPDATE`, [actorId, targetId, bodyId],
  );
  for (const hold of rows) await terminate(c, hold, nowMs, 'The previous hold was interrupted.');
}

async function holdHulls(c: pg.PoolClient, predicate: string, values: unknown[]) {
  const { rows } = await c.query<{ id: string }>(
    `SELECT unnest(ARRAY[actor_id,target_id]) AS id FROM combat_operations WHERE ${predicate}`, values);
  return rows.map((row) => row.id);
}

/** A party order includes the Civil and any interrupted holds in this
 * same sorted set, before reading either ship or clearing an older hold. */
export async function lockOperation(c: pg.PoolClient, playerId: string, order: Operation, carrier?: string) {
  if (order.action === 'cancel') {
    await lockGround(c, { port: true, hulls: () => holdHulls(c, 'id=$1 AND owner_id=$2', [order.operationId, playerId]) });
    return;
  }
  const targetId = order.action === 'board' ? order.targetId : null;
  const bodyId = order.action === 'occupy' ? order.bodyId : null;
  const side = order.action === 'board' ? { actor: playerId, targetId: order.targetId } : { actor: playerId, bodyId: order.bodyId };
  return lockDiplomaticGround(c, side, {
    port: true, fleet: !!carrier,
    hulls: async () => [order.shipId, ...carrier ? [carrier] : [], ...targetId ? [targetId] : [],
      ...await holdHulls(c, 'interrupted AND (actor_id=$1 OR target_id=$2 OR body_id=$3)',
        [order.shipId, targetId, bodyId])],
    ports: bodyId ? [bodyId] : [],
  });
}

export async function operationOrder(
  c: pg.PoolClient, playerId: string, order: Operation, nowMs: number, withParty?: DiplomaticGround,
) {
  const ground = withParty ?? await lockOperation(c, playerId, order);
  if (order.action === 'cancel') {
    const { rows } = await c.query(
      'SELECT * FROM combat_operations WHERE id=$1 AND owner_id=$2 FOR UPDATE', [order.operationId, playerId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.noActiveOperationUnderCommand);
    if ((await c.query('SELECT FROM ground_operations WHERE id=$1', [order.operationId])).rowCount)
      throw new CommandError('not_available', guards.groundMissing);
    await terminate(c, rows[0], nowMs, 'The commander withdrew the order.');
    return;
  }
  let defender: string;
  let destination: string;
  const targetId = order.action === 'board' ? order.targetId : null;
  const bodyId = order.action === 'occupy' ? order.bodyId : null;
  const hours = targetId ? COMBAT.boardingHours : COMBAT.occupationHours;
  const ids = targetId ? [order.shipId, targetId] : [order.shipId];
  const fleet = await fighters(c, await hullRows(c, 's.id=ANY($1::uuid[])', [ids], true), nowMs);
  const actor = fleet.find((ship) => ship.id === order.shipId);
  const unavailable = actorReason(actor, playerId, undefined, withParty ? nowMs : undefined);
  if (!actor || unavailable) throw new CommandError('not_available', unavailable ?? guards.inaccessibleShip);
  if (targetId) {
    const owner = await visibleShipOwner(c, playerId, targetId, nowMs);
    if (!owner) throw new CommandError('not_found', notices.noVisibleContact);
    if ((await localTruce(c,nowMs,fleet))(playerId,owner)) throw new CommandError('not_available',guards.noTarget);
    const target = fleet.find((ship) => ship.id === targetId);
    const reason = boardReason(actor, target);
    if (!target || reason) throw new CommandError('not_available', reason ?? guards.noTarget);
    defender = owner;
    destination = target.name;
  } else {
    if (!bodyId || actor.row.status !== 'hovering' || actor.row.hover_body_id !== bodyId) {
      throw new CommandError('not_found', notices.hoverDirectlyOverColony);
    }
    const { rows } = await c.query(
      "SELECT id,x,y,name,owner_id FROM bodies WHERE id=$1 AND body_type='planet' FOR UPDATE", [bodyId],
    );
    const world = rows[0];
    if (!world) throw new CommandError('not_found', notices.colonyUnavailable);
    if ((await localTruce(c,nowMs,fleet,bodyId))(playerId,world.owner_id))
      throw new CommandError('not_available',guards.groundTruce);
    const reason = await occupationReason(c, actor, world, nowMs);
    if (reason) throw new CommandError('not_available', reason);
    defender = world.owner_id;
    destination = world.name;
  }
  const descent = bodyId && !withParty && await reviewDescent(c, actor, nowMs);
  await clearInterrupted(c, actor.id, targetId, bodyId, nowMs);
  const { rows: duplicate } = await c.query(
    `SELECT 1 FROM combat_operations WHERE actor_id=$1 OR target_id=$2 OR body_id=$3
     UNION ALL SELECT 1 FROM ground_operations WHERE ended_at IS NULL AND (actor_id=$1 OR body_id=$3)`,
    [actor.id, targetId, bodyId],
  );
  if (duplicate.length) throw new CommandError('not_available', notices.holdAlreadyProgress);
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, defender, nowMs, ground);
  if (bodyId) {
    // Set posture before inserting the hold. A later departure, even one
    // followed by a return, then irrevocably trips combat_break_hold.
    const { rows } = await c.query(
      `UPDATE ships SET status='docked',docked_body_id=$2,docked_at=$3,hover_body_id=NULL,
          auto_trade='[]'::jsonb WHERE id=$1 RETURNING *`, [actor.id, bodyId, new Date(nowMs)],
    );
    await surfaceStrike(c, rows[0], 'landing', nowMs);
    await rebaseShipDrain(c, rows[0], nowMs, 'none');
  }
  const due = nowMs + gameHoursMs(hours);
  const { rows } = await c.query(
    `INSERT INTO combat_operations(kind,actor_id,target_id,body_id,owner_id,defender_id,started_at,due_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [order.action, actor.id, targetId, bodyId, playerId, defender, new Date(nowMs), new Date(due)],
  );
  const id = rows[0].id;
  if (descent) await scheduleDescent(c, id, nowMs, descent);
  await enqueue(c, 'combat_operation', new Date(due), { id });
  await observe(c,'piracy','start:'+id,nowMs,{kind:'order',action:order.action,ship:actor.id,owner:playerId,operation:id,world:bodyId})
  if (withParty) return id as string;
  await reportCombat(c, [playerId, defender], {
    incident: id, when: nowMs, kind: order.action,
    title: `${targetId ? 'Boarding' : 'Force landing'} · ${destination}`,
    detail: `${actor.name} must maintain control for ${hours} game hours.`,
  });
}

async function boardShip(c: pg.PoolClient, hold: Hold, target: Fighter, nowMs: number) {
  await burnFreight(c, target.id, nowMs);
  await separateHull(c, target.row, target.position, nowMs);
  const { rows } = await c.query(
    `UPDATE ships SET owner_id=$2,auto_trade='[]'::jsonb,flee_armed=true
       WHERE id=$1 AND owner_id=$3 RETURNING *`, [target.id, hold.owner_id, hold.defender_id],
  );
  if (!rows[0]) throw new CommandError('not_available', notices.ownershipChanged);
  await observe(c,'piracy','award:'+hold.id,nowMs,{kind:'capture',operation:hold.id,ship:hold.actor_id,owner:hold.owner_id,
    collected:target.row.cargo??{},items:(target.row.item_cargo??[]).length,unit:target.row.hull_category})
  await c.query("UPDATE npcs SET owner_id=$2 WHERE bound_host_type='ship' AND bound_host_id=$1",
    [target.id, hold.owner_id]);
  await c.query(
    "UPDATE manual_offers SET status='cancelled',resolved_at=$2 WHERE ship_id=$1 AND status='open'",
    [target.id, new Date(nowMs)],
  );
  const ship = rows[0];
  if (['hovering','idle'].includes(ship.status)) await rebaseShipDrain(c, ship, nowMs, 'tank');
  const bodyId = ship.docked_body_id ?? ship.hover_body_id;
  if (bodyId) await recomputePlanetRates(c, bodyId, nowMs);
  await reportCombat(c, [hold.owner_id, hold.defender_id], {
    incident: hold.id, when: nowMs, kind: 'board', title: `Ship seized · ${target.name}`,
    detail: 'The hull, damage, crew, installed fit and cargo changed hands together.',
  });
}

export async function onOperation(c: pg.PoolClient, event: GameEvent) {
  const landing = event.payload.landing;
  const id = landing ?? event.payload.id;
  // Discover without locking the operation ahead of the port and fleet.
  // A party's original deadline is only a checkpoint. Only its ground
  // clock can merge the rolls or award the world.
  const { rows: [site] } = await c.query(
    `SELECT body_id FROM combat_operations o WHERE id=$1
      AND NOT EXISTS (SELECT FROM ground_operations g WHERE g.id=o.id)`, [id]);
  if (!site) return;
  await lockFleets(c, async () => {
    const ids = await holdHulls(c, 'id=$1', [id]);
    if (!site.body_id || landing) return ids;
    // At settlement the reserves change hands too, not just the port's live ships.
    const { rows } = await c.query<{id:string}>(
      'SELECT id FROM ships WHERE docked_body_id=$1', [site.body_id]);
    return [...ids, ...rows.map(row => row.id)];
  }, [site.body_id]);
  const { rows: [hold] } = await c.query('SELECT * FROM combat_operations WHERE id=$1 FOR UPDATE', [id]);
  const nowMs = event.dueAt.getTime();
  if (!hold) return;
  if (landing) {
    const receipt = await c.query('SELECT 1 FROM events WHERE id=$1 AND processed_at IS NULL', [event.id]);
    if (!receipt.rowCount || hold.kind !== 'occupy' || nowMs >= combatMs(hold.due_at)) return;
  } else if (combatMs(hold.due_at) !== nowMs) return;
  const ids = [hold.actor_id, hold.target_id].filter(Boolean);
  if (hold.interrupted) return terminate(c, hold, nowMs, 'The hold was interrupted.');
  const fleet = await fighters(c, await hullRows(c, 's.id=ANY($1::uuid[])', [ids], true), nowMs);
  const actor = fleet.find((s) => s.id === hold.actor_id);
  const invalid = actorReason(actor, hold.owner_id, hold);
  if (invalid || !actor) return terminate(c, hold, nowMs, invalid?.en ?? 'The attacking hull was lost.');
  const target = fleet.find((s) => s.id === hold.target_id);
  let name = '';
  if (hold.kind === 'board') {
    if ((await localTruce(c,nowMs,fleet))(hold.owner_id,hold.defender_id))
      return terminate(c,hold,nowMs,'The hold was interrupted.');
    const reason = boardReason(actor, target);
    if (reason || !target || target.row.owner_id !== hold.defender_id) {
      return terminate(c, hold, nowMs, reason?.en ?? 'Ownership changed.');
    }
  } else {
    const { rows: worlds } = await c.query(
      `SELECT b.id,b.x,b.y,b.name,b.owner_id FROM bodies b JOIN players p ON p.id=b.owner_id
         WHERE b.id=$1 AND b.owner_id=$2 AND b.body_type='planet' FOR UPDATE OF b`,
      [hold.body_id, hold.defender_id],
    );
    const world = worlds[0];
    if (!world) return terminate(c, hold, nowMs, 'Ownership changed.');
    const reason = await occupationReason(c, actor, world, nowMs, hold.started_at)
      ?? (landing ? await orbitReason(c, world, hold.owner_id, nowMs)
        : await defenseReason(c, world, hold.owner_id, nowMs));
    if (reason) return terminate(c, hold, nowMs, reason.en);
    if (landing) {
      const failed = await flyDescent(c, hold, actor, world, nowMs, Number(event.payload.step),
        event.payload.plan as DescentPlan, event.payload.fired as Record<string,number>);
      if (failed) await terminate(c, hold, nowMs, failed.en);
      return;
    }
    name = world.name;
  }
  await c.query('SAVEPOINT settle_occupation');
  try {
    await c.query('DELETE FROM combat_operations WHERE id=$1', [hold.id]);
    if (target) await boardShip(c, hold, target, nowMs);
    else await conquer(c, hold, name, nowMs);
    await c.query('RELEASE SAVEPOINT settle_occupation');
  } catch (error) {
    await c.query('ROLLBACK TO SAVEPOINT settle_occupation');
    await c.query('RELEASE SAVEPOINT settle_occupation');
    if (!(error instanceof CommandError)) throw error;
    await terminate(c, hold, nowMs, error.message);
  }
}
