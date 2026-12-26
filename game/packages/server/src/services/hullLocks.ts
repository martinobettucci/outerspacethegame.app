/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** Un seul ordre de verrouillage des coques, celui des identifiants : deux
 * ordres sur une même paire ne s'attendent jamais l'un l'autre. */
import type pg from 'pg';
import type { Notice } from '../messages/catalogue.js';
import { CommandError } from './planets.js';

export async function lockHulls(c: pg.PoolClient, ids: string[]) {
  return (await c.query('SELECT * FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids])).rows;
}

/** Verrouille les coques et leurs porteurs. Le lien lu avant les verrous est
 * revérifié sous eux : s'il a changé, la commande est refusée. */
export async function lockWithCarriers(c: pg.PoolClient, shipIds: string[], moved: Notice) {
  const { rows: seen } = await c.query(
    'SELECT id,follow_ship_id FROM ships WHERE id=ANY($1::uuid[])', [shipIds],
  );
  const rows = await lockHulls(c, [...shipIds, ...seen.flatMap(s => s.follow_ship_id ?? [])]);
  for (const before of seen) {
    const now = rows.find(s => s.id === before.id);
    if (now && now.follow_ship_id !== before.follow_ship_id) throw new CommandError('not_available', moved);
  }
  return rows;
}

export async function lockWithCarrier(c: pg.PoolClient, shipId: string, moved: Notice) {
  return (await lockWithCarriers(c, [shipId], moved)).find(s => s.id === shipId.toLowerCase());
}

/** Une coque démontée ou détruite écrit aussi les autres : son porteur, les
 * coques amarrées à elle, les véhicules dans sa soute et l'autre bout d'un
 * transfert de carburant. */
const FLEET = `WITH named AS (SELECT id,follow_ship_id,transfer_target_id FROM ships WHERE id=ANY($1::uuid[]))
  SELECT id FROM named
  UNION SELECT follow_ship_id FROM named WHERE follow_ship_id IS NOT NULL
  UNION SELECT transfer_target_id FROM named WHERE transfer_target_id IS NOT NULL
  UNION SELECT id FROM ships
    WHERE follow_ship_id=ANY($1::uuid[]) OR freight_ship_id=ANY($1::uuid[]) OR transfer_target_id=ANY($1::uuid[])`;

/** Prend en une fois, dans l'ordre des identifiants, toutes les coques qu'un
 * démontage ou une perte va écrire. À appeler avant le premier verrou sur
 * l'une d'elles. La liste est relue sous les verrous : si une coque l'a rejointe
 * entre-temps, ils sont rendus puis repris. */
export async function lockFleets(c: pg.PoolClient, roots: () => Promise<string[]> | string[]) {
  const fleet = async () =>
    (await c.query<{ id: string }>(FLEET, [await roots()])).rows.map((row) => row.id);
  for (;;) {
    await c.query('SAVEPOINT fleet_locks');
    const taken = await fleet();
    await lockHulls(c, taken);
    const settled = (await fleet()).every((id) => taken.includes(id));
    if (!settled) await c.query('ROLLBACK TO SAVEPOINT fleet_locks');
    await c.query('RELEASE SAVEPOINT fleet_locks');
    if (settled) return;
  }
}
