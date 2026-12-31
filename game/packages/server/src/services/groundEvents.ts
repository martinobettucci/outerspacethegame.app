/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import {
  COMBAT, partySize, type GroundBattle, type GroundEdge, type GroundSite,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue, type EventHandler } from '../sim/events.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { rebaseShipSurvival } from '../sim/shipDrain.js';
import { flyTransport, reviewDescent } from './combatDescent.js';
import { fighters, hullRows, type Fighter } from './combatHulls.js';
import { gameHoursMs } from './combatRules.js';
import { cleared, groundHeroes, stillLegal, transport } from './groundAccess.js';
import { localReserve, writeReserve } from './groundCensus.js';
import { quietHour } from './groundLeaflet.js';
import { alertGround, reportControl } from './groundReports.js';
import { fireAtSurface, surfaceRotation } from './groundRotation.js';
import { collectRelief, endFront } from './groundSettlement.js';
import { openFront, postHour } from './groundSteps.js';
import { currentBattle, lockFront, noInstructions, storeBattle, workplaces, type Front, type Landing } from './groundStore.js';
import { pendingTerms } from './groundTerms.js';
import { otherPassengers, savePassengers, withPassengers } from './groundTravel.js';
import { lockFleets } from './hullLocks.js';

type Client = pg.PoolClient;
const round = () => gameHoursMs(COMBAT.roundSeconds / 3600);

export async function beginDescent(c: Client, id: string, ship: Fighter, at: number) {
  const plan = await reviewDescent(c,ship,at);
  const due = new Date(at + round());
  // Consume the offered manifest ID even if the ship is later turned back.
  const {rows:[receipt]} = await c.query(
    `UPDATE ships SET ground_party=jsonb_set(ground_party,'{id}',to_jsonb(gen_random_uuid()))
       WHERE id=$1 RETURNING ground_party`,[ship.id]);
  const { rows:[r] } = await c.query(
    `INSERT INTO ground_landings(operation_id,ship_id,manifest,plan,due_at)
       VALUES($1,$2,$3,$4,$5) RETURNING id`,[id,ship.id,receipt.ground_party,plan,due]);
  await enqueue(c,'ground_descent',due,{id,landing:r.id,step:0});
}

async function commitHour(c: Client, front: Front, snap: ProductionSnapshot, state: GroundBattle, at: number) {
  if (state.outcome !== 'fighting') return endFront(c,front,at,state,snap);
  await writeReserve(c,snap,state.reserve);
  await storeBattle(c,front,state,at);
  await workplaces(c,front,state,at);
  await recomputePlanetRates(c,front.body_id,at);
}

async function firstLanding(c: Client, front: Front, flight: Landing, civil: Fighter, at: number) {
  const snap = await recomputePlanetRates(c,front.body_id,at);
  if (!snap) throw new Error('Missing ground at touchdown');
  const { rows:sites } = await c.query<GroundSite>(
    `SELECT id,key,level,recipe,'active' AS status,combat_hp AS hp,abandoned_at IS NOT NULL AS abandoned FROM buildings
       WHERE body_id=$1 AND status IN ('active','occupied') ORDER BY id`, [front.body_id]);
  const { rows:guns } = await c.query(
    `SELECT id FROM ground_units WHERE body_id=$1 AND powered AND hp>0
       AND status IN ('installed','returning') ORDER BY id`,[front.body_id]);
  const { rows:[standing] } = await c.query(
    'SELECT instructions FROM ground_orders WHERE body_id=$1 AND owner_id=$2',[front.body_id,front.defender_id]);
  const party = flight.manifest.aboard;
  const state = openFront({
    colony:localReserve(snap), sites, party, prepared:flight.plan.prepared, priority:front.priority,
    standing:standing?.instructions ?? noInstructions(),
    command:front.command ?? undefined, heroes:groundHeroes(civil,at),
  }, guns.map(g => g.id));
  await alertGround(c,front,at,'landed');
  await commitHour(c,front,snap,state,at);
}

export const onGroundDescent: EventHandler = async (c,event) => {
  const at = event.dueAt.getTime();
  const front = await lockFront(c,String(event.payload.id));
  if (!front) return;
  const { rows: [leg] } = await c.query<Landing>(
    `SELECT * FROM ground_landings WHERE id=$1 AND operation_id=$2 AND phase='descent'
       AND step=$3 AND due_at=$4 FOR UPDATE`, [event.payload.landing,front.id,event.payload.step,event.dueAt]);
  if (!leg) return;
  if (!await stillLegal(c,front,at)) return endFront(c,front,at);
  const civil = await transport(c,leg.ship_id,front.owner_id,front.body_id,leg.manifest.id,at,front.id);
  const rotation = await surfaceRotation(c,front.body_id,at);
  if (!rotation) throw new Error('Missing rotation on an active ground operation');
  const world = { id:front.body_id, x:front.x, y:front.y, owner_id:front.defender_id };
  const result = civil && await flyTransport(c,front,civil,world,at,leg.step,leg.plan,rotation);
  if (result?.shot) await fireAtSurface(c,front.id,result.shot.id,at);
  if (result?.status === 'continue') {
    const due = new Date(at + round());
    await c.query('UPDATE ground_landings SET due_at=$2,step=step+1 WHERE id=$1',[leg.id,due]);
    await enqueue(c,'ground_descent',due,{id:front.id,landing:leg.id,step:leg.step+1});
    return;
  }
  if (!civil || !result || result.status !== 'landed') {
    const lost = result?.status === 'wreck' || !civil && !(await c.query(
      "SELECT FROM ships WHERE id=$1 AND status<>'derelict'",[leg.ship_id])).rowCount;
    const phase = lost ? 'wreck' : 'turned';
    await c.query('UPDATE ground_landings SET phase=$2,due_at=NULL WHERE id=$1',[leg.id,phase]);
    await alertGround(c,front,at,phase);
    if (!front.battle) await endFront(c,front,at);
    return;
  }
  // Ship, operation and manifest are locked. Remove only the marked seats.
  const row = await savePassengers(c,civil.id,leg.manifest.origin,withPassengers(otherPassengers(civil.row),null));
  await rebaseShipSurvival(c,row,at);
  await c.query('UPDATE ground_landings SET phase=$2,landed_at=$3,due_at=NULL WHERE id=$1',
    [leg.id,front.battle ? 'waiting' : 'ashore',event.dueAt]);
  if (!front.battle) return firstLanding(c,front,leg,civil,at);
  await alertGround(c,front,at,'relief');
};

/** The hero must still be awake and on a participating hull over this front. */
async function fieldOfficers(c: Client, front: Front, at: number) {
  const rows = await hullRows(c,`s.owner_id=$1 AND s.status='hovering' AND s.hover_body_id=$2
      AND s.follow_ship_id IS NULL AND EXISTS (SELECT FROM ground_landings l
        WHERE l.operation_id=$3 AND l.ship_id=s.id AND l.phase='ashore')`,
    [front.owner_id,front.body_id,front.id]);
  return (await fighters(c,rows,at)).flatMap(craft => groundHeroes(craft,at));
}

export const onGroundHour: EventHandler = async (c,event) => {
  const at = event.dueAt.getTime();
  const front = await lockFront(c,String(event.payload.id));
  if (!front?.battle || front.next_at?.getTime() !== at || front.battle.hour + 1 !== event.payload.hour) return;
  // The hour may have been enqueued before a raid or a relief that ends
  // at this very instant. Requeue it behind those exact receipts once.
  const pending = await c.query(
    `SELECT FROM events e WHERE e.due_at=$1 AND e.processed_at IS NULL AND (
       (e.kind='ground_descent' AND EXISTS (SELECT FROM ground_landings l
         WHERE l.operation_id=$2 AND l.phase='descent' AND l.due_at=e.due_at
           AND l.id::text=e.payload->>'landing' AND l.step::text=e.payload->>'step'
           AND l.operation_id::text=e.payload->>'id'))
       OR (e.kind='combat_round' AND EXISTS (SELECT FROM combat_engagements b
         WHERE b.body_id=$3 AND b.id::text=e.payload->>'id' AND b.next_at=e.due_at))) LIMIT 1`,
    [event.dueAt,front.id,front.body_id]);
  if (pending.rowCount) {
    await enqueue(c,event.kind,event.dueAt,event.payload);
    return;
  }
  if (!await stillLegal(c,front,at)) return endFront(c,front,at);
  const snap = await recomputePlanetRates(c,front.body_id,at);
  if (!snap) throw new Error('Missing ground at hour');
  const state = await currentBattle(c,front,localReserve(snap));
  const { rows:standing } = await c.query('SELECT id FROM buildings WHERE body_id=$1',[front.body_id]);
  const live = new Set(standing.map(b => b.id));
  if (pendingTerms(front)) {
    return quietHour(c,front,at,snap,{ ...state, posts:state.posts.filter(p => live.has(p.id)) });
  }
  const { rows:units } = await c.query(
    `SELECT id,powered FROM ground_units WHERE body_id=$1 AND status IN ('installed','returning') AND hp>0`,
    [front.body_id]);
  const existing = new Set(units.map(u => u.id));
  const edge: GroundEdge = {
    hour:state.hour + 1, priority:front.priority, command:front.command ?? undefined, call:front.command?.call,
    destroyed:state.posts.filter(p => !live.has(p.id)).map(p => p.id),
    unpoweredGuns:units.filter(u => !u.powered).map(u => u.id),
    disabledGuns:state.posts.flatMap(p => (p.guns ?? []).filter(id => !existing.has(id))),
  };
  if (!state.posts.length && edge.hour >= state.earliest) edge.clearHold = await cleared(c,front,at);
  if (state.attacker.trades.soldier && (!state.posts.length || state.posts.some(p => live.has(p.id)))) {
    const waiting = await collectRelief(c,front.id,at);
    if (partySize(waiting)) edge.landed = waiting;
  }
  state.heroes = await fieldOfficers(c,front,at);
  const result = postHour(state,edge.hour,[edge]);
  await reportControl(c,front,at,state,result);
  await commitHour(c,front,snap,result,at);
};

export const onGroundReopen: EventHandler = async (c,event) => {
  const { bodyId } = event.payload;
  const at = event.dueAt.getTime();
  await lockFleets(c,[],[String(bodyId)]);
  const { rowCount } = await c.query(
    `UPDATE buildings SET ground_reopens_at=NULL,
        status=CASE WHEN ground_stop IS NULL THEN 'active' ELSE 'occupied' END
      WHERE body_id=$1 AND ground_reopens_at=$2`,[bodyId,event.dueAt]);
  if (rowCount) await recomputePlanetRates(c,String(bodyId),at);
};
