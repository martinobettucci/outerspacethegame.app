/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { gameNow } from '../sim/devClock.js';
import type { GroundReply, GroundRequest, PartyDraft } from '@atg/shared';
import type pg from 'pg';
import { guards } from '../messages/catalogue.js';
import { lockOperation, operationOrder } from './combatOperations.js';
import { combatTransaction, type CombatClock } from './combatRules.js';
import { knownPriority, requireOpenEdge, stillLegal, surveyed, transport } from './groundAccess.js';
import { reviewedDraft, staleGround, transferParty } from './groundCensus.js';
import { beginDescent } from './groundEvents.js';
import { offerTerms, signTerms } from './groundLeaflet.js';
import { alertGround } from './groundReports.js';
import { endFront } from './groundSettlement.js';
import { lockFront, type Front } from './groundStore.js';
import { pendingTerms } from './groundTerms.js';
import { lockFleets } from './hullLocks.js';
import { CommandError } from './planets.js';

type Client = pg.PoolClient;
const missing = () => new CommandError('not_found', guards.groundMissing);
const denied = () => new CommandError('not_available', guards.groundRights);

async function home(c: Client, player: string, draft: PartyDraft, clock: CombatClock, reviewId?: string) {
  if (draft.kind === 'load' && draft.operationId) {
    const front = await lockFront(c,draft.operationId,player,[draft.shipId],[draft.bodyId]);
    if (!front || front.owner_id !== player || !front.battle) throw missing();
    if (front.leaflet_phase) throw new CommandError('not_available',guards.groundClosed);
    const at = clock();
    await requireOpenEdge(c,front,at);
    if (!await stillLegal(c,front,at)) throw denied();
    return transferParty(c,player,draft,at,reviewId);
  }
  await lockFleets(c,[draft.shipId],[draft.bodyId]);
  return transferParty(c,player,draft,clock(),reviewId);
}

async function standing(c: Client, player: string, order: Extract<GroundRequest,{action:'standing'}>, clock: CombatClock) {
  const { bodyId, instructions } = order;
  await lockFleets(c,[],[bodyId]);
  const { rows:[world] } = await c.query(
    `SELECT x,y FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet'`,[bodyId,player]);
  if (!world) throw missing();
  const at = clock();
  const {rows:[current]} = await c.query('SELECT revision FROM ground_orders WHERE body_id=$1 FOR UPDATE',[bodyId]);
  if (order.version !== (current?.revision ?? 0)) throw staleGround();
  // A late standing change cannot reach back across a touchdown while a
  // worker is catching up. The owner can still save the next instruction.
  if ((await c.query(`SELECT FROM ground_operations g JOIN ground_landings l ON l.operation_id=g.id
        WHERE g.body_id=$1 AND g.phase='descent' AND l.phase='descent' AND l.due_at<=$2`,
    [bodyId,new Date(at)])).rowCount) throw new CommandError('not_available',guards.groundPending);
  const contacts = await surveyed(c,player,bodyId,{x:world.x,y:world.y},true,at);
  const priority = knownPriority(instructions.priority,contacts);
  await c.query(
    `INSERT INTO ground_orders(body_id,owner_id,instructions,revision) VALUES($1,$2,$3,1)
      ON CONFLICT(body_id) DO UPDATE SET instructions=excluded.instructions,revision=ground_orders.revision+1`,
    [bodyId,player,{...instructions,priority}]);
}

async function commitLanding(c: Client, player: string, order: Extract<GroundRequest,{action:'land'}>, clock: CombatClock) {
  const { bodyId, shipId, actorId } = order;
  const hold = {action:'occupy' as const,bodyId,shipId:actorId};
  const ground = await lockOperation(c,player,hold,shipId);
  const at = clock();
  const civil = await transport(c,shipId,player,bodyId,order.partyId,at);
  if (!civil || civil.row.ground_party.operationId) throw new CommandError('not_available',guards.groundCarrier);
  // Admission goes through the ordinary M without a read of the screen.
  // It declares war and reserves one corridor, but schedules no shot at the M.
  const id = await operationOrder(c,player,hold,at,ground);
  if (!id) throw new CommandError('not_available',guards.groundCorridor);
  const contacts = await surveyed(c,player,bodyId,civil.position,false,at);
  const priority = knownPriority(order.priority,contacts);
  const { rows:[front] } = await c.query<Front>(
    `INSERT INTO ground_operations(id,body_id,owner_id,defender_id,actor_id,started_at,war_at,priority)
       SELECT o.id,o.body_id,o.owner_id,o.defender_id,o.actor_id,o.started_at,h.begun_at,$2
       FROM combat_operations o JOIN hostilities h ON h.player_a=least(o.owner_id,o.defender_id)
         AND h.player_b=greatest(o.owner_id,o.defender_id) WHERE o.id=$1 RETURNING *`,[id,priority]);
  if (!front) throw denied();
  const { rows:[world] } = await c.query('SELECT name FROM bodies WHERE id=$1',[bodyId]);
  await beginDescent(c,id,civil,at);
  await alertGround(c,{...front,name:world.name},at,'approach');
  return id;
}

export function groundCommand(pool: pg.Pool, player: string, order: GroundRequest,
  at: number | CombatClock = gameNow): Promise<GroundReply> {
  const clock = typeof at === 'number' ? () => at : at;
  return combatTransaction<GroundReply>(pool,async c => {
    switch (order.action) {
      case 'review': return home(c,player,order.draft,clock);
      case 'confirm': {
        const draft = await reviewedDraft(c,player,order.shipId,order.reviewId);
        return home(c,player,draft,clock,order.reviewId);
      }
      case 'standing':
        await standing(c,player,order,clock);
        return {accepted:true};
      case 'land':
        return {accepted:true, operationId:await commitLanding(c,player,order,clock)};
    }
    const front = await lockFront(c,order.operationId,player,order.action==='relieve' ? [order.shipId] : []);
    if (!front) throw missing();
    const pending = pendingTerms(front);
    if (order.action === 'answer' && !pending) throw staleGround();
    const defence = order.action === 'defend' || order.action === 'answer' && pending === 'offered';
    if (player !== (defence ? front.defender_id : front.owner_id)) throw missing();
    if (order.version !== (defence ? front.defence_version : front.attack_version)) throw staleGround();
    const now = clock();
    await requireOpenEdge(c,front,now);
    if (pending && order.action !== 'answer') throw new CommandError('not_available',guards.groundTruce);
    if (front.leaflet_phase && order.action === 'relieve') throw new CommandError('not_available',guards.groundClosed);
    if (order.action === 'withdraw') {
      await endFront(c,front,now);
      return {accepted:true};
    }
    if (!await stillLegal(c,front,now)) throw denied();
    if (order.action === 'offer') {
      await offerTerms(c,front,now);
    } else if (order.action === 'answer') {
      await signTerms(c,front,now,defence ? 'defence' : 'attack',order.answer);
    } else if (order.action === 'relieve') {
      if (!front.battle) throw missing();
      const civil = await transport(c,order.shipId,player,front.body_id,order.partyId,now);
      const bound = civil?.row.ground_party?.operationId;
      if (!civil || bound && bound !== front.id) throw new CommandError('not_available',guards.groundCarrier);
      await beginDescent(c,front.id,civil,now);
      await c.query('UPDATE ground_operations SET attack_version=attack_version+1 WHERE id=$1',[front.id]);
    } else {
      const contacts = await surveyed(c,player,front.body_id,front,defence,now);
      if (order.action === 'defend') {
        const priority = knownPriority(order.instructions.priority,contacts);
        await c.query('UPDATE ground_operations SET defence_version=defence_version+1,command=$2 WHERE id=$1',
          [front.id,{...order.instructions,priority}]);
      } else {
        const priority = knownPriority(order.priority,contacts);
        await c.query('UPDATE ground_operations SET attack_version=attack_version+1,priority=$2 WHERE id=$1',[front.id,priority]);
      }
    }
    return {accepted:true};
  });
}
