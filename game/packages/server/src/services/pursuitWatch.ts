/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §20/23/24 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type pg from 'pg';
import type { LegBend, SortieSignal } from '@atg/shared';
import { enqueue, type GameEvent } from '../sim/events.js';
import type { ShipRow } from '../sim/shipDrain.js';
import { hullPoint } from './combatHulls.js';
import { combatMs } from './combatRules.js';
import { knownEnemy } from './fleetObjective.js';
import type { Scope } from './fleetRadar.js';
import { detectionSpan, firstBlackout } from './radarInterval.js';
import { CommandError } from './planets.js';

/** Instants at which a track stops being a straight line at one speed. */
function boundaries(row: ShipRow | undefined): number[] {
  const ship = row?.leader ?? row;
  if (ship?.status !== 'transit' || !ship.arrives_at) return [];
  const bends: LegBend[] = ship.flight_leg?.bends ?? [];
  return [...bends.map((b) => b.atMs), combatMs(ship.arrives_at)];
}
export function breakInSight(target: ShipRow, scopes: Scope[], from: number, until: number) {
  const spans: [number, number][] = [];
  for (const scope of scopes) {
    const times = [
      from,
      ...[...boundaries(target), ...boundaries(scope.motion)]
        .filter((t) => t > from && t < until)
        .sort((a, b) => a - b),
      until,
    ];
    const relative = (t: number) => {
      const eye = scope.motion ? hullPoint(scope.motion, t) : scope;
      const prey = hullPoint(target, t);
      return { x: prey.x - eye.x, y: prey.y - eye.y };
    };
    for (let i = 1; i < times.length; i++) {
      const a = times[i - 1]!,
        b = times[i]!;
      const span = detectionSpan(relative(a), relative(b), scope.radius);
      if (span) spans.push([a + (b - a) * span[0], a + (b - a) * span[1]]);
    }
  }
  return firstBlackout(from, until, spans);
}

export async function finishSortie(
  c: pg.PoolClient,
  id: string,
  state: Exclude<SortieSignal, 'flying'>,
  battleId?: string,
) {
  const { rowCount } = await c.query(
    "UPDATE fleet_expeditions SET outcome=$2,scan_at=NULL,joined_engagement_id=$3 WHERE id=$1 AND outcome='flying'",
    [id, state, battleId ?? null],
  );
  if (rowCount)
    await c.query('UPDATE fleet_passages SET released=true WHERE expedition_id=$1 AND NOT released', [id]);
  return !!rowCount;
}

/** A manual turn takes this hull out of its expedition. Its paid arrival no
 * longer exists, so the muster must not wait for it. The caller holds the
 * hull. Lock the expedition before its passages, as a pursuit stop does. */
export async function leaveSortie(c: pg.PoolClient, shipId: string) {
  const { rows } = await c.query<{ id: string }>(
    `SELECT id FROM fleet_expeditions WHERE id IN(
       SELECT expedition_id FROM fleet_passages WHERE ship_id=$1 AND NOT released) ORDER BY id FOR UPDATE`,
    [shipId],
  );
  for (const { id } of rows) {
    await c.query('UPDATE fleet_passages SET released=true WHERE expedition_id=$1 AND ship_id=$2', [id, shipId]);
    const others = await c.query('SELECT FROM fleet_passages WHERE expedition_id=$1 AND NOT released LIMIT 1', [id]);
    if (!others.rowCount) await finishSortie(c, id, 'stopped');
  }
}

/** Sensor predictions stay in the event queue. Do not send future contact
 * times to the browser or price a flight to the target's secret endpoint. */
export async function armTracking(c: pg.PoolClient, id: string, now: number, scheduled?: GameEvent) {
  const {
    rows: [m],
  } = await c.query(
    "SELECT * FROM fleet_expeditions WHERE id=$1 AND kind='vengeance' AND outcome='flying' FOR UPDATE",
    [id],
  );
  if (!m || combatMs(m.started_at) > now || combatMs(m.due_at) < now) return;
  if (scheduled && (!m.scan_at || combatMs(m.scan_at) !== now || m.leg !== scheduled.payload.leg)) return;
  if (m.scan_at && combatMs(m.scan_at) < now) {
    await finishSortie(c, id, 'lost');
    return;
  }
  let trace;
  try {
    trace = await knownEnemy(c, m.owner_id, m.sighting_id, now);
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    await finishSortie(c, id, error.code === 'not_found' ? 'lost' : 'refused');
    return;
  }
  const deadline = combatMs(m.due_at);
  const gap = breakInSight(trace.target, trace.scopes, now, deadline);
  if (gap !== null && gap <= now) {
    await finishSortie(c, id, 'lost');
    return;
  }
  if ((m.scan_at ? combatMs(m.scan_at) : null) === gap) return;
  const scan = gap === null ? null : new Date(gap);
  await c.query('UPDATE fleet_expeditions SET scan_at=$2 WHERE id=$1', [id, scan]);
  if (scan) await enqueue(c, 'pursuit_scan', scan, { id, leg: m.leg });
}

export async function refreshTracking(c: pg.PoolClient, owner: string, when: number) {
  if (!owner) return;
  const { rows } = await c.query(
    `SELECT e.id FROM fleet_expeditions e JOIN hostile_sightings w ON e.sighting_id=w.id
    WHERE e.kind='vengeance' AND e.outcome='flying' AND (e.owner_id=$1 OR w.attacker_id=$1)
    AND EXISTS(SELECT FROM fleet_passages p WHERE p.expedition_id=e.id AND NOT p.released)
    ORDER BY e.id`,
    [owner],
  );
  for (const mission of rows) await armTracking(c, mission.id, when);
}

export async function onPursuitScan(c: pg.PoolClient, event: GameEvent) {
  await armTracking(c, String(event.payload.id), event.dueAt.getTime(), event);
}
