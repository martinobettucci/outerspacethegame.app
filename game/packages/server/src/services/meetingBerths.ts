/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 */
import type pg from 'pg';
import { wallAt } from '../sim/devClock.js';
import { shieldDeadlineMs } from '@atg/shared';
import { shieldsFor, type CombatReader } from './combatRules.js';
import { lockGround } from './hullLocks.js';

/** Same berths as `meetingBerths`: the first ships of the signed list, once
 * the commander is at the point and the window is open. */
const BERTHED = `s.meeting_id=$1 AND s.status='idle' AND s.follow_ship_id IS NULL AND NOT s.berth_exposed
  AND s.hull_category<>'personal' AND s.meeting_arrived_at<=$2 AND EXISTS (
    SELECT FROM meetings m JOIN meeting_sides d ON d.meeting_id=m.id AND d.player_id=s.owner_id
      JOIN ships k ON k.id=d.roster[1] AND k.meeting_id=m.id AND k.owner_id=s.owner_id
     WHERE m.id=s.meeting_id AND m.phase='agreed' AND d.passage='away' AND m.opens_at<=$2 AND m.closes_at>$2
       AND s.x=m.x AND s.y=m.y AND s.id=ANY(d.roster[2:m.berths])
       AND k.status='idle' AND k.meeting_arrived_at<=$2)`;

/** From here to its departure the ship stands outside the shield of its
 * account. The trigger `leave_berth` ends it. An arriving escort is already
 * held by its own event. */
export async function takeBerths(c: pg.PoolClient, meeting: string, now: number, arriving?: string) {
  const at = new Date(now);
  if (!arriving) await lockGround(c, { hulls: async () =>
    (await c.query<{ id: string }>(`SELECT s.id FROM ships s WHERE ${BERTHED}`, [meeting, at])).rows.map(r => r.id) });
  await c.query(`UPDATE ships s SET berth_exposed=true WHERE ${BERTHED} AND ($3::uuid IS NULL OR s.id=$3)`,
    [meeting, at, arriving ?? null]);
}

/** The first shield of an account, wherever its ships are. */
export async function accountShielded(c: CombatReader, player: string, now: number) {
  const shield = (await shieldsFor(c, [player])).get(player);
  return !!shield?.primary && !shield.voided && wallAt(now) < shieldDeadlineMs(shield.createdMs);
}
