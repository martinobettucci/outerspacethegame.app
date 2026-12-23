/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import {leaveProgramme} from './flightCustody.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§5 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, combatDistance, groundFire, type CombatMode, type CombatOrder, type CombatSide,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue } from '../sim/events.js';
import { CommandError, unlockNode } from './planets.js';
import { declareHostility, isPlanetAlly, isPlayerAlly, mayInstallAlly } from './diplomacyAccess.js';
import { hasContact } from './diplomacyCore.js';
import { atmosphericState, exposed, fighters, hullRows, inReach, readyForOrder, type Fighter } from './combatHulls.js';
import { visibleBuilding, visibleShipOwner } from './combatIntel.js';
import {
  combatTransaction, gameHoursMs, groundRestriction, isSanctuary, shieldCovers,
  shieldsFor, voidShield,
} from './combatRules.js';
import { reportCombat } from './combatReports.js';
import { changeUnit, groundPolicy } from './combatGround.js';
import { moveUnitFreight } from './combatStorage.js';
import { orderUnit } from './combatIndustry.js';

export function roundMs() {
  return gameHoursMs(COMBAT.roundSeconds / 3600);
}

export async function scheduleRound(
  c: pg.PoolClient, id: string, round: number, when: number,
) {
  await enqueue(c, 'combat_round', new Date(when), { id, round });
}

async function newEngagement(
  c: pg.PoolClient, attacker: string, defender: string, mode: CombatMode,
  nowMs: number, bodyId?: string, focusBuilding?: string,
) {
  if (attacker === defender) throw new CommandError('forbidden', 'Friendly fire order refused.');
  const when = nowMs + roundMs();
  const { rows } = await c.query(
    `INSERT INTO combat_engagements(initiator_id,defender_id,mode,body_id,focus_building_id,started_at,next_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [attacker, defender, mode, bodyId ?? null, focusBuilding ?? null, new Date(nowMs), new Date(when)],
  );
  const engagement = rows[0]!;
  await scheduleRound(c, engagement.id, 1, when);
  return engagement;
}

async function join(
  c: pg.PoolClient, engagement: pg.QueryResultRow, side: CombatSide, member: Fighter, focusId?: string,
) {
  if (member.row.engagement_id) {
    if (member.row.engagement_id !== engagement.id || member.row.side !== side) {
      throw new CommandError('not_available', 'That hull is already engaged elsewhere.');
    }
    if (focusId) {
      await c.query('UPDATE combat_participants SET focus_ship_id=$2 WHERE ship_id=$1', [member.id, focusId]);
    }
    return;
  }
  await c.query(
    `INSERT INTO combat_participants(ship_id,engagement_id,side,joined_round,focus_ship_id)
       VALUES ($1,$2,$3,$4,$5)`, [member.id, engagement.id, side, engagement.round_no, focusId ?? null],
  );
}

async function attackGroup(
  c: pg.PoolClient, playerId: string, shipIds: string[], nowMs: number, targetId?: string,
) {
  const ids = [...new Set(shipIds)];
  const rows = await hullRows(c, 's.id=ANY($1::uuid[])', [targetId ? [...ids, targetId] : ids], true);
  const ships = await fighters(c, rows, nowMs);
  const team = ships.filter((s) => ids.includes(s.id) && s.row.owner_id === playerId);
  if (!ids.length || team.length !== ids.length) {
    throw new CommandError('not_found', 'Select your own ships from the fleet.');
  }
  for (const ship of team) {
    if (!readyForOrder(ship)) {
      throw new CommandError('not_available', `${ship.name} needs a free combat hull in orbit, fuel and a full crew.`);
    }
  }
  return { team, target: ships.find((s) => s.id === targetId) };
}

async function observers(
  c: pg.PoolClient, engagement: pg.QueryResultRow, team: Fighter[], nowMs: number, target?: Fighter,
) {
  const focus = team[0]!;
  const bound = Math.max(...team.map((s) => combatDistance(s.position, focus.position))) + 6;
  const rows = await hullRows(c,
    `s.hull_category='combat' AND s.status IN ('idle','hovering') AND s.owner_id IS NOT NULL
       AND s.combat_retaliate AND s.combat_posture <> 'hold' AND part.ship_id IS NULL
       AND (s.follow_ship_id IS NOT NULL OR (s.x-$1)^2+(s.y-$2)^2 <= $3::float8^2)
       AND (s.combat_posture='escort' OR (s.owner_id=$4 AND s.hover_body_id=$5))`,
    [focus.position.x, focus.position.y, bound, engagement.defender_id, engagement.body_id], true,
  );
  const owners = new Set<string>();
  for (const escort of await fighters(c, rows, nowMs)) {
    const threat = team.find((s) => inReach(escort, s.position));
    const inFormation=escort.row.status==='hovering' && escort.row.leader?.status==='transit'
      && escort.row.combat_posture==='escort' && escort.stats.canFire && escort.hp>0;
    if (!threat || !(readyForOrder(escort)||inFormation) || escort.row.owner_id === engagement.initiator_id) continue;
    const allied = escort.row.owner_id === engagement.defender_id ||
      (target ? await isPlayerAlly(c, target.row.owner_id, escort.row.owner_id)
        : await isPlanetAlly(c, engagement.body_id, escort.row.owner_id));
    if (!allied || (escort.protected && escort.row.owner_id !== engagement.defender_id)) continue;
    await join(c, engagement, 'defense', escort, threat.id);
    owners.add(escort.row.owner_id);
  }
  return owners;
}

export async function identifies(
  c: pg.PoolClient, a: string, b: string, bodyId?: string | null,
) {
  return a === b || await hasContact(c, a, b) || await isPlayerAlly(c, a, b)
    || (!!bodyId && await isPlanetAlly(c, bodyId, b));
}

/** The manual path and the crossing evaluator use the same validated
 * command. Repeating the order can retarget but cannot reset a clock. */
export async function engageShip(
  c: pg.PoolClient, playerId: string, shipIds: string[], targetId: string, nowMs: number,
  automatic = false,
) {
  const ownerId = await visibleShipOwner(c, playerId, targetId, nowMs);
  if (!ownerId) throw new CommandError('not_found', 'No visible hostile contact there.');
  const { team, target } = await attackGroup(c, playerId, shipIds, nowMs, targetId);
  if (!target || target.row.owner_id !== ownerId || !exposed(target.row)) {
    throw new CommandError('not_found', 'This contact has moved.');
  }
  if (target.protected) throw new CommandError('forbidden', 'The target is under protection.');
  if (team.some((s) => !inReach(s, target.position))) {
    throw new CommandError('not_available', 'Move every selected attacker within weapons range.');
  }
  if (automatic) {
    const attacker = team[0]!.row;
    if (attacker.engagement_id || !['unknown','all'].includes(attacker.combat_posture)
        || (attacker.combat_posture === 'unknown' &&
          await identifies(c, playerId, ownerId, attacker.hover_body_id))) return;
  }
  let engagement;
  if (target.row.engagement_id) {
    const { rows } = await c.query(
      'SELECT * FROM combat_engagements WHERE id=$1 FOR UPDATE', [target.row.engagement_id],
    );
    engagement = rows[0];
    if (!engagement || engagement.mode !== 'duel' || target.row.side !== 'defense'
        || (engagement.initiator_id !== playerId && !(await isPlayerAlly(c, engagement.initiator_id, playerId)))) {
      throw new CommandError('not_available', 'This ship is in another battle.');
    }
  } else {
    engagement = await newEngagement(c, playerId, ownerId, 'duel', nowMs);
    await join(c, engagement, 'defense', target, team[0]!.id);
  }
  for (const ship of team) {
    await join(c,engagement,'attack',ship,target.id);
    await c.query('UPDATE combat_participants SET automatic_order=$2 WHERE ship_id=$1',[ship.id,automatic]);
  }
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, ownerId, nowMs);
  const defenders = await observers(c, engagement, team, nowMs, target);
  await reportCombat(c, [playerId, ownerId, ...defenders], {
    incident: engagement.id, when: nowMs, kind: 'contact',
    title: `Intercept · ${target.name}`,
    detail: `${team.map((s) => s.name).join(', ')} opened fire at ${combatDistance(team[0]!.position, target.position).toFixed(2)} pc.`,
  });
}

async function groundCombat(
  c: pg.PoolClient, bodyId: string, attacker: string, owner: string, mode: 'raid' | 'screen',
  nowMs: number, buildingId?: string,
) {
  const { rows } = await c.query(
    'SELECT * FROM combat_engagements WHERE body_id=$1 ORDER BY id LIMIT 1 FOR UPDATE', [bodyId],
  );
  if (!rows.length) return newEngagement(c, attacker, owner, mode, nowMs, bodyId, buildingId);
  const existing = rows[0]!;
  if (existing.mode !== mode || existing.initiator_id !== attacker || existing.defender_id !== owner) {
    throw new CommandError('not_available', 'A different siege is already in progress.');
  }
  if (buildingId) {
    await c.query('UPDATE combat_engagements SET focus_building_id=$2 WHERE id=$1', [existing.id, buildingId]);
  }
  return existing;
}

export async function raidWorld(
  c: pg.PoolClient, playerId: string, shipIds: string[], bodyId: string, nowMs: number, buildingId?: string,
) {
  const { rows } = await c.query(
    `SELECT b.id,b.x,b.y,b.owner_id,b.name FROM bodies b
       WHERE b.id=$1 AND b.body_type='planet' AND b.owner_id<>$2
         AND EXISTS (SELECT 1 FROM ships s WHERE s.owner_id=$2 AND s.hover_body_id=b.id AND s.status='hovering')
       FOR UPDATE`, [bodyId, playerId],
  );
  const world = rows[0];
  if (!world) throw new CommandError('not_found', 'Hover over a foreign colony to issue this order.');
  const { team } = await attackGroup(c, playerId, shipIds, nowMs);
  if (team.some((s) => s.row.status !== 'hovering' || s.row.hover_body_id !== bodyId || !inReach(s, world))) {
    throw new CommandError('not_available', 'The whole strike group must hover over this world.');
  }
  const reason = await groundRestriction(c, bodyId, nowMs, false);
  if (reason) throw new CommandError('forbidden', reason);
  if (shieldCovers((await shieldsFor(c, [world.owner_id])).get(world.owner_id), world, nowMs)) {
    throw new CommandError('forbidden', 'This colony is under account protection.');
  }
  if (buildingId && !(await visibleBuilding(c, playerId, bodyId, buildingId, nowMs))) {
    throw new CommandError('not_found', 'A building focus requires a current strategic sighting.');
  }
  const { rows: targets } = await c.query(
    `SELECT EXISTS (SELECT 1 FROM ground_units WHERE body_id=$1
            AND status IN ('installed','returning') AND powered) AS screen,
       (SELECT id FROM buildings WHERE body_id=$1 ORDER BY tile_index,id LIMIT 1) AS structure`, [bodyId],
  );
  // An order to clear the screen ends when it falls. A bombardment names
  // one building, even for a blind strike, never the whole colony.
  const objective = buildingId ?? (targets[0].screen ? undefined : targets[0].structure);
  if (!targets[0].screen && !objective) {
    throw new CommandError('not_available', 'No exposed building or powered defense remains.');
  }
  const engagement = await groundCombat(c, bodyId, playerId, world.owner_id, 'raid', nowMs, objective);
  for (const ship of team) await join(c, engagement, 'attack', ship);
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, world.owner_id, nowMs);
  const defenders = await observers(c, engagement, team, nowMs);
  await reportCombat(c, [playerId, world.owner_id, ...defenders], {
    incident: engagement.id, when: nowMs, kind: 'contact', title: `Siege · ${world.name}`,
    detail: `${team.map((s) => s.name).join(', ')} committed to ground fire.`,
  });
}

export async function fireFromGround(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string, targetId: string,
  nowMs: number, automatic = false,
) {
  const { rows } = await c.query(
    `SELECT u.*,b.owner_id AS host,b.name,b.x,b.y FROM ground_units u JOIN bodies b ON b.id=u.body_id
       WHERE u.body_id=$1 AND u.id=$2 AND u.owner_id=$3 AND u.status='installed' AND u.powered
       FOR UPDATE OF b,u`, [bodyId, unitId, playerId],
  );
  const unit = rows[0];
  if (!unit?.host || (unit.host !== playerId && !(await mayInstallAlly(c, bodyId, playerId)))) {
    throw new CommandError('not_available', 'Choose a powered unit that you command here.');
  }
  if (await isSanctuary(c, bodyId)) throw new CommandError('forbidden', 'Sanctuary forbids ground hostilities.');
  const ownerId = await visibleShipOwner(c, automatic ? unit.host : playerId, targetId, nowMs);
  if (!ownerId || ownerId === playerId || ownerId === unit.host) {
    throw new CommandError('not_found', 'Choose a visiting contact.');
  }
  if (automatic && (!['all','unknown'].includes(unit.posture)
      || (unit.posture === 'unknown' && await identifies(c, playerId, ownerId, bodyId)))) return;
  const [target] = await fighters(c, await hullRows(c, 's.id=$1', [targetId], true), nowMs);
  if (!target || target.row.owner_id !== ownerId || target.protected) {
    throw new CommandError('forbidden', 'Contact protected or unavailable.');
  }
  const state = atmosphericState(target.row, bodyId);
  if (!groundFire(unit.unit_key, unit.level, state, combatDistance(unit, target.position))) {
    throw new CommandError('not_available', 'This weapon cannot reach that visitor in its present position.');
  }
  const engagement = await groundCombat(c, bodyId, playerId, ownerId, 'screen', nowMs);
  await join(c, engagement, 'defense', target);
  if(!automatic){
    await c.query(`
      INSERT INTO combat_screen_orders(engagement_id,unit_id,target_id) VALUES ($1,$2,$3)
      ON CONFLICT(engagement_id,unit_id) DO UPDATE SET target_id=excluded.target_id`,
      [engagement.id,unitId,targetId]);
  }
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, ownerId, nowMs);
  await reportCombat(c, [playerId, unit.host, ownerId], {
    incident: engagement.id, when: nowMs, kind: 'contact', title: `Ground fire · ${unit.name}`,
    detail: `${unit.unit_key.replaceAll('_', ' ')} opened fire on ${target.name}.`,
  });
}

export async function changePolicy(
  c: pg.PoolClient, playerId: string, order: Extract<CombatOrder, { action: 'policy' }>, nowMs: number,
) {
  const [ship] = await hullRows(c, 's.id=$1 AND s.owner_id=$2', [order.shipId, playerId], true);
  if (!ship || ship.hull_category === 'personal' || ship.status === 'warehoused') {
    throw new CommandError('not_found', 'An active hull is required.');
  }
  const combat = ship.hull_category === 'combat';
  await c.query(
    `UPDATE ships SET combat_posture=$2,combat_priority=$3,combat_retaliate=$4,combat_evade=$5 WHERE id=$1`,
    [order.shipId, combat ? order.posture : 'hold', order.priority, combat && order.retaliate, order.evade],
  );
  if (combat && !ship.engagement_id && ['unknown','all'].includes(order.posture)) {
    const { contactAtRest } = await import('./combatWatch.js');
    await contactAtRest(c, ship.id, nowMs);
  }
}

async function retreat(c: pg.PoolClient, playerId: string, shipId: string, nowMs: number) {
  const [ship] = await fighters(c,
    await hullRows(c, 's.id=$1 AND s.owner_id=$2', [shipId, playerId], true), nowMs);
  if (!ship || !ship.row.engagement_id) throw new CommandError('not_available', 'This ship is not engaged.');
  if (ship.row.mode !== 'duel') throw new CommandError('not_available', 'Structures hold the engagement until firing ends.');
  if (!ship.mobile) throw new CommandError('not_available', 'This ship has no available propulsion.');
  await c.query('UPDATE combat_participants SET retreat=true WHERE ship_id=$1', [shipId]);
}

export async function combatCommand(
  pool: pg.Pool, playerId: string, order: CombatOrder, nowMs = Date.now(),
): Promise<void> {
  if (order.action === 'unit_unlock') return unlockNode(pool, playerId, order.bodyId, `unit_${order.key}`, nowMs);
  await combatTransaction(pool, async (c) => {
    switch (order.action) {
      case 'policy':
        await changePolicy(c, playerId, order, nowMs);
        return leaveProgramme(c, order.shipId);
      case 'attack': return engageShip(c, playerId, order.shipIds, order.targetId, nowMs);
      case 'raid': return raidWorld(c, playerId, order.shipIds, order.bodyId, nowMs, order.buildingId);
      case 'retreat': return retreat(c, playerId, order.shipId, nowMs);
      case 'unit_build': return orderUnit(c, playerId, order.bodyId, order.districtId, order.key, order.level, nowMs);
      case 'unit_change': return changeUnit(c, playerId, order.bodyId, order.unitId, order.direction, nowMs);
      case 'unit_policy': return groundPolicy(c, playerId, order.bodyId, order.unitId, order.posture, order.priority, nowMs);
      case 'unit_transfer': return moveUnitFreight(c, playerId, order.bodyId, order.unitId, order.shipId, order.direction);
      case 'unit_fire': return fireFromGround(c, playerId, order.bodyId, order.unitId, order.targetId, nowMs);
      case 'board':
      case 'occupy':
      case 'cancel': {
        const { operationOrder } = await import('./combatOperations.js');
        return operationOrder(c, playerId, order, nowMs);
      }
    }
  });
}
