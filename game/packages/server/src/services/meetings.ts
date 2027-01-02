/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import {
  MEETING_LIMIT, MEETING_RECHECK_HOURS, meetingWindow,
  type MeetingDraft, type MeetingOrder, type MeetingReview,
} from '@atg/shared';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { gameNow } from '../sim/devClock.js';
import { chartInstant, enqueue, lockTimeline, type EventHandler } from '../sim/events.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { contactBlocked } from './comms.js';
import { lockSovereigns } from './diplomacyCore.js';
import { lockGround } from './hullLocks.js';
import { attackAtMeeting } from './meetingAttack.js';
import { accountShielded, takeBerths } from './meetingBerths.js';
import { cleared, meetingRoster, pointCovered, reviewFleet } from './meetingFleet.js';
import { flyTogether } from './meetingFlight.js';
import { closeMeeting, collectEscorts, landCommander } from './meetingReturn.js';
import {
  bothSigned, channelFor, recordDecision, signedSides, termsOf, unavailable, type Channel, type Meeting, type Side,
} from './meetingState.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';

type Conn = pg.PoolClient;
const changed = (): never => { throw new CommandError('not_available', notices.meetingChanged); };
const late = (): never => { throw new CommandError('not_available', notices.meetingLate); };
const valid = async (c: Conn, pair: Channel) => !(await contactBlocked(c, pair.player_a, pair.player_b));

export function readRoster(pool: pg.Pool, actor: string, channel: string) {
  return orderTransaction(pool, async c => {
    const pair = await channelFor(c, channel, actor);
    if (!await valid(c, pair)) unavailable();
    return meetingRoster(c, actor, gameNow());
  });
}

export function previewMeeting(pool: pg.Pool, actor: string, channel: string, draft: MeetingDraft) {
  return orderTransaction(pool, async c => {
    const pair = await channelFor(c, channel, actor);
    if (!await valid(c, pair)) unavailable();
    // Never use a preview to probe a distant point. Only this captain's
    // own chart, departure site and stores contribute to the answer.
    const now = gameNow();
    const { review } = await reviewFleet(c, actor, draft, now);
    return { ...review, ...(await accountShielded(c, actor, now) && { unshielded: true as const }) };
  });
}

async function room(c: Conn, ch: Channel, actor: string) {
  const { rows } = await c.query<{ player: string; total: number }>(
    `SELECT p.player,count(*)::int AS total FROM unnest($1::uuid[]) AS p(player)
      JOIN meetings m ON (m.player_a=p.player OR m.player_b=p.player)
      WHERE m.phase<>'ended' GROUP BY p.player`, [[ch.player_a, ch.player_b]],
  );
  if (rows.some(r => r.player === actor && r.total >= MEETING_LIMIT))
    throw new CommandError('not_available', notices.meetingLimit(MEETING_LIMIT));
  if (rows.some(r => r.total >= MEETING_LIMIT)) unavailable();
}

async function sign(c: Conn, m: Meeting, actor: string, roster: string[], home: MeetingReview['home']) {
  await c.query(
    `INSERT INTO meeting_sides(meeting_id,player_id,roster,home_id,home_name,home_x,home_y)
      VALUES($1,$2,$3,$4,$5,$6,$7)`, [m.id, actor, roster, home.id, home.name, home.x, home.y],
  );
}

async function offer(
  c: Conn, ch: Channel, actor: string, draft: MeetingDraft, now: number, previous?: Meeting,
) {
  const { terms, ships } = draft;
  const { x, y, date, limit } = terms;
  if (!await pointCovered(c, actor, terms, now)) throw new CommandError('not_available', notices.meetingPoint);
  const { review } = await reviewFleet(c, actor, draft, now);
  if (review.arrival > date) late();
  const window = meetingWindow(date, config.TIME_SCALE);
  const values = [ch.id, ch.player_a, ch.player_b, actor, x, y, limit, new Date(date),
    new Date(window.opens), new Date(window.closes), new Date(now)];
  const { rows: [m] } = previous
    ? await c.query<Meeting>(
      `UPDATE meetings SET proposer=$4,x=$5,y=$6,berths=$7,due_at=$8,opens_at=$9,closes_at=$10,
         changed_at=$11,revision=revision+1 WHERE channel_id=$1 AND player_a=$2 AND player_b=$3 AND id=$12
         RETURNING *`, [...values, previous.id])
    : await c.query<Meeting>(
      `INSERT INTO meetings(channel_id,player_a,player_b,proposer,x,y,berths,due_at,opens_at,closes_at,changed_at,phase)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'offered') RETURNING *`, values);
  if (!m) return changed();
  if (previous) await c.query('DELETE FROM meeting_sides WHERE meeting_id=$1', [m.id]);
  await sign(c, m, actor, ships, review.home);
  await recordDecision(c, m, actor, previous ? 'counter' : 'propose', now);
  await armExpiry(c, m);
  return m;
}

async function armExpiry(c: Conn, m: Meeting) {
  await c.query(`DELETE FROM events WHERE kind='meeting' AND processed_at IS NULL
    AND payload->>'meeting'=$1 AND payload ? 'expiry'`, [m.id]);
  await enqueue(c, 'meeting', m.closes_at, { meeting: m.id, revision: m.revision, expiry: true });
}

async function accept(c: Conn, m: Meeting, other: Side, actor: string, ships: string[], now: number) {
  const terms = termsOf(m);
  const own = await reviewFleet(c, actor, { terms, ships }, now);
  if (own.review.arrival > terms.date) late();
  if (!await pointCovered(c, m.proposer, terms, now)) unavailable();
  try {
    const theirs = await reviewFleet(c, m.proposer, { terms, ships: other.roster }, now);
    if (theirs.review.home.id !== other.home_id || theirs.review.arrival > terms.date) unavailable();
  } catch (error) {
    if (error instanceof CommandError) unavailable();
    throw error;
  }
  const { rows: [agreed] } = await c.query<Meeting>(
    "UPDATE meetings SET phase='agreed',revision=revision+1,changed_at=$2 WHERE id=$1 RETURNING *", [m.id, new Date(now)],
  );
  await sign(c, agreed!, actor, ships, own.review.home);
  await recordDecision(c, agreed!, actor, 'accept', now);
  await armExpiry(c, agreed!);
  return agreed!;
}

/** One check for the pair, independent of the number of ships. A pause
 * suspends the wait. The expiry edge is unconditional and separate. */
async function armCheck(c: Conn, m: Meeting, now: number) {
  const interval = Math.max(1, Math.round(gameDaysToRealMs(MEETING_RECHECK_HOURS / 24, config.TIME_SCALE)));
  const at = Math.min(now + interval, ...[+m.opens_at, +m.due_at, +m.closes_at].filter(t => t > now));
  if (at >= +m.closes_at) return;
  if ((await c.query(`SELECT FROM events WHERE kind='meeting' AND processed_at IS NULL
      AND payload->>'meeting'=$1 AND payload ? 'check' AND due_at>$2 LIMIT 1`, [m.id, new Date(now)])).rowCount) return;
  await enqueue(c, 'meeting', new Date(at), { meeting: m.id, revision: m.revision, check: true });
}

async function depart(c: Conn, m: Meeting, side: Side, now: number, signature?: string) {
  const terms = termsOf(m);
  const { review, route, clearance } = await reviewFleet(c, side.player_id, { terms, ships: side.roster }, now);
  if (review.home.id !== side.home_id || (signature !== undefined && review.review !== signature))
    throw new CommandError('not_available', notices.meetingReview);
  if (review.arrival > terms.date) late();
  if (signature === undefined && !cleared(side.clearance, clearance)) {
    await c.query(`UPDATE meeting_sides SET passage='ready' WHERE meeting_id=$1 AND player_id=$2`,
      [m.id, side.player_id]);
    return 'ready' as const;
  }
  const waiting = route.bills.some(b => b.waiting);
  if (!waiting) await flyTogether(c, m.id, route, review.home, false);
  await c.query(`UPDATE meeting_sides SET passage=$3,departed_at=$4,clearance=$5 WHERE meeting_id=$1 AND player_id=$2`,
    [m.id, side.player_id, waiting ? 'waiting' : 'away', waiting ? null : new Date(now), waiting ? (signature === undefined ? side.clearance : clearance) : null]);
  return waiting ? 'waiting' as const : 'away' as const;
}

export function meetingOrder(pool: pg.Pool, actor: string, channel: string, order: MeetingOrder) {
  return orderTransaction(pool, async c => {
    await lockTimeline(c, 'order');
    const ch = await channelFor(c, channel, actor, true);
    const { rows: [m] } = await c.query<Meeting>(
      "SELECT * FROM meetings WHERE player_a=$1 AND player_b=$2 AND phase<>'ended' FOR UPDATE",
      [ch.player_a, ch.player_b],
    );
    const actorShips = 'ships' in order ? order.ships : [];
    const sides = m ? await signedSides(c, m.id) : [];
    const mine = sides.find(s => s.player_id === actor);
    const other = sides.find(s => s.player_id !== actor);
    if (order.kind === 'propose') {
      if (m) changed();
      await room(c, ch, actor);
    } else if (!m || m.channel_id !== ch.id || m.id !== order.id || m.revision !== order.revision) changed();
    if (order.kind === 'attack') return attackAtMeeting(c, m!, sides, actor, order.review);
    if (order.kind === 'accept' && other) {
      // Only lock the other captain's signed ids. An input id cannot take
      // an unrelated hull lock by pretending to be one of our ships.
      const { rows } = await c.query(
        'SELECT id FROM ships WHERE (owner_id=$1 AND id=ANY($2::uuid[])) OR (owner_id=$3 AND id=ANY($4::uuid[]))',
        [actor, actorShips, other.player_id, other.roster],
      );
      await lockGround(c, { hulls: rows.map(s => s.id) });
    } else if (actorShips.length || order.kind === 'depart') {
      await lockGround(c, { hulls: order.kind === 'depart' ? mine?.roster : actorShips, owner: actor, port: order.kind === 'depart' });
    }
    const now = gameNow();
    await chartInstant(c, now);
    if (order.kind === 'withdraw' || order.kind === 'decline' || order.kind === 'return') {
      if (!m || (order.kind === 'return') !== (mine?.passage === 'away')) return changed();
      if (m.phase === 'offered' && (order.kind === 'decline') === (m.proposer === actor)) changed();
      await closeMeeting(c, m, sides, now, order.kind, actor);
      return { id: m.id, revision: m.revision + 1 };
    }
    if (!await valid(c, ch) || (m && now >= +m.closes_at)) unavailable();
    if (order.kind === 'depart') {
      if (!mine || m?.phase !== 'agreed' || mine.passage !== 'ready') return changed();
      if ((await c.query(`SELECT FROM meeting_sides WHERE player_id=$1
           AND passage IN ('waiting','away','returning')`, [actor])).rowCount)
        throw new CommandError('not_available', notices.meetingAway);
      if (!bothSigned(m, sides) || sides.some(s => s.blocked) || !await pointCovered(c, m.proposer, termsOf(m), now))
        unavailable();
      const passage = await depart(c, m, mine, now, order.review);
      await armCheck(c, m, now);
      return { id: m.id, revision: m.revision, passage };
    }
    if (m && (m.phase !== 'offered' || m.proposer === actor)) changed();
    if (order.kind === 'accept') {
      if (!m || !other) return changed();
      const signed = await accept(c, m, other, actor, order.ships, now);
      return { id: signed.id, revision: signed.revision };
    }
    if (order.kind !== 'propose' && order.kind !== 'counter') return changed();
    const next = await offer(c, ch, actor, order, now, m);
    return { id: next.id, revision: next.revision };
  });
}

/** Worker with the exclusive timeline lock. Only dated SQL state matters
 * after a restart. Expired and superseded revisions have no authority. */
export const meetingEvent: EventHandler = async (c, event) => {
  const now = +event.dueAt;
  const payload = event.payload;
  const { rows: [pair] } = await c.query<Meeting>('SELECT * FROM meetings WHERE id=$1', [payload.meeting]);
  if (!pair) return;
  await lockSovereigns(c, [pair.player_a, pair.player_b]);
  const { rows: [m] } = await c.query<Meeting>('SELECT * FROM meetings WHERE id=$1 FOR UPDATE', [pair.id]);
  if (!m) return;
  const sides = await signedSides(c, m.id);
  if (payload.landing || payload.collect) {
    const side = sides.find(s => s.player_id === (payload.landing ?? payload.collect));
    if (!side || m.phase !== 'ended') return;
    if (payload.landing) await landCommander(c, side, now, payload.legId);
    else await collectEscorts(c, m, side, now);
    return;
  }
  if (payload.dock) return takeBerths(c, m.id, now);
  if (m.phase === 'ended' || m.revision !== payload.revision) return;
  if (now >= +m.closes_at) return closeMeeting(c, m, sides, now, 'expire', null);
  if (!payload.check || m.phase !== 'agreed') return;
  const active = sides.filter(s => s.passage === 'away' || s.passage === 'waiting');
  if (!active.length) return;
  if (!bothSigned(m, sides) || sides.some(s => s.blocked) || !await valid(c, m) ||
      !await pointCovered(c, m.proposer, termsOf(m), now))
    return closeMeeting(c, m, sides, now, 'end', null);
  const waiting = sides.filter(s => s.passage === 'waiting');
  if (waiting.length) {
    await lockGround(c, { hulls: sides.flatMap(s => s.roster), port: true });
    for (const side of waiting) {
      try {
        await c.query('SAVEPOINT meeting_launch');
        await depart(c, m, side, now);
        await c.query('RELEASE SAVEPOINT meeting_launch');
      } catch (error) {
        if (!(error instanceof CommandError)) throw error;
        await c.query('ROLLBACK TO SAVEPOINT meeting_launch');
        await c.query('RELEASE SAVEPOINT meeting_launch');
        return closeMeeting(c, m, await signedSides(c, m.id), now, 'end', null);
      }
    }
  }
  await takeBerths(c, m.id, now);
  await armCheck(c, m, now);
};
