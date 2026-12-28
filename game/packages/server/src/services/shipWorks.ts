/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** Between inventory changes, use the same queue as on a world. The hold
 * and colony have no base flow. A tank may already be holding station. */
import type pg from 'pg';
import {
  advanceWorks, builtMs, keptForPeople, type StarFuel, residentNeeds, serveWorks, type ResourceBundle, type SchoolStore,
} from '@atg/shared';
import { evalShipFuel, rescheduleActiveTank } from '../sim/shipDrain.js';
import { residentsAboard } from '../sim/aboard.js';
import { enqueue } from '../sim/events.js';
import { dayMs, workReading, workRow, worksReadings, worksStore, writeWorks,
  type ServedWorks, type SiteWork, type WorkReading } from './works.js';
import { orderDeadline } from './orderClock.js';

type Ship = pg.QueryResultRow;
type Store = 'tank' | 'ship' | 'hold';
const storeOf = (w: SiteWork): Store => w.order?.payload.tank ? 'tank' : w.order?.cargo ? 'hold' : 'ship';
type Db = pg.Pool | pg.PoolClient;
export const shipReserve = (ship: Ship) => ship.crusader_pop
  ? keptForPeople(residentNeeds(residentsAboard(ship.crusader_pop), true, 0)) : {};

/** A store is always written together with all of its clocks at one instant.
 * A late event must never move that instant backwards. */
export function projectShipWorks(ship: Ship, rows: SiteWork[], store: Store, at: number) {
  const works = rows.filter(w => storeOf(w) === store);
  const start = works[0]?.asOfMs ?? at;
  const now = Math.max(start, at), day = dayMs();
  const tank = store === 'tank' ? evalShipFuel(ship, start) : null;
  const key = tank ? 'fuel_' + tank.type : '';
  const stock: ResourceBundle = tank ? { [key]: tank.units } : { ...(store === 'hold' ? ship.cargo : ship.crusader_stock) };
  const kept = store === 'ship' ? shipReserve(ship) : {};
  const base: ResourceBundle = tank ? { [key]: Number(ship.fuel_rate_u_per_day ?? 0) } : {};
  const end = advanceWorks(works, { stock, kept, base }, now - start, day);
  const next = serveWorks(end.works, { stock: end.stock, kept, base }, day);
  const served: ServedWorks = {
    works: next.works.map((w, i): SiteWork => {
      const paid = end.turns.find(t => t.id === w.id && t.turn === 'finished');
      return { ...works[i]!, ...w, asOfMs: now, ...(paid && { paidAtMs: start + paid.atMs }) };
    }),
    kept, base, nextMs: next.nextMs,
  };
  return { served, stock: end.stock, now };
}

export interface AboardReading {
  works: WorkReading[];
  cargo: SchoolStore;
  colony?: SchoolStore;
  tank?: SchoolStore;
}

/** The visitor sees how much steel went into this hull, never the port's
 * other jobs, remaining stock, floor, workshop id or forecast. */
export function guestRepair(w: SiteWork, at: number): WorkReading {
  const now = Math.max(w.asOfMs, at);
  const doneMs = builtMs({ ...w, asOf: new Date(w.asOfMs).toISOString() }, now);
  const endMs = w.state === 'running' && w.limitMs === w.totalMs ? w.totalMs - doneMs : null;
  const reading = workReading({ ...w, doneMs }, now, { endMs, startMs: null, stop: null });
  return { ...reading, subject: { store: 'ship', name: 'workshop' } };
}

/** Owner-filtered fleet readings. Projections never write or lock. */
export async function fleetWorks(db: Db, player: string, ships: Ship[], at: number) {
  const result = new Map<string, AboardReading>();
  if (!ships.length) return result;
  const { rows } = await db.query(
    `SELECT w.* FROM works w JOIN ships s ON w.ship_id=s.id
       WHERE s.owner_id=$1 AND w.ship_id=ANY($2::uuid[]) AND w.closed_at IS NULL
       ORDER BY w.ship_id,w.started_at,w.seq`, [player, ships.map(s => s.id)]);
  const { rows: visits } = await db.query(
    `SELECT w.* FROM works w JOIN port_receipts p ON p.work_id=w.id AND p.state='open'
     JOIN ships s ON w.target_ship_id=s.id AND s.owner_id=p.player_id AND p.ship_id=s.id
     WHERE w.kind='port' AND s.owner_id=$1 AND s.id=ANY($2::uuid[]) AND s.status='docked'
       AND s.docked_body_id=w.body_id AND w.closed_at IS NULL`, [player, ships.map(s => s.id)]);
  for (const ship of ships) {
    const orders = rows.filter(r => r.ship_id === ship.id).map(workRow);
    const works = visits.filter(r => r.target_ship_id === ship.id).map(r => guestRepair(workRow(r), at));
    if (!orders.length && !works.length && !ship.crusader_infra) continue;
    const read = (store: Store) => {
      const { served, stock, now } = projectShipWorks(ship, orders, store, at);
      works.push(...worksReadings(served, stock, now).values());
      return worksStore(served, stock);
    };
    result.set(ship.id, { works, cargo: read('hold'), ...(ship.crusader_infra && { colony: read('ship') }),
      ...(orders.some(w => storeOf(w) === 'tank') && { tank: read('tank') }) });
  }
  return result;
}

/** The caller holds this hull. Use before changing its inventory and again
 * after the change. A resupply can restart a waiting job at this instant. */
export async function settleShipWorks(c: pg.PoolClient, id: string, at: number, current?: Ship) {
  const { rows } = await c.query(
    'SELECT * FROM works WHERE ship_id=$1 AND closed_at IS NULL ORDER BY started_at,seq FOR UPDATE', [id]);
  if (!rows.length) return [];
  const ship = (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0];
  if (!ship?.owner_id) return [];
  const orders = rows.map(workRow);
  const clocks: SiteWork[] = [];
  let wake = Infinity;
  for (const store of ['ship', 'hold', 'tank'] as const) {
    if (!orders.some(w => storeOf(w) === store)) continue;
    const { served, stock, now } = projectShipWorks(ship, orders, store, at);
    clocks.push(...served.works);
    if (store === 'tank') {
      const type = evalShipFuel(ship, now).type;
      const units = stock[('fuel_' + type) as StarFuel] ?? 0;
      const fuel = { ...ship.fuel, [type]: units };
      await c.query('UPDATE ships SET fuel=$2,fuel_as_of=$3 WHERE id=$1', [id, fuel, new Date(now)]);
      if (current) Object.assign(current, { fuel, fuel_as_of: new Date(now), fuel_rate_u_per_day: ship.fuel_rate_u_per_day });
      await rescheduleActiveTank(c, id, units, Number(ship.fuel_rate_u_per_day ?? 0), now);
    } else {
      const column = store === 'hold' ? 'cargo' : 'crusader_stock';
      for (const key of Object.keys(stock) as (keyof ResourceBundle)[]) if (stock[key] === 0) delete stock[key];
      if (JSON.stringify(stock) !== JSON.stringify(ship[column] ?? {}))
        await c.query(`UPDATE ships SET ${column}=$2 WHERE id=$1`, [id, stock]);
      if (current) current[column] = stock;
    }
    await writeWorks(c, { bodyId: id, ownerId: ship.owner_id, shipName: ship.name, sealed: false }, served, now);
    if (served.nextMs !== null) {
      const turn = now + served.nextMs;
      if (!served.works.some(w => orderDeadline(w, now) === turn)) wake = Math.min(wake, turn);
    }
  }
  // Ends already have a delivery alarm. Only a predicted shortage needs a
  // separate wake. A dry hold is woken by the next cargo movement.
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND kind='work_step' AND payload->>'shipId'=$1`, [id]);
  if (Number.isFinite(wake)) await enqueue(c, 'work_step', new Date(wake), { shipId: id });
  return clocks;
}

export async function settleStore(c: pg.PoolClient, ship: Ship, at: number) {
  if (ship.crusader_infra || Object.values(ship.conversions ?? {}).some((x: any) => x?.workId))
    await settleShipWorks(c, ship.id, at, ship);
}
