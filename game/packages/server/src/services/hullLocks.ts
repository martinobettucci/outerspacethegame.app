/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O6-74 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** Un seul ordre de verrouillage sur tout le serveur : les mondes et les étoiles par
 * identifiant, puis les coques par identifiant. Deux chemins qui le suivent ne
 * s'attendent jamais l'un l'autre. */
import { COMBAT } from '@atg/shared';
import type pg from 'pg';
import { notices, type Notice } from '../messages/catalogue.js';
import { CommandError } from './planets.js';

type Ids = readonly (string | null | undefined)[];

export interface Ground {
  /** Coques nommées, ou leur lecture : elle est refaite sous les verrous. */
  hulls?: Ids | (() => Promise<string[]> | string[]);
  /** Mondes et étoiles que le chemin prendra aussi. */
  worlds?: Ids | (() => Promise<string[]> | string[]);
  /** Mondes nommés dont le chemin refait les comptes. */
  ports?: Ids | (() => Promise<string[]> | string[]);
  /** Une commande ne verrouille que les coques de son capitaine. */
  owner?: string;
  /** Perte ou démontage : les coques amarrées, embarquées ou reliées par le carburant. */
  fleet?: boolean;
  /** Le chemin refait les comptes des mondes où sont les coques : il écrit alors toutes
   * celles qui s'y trouvent, à quai ou en survol. Il peut aussi rompre l'occupation d'un
   * monde proche. */
  port?: boolean;
  /** Le point où une coque va s'arrêter, s'il n'est pas déjà le sien. */
  near?: () => Promise<{ x: number; y: number } | null>;
  /** Refus si les coques bougent encore après le dernier essai. */
  moved?: Notice;
}

const TRIES = 5;

export async function lockHulls(c: pg.PoolClient, ids: string[]) {
  return (await c.query('SELECT * FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids])).rows;
}

/** Ce qu'il faut tenir : les coques, leurs porteurs, puis les mondes et les étoiles où
 * elles se trouvent. Une coque démontée ou détruite écrit aussi les autres : celles
 * amarrées à elle, celles rangées dans sa soute, l'autre bout d'un transfert et les
 * coques qui réclament son épave. Seul un Crusader a des amarrées et seule une épave est
 * réclamée : une autre coque ne fait pas parcourir la table, qui n'a pas ces deux index. */
const GROUND = `WITH named AS (
    SELECT id,follow_ship_id,transfer_target_id,crusader_infra IS NOT NULL AS bears,owner_id IS NULL AS wreck
      FROM ships WHERE id=ANY($1::uuid[]) AND ($3::uuid IS NULL OR owner_id=$3)
  ), kin AS (
    SELECT id FROM named
    UNION SELECT follow_ship_id FROM named WHERE follow_ship_id IS NOT NULL
    UNION SELECT transfer_target_id FROM named WHERE $4 AND transfer_target_id IS NOT NULL
    UNION SELECT s.id FROM named n JOIN ships s ON s.follow_ship_id=n.id WHERE $4 AND n.bears
    UNION SELECT s.id FROM named n JOIN ships s ON s.freight_ship_id=n.id WHERE $4
    UNION SELECT s.id FROM named n JOIN ships s ON s.transfer_target_id=n.id WHERE $4
    UNION SELECT s.id FROM named n JOIN ships s ON s.claiming_target_id=n.id WHERE $4 AND n.wreck
  ), here AS (
    SELECT DISTINCT unnest(ARRAY[s.docked_body_id,s.hover_body_id,s.harvesting_star_id]) AS id FROM kin JOIN ships s USING(id)
  ), stops AS (
    SELECT s.x,s.y FROM kin JOIN ships s USING(id)
    UNION SELECT b.x,b.y FROM bodies b WHERE b.id=ANY($2::uuid[]) OR b.id=ANY($6::uuid[])
    UNION SELECT $7::float8,$8::float8 WHERE $7::float8 IS NOT NULL
  ), ports AS (
    SELECT unnest($6::uuid[]) AS id UNION SELECT id FROM here WHERE $5
    UNION SELECT o.body_id FROM combat_operations o JOIN bodies b ON b.id=o.body_id
      WHERE $5 AND o.kind='occupy' AND EXISTS (SELECT FROM stops p WHERE (b.x-p.x)^2+(b.y-p.y)^2<=$9::float8^2)
  )
  SELECT b.id,true AS world FROM (SELECT unnest($2::uuid[]) AS id UNION SELECT id FROM here UNION SELECT id FROM ports) w
    JOIN bodies b USING(id)
  UNION ALL SELECT id,false FROM kin
  UNION ALL SELECT s.id,false FROM ports p JOIN ships s ON s.docked_body_id=p.id WHERE s.status='docked'
  UNION ALL SELECT s.id,false FROM ports p JOIN ships s ON s.hover_body_id=p.id WHERE s.status='hovering'`;

/** Prend en une fois tout ce qu'un chemin va écrire, avant son premier verrou. La liste
 * est lue sans verrou, prise dans l'ordre, puis relue sous les verrous. Si une coque a
 * bougé entre-temps, les verrous sont rendus et l'essai recommence, cinq fois au plus. */
export async function lockGround(c: pg.PoolClient, source: Ground | (() => Promise<Ground>)): Promise<void> {
  const list = async (ids: Ground['hulls']) => [...new Set((typeof ids === 'function' ? await ids() : ids ?? [])
    .filter((id): id is string => !!id))];
  // Requête préparée : la planifier coûte quatre fois son exécution.
  let moved: Notice | undefined;
  const read = async () => {
    const ground = typeof source === 'function' ? await source() : source;
    moved = ground.moved;
    const point = ground.near ? await ground.near() : null;
    const { rows } = await c.query<{ id: string; world: boolean }>({ name: 'lock_ground', text: GROUND, values: [
      await list(ground.hulls), await list(ground.worlds), ground.owner ?? null, !!ground.fleet, !!ground.port, await list(ground.ports),
      point?.x ?? null, point?.y ?? null, COMBAT.bandPc] });
    return {
      worlds: rows.filter((row) => row.world).map((row) => row.id),
      hulls: [...new Set(rows.filter((row) => !row.world).map((row) => row.id))],
    };
  };
  for (let attempt = 0; attempt < TRIES; attempt++) {
    await c.query('SAVEPOINT ground_locks');
    const taken = await read();
    if (taken.worlds.length) await c.query('SELECT id FROM bodies WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [taken.worlds]);
    if (taken.hulls.length) await c.query('SELECT id FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [taken.hulls]);
    const now = await read();
    const settled = now.worlds.every((id) => taken.worlds.includes(id)) && now.hulls.every((id) => taken.hulls.includes(id));
    if (!settled) await c.query('ROLLBACK TO SAVEPOINT ground_locks');
    await c.query('RELEASE SAVEPOINT ground_locks');
    if (settled) return;
  }
  throw new CommandError('not_available', moved ?? notices.berthChangedCheckFleetRetrying);
}

/** Verrouille les coques et leurs porteurs, après le monde ou l'étoile où ils sont. La
 * lecture rend aussi une coque d'un autre capitaine, sans la prendre : elle ne sert qu'au
 * refus. */
export async function lockWithCarriers(c: pg.PoolClient, shipIds: string[], moved: Notice, ground: Omit<Ground, 'hulls' | 'moved'> = {}) {
  await lockGround(c, { ...ground, hulls: shipIds, moved });
  const { rows } = await c.query(
    `SELECT * FROM ships WHERE id=ANY($1::uuid[])
        OR id IN (SELECT follow_ship_id FROM ships WHERE id=ANY($1::uuid[])) ORDER BY id`, [shipIds]);
  return rows;
}

export async function lockWithCarrier(c: pg.PoolClient, shipId: string, moved: Notice, ground: Omit<Ground, 'hulls' | 'moved'> = {}) {
  return (await lockWithCarriers(c, [shipId], moved, ground)).find(s => s.id === shipId.toLowerCase());
}

/** Prend en une fois toutes les coques qu'un démontage ou une perte va écrire, avec
 * les mondes dont les comptes suivent et les coques qui s'y trouvent. */
export function lockFleets(c: pg.PoolClient, hulls: NonNullable<Ground['hulls']>, ports?: Ground['ports'], worlds?: Ground['worlds']) {
  return lockGround(c, { hulls, ports, worlds, fleet: true, port: true });
}
