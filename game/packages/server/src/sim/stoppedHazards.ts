/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.95 | docs/SCHEMA.md §118 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import type pg from 'pg';
import {
  debrisLossDays, evalJunkAmount, HAZARD_RADIUS_PC, HULL_WEAR_FRACTION_PER_DAY, JUNK_CELL_PC,
  junkCellOf, junkWearDrive, junkWearMost, noxWearPerDay, shieldForStarField, starFieldWearMult,
  starFlareAtMs, starIsFlaring, type HazardBody,
} from '@atg/shared';
import { CommandError } from '../services/planets.js';
import { notices } from '../messages/catalogue.js';
import { config } from '../config.js';
import { destroyShip } from '../services/combatDamage.js';
import { reportCombat } from '../services/combatReports.js';
import { lockFleets } from '../services/hullLocks.js';
import { enqueue, type EventHandler } from './events.js';
import { rollStarFlareFraction } from '../gen/rolls.js';
import {
  bodiesAlong, flareFraction, flareOnset, stoppedCount, stoppedNear, UNDRAWN_FLARE_FRACTION,
} from './hazardGrid.js';
import { crossingTime, evalLazy, gameDaysToRealMs } from './lazy.js';
import { evalShipHull, rebaseShipHull, shipMaxHp, type ShipRow } from './shipDrain.js';

// A command can acquire the ship lock before a pending worker edge. Split
// at each ignition since its last settled instant, without moving that edge
// for any of the other ships in the same disc.
export function catchUpFlares(ship: ShipRow, bodies: HazardBody[], nowMs: number): ShipRow {
  if (ship.shield_radio) return ship;
  const since = new Date(ship.hull_as_of ?? ship.created_at ?? nowMs).getTime();
  const onsets = bodies.filter(b => b.flaring && b.flareAtMs !== undefined && b.flareAtMs > since &&
    b.flareAtMs < nowMs && Math.hypot(b.x-ship.x, b.y-ship.y) <= HAZARD_RADIUS_PC)
    .map(b => b.flareAtMs!).sort((a,b) => a-b);
  let current = ship;
  for (const at of onsets) {
    const { hp, maxHp, net, kinetic } = evalShipHull(current, at);
    current = {
      ...current, hull_hp: hp, hull_as_of: new Date(at), hull_kinetic_hp_per_day: kinetic,
      hull_wear_hp_per_day: net
        - maxHp * HULL_WEAR_FRACTION_PER_DAY * starFieldWearMult(ship.accessories ?? []),
    };
  }
  return current;
}

/** Must be called under the departure lock, before any prepaid fitting
 * or fuel burn. The normal departure rebase freezes the resulting HP. */
export async function checkDeparture(c: pg.PoolClient, ship: ShipRow, nowMs: number) {
  if (ship.hull_category === 'personal' || (ship.follow_ship_id && ship.status === 'docked')) return;
  if (!ship.shield_radio) {
    const p = { x: Number(ship.x), y: Number(ship.y) };
    const current = catchUpFlares(ship, await bodiesAlong(c,p,p,nowMs), nowMs);
    if (current !== ship) Object.assign(ship, current);
  }
  if (ship.hull_kinetic_hp_per_day > 0 && evalShipHull(ship, nowMs).hp <= 0)
    throw new CommandError('not_available', notices.hullLostInDebris);
}

/** Tonnes of debris in the cell of a point. A field dated later than nowMs
 * has not been seen by this instant yet. */
export async function debrisAt(c: pg.PoolClient, p: { x: number; y: number }, nowMs: number) {
  const { rows: [field] } = await c.query(
    'SELECT amount_t,as_of FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [junkCellOf(p.x), junkCellOf(p.y)]);
  if (!field || field.as_of.getTime() > nowMs) return 0;
  return evalJunkAmount(Number(field.amount_t), field.as_of.getTime(), nowMs, config.TIME_SCALE);
}

export async function stoppedRates(c: pg.PoolClient, ship: ShipRow, nowMs: number) {
  const p = { x: Number(ship.x), y: Number(ship.y) };
  let zones = 0, climates = 0;
  const bodies = await bodiesAlong(c, p, p, nowMs);
  for (const body of bodies) {
    const d = Math.hypot(body.x - p.x, body.y - p.y);
    if (!ship.shield_radio && d <= HAZARD_RADIUS_PC && (body.bodyType === 'black_hole' || body.flaring)) zones++;
    // A docked ship is under the world's climate instead of the star's.
    if (ship.status === 'docked' || body.bodyType !== 'star' || !(body.starFieldPc && d <= body.starFieldPc)) continue;
    const shield = shieldForStarField(body.starFuelType);
    if (shield && !ship['shield_' + shield]) climates++;
  }
  // The ground shelters a hull. It meets the field when it lands or takes off.
  const kinetic = ship.status === 'docked' ? 0 : junkWearDrive(await debrisAt(c, p, nowMs), ship.accessories ?? []);
  const current = catchUpFlares(ship, bodies, nowMs);
  return { zones, climates, kinetic, hp: evalShipHull(current, nowMs).hp };
}

async function refresh(c: pg.PoolClient, ship: ShipRow, nowMs: number) {
  if (ship.hull_as_of && new Date(ship.hull_as_of).getTime() > nowMs) return;
  const { hp, maxHp } = await rebaseShipHull(c, ship, nowMs, { repairHpPerDay: Number(ship.hull_repair_hp_per_day ?? 0) });
  // A hull inside a carrier is docked without a port.
  return ship.status === 'docked' && ship.docked_body_id && maxHp > 0 && hp >= maxHp - 1e-9 ? ship : undefined;
}

/** @spec docs/BACKLOG.md#O4-20 | docs/DESIGN_GUIDE.md §8.7. A workshop that
 * holds a full hull bills the wear of the place. When that wear changes, the
 * port settles again, once. The worker does it: an order never locks a port here. */
async function settleWorkshops(c: pg.PoolClient, full: readonly (ShipRow | undefined)[], nowMs: number) {
  const berths = new Map<string, string>();
  for (const ship of full) if (ship) berths.set(ship.docked_body_id, ship.id);
  if (!berths.size) return;
  const { rows } = await c.query(
    `SELECT DISTINCT body_id FROM buildings WHERE body_id=ANY($1::uuid[]) AND key='workshop' AND status='active'
       ORDER BY body_id`, [[...berths.keys()]]);
  for (const port of rows) await enqueue(c, 'hull_repaired', new Date(nowMs), { shipId: berths.get(port.body_id) });
}

/** Freeze the previous stopped rate at a deposit or collection, for every
 * hull in this cell, including neighbours who didn't issue the order. The
 * order holds its own hull and the field. It never waits for a neighbour
 * whose captain may be waiting for that field. The worker, which runs
 * alone, settles any such hull from the same instant. */
export async function refreshCell(c: pg.PoolClient, x: number, y: number, nowMs: number, wait = false) {
  const i = junkCellOf(x), j = junkCellOf(y);
  const center = { x: (i+0.5)*JUNK_CELL_PC, y: (j+0.5)*JUNK_CELL_PC };
  const ships = await stoppedNear(c, center, JUNK_CELL_PC/2, !wait);
  const hulls: (ShipRow | undefined)[] = [];
  for (const ship of ships) {
    if (junkCellOf(ship.x) === i && junkCellOf(ship.y) === j) hulls.push(await refresh(c, ship, nowMs));
  }
  await settleWorkshops(c, hulls, nowMs);
  if (!wait && await stoppedCount(c, center, JUNK_CELL_PC/2) > ships.length)
    await enqueue(c, 'hazard_rebase', new Date(nowMs), { x, y });
}

export async function scheduleLoss(
  c: pg.PoolClient, ship: ShipRow, hp: number, rate: number, kinetic: number, nowMs: number,
) {
  const { id: shipId, nox_work: pull } = ship;
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND kind='debris_loss'
    AND payload->>'shipId'=$1`, [shipId]);
  const days = debrisLossDays(hp, rate, kinetic, junkWearMost(ship.accessories ?? []), pull && nowMs >= pull.started && nowMs < pull.due ? {
    days: (pull.due - nowMs) / gameDaysToRealMs(1, config.TIME_SCALE),
    wearPerDay: noxWearPerDay(shipMaxHp(ship), !!ship.shield_radio),
  } : undefined);
  if (days === null) return;
  const at = nowMs + gameDaysToRealMs(days, config.TIME_SCALE);
  await enqueue(c, 'debris_loss', crossingTime(at, nowMs), { shipId });
}

export const debrisLoss: EventHandler = async (c, event) => {
  // The loss takes the carried hulls too: all of them before the first one.
  await lockFleets(c, () => [String(event.payload.shipId)]);
  const { rows: [ship] } = await c.query(
    `SELECT * FROM ships WHERE id=$1 AND hull_kinetic_hp_per_day > 0
       AND status IN ('idle','stranded','hovering') FOR UPDATE`, [event.payload.shipId]);
  const nowMs = event.dueAt.getTime();
  if (!ship || ship.hull_as_of > event.dueAt || evalShipHull(ship, nowMs).hp > 1e-9) return;
  await reportCombat(c, [ship.owner_id], {
    incident: ship.id, when: nowMs, kind: 'hazard', title: `Debris · ${ship.name}`,
    detail: 'The hull broke apart while holding position in a debris field.',
  });
  await destroyShip(c, ship, { x: ship.x, y: ship.y }, nowMs, 'wear');
};

/** A projected onset is replaceable until the first flaring instant.
 * Thereafter a rate change cannot postpone, replay or erase exposure. */
export async function scheduleFlare(
  c: pg.PoolClient, star: ShipRow, nowMs: number, stock: number, rate: number,
) {
  const initial = Number(star.star_fuel_initial);
  const previous = flareOnset(star);
  const fraction = flareFraction(star);
  const active = starIsFlaring(stock, initial, fraction);
  const at = active && previous !== null && previous <= nowMs ? previous :
    starFlareAtMs(stock, initial, fraction, rate, nowMs, config.TIME_SCALE);
  if (star.star_flare_at && previous === at) return;
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND kind='star_flare'
    AND payload->>'bodyId'=$1`, [star.id]);
  await c.query('UPDATE bodies SET star_flare_at=$2 WHERE id=$1',
    [star.id, at === null ? null : new Date(at)]);
  if (at !== null) await enqueue(c, 'star_flare', new Date(at), { bodyId: star.id });
}

export const starFlare: EventHandler = async (c, event) => {
  const nowMs = event.dueAt.getTime();
  const { rows: [star] } = await c.query(
    `SELECT x,y FROM bodies WHERE id=$1 AND body_type='star' AND star_flare_at=$2 FOR UPDATE`,
    [event.payload.bodyId, event.dueAt]);
  if (!star) return;
  const hulls: (ShipRow | undefined)[] = [];
  for (const ship of await stoppedNear(c, { x: star.x, y: star.y }, HAZARD_RADIUS_PC)) {
    if (!ship.shield_radio && Math.hypot(star.x - ship.x, star.y - ship.y) <= HAZARD_RADIUS_PC)
      hulls.push(await refresh(c, ship, nowMs));
  }
  await settleWorkshops(c, hulls, nowMs);
};

/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/SCHEMA.md §118
 * The one draw of a star born before thresholds of its own, queued by migration
 * 118 because SQL does not hold the secret. A star that already flares keeps
 * flaring. A star now below its threshold ignites from this draw, never before. */
export const starThreshold: EventHandler = async (c, event) => {
  const { rows: [star] } = await c.query(`SELECT * FROM bodies WHERE id=$1 AND body_type='star'
    AND star_flare_fraction IS NULL FOR UPDATE`, [event.payload.bodyId]);
  if (!star) return;
  // An order given since the migration may have dated the reserve later.
  const asOfMs: number | undefined = star.star_fuel_as_of?.getTime();
  const nowMs = Math.max(event.dueAt.getTime(), asOfMs ?? 0);
  const rate = Number(star.star_fuel_rate_u_per_day ?? 0);
  const stock = evalLazy({ amount: Number(star.star_fuel_stock ?? 0), ratePerDay: rate, asOfMs: asOfMs ?? nowMs },
    nowMs, config.TIME_SCALE, { min: 0 });
  const flared = starIsFlaring(stock, Number(star.star_fuel_initial), UNDRAWN_FLARE_FRACTION)
    || (!!star.star_flare_at && star.star_flare_at.getTime() <= nowMs);
  const fraction = flared ? UNDRAWN_FLARE_FRACTION : rollStarFlareFraction(config.LUCK_PEPPER, star.seed);
  await c.query('UPDATE bodies SET star_flare_fraction=$2 WHERE id=$1', [star.id, fraction]);
  if (flared) return;
  // Read the onset from this instant: an older anchor would backdate the wear.
  await scheduleFlare(c, {
    ...star, star_flare_fraction: fraction, star_flare_at: null,
    star_fuel_stock: stock, star_fuel_as_of: new Date(nowMs),
  }, nowMs, stock, rate);
};

/** Finish a cell whose neighbours were busy during a deposit, or bring one
 * active order across the upgrade. Either is safe to replay after a newer
 * order, departure or loss. */
export const hazardRebase: EventHandler = async (c, event) => {
  const nowMs = event.dueAt.getTime();
  if (event.payload.x !== undefined) {
    await refreshCell(c, Number(event.payload.x), Number(event.payload.y), nowMs, true);
  } else if (event.payload.bodyId) {
    const { rows: [star] } = await c.query(`SELECT * FROM bodies WHERE id=$1 AND body_type='star'
      AND star_flare_at IS NULL AND star_fuel_rate_u_per_day < 0 FOR UPDATE`, [event.payload.bodyId]);
    if (star) await scheduleFlare(c, star, star.star_fuel_as_of?.getTime() ?? nowMs,
      Number(star.star_fuel_stock), Number(star.star_fuel_rate_u_per_day));
  } else {
    const { rows: [ship] } = await c.query(`SELECT * FROM ships WHERE id=$1
      AND status IN ('idle','stranded','hovering','docked') FOR UPDATE`, [event.payload.shipId]);
    if (ship) await settleWorkshops(c, [await refresh(c, ship, nowMs)], nowMs);
  }
};
