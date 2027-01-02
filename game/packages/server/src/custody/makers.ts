/** @spec docs/BACKLOG.md#O5-24 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** Who made an article: written once with its delivery, read by the custody
 * counter. Every function runs in the transaction of its caller. */
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { makerShare } from '@atg/shared';

export type MadeKind = 'world' | 'ship' | 'unit' | 'item';
/** What a receipt keeps of the maker. The account never leaves the server. */
export interface Origin {
  readonly state: makerShare.MakerState;
  readonly makerId: string | null;
  readonly shareBp: number;
}
interface NamedOrigin extends Origin { readonly name: string | null }

const write = (c: PoolClient, kind: MadeKind, subject: string, maker: string | null, atMs: number) => c.query(
  'INSERT INTO asset_makers(subject_id,kind,maker_id,made_at) VALUES ($1,$2,$3,$4)',
  [subject, kind, maker, new Date(atMs)],
);

/** The maker is the account that holds the workshop at the delivery. */
export async function recordMaker(c: PoolClient, kind: MadeKind, subject: string, maker: string, atMs: number) {
  await write(c, kind, subject, maker, atMs);
}

/** Given by the game: nobody made it. */
export async function recordGift(c: PoolClient, kind: MadeKind, subject: string, atMs: number) {
  await write(c, kind, subject, null, atMs);
}

/** A hull and the fittings it is born with, which can be removed and kept
 * apart later. They receive an identity here. */
export async function recordHull(c: PoolClient, ship: string, maker: string | null, atMs: number) {
  await write(c, 'ship', ship, maker, atMs);
  const { rows: [hull] } = await c.query<{ accessories: string[] | null }>(
    'SELECT accessories FROM ships WHERE id=$1', [ship]);
  const ids = Object.fromEntries((hull?.accessories ?? []).map((key) => [key, randomUUID()]));
  if (!Object.keys(ids).length) return;
  await c.query('UPDATE ships SET accessory_ids=$2 WHERE id=$1', [ship, JSON.stringify(ids)]);
  for (const id of Object.values(ids)) await write(c, 'item', id, maker, atMs);
}

/** `natural` marks a recruited character or a world that nobody built. */
export async function originsOf(c: PoolClient, subjects: readonly { id: string; natural?: boolean }[]) {
  const { rows } = await c.query<{ id: string; maker_id: string | null; name: string | null }>(
    `SELECT m.subject_id AS id,m.maker_id,p.display_name AS name
       FROM asset_makers m LEFT JOIN players p ON p.id=m.maker_id WHERE m.subject_id=ANY($1::uuid[])`,
    [subjects.filter((s) => !s.natural).map((s) => s.id)],
  );
  const known = new Map(rows.map((row) => [row.id, row]));
  return new Map(subjects.map(({ id, natural }): [string, NamedOrigin] => {
    const row = known.get(id);
    const state = natural || row?.maker_id === null ? 'none' : row ? 'account' : 'unrecorded';
    return [id, { state, makerId: row?.maker_id ?? null, name: row?.name ?? null, shareBp: makerShare.shareFor(state) }];
  }));
}

export async function originOf(c: PoolClient, id: string, natural: boolean): Promise<Origin> {
  return (await originsOf(c, [{ id, natural }])).get(id)!;
}

/** What one captain reads of it. */
export const termsFor = (origin: NamedOrigin, reader: string): makerShare.MakerTerms => ({
  state: origin.state, name: origin.name, own: origin.makerId === reader, shareBp: origin.shareBp,
});

/** Claims under seal that name this account, by share. Neither the article,
 * its holder nor its place is read. */
export async function claimsNaming(c: PoolClient, account: string, universe: string) {
  const { rows } = await c.query<{ shareBp: number; claims: number }>(
    `SELECT share_bp AS "shareBp",count(*)::int AS claims FROM custody_receipts
      WHERE maker_id=$1 AND universe=$2 AND phase='sealed' GROUP BY share_bp ORDER BY share_bp DESC`,
    [account, universe],
  );
  return rows;
}
