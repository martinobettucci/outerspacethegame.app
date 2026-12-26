/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** Un seul ordre de verrouillage des coques, celui des identifiants : deux
 * commandes sur une même paire ne s'attendent jamais l'une l'autre. */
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
