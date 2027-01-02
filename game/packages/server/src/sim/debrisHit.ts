/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
import type pg from 'pg';
import { isLiveJunk, junkHitHp, junkHitLeaves, type HazardBody } from '@atg/shared';
import { reportCombat } from '../services/combatReports.js';
import { bodiesAlong } from './hazardGrid.js';
import { evalShipHull, type ShipRow } from './shipDrain.js';
import { catchUpFlares, debrisAt } from './stoppedHazards.js';

export type SurfaceMove = 'landing' | 'takeoff';
const MOVES = { crossing: 'crossing', landing: 'landing', takeoff: 'take-off' };

/** Tell the owner what one field cost. The mailbox stores a tenth of a point,
 * so a smaller graze is not worth a letter. */
export async function reportHit(
  c: pg.PoolClient, ship: ShipRow, move: keyof typeof MOVES, hp: number, atMs: number,
) {
  const lost = hp.toFixed(1);
  if (!Number(lost)) return;
  await reportCombat(c, [ship.owner_id], {
    incident: ship.id, when: atMs, kind: 'hazard', title: `Debris ${MOVES[move]} · ${ship.name}`, detail: `${lost} HP lost.`,
  });
}

/** What lies between a world and the sky at one instant. A whole fleet that
 * leaves together reads it once. Null when no field covers the world. */
export async function skyOver(c: pg.PoolClient, place: { x: number; y: number }, nowMs: number) {
  const p = { x: Number(place.x), y: Number(place.y) };
  const tonnes = await debrisAt(c, p, nowMs);
  return isLiveJunk(tonnes) ? { tonnes, bodies: await bodiesAlong(c, p, p, nowMs) } : null;
}

/** Settle the hull to this instant, take the hit off it in memory, and return
 * the HP lost. A caller that writes the whole row itself needs no more. */
export function strikeHull(ship: ShipRow, sky: { tonnes: number; bodies: HazardBody[] } | null, nowMs: number) {
  if (!sky || ship.hull_category === 'personal') return 0;
  const { hp, maxHp, net, kinetic } = evalShipHull(catchUpFlares(ship, sky.bodies, nowMs), nowMs);
  if (!maxHp) return 0;
  const left = junkHitLeaves(hp, junkHitHp(sky.tonnes, ship.accessories ?? []));
  Object.assign(ship, {
    hull_hp: left, hull_as_of: new Date(nowMs), hull_wear_hp_per_day: net, hull_kinetic_hp_per_day: kinetic,
  });
  return hp - left;
}

/** One landing or one take-off, one hit. Call it in the transaction that
 * changes the status of the locked ship, behind the test of that status: a
 * replay then finds the ship already on the other side. The rebase of the
 * caller follows and sets the rates of the new place. */
export async function surfaceStrike(c: pg.PoolClient, ship: ShipRow, move: SurfaceMove, nowMs: number) {
  if (ship.hull_category === 'personal') return;
  const lost = strikeHull(ship, await skyOver(c, ship as { x: number; y: number }, nowMs), nowMs);
  if (!lost) return;
  await c.query(`UPDATE ships SET hull_hp=$2,hull_as_of=$3,hull_wear_hp_per_day=$4,hull_kinetic_hp_per_day=$5
    WHERE id=$1`, [ship.id, ship.hull_hp, ship.hull_as_of, ship.hull_wear_hp_per_day, ship.hull_kinetic_hp_per_day]);
  await reportHit(c, ship, move, lost, nowMs);
}
