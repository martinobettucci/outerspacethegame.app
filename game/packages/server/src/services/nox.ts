/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices, type Notice } from '../messages/catalogue.js';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import {
  NOX_MATERIAL,
  NOX_PULL_HOURS,
  roomForNox,
  winchDebit,
  type NoxWork,
} from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §19/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { scheduleLoss } from '../sim/stoppedHazards.js';
import { enqueue, type EventHandler } from '../sim/events.js';
import { evalShipFuelTotal, evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { isExcluded } from './diplomacyAccess.js';
import { requireCrewForFlight, requirePortMovement } from './diplomacyPorts.js';
import { requireFlightStores } from './lifeSupport.js';
import { gameHoursMs } from './combatRules.js';
import { holdCapacity } from './hold.js';
import { exchangeTransaction } from './exchangeBase.js';
import { lockGround } from './hullLocks.js';
import { CommandError } from './planets.js';

type Db = pg.PoolClient;
type Order = NoxWork & { owner: string };
function capacity(s: ShipRow) {
  return roomForNox({
    containers: holdCapacity(s),
    cargo: s.cargo ?? {},
    itemCargo: s.item_cargo,
    vehicleContainers: Number(s.vehicle_containers ?? 0),
  });
}
function unavailable(message: Notice): never {
  throw new CommandError('not_available', message);
}
/** Lock the current world first, just like gate passage and departure.
 * Never lock a location chosen from an unverified request. Recheck
 * both links after locking the hull, even on a delayed wake. */
async function station(c: Db, id: string, player?: string) {
  await lockGround(c, { hulls: [id], owner: player, port: true });
  const hit = await c.query(
    `SELECT b.id FROM bodies b JOIN ships s ON s.hover_body_id=b.id
 WHERE s.id=$1 AND ($2::uuid IS NULL OR s.owner_id=$2) FOR UPDATE OF b`,
    [id, player ?? null],
  );
  return hit.rows[0]?.id;
}
async function dry(c: Db, world: string, at: number) {
  // The world lock serialises the last debit. The winning ship was
  // already settled, so this covers only the other working holds.
  const { rows } = await c.query(
    `SELECT * FROM ships WHERE hover_body_id=$1
  AND nox_work IS NOT NULL ORDER BY id FOR UPDATE`,
    [world],
  );
  for (const other of rows) {
    const work = other.nox_work as Order;
    const locked = other.hull_as_of ? new Date(other.hull_as_of).getTime() : 0;
    await record(c, other, Math.max(at, locked, work.started), null);
  }
}
async function controlled(c: Db, player: string, shipId: string) {
  const {
    rows: [s],
  } = await c.query('SELECT * FROM ships WHERE id=$1 AND owner_id=$2 FOR UPDATE', [shipId, player]);
  if (!s) throw new CommandError('not_found', notices.noVesselFleet);
  return s;
}
async function inspect(c: Db, s: ShipRow, world: string, at: number) {
  if (s.status !== 'hovering' || s.hover_body_id !== world || s.follow_ship_id || s.docked_body_id)
    unavailable(notices.holdPositionOrbitAbovePoison);
  if (
    !s.harvest_rig ||
    s.claiming_target_id ||
    s.harvesting_star_id ||
    s.transfer_target_id ||
    s.morphing_shield
  )
    unavailable(notices.fitFreeHarvestRigFinish);
  await requirePortMovement(c, { ...s, nox_work: null }, at);
  await requireCrewForFlight(c, s, at);
  await requireFlightStores(c, s, at);
  if (evalShipFuelTotal(s, at) <= 1e-9) unavailable(notices.tankCannotHoldShipStation);
  if ((await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1', [s.id])).rowCount)
    unavailable(notices.endAutomaticOrdersLoweringWinch);
  const {
    rows: [body],
  } = await c.query(
    `SELECT id FROM bodies WHERE id=$1 AND body_type='planet' AND climate='poison'
  AND x=$2 AND y=$3 AND (config->>'annihilated') IS DISTINCT FROM 'true' FOR SHARE`,
    [world, s.x, s.y],
  );
  if (!body || (await isExcluded(c, world, s.owner_id)))
    unavailable(notices.noAccessiblePoisonSeamReach);
  const {
    rows: [deposit],
  } = await c.query('SELECT amount_t FROM deposits WHERE body_id=$1 AND resource=$2 FOR UPDATE', [
    world,
    NOX_MATERIAL,
  ]);
  if (!deposit || Number(deposit.amount_t) <= 1e-9) unavailable(notices.noxSeamExhausted);
  return { room: capacity(s), stock: Number(deposit.amount_t) };
}
export function publicWork(work?: Order | null): NoxWork | null {
  if (!work) return null;
  const { id, world, started, due, target, delivered } = work;
  return { id, world, started, due, target, delivered };
}
async function record(c: Db, ship: ShipRow, at: number, next: Order | null, credit = 0) {
  // Settle the two HP clocks before replacing the order. The existing
  // ambient rate, active fuel and survival remain independent.
  const { hp, net, kinetic } = evalShipHull(ship, at);
  await settleStore(c, ship, at);
  const cargo = { ...ship.cargo };
  if (credit > 0) cargo[NOX_MATERIAL] = Number(cargo[NOX_MATERIAL] ?? 0) + credit;
  await c.query(`UPDATE ships SET nox_work=$2,cargo=$3,hull_hp=$4,hull_as_of=$5,
    hull_wear_hp_per_day=$6,hull_kinetic_hp_per_day=$7 WHERE id=$1`, [
    ship.id,
    next,
    cargo,
    hp,
    new Date(at),
    net,
    kinetic,
  ]);
  await settleStore(c, ship, at);
  if (kinetic && hp > 0) await scheduleLoss(c, { ...ship, nox_work: next }, hp, net, kinetic, at);
  if (next) await enqueue(c, 'nox_pull', new Date(next.due), { shipId: ship.id, run: next.id });
}
export function startWinch(
  pool: pg.Pool,
  player: string,
  id: string,
  world: string,
  target: number,
  now?: number,
) {
  return exchangeTransaction(pool, async (c) => {
    const source = await station(c, id, player);
    const s = await controlled(c, player, id);
    if (source !== world || source !== s.hover_body_id) unavailable(notices.checkPositionOverSeam);
    const at = now ?? gameNow();
    if (s.nox_work) unavailable(notices.winchAlreadyOut);
    const { room } = await inspect(c, s, world, at);
    if (
      !Number.isFinite(target) ||
      target < 0.001 ||
      target > room + 1e-9 ||
      Math.abs(target * 1000 - Math.round(target * 1000)) > 1e-7
    )
      unavailable(notices.chooseMassWholeKilogramsFits);
    const work: Order = {
      id: randomUUID(),
      world,
      owner: player,
      started: at,
      due: at + gameHoursMs(NOX_PULL_HOURS),
      target: Math.min(room, target),
      delivered: 0,
    };
    await record(c, s, at, work);
    return { work: publicWork(work)! };
  }, false, notices.berthChangedCheckFleetRetrying);
}
export function stopWinch(pool: pg.Pool, player: string, id: string, run: string, now?: number) {
  return exchangeTransaction(pool, async (c) => {
    const s = await controlled(c, player, id),
      work = s.nox_work as Order | null;
    const at = now ?? gameNow();
    if (!work || work.id !== run || work.owner !== player) unavailable(notices.pullNoLongerActive);
    if (at >= work.due) unavailable(notices.pullSettlingCheckHoldStopping);
    await record(c, s, at, null);
    return { delivered: work.delivered };
  }, false, notices.berthChangedCheckFleetRetrying);
}
export const noxPull: EventHandler = async (c, event) => {
  const at = event.dueAt.getTime();
  const origin = await station(c, String(event.payload.shipId));
  const {
    rows: [s],
  } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [event.payload.shipId]);
  const work = s?.nox_work as Order | null;
  if (
    !s ||
    !work ||
    origin !== work.world ||
    s.owner_id !== work.owner ||
    work.id !== event.payload.run ||
    work.due !== at
  )
    return;
  // A delayed worker may encounter a more recent combat or stock basis.
  // Never pay retroactively out of that newer physical state.
  const basis = s.hull_as_of ? new Date(s.hull_as_of).getTime() : 0;
  if (basis > at) {
    await c.query('UPDATE ships SET nox_work=NULL WHERE id=$1', [s.id]);
    return;
  }
  let seam: { stock: number; room: number };
  try {
    seam = await inspect(c, s, work.world, at);
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    return record(c, s, at, null);
  }
  const credit = winchDebit(work, seam.stock, seam.room);
  if (!(credit > 1e-9)) return record(c, s, at, null);
  const changed = await c.query(
    `UPDATE deposits SET amount_t=GREATEST(0,amount_t-$3),as_of=$4
  WHERE body_id=$1 AND resource=$2 AND amount_t>=$3`,
    [work.world, NOX_MATERIAL, credit, event.dueAt],
  );
  if (changed.rowCount !== 1) throw Error('Missing locked Nox deposit');
  const delivered = work.delivered + credit;
  const more = delivered < work.target - 1e-9 && Math.min(seam.stock, seam.room) > credit + 1e-9;
  await record(
    c,
    s,
    at,
    more ? { ...work, delivered, started: at, due: at + gameHoursMs(NOX_PULL_HOURS) } : null,
    credit,
  );
  if (seam.stock <= credit + 1e-9) await dry(c, work.world, at);
};
