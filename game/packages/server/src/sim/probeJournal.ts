/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import type pg from 'pg';
import {
  hullRadar, isLiveJunk, POST_MAX, PROBE_SCAN_PC, PROBE_TELESCOPE_LEVEL, SIGNAL_MIRROR_SCAN_PC,
  telescopeRangePc, type ProbePicture,
} from '@atg/shared';
import { config } from '../config.js';
import { crossingWindows, debrisEndMs, trackPoint, type Track } from './probePassages.js';
import { probePicture, type ChartTrack } from './probeReading.js';

const batch = 256;
const maxRadius = hullRadar({ hullCategory: 'probe', probeLevel: PROBE_TELESCOPE_LEVEL }).radiusPc;
const maxHullSight = Math.max(maxRadius, SIGNAL_MIRROR_SCAN_PC.enhanced);
// A crew can reach full service, and one holder can add a sight bonus.
const maxOpticalSight = telescopeRangePc(3, 1 + POST_MAX);

/** A change can come from either end. Neither the planned route nor a
 * future encounter belongs in a player's journal. */
export interface Crossing {
  observer: string;
  target: string;
  level: number;
  probe: Track;
  other: Track;
  start_ms: number;
  end_ms: number | null;
  debris: { amount: number; asOfMs: number } | null;
}

export function planWindows(pair: Crossing) {
  const { observer, target, level, probe, other, start_ms, end_ms, debris } = pair;
  const radius = hullRadar({ hullCategory: 'probe', probeLevel: level }).radiusPc;
  if (debris && !isLiveJunk(debris.amount)) return [];
  const end = debris
    ? Math.min(end_ms ?? Infinity, debrisEndMs(debris.amount, debris.asOfMs, config.TIME_SCALE))
    : end_ms;
  return crossingWindows(probe, other, radius, start_ms, end)
    // A clipped point at a version change has no visible interval on
    // this side. Never replace the departing picture with the next state.
    .filter(w => w.first !== w.last || (w.first !== start_ms && w.last !== end))
    .map(w => ({ observer, target, entry_ms: w.first, exit_ms: w.last }));
}

// A parameterised spatial lookup in each direction. Matching a fresh pair
// twice would be especially expensive when commissioning many hulls at once.
function candidates(changed: 'p' | 't') {
  const other = changed === 'p' ? 't' : 'p';
  const edge = (axis: 'x' | 'y', high: boolean) => {
    const path = changed + '.path';
    const reach = changed === 'p'
      ? "(CASE WHEN (p.facts->>'probe_level')::int >= $3 THEN $2::float8 ELSE $4::float8 END)"
      : '$2::float8';
    return `${high ? 'greatest' : 'least'}((${path}->>'${axis}')::float8,
      (${path}#>>'{flight,to,${axis}}')::float8) ${high ? '+' : '-'} ${reach}`;
  };
  return `SELECT p.seq AS observer,t.seq AS target,(p.facts->>'probe_level')::int AS level,
           p.path AS probe,t.path AS other,greatest(p.start_ms,t.start_ms) AS start_ms,
           least(p.end_ms,t.end_ms) AS end_ms,CASE WHEN t.family='junk' THEN t.facts END AS debris
    FROM probe_tracks ${changed}
    CROSS JOIN LATERAL (
      SELECT * FROM probe_tracks q
       WHERE q.bounds && box(point(${edge('x', false)},${edge('y', false)}),
                             point(${edge('x', true)},${edge('y', true)}))
         AND NOT q.pending
         ${other === 'p' ? 'AND q.watching AND q.seq<>ALL($1::bigint[])' : ''}
         AND (q.end_ms IS NULL OR q.end_ms>${changed}.start_ms)
         AND (${changed}.end_ms IS NULL OR ${changed}.end_ms>q.start_ms)
       OFFSET 0
    ) ${other}
    WHERE ${changed}.seq=ANY($1::bigint[]) AND p.watching AND p.subject<>t.subject
      AND (t.family<>'hull' OR (t.owner_id IS DISTINCT FROM p.owner_id
                                 AND (t.facts->>'hull_category'<>'personal' OR t.facts->>'status'='derelict')))
      AND EXISTS (SELECT FROM probe_books b WHERE b.probe_id=p.subject)`;
}

async function plan(c: pg.PoolClient, now: number) {
  while (true) {
    const { rows } = await c.query<{ seq: string }>(
      `UPDATE probe_tracks SET pending=false WHERE seq IN (
         SELECT seq FROM probe_tracks WHERE pending AND start_ms <= $1 ORDER BY start_ms,seq LIMIT $2
       ) RETURNING seq`, [now, batch],
    );
    if (!rows.length) return;
    // Even a single very long route may intersect many boxes. Bound the
    // number of pairs returned to the worker in any one fetch.
    await c.query(`DECLARE journal_pairs NO SCROLL CURSOR FOR
      ${candidates('p')} UNION ALL ${candidates('t')}`, [rows.map(r => r.seq), maxRadius, PROBE_TELESCOPE_LEVEL, PROBE_SCAN_PC]);
    while (true) {
      const pairs = await c.query<Crossing>(`FETCH FORWARD ${batch} FROM journal_pairs`);
      const windows = pairs.rows.flatMap(planWindows);
      if (windows.length) {
        await c.query(`INSERT INTO probe_passages(observer,target,entry_ms,exit_ms)
          SELECT * FROM jsonb_to_recordset($1) AS w(observer bigint,target bigint,entry_ms float8,exit_ms float8)
          ON CONFLICT DO NOTHING`, [JSON.stringify(windows)]);
      }
      if (pairs.rows.length < batch) break;
    }
    await c.query('CLOSE journal_pairs');
    if (rows.length < batch) return;
  }
}

export interface Reading {
  probe_id: string;
  family: ChartTrack['family'];
  subject: string;
  first_ms: number;
  last_ms: number;
  picture: ProbePicture;
}

/** Preserve the earliest sight, never merge older, higher-grade fields
 * into a newer reading. Two ends of a gate have one subject. */
export function combineVisits(batch: Reading[]) {
  const last = new Map<string, Reading>();
  for (const visit of batch) {
    const key = [visit.probe_id, visit.family, visit.subject].join('/');
    const old = last.get(key);
    last.set(key, old ? {
      ...(visit.last_ms >= old.last_ms ? visit : old), first_ms: Math.min(old.first_ms, visit.first_ms),
    } : visit);
  }
  return [...last.values()];
}

export interface Encounter {
  observer: string;
  target: string;
  entry_ms: number;
  exit_ms: number | null;
  probe: ChartTrack;
  other: ChartTrack;
}

/** Re-evaluate the lazy quantities of a still open watch on demand.
 * Never follow a subject beyond the saved version of that encounter. */
export const encounterRows = `SELECT w.observer,w.target,w.entry_ms,
    least(w.exit_ms,p.end_ms,t.end_ms) AS exit_ms,
    to_jsonb(p) AS probe,to_jsonb(t) AS other
  FROM probe_passages w JOIN probe_tracks p ON p.seq=w.observer
    JOIN probe_tracks t ON t.seq=w.target`;

/** A point lookup per reading that needs another instrument. Never
 * enumerate the captain's fleet to grade a local encounter. The service
 * rate of a telescope can vary, so let its actual crew decide its range. */
async function supportingTracks(
  c: pg.PoolClient, visits: Encounter[], instants: number[],
): Promise<ChartTrack[][]> {
  const sources: ChartTrack[][] = visits.map(() => []);
  const requests = visits.flatMap(({ probe, other }, slot) => {
    const data = other.facts;
    const planet = data.body_type === 'planet';
    const ship = other.family === 'hull';
    const small = (probe.facts.probe_level ?? 1) < PROBE_TELESCOPE_LEVEL;
    // A close probe already reads the full planet. Black holes and
    // wrecks have a single public reading at every grade.
    if (data.body_type === 'black_hole' || data.status === 'derelict' ||
        (planet && (small || other.owner_id === probe.owner_id))) return [];
    return [{
      slot, captain: probe.owner_id, ...trackPoint(other.path, instants[slot]!),
      ms: instants[slot], optics: other.family !== 'gate',
      nearby: planet || (ship && small), planet,
      sites: data.ends ?? (data.docked_body_id ? [data.docked_body_id] : []),
      star: data.body_type === 'star' ? other.subject : null,
    }];
  });
  if (!requests.length) return sources;
  const { rows } = await c.query<ChartTrack & { slot: number }>(
    `SELECT i.slot,t.subject,t.family,t.owner_id,t.start_ms,t.end_ms,t.path,t.facts
     FROM jsonb_to_recordset($1) i(slot int,captain uuid,x float8,y float8,ms float8,
       optics boolean,nearby boolean,planet boolean,sites uuid[],star text)
     CROSS JOIN LATERAL (
       SELECT q.* FROM probe_tracks q
       WHERE i.optics AND q.family='body' AND (q.facts->>'telescope')::int>0
         AND q.bounds && box(point(i.x-$4::float8,i.y-$4),point(i.x+$4,i.y+$4))
         AND (q.owner_id=i.captain OR q.facts->'guests' ? i.captain::text)
       UNION ALL
       SELECT q.* FROM probe_tracks q
       WHERE i.nearby AND q.family='hull' AND q.owner_id=i.captain
         AND q.bounds && box(point(i.x-$2::float8,i.y-$2),point(i.x+$2,i.y+$2))
         AND (i.planet OR (q.watching AND (q.facts->>'probe_level')::int >= $3))
       UNION ALL
       SELECT q.* FROM probe_tracks q WHERE q.family='body' AND q.subject=ANY(i.sites)
       UNION ALL
       SELECT q.* FROM probe_tracks q WHERE q.family='hull' AND q.facts->>'harvesting_star_id'=i.star
       OFFSET 0
     ) t WHERE t.start_ms<=i.ms AND (t.end_ms IS NULL OR t.end_ms>=i.ms)`,
    [JSON.stringify(requests), maxHullSight, PROBE_TELESCOPE_LEVEL, maxOpticalSight],
  );
  for (const row of rows) sources[row.slot]!.push(row);
  return sources;
}

/** The instant is checked separately for every version, including during
 * catch-up. A reader can see a live quantity only inside an open visit. */
export async function readEncounters(c: pg.PoolClient, visits: Encounter[], now: number, live = false) {
  const instants = visits.map(v => v.exit_ms !== null && v.exit_ms <= now ? v.exit_ms : live ? now : v.entry_ms);
  const sources = await supportingTracks(c, visits, instants);
  return visits.map(({ probe, other, entry_ms, exit_ms }, index): Reading => {
    const at = instants[index]!;
    return {
      probe_id: probe.subject, family: other.family, subject: other.subject, first_ms: entry_ms, last_ms: at,
      picture: probePicture(probe, other, at, sources[index]!, exit_ms === at && entry_ms < at),
    };
  });
}

async function consume(c: pg.PoolClient, now: number) {
  while (true) {
    const { rows } = await c.query<Encounter>(
      `${encounterRows} WHERE w.due_ms <= $1 ORDER BY w.due_ms,w.observer,w.target LIMIT $2`, [now, batch],
    );
    if (!rows.length) return;
    const readings = await readEncounters(c, rows.filter(v =>
      (v.exit_ms === null || v.entry_ms <= v.exit_ms) &&
      v.entry_ms !== v.probe.end_ms && v.entry_ms !== v.other.end_ms), now);
    if (readings.length) {
      await c.query(`INSERT INTO probe_journal(probe_id,family,subject,first_ms,last_ms,picture)
        SELECT b.probe_id,r.family,r.subject,r.first_ms,r.last_ms,r.picture
        FROM jsonb_to_recordset($1) AS r(probe_id uuid,family text,subject uuid,
          first_ms float8,last_ms float8,picture jsonb) JOIN probe_books b USING(probe_id)
        ON CONFLICT (probe_id,family,subject) DO UPDATE SET
          first_ms=least(probe_journal.first_ms,excluded.first_ms),
          last_ms=greatest(probe_journal.last_ms,excluded.last_ms),
          picture=CASE WHEN excluded.last_ms>=probe_journal.last_ms THEN excluded.picture
                       ELSE probe_journal.picture END`, [JSON.stringify(combineVisits(readings))]);
    }
    const keys = rows.map(({ observer, target, entry_ms, exit_ms }) => ({
      observer, target, entry_ms, done: exit_ms !== null && exit_ms <= now,
    }));
    await c.query(`WITH keys AS (
        SELECT * FROM jsonb_to_recordset($1) AS k(observer bigint,target bigint,entry_ms float8,done boolean)
      ), finished AS (
        DELETE FROM probe_passages w USING keys k WHERE k.done AND
          (w.observer,w.target,w.entry_ms)=(k.observer,k.target,k.entry_ms)
      ) UPDATE probe_passages w SET entered=true FROM keys k WHERE NOT k.done AND
          (w.observer,w.target,w.entry_ms)=(k.observer,k.target,k.entry_ms)`, [JSON.stringify(keys)]);
    if (rows.length < batch) return;
  }
}

/** With the worker's timeline lock. A short course may have been started,
 * bent and completed since the previous wake. Closed versions still take
 * part in planning until their last possible reading has been saved. */
export async function advanceProbeJournals(c: pg.PoolClient, now: number) {
  const { rows: [work] } = await c.query(`SELECT
    EXISTS (SELECT FROM probe_tracks WHERE pending AND start_ms <= $1) AS changed,
    EXISTS (SELECT FROM probe_tracks WHERE watching AND start_ms <= $1) AS watching,
    EXISTS (SELECT FROM probe_tracks WHERE end_ms <= $1) AS retired,
    EXISTS (SELECT FROM probe_passages WHERE due_ms <= $1) AS due`, [now]);
  if (work!.changed) {
    if (work!.watching) await plan(c, now);
    else await c.query('UPDATE probe_tracks SET pending=false WHERE pending AND NOT watching AND start_ms <= $1', [now]);
  }
  if (work!.retired) {
    // At read committed isolation, a later command may close another
    // version between clipping and cleanup. Delete only the set claimed
    // here. All members of the set are clipped before any are discarded.
    await c.query('UPDATE probe_tracks SET retiring=true WHERE end_ms <= $1 AND NOT pending', [now]);
    for (const side of ['observer', 'target']) {
      await c.query(`UPDATE probe_passages w SET exit_ms=t.end_ms FROM probe_tracks t
        WHERE w.${side}=t.seq AND t.retiring AND t.end_ms <= $1 AND (w.exit_ms IS NULL OR w.exit_ms>t.end_ms)`, [now]);
    }
  }
  if (work!.due || work!.changed || work!.retired) await consume(c, now);
  if (work!.retired) await c.query('DELETE FROM probe_tracks WHERE end_ms <= $1 AND retiring', [now]);
}
