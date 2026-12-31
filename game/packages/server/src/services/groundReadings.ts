/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { gameNow } from '../sim/devClock.js';
import {
  emptyParty, groundDepartureLimit, landingCapacity, residentsOf, tradeCounts, type GroundContact, type GroundDesk, type GroundPost, type GroundReading,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { guards } from '../messages/catalogue.js';
import { reviewDescent } from './combatDescent.js';
import { fighters, hullRows, type Fighter } from './combatHulls.js';
import { knownPriority, surveyed } from './groundAccess.js';
import { noInstructions, readPosts, type Front, type Landing } from './groundStore.js';
import { offerEnvoy } from './groundTerms.js';
import { passengerFit } from './groundTravel.js';
import { quayOpensAt, rateSql } from './serviceRates.js';
import { CommandError } from './planets.js';

/** Whitelist the projection. Every contact is from the survey, including
 * construction, so an unposted contact never discloses a private vote. */
export function projectFront(player: string, front: Front, posts: GroundPost[], contacts: GroundContact[],
  landings: Landing[], ready = false): GroundReading | undefined {
  const attack = player === front.owner_id;
  if (!attack && player !== front.defender_id) return;
  const { battle } = front;
  const order = attack ? undefined : front.command ?? battle?.order ?? front.standing ?? noInstructions();
  const priority = knownPriority(attack ? front.priority : order!.priority,contacts);
  const known = new Map(posts.map(p => [p.id,p]));
  const phase = front.leaflet_phase;
  const leaflet = phase === 'offered' || phase === 'countered'
    ? { phase, dueAt:front.leaflet_due_at!.getTime() }
    : phase ? { phase } : attack && ready ? { phase:'ready' as const } : undefined;
  return {
    id:front.id, bodyId:front.body_id, name:front.name, side:attack ? 'attack' : 'defence',
    phase:front.phase, version:attack ? front.attack_version : front.defence_version,
    hour:battle?.hour ?? 0, ...(front.next_at && {nextAt:front.next_at.getTime()}),
    ...(leaflet && { leaflet }),
    roll:battle ? (attack ? battle.attacker : battle.defender) : emptyParty(),
    lost:battle ? (attack ? battle.attackDead : battle.defenceDead) : emptyParty(),
    priority, ...(order && {instructions:{call:order.call,leaflet:order.leaflet,priority}}),
    ...(!attack && (front.phase === 'descent' || front.phase === 'fighting') && {callPending:!!front.command}),
    contacts:contacts.map(({id,key,level}) => {
      const p = known.get(id);
      return {id,key,level,control:p?.control ?? 0,lost:(attack ? p?.attackLost : p?.defenceLost) ?? 0,
        posted:(attack ? p?.attack : p?.defence) ?? tradeCounts({},0)};
    }),
    ...(attack && {actorId:front.actor_id, landings: landings.map(l => ({
      shipId:l.ship_id, phase:l.phase, manifest:l.manifest, plan:l.plan,
    }))}),
  };
}

export async function groundReadings(c: pg.PoolClient, player: string, at: number, id?: string) {
  const { rows } = await c.query<Front & { own:boolean }>(
    `SELECT g.*,b.name,b.x,b.y,b.owner_id=$1 AS own,s.instructions AS standing
       FROM ground_operations g JOIN bodies b ON b.id=g.body_id
       LEFT JOIN ground_orders s ON s.body_id=g.body_id AND s.owner_id=$1
         AND g.defender_id=$1 AND g.phase='descent'
       WHERE (g.owner_id=$1 OR g.defender_id=$1) AND ($2::uuid IS NULL OR g.id=$2)
       ORDER BY g.ended_at DESC NULLS FIRST,g.started_at DESC,g.id`,[player,id ?? null]);
  if (id && !rows.length) throw new CommandError('not_found',guards.groundMissing);
  const result: GroundReading[] = [];
  let past = 0;
  for (const front of rows) {
    if (!['fighting','descent'].includes(front.phase) && ++past > 20) continue;
    const contacts = await surveyed(c,player,front.body_id,front,front.own,at);
    const posts = contacts.length ? await readPosts(c,front.id) : [];
    const landings = front.owner_id === player ? (await c.query<Landing>(
      'SELECT ship_id,phase,manifest,plan FROM ground_landings WHERE operation_id=$1 ORDER BY id',[front.id])).rows : [];
    const ready = front.owner_id === player && !!await offerEnvoy(c,front,at,false);
    result.push(projectFront(player,front,posts,contacts,landings,ready)!);
  }
  return result;
}

/** Before commitment the captain can already prioritise the contacts of
 * a current survey. The presence of a screen never changes this review. */
export async function reviewCarrier(c: pg.PoolClient, player: string, craft: Fighter, at: number)
  : Promise<GroundDesk['carriers'][number]> {
  const s = craft.row;
  const hovering = s.ground_party && s.status === 'hovering' && s.hover_body_id && !craft.occupied;
  return { shipId:s.id, name:s.name, bodyId:s.docked_body_id ?? s.hover_body_id ?? null,
    capacity:landingCapacity(passengerFit(s)), ...(s.ground_party && {manifest:s.ground_party}),
    contacts:hovering ? await surveyed(c,player,s.hover_body_id,craft.position,false,at) : [],
    ...(hovering && {descent:await reviewDescent(c,craft,at)}) };
}

export async function groundDesk(c: pg.PoolClient, player: string, at = gameNow()): Promise<GroundDesk> {
  const carriers: GroundDesk['carriers'] = [];
  const own = await hullRows(c,"s.owner_id=$1 AND s.hull_category='civil'",[player]);
  const worlds: GroundDesk['worlds'] = [];
  const { rows } = await c.query(
    `SELECT b.id,b.x,b.y,b.name,b.population-b.pop_children-b.pop_seniors AS adults,b.trades,
          b.pop_children,b.pop_seniors,b.peoples,
          NOT b.awaiting_founders AND EXISTS (SELECT FROM buildings d WHERE d.body_id=b.id
            AND d.key='spaceport' AND d.status='active') AS port,
          ${rateSql('b','spaceport')} AS rate,b.config->'open_quays' AS opened,
          o.revision,o.instructions FROM bodies b LEFT JOIN ground_orders o ON o.body_id=b.id AND o.owner_id=$1
      WHERE b.owner_id=$1 AND b.body_type='planet' ORDER BY b.id`,[player]);
  const ports = new Map(rows.map(w => [w.id,w]));
  for (const craft of await fighters(c,own,at)) {
    const s = craft.row;
    const port = ports.get(s.docked_body_id);
    const opens = port?.port && quayOpensAt({ ...s, quay_berth:port.opened?.[s.id] },port.rate,at);
    const carrier = await reviewCarrier(c,player,craft,at);
    if (opens) carrier.quayOpensAt = opens;
    carriers.push(carrier);
  }
  for (const world of rows) {
    const contacts = await surveyed(c,player,world.id,{x:world.x,y:world.y},true,at);
    const order = world.instructions ?? noInstructions();
    worlds.push({ bodyId:world.id,name:world.name,version:world.revision ?? 0,
      instructions:{...order,priority:knownPriority(order.priority,contacts)},
      portLimit:world.port ? groundDepartureLimit(residentsOf({
        children:world.pop_children, actives:world.adults, seniors:world.pop_seniors,
      },world.peoples)) : null,
      available:tradeCounts(world.trades.active,world.adults), contacts });
  }
  return {nowMs:at,timeScale:config.TIME_SCALE,carriers,worlds,operations:await groundReadings(c,player,at)};
}
