/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type pg from 'pg';
import type { CombatSide } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { atmosphericState, exposed, fighters, hullRows, inReach, readyForOrder } from './combatHulls.js';
import { visibleShipOwner } from './combatIntel.js';
import type { LockedStrike } from './strikeGround.js';
import { engageShip, join } from './combatOrders.js';
import { onRound } from './combatRound.js';
import {
  combatMs,
  groundGuard,
  isSanctuary,
  shieldCovers,
  shieldsFor,
  voidShield,
} from './combatRules.js';
import { isPlayerAlly, isPlanetAlly } from './diplomacyAccess.js';
import { rallyAtBattle } from './fleetObjective.js';
import { witness } from './fleetRadar.js';
import { CommandError } from './planets.js';
import { localTruce } from './groundTruce.js';

/** In a tie, settle the existing snapshot first. The ordinary round event
 * becomes stale and harmless even when its queue ID was allocated later. */
export async function settleCoincidence(c: pg.PoolClient, battle: string, when: number) {
  const {
    rows: [current],
  } = await c.query('SELECT next_at,round_no FROM combat_engagements WHERE id=$1 FOR UPDATE', [battle]);
  if (current && combatMs(current.next_at) === when) {
    await onRound(c, {
      id: '0',
      kind: 'combat_round',
      dueAt: new Date(when),
      payload: { id: battle, round: current.round_no + 1 },
    });
  }
}

export async function admitWing(
  c: pg.PoolClient,
  owner: string,
  ships: string[],
  id: string,
  side: CombatSide,
  when: number,
  markedTarget?: string,
) {
  const rally = await rallyAtBattle(c, owner, id, when, true);
  const {
    rows: [battle],
  } = await c.query(`SELECT e.*,b.owner_id AS site_owner FROM combat_engagements e
      LEFT JOIN bodies b ON b.id=e.body_id WHERE e.id=$1 FOR UPDATE OF e`, [id]);
  if (!battle || rally.fight?.side !== side || combatMs(battle.next_at) <= when)
    throw new CommandError('not_available', notices.reliefEnded);
  const ally = side === 'attack' ? battle.initiator_id : battle.defender_id;
  const enemy = side === 'attack' ? battle.defender_id : battle.initiator_id;
  if (
    owner === enemy ||
    (owner !== ally &&
      !(await isPlayerAlly(c, owner, ally)) &&
      !(side === 'defense' && battle.body_id && (await isPlanetAlly(c, battle.body_id, owner))))
  )
    throw new CommandError('forbidden', notices.reliefEnded);
  if (
    !(
      await c.query(
        `SELECT FROM hostilities WHERE player_a=LEAST($1::uuid,$2::uuid) AND
       player_b=GREATEST($1::uuid,$2::uuid) AND truce_by IS NULL FOR SHARE`,
        [battle.initiator_id, battle.defender_id],
      )
    ).rowCount ||
    (await isPlayerAlly(c, owner, enemy))
  )
    throw new CommandError('forbidden', notices.reliefEnded);
  const atSite =
    (battle.mode === 'raid' && side === 'attack') || (battle.mode === 'screen' && side === 'defense');
  if (battle.body_id) {
    if (await isSanctuary(c, battle.body_id)) throw new CommandError('forbidden', notices.reliefEnded);
    if (battle.mode === 'raid' && (await groundGuard(c, battle.body_id, when, false)))
      throw new CommandError('forbidden', notices.reliefEnded);
    if (atSite && shieldCovers((await shieldsFor(c, [enemy])).get(enemy), rally.point, when))
      throw new CommandError('forbidden', notices.reliefEnded);
  }
  // An order to pursue a particular ship never licenses a ground strike.
  if (markedTarget && atSite) throw new CommandError('not_available', notices.pursuitRefused);
  const candidates = await fighters(
    c,
    await hullRows(c, 's.id=ANY($1::uuid[]) AND s.owner_id=$2', [ships, owner], true),
    when,
  );
  const other = await fighters(
    c,
    (await hullRows(c, 'part.engagement_id=$1 AND part.side<>$2', [id, side], true)).filter(exposed),
    when,
  );
  const seen = [];
  const held = await localTruce(c,when,[...candidates,...other],battle.body_id);
  if (atSite && (held(owner,enemy) || held(owner,battle.site_owner)))
    throw new CommandError('not_available',notices.reliefEnded);
  for (const f of other) {
    if (
      (!markedTarget || f.id === markedTarget) &&
      !f.protected &&
      f.row.owner_id !== owner &&
      (await visibleShipOwner(c, owner, f.id, when)) === f.row.owner_id
    )
      seen.push(f);
  }
  if (markedTarget && !seen.length) throw new CommandError('not_found', notices.lostHostile);
  let entered = 0;
  for (const gun of candidates) {
    if (!readyForOrder(gun) || gun.row.engagement_id || (gun.protected && side === 'defense')) continue;
    const target = seen.find((t) => !held(owner,t.row.owner_id,gun.row,t.row) && inReach(gun, t.position));
    if (
      atSite
        ? atmosphericState(gun.row, battle.body_id) !== 'hover' || !inReach(gun, rally.point)
        : !target
    )
      continue;
    // Return-fire and hold preferences still govern an arriving defender.
    await join(c, battle, side, gun, atSite ? undefined : target!.id);
    if (side === 'attack') {
      if (atSite) await witness(c, enemy, id, [gun], rally.title, when);
      else if (target) await witness(c, target.row.owner_id, id, [gun], target.name, when);
    }
    entered++;
  }
  if (!entered) throw new CommandError('not_available', notices.reliefPast);
  if (side === 'attack') await voidShield(c, owner, when);
  return entered;
}

export async function fireOnMarked(
  c: pg.PoolClient,
  player: string,
  ids: string[],
  target: string,
  now: number,
  strike: LockedStrike,
) {
  const [opponent] = await hullRows(c, 's.id=$1', [target], true);
  if (!opponent) throw new CommandError('not_found', notices.lostHostile);
  if (opponent.engagement_id) {
    const home = await c.query(
      `SELECT p.side FROM combat_participants p JOIN ships s ON p.ship_id=s.id
   WHERE p.engagement_id=$1 AND s.owner_id=$2 AND p.side<>$3 LIMIT 1`,
      [opponent.engagement_id, player, opponent.side],
    );
    if (home.rowCount) {
      await settleCoincidence(c, opponent.engagement_id, now);
      await admitWing(c, player, ids, opponent.engagement_id, home.rows[0].side, now, target);
      return;
    }
  }
  await engageShip(c, player, ids, target, now, false, undefined, strike);
}
