/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  programmeMatches,
  programmeTape,
  fleetClock,
  type FlightRecord,
  type FlightProgramme,
  type ProgrammeChange,
  refusalDetail,
} from '@atg/shared';
import { config } from '../config.js';
import { meetingAt } from '../sim/lineCourse.js';
import { enqueue, type EventHandler } from '../sim/events.js';
import { combatTransaction } from './combatRules.js';
import { CommandError } from './planets.js';
import { quayOpening } from './quay.js';
import { flightSignature, programmeControl, stationParam } from './flightSignature.js';
import {assertIndependentFlight} from './fleetRoster.js';
import { denied, knownWaypoints, lockFlight, reviewSignature } from './flightSnapshot.js';
import { executeInstruction } from './flightSteps.js';

/** The public record deliberately excludes the owner's account and queue keys. */
function record(row: pg.QueryResultRow): FlightRecord {
  return {
    shipId: row.ship_id,
    id: row.id,
    signature: row.signature,
    phase: row.phase,
    progress: row.progress,
    wake: Number(row.wake),
    completed: Number(row.completed),
    anchor: row.anchor.getTime(),
    slot: Number(row.slot),
    due: row.waiting || (row.phase === 'meet' && meetingAt(row.progress.course, row.leader_line) === null)
      ? null : row.due_at?.getTime() ?? null,
    blocked: row.blocked,
    blockedDetail: row.blocked_detail,
    lastAction: row.last_action,
    lastAt: row.last_at?.getTime() ?? null,
  };
}
function absent(): never {
  throw new CommandError('not_found', notices.signedOrderNoLongerAvailable);
}
function shipKey(id: string) {
  const key = stationParam.safeParse({ id });
  if (!key.success) absent();
  return key.data.id;
}

export async function fleetProgrammes(pool: pg.Pool, player: string) {
  const { rows } = await pool.query(
    `SELECT p.*, l.line_course AS leader_line, (s.line_course->'held'->>'reason'<>'day' OR s.line_course->'held'->>'returning'='true') AS waiting
     FROM ship_programmes p JOIN ships s ON p.ship_id=s.id AND s.owner_id=p.player_id
     LEFT JOIN ships l ON p.phase='meet' AND l.id=(p.signature->>'leader')::uuid AND l.owner_id=p.player_id
     WHERE p.player_id=$1 ORDER BY p.anchor,p.ship_id`,
    [player],
  );
  return rows.map(record);
}

async function queue(c: pg.PoolClient, r: FlightRecord) {
  if (r.due === null) return;
  await enqueue(c, 'fleet_instruction', new Date(r.due), { shipId: r.shipId, id: r.id, wake: r.wake });
}

export function signFlight(
  pool: pg.Pool,
  player: string,
  id: string,
  value: FlightProgramme,
  now = gameNow(),
) {
  const validation = flightSignature.safeParse(value);
  if (!validation.success) denied(notices.checkApprovedRouteAmountsConditions);
  const signature = validation.data,
    shipId = shipKey(id);
  if (config.TIME_SCALE < fleetClock.MIN_SCALE || config.TIME_SCALE > fleetClock.MAX_SCALE)
    denied(notices.developmentSpeedExceedsSchedulingRange);
  return combatTransaction(pool, async (c) => {
    await knownWaypoints(c, player, signature);
    const ctx = await lockFlight(c, player, shipId, signature, now);
    if (!ctx) absent();
    if ((await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1 FOR UPDATE', [shipId])).rowCount)
      denied(notices.stopPreviousOrdersSigningReplacement);
    await assertIndependentFlight(c,shipId);
    await reviewSignature(ctx, signature);
    const {
      rows: [row],
    } = await c.query(
      `INSERT INTO ship_programmes(ship_id,player_id,strategy,signature,anchor,period_days,slot,phase,progress,due_at)
       VALUES($1,$2,$3,$4,$5,$6,0,$7,$8,$5) RETURNING *`,
      [
        shipId,
        player,
        signature.kind,
        signature,
        new Date(now),
        signature.period,
        programmeTape(signature)[0]!.kind,
        { index: 0 },
      ],
    );
    const created = record(row);
    await queue(c, created);
    return created;
  });
}

/** Locking the hull first serialises with takeovers. A second press on the
 * same revision is stale. No order changes movement already paid for. */
export function amendFlight(
  pool: pg.Pool,
  player: string,
  id: string,
  value: ProgrammeChange,
  now = gameNow(),
) {
  const change = programmeControl.safeParse(value);
  if (!change.success) denied(notices.readCurrentOrderIssuingCommand);
  const action = change.data,
    shipId = shipKey(id);
  return combatTransaction(pool, async (c) => {
    if (
      !(await c.query('SELECT 1 FROM ships WHERE id=$1 AND owner_id=$2 FOR UPDATE', [shipId, player]))
        .rowCount
    )
      absent();
    const {
      rows: [row],
    } = await c.query(
      'SELECT * FROM ship_programmes WHERE ship_id=$1 AND player_id=$2 AND id=$3 FOR UPDATE',
      [shipId, player, action.id],
    );
    if (!row) absent();
    const r = record(row);
    if (r.wake !== action.wake) denied(notices.tapeAdvancedReviewLatestPosition);
    if (action.command === 'stop') {
      await c.query('DELETE FROM ship_programmes WHERE ship_id=$1 AND id=$2', [shipId, r.id]);
      return null;
    }
    await assertIndependentFlight(c,shipId);
    if ((await c.query("SELECT FROM ships WHERE id=$1 AND line_course ? 'held'", [shipId])).rowCount)
      denied(notices.lineHeld);
    if (!r.blocked) denied(notices.currentOrderAlreadyActive);
    const resumed = { ...r, blocked: null, blockedDetail: null, wake: r.wake + 1, due: Math.max(now, r.lastAt ?? r.anchor) };
    await save(c, resumed, r.wake);
    return resumed;
  });
}

async function save(c: pg.PoolClient, r: FlightRecord, expected: number) {
  const updated = await c.query(
    `UPDATE ship_programmes SET wake=$1,phase=$2,progress=$3,due_at=$4,blocked=$5,
       completed=$6,slot=$7,last_action=$8,last_at=$9,blocked_detail=$13
       WHERE ship_id=$10 AND id=$11 AND wake=$12`,
    [
      r.wake,
      r.phase,
      r.progress,
      r.due === null ? null : new Date(r.due),
      r.blocked,
      r.completed,
      r.slot,
      r.lastAction,
      r.lastAt === null ? null : new Date(r.lastAt),
      r.shipId,
      r.id,
      expected,
      r.blocked === null ? null : r.blockedDetail ?? null,
    ],
  );
  if (updated.rowCount !== 1) throw Error('Concurrent modification under flight lock');
  await queue(c, r);
}

export const fleetInstruction: EventHandler = async (c, event) => {
  const { id, wake, shipId } = event.payload;
  if (
    typeof id !== 'string' ||
    typeof shipId !== 'string' ||
    typeof wake !== 'number' ||
    !Number.isSafeInteger(wake) ||
    !stationParam.safeParse({ id }).success ||
    !stationParam.safeParse({ id: shipId }).success
  )
    return;
  const now = event.dueAt.getTime();
  const {
    rows: [preview],
  } = await c.query('SELECT * FROM ship_programmes WHERE ship_id=$1 AND id=$2 AND wake=$3 AND due_at=$4', [
    shipId,
    id,
    wake,
    event.dueAt,
  ]);
  if (!preview) return;
  const ctx = await lockFlight(c, preview.player_id, shipId, preview.signature, now);
  if (!ctx || ctx.ship.line_course?.held) return;
  const {
    rows: [current],
  } = await c.query('SELECT * FROM ship_programmes WHERE ship_id=$1 AND id=$2 FOR UPDATE', [shipId, id]);
  if (!current) return;
  const r = record(current);
  if (!programmeMatches(r, ctx.ship.owner_id, current.player_id, id, wake, now)) return;
  if (r.phase === 'meet' && ctx.leader?.line_course) {
    const leader = ctx.leader.line_course;
    const at = meetingAt(r.progress.course, leader);
    if (at === null || (at !== undefined && at > now)) {
      // A departure will replace this wake. Keep a check if the captain
      // cancels the leader's leg or loses the ship while it is waiting.
      await save(c, { ...r, wake: r.wake + 1, due: at ?? now + leader.dayMs }, r.wake);
      return;
    }
  }
  await c.query('SAVEPOINT flight_service');
  let next: FlightRecord;
  try {
    await assertIndependentFlight(c,shipId);
    next = await executeInstruction(ctx, r);
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    await c.query('ROLLBACK TO SAVEPOINT flight_service');
    // @spec docs/BACKLOG.md#O5-23. A slow quay delays the order, it never stops it.
    const opensAtMs = quayOpening(error);
    next = opensAtMs !== null ? { ...r, due: opensAtMs, wake: r.wake + 1 } : {
      ...r,
      due: null,
      blocked: error.message.slice(0, 500),
      blockedDetail: refusalDetail(error.refusal),
      wake: r.wake + 1,
    };
  }
  await c.query('RELEASE SAVEPOINT flight_service');
  await save(c, next, r.wake);
};
