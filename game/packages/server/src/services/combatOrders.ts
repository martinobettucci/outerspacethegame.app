/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import { gameNow } from '../sim/devClock.js';
import {lockedStrike,requestWingRetreat} from './wingOrders.js';
import { guards, notices } from '../messages/catalogue.js';
import { localTruce } from './groundTruce.js';
import {leaveProgramme} from './flightCustody.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§5 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import {
  COMBAT, type FleetRevision, fleetRotation, tacticBlock, combatDistance, groundFire, type CombatMode, type CombatOrder, type CombatSide,
  term, ammunition, shotCost,
} from '@atg/shared';
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
import { ammoStore } from './garrisonAmmo.js';
import type pg from 'pg';
import { enqueue } from '../sim/events.js';
import { CommandError, unlockNode } from './planets.js';
import { declareHostility, isPlanetAlly, isPlayerAlly, mayInstallAlly } from './diplomacyAccess.js';
import { hasContact } from './diplomacyCore.js';
import { atmosphericState, exposed, fighters, hullRows, inReach, readyForOrder, type Fighter } from './combatHulls.js';
import { visibleBuilding, visibleShipOwner } from './combatIntel.js';
import {
  combatTransaction, combatMs, type CombatClock, type CombatReader, gameHoursMs, groundGuard, isSanctuary, shieldCovers,
  shieldsFor, voidShield,
} from './combatRules.js';
import { reportCombat } from './combatReports.js';
import { lockGround } from './hullLocks.js';
import { lockDiplomaticGround } from './diplomaticGround.js';
import { battleHulls, lockStrike, screenOf, type LockedStrike } from './strikeGround.js';
import { changeUnit, groundPolicy } from './combatGround.js';
import { moveUnitFreight } from './combatStorage.js';
import { witness } from './fleetRadar.js';
import { station } from './fleetTactics.js';
import { orderUnit } from './combatIndustry.js';

export function roundMs() {
  return gameHoursMs(COMBAT.roundSeconds / 3600);
}

export async function scheduleRound(
  c: pg.PoolClient, id: string, round: number, when: number,
) {
  await enqueue(c, 'combat_round', new Date(when), { id, round });
}

export async function openBattle(
  c: pg.PoolClient, attacker: string, defender: string, mode: CombatMode,
  nowMs: number, bodyId?: string, focusBuilding?: string,
) {
  if (attacker === defender) throw new CommandError('forbidden', notices.friendlyFireOrderRefused);
  const when = nowMs + roundMs();
  const { rows } = await c.query(
    `INSERT INTO combat_engagements(initiator_id,defender_id,mode,body_id,focus_building_id,started_at,next_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [attacker, defender, mode, bodyId ?? null, focusBuilding ?? null, new Date(nowMs), new Date(when)],
  );
  const engagement = rows[0]!;
  await scheduleRound(c, engagement.id, 1, when);
  return { ...engagement, entryCohort: 0 } as pg.QueryResultRow;
}

export async function join(
  c: pg.PoolClient, engagement: pg.QueryResultRow, side: CombatSide, member: Fighter, focusId?: string,
) {
  if (member.row.engagement_id) {
    if (member.row.engagement_id !== engagement.id || member.row.side !== side) {
      throw new CommandError('not_available', notices.hullAlreadyEngagedElsewhere);
    }
    if (focusId) {
      await c.query('UPDATE combat_participants SET focus_ship_id=$2 WHERE ship_id=$1', [member.id, focusId]);
    }
    return;
  }
  // The engagement is locked by this command. All participants of the
  // same admission share one rank, including observers. The caller passes
  // a fresh row for a later order. Existing members never lose their place.
  if (engagement.entryCohort === undefined) {
    const {rows} = await c.query(
      'SELECT coalesce(max(entry_cohort),0)+1 AS next FROM combat_participants WHERE engagement_id=$1',
      [engagement.id],
    );
    engagement.entryCohort = rows[0].next;
  }
  await c.query(
    `INSERT INTO combat_participants(ship_id,engagement_id,side,joined_round,focus_ship_id,entry_cohort)
       VALUES ($1,$2,$3,$4,$5,$6)`, [member.id, engagement.id, side, engagement.round_no,
       focusId ?? null, engagement.entryCohort],
  );
}

/** Many ships in one statement, with one rank for the whole admission. The
 * caller holds the hulls and has left out those of another battle. */
export async function joinAll(
  c: pg.PoolClient, engagement: pg.QueryResultRow, side: CombatSide, members: Fighter[], focus?: ReadonlyMap<string, string>,
) {
  if (!members.length) return;
  await c.query(
    `INSERT INTO combat_participants(ship_id,engagement_id,side,joined_round,focus_ship_id,entry_cohort)
       SELECT ship,$1,$2,$3,focus,coalesce($4::int,(SELECT coalesce(max(entry_cohort),0)+1 FROM combat_participants WHERE engagement_id=$1))
         FROM unnest($5::uuid[],$6::uuid[]) AS entry(ship,focus)`,
    [engagement.id, side, engagement.round_no, engagement.entryCohort ?? null,
      members.map(s => s.id), members.map(s => focus?.get(s.id) ?? null)],
  );
}

async function attackGroup(
  c: pg.PoolClient, playerId: string, shipIds: string[], nowMs: number, targetId?: string, group?:FleetRevision,
) {
  const ids = [...new Set(shipIds)];
  const rows = group ? await lockedStrike(c,playerId,group,shipIds,targetId)
    : await hullRows(c, '(s.id=ANY($1::uuid[]) AND s.owner_id=$2) OR s.id=$3', [ids, playerId, targetId ?? null], true);
  const ships = await fighters(c, rows, nowMs);
  const team = ships.filter((s) => ids.includes(s.id) && s.row.owner_id === playerId);
  if (!ids.length || team.length !== ids.length) {
    throw new CommandError('not_found', notices.selectOwnShipsFleet);
  }
  for (const ship of team) {
    if (!readyForOrder(ship)) {
      throw new CommandError('not_available', notices.combatCrewMissing(ship.name));
    }
  }
  return { team, target: ships.find((s) => s.id === targetId) };
}

export async function observers(
  c: pg.PoolClient, engagement: pg.QueryResultRow, team: Fighter[], nowMs: number, screen: string[], target?: Fighter,
) {
  const focus = new Map<string, string>(), allies = new Map<string, boolean>();
  const entering: Fighter[] = [];
  // Only the hulls taken with the strike: they are held since the first lock.
  const escorts = await screenOf(c, team, {
    defender: engagement.defender_id, body: engagement.body_id, target,
  }, nowMs, screen);
  const held = await localTruce(c,nowMs,[...team,...escorts.map(e => e.escort)],engagement.body_id);
  for (const { escort, threat } of escorts) {
    const inFormation=escort.row.status==='hovering' && escort.row.leader?.status==='transit'
      && escort.row.combat_posture==='escort' && escort.stats.canFire && escort.hp>0;
    const owner = String(escort.row.owner_id);
    if (!threat || !(readyForOrder(escort)||inFormation) || owner === engagement.initiator_id
      || held(owner,threat.row.owner_id,escort.row,threat.row)) continue;
    if (!allies.has(owner)) allies.set(owner, owner === engagement.defender_id || owner===target?.row.owner_id ||
      (target ? await isPlayerAlly(c, target.row.owner_id, owner)
        : await isPlanetAlly(c, engagement.body_id, owner)));
    if (!allies.get(owner) || (escort.protected && owner !== engagement.defender_id)) continue;
    entering.push(escort);
    focus.set(escort.id, threat.id);
  }
  await joinAll(c, engagement, 'defense', entering, focus);
  return new Set(entering.map(s => String(s.row.owner_id)));
}

export async function identifies(
  c: CombatReader, a: string, b: string, bodyId?: string | null,
) {
  return a === b || await hasContact(c, a, b) || await isPlayerAlly(c, a, b)
    || (!!bodyId && await isPlanetAlly(c, bodyId, b));
}

/** The manual path and the crossing evaluator use the same validated
 * command. Repeating the order can retarget but cannot reset a clock. */
export async function engageShip(
  c: pg.PoolClient, playerId: string, shipIds: string[], targetId: string, nowMs: number,
  automatic = false, group?:FleetRevision, held?: LockedStrike,
) {
  const ownerId = await visibleShipOwner(c, playerId, targetId, nowMs);
  if (!ownerId) throw new CommandError('not_found', notices.noVisibleHostileContact);
  // A concurrent first shot can have created a duel while we waited on
  // a hull. The picture is read before the locks and the changed one refused.
  const seen = await c.query('SELECT engagement_id FROM combat_participants WHERE ship_id=$1',[targetId]);
  const { screen, ground } = held ?? await lockStrike(c, playerId, shipIds, { targetId, group }, nowMs);
  // The row of the battle comes after the hulls, as for every order (DAT §14.134).
  const prior = await c.query(`SELECT e.* FROM combat_engagements e JOIN combat_participants p ON p.engagement_id=e.id
    WHERE p.ship_id=$1 FOR UPDATE OF e`,[targetId]);
  const { team, target } = await attackGroup(c, playerId, shipIds, nowMs, targetId, group);
  const latest = await c.query('SELECT engagement_id FROM combat_participants WHERE ship_id=$1',[targetId]);
  const observed=seen.rows[0]?.engagement_id??null;
  if((latest.rows[0]?.engagement_id??null)!==observed||(target?.row.engagement_id??null)!==observed){
    if(automatic)return;
    throw new CommandError('not_available',notices.contactMoved);
  }
  if (!target || target.row.owner_id !== ownerId || !exposed(target.row)) {
    throw new CommandError('not_found', notices.contactMoved);
  }
  if ((await localTruce(c,nowMs,[...team,target]))(playerId,ownerId)) {
    if (automatic) return;
    throw new CommandError('not_available', guards.noTarget);
  }
  if (target.protected) throw new CommandError('forbidden', notices.targetUnderProtection);
  if (team.some((s) => !inReach(s, target.position))) {
    throw new CommandError('not_available', notices.strikeGroupOutOfRange);
  }
  if (automatic) {
    const attacker = team[0]!.row;
    if (attacker.engagement_id || !['unknown','all'].includes(attacker.combat_posture)
        || (attacker.combat_posture === 'unknown' &&
          await identifies(c, playerId, ownerId, attacker.hover_body_id))) return;
  }
  let engagement;
  if (target.row.engagement_id) {
    engagement = prior.rows[0];
    if (!engagement || engagement.mode !== 'duel' || target.row.side !== 'defense'
        || (engagement.initiator_id !== playerId && !(await isPlayerAlly(c, engagement.initiator_id, playerId)))) {
      throw new CommandError('not_available', notices.shipAnotherBattle);
    }
    if(combatMs(engagement.next_at)<=nowMs){
      if(automatic)return;
      throw new CommandError('not_available',notices.volleyAlreadyClosed);
    }
  } else {
    engagement = await openBattle(c, playerId, ownerId, 'duel', nowMs);
    await join(c, engagement, 'defense', target, team[0]!.id);
  }
  for (const ship of team) {
    await join(c,engagement,'attack',ship,target.id);
    await c.query('UPDATE combat_participants SET automatic_order=$2 WHERE ship_id=$1',[ship.id,automatic]);
  }
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, ownerId, nowMs, ground);
  await witness(c,ownerId,engagement.id,team,target.name,nowMs);
  const defenders = await observers(c, engagement, team, nowMs, screen, target);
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
  if (!rows.length) return openBattle(c, attacker, owner, mode, nowMs, bodyId, buildingId);
  const existing = rows[0]!;
  if (existing.mode !== mode || existing.initiator_id !== attacker || existing.defender_id !== owner) {
    throw new CommandError('not_available', notices.differentSiegeAlreadyProgress);
  }
  if (combatMs(existing.next_at)<=nowMs) throw new CommandError('not_available',notices.volleyAlreadyClosed);
  if (buildingId) {
    await c.query('UPDATE combat_engagements SET focus_building_id=$2 WHERE id=$1', [existing.id, buildingId]);
  }
  return existing;
}

export async function raidWorld(
  c: pg.PoolClient, playerId: string, shipIds: string[], bodyId: string, nowMs: number, buildingId?: string, group?:FleetRevision,
) {
  const { screen, ground } = await lockStrike(c, playerId, shipIds, { bodyId, group }, nowMs);
  const { rows } = await c.query(
    `SELECT b.id,b.x,b.y,b.owner_id,b.name FROM bodies b
       WHERE b.id=$1 AND b.body_type='planet' AND b.owner_id<>$2
         AND EXISTS (SELECT 1 FROM ships s WHERE s.owner_id=$2 AND s.hover_body_id=b.id AND s.status='hovering')
       FOR UPDATE`, [bodyId, playerId],
  );
  const world = rows[0];
  if (!world) throw new CommandError('not_found', notices.hoverOverForeignColonyIssue);
  const { team } = await attackGroup(c, playerId, shipIds, nowMs, undefined, group);
  if (team.some((s) => s.row.status !== 'hovering' || s.row.hover_body_id !== bodyId || !inReach(s, world))) {
    throw new CommandError('not_available', notices.wholeStrikeGroupHoverOver);
  }
  if ((await localTruce(c,nowMs,team,bodyId))(playerId,world.owner_id))
    throw new CommandError('not_available', guards.groundTruce);
  const reason = await groundGuard(c, bodyId, nowMs, false);
  if (reason) throw new CommandError('forbidden', reason);
  if (shieldCovers((await shieldsFor(c, [world.owner_id])).get(world.owner_id), world, nowMs)) {
    throw new CommandError('forbidden', notices.colonyUnderAccountProtection);
  }
  if (buildingId && !(await visibleBuilding(c, playerId, bodyId, buildingId, nowMs))) {
    throw new CommandError('not_found', notices.buildingFocusRequiresCurrentStrategic);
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
    throw new CommandError('not_available', notices.noExposedBuildingOrPowered);
  }
  const engagement = await groundCombat(c, bodyId, playerId, world.owner_id, 'raid', nowMs, objective);
  for (const ship of team) await join(c, engagement, 'attack', ship);
  await voidShield(c, playerId, nowMs);
  await declareHostility(c, playerId, world.owner_id, nowMs, ground);
  await witness(c,world.owner_id,engagement.id,team,world.name,nowMs);
  const defenders = await observers(c, engagement, team, nowMs, screen);
  await reportCombat(c, [playerId, world.owner_id, ...defenders], {
    incident: engagement.id, when: nowMs, kind: 'contact', title: `Siege · ${world.name}`,
    detail: `${team.map((s) => s.name).join(', ')} committed to ground fire.`,
  });
}

export async function fireFromGround(
  c: pg.PoolClient, playerId: string, bodyId: string, unitId: string, targetId: string,
  nowMs: number, automatic = false,
) {
  const ground = await lockDiplomaticGround(c, { actor: playerId, targetId }, {
    worlds: [bodyId], hulls: [targetId],
  });
  const { rows } = await c.query(
    `SELECT u.*,b.owner_id AS host,b.name,b.x,b.y FROM ground_units u JOIN bodies b ON b.id=u.body_id
       WHERE u.body_id=$1 AND u.id=$2 AND u.owner_id=$3 AND u.status='installed' AND u.powered
       FOR UPDATE OF b,u`, [bodyId, unitId, playerId],
  );
  const unit = rows[0];
  if (!unit?.host || (unit.host !== playerId && !(await mayInstallAlly(c, bodyId, playerId)))) {
    throw new CommandError('not_available', notices.choosePoweredUnitCommandHere);
  }
  if (await isSanctuary(c, bodyId)) throw new CommandError('forbidden', notices.sanctuaryForbidsGroundHostilities);
  const ownerId = await visibleShipOwner(c, automatic ? unit.host : playerId, targetId, nowMs);
  if (!ownerId || ownerId === playerId || ownerId === unit.host) {
    throw new CommandError('not_found', notices.chooseVisitingContact);
  }
  if (automatic && (!['all','unknown'].includes(unit.posture)
      || (unit.posture === 'unknown' && await identifies(c, playerId, ownerId, bodyId)))) return;
  const [target] = await fighters(c, await hullRows(c, 's.id=$1', [targetId], true), nowMs);
  if (!target || target.row.owner_id !== ownerId || target.protected) {
    throw new CommandError('forbidden', notices.contactProtectedOrUnavailable);
  }
  const held = await localTruce(c,nowMs,[target],bodyId);
  if (held(unit.host,ownerId) || held(playerId,ownerId)) {
    if (automatic) return;
    throw new CommandError('forbidden', notices.contactProtectedOrUnavailable);
  }
  const state = atmosphericState(target.row, bodyId);
  if (!groundFire(unit.unit_key, unit.level, state, combatDistance(unit, target.position))) {
    throw new CommandError('not_available', notices.weaponCannotReachVisitorPresent);
  }
  // A battery without ore opens nothing. It is paid at the round, not here.
  if (!ammunition((await ammoStore(c, bodyId, nowMs)).stock, unit.unit_key, unit.level).power) {
    if (automatic) return;
    throw new CommandError('not_available', notices.batteryWithoutOre(shotCost(unit.unit_key, unit.level).ore));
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
  await declareHostility(c, playerId, ownerId, nowMs, ground);
  await reportCombat(c, [playerId, unit.host, ownerId], {
    incident: engagement.id, when: nowMs, kind: 'contact', title: `Ground fire · ${unit.name}`,
    detail: `${term('en', unit.unit_key)} opened fire on ${target.name}.`,
  });
}

export async function changePolicy(
  c: pg.PoolClient, playerId: string, order: Extract<CombatOrder, { action: 'policy' }>, nowMs: number,
) {
  await lockGround(c, { hulls: [order.shipId], owner: playerId, port: true });
  const [ship] = await hullRows(c, 's.id=$1 AND s.owner_id=$2', [order.shipId, playerId], true);
  if (!ship || ship.hull_category === 'personal' || ship.status === 'warehoused') {
    throw new CommandError('not_found', notices.activeHullRequired);
  }
  const combat = ship.hull_category === 'combat';
  await c.query(
    `UPDATE ships SET combat_posture=$2,combat_priority=$3,combat_retaliate=$4,combat_evade=$5,
      combat_tactic=COALESCE($6::fleet_maneuver,combat_tactic) WHERE id=$1`,
    [order.shipId, combat ? order.posture : 'hold', order.priority, combat && order.retaliate, order.evade,combat?order.tactic??null:'battery'],
  );
  if (combat && !ship.engagement_id && ['unknown','all'].includes(order.posture)) {
    const { contactAtRest } = await import('./combatWatch.js');
    await contactAtRest(c, ship.id, nowMs);
  }
}

export async function issueTurn(
 c:pg.PoolClient, playerId:string, order:Extract<CombatOrder,{action:'tactic'}>, clock:CombatClock,
){
 const nowMs=clock()
 // The hulls of the battle, then its row (DAT §14.134).
 await lockGround(c,{hulls:()=>battleHulls(c,order.engagementId)})
 const {rows:[battle]}=await c.query(`SELECT e.* FROM combat_engagements e
   JOIN combat_participants p ON p.engagement_id=e.id JOIN ships s ON s.id=p.ship_id
   WHERE e.id=$1 AND s.id=$2 AND s.owner_id=$3 AND e.mode='duel' FOR UPDATE OF e`,
   [order.engagementId,order.shipId,playerId])
 const stale=()=>new CommandError('not_available',notices.volleyAlreadyClosed)
 if(!battle||battle.round_no+1!==order.round||combatMs(battle.next_at)<=nowMs)throw stale()
 const set=await hullRows(c,'part.engagement_id=$1',[battle.id],true)
 const acting=(await fighters(c,set.filter(exposed),nowMs)).filter(s=>!s.protected)
 const own=acting.find(s=>s.id===order.shipId&&s.row.owner_id===playerId)
 if(!own)throw stale()
 const {duelOrders}=await import('./combatRound.js')
 const orders=await duelOrders(c,acting)
 const states=acting.map(station)
 if(!fleetRotation(orders,states,order.round).includes(own.id))throw new CommandError('not_available',notices.anotherShipDue)
 const support=station(own)
 if(tacticBlock(support,order.tactic)||(support.sensors&&(order.tactic!=='battery'||order.targetId)))throw new CommandError('not_available',notices.maneuverUnavailable)
 if(order.targetId){
    const visible=await visibleShipOwner(c,playerId,order.targetId,nowMs)
    if(!visible||!orders.find(o=>o.source.id===own.id)?.candidates.some(v=>v.target.id===order.targetId))throw new CommandError('not_found',notices.noVisibleHostileContact)
 }
 if(clock()>=combatMs(battle.next_at))throw stale()
 const write=await c.query(`UPDATE combat_participants SET intent_round=$3,intent_tactic=$4,intent_target=$5
    WHERE engagement_id=$1 AND ship_id=$2`,[battle.id,own.id,order.round,order.tactic,order.targetId??null])
 if(!write.rowCount)throw stale()
 if(order.remember)await c.query('UPDATE ships SET combat_tactic=$2 WHERE id=$1',[own.id,order.tactic])
}

async function retreat(c: pg.PoolClient, playerId: string, shipId: string, nowMs: number) {
  const [ship] = await fighters(c,
    await hullRows(c, 's.id=$1 AND s.owner_id=$2', [shipId, playerId], true), nowMs);
  if (!ship || !ship.row.engagement_id) throw new CommandError('not_available', notices.shipNotEngaged);
  if (ship.row.mode !== 'duel') throw new CommandError('not_available', notices.structuresHoldEngagementUntilFiring);
  if (!ship.mobile) throw new CommandError('not_available', notices.shipNoAvailablePropulsion);
  await c.query('UPDATE combat_participants SET retreat=true WHERE ship_id=$1', [shipId]);
}

export async function combatCommand(
  pool: pg.Pool, playerId: string, order: CombatOrder, at: number | CombatClock = gameNow,
): Promise<void> {
  const clock = typeof at === 'number' ? () => at : at;
  const nowMs = clock();
  if (order.action === 'unit_unlock') return unlockNode(pool, playerId, order.bodyId, `unit_${order.key}`, nowMs);
  await combatTransaction(pool, async (c) => {
    switch (order.action) {
      case 'policy':
        await changePolicy(c, playerId, order, nowMs);
        return leaveProgramme(c, order.shipId);
      case 'tactic': return issueTurn(c,playerId,order,clock);
      case 'attack': return engageShip(c, playerId, order.shipIds, order.targetId, nowMs, false, order.group);
      case 'raid': return raidWorld(c, playerId, order.shipIds, order.bodyId, nowMs, order.buildingId, order.group);
      case 'retreat': return order.formation
        ? requestWingRetreat(c,playerId,order.shipId,order.formation,clock)
        : retreat(c, playerId, order.shipId, nowMs);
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
