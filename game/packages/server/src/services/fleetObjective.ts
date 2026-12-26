/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type pg from 'pg';
import { navigablePoint, type CombatSide, type Objective, type Vec2 } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { combatMs } from './combatRules.js';
import { fighters, exposed, hullPoint, hullRows } from './combatHulls.js';
import { trackedContact } from './fleetRadar.js';
import { CommandError } from './planets.js';
import { visibleBodies } from './world.js';

export interface RallyPoint {
  point: Vec2;
  title: string;
  orbit?: string;
  fight?: { id: string; side: CombatSide; round: number; nextAt: number };
  target?: string;
}

export async function rallyAtBattle(
  c: pg.PoolClient,
  player: string,
  id: string,
  now: number,
  lock = false,
): Promise<RallyPoint> {
  // Only an actual participant, a defending governor or a participating
  // garrison gets a point. The point is friendly, never a distant enemy.
  const {
    rows: [battle],
  } = await c.query(
    `SELECT e.*,b.name,b.owner_id,b.x,b.y FROM combat_engagements e
 LEFT JOIN bodies b ON e.body_id=b.id WHERE e.id=$1 AND (
 b.owner_id=$2 OR EXISTS (SELECT FROM combat_participants p JOIN ships h ON h.id=p.ship_id
   WHERE p.engagement_id=e.id AND h.owner_id=$2) OR EXISTS (SELECT FROM ground_units g
   WHERE g.body_id=e.body_id AND g.owner_id=$2 AND g.powered AND g.status IN ('installed','returning')
    AND (e.mode='raid' OR e.initiator_id=$2)))${lock ? ' FOR UPDATE OF e' : ''}`,
    [id, player],
  );
  if (!battle) throw new CommandError('not_found', notices.reliefEnded);
  const allies = await hullRows(c, 'part.engagement_id=$1 AND s.owner_id=$2', [id, player]);
  const leader = allies.find(exposed);
  if (!battle.body_id && !leader) throw new CommandError('not_available', notices.reliefEnded);
  const side = leader?.side ?? (battle.mode === 'screen' ? 'attack' : 'defense');
  const fight = { id, side, round: battle.round_no, nextAt: combatMs(battle.next_at) };
  return battle.body_id
    ? { fight, title: battle.name, orbit: battle.body_id, point: { x: battle.x, y: battle.y } }
    : { fight, title: leader!.name, point: hullPoint(leader!, now) };
}

export async function knownEnemy(
  c: pg.PoolClient,
  player: string,
  sighting: string,
  now: number,
  lock = false,
) {
  const trace = await trackedContact(c, player, sighting, now, lock);
  if (!trace) throw new CommandError('not_found', notices.lostHostile);
  const [contact] = await fighters(c, [trace.target], now);
  if (!contact || contact.protected) throw new CommandError('forbidden', notices.pursuitRefused);
  const war = await c.query(
    `SELECT FROM hostilities WHERE player_a=LEAST($1::uuid,$2::uuid) AND
  player_b=GREATEST($1::uuid,$2::uuid) AND truce_by IS NULL${lock ? ' FOR SHARE' : ''}`,
    [player, trace.target.owner_id],
  );
  if (!war.rowCount) throw new CommandError('forbidden', notices.pursuitRefused);
  return trace;
}

export async function fleetObjective(
  c: pg.PoolClient,
  player: string,
  goal: Objective,
  now: number,
  approved?: Vec2,
  /** The enemy is taken with the wing: until then its place is only read. */
  hold = false,
): Promise<RallyPoint> {
  switch (goal.kind) {
    case 'relief': {
      const rally = await rallyAtBattle(c, player, goal.battleId, now, true);
      // Keep the approved approach for moving allies, never retarget an
      // order at a relocated world without its owner's prior approval.
      if (approved && !rally.orbit) rally.point = approved;
      return rally;
    }
    case 'vengeance': {
      const { target, point } = await knownEnemy(c, player, goal.sightingId, now, hold);
      return { title: target.name, target: target.id, point: approved ?? point };
    }
    case 'orbit': {
      const [body] = await visibleBodies(c, player, { bodyId: goal.bodyId });
      if (!body) throw new CommandError('not_found', notices.destinationNotFoundSelectContact);
      return { title: body.name, point: { x: body.x, y: body.y }, orbit: body.id };
    }
    case 'point': {
      const point = { x: goal.x, y: goal.y };
      if (!navigablePoint(point))
        throw new CommandError('not_available', notices.theseCoordinatesAreOutsideUniverse);
      return { title: point.x + ' · ' + point.y, point };
    }
  }
}
