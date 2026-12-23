/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import {
  programmeSale,
  tollManifest,
  programmePurchase,
  type FlightProgress,
  type FlightRecord,
  type Manoeuvre,
  type Passage,
  type ResourceId,
} from '@atg/shared';
import { config } from '../config.js';
import { loadProductionSnapshot } from '../sim/rebase.js';
import { readStock, assertTradeAccess } from './exchangeBase.js';
import { lockedPaths, swapOnClient } from './exchangeSwap.js';
import { gateOnClient } from './stargates.js';
import { evalShipFuel } from '../sim/shipDrain.js';
import { cargoOnClient, refuelOnClient } from './ships.js';
import { denied, endpoint, gateTerms, over, type FlightContext } from './flightSnapshot.js';
import { tankPercent } from './flightReadings.js';

type Cargo = Extract<Manoeuvre, { kind: 'load' | 'unload' }>;
type Booking = { text: string; changes?: Partial<FlightProgress> };
function amount(t: number) {
  return Number(t.toFixed(6));
}

async function release(ctx: FlightContext, id: string, resource: ResourceId, tons: number) {
  const { c, ship, player, now } = ctx;
  const snap = await loadProductionSnapshot(c, id, now, { forUpdate: true });
  if (!snap) denied('The destination stock is missing.');
  const used = Object.values(snap.stocks).reduce((s, n) => s + (n ?? 0), 0) + snap.pooledT;
  if (used + tons > snap.storageCapT + 1e-9)
    denied('Store full. Make room for ' + amount(tons) + ' T of ' + resource + ' before resuming.');
  await cargoOnClient(c, player, ship.id, { direction: 'unload', resource, tons }, { nowMs: now });
}

export async function freight(ctx: FlightContext, r: FlightRecord, step: Cargo): Promise<Booking> {
  const { c, ship, player, now } = ctx,
    port = endpoint(ctx, step.port),
    { resource, tons, floor } = step.cargo;
  if (port.owner_id !== player || ship.docked_body_id !== port.id || ship.status !== 'docked')
    denied('Freight needs the reviewed berth on your own world.');
  if (step.kind === 'load') {
    const stock = await readStock(c, port.id, now, true);
    const available = stock[resource] ?? 0;
    if (available + 1e-9 < tons + floor)
      denied(
        resource +
          ' · ' +
          amount(available) +
          ' T at port. Need ' +
          amount(tons) +
          ' T plus ' +
          amount(floor) +
          ' T to keep.',
      );
    await cargoOnClient(c, player, ship.id, { direction: 'load', resource, tons }, { nowMs: now });
    return { text: 'Loaded ' + amount(tons) + ' T · ' + resource };
  }
  const quantity = r.signature.kind === 'trade' ? r.progress.bought : tons;
  if (!quantity || quantity < tons) denied('A confirmed purchase is required.');
  await release(ctx, port.id, resource, quantity);
  return { text: 'Delivered ' + amount(quantity) + ' T · ' + resource, changes: { bought: 0 } };
}

export async function crossing(
  ctx: FlightContext,
  p: Passage,
  r: FlightRecord,
  destination: string,
): Promise<Booking> {
  if (!p.gate) throw Error('Missing gate instruction');
  const { c, ship, player, now } = ctx;
  const terms = await gateTerms(ctx, p);
  const outbound = destination === terms.exit.id;
  if (over(ship) !== (outbound ? terms.entry : terms.exit).id)
    denied('Approach the reviewed gate entry before transit.');
  const { unit, due } = terms;
  if (unit && due > 0) {
    const { spare } = tollManifest(p, r.progress, ship.cargo ?? {});
    if (spare + 1e-9 < due)
      denied('Bring ' + amount(due) + ' T of ' + unit + ' for this toll, separate from the consignment.');
  }
  const transit = await gateOnClient(c, player, ship.id, p.gate.id, {
    nowMs: now,
    tickMs: config.TICK_MS,
  });
  return {
    text:
      'Crossed gate · ' +
      (due ? amount(due) + ' T ' + unit : 'free') +
      ' · ' +
      transit.scatterPc.toFixed(3) +
      ' pc to approach',
  };
}

export async function settleTrade(ctx: FlightContext, p: Passage, r: FlightRecord): Promise<Booking> {
  const { c, ship, player, now } = ctx;
  const proceeds = r.progress.cells ?? 0;
  const home = r.phase === 'receipts' || r.phase === 'refill';
  const world = endpoint(ctx, home ? p.home : p.away);
  if (ship.docked_body_id !== world.id || ship.status !== 'docked' || (home && world.owner_id !== player))
    denied('This operation requires the approved berth.');
  if (r.phase === 'receipts') {
    if (proceeds > 0) await release(ctx, world.id, 'fuel_cells', proceeds);
    return { text: 'Returned ' + amount(proceeds) + ' T of unspent cells', changes: { cells: 0 } };
  }
  if (r.phase === 'refill') {
    const fuel = tankPercent(ctx);
    if (fuel === null) denied('Tank level not available.');
    if (fuel >= p.refillBelow) return { text: 'Fuel above refill threshold · ' + fuel.toFixed(1) + '%' };
    const keep = 'fuel_' + evalShipFuel(ship, now).type === p.out.resource ? p.out.floor : 0;
    const units =
      keep > 0
        ? Math.max(0, ((await readStock(c, world.id, now, true))[p.out.resource] ?? 0) - keep)
        : undefined;
    if (units === 0) denied('The fuel stock is at the signed floor.');
    const fill = await refuelOnClient(c, player, ship.id, { nowMs: now, units });
    return { text: 'Refuelled ' + amount(fill.loaded) + ' u · ' + fill.fuelType };
  }
  if (r.phase !== 'sell' && r.phase !== 'buy') throw Error('Unknown payment instruction');
  await assertTradeAccess(c, world.id, player);
  const book = await lockedPaths(c, world, player, now);
  const sell = r.phase === 'sell';
  const offer = sell
    ? programmeSale(book, p.out.resource, 'fuel_cells', p.out.tons)
    : programmePurchase(book, 'fuel_cells', p.back.resource, p.back.tons);
  if (!offer)
    denied(
      sell ? 'No order can buy the signed consignment.' : 'Cannot source the full return consignment.',
    );
  const minimum = sell ? p.out.minimum * p.out.tons : p.back.tons;
  if (sell && offer.getT < minimum)
    denied('Selling price below the floor · ' + amount(offer.getT / p.out.tons) + ' cells/T');
  if (!sell) {
    if (offer.giveT > p.back.maximum * p.back.tons)
      denied('Purchase above the ceiling · ' + amount(offer.giveT / p.back.tons) + ' cells/T');
    if (offer.giveT > proceeds)
      denied('The sale earned ' + amount(proceeds) + ' T of cells. Need ' + amount(offer.giveT) + ' T.');
  }
  const expected = { give: offer.give, get: offer.get, minimumT: minimum };
  const order = { shipId: ship.id, giveT: offer.giveT, expected };
  const money = await swapOnClient(
    c,
    player,
    offer.action === 'fixed'
      ? { ...order, action: 'fixed', marketId: offer.marketId, slotIndex: offer.slotIndex }
      : { ...order, action: 'route', bodyId: world.id, give: offer.give, get: offer.get },
    now,
  );
  return {
    text:
      (sell ? 'Sold ' : 'Spent ') +
      amount(money.gaveT) +
      ' T ' +
      offer.give +
      ' · received ' +
      amount(money.gotT) +
      ' T ' +
      money.gotResource,
    changes: sell ? { cells: money.gotT } : { cells: proceeds - money.gaveT, bought: money.gotT },
  };
}
