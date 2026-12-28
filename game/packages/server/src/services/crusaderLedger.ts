/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 */
/**
 * What takes from the stores of a Crusader during the coming game day, for its
 * owner. The daily service and the orders are paid in the
 * order of their hours, on a copy of the stores, by the functions that pay them.
 */
import type pg from 'pg';
import {
  emptyWatch, usedGrams, workDone, toTonnes,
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
import { projectShipWorks } from './shipWorks.js';
import { workRow } from './works.js';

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
    'SELECT * FROM works WHERE ship_id=$1 AND NOT cargo AND closed_at IS NULL ORDER BY started_at,seq', [host.id]);
  const { rows: events } = await client.query(
    `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='crusader_daily'
       AND payload->>'shipId'=$1 ORDER BY due_at LIMIT 1`, [host.id]);

  const end = nowMs + Math.ceil(gameDaysToRealMs(1, config.TIME_SCALE));
  let dailyAt = events.length ? Math.max(nowMs, new Date(events[0].due_at).getTime()) : Infinity;
  const flows: Flows = [];
  let view = projectShipWorks(host, orders.map(workRow), 'ship', nowMs);
  const opening = view.served.works.map(w => usedGrams(w));
  // Between meals and launches the workshop is the only consumer.
  // Stop at each launch so that its fuel comes out before the next bill.
  while (view.now < end) {
    const { served, stock, now } = view;
    const at = Math.min(end, dailyAt, ...served.works.filter(w => w.kind === 'ship' &&
      w.state === 'running' && !workDone(w)).map(w => now + w.totalMs - w.doneMs));
    view = projectShipWorks({ ...host, crusader_stock: stock }, served.works, 'ship', at);
    if (at === dailyAt) {
      await dailyService(client, host, guests, view.stock, dailyAt, flows);
      dailyAt = Infinity;
    }
    for (const [i, w] of view.served.works.entries()) {
      if (w.kind !== 'ship' || !workDone(w) || workDone(served.works[i]!)) continue;
      const p = w.order!.payload, engine = String(p.engine ?? host.engine_type ?? 'cold');
      const units = drawBirthFuel(view.stock, String(p.category), String(p.size), engine);
      if (units > 0) use(flows, `fuel_${engine}` as ResourceId, units, { kind: 'order', id: w.id });
    }
    view = projectShipWorks({ ...host, crusader_stock: view.stock }, view.served.works, 'ship', at);
  }
  for (const [i, w] of view.served.works.entries()) {
    if (w.prepaid || w.state === 'suspended' || w.state === 'held') continue;
    const bill = usedGrams(w);
    for (const key of Object.keys(w.price) as ResourceId[]) {
      const grams = (bill[key] ?? 0) - (opening[i]![key] ?? 0);
      if (grams || w.state === 'waiting')
        use(flows, key, toTonnes({ [key]: grams })[key] ?? 0, { kind: 'order', id: w.id });
    }
  }
  return gatherFlows(flows);
}
