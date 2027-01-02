/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.95 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import type pg from 'pg';
import {
  HAZARD_RADIUS_PC, JUNK_CELL_PC, SPATIAL_GRID_CELL_PC as width,
  junkCellOf, starFieldRadiusPc, starFlareAtMs, type HazardBody, type HazardField, type Vec2,
} from '@atg/shared';
import { config } from '../config.js';
import { sweptGrid } from '../services/combatGrid.js';

// The expressions must match bodies_grid even with a generic statement plan.
// Interpolate only the constant cell width and the fixed parameter positions.
export const bodyGrid = `floor(x / ${width}) BETWEEN floor($1::float8 / ${width}) AND floor($2::float8 / ${width})
  AND floor(y / ${width}) BETWEEN floor($3::float8 / ${width}) AND floor($4::float8 / ${width})`;
export const discGrid = `floor(x / ${width}) BETWEEN floor(($1::float8-$3::float8)/${width}) AND floor(($1+$3)/${width})
  AND floor(y / ${width}) BETWEEN floor(($2::float8-$3::float8)/${width}) AND floor(($2+$3)/${width})`;
export const movingGrid = `status='transit' AND hull_category<>'personal' AND owner_id IS NOT NULL
  AND box(point(origin_x,origin_y),point(dest_x,dest_y)) &&
      box(point($1::float8-$3::float8,$2::float8-$3::float8),point($1+$3,$2+$3))`;

function bounds(a: Vec2, b: Vec2, r: number) {
  return [Math.min(a.x,b.x)-r, Math.max(a.x,b.x)+r, Math.min(a.y,b.y)-r, Math.max(a.y,b.y)+r];
}

/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/SCHEMA.md §118
 * The rule of every star before its own draw. A star without one still follows
 * it, and a star that already flared keeps it. Secret, like every threshold. */
export const UNDRAWN_FLARE_FRACTION = 0.05;

export function flareFraction(star: pg.QueryResultRow): number {
  return Number(star.star_flare_fraction ?? UNDRAWN_FLARE_FRACTION);
}

/** No fuel ledger or forecast leaves the server. Legacy rows may not yet
 * have a stored onset, so derive it from their last materialisation. */
export function flareOnset(star: pg.QueryResultRow): number | null {
  if (star.star_flare_at) return new Date(star.star_flare_at).getTime();
  return starFlareAtMs(Number(star.star_fuel_stock), Number(star.star_fuel_initial), flareFraction(star),
    Number(star.star_fuel_rate_u_per_day), star.star_fuel_as_of ? new Date(star.star_fuel_as_of).getTime() : 0,
    config.TIME_SCALE);
}

export async function bodiesAlong(c: pg.PoolClient, a: Vec2, b: Vec2, at: number): Promise<HazardBody[]> {
  // Largest generated star: R_nova = 40 * cbrt(16), climate radius ~50.4 pc.
  const pad = Math.max(HAZARD_RADIUS_PC, starFieldRadiusPc(40 * Math.cbrt(16)));
  const { rows } = await c.query(
    `SELECT id,name,x,y,body_type,r_nova,star_fuel_type,star_fuel_stock,star_fuel_initial,
            star_fuel_as_of,star_fuel_rate_u_per_day,star_flare_at,star_flare_fraction
       FROM bodies WHERE body_type IN ('star','black_hole') AND ${bodyGrid}
        AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4 ORDER BY id`, bounds(a,b,pad));
  return rows.map(row => {
    const onset = row.body_type === 'star' ? flareOnset(row) : null;
    return {
      id: row.id, name: row.name, x: Number(row.x), y: Number(row.y), bodyType: row.body_type,
      starFieldPc: starFieldRadiusPc(Number(row.r_nova)), starFuelType: row.star_fuel_type,
      flaring: onset !== null && onset <= at, flareAtMs: onset ?? undefined,
    };
  });
}

export function hazardField(row: pg.QueryResultRow): HazardField {
  return { id: row.id, x: Number(row.x), y: Number(row.y),
    amountT: Number(row.amount_t), asOfMs: new Date(row.as_of).getTime() };
}

export async function fieldsAlong(c: pg.PoolClient, a: Vec2, b: Vec2) {
  // Include neighbours at an integer-ms cut exactly on a reverse entry.
  const { rows } = await c.query(
    `SELECT id,x,y,amount_t,as_of FROM junk_fields
      WHERE cell_x BETWEEN $1 AND $2 AND cell_y BETWEEN $3 AND $4 ORDER BY id`,
    bounds(a,b,JUNK_CELL_PC).map(junkCellOf));
  return rows.map(hazardField);
}

const stopped = `${sweptGrid}
       AND s.owner_id IS NOT NULL AND s.hull_category<>'personal' AND s.status<>'warehoused'
       AND s.status IN ('idle','stranded','hovering','docked')
       AND s.x BETWEEN $1 AND $2 AND s.y BETWEEN $3 AND $4`;

export async function stoppedNear(c: pg.PoolClient, p: Vec2, radius: number, skipBusy = false) {
  const { rows } = await c.query(
    `SELECT s.* FROM ships s WHERE ${stopped}
       ORDER BY s.id FOR UPDATE OF s${skipBusy ? ' SKIP LOCKED' : ''}`, bounds(p,p,radius));
  return rows;
}

export async function stoppedCount(c: pg.PoolClient, p: Vec2, radius: number): Promise<number> {
  const { rows } = await c.query(`SELECT count(*)::int AS n FROM ships s WHERE ${stopped}`, bounds(p,p,radius));
  return rows[0].n;
}
