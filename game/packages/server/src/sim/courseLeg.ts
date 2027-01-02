/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §20/21 | docs/SCHEMA.md §101 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/9/12/14/20/21 | docs/DESIGN_GUIDE.md §9.1 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import type pg from 'pg';
import type { FlightDestination, FlightTurn, Plot } from '@atg/shared';
import { CommandError } from '../services/planets.js';
import { notices } from '../messages/catalogue.js';
import { leaveSortie } from '../services/pursuitWatch.js';
import { formation, onStationHp } from './convoy.js';
import { evaluatedSlots, transitHullHp, type ShipRow } from './shipDrain.js';
import { tankInFlight } from './paidLeg.js';
import { bodyGrid } from './hazardGrid.js';
import { type LineWorld, LINE_RADIUS_PC } from '@atg/shared';
import { stopBeforeTurn, type LineCourse } from './lineCourse.js';
import type { GameEvent } from './events.js';

/** A leg id distinguishes even two identical orders in one millisecond.
 * Unstamped events remain valid for stationary hulls and old flights only. */
export function currentLeg(ship: ShipRow, event: GameEvent): boolean {
  return event.payload.legId === (ship.status === 'transit' ? ship.flight_leg?.id : undefined);
}

export function checkCourse(ship: ShipRow, dest: FlightDestination, now: number, manual: boolean) {
  const turning = ship.status === 'transit';
  if ((dest.legId && (!turning || dest.legId !== ship.flight_leg?.id)) || (turning && dest.from))
    throw new CommandError('not_available', notices.courseReplaced);
  if (!turning) return false;
  if (!manual || ship.follow_ship_id || ship.docked_body_id || ship.hover_body_id)
    throw new CommandError('not_available', notices.courseManualOnly);
  if (!ship.flight_leg || !ship.departed_at || !ship.arrives_at ||
      ship.origin_x == null || ship.origin_y == null || ship.dest_x == null || ship.dest_y == null ||
      now >= new Date(ship.arrives_at).getTime())
    throw new CommandError('not_available', notices.courseAwaitArrival);
  if (now < new Date(ship.departed_at).getTime())
    throw new CommandError('not_available', notices.courseReplaced);
  return true;
}

/** Single turn boundary for the segment toll (FLIGHT §21). The caller
 * holds the timeline, hull and formation locks. Evaluate against the old
 * geometry before the new manoeuvre. The normal departure writes the
 * locked hull's revised fuel and HP. Any refusal rolls everything back. */
export async function settleFlownLeg(
  c: pg.PoolClient, ship: ShipRow, point: Plot, now: number,
): Promise<FlightTurn> {
  const course: LineCourse | null = ship.line_course;
  if (course) {
    // A turn cannot skip a stop already reached while the worker is late.
    // Only the part actually flown can block it. Never inspect a future alarm.
    const { rows } = await c.query<LineWorld & { due_at: Date }>(
      `SELECT id,x,y,name,due_at FROM bodies CROSS JOIN
        (SELECT due_at FROM events WHERE kind='line_watch' AND processed_at IS NULL
           AND payload->>'wave'=$5 AND due_at<=$6 ORDER BY due_at LIMIT 1) watch
        WHERE body_type='planet' AND config->>'annihilated' IS NULL
        AND ${bodyGrid} AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4`,
      [Math.min(ship.origin_x, point.x) - LINE_RADIUS_PC, Math.max(ship.origin_x, point.x) + LINE_RADIUS_PC,
       Math.min(ship.origin_y, point.y) - LINE_RADIUS_PC, Math.max(ship.origin_y, point.y) + LINE_RADIUS_PC,
       course.wave, new Date(now)]);
    if (rows[0] && stopBeforeTurn(course, {
      depart: new Date(ship.departed_at).getTime(), arrival: new Date(ship.arrives_at).getTime(),
      bends: ship.flight_leg.bends,
    }, rows, rows[0].due_at.getTime(), now))
      throw new CommandError('not_available', notices.courseClockBehind);
  }
  const removed = await c.query<{ kind: string; due_at: Date }>(
    `DELETE FROM events WHERE processed_at IS NULL AND payload ? 'legId' AND payload->>'legId'=$1
      AND kind IN ('ship_arrival','combat_contact','combat_crossing','survival_low','survival_out')
      RETURNING kind,due_at`, [ship.flight_leg.id],
  );
  // A turn cannot skip a due interception or impact while the worker catches up.
  if (removed.rows.some(e => e.kind.startsWith('combat_') && e.due_at.getTime() <= now))
    throw new CommandError('not_available', notices.courseClockBehind);

  await leaveSortie(c, ship.id);
  const fuel = evaluatedSlots(ship, now), unburned = tankInFlight(ship, now)?.unburned ?? {};
  const hp = await transitHullHp(c, ship, now, point);
  // A due impact belongs to the worker, which also files the loss report.
  if (hp <= 0 && ship.hull_category !== 'personal')
    throw new CommandError('not_available', notices.courseClockBehind);
  // The host's toll has just advanced each escort's paid-through instant.
  for (const guest of await formation(c, ship)) {
    if (guest.status !== 'hovering') continue;
    const escortHp = await onStationHp(c, guest, ship, now, point);
    await c.query('UPDATE ships SET hull_hp=$2,hull_as_of=$3,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0 WHERE id=$1',
      [guest.id, escortHp, new Date(now)]);
  }
  Object.assign(ship, {
    // The tank is real from here on. The old leg must not count a second time.
    fuel, fuel_as_of: new Date(now), fuel_rate_u_per_day: 0, flight_leg: null,
    hull_hp: hp, hull_as_of: new Date(now), hull_wear_hp_per_day: 0,
  });
  return { ...point, unburned };
}
