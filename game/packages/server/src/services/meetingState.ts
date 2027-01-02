/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import {
  MEETING_HISTORY, meetingBerths, tableHere,
  type Appointment, type MeetingCard, type MeetingDecision, type MeetingPage, type MeetingPresence, type MeetingAttack,
  type MeetingRecord, type MeetingTerms, type MeetingVessel,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { currentClock, gameNow } from '../sim/devClock.js';
import { contactBlocked } from './comms.js';
import { lockSovereigns, type Db } from './diplomacyCore.js';
import { accountShielded } from './meetingBerths.js';
import { pointCovered, type Clearance } from './meetingFleet.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';

export interface Channel { id: string; player_a: string; player_b: string }
export interface Meeting extends Channel {
  channel_id: string;
  proposer: string;
  revision: number;
  phase: Appointment['phase'];
  x: number;
  y: number;
  berths: number;
  due_at: Date;
  opens_at: Date;
  closes_at: Date;
  /** Incident of the attack that ended the meeting. */
  battle: string | null;
}
export interface Side {
  meeting_id: string;
  player_id: string;
  roster: string[];
  clearance: Clearance | null;
  blocked: boolean;
  home_id: string;
  home_name: string;
  home_x: number;
  home_y: number;
  passage: Appointment['passage'];
  /** Last sign of presence at the table of exchange, in real time. */
  seen_at: Date | null;
}

export function unavailable(): never {
  throw new CommandError('not_available', notices.meetingClosed);
}

export async function channelFor(c: pg.PoolClient, id: string, player: string, lock = false): Promise<Channel> {
  const { rows: [channel] } = await c.query<Channel>(
    'SELECT id,player_a,player_b FROM channels WHERE id=$1 AND $2 IN (player_a,player_b)', [id, player],
  );
  if (!channel) throw new CommandError('forbidden', notices.meetingClosed);
  if (lock) {
    await lockSovereigns(c, [channel.player_a, channel.player_b]);
    if (!(await c.query('SELECT FROM channels WHERE id=$1 AND player_a=$2 AND player_b=$3 FOR UPDATE',
      [id, channel.player_a, channel.player_b])).rowCount) unavailable();
  }
  return channel;
}

export const termsOf = (m: Meeting): MeetingTerms =>
  ({ x: m.x, y: m.y, date: +m.due_at, limit: m.berths });

export async function signedSides(c: Db, id: string) {
  return (await c.query<Side>(`SELECT s.*,
      ch.id IS NULL OR b.id IS NULL OR EXISTS (SELECT FROM custody_receipts r WHERE r.kind='world'
        AND r.subject_id=s.home_id AND r.phase IN ('packing','sealed')) AS blocked,
      CASE WHEN s.player_id=m.player_a THEN t.seen_a ELSE t.seen_b END AS seen_at
    FROM meeting_sides s JOIN meetings m ON m.id=s.meeting_id
    LEFT JOIN meeting_tables t ON t.meeting_id=m.id
    LEFT JOIN channels ch ON ch.id=m.channel_id AND ch.player_a=m.player_a AND ch.player_b=m.player_b
    LEFT JOIN bodies b ON b.id=s.home_id AND b.owner_id=s.player_id AND b.config->>'annihilated' IS NULL
    WHERE s.meeting_id=$1 ORDER BY s.player_id`, [id])).rows;
}

export async function recordDecision(
  c: pg.PoolClient, m: Meeting, actor: string | null, kind: MeetingDecision, now: number,
) {
  await c.query(`INSERT INTO meeting_history(meeting_id,channel_id,actor,kind,terms,at_time)
    VALUES($1,$2,$3,$4,$5,$6)`, [m.id, m.channel_id, actor, kind, termsOf(m), new Date(now)]);
}

export interface DockedSide {
  player: string;
  commander: MeetingVessel;
  berths: { id: string; since: number }[];
  since: number;
  until: number;
}
interface PresentHull {
  id: string;
  owner_id: string;
  hull_category: string;
  name: string;
  issued_name: MeetingVessel['issuedName'] | null;
  meeting_arrived_at: Date;
}

/** One presence calculation for both captains and the future settlement.
 * The order on the signed list breaks simultaneous arrivals. */
export function dockedSides(m: Meeting, sides: Side[], ships: PresentHull[], now: number): DockedSide[] {
  const window = { opens: +m.opens_at, closes: +m.closes_at };
  if (m.phase !== 'agreed' || now < window.opens || now >= window.closes) return [];
  return sides.flatMap(side => {
    if (side.passage !== 'away') return [];
    const present = ships.filter(s => s.owner_id === side.player_id);
    const command = present.find(s => s.id === side.roster[0] && s.hull_category === 'personal');
    if (!command) return [];
    const times = new Map(present.map(s => [s.id, +s.meeting_arrived_at]));
    const berths = meetingBerths(side.roster, times, m.berths, window, now);
    if (!berths.length) return [];
    return [{
      player: side.player_id, berths, since: berths[0]!.since, until: window.closes,
      commander: { name: command.name, ...(command.issued_name && { issuedName: command.issued_name }) },
    }];
  });
}

/** A single present commander is enough for its berth, but only two
 * matching signatures can authorise the voyage and any disclosure. */
export function bothSigned(m: Meeting, sides: Side[]) {
  return sides.length === 2 && [m.player_a, m.player_b].every(player =>
    sides.some(s => s.meeting_id === m.id && s.player_id === player && s.roster.length));
}

/** Server-only. Use the same transaction and locked terms for a write. */
export async function meetingDocking(c: Db, m: Meeting, now: number, sides?: Side[]): Promise<DockedSide[]> {
  if (m.phase !== 'agreed' || now < +m.opens_at || now >= +m.closes_at) return [];
  const signed = sides ?? await signedSides(c, m.id);
  if (!bothSigned(m, signed) || !signed.some(s => s.passage === 'away') || signed.some(s => s.blocked) ||
      await contactBlocked(c, m.player_a, m.player_b) || !await pointCovered(c, m.proposer, m, now)) return [];
  const { rows } = await c.query<PresentHull>(
    `SELECT id,owner_id,hull_category,name,issued_name,meeting_arrived_at
       FROM ships WHERE meeting_id=$1 AND status='idle' AND follow_ship_id IS NULL
       AND x=$2 AND y=$3 AND meeting_arrived_at <= $4 ORDER BY id`,
    [m.id, m.x, m.y, new Date(now)],
  );
  return dockedSides(m, signed, rows, now);
}

export function privatePresence(side: DockedSide, viewer: string): MeetingPresence {
  return { mine: side.player === viewer, commander: side.commander, count: side.berths.length,
    since: side.since, until: side.until };
}

type Named = Meeting & { partner: string; passage: Appointment['passage'] | null };
const appointment = (m: Named, player: string): Appointment => ({
  id: m.id, channel: m.channel_id, partner: m.partner, mine: m.proposer === player,
  revision: m.revision, phase: m.phase, terms: termsOf(m),
  opens: +m.opens_at, closes: +m.closes_at, passage: m.passage ?? 'ready',
});

const summary = `SELECT m.*,p.display_name AS partner,s.passage FROM meetings m
  JOIN players p ON p.id=CASE WHEN m.player_a=$1 THEN m.player_b ELSE m.player_a END
  JOIN channels ch ON ch.id=m.channel_id AND ch.player_a=m.player_a AND ch.player_b=m.player_b
  LEFT JOIN meeting_sides s ON s.player_id=$1 AND s.meeting_id=m.id
  WHERE (m.player_a=$1 OR m.player_b=$1)`;

export async function appointments(c: Db, player: string) {
  const { rows } = await c.query<Named>(
    summary + " AND m.phase<>'ended' AND m.closes_at>$2 ORDER BY m.due_at,m.id", [player, new Date(gameNow())],
  );
  return { appointments: rows.map(m => appointment(m, player)) };
}

/** How the last meeting ended, for one of its two captains. */
async function meetingAttack(c: Db, m: { id: string; battle: string | null }, player: string): Promise<MeetingAttack | undefined> {
  if (!m.battle) return undefined;
  const { rows: [r] } = await c.query<{ actor: string; open: boolean; home: Date | null }>(
    `SELECT h.actor,
        EXISTS (SELECT FROM combat_participants p JOIN ships s ON s.id=p.ship_id
                 WHERE p.engagement_id=$2 AND s.owner_id=$3) AS open,
        (SELECT s.arrives_at FROM ships s WHERE s.meeting_id=$1 AND s.owner_id=$3
            AND s.hull_category='personal' AND s.status='transit') AS home
       FROM meeting_history h WHERE h.meeting_id=$1 AND h.kind='attack'`, [m.id, m.battle, player]);
  return r && { mine: r.actor === player, battle: m.battle, open: r.open, home: r.home && +r.home };
}

/** The other captain sits at the table and this one does not. */
function tableCall(sides: Side[], player: string) {
  const wall = currentClock()?.wallMs ?? Date.now();
  const here = (mine: boolean) => sides.some(s => (s.player_id === player) === mine && tableHere(s.seen_at && +s.seen_at, wall));
  return here(false) && !here(true);
}

/** A read crosses several tables. Never combine current terms with a
 * later revision's roster or a previous captain's passage. */
export function meetingCard(pool: pg.Pool, player: string, id: string, before?: string): Promise<MeetingPage> {
  return orderTransaction(pool, async c => {
    await channelFor(c, id, player);
    const now = gameNow();
    const { rows: [m] } = await c.query<Named>(summary +
      ` AND m.channel_id=$2 ORDER BY (m.phase<>'ended') DESC,m.changed_at DESC,m.id DESC
        LIMIT 1 FOR SHARE OF m`, [player, id]);
    let current: MeetingCard | null = null;
    if (m) {
      const sides = await signedSides(c, m.id);
      const mine = sides.find(side => side.player_id === player);
      const dock = await meetingDocking(c, m, now, sides);
      const attack = await meetingAttack(c, m, player);
      current = {
        ...appointment(m, player), phase: now >= +m.closes_at ? 'ended' : m.phase,
        home: mine?.home_name ?? null, ships: mine?.roster ?? [],
        ...(m.phase === 'agreed' && mine?.passage === 'ready' && mine.clearance && { reviewAgain: true }),
        presence: dock.map(s => privatePresence(s, player)),
        ...(m.phase === 'agreed' && mine && await accountShielded(c, player, now) && { unshielded: true }),
        ...(attack && { attack }),
        ...(dock.length === 2 && tableCall(sides, player) && { tableCall: true }),
      };
    }
    const { rows } = await c.query<{
      seq: string; mine: boolean | null; kind: MeetingDecision; terms: MeetingTerms; at_time: Date;
    }>(`SELECT seq,actor=$2 AS mine,kind,terms,at_time FROM meeting_history
        WHERE channel_id=$1 AND ($3::bigint IS NULL OR seq<$3) ORDER BY seq DESC LIMIT $4`,
    [id, player, before ?? null, MEETING_HISTORY + 1]);
    const page = rows.slice(0, MEETING_HISTORY);
    const history: MeetingRecord[] = page.map(({ mine, kind, terms, at_time }) =>
      ({ mine, kind, terms, at: +at_time })).reverse();
    return { current, history, before: rows.length > page.length ? page.at(-1)!.seq : null };
  });
}
