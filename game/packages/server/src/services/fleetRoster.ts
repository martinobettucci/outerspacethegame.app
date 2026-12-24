/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import type pg from 'pg';
import type { CommandFleet, ExpeditionWing, FleetRevision } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import type { CombatReader } from './combatRules.js';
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
