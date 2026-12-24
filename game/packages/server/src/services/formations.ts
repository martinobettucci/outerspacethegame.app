/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import type pg from 'pg';
import type {
  CommandFleet,
  DraftFleet,
  ExpeditionWing,
  FleetDesk,
  FleetRevision,
  SortieLog,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { combatBoard } from './combatIntel.js';
import { combatMs, combatTransaction, type CombatReader } from './combatRules.js';
import { threatHistory } from './fleetRadar.js';
import { CommandError } from './planets.js';

export async function fleetRegister(
  c: CombatReader,
  player: string,
  only?: string,
): Promise<CommandFleet[]> {
  const { rows } = await c.query<CommandFleet>(
    `SELECT f.id,f.name,f.revision,array_agg(m.ship_id ORDER BY m.priority) AS members
   FROM fleet_formations f JOIN fleet_members m ON f.id=m.formation_id
   JOIN ships s ON s.id=m.ship_id AND s.owner_id=f.owner_id
   WHERE f.owner_id=$1 AND ($2::uuid IS NULL OR f.id=$2) GROUP BY f.id ORDER BY f.name,f.id`,
    [player, only ?? null],
  );
  return rows;
}
export async function formationMembers(
  c: CombatReader,
  player: string,
  wing: ExpeditionWing,
): Promise<CommandFleet> {
  if ('solo' in wing) {
    const { rows } = await c.query(
      `SELECT s.id,s.name FROM ships s LEFT JOIN fleet_members m ON s.id=m.ship_id
    WHERE s.id=$1 AND s.owner_id=$2 AND m.ship_id IS NULL AND s.follow_ship_id IS NULL`,
      [wing.solo, player],
    );
    if (!rows.length) throw new CommandError('not_found', notices.fleetMissing);
    return { id: rows[0].id, name: rows[0].name, revision: 0, members: [rows[0].id] };
  }
  const [group] = await fleetRegister(c, player, wing.group.id);
  if (!group || group.revision !== wing.group.revision)
    throw new CommandError('not_available', notices.fleetChanged);
  return group;
}

export async function lockGroup(c: pg.PoolClient, player: string, current: FleetRevision) {
  const { rowCount } = await c.query(
    'SELECT id FROM fleet_formations WHERE id=$1 AND owner_id=$2 AND revision=$3 FOR UPDATE',
    [current.id, player, current.revision],
  );
  if (!rowCount) throw new CommandError('not_available', notices.fleetChanged);
}

/** The order of member IDs is the succession list. Ship locks precede
 * group locks, including on a transfer and on a split during a paid leg. */
export async function organizeFleet(pool: pg.Pool, player: string, draft: DraftFleet) {
  const { current } = draft,
    name = draft.name.trim(),
    ids = draft.members.map((id) => id.toLowerCase());
  if (
    !name ||
    name.length > 48 ||
    /[\u0000-\u001f\u007f]/u.test(name) ||
    !ids.length ||
    new Set(ids).size !== ids.length
  )
    throw new CommandError('not_available', notices.fleetDraft);
  return combatTransaction(pool, async (c) => {
    const old = current ? await formationMembers(c, player, { group: current }) : null;
    const locked = await c.query(
      `SELECT id FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2
     AND follow_ship_id IS NULL AND status NOT IN ('warehoused','derelict')
     ORDER BY id FOR UPDATE`,
      [[...new Set([...ids, ...(old?.members ?? [])])], player],
    );
    if (!ids.every((id) => locked.rows.some((k) => k.id === id)))
      throw new CommandError('not_found', notices.fleetMissing);
    if (current) await lockGroup(c, player, current);
    if (
      (
        await c.query(
          'SELECT FROM fleet_members WHERE ship_id=ANY($1::uuid[]) AND formation_id IS DISTINCT FROM $2::uuid',
          [ids, current?.id ?? null],
        )
      ).rowCount
    )
      throw new CommandError('not_available', notices.fleetInUse);
    const { rows } = current
      ? await c.query(
          'UPDATE fleet_formations SET name=$2,revision=revision+1 WHERE id=$1 RETURNING id,name,revision',
          [current.id, name],
        )
      : await c.query(
          'INSERT INTO fleet_formations(owner_id,name) VALUES($1,$2) RETURNING id,name,revision',
          [player, name],
        );
    const id = rows[0].id;
    if (current) await c.query('DELETE FROM fleet_members WHERE formation_id=$1', [id]);
    await c.query(
      `INSERT INTO fleet_members(formation_id,ship_id,priority)
       SELECT $1,id,n FROM unnest($2::uuid[]) WITH ORDINALITY AS link(id,n)`,
      [id, ids],
    );
    return { id, name, revision: rows[0].revision as number, members: ids } satisfies CommandFleet;
  });
}
export async function dissolveFleet(pool: pg.Pool, player: string, group: FleetRevision) {
  return combatTransaction(pool, async (c) => {
    const old = await formationMembers(c, player, { group });
    await c.query('SELECT FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2 ORDER BY id FOR UPDATE', [
      old.members,
      player,
    ]);
    await lockGroup(c, player, group);
    await c.query('DELETE FROM fleet_formations WHERE id=$1 AND owner_id=$2', [group.id, player]);
    return { released: old.members.length };
  });
}

export async function missionLog(
  c: CombatReader,
  player: string,
  active: string[] = [],
): Promise<SortieLog[]> {
  const { rows } = await c.query(
    `SELECT id,name,kind,coalesce(battle_id,joined_engagement_id) AS battle_id,started_at,due_at,leg,outcome FROM fleet_expeditions
  WHERE owner_id=$1 ORDER BY (outcome='flying') DESC,started_at DESC,id LIMIT 80`,
    [player],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    startedAt: combatMs(r.started_at),
    dueAt: combatMs(r.due_at),
    leg: r.leg,
    result: r.outcome,
    ...(r.battle_id && active.includes(r.battle_id) && { battleId: r.battle_id }),
  }));
}
export async function fleetDesk(c: CombatReader, player: string, now = Date.now()): Promise<FleetDesk> {
  const { battles, contacts } = await combatBoard(c, player, now);
  return {
    wings: await fleetRegister(c, player),
    battles: battles ?? [],
    // Never use the strategic contact DTO as an expedition wire format.
    contacts: contacts.flatMap(({ id, name, ownerName, protected: safe, hostile }) =>
      hostile ? [{ id, name, ownerName, protected: safe, hostile }] : [],
    ),
    records: await threatHistory(c, player, now, contacts),
    missions: await missionLog(
      c,
      player,
      battles?.map((b) => b.id),
    ),
  };
}
