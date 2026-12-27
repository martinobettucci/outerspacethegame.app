/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
import { nextInstantRetoolMs } from '@atg/shared';
import type pg from 'pg';

/** The read and the order use the same set of marks, including older saves. */
export function worldRetoolMs(
  world: unknown, buildings: readonly pg.QueryResultRow[], timeScale: number, nowMs: number,
) {
  let latest: number | null = null;
  for (const config of [world, ...buildings.map(b => b.config)]) {
    const mark = config?.lastInstantRetoolMs;
    if (Number.isSafeInteger(mark) && (latest === null || mark > latest)) latest = mark;
  }
  return nextInstantRetoolMs(latest, timeScale, nowMs);
}

/** Also carries an old building mark over a demolition or a loss in combat.
 * Never overwrite a later use by another building on this world. */
export async function keepRetoolMark(client: pg.PoolClient, bodyId: string, mark: number | undefined) {
  if (mark == null) return;
  await client.query(
    `UPDATE bodies SET config = coalesce(config, '{}'::jsonb) || jsonb_build_object('lastInstantRetoolMs', $2::bigint)
     WHERE id = $1 AND coalesce((config->>'lastInstantRetoolMs')::bigint, -1) < $2`,
    [bodyId, mark],
  );
}
