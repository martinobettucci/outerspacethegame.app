/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { wallAt } from '../sim/devClock.js';
import {
  INTEL_TIER_STRATEGIC, combatDistance, groundAllowed, MIN_CREW,
  type GroundContact, type GroundHero, type HullSize, type Vec2,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { guards } from '../messages/catalogue.js';
import { forgedAsleep, survivalOverdue } from '../sim/shipDrain.js';
import { fighters, hullRows, type Fighter } from './combatHulls.js';
import { hasMilitaryAuthority } from './combatIndustry.js';
import { actorReason, defenseReason, orbitReason } from './combatOperations.js';
import { combatMs, isSanctuary, isUnderSiege, shieldsFor, worldTitle, type CombatReader } from './combatRules.js';
import { lockSovereigns } from './diplomacyCore.js';
import { contactTier, instruments } from './fleetRadar.js';
import type { Front } from './groundStore.js';
import { CommandError } from './planets.js';

type Client = pg.PoolClient;

/** At every admission and edge, never at the price of reading a hidden
 * battery. A truce proposal cannot interrupt the original war generation. */
export async function stillLegal(c: Client, front: Front, at: number) {
  const { body_id: body, owner_id: owner, defender_id: defender } = front;
  await lockSovereigns(c,[owner,defender]);
  const title = await worldTitle(c, body);
  if (!title || title.owner_id !== defender) return false;
  const { rows: [hold] } = await c.query(
    `SELECT o.* FROM combat_operations o JOIN ground_operations g USING(id)
       JOIN hostilities h ON h.player_a=least(o.owner_id,o.defender_id)
         AND h.player_b=greatest(o.owner_id,o.defender_id) AND h.begun_at=g.war_at
       WHERE o.id=$1 AND NOT o.interrupted AND o.kind='occupy' AND o.actor_id=g.actor_id
         AND o.owner_id=g.owner_id AND o.defender_id=g.defender_id AND o.body_id=g.body_id`, [front.id]);
  if (!hold) return false;
  const [actor] = await fighters(c,await hullRows(c,'s.id=$1',[front.actor_id]),at);
  if (!actor || actorReason(actor,owner,hold,at) || actor.row.hull_size !== 'm') return false;
  const shield = (await shieldsFor(c,[defender])).get(defender);
  if (!shield) return false;
  const posts = !!front.battle && (await c.query(
    'SELECT FROM ground_sites WHERE operation_id=$1 AND NOT destroyed LIMIT 1', [front.id])).rowCount !== 0;
  if (!groundAllowed({
    nowMs:at, wallMs:wallAt(at), scale:config.TIME_SCALE, worlds:title.worlds, authority:await hasMilitaryAuthority(c,owner),
    sanctuary:await isSanctuary(c,body), truce:false, pendingTruce:false, siege:await isUnderSiege(c,body),
    account: { createdMs:shield.createdMs, voided:shield.voided,
      distancePc:shield.primary ? combatDistance(shield.primary,front) : Infinity },
    ...(title.is_starter && {starter:{boundUntilMs:title.account_bound_until && combatMs(title.account_bound_until)}}),
    ...(title.colonized_at && {colonizedMs:combatMs(title.colonized_at)}),
    hold:{sameWar:true,occupier:true,posts},
  })) return false;
  return !!front.battle || !await orbitReason(c,{id:body,x:front.x,y:front.y,owner_id:defender},owner,at);
}

export async function cleared(c: Client, front: Front, at: number) {
  return !await isUnderSiege(c,front.body_id) && !await defenseReason(c,
    {id:front.body_id,x:front.x,y:front.y,owner_id:front.defender_id},front.owner_id,at);
}

export async function requireOpenEdge(c: Client, front: Front, at: number) {
  if (front.next_at && combatMs(front.next_at) <= at || (await c.query(
    "SELECT FROM ground_landings WHERE operation_id=$1 AND phase='descent' AND due_at<=$2 LIMIT 1",
    [front.id,new Date(at)])).rowCount) throw new CommandError('not_available', guards.groundPending);
}

/** An attacker can name exactly the contacts a current strategic reading
 * provides. The query contains no eligibility test, count or gun link. */
export async function surveyed(c: CombatReader, player: string, body: string, point: Vec2, own: boolean, at: number) {
  if (!own && contactTier(await instruments(c,player,at),point) !== INTEL_TIER_STRATEGIC) return [];
  const { rows } = await c.query<GroundContact>(
    'SELECT id,key,level FROM buildings WHERE body_id=$1 ORDER BY tile_index,id',[body]);
  return rows;
}

export function knownPriority(ids: readonly string[], contacts: GroundContact[]) {
  const known = new Set(contacts.map(s => s.id));
  return ids.filter(id => known.has(id));
}

export async function transport(c: Client, ship: string, owner: string, body: string, party: string, at: number,
  descending?: string) {
  const [craft] = await fighters(c,await hullRows(c,'s.id=$1 AND s.owner_id=$2',[ship,owner]),at);
  const s = craft?.row;
  if (!craft || !s || s.hull_category !== 'civil' || s.hover_body_id !== body || s.status !== 'hovering'
    || s.ground_party?.id !== party || s.follow_ship_id || s.engagement_id || s.installing_item
    || (descending ? s.operation_id !== descending : craft.occupied) || craft.fit.anchored
    || craft.fit.crew < MIN_CREW[s.hull_size as HullSize] || craft.fit.fuel <= 0 || craft.hp <= 0
    || survivalOverdue(s,at)) return;
  return craft;
}

export function groundHeroes(craft: Fighter, at: number): GroundHero[] {
  const asleep = forgedAsleep(craft.row, at);
  const members: (GroundHero & { own:boolean; people:string })[] = craft.row.members ?? [];
  return members.filter(m => m.own && !(asleep && m.people==='forged')
    && (m.role==='engineer' || m.role==='soldier')).map(({role,rarity}) => ({role,rarity}));
}
