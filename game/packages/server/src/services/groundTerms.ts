/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import { leafletDeadline, RARITY_TIER_INDEX, type LeafletResult, type Rarity } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { groundTime } from './groundSteps.js';
import { evalShipHull, forgedAsleep, survivalOverdue } from '../sim/shipDrain.js';
import type { CombatReader } from './combatRules.js';
import type { Front } from './groundStore.js';

export function pendingTerms(front: Front) {
  const phase = front.leaflet_phase;
  if (phase === 'offered' || phase === 'countered') return phase;
}

/** Only the captain's own ship, own assignment and own risks matter.
 * Select by grade then UUID at signing. A replacement cannot finish it. */
export async function envoy(c: CombatReader, front: Front, at: number, lock: boolean) {
  const { rows } = await c.query(
    `SELECT s.*,n.id AS officer,n.rarity,n.people FROM ships s JOIN npcs n
       ON n.bound_host_type='ship' AND n.bound_host_id=s.id AND n.owner_id=s.owner_id
     WHERE s.id=$1 AND s.owner_id=$2 AND s.status='docked' AND s.docked_body_id=$3
       AND s.hull_category='combat' AND s.hull_size='m' AND n.role='diplomat'
       AND ($4::uuid IS NULL OR n.id=$4) ORDER BY n.id` + (lock ? ' FOR UPDATE OF n' : ''),
    [front.actor_id, front.owner_id, front.body_id, front.leaflet_envoy ?? null]);
  const ship = rows[0];
  if (!ship || survivalOverdue(ship,at) || evalShipHull(ship,at).hp <= 0) return;
  const asleep = forgedAsleep(ship,at);
  let best = 0, id: string | undefined;
  for (const row of rows) {
    if (asleep && row.people === 'forged') continue;
    const rank = RARITY_TIER_INDEX[row.rarity as Rarity];
    if (rank > best) {
      id = row.officer;
      best = rank;
    }
  }
  return id;
}

/** Bound a signature on both sides, including after a calendar change. */
export function currentHour(front: Front, at: number) {
  return !!front.battle && !!front.touched_at && !!front.next_at && front.phase==='fighting'
    && at >= groundTime(front.touched_at.getTime(),front.battle.hour,config.TIME_SCALE)
    && at < front.next_at.getTime();
}

/** Signing cannot buy a pause in a fight already under way. Test only
 * committed ships and battles that the captain knows about. In particular
 * no garrison, guest, standing order or census enters this decision. */
export async function offerEnvoy(c: CombatReader, front: Front, at: number, lock: boolean) {
  if (front.leaflet_phase || !front.battle || !leafletDeadline(front.battle.hour) || !currentHour(front,at)) return;
  const id = await envoy(c,front,at,lock);
  if (!id) return;
  const { rowCount } = await c.query(
    `SELECT FROM ground_landings WHERE operation_id=$1 AND phase='descent'
     UNION ALL SELECT FROM combat_participants p JOIN combat_engagements e ON e.id=p.engagement_id
       JOIN ships s ON s.id=p.ship_id LEFT JOIN ships l ON l.id=s.follow_ship_id
       WHERE s.owner_id=$2 AND ($3 IN (e.body_id,s.hover_body_id,s.docked_body_id,l.hover_body_id)
         OR EXISTS (SELECT FROM combat_participants q JOIN ships t ON t.id=q.ship_id
           LEFT JOIN ships h ON h.id=t.follow_ship_id
           WHERE q.engagement_id=p.engagement_id AND $3 IN (t.hover_body_id,t.docked_body_id,h.hover_body_id)))
     UNION ALL SELECT FROM combat_operations o JOIN ships s ON s.id IN (o.actor_id,o.target_id)
       LEFT JOIN ships l ON l.id=s.follow_ship_id
       WHERE o.kind='board' AND NOT o.interrupted AND $2 IN (o.owner_id,o.defender_id)
         AND $3 IN (s.hover_body_id,s.docked_body_id,l.hover_body_id)
     LIMIT 1`, [front.id,front.owner_id,front.body_id]);
  return rowCount ? undefined : id;
}

/** Both versions change only on a public transition. A delayed contact
 * can still identify the closed interval. Never clear a spent offer. */
export async function closeTerms(c: pg.PoolClient, front: Front, at: number, result: LeafletResult) {
  if (!pendingTerms(front)) return;
  // A destruction already due before signature can still end the world.
  // Such a cancellation leaves an empty interval for delayed contacts.
  await c.query(`UPDATE ground_operations SET leaflet_phase=$2,leaflet_closed_at=greatest(leaflet_sent_at,$3),
      attack_version=attack_version+1,defence_version=defence_version+1 WHERE id=$1`,
    [front.id,result,new Date(at)]);
}
