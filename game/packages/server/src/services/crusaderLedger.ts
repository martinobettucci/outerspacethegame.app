/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 */
/**
 * What takes from the stores of a Crusader during the coming game day, for its
 * owner. The daily service and the instalments of the orders are paid in the
 * order of their hours, on a copy of the stores, by the functions that pay them.
 */
import type pg from 'pg';
import {
  emptyWatch,
  gatherFlows,
  sharedNeeds,
  type Eater,
  type FlowSource,
  type Residents,
  type ResourceFlow,
  type ResourceId,
  type ResourceLedger,
} from '@atg/shared';
import { config } from '../config.js';
import { drawBirthFuel, residentsAboard, serveAboard, type Taken } from '../sim/aboard.js';
import { escortFuel, guestMeal } from '../sim/guestLedger.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { splitShares } from '../sim/production.js';
import { readCrews, type ShipRow } from '../sim/shipDrain.js';
import { shipPosition } from './ships.js';
import { payStepFrom } from './workOrders.js';

type Flows = ResourceFlow[];
const use = (flows: Flows, resource: ResourceId, tPerDay: number, source: FlowSource) =>
  flows.push({ resource, made: false, tPerDay, source });

/** The residents, then the ships with the colony, as `crusader_daily` serves them. */
async function dailyService(
  client: pg.PoolClient, host: ShipRow, guests: ShipRow[], stock: Record<string, number>, atMs: number, flows: Flows,
) {
  const residents: Residents = residentsAboard(host.crusader_pop);
  const eaters = (resource: ResourceId, eater: Eater) => eater === 'living'
    ? sharedNeeds(residents, resource === 'oxygen' ? 'oxygen' : 'water')
      .map(({ people, weight }) => ({ source: { kind: 'people' as const, people }, weight }))
    : [{ source: { kind: 'people' as const, people: eater }, weight: 1 }];
  serveAboard(residents, stock, (resource, tonnes, eater) => {
    for (const { source, part } of splitShares(tonnes, eaters(resource, eater))) use(flows, resource, part, source);
  });
  const crews = await readCrews(client, guests.map((g) => g.id));
  const point = shipPosition(host as Parameters<typeof shipPosition>[0], atMs);
  for (const guest of guests) {
    const crew = crews.get(guest.id) ?? emptyWatch();
    const meal = guestMeal(guest, crew, stock, atMs, (resource, tonnes, eater) => {
      if (eater !== 'living') use(flows, resource, tonnes, { kind: 'hoverCrew', people: eater });
    });
    if (meal?.lost || guest.status !== 'hovering') continue;
    const fuel = await escortFuel(client, guest, point, stock);
    if (fuel.paid) use(flows, fuel.resource, fuel.due, { kind: 'hoverFuel' });
  }
}

export async function readCrusaderLedger(
  db: pg.Pool | pg.PoolClient, host: ShipRow, nowMs: number,
): Promise<ResourceLedger> {
  if (!host.crusader_pop) return {};
  // Reading only: nothing here writes or locks.
  const client = db as pg.PoolClient;
  const { rows: guests } = await client.query(
    "SELECT * FROM ships WHERE follow_ship_id=$1 AND status IN ('hovering','docked') ORDER BY id", [host.id]);
  const { rows: orders } = await client.query(
    'SELECT * FROM work_orders WHERE ship_id=$1 ORDER BY created_at,id', [host.id]);
  const { rows: events } = await client.query(
    `SELECT kind,due_at,payload FROM events WHERE processed_at IS NULL AND (
       (kind='crusader_daily' AND payload->>'shipId'=$1) OR
       (kind='work_step' AND payload->>'orderId'=ANY($2::text[])))`,
    [host.id, orders.map((o) => o.id)]);

  const end = nowMs + gameDaysToRealMs(1, config.TIME_SCALE);
  const due = (event: { due_at: Date | string }) => Math.max(nowMs, new Date(event.due_at).getTime());
  const daily = events.find((e) => e.kind === 'crusader_daily');
  // With no alarm, or one put off past the window, the day takes no daily service.
  let dailyAt = daily ? due(daily) : Infinity;
  const queue = orders.map((order) => {
    const event = events.find((e) => e.kind === 'work_step' && e.payload.orderId === order.id);
    return { order, done: Number(order.steps_done), at: event ? due(event) : Infinity,
      stepMs: event ? Math.ceil(Number(event.payload.stepMs)) : 0 };
  });
  const stock: Record<string, number> = { ...(host.crusader_stock ?? {}) };
  const flows: Flows = [];
  const waiting = new Set<string>();

  for (;;) {
    const next = queue.filter((q) => q.stepMs > 0 && q.at <= end).sort((a, b) => a.at - b.at)[0];
    // One millisecond of room: the alarm hour is rounded up to a whole one.
    if (dailyAt <= Math.min(end + 1, next?.at ?? Infinity)) {
      await dailyService(client, host, guests, stock, dailyAt, flows);
      dailyAt = Infinity;
      continue;
    }
    if (!next) break;
    const { order } = next;
    const at = next.at;
    next.at += next.stepMs;
    if (queue[0] !== next) continue;
    if (!payStepFrom(stock, order.cost)) {
      waiting.add(order.id);
      continue;
    }
    for (const [resource, total] of Object.entries(order.cost as Record<string, number>))
      use(flows, resource as ResourceId, total / Number(order.steps_total), { kind: 'order', id: order.id });
    if (++next.done < Number(order.steps_total)) continue;
    queue.shift();
    if (order.kind !== 'ship') continue;
    const engine = String(order.payload.engine ?? host.engine_type ?? 'cold');
    const units = drawBirthFuel(stock, String(order.payload.category), String(order.payload.size), engine);
    if (units > 0) use(flows, `fuel_${engine}` as ResourceId, units, { kind: 'order', id: order.id });
  }
  // An order that could not pay keeps its bill in sight, at nothing.
  for (const order of orders.filter((o) => waiting.has(o.id)))
    for (const resource of Object.keys(order.cost))
      use(flows, resource as ResourceId, 0, { kind: 'order', id: order.id });
  return gatherFlows(flows);
}
