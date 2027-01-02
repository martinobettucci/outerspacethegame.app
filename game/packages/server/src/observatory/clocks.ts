/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import type { ProductionSnapshot } from '../sim/rebase.js';
import { transition } from './journal.js';

/** One versioned world state. A refinery counts only while effective
 * output is strictly positive, including after a shortage or repair.
 * Index by world so a demolition closes an absent refinery as well. */
export async function workingWorld(c: pg.PoolClient, s: ProductionSnapshot, at: number) {
  const busy = new Set(s.rates.industries.filter((i) => i.effBatchesPerDay > 0).map((i) => i.buildingId));
  const sites = s.buildings
    .filter((b) => b.key === 'refinery' && busy.has(b.id))
    .map((b) => b.id)
    .sort();
  await transition(
    c,
    'empire',
    s.bodyId,
    at,
    s.ownerId ? { active: true, empire: s.ownerId, sites } : { active: false },
  );
}

/** Only an actual move starts/stops a berth. Reassess parked ships on
 * changes of ownership or diplomatic rights. Admission is not permanent
 * evidence of an alliance, and the owner may retrieve a captured berth. */
export async function stored(
  c: pg.PoolClient,
  at: number,
  filter: { world: string } | { players: string[] } | { vessel: string } | { all: true },
) {
  const { rows } = await c.query(
    `SELECT s.id,s.owner_id,s.docked_body_id AS world,s.warehouse_id,b.owner_id AS host
   FROM ships s JOIN bodies b ON b.id=s.docked_body_id WHERE s.status='warehoused' AND
    (${'world' in filter ? 'b.id=$1' : 'players' in filter ? 's.owner_id=ANY($1::uuid[]) OR b.owner_id=ANY($1::uuid[])' : 'vessel' in filter ? 's.id=$1' : 'TRUE'})
   ORDER BY s.docked_body_id,s.id`,
    'world' in filter
      ? [filter.world]
      : 'players' in filter
        ? [filter.players]
        : 'vessel' in filter
          ? [filter.vessel]
          : [],
  );
  if (!rows.length) return;
  const { visitorRules } = await import('../services/diplomacyAccess.js');
  const owners = new Map<string, string[]>();
  for (const r of rows) {
    const guests = owners.get(r.world) ?? [];
    if (r.owner_id && r.owner_id !== r.host) guests.push(r.owner_id);
    owners.set(r.world, guests);
  }
  for (const [world, guests] of owners) {
    const rules = await visitorRules(c, world, guests);
    for (const r of rows)
      if (r.world === world)
        await transition(c, 'storage', r.id, at, {
          active: true,
          world,
          host: r.host,
          owner: r.owner_id,
          room: r.warehouse_id,
          allied: rules.get(r.owner_id)?.ally === true,
        });
  }
}

/** Publicly displayed articles and the articles withheld from their
 * slots form the denominator for escrow exposure. Keep a single version
 * per host, not one row for every census and every item on a shelf. */
export async function display(c: pg.PoolClient, world: string, at: number, destroyed = false) {
  const ids: string[] = destroyed
    ? []
    : (
        await c.query(
          `SELECT p.id FROM planet_items p JOIN buildings b ON b.id=p.warehouse_id
  WHERE p.body_id=$1 AND b.key='warehouse' AND b.status='active' AND b.config->>'visibility'='public'
  UNION SELECT asset_id FROM exchange_listings WHERE body_id=$1 AND asset_kind='item' AND status='open'
  ORDER BY 1`,
          [world],
        )
      ).rows.map((r) => r.id);
  return transition(c, 'escrow', 'shelf/' + world, at, { active: ids.length !== 0, display: ids });
}

export async function annihilate(c: pg.PoolClient, world: string, at: number) {
  const { rows } = await c.query(
    "SELECT id FROM ships WHERE docked_body_id=$1 AND status='warehoused' ORDER BY id",
    [world],
  );
  for (const row of rows) await transition(c, 'storage', row.id, at, { active: false });
  await transition(c, 'empire', world, at, { active: false });
  await display(c, world, at, true);
  const {
    rows: [project],
  } = await c.query('SELECT id FROM orbital_projects WHERE body_id=$1', [world]);
  if (project) await transition(c, 'assembly', project.id, at, { active: false, discarded: true });
}
