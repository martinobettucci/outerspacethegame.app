/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.97 */
/**
 * Who is at work, and with which statistic. The figure always comes from the
 * stored draw, never from a request. The best holder counts alone, so a crowd
 * of specialists never adds up. What each figure does is in `speciality.ts`
 * of the shared package.
 */
import { gameNow } from '../sim/devClock.js';
import { specialityHails, specialityRoll, type NpcRole } from '@atg/shared';
import type pg from 'pg';
import { postSql } from './serviceRates.js';
import { forgedAsleep, type ShipRow } from '../sim/shipDrain.js';

type Db = pg.Pool | pg.PoolClient;
type Holder = { stat_rolls: Record<string, unknown> | null };

export function bestRoll(role: NpcRole, holders: readonly (Holder['stat_rolls'])[]): number {
  return Math.max(0, ...holders.map((rolls) => specialityRoll(role, rolls)));
}

/** The governor in office. It serves the world, whoever owns it today. */
export async function governingRoll(db: Db, role: NpcRole, bodyId: string): Promise<number> {
  const { rows } = await db.query<Holder>(
    `SELECT n.stat_rolls FROM npcs n JOIN bodies b ON b.id=n.bound_host_id AND b.owner_id IS NOT NULL
      WHERE n.bound_host_type='planet' AND n.bound_host_id=$1 AND n.role=$2`,
    [bodyId, role],
  );
  return bestRoll(role, rows.map((r) => r.stat_rolls));
}

type ShipHolder = ShipRow & { holder_people: string; holder_rolls: Holder['stat_rolls'] };

/** Statistics of a crew at this instant. A Forged on standby holds no post. */
const awakeRolls = (rows: ShipHolder[]) => rows
  .filter((r) => !(r.holder_people === 'forged' && forgedAsleep(r, gameNow())))
  .map((r) => r.holder_rolls);

/** The crew of the ships that this player has at the docks of this world. */
export async function dockedRoll(
  db: Db, role: NpcRole, bodyId: string, playerId: string,
): Promise<number> {
  const { rows } = await db.query<ShipHolder>(
    `SELECT s.*,n.people AS holder_people,n.stat_rolls AS holder_rolls FROM npcs n JOIN ships s ON s.id=n.bound_host_id
      WHERE n.bound_host_type='ship' AND n.role=$3
        AND s.docked_body_id=$1 AND s.owner_id=$2 AND s.status='docked'`,
    [bodyId, playerId, role],
  );
  return bestRoll(role, awakeRolls(rows));
}

/** The best specialist at work on a world for its owner: a governor of this
 * world, or a member of the crew of one of the owner's ships at its docks. */
export async function postedRoll(
  db: Db, role: NpcRole, bodyId: string, ownerId: string,
): Promise<number> {
  return Math.max(
    await governingRoll(db, role, bodyId),
    await dockedRoll(db, role, bodyId, ownerId),
  );
}

/** Extra hails of the player. One diplomat speaks for the whole house: the
 * best one at work on any of its worlds. */
export async function postedHails(db: Db, playerId: string): Promise<number> {
  const { rows: office } = await db.query<Holder>(
    `SELECT n.stat_rolls FROM npcs n JOIN bodies b ON b.id=n.bound_host_id AND b.owner_id=$1
      WHERE n.bound_host_type='planet' AND n.role='diplomat'`,
    [playerId],
  );
  const { rows: aboard } = await db.query<ShipHolder>(
    `SELECT s.*,n.people AS holder_people,n.stat_rolls AS holder_rolls FROM npcs n
       JOIN ships s ON s.id=n.bound_host_id AND s.owner_id=$1 AND s.status='docked'
       JOIN bodies b ON b.id=s.docked_body_id AND b.owner_id=s.owner_id
      WHERE n.bound_host_type='ship' AND n.role='diplomat'`,
    [playerId],
  );
  const { rows: [district] } = await db.query(
    `SELECT max(${postSql('b', 'hails')}) AS best FROM bodies b WHERE b.owner_id=$1`, [playerId],
  );
  return specialityHails(Math.max(district?.best ?? 0,
    bestRoll('diplomat', [...office.map((r) => r.stat_rolls), ...awakeRolls(aboard)])));
}
