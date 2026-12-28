/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { groundTaken, type BuildingKey, type GroundBattle } from '@atg/shared';
import type pg from 'pg';
import { groundMessage, type GroundNews } from '../messages/groundMail.js';
import { reportCombat, viewReport } from './combatReports.js';
import type { CombatReader } from './combatRules.js';
import { surveyed } from './groundAccess.js';
import { controlChanges } from './groundSteps.js';
import type { Front } from './groundStore.js';

export async function alertGround(c: pg.PoolClient, front: Front, at: number, action: GroundNews,
  recipients = [front.owner_id,front.defender_id], site?: BuildingKey) {
  await reportCombat(c,recipients,{ incident:front.id, when:at, kind:'ground', ...groundMessage(action,front.name,site) });
}

export async function reportControl(c: pg.PoolClient, front: Front, at: number, old: GroundBattle, state: GroundBattle) {
  const { changes, crossed, threshold } = controlChanges(old,state);
  if (changes.length) {
    const visible = await surveyed(c,front.owner_id,front.body_id,front,false,at);
    for (const post of changes) {
      const action = groundTaken(post.control) ? 'captured' : 'recovered';
      await alertGround(c,front,at,action,[front.defender_id],post.key);
      await alertGround(c,front,at,action,[front.owner_id],visible.find(b => b.id===post.id)?.key);
    }
  }
  if (crossed) await alertGround(c,front,at,threshold ? 'majority' : 'minority');
}

export async function recentGround(c: CombatReader, player: string, at: number) {
  const {rows:[r]} = await c.query(
    `SELECT r.* FROM combat_reports r JOIN ground_operations g ON g.id=r.incident_id
       WHERE r.kind='ground' AND r.player_id=$1 AND r.event_at<=$2
         AND (g.ended_at IS NULL OR r.event_at>=$3)
       ORDER BY r.event_at DESC,r.id DESC LIMIT 1`, [player,new Date(at),new Date(at - 60_000)]);
  return r ? viewReport(r) : undefined;
}
