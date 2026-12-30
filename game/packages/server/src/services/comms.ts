/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DIPLOMACY.md §1 | docs/SCHEMA.md §160 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§3 | docs/GAME_BOOK.md §4/§5/§23 | docs/DESIGN_GUIDE.md §15 | docs/MANUAL_PLAN.md §5. */
import { notices } from '../messages/catalogue.js';
import { retryStopped } from './orderTransaction.js';
import { announcementLine, exchangeFor, type AnnouncementQuote, MESSAGE_HISTORY, MESSAGE_MAX_CHARS, type HailKind, type SignalDesk, type Transmission } from '@atg/shared';
import type pg from 'pg';
import { CommandError } from './planets.js';
import { visibleBodies } from './world.js';
import { awaitedHails } from './awaitedHails.js';
import { asBanner, currentBanner, diplomaticCommand, lockSovereigns, signalBudget, type Db } from './diplomacyCore.js';

export { MESSAGE_MAX_CHARS, PINGS_PER_DAY } from '@atg/shared';

export function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function normalizeMessageBody(body: string): string | null {
  const text = body.trim();
  return !text || text.length > MESSAGE_MAX_CHARS || text.includes('\u0000') ? null : text;
}

export function sendPing(pool: pg.Pool, playerId: string, bodyId: string) {
  return sendHail(pool, playerId, 'planet', bodyId);
}

/** Apply the transponder's bilateral exclusion at both ends of a
 * public contact. A refusal names neither a world nor a cause. */
export async function contactBlocked(c: Db, left: string, right: string) {
  const { rowCount } = await c.query(
    `SELECT 1 FROM hostilities WHERE player_a=$1 AND player_b=$2
     UNION ALL SELECT 1 FROM planet_permits p JOIN bodies b ON b.id=p.body_id
       WHERE p.banned AND ((b.owner_id=$1 AND p.guest_id=$2) OR (b.owner_id=$2 AND p.guest_id=$1))
     LIMIT 1`, canonicalPair(left, right),
  );
  return !!rowCount;
}

async function allowAnnouncement(c: pg.PoolClient, left: string, right: string) {
  if (await contactBlocked(c, left, right)) throw new CommandError('forbidden', notices.announcementBlocked);
}

/** A faction is hailed through a visible member world. A ship hail carries
 * no bearing, owner name, manifest or location beyond the caller's intel. */
export function sendHail(pool: pg.Pool, playerId: string, kind: HailKind, targetId: string) {
  return diplomaticCommand(pool, async (client) => {
    await lockSovereigns(client, [playerId]);
    let toPlayer: string | null;
    let label: string;
    let announcement: AnnouncementQuote | undefined;
    const obscured = new CommandError('not_available', notices.noSignalRangeInstruments);
    if (kind === 'announcement') {
      const { hailTarget } = await import('./announcements.js');
      const target = await hailTarget(client, targetId);
      toPlayer = target.author;
      announcement = target.announcement;
      label = announcement.author;
      await allowAnnouncement(client, playerId, toPlayer);
    } else if (kind === 'ship') {
      const { visibleShipOwner } = await import('./combatIntel.js');
      toPlayer = await visibleShipOwner(client, playerId, targetId);
      label = 'Ship contact';
    } else {
      const body = (await visibleBodies(client, playerId)).find((b) => b.id === targetId);
      if (!body?.ownerId || body.bodyType !== 'planet') throw obscured;
      toPlayer = body.ownerId;
      label = body.name;
      if (kind === 'faction') {
        if (!body.banner || body.banner.retiredUntil) throw obscured;
        const { rows } = await client.query(
          'SELECT owner_id FROM factions WHERE id=$1 AND minted_at IS NOT NULL',
          [body.banner.id],
        );
        toPlayer = rows[0]?.owner_id;
        label = `[${body.banner.tag}] ${body.banner.name}`;
      }
    }
    if (!toPlayer) throw obscured;
    if (toPlayer === playerId) throw new CommandError('not_available', notices.chooseAnotherSovereign);
    const { pings, maxPings } = await signalBudget(client, playerId);
    if (pings >= maxPings) {
      throw new CommandError('not_available', notices.dailyHailLimit(maxPings));
    }
    if ((await awaitedHails(client, playerId)).captain(toPlayer)) {
      throw new CommandError('not_available', notices.hailAlreadyAwaitingTheirReply);
    }
    const { rows } = await client.query(
      `INSERT INTO pings(from_player,to_player,body_id,target_kind,target_label,announcement)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [playerId, toPlayer, kind === 'ship' || announcement ? null : targetId, kind, label, announcement ?? null],
    );
    return { pingId: String(rows[0]!.id), toPlayer };
  });
}

async function answerHail(client: pg.PoolClient, playerId: string, pingId: string, accept: boolean) {
  const { rows } = await client.query('SELECT * FROM pings WHERE id=$1 FOR UPDATE', [pingId]);
  const ping = rows[0];
  if (!ping || ping.to_player !== playerId) {
    throw new CommandError('forbidden', notices.recipientAnswerHail);
  }
  if (ping.status !== 'sent') throw new CommandError('not_available', notices.hailAlreadyBeenHandled);
  if (accept && ping.announcement) await allowAnnouncement(client, playerId, ping.from_player);
  await client.query('UPDATE pings SET status=$2,answered_at=now() WHERE id=$1',
    [pingId, accept ? 'answered' : 'ignored']);
  return { sender: String(ping.from_player), announcement: ping.announcement as AnnouncementQuote | null };
}

export function ignoreHail(pool: pg.Pool, playerId: string, pingId: string) {
  return diplomaticCommand(pool, async (client) => {
    await answerHail(client, playerId, pingId, false);
  });
}

export function pingBack(pool: pg.Pool, playerId: string, pingId: string) {
  return diplomaticCommand(pool, async (client) => {
    const { sender, announcement } = await answerHail(client, playerId, pingId, true);
    const { rows } = await client.query(
      `INSERT INTO channels (player_a,player_b) VALUES ($1,$2)
         ON CONFLICT (player_a,player_b) DO UPDATE SET player_a=EXCLUDED.player_a
         RETURNING id`, canonicalPair(sender, playerId),
    );
    const channelId = String(rows[0]!.id);
    if (announcement) await client.query(
      'INSERT INTO messages(channel_id,author,body,announcement) VALUES ($1,$2,$3,$4)',
      [channelId, sender, announcementLine('en', announcement), announcement],
    );
    return { channelId };
  });
}

export async function hailIndicator(db: Db, playerId: string) {
  const { rows } = await db.query(
    `SELECT (SELECT count(*)::int FROM pings WHERE to_player=$1 AND status='sent') AS hails,
        (SELECT count(*)::int FROM faction_members WHERE player_id=$1 AND role='invited') AS invitations`,
    [playerId],
  );
  return { hails: rows[0]!.hails, invitations: rows[0]!.invitations,
    banner: await currentBanner(db, playerId) };
}

export async function listComms(db: Db, playerId: string): Promise<SignalDesk> {
  const { rows: incoming } = await db.query(
    `SELECT p.id,p.created_at,p.target_kind,p.announcement,pl.display_name AS from_name,
            COALESCE(p.target_label,b.name) AS body_name, to_jsonb(banner) AS banner
       FROM pings p JOIN players pl ON pl.id=p.from_player
       LEFT JOIN bodies b ON b.id=p.body_id
       LEFT JOIN faction_banners banner ON banner.player_id=p.from_player
      WHERE p.to_player=$1 AND p.status='sent'
      ORDER BY p.created_at DESC,p.id`,
    [playerId],
  );
  const { rows: outgoing } = await db.query(
    `SELECT p.id,p.status,p.created_at,p.target_kind,p.announcement,COALESCE(p.target_label,b.name) AS body_name
       FROM pings p LEFT JOIN bodies b ON b.id=p.body_id
      WHERE p.from_player=$1 ORDER BY p.created_at DESC,p.id LIMIT 20`, [playerId],
  );
  const { rows: channels } = await db.query(
    `SELECT c.id,c.opened_at,p.id AS peer_id,p.display_name,to_jsonb(banner) AS banner
       FROM channels c JOIN players p
         ON p.id=CASE WHEN c.player_a=$1 THEN c.player_b ELSE c.player_a END
       LEFT JOIN faction_banners banner ON banner.player_id=p.id
      WHERE $1 IN (c.player_a,c.player_b) ORDER BY c.opened_at DESC,c.id`, [playerId],
  );
  return {
    incoming: incoming.map((r) => ({
      ...(r.announcement && { announcement: r.announcement }),
      id: r.id, fromName: r.from_name, bodyName: r.body_name, banner: asBanner(r.banner),
      createdAt: new Date(r.created_at).toISOString(), kind: r.target_kind,
    })),
    outgoing: outgoing.map((r) => ({
      ...(r.announcement && { announcement: r.announcement }),
      id: r.id, status: r.status, bodyName: r.body_name,
      createdAt: new Date(r.created_at).toISOString(), kind: r.target_kind,
    })),
    channels: channels.map((r) => ({
      id: r.id, withName: r.display_name, withId: r.peer_id, banner: asBanner(r.banner),
      openedAt: new Date(r.opened_at).toISOString(),
    })),
    allowance: await signalBudget(db, playerId),
  };
}

async function requireMember(db: Db, playerId: string, channelId: string) {
  const { rows } = await db.query(
    'SELECT 1 FROM channels WHERE id=$1 AND $2 IN (player_a,player_b)', [channelId, playerId],
  );
  if (!rows[0]) throw new CommandError('forbidden', notices.privateChannel);
}

export function transmissions(rows: pg.QueryResultRow[]): Transmission[] {
  return rows.reverse().map((r) => ({
    ...(r.announcement && { announcement: r.announcement }),
    ...(r.battle && { attack: { battle: r.battle, open: r.fighting } }),
    ...(r.exchange && { exchange: exchangeFor(r.exchange, r.viewer) }),
    id: String(r.id), body: r.body, authorName: r.author_name, mine: r.mine,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function listMessages(db: Db, playerId: string, channelId: string) {
  await requireMember(db, playerId, channelId);
  const { rows } = await db.query(
    `SELECT m.id,m.body,m.announcement,m.exchange,m.battle,
       m.battle IS NOT NULL AND EXISTS (SELECT FROM combat_participants f JOIN ships s ON s.id=f.ship_id
         WHERE f.engagement_id=m.battle AND s.owner_id=$2) AS fighting,$2::uuid AS viewer,m.created_at,p.display_name AS author_name,m.author=$2 AS mine
       FROM messages m JOIN players p ON p.id=m.author
      WHERE m.channel_id=$1 ORDER BY m.id DESC LIMIT $3`,
    [channelId, playerId, MESSAGE_HISTORY],
  );
  return transmissions(rows);
}

export async function postMessage(db: Db, playerId: string, channelId: string, body: string) {
  const text = normalizeMessageBody(body);
  if (!text) throw new CommandError('not_available', notices.writeMessageWithinCharacterLimit);
  await requireMember(db, playerId, channelId);
  await retryStopped(() => db.query('INSERT INTO messages (channel_id,author,body) VALUES($1,$2,$3)',
    [channelId, playerId, text]), notices.changeArrivedNothingRecorded);
}
