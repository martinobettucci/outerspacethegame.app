/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import type pg from 'pg';
import { overfullShifts, survivingShifts } from './staffing.js';

/** Caller already holds the colony lock through the rate rebase. */
export async function thinShifts(
  client: pg.PoolClient,
  bodyId: string,
  before: number,
  after: number,
): Promise<void> {
  if (Math.round(after * 1000) >= Math.round(before * 1000)) return;
  await apportionPosts(client, bodyId, (posts, credit) => survivingShifts(posts, before, after, credit));
}

/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191. After a recycling, only
 * the posts that the adults left cannot hold are emptied. Same locks. */
export async function trimShifts(client: pg.PoolClient, bodyId: string, adults: number): Promise<void> {
  await apportionPosts(client, bodyId, posts => overfullShifts(posts, adults));
}

async function apportionPosts(
  client: pg.PoolClient,
  bodyId: string,
  apportion: (posts: { id: string; workforce: number }[], credit: number) => ReturnType<typeof survivingShifts>,
): Promise<void> {
  const {
    rows: [world],
  } = await client.query<{ workforce_remainder: number }>(
    'SELECT workforce_remainder FROM bodies WHERE id=$1 FOR UPDATE',
    [bodyId],
  );
  if (!world) throw new Error('Missing world during census');
  const { rows } = await client.query<{ id: string; workforce: number }>(
    'SELECT id, workforce FROM buildings WHERE body_id=$1 AND workforce>0 ORDER BY id FOR UPDATE',
    [bodyId],
  );
  // One apportionment, including the workers reserved by a waiting site.
  // The old stock line still pays up to this instant at its former pace.
  const { rows: crews } = await client.query<{ id: string; workforce: number }>(
    `SELECT id, workers AS workforce FROM works WHERE body_id=$1 AND closed_at IS NULL
       AND workers>0 AND done_ms<total_ms ORDER BY id FOR UPDATE`, [bodyId],
  );
  const posts = [...rows, ...crews.map(r => ({ ...r, id: 'work:' + r.id }))];
  const result = apportion(posts, world.workforce_remainder);
  if (!result) return;
  if (result.credit !== world.workforce_remainder) {
    await client.query('UPDATE bodies SET workforce_remainder=$2 WHERE id=$1', [bodyId, result.credit]);
  }
  const old = new Map(posts.map((r) => [r.id, r.workforce]));
  const changed = result.retained.filter((r) => old.get(r.id) !== r.workforce);
  const sites = changed.filter(r => r.id.startsWith('work:'));
  if (sites.length) await client.query(
    `UPDATE works w SET workers=s.kept
       FROM unnest($2::uuid[],$3::int[]) AS s(id,kept)
       WHERE w.body_id=$1 AND w.id=s.id AND w.workers>s.kept AND closed_at IS NULL`,
    [bodyId, sites.map(r => r.id.slice(5)), sites.map(r => r.workforce)],
  );
  const changes = changed.filter(r => !r.id.startsWith('work:'));
  if (!changes.length) return;
  await client.query(
    `UPDATE buildings b SET workforce=s.kept
   FROM unnest($2::uuid[],$3::int[]) AS s(id,kept)
   WHERE b.body_id=$1 AND b.id=s.id AND b.workforce>s.kept`,
    [bodyId, changes.map((c) => c.id), changes.map((c) => c.workforce)],
  );
}
