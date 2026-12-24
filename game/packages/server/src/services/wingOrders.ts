/** @spec docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import type pg from 'pg';
import {
  sameWingSelection,
  strikeDetail,
  withdrawalPlan,
  type FleetRevision,
  type CombatOrder,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { CommandError } from './planets.js';
import { combatMs } from './combatRules.js';
import { fighters, hullRows } from './combatHulls.js';
import { formationMembers, lockGroup } from './fleetRoster.js';

const changed = () => new CommandError('not_available', notices.fleetChanged);

// Match the lock order of formation edits. Take a new snapshot of membership,
// engagement and readiness after any concurrent changes to the hulls finish.
async function lockRoster(c: pg.PoolClient, player: string, group: FleetRevision, targetId?: string) {
  const fleet = await formationMembers(c, player, { group });
  const ids = targetId ? [...fleet.members, targetId] : fleet.members;
  await c.query('SELECT id FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids]);
  await lockGroup(c, player, group);
  const rows = await hullRows(c, 's.id=ANY($1::uuid[])', [ids]);
  const owned = new Set(rows.filter((r) => r.owner_id === player).map((r) => r.id));
  if (!fleet.members.every((id) => owned.has(id))) throw changed();
  return { fleet, rows };
}

export async function lockedStrike(
  c: pg.PoolClient,
  player: string,
  group: FleetRevision,
  submitted: string[],
  targetId?: string,
) {
  const { fleet, rows } = await lockRoster(c, player, group, targetId);
  const detail = strikeDetail(
    rows.map((r) => ({ id: r.id, category: r.hull_category })),
    fleet,
  );
  if (detail.missing.length || !sameWingSelection(detail.firing, submitted)) throw changed();
  const firing = new Set(detail.firing);
  if (rows.some((r) => firing.has(r.id) && r.engagement_id))
    throw new CommandError('not_available', notices.hullAlreadyEngagedElsewhere);
  return rows.filter((r) => firing.has(r.id) || r.id === targetId);
}

type Departure = NonNullable<Extract<CombatOrder, { action: 'retreat' }>['formation']>;

export async function requestWingRetreat(
  c: pg.PoolClient,
  player: string,
  anchor: string,
  order: Departure,
  nowMs: number,
) {
  const started = performance.now();
  const {
    rows: [battle],
  } = await c.query(
    `SELECT e.id,e.mode,e.next_at FROM combat_engagements e
  JOIN combat_participants p ON p.engagement_id=e.id JOIN ships s ON s.id=p.ship_id
  WHERE e.id=$1 AND p.ship_id=$2 AND s.owner_id=$3 FOR UPDATE OF e`,
    [order.engagementId, anchor, player],
  );
  if (!battle) throw changed();
  if (battle.mode !== 'duel')
    throw new CommandError('not_available', notices.structuresHoldEngagementUntilFiring);
  const { fleet, rows } = await lockRoster(c, player, order);
  if (
    !fleet.members.includes(anchor) ||
    !rows.some((r) => r.id === anchor && r.engagement_id === battle.id)
  )
    throw changed();
  const ships = await fighters(
    c,
    rows.filter((r) => r.engagement_id === battle.id),
    nowMs,
  );
  const plan = withdrawalPlan(
    ships.map((s) => ({
      id: s.id,
      engaged: s.row.engagement_id,
      mobile: s.mobile,
      retreating: !!s.row.retreat,
    })),
    fleet,
    battle.id,
  );
  if (!sameWingSelection(plan.eligible, order.members)) throw changed();
  if (nowMs + performance.now() - started >= combatMs(battle.next_at))
    throw new CommandError('not_available', notices.volleyAlreadyClosed);
  const update = await c.query(
    `UPDATE combat_participants SET retreat=true
   WHERE engagement_id=$1 AND ship_id=ANY($2::uuid[]) AND NOT retreat`,
    [battle.id, plan.eligible],
  );
  if (update.rowCount !== plan.eligible.length) throw changed();
}
