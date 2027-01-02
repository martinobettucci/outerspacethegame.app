/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 */
import type pg from 'pg';
import { lineMail } from '../messages/lineMail.js';
import { reportCombat } from '../services/combatReports.js';
import { lockFleets } from '../services/hullLocks.js';
import { companyHulls } from '../services/orbitCompany.js';
import { enqueue } from './events.js';
import { meetingAt, type LineCourse } from './lineCourse.js';
import type { ShipRow } from './shipDrain.js';

export type Member = ShipRow & { id: string; owner_id: string; line_course: LineCourse };
export type Party = Member[];

/** Lock a moving group once, before touching any hull. Re-reading the wave
 * excludes a hull which turned, changed hands or vanished during the wait. */
export async function lockedWave(c: pg.PoolClient, wave: string, port?: string, leaving = false): Promise<Party> {
  const members = async () => (await c.query<Member>(
    `SELECT * FROM ships WHERE line_course IS NOT NULL AND line_course->>'wave'=$1
      AND owner_id IS NOT NULL ORDER BY id`, [wave])).rows;
  const before = await members();
  if (!before.length) return [];
  const { from, to } = before[0]!.line_course;
  await lockFleets(c, async () => {
    const ids = (await members()).map(s => s.id);
    return leaving ? companyHulls(c, before[0]!.owner_id, ids) : ids;
  }, [port], leaving ? [from.id, to.id] : []);
  return members();
}

export async function readMember(c: pg.PoolClient, id: string) {
  return (await c.query<Member>('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
}

export async function saveCourse(c: pg.PoolClient, ship: Member) {
  await c.query('UPDATE ships SET line_course=$2 WHERE id=$1', [ship.id, ship.line_course]);
}

/** A probe's discoveries remain with the instrument, including at a stop. */
export async function tellCaptain(
  c: pg.PoolClient, ship: Member, now: number, world: string, reason: Parameters<typeof lineMail>[2],
) {
  if (ship.hull_category === 'probe') return;
  await reportCombat(c, [ship.owner_id], {
    incident: ship.id, when: now, kind: 'world', ...lineMail(ship.name, world, reason),
  });
}

/** Reissue only the instruction that was waiting for this course. Keep a
 * signed programme's anchor, period, position and receipt. Physical arrival
 * must be queued before the new instruction, even on a tie. */
export async function moveArrival(c: pg.PoolClient, ships: Party, arrival: number) {
  const ids = ships.map(s => s.id), due = new Date(arrival);
  const { rows } = await c.query(
    `SELECT p.id,p.ship_id,p.phase,p.progress,p.wake,l.line_course AS leader_line
       FROM ship_programmes p
       LEFT JOIN ships l ON p.phase='meet' AND l.id=(p.signature->>'leader')::uuid AND l.owner_id=p.player_id
      WHERE p.player_id=$2 AND p.blocked IS NULL AND p.progress ? 'course'
        AND (p.ship_id=ANY($1::uuid[]) OR l.id=ANY($1::uuid[]))
      ORDER BY p.ship_id FOR UPDATE OF p`, [ids, ships[0]!.owner_id]);
  for (const p of rows) {
    const moving = ids.includes(p.ship_id);
    if (moving) p.progress.course.at = arrival;
    const meet = meetingAt(p.progress.course, p.leader_line);
    if (!moving && meet == null) continue;
    const when = new Date(meet ?? arrival);
    await c.query('UPDATE ship_programmes SET wake=wake+1, due_at=$2, progress=$3 WHERE id=$1',
      [p.id, when, p.progress]);
    await c.query(`DELETE FROM events WHERE kind='fleet_instruction' AND processed_at IS NULL
      AND payload->>'id'=$1`, [p.id]);
    await enqueue(c, 'fleet_instruction', when, { id: p.id, shipId: p.ship_id, wake: Number(p.wake) + 1 });
  }
  const { rows: fleets } = await c.query(
    `UPDATE fleet_expeditions SET due_at=$2 WHERE outcome='flying' AND id IN (
       SELECT expedition_id FROM fleet_passages WHERE ship_id=ANY($1::uuid[]) AND NOT released)
     RETURNING id,leg`, [ids, due]);
  for (const { id, leg } of fleets) {
    await c.query(`DELETE FROM events WHERE kind='fleet_muster' AND processed_at IS NULL
      AND payload->>'id'=$1`, [id]);
    await enqueue(c, 'fleet_muster', due, { id, leg });
  }
}
