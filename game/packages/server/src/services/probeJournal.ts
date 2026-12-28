/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import { calendarSql } from '../sim/devClock.js';
import type pg from 'pg';
import { evalJunkAmount, isLiveJunk, type ProbeJournal } from '@atg/shared';
import { config } from '../config.js';
import {
  combineVisits, encounterRows, readEncounters, type Encounter, type Reading,
} from '../sim/probeJournal.js';
import { trackPoint, type Track } from '../sim/probePassages.js';
import { spentProbe } from '../sim/shipDrain.js';
import { sightCircles } from './world.js';

/** The only use of today's subject for a closed reading. Do not copy its
 * name, position or any other present attribute into the returned picture. */
async function liveSubjects(c: pg.PoolClient, owner: string, ids: string[], ms: number) {
  const live = new Set<string>();
  if (!ids.length) return live;
  const circles = await sightCircles(c, owner);
  const { rows } = await c.query<{
    subject: string; path: Track; direct: boolean; tonnes: number | null; as_of: number | null;
  }>(`SELECT subject,path,owner_id=$1::uuid OR facts->'shared' ? ($1::uuid)::text OR
      (family='gate' AND EXISTS (
        SELECT FROM active_planet_shares sh WHERE sh.guest_id=$1 AND sh.kind='planet'
          AND facts->'ends' ? sh.body_id::text
      )) AS direct,
      (facts->>'amount')::float8 AS tonnes,(facts->>'asOfMs')::float8 AS as_of
    FROM probe_tracks WHERE end_ms IS NULL AND subject=ANY($2::uuid[])`, [owner, ids]);
  for (const row of rows) {
    if (row.tonnes !== null && !isLiveJunk(evalJunkAmount(row.tonnes, row.as_of!, ms, config.TIME_SCALE))) continue;
    const point = trackPoint(row.path, ms);
    if (row.direct || circles.some(s => Math.hypot(s.x - point.x, s.y - point.y) <= s.radius)) live.add(row.subject);
  }
  return live;
}

/** One read snapshot for the bearer, ownership, book and live comparison.
 * Looking at a book never creates or prolongs a sighting. */
export async function readProbeJournal(
  pool: pg.Pool, viewer: string, id: string, nowMs?: number,
): Promise<ProbeJournal | null> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: [holder] } = await c.query(
      `SELECT s.*,b.probe_id,${calendarSql()} AS observed FROM probe_books b JOIN ships s ON s.id=b.bearer_id
       WHERE b.probe_id=$1 AND s.owner_id=$2 AND s.status<>'derelict' AND (
         (s.id=b.probe_id AND s.hull_category='probe') OR
         s.cradled_probes @> jsonb_build_array(jsonb_build_object('id',b.probe_id::text)))`, [id, viewer],
    );
    const ms = nowMs ?? holder?.observed.getTime();
    if (!holder || spentProbe(holder, ms)) {
      await c.query('COMMIT');
      return null;
    }
    const saved = await c.query<Reading>(
      'SELECT * FROM probe_journal WHERE probe_id=$1 AND last_ms <= $2', [id, ms],
    );
    const open = await c.query<Encounter>(
      `${encounterRows} WHERE p.subject=$1 AND w.entered AND w.entry_ms <= $2`, [id, ms],
    );
    const visits = combineVisits([...saved.rows, ...await readEncounters(c, open.rows, ms, true)]);
    const live = await liveSubjects(c, viewer, visits.map(v => v.subject), ms);
    await c.query('COMMIT');
    return {
      probeId: holder.probe_id,
      entries: visits.sort((a, b) => b.last_ms - a.last_ms || a.subject.localeCompare(b.subject))
        .map(row => ({ ...row.picture, firstSeenMs: row.first_ms, lastSeenMs: row.last_ms,
          inSight: live.has(row.subject) })),
    };
  } catch (reason) {
    await c.query('ROLLBACK');
    throw reason;
  } finally { c.release(); }
}
