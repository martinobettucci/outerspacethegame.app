/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import type pg from 'pg';
import {
  ANNOUNCEMENT_DAYS, ANNOUNCEMENT_KINDS, ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_PAGE, EXCHANGE_HOUR_MS,
  announcementGood, validAnnouncementAmount,
  type Announcement, type AnnouncementDraft, type AnnouncementFilters, type AnnouncementPage,
  type AnnouncementQuote,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { gameNow, wallAt } from '../sim/devClock.js';
import { lockSovereigns } from './diplomacyCore.js';
import { awaitedHails } from './awaitedHails.js';
import { exchangeTransaction, iso, missing, unavailable } from './exchangeBase.js';
import { knownAuthors, reachableAuthors } from './announcementReach.js';

async function openCount(c: pg.PoolClient, author: string, wall: Date): Promise<number> {
  const { rows } = await c.query(
    'SELECT count(*)::int AS open FROM market_announcements WHERE author_id=$1 AND expires_at>$2',
    [author, wall],
  );
  return rows[0]!.open;
}

export function postAnnouncement(pool: pg.Pool, author: string, draft: AnnouncementDraft) {
  return exchangeTransaction(pool, async c => {
    const { good, kind, amount, days } = draft;
    const entry = announcementGood(good);
    if (!entry || !validAnnouncementAmount(good, amount) ||
      !ANNOUNCEMENT_KINDS.includes(kind) || !ANNOUNCEMENT_DAYS.includes(days)) unavailable(notices.announcementTerms);
    await lockSovereigns(c, [author]);
    const now = wallAt(gameNow());
    const wall = new Date(now);
    await c.query('DELETE FROM market_announcements WHERE author_id=$1 AND expires_at<=$2', [author, wall]);
    if (await openCount(c, author, wall) >= ANNOUNCEMENT_LIMIT)
      unavailable(notices.announcementLimit(ANNOUNCEMENT_LIMIT));
    const expires = new Date(now + days * 24 * EXCHANGE_HOUR_MS);
    const { rows } = await c.query(
      `INSERT INTO market_announcements(author_id,kind,family,good,amount,created_at,expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [author, kind, entry.family, good, amount, wall, expires],
    );
    return { id: String(rows[0]!.id), expiresAt: iso(expires) };
  });
}

export function withdrawAnnouncement(pool: pg.Pool, author: string, id: string) {
  return exchangeTransaction(pool, async c => {
    const { rowCount } = await c.query(
      'DELETE FROM market_announcements WHERE id=$1 AND author_id=$2 AND expires_at>$3',
      [id, author, new Date(wallAt(gameNow()))],
    );
    if (!rowCount) missing(notices.announcementGone);
    return { ok: true };
  });
}

/** Only these fields can enter a quote or a public row. */
function quote(row: pg.QueryResultRow): AnnouncementQuote {
  return { author: row.author, good: row.good, kind: row.kind, amount: Number(row.amount), expiresAt: iso(row.expires_at) };
}

export async function hailTarget(c: pg.PoolClient, id: string) {
  const { rows: [row] } = await c.query(
    `SELECT a.author_id,p.display_name AS author,a.good,a.kind,a.amount,a.expires_at
       FROM market_announcements a JOIN players p ON p.id=a.author_id
      WHERE a.id=$1 FOR SHARE OF a`, [id],
  );
  if (!row || new Date(row.expires_at).getTime() <= wallAt(gameNow())) missing(notices.announcementGone);
  return { author: String(row.author_id), announcement: quote(row) };
}

/** One extra row gives a continuation. It must never enter a sight or
 * range calculation. Move by the last candidate even on an empty page. */
export async function readAnnouncements(
  c: pg.PoolClient, reader: string, filters: AnnouncementFilters, at: number,
): Promise<AnnouncementPage> {
  const wall = new Date(wallAt(at));
  const { rows } = await c.query(
    `SELECT a.id,a.seq,a.author_id,p.display_name AS author,f.name AS faction,f.tag,
            a.good,a.kind,a.amount,a.expires_at
       FROM market_announcements a JOIN players p ON p.id=a.author_id
       LEFT JOIN faction_banners f ON f.player_id=a.author_id
      WHERE a.expires_at>$2 AND ($3::bigint IS NULL OR a.seq<$3)
        AND ($4::text IS NULL OR a.kind=$4) AND ($5::text IS NULL OR a.family=$5)
        AND ($6::text IS NULL OR a.good=$6) AND (NOT $7::boolean OR a.author_id=$1)
      ORDER BY a.seq DESC LIMIT $8`,
    [reader, wall, filters.before ?? null, filters.kind ?? null, filters.family ?? null,
      filters.good ?? null, !!filters.mine, ANNOUNCEMENT_PAGE + 1],
  );
  const page = rows.slice(0, ANNOUNCEMENT_PAGE);
  const authors = [...new Set<string>(page.map(row => row.author_id))];
  const known = filters.known && await knownAuthors(c, reader, authors, at);
  const reachable = filters.reachable && await reachableAuthors(c, reader,
    authors.filter(id => id !== reader && (!known || known.has(id))), at);
  const awaited = await awaitedHails(c, reader);
  const entries = page.flatMap((row): Announcement[] => {
    if ((known && !known.has(row.author_id)) || (reachable && !reachable.has(row.author_id))) return [];
    return [{
      ...quote(row), id: row.id, own: row.author_id === reader,
      ...(awaited.captain(row.author_id) && { hailAwaits: true as const }),
      faction: row.tag ? { tag: row.tag, name: row.faction } : null,
    }];
  });
  return {
    entries, serverTime: iso(wall), open: await openCount(c, reader, wall),
    ...(rows.length > page.length && { before: String(page.at(-1)!.seq) }),
  };
}

export function listAnnouncements(pool: pg.Pool, reader: string, filters: AnnouncementFilters) {
  return exchangeTransaction(pool, c => readAnnouncements(c, reader, filters, gameNow()), !filters.reachable);
}
