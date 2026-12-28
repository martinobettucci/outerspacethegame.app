/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import type pg from 'pg';
import {
  INTEL_TIER_STRATEGIC, POST_MAX, RADAR_QUIET_MINUTES, SIGNAL_MIRROR_SCAN_PC,
  telescopeRangePc, type RadarReport,
} from '@atg/shared';
import { config } from '../config.js';
import { radarMail } from '../messages/radarMail.js';
import { enqueueContacts } from './events.js';
import { trackPoint, type Track } from './probePassages.js';
import { coveredBefore, entryTimes, groupWarnings, warningRange, type Arrival, type Optics } from './radarWatch.js';

const batch = 512;
const reach = Math.max(telescopeRangePc(INTEL_TIER_STRATEGIC, 1 + POST_MAX), SIGNAL_MIRROR_SCAN_PC.enhanced);
const passive = "processed_at IS NULL AND kind='combat_contact' AND payload ? 'radar'";

export interface RadarPair {
  radar: string;
  contact: string;
  scope: Optics;
  observer: Track;
  ship: Track;
  start_ms: number;
  end_ms: number | null;
}

export function planEntries(pair: RadarPair) {
  const { radar, contact, observer, ship, scope, start_ms, end_ms } = pair;
  return entryTimes(observer, ship, warningRange(scope), start_ms, end_ms)
    .map(crossing => ({ radar, contact, crossing }));
}

// A new instrument looks for hulls. A new course looks for instruments,
// excluding those already paired in this batch. The outer box belongs to
// the changed course, so the inner lookup can use the GiST index.
function candidates(instrument: boolean) {
  const a = instrument ? 'p' : 't';
  const b = instrument ? 't' : 'p';
  const edge = (axis: 'x' | 'y', high: boolean) =>
    `${high ? 'greatest' : 'least'}((${a}.path->>'${axis}')::float8,
      (${a}.path#>>'{flight,to,${axis}}')::float8) ${high ? '+' : '-'} ${instrument ? 'change.radius' : '$3::float8'}`;
  return `SELECT p.seq AS radar,t.seq AS contact,p.scope,p.path AS observer,t.path AS ship,
       greatest(p.start_ms,t.start_ms) AS start_ms,least(p.end_ms,t.end_ms) AS end_ms
    FROM unnest($1::bigint[],$2::float8[]) AS change(seq,radius)
    JOIN radar_tracks ${a} ON ${a}.seq=change.seq
    CROSS JOIN LATERAL (
      SELECT * FROM radar_tracks q
       WHERE q.bounds && box(point(${edge('x', false)},${edge('y', false)}),
                             point(${edge('x', true)},${edge('y', true)}))
         AND ${instrument ? 'q.target' : 'q.scope IS NOT NULL AND q.seq<>ALL($1::bigint[])'}
         AND NOT q.pending AND q.owner_id<>${a}.owner_id
         AND (q.path ? 'flight' OR ${a}.path ? 'flight')
         AND (q.end_ms IS NULL OR q.end_ms>${a}.start_ms)
         AND (${a}.end_ms IS NULL OR ${a}.end_ms>q.start_ms)
       OFFSET 0
    ) ${b}
    WHERE ${instrument ? 'p.scope IS NOT NULL' : 't.target'}`;
}

export async function planRadar(c: pg.PoolClient, now: number) {
  while (true) {
    const { rows } = await c.query<{ seq: string; scope: Optics | null }>(
      `UPDATE radar_tracks SET pending=false WHERE seq IN (
         SELECT seq FROM radar_tracks WHERE pending AND start_ms <= $1 ORDER BY start_ms,seq LIMIT $2
       ) RETURNING seq,scope`, [now, batch],
    );
    if (!rows.length) return;
    await c.query(`DECLARE radar_pairs NO SCROLL CURSOR FOR
      ${candidates(true)} UNION ALL ${candidates(false)}`,
    [rows.map(r => r.seq), rows.map(r => r.scope ? warningRange(r.scope) : 0), reach]);
    while (true) {
      const pairs = await c.query<RadarPair>(`FETCH FORWARD ${batch} FROM radar_pairs`);
      await enqueueContacts(c, pairs.rows.flatMap(planEntries));
      if (pairs.rows.length < batch) break;
    }
    await c.query('CLOSE radar_pairs');
    if (rows.length < batch) return;
  }
}

interface Due extends Omit<Arrival, 'x' | 'y' | 'last'> {
  radar: string;
  path: Track;
  start_ms: number;
}

// One candidate per viewer, visitor and instant. Keep formation members
// together across fetch boundaries, including after a long absence.
const entries = `SELECT DISTINCT ON (d.at_ms,p.owner_id,t.owner_id,coalesce(t.formation,t.subject),t.subject)
    d.at_ms AS crossing, p.owner_id AS viewer,t.owner_id AS owner,
    p.seq AS radar,p.name AS instrument,t.subject AS ship,t.name,t.captain,t.formation,t.path,t.start_ms
  FROM events e JOIN radar_tracks p ON p.seq=(e.payload->>'radar')::bigint
    JOIN radar_tracks t ON t.seq=(e.payload->>'contact')::bigint
    JOIN players v ON v.id=p.owner_id
    CROSS JOIN LATERAL (SELECT (e.payload->>'crossing')::float8 AS at_ms) d
  WHERE ${passive} AND due_at <= $1
    AND (p.end_ms IS NULL OR d.at_ms<=p.end_ms) AND (t.end_ms IS NULL OR d.at_ms<=t.end_ms)
    AND NOT EXISTS (SELECT FROM radar_links l WHERE l.family='friend'
      AND l.captain=least(p.owner_id,t.owner_id) AND l.link=greatest(p.owner_id,t.owner_id)
      AND l.start_ms<=d.at_ms AND (l.end_ms IS NULL OR l.end_ms>d.at_ms))
    AND NOT EXISTS (SELECT FROM radar_links a JOIN radar_links b USING(family,link)
      JOIN factions f ON f.id=a.link AND f.minted_at<=to_timestamp(d.at_ms/1000)
      WHERE a.family='faction' AND a.captain=p.owner_id AND b.captain=t.owner_id
        AND a.start_ms<=d.at_ms AND (a.end_ms IS NULL OR a.end_ms>d.at_ms)
        AND b.start_ms<=d.at_ms AND (b.end_ms IS NULL OR b.end_ms>d.at_ms))
  ORDER BY d.at_ms,p.owner_id,t.owner_id,coalesce(t.formation,t.subject),t.subject,p.subject`;

async function report(c: pg.PoolClient, due: Due[], scale: number) {
  if (!due.length) return;
  const arrivals = due.map((d, slot) => ({ slot, ...d, ...trackPoint(d.path, d.crossing), last: null as number | null }));
  // Only another instrument that covered the position just before entry
  // can suppress it. No single-tick or epsilon look-back.
  const { rows } = await c.query<{
    slot: number; last_ms: number | null; path: Track | null; scope: Optics; start_ms: number;
  }>(`SELECT d.slot,h.last_ms,q.path,q.scope,q.start_ms
       FROM jsonb_to_recordset($1) d(slot int,viewer uuid,owner_id uuid,ship uuid,radar bigint,
         x float8,y float8,crossing float8)
       LEFT JOIN radar_quiet h ON (h.viewer,h.owner_id,h.ship)=(d.viewer,d.owner_id,d.ship)
       LEFT JOIN LATERAL (
         SELECT path,scope,start_ms FROM radar_tracks r
         WHERE r.owner_id=d.viewer AND r.scope IS NOT NULL AND r.seq<>d.radar
           AND r.start_ms<d.crossing AND (r.end_ms IS NULL OR r.end_ms>=d.crossing)
           AND r.bounds && box(point(d.x-$2::float8,d.y-$2),point(d.x+$2,d.y+$2))
         OFFSET 0
       ) q ON true`, [JSON.stringify(arrivals.map(({ slot, viewer, owner, ship, radar, x, y, crossing }) =>
    ({ slot, viewer, owner_id: owner, ship, radar, x, y, crossing }))), reach]);
  const seen = new Set<number>();
  for (const q of rows) {
    if (seen.has(q.slot)) continue;
    const d = arrivals[q.slot]!;
    d.last = q.last_ms;
    if (q.path && coveredBefore(q.path, d.path, warningRange(q.scope), Math.max(q.start_ms, d.start_ms), d.crossing))
      seen.add(q.slot);
  }
  const lines = groupWarnings(arrivals.filter(d => !seen.has(d.slot)), scale);
  if (!lines.length) return;
  const letters = lines.map(({ first, ships }) => {
    const { viewer, owner, crossing, name, captain, instrument, x, y } = first;
    const radar: RadarReport = { crossing, name, captain, instrument, count: ships.length, x, y };
    return { viewer, owner_id: owner, ships, crossing, radar, ...radarMail(radar, 'en') };
  });
  await c.query(`WITH letters AS (
      SELECT * FROM jsonb_to_recordset($1) AS r(viewer uuid,owner_id uuid,ships uuid[],
        crossing float8,radar jsonb,title text,detail text)
    ), clocks AS (
      INSERT INTO radar_quiet(viewer,owner_id,ship,last_ms)
        SELECT viewer,owner_id,ship,max(crossing) FROM letters CROSS JOIN LATERAL unnest(ships) ship
        GROUP BY viewer,owner_id,ship
        ON CONFLICT (viewer,owner_id,ship) DO UPDATE SET last_ms=excluded.last_ms
    )
    INSERT INTO combat_reports(player_id,incident_id,event_at,kind,title,detail,radar)
      SELECT viewer,gen_random_uuid(),to_timestamp(crossing/1000),'contact',title,detail,radar
      FROM letters ORDER BY crossing,viewer`, [JSON.stringify(letters)]);
}

async function consume(c: pg.PoolClient, horizon: Date, scale: number) {
  await c.query(`DECLARE radar_entries NO SCROLL CURSOR FOR ${entries}`, [horizon]);
  let carry: Due[] = [];
  while (true) {
    const { rows } = await c.query<Due>(`FETCH FORWARD ${batch} FROM radar_entries`);
    const group = carry.concat(rows);
    if (rows.length < batch) {
      await report(c, group, scale);
      break;
    }
    const last = group.at(-1)!;
    let end = group.length;
    if (last.formation) {
      while (end && group[end - 1]!.crossing === last.crossing &&
        group[end - 1]!.viewer === last.viewer && group[end - 1]!.formation === last.formation) end--;
    }
    await report(c, group.slice(0, end), scale);
    carry = group.slice(end);
  }
  await c.query('CLOSE radar_entries');
  const done = await c.query(`UPDATE events SET processed_at=now() WHERE ${passive} AND due_at <= $1`, [horizon]);
  return done.rowCount ?? 0;
}

/** Commands can close both sides of a crossing in the same drain. This
 * passive part of combat_contact runs once their timeline is complete. */
export async function advanceRadar(c: pg.PoolClient, now: number, scale = config.TIME_SCALE) {
  const edge = now - RADAR_QUIET_MINUTES * 60_000 / scale;
  const horizon = new Date(now);
  const { rows: [work] } = await c.query(`SELECT
    EXISTS (SELECT FROM radar_tracks WHERE pending AND start_ms <= $1) AS changed,
    EXISTS (SELECT FROM radar_tracks WHERE end_ms <= $1) AS retired,
    EXISTS (SELECT FROM events WHERE ${passive} AND due_at <= $2) AS due,
    EXISTS (SELECT FROM radar_links WHERE end_ms <= $1) AS ended,
    EXISTS (SELECT FROM radar_quiet WHERE last_ms <= $3) AS expired`, [now, horizon, edge]);
  if (work!.changed) await planRadar(c, now);
  const count = work!.changed || work!.due ? await consume(c, horizon, scale) : 0;
  if (work!.retired) {
    // Preserve past entries across a turn or destruction. Cancel only
    // unflown roots for the exact versions retired in this transaction.
    await c.query(`WITH stale AS (
        DELETE FROM radar_tracks WHERE end_ms <= $1 AND NOT pending RETURNING seq
      )
      DELETE FROM events e USING stale s WHERE ${passive}
        AND (e.payload->>'radar'=s.seq::text OR e.payload->>'contact'=s.seq::text)`, [now]);
  }
  if (work!.ended) await c.query('DELETE FROM radar_links WHERE end_ms <= $1', [now]);
  if (work!.expired) await c.query('DELETE FROM radar_quiet WHERE last_ms <= $1', [edge]);
  return count;
}
