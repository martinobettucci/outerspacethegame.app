/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import {
  containersUsed, FUEL_HOVER_DAYS, hoverDrainMult, hoverIdleFuelUPerDay,
  MIN_FLIGHT_PC, PROBE, returnReserve, STARGATE_EXIT_SCATTER_MAX_PC, validFuelLimits,
  type FuelGuard, type FuelLimits, type Plot,
} from '@atg/shared';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { evalLazy } from '../sim/lazy.js';
import { evalShipFuel, evalShipFuelTotal, evalShipHull } from '../sim/shipDrain.js';
import { exchangeTransaction, forbidden, holdCapacity, unavailable, type Row } from './exchangeBase.js';
import { assertShipUnlisted } from './exchangeInventory.js';
import { effectiveDrive, knownStars } from './ships.js';
import { visibleBodies } from './world.js';

/** Read without taking a second world lock after the hull. There is no
 * reservation of a distant stock. Count only fuel already present and
 * subtract continuing consumption through the estimated arrival. */
async function homeward(c: pg.PoolClient, ship: Row, at: Plot, now: number) {
  const { rows } = await c.query(
    `SELECT sqrt((b.x-$2)^2+(b.y-$3)^2) AS pc, s.amount_t, s.rate_t_per_day, s.as_of,
            (b.config->>'artificial' IS NOT DISTINCT FROM 'true'
             OR b.climate IS NOT DISTINCT FROM 'poison'
             OR EXISTS (SELECT FROM custody_receipts r WHERE r.subject_id=b.id
               AND r.kind='world' AND r.phase IN ('packing','sealed'))) AS excluded
       FROM bodies b LEFT JOIN planet_stock s ON s.body_id=b.id AND s.resource=$4
      WHERE b.owner_id=$1 AND b.body_type='planet'
        AND b.config->>'annihilated' IS DISTINCT FROM 'true'
      ORDER BY pc,b.id`,
    [ship.owner_id, at.x, at.y, 'fuel_' + evalShipFuel(ship, now).type],
  );
  return rows.map(row => {
    const rate = Number(row.rate_t_per_day ?? 0);
    const stock = row.as_of ? evalLazy({
      amount: Number(row.amount_t), ratePerDay: rate, asOfMs: new Date(row.as_of).getTime(),
    }, now, config.TIME_SCALE, { min: 0 }) : 0;
    return { pc: Number(row.pc), stock, drain: Math.max(0, -rate), excluded: !!row.excluded };
  });
}

/** A probe cannot draw from a planet. Keep a leg to within scooping
 * distance of a visible star only if the scoop itself would leave it alive. */
async function scoopDistance(c: pg.PoolClient, ship: Row, at: Plot, now: number) {
  if (evalShipHull(ship, now).hp <= PROBE.scoopHullDamage) return null;
  let gap = Infinity;
  for (const star of await knownStars(c, ship.owner_id)) {
    if (star.starFuelType) gap = Math.min(gap, Math.hypot(star.x - at.x, star.y - at.y) - PROBE.scoopRangePc);
  }
  return !Number.isFinite(gap) ? null : gap <= 0 ? 0 : Math.max(MIN_FLIGHT_PC, gap);
}

/** The location of an unseen exit must not influence even the reserve.
 * Accept a gate at this berth only, never coordinates supplied by a client. */
async function chartedExit(c: pg.PoolClient, ship: Row, gateId: string) {
  const { rows: [gate] } = await c.query(
    `SELECT CASE WHEN a_body_id=$2 THEN b_body_id ELSE a_body_id END AS far
       FROM stargates WHERE id=$1 AND status='active' AND $2 IN (a_body_id,b_body_id)`,
    [gateId, ship.docked_body_id ?? ship.hover_body_id],
  );
  if (!gate) return;
  const [exit] = await visibleBodies(c, ship.owner_id, { bodyId: gate.far });
  return exit && { x: Number(exit.x), y: Number(exit.y) };
}

/** Use the actual drive at every load. A new box can lose the return,
 * even when a payment from an empty hold looked affordable. */
export async function fuelGuard(
  c: pg.PoolClient, ship: Row, now: number,
  options: { at?: Plot; travelDays?: number; gateId?: string } = {},
): Promise<FuelGuard> {
  const { travelDays = 0, gateId } = options;
  const exit = gateId ? await chartedExit(c, ship, gateId) : undefined;
  const at = exit ?? options.at ?? { x: Number(ship.x), y: Number(ship.y) };
  const approach = exit ? STARGATE_EXIT_SCATTER_MAX_PC : 0;
  const owned = await homeward(c, ship, at, now);
  const worlds = owned.filter(w => !w.excluded);
  const probe = ship.hull_category === 'probe';
  const scoop = probe ? await scoopDistance(c, ship, at, now) : null;
  const day = FUEL_HOVER_DAYS * hoverIdleFuelUPerDay(ship.hull_category, ship.hull_size, ship.probe_level ?? 1)
    * hoverDrainMult(ship.accessories ?? []);
  const boxes = Math.max(0, holdCapacity(ship) - (ship.item_cargo?.length ?? 0) - Number(ship.vehicle_containers ?? 0));
  const { stats: before } = await effectiveDrive(c, ship, at, now, config.TIME_SCALE, []);
  const active = evalShipFuel(ship, now).units;
  const tankU = probe ? evalShipFuelTotal(ship, now) : active;
  const otherU = tankU - active;
  // Match refuelOnClient: a trace at or below the pump threshold is dry.
  const usable = (speed: number) => probe ? undefined : worlds.find(w =>
    w.stock - w.drain * (travelDays + (approach + w.pc) / speed) > 1e-9);
  const current = usable(before.ordinarySpeed);
  const dryLoads: number[] = [];
  const byLoadU: number[] = [];
  for (let count = 0; count <= boxes; count++) {
    // All tonnes of the same good. Only the occupied space enters the drive.
    const { stats } = await effectiveDrive(c, { ...ship, cargo: { ore: count } }, at, now, config.TIME_SCALE, []);
    const supply = usable(stats.ordinarySpeed);
    const dry = current && current.pc * before.burnPerPc <= tankU &&
      (!supply || supply.pc * stats.burnPerPc > stats.tank) && supply !== current;
    if (dry) dryLoads.push(count);
    const way = returnReserve({
      nearestPc: worlds[0]?.pc ?? null, supplyPc: probe ? scoop : (dry ? current : supply)?.pc ?? null,
      before: before.burnPerPc, burn: stats.burnPerPc, tank: stats.tank, day,
    });
    const scatter = STARGATE_EXIT_SCATTER_MAX_PC * stats.burnPerPc;
    byLoadU.push(exit ? way + scatter : gateId ? Math.max(way, scatter + day) : way);
  }
  const reserveU = byLoadU[Math.min(boxes, containersUsed(ship.cargo ?? {}))]!;
  // If the nearest world no longer qualifies, do not release an old
  // authority's fuel just because a more distant refuge is out of range.
  const previousU = (owned[0]?.pc ?? Infinity) * before.burnPerPc;
  return { limits: ship.fuel_limits ?? {}, reserveU, byLoadU,
    ...(otherU > 0 && { otherU }),
    ...(previousU <= before.tank && previousU > reserveU && { previousU }),
    ...(dryLoads.length && { dryLoads }) };
}

export function readFuelGuard(pool: pg.Pool, player: string, shipId: string, gateId?: string) {
  return exchangeTransaction(pool, async c => {
    const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 AND owner_id=$2', [shipId, player]);
    if (!ship) forbidden(notices.doNotCommandShip);
    return fuelGuard(c, ship, gameNow(), { gateId });
  }, true);
}

/** Changing a limit is not a manual course or a new programme. The next
 * transaction reads the new setting without waking a blocked flight. */
export function setFuelLimits(pool: pg.Pool, player: string, shipId: string, limits: FuelLimits) {
  return exchangeTransaction(pool, async c => {
    if (!validFuelLimits(limits)) unavailable(notices.invalidFuelLimits);
    const { rows: [ship] } = await c.query('SELECT id FROM ships WHERE id=$1 AND owner_id=$2 FOR UPDATE', [shipId, player]);
    if (!ship) forbidden(notices.doNotCommandShip);
    await assertShipUnlisted(c, ship.id);
    await c.query('UPDATE ships SET fuel_limits=$2 WHERE id=$1', [ship.id, limits]);
    return { ok: true };
  });
}
