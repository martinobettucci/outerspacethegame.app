/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/SCHEMA.md §143 | docs/DAT.md §14.134 | docs/GAME_BOOK.md §12 */
import { gameNow } from '../sim/devClock.js';
import { BUILDING_POSTS, isGenericMine, type BuildingKey } from '@atg/shared';
import type pg from 'pg';
import { assertMovable } from '../custody/mobileGuard.js';
import { requireWorldService } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { lockGround } from './hullLocks.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';

/** The world and building are already locked. A vacancy in the review
 * must still be a vacancy when a captain orders a demolition. */
export async function postHolder(c: pg.PoolClient, building: string): Promise<string | null> {
  const { rows } = await c.query<{ id: string }>('SELECT id FROM npcs WHERE building_id=$1 FOR UPDATE', [building]);
  return rows[0]?.id ?? null;
}

export function assignBuildingPost(
  pool: pg.Pool, player: string, world: string, building: string, npc: string, clock?: number,
) {
  return orderTransaction(pool, async (c) => {
    await lockGround(c, { ports: [world] });
    const { rows: [site] } = await c.query(
      `SELECT t.key,t.recipe,t.status,t.combat_hp,t.abandoned_at
         FROM buildings t JOIN bodies b ON b.id=t.body_id
        WHERE t.id=$1 AND t.body_id=$2 AND b.owner_id=$3 AND b.body_type='planet'
          AND NOT b.awaiting_founders FOR UPDATE OF t`,
      [building, world, player],
    );
    if (!site) throw new CommandError('not_found', notices.buildingNotFound);
    await requireWorldService(c, world, 'staff', true);
    if (site.status !== 'active' || site.abandoned_at || (site.combat_hp ?? 1) <= 0) {
      throw new CommandError('not_available', notices.postNeedsWorkingSite);
    }
    if (isGenericMine(site.key, site.recipe)) throw new CommandError('not_available', notices.autonomousMine);
    const post = BUILDING_POSTS[site.key as BuildingKey];
    if (!post) throw new CommandError('not_available', notices.noBuildingPost);
    if (await postHolder(c, building)) throw new CommandError('not_available', notices.postTaken);

    // Sale puts the person in escrow. Death removes the row. A crew member
    // remains bound even in transit. Lock before testing custody.
    const { rows: [person] } = await c.query(
      'SELECT role,bound_host_type,bound_host_id FROM npcs WHERE id=$1 AND owner_id=$2 FOR UPDATE',
      [npc, player],
    );
    if (!person) throw new CommandError('not_found', notices.characterNotFound);
    if (person.bound_host_type || person.bound_host_id) {
      throw new CommandError('not_available', notices.characterAlreadyAssignedChooseSomeone);
    }
    await assertMovable(c, 'npc', npc);
    if (!post.roles.includes(person.role)) throw new CommandError('not_available', notices.postRoleRefused);

    // Take the clock after the waits. The old slopes on the stock and the
    // deposit are materialised up to this same instant by the rebase.
    const at = clock ?? gameNow();
    await c.query("UPDATE npcs SET bound_host_type='building',bound_host_id=$2 WHERE id=$1", [npc, building]);
    await recomputePlanetRates(c, world, at);
    return { ok: true, buildingId: building, npcId: npc };
  });
}
