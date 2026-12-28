/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import type pg from 'pg';
import { assessHazards, engineTravel, HAZARD_RADIUS_PC, starFieldRadiusPc, type HazardField, type HazardLeg } from '@atg/shared';
import { config } from '../config.js';
import { reportCombat } from '../services/combatReports.js';
import { destroyShip } from '../services/combatDamage.js';
import { shipPosition } from '../services/ships.js';
import { formation, onStationHp } from './convoy.js';
import { evalShipHull, type ShipRow } from './shipDrain.js';
import { bodiesAlong, fieldsAlong, hazardField, movingGrid } from './hazardGrid.js';

export function hazardLeg(ship: ShipRow): HazardLeg {
  return {
    start: { x: Number(ship.origin_x), y: Number(ship.origin_y) },
    end: { x: Number(ship.dest_x), y: Number(ship.dest_y) },
    startMs: new Date(ship.departed_at).getTime(), endMs: new Date(ship.arrives_at).getTime(),
    timeScale: config.TIME_SCALE, bends: ship.flight_leg?.bends,
  };
}

export function hazardHull(ship: ShipRow, hp: number, maxHp: number) {
  return {
    hp, maxHp, accessories: ship.accessories ?? [],
    // Each hull pays with its own engine, escorts included (DESIGN_GUIDE §8.3).
    fieldWear: engineTravel(ship.hull_category, ship.engine_type).wear,
    shields: { hot: ship.shield_hot, cold: ship.shield_cold, radio: ship.shield_radio },
  };
}

/** A dump or a scoop may overtake a pending impact. Keep the last reading
 * from BEFORE passage on that event, even if the field is later removed.
 * No global history is needed and later changes cannot rewrite it. */
export async function preservePassages(c: pg.PoolClient, row: pg.QueryResultRow, nowMs: number) {
  await c.query(`UPDATE events SET payload=payload || jsonb_build_object('snapshot',$3::jsonb)
    WHERE kind='combat_crossing' AND processed_at IS NULL AND payload->>'field'=$1
      AND due_at < $2 AND NOT (payload ? 'snapshot')`,
  [row.id, new Date(nowMs), JSON.stringify(hazardField(row))]);
}

/** Settle (fromMs,toMs] before changing the locked route. The paid-through
 * cursor survives a combat HP write, retries and late watches. A turn must
 * pass the original leg, not a shortened destination. Returns remaining HP
 * and persists it in this transaction. Zero means loss for a mortal hull. */
export async function chargeLeg(
  c: pg.PoolClient, ship: ShipRow, fromMs: number, toMs: number,
): Promise<number> {
  const { hp, maxHp } = evalShipHull(ship, toMs);
  if (!maxHp || ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at ||
      ship.origin_x == null || ship.dest_x == null) return hp;
  const leg = hazardLeg(ship);
  const from = Math.max(leg.startMs, fromMs, ship.hazard_as_of ? new Date(ship.hazard_as_of).getTime() : leg.startMs);
  const to = Math.min(leg.endMs, toMs);
  if (to <= from) return hp;

  const position = (time: number) => shipPosition(ship as Parameters<typeof shipPosition>[0], time);
  const a = position(from), b = position(to);
  const bodies = await bodiesAlong(c, a, b, to);
  const fields = new Map((await fieldsAlong(c, a, b)).map(field => [field.id, field]));
  // A pre-upgrade leg might already have paid a kinetic hit, but none
  // of its climate toll. Only a dated report proves an actual debit.
  const legacy = !ship.hazard_as_of && !ship.follow_ship_id;
  const { rows } = await c.query<{ id: string; snapshot: HazardField | null; paid: boolean }>(
    `SELECT payload->>'field' AS id, payload->'snapshot' AS snapshot, processed_at IS NOT NULL AS paid
       FROM events e WHERE kind='combat_crossing' AND payload->>'ship'=$1
         AND due_at > $2 AND due_at <= $3 AND payload @> $4::jsonb
         AND ((processed_at IS NULL AND payload ? 'snapshot')
           OR ($5 AND processed_at IS NOT NULL AND EXISTS (
             SELECT 1 FROM combat_reports r WHERE r.player_id=$6 AND r.incident_id=$1::text::uuid
               AND r.event_at=e.due_at AND r.kind='hazard'
           )))`,
    [ship.follow_ship_id ?? ship.id, new Date(from), new Date(to), JSON.stringify({
      start: ship.host_departed_ms ?? leg.startMs, finish: leg.endMs, destX: leg.end.x, destY: leg.end.y,
    }), legacy, ship.owner_id]);
  for (const { id, snapshot } of rows) if (snapshot) fields.set(id, snapshot);
  for (const { id, paid } of rows) if (paid) fields.delete(id);

  const result = assessHazards(leg, hazardHull(ship, hp, maxHp), bodies, [...fields.values()], from, to);
  const at = result.destroyedAtMs ?? to;
  if (ship.crusader_infra && !ship.follow_ship_id) {
    for (const guest of await formation(c, ship)) {
      if (guest.status === 'hovering') await onStationHp(c, guest, ship, at, position(at), from);
    }
  }
  for (const source of result.sources) {
    if (source.kind !== 'debris' || !source.damageHp) continue;
    await reportCombat(c, [ship.owner_id], {
      incident: ship.id, when: source.atMs, kind: 'hazard', title: `Debris crossing · ${ship.name}`,
      detail: `${source.damageHp.toFixed(1)} HP lost.${source.atMs === result.destroyedAtMs ? ' The hull broke apart.' : ''}`,
    });
  }
  if (result.destroyedAtMs !== undefined) {
    await destroyShip(c, ship, position(at), at);
    return 0;
  }
  const instant = new Date(at);
  await c.query('UPDATE ships SET hull_hp=$2,hull_as_of=$3,hazard_as_of=$3 WHERE id=$1',
    [ship.id, result.hp, instant]);
  Object.assign(ship, { hull_hp: result.hp, hull_as_of: instant, hazard_as_of: instant });
  return result.hp;
}

/** The hulls in flight which the field or the blast of this star may still charge. */
export function crossersOfNova(star: ShipRow, at: number) {
  const radius = Math.max(HAZARD_RADIUS_PC, starFieldRadiusPc(Number(star.r_nova)));
  return { where: movingGrid + ' AND departed_at < $4', values: [star.x, star.y, radius, new Date(at)] };
}

/** Settle before a star disappears or changes into a black hole. A fast
 * ship may have crossed the entire field and escaped the blast already. */
export async function beforeNova(c: pg.PoolClient, star: ShipRow, at: number) {
  const crossers = crossersOfNova(star, at);
  const { rows } = await c.query(`SELECT * FROM ships WHERE ${crossers.where} ORDER BY id FOR UPDATE`, crossers.values);
  for (const ship of rows) await chargeLeg(c, ship, new Date(ship.departed_at).getTime(), at);
}
