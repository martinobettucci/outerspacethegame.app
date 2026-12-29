/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.193 | docs/SCHEMA.md §169 */
import type pg from 'pg';
import { HULL_WEAR_FLOOR_HP, isLiveJunk, junkCellOf } from '@atg/shared';
import { config } from '../config.js';
import { chartInstant } from '../sim/events.js';
import { bodiesAlong } from '../sim/hazardGrid.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { catchUpFlares, refreshCell } from '../sim/stoppedHazards.js';

/** The share of a field that a day left before migration 169. It belongs to
 * the past: nothing else may read it. */
export const FORMER_KEEP_PER_DAY = 0.9;
const FORMER_THINNING = -Math.log(FORMER_KEEP_PER_DAY);

/** HP that the former rule took over some days, from its rate at their start. */
export const formerWear = (rate: number, days: number) =>
  rate * -Math.expm1(-FORMER_THINNING * Math.max(0, days)) / FORMER_THINNING;

/** Close the former rates at one instant, so that the new ones never apply to
 * a day already lived. No hull is lost here. */
export async function settleFormerDebris(c: pg.PoolClient, nowMs: number) {
  const at = new Date(nowMs), day = gameDaysToRealMs(1, config.TIME_SCALE);
  await chartInstant(c, nowMs);
  const { rows: hulls } = await c.query<ShipRow>(
    'SELECT * FROM ships WHERE hull_kinetic_hp_per_day>0 ORDER BY id FOR UPDATE');
  const cells = new Map<string, { x: number; y: number }>();
  for (const ship of hulls) {
    const p = { x: Number(ship.x), y: Number(ship.y) };
    const debris = Number(ship.hull_kinetic_hp_per_day);
    const since = ship.hull_as_of ? new Date(ship.hull_as_of).getTime() : nowMs;
    if (since > nowMs) continue;
    const bare = { ...ship, hull_kinetic_hp_per_day: 0, hull_wear_hp_per_day: Number(ship.hull_wear_hp_per_day) + debris };
    const { hp, net } = evalShipHull(catchUpFlares(bare, await bodiesAlong(c, p, p, nowMs), nowMs), nowMs);
    const left = Math.max(Math.min(hp, HULL_WEAR_FLOOR_HP), hp - formerWear(debris, (nowMs - since) / day));
    await c.query(`UPDATE ships SET hull_hp=$2,hull_as_of=$3,hull_wear_hp_per_day=$4,hull_kinetic_hp_per_day=0
      WHERE id=$1`, [ship.id, left, at, net]);
    cells.set(`${junkCellOf(p.x)},${junkCellOf(p.y)}`, p);
  }
  await c.query("DELETE FROM events WHERE processed_at IS NULL AND kind='debris_loss'");
  // A late crossing meets the mass that the field had at its own instant.
  await c.query(
    `UPDATE events e SET payload=e.payload || jsonb_build_object('snapshot',jsonb_build_object(
         'id',f.id,'x',f.x,'y',f.y,'asOfMs',floor(extract(epoch FROM e.due_at)*1000),
         'amountT',COALESCE((e.payload#>>'{snapshot,amountT}')::float8,f.amount_t)*power($2::float8,greatest(0,
           (extract(epoch FROM e.due_at)::float8*1000-COALESCE((e.payload#>>'{snapshot,asOfMs}')::float8,
             extract(epoch FROM f.as_of)::float8*1000))/$3::float8))))
      FROM junk_fields f WHERE e.kind='combat_crossing' AND e.processed_at IS NULL
        AND e.payload->>'field'=f.id::text AND e.due_at<$1`, [at, FORMER_KEEP_PER_DAY, day]);
  const { rows: fields } = await c.query('SELECT id,amount_t,as_of FROM junk_fields ORDER BY id FOR UPDATE');
  for (const field of fields) {
    const days = Math.max(0, nowMs - field.as_of.getTime()) / day;
    const tonnes = Number(field.amount_t) * FORMER_KEEP_PER_DAY ** days;
    if (!isLiveJunk(tonnes)) await c.query('DELETE FROM junk_fields WHERE id=$1', [field.id]);
    else if (days > 0) await c.query('UPDATE junk_fields SET amount_t=$2,as_of=$3 WHERE id=$1', [field.id, tonnes, at]);
  }
  for (const { x, y } of cells.values()) await refreshCell(c, x, y, nowMs, true);
}
