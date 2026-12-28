/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import {manifest} from '../messages/catalogue.js';
import { notices } from '../messages/catalogue.js';
import {
  programmeSale,
  tollManifest,
  programmePurchase,
  programmeTape,
  STARGATE_EXIT_SCATTER_MAX_PC,
  type Plot,
  type ResourceBundle,
  type FlightProgress,
  type FlightRecord,
  type Manoeuvre,
  type Passage,
  type ResourceId,
} from '@atg/shared';
import { config } from '../config.js';
import { readStock, assertTradeAccess, holdCapacity } from './exchangeBase.js';
import { lockedPaths, swapOnClient } from './exchangeSwap.js';
import { gateOnClient } from './stargates.js';
import { evalShipFuel } from '../sim/shipDrain.js';
import { cargoOnClient, effectiveDrive, refuelOnClient } from './ships.js';
import { fuelGuard } from './fuelLimits.js';
import { unattendedTender } from './fuelPayment.js';
import { denied, endpoint, gateTerms, over, position, type FlightContext } from './flightSnapshot.js';
import { tankPercent } from './flightReadings.js';

type Cargo = Extract<Manoeuvre, { kind: 'load' | 'unload' }>;
type Booking = { text: string; changes?: Partial<FlightProgress> };
/** A payment on the receipt: « 4 T ore + 1.2 T fuel_cold ». */
function slip(paid: ResourceBundle) {
  return Object.entries(paid).map(([resource, tons]) => amount(tons) + ' T ' + resource).join(' + ');
}
function amount(t: number) {
  return Number(t.toFixed(6));
}

export async function freight(ctx: FlightContext, r: FlightRecord, step: Cargo): Promise<Booking> {
  const { c, ship, player, now } = ctx,
    port = endpoint(ctx, step.port),
    { resource, tons, floor } = step.cargo;
  if (port.owner_id !== player || ship.docked_body_id !== port.id || ship.status !== 'docked')
    denied(notices.freightNeedsReviewedBerthOwn);
  if (step.kind === 'load') {
    const stock = await readStock(c, port.id, now, true);
    const available = stock[resource] ?? 0;
    if (available + 1e-9 < tons + floor)
      denied(
        manifest.stock(resource,amount(available),amount(tons),amount(floor)),
      );
    await cargoOnClient(c, player, ship.id, { direction: 'load', resource, tons }, { nowMs: now });
    return { text: 'Loaded ' + amount(tons) + ' T · ' + resource };
  }
  const quantity = r.signature.kind === 'trade' ? r.progress.bought : tons;
  if (!quantity || quantity < tons) denied(notices.confirmedPurchaseRequired);
  // @spec docs/BACKLOG.md#O5-23. A delivery may overfill, as one by hand does.
  await cargoOnClient(c, player, ship.id, { direction: 'unload', resource, tons: quantity }, { nowMs: now });
  return { text: 'Delivered ' + amount(quantity) + ' T · ' + resource, changes: { bought: 0 } };
}

/** Fuel that the signed trip still needs, with the hold full and the longest
 * exit of each gate, plus one day of hover (docs/EXCHANGE.md §11.4, §11.7). */
export async function tripReserve(ctx: FlightContext, p: Passage, r: FlightRecord): Promise<number> {
  const { c, ship, now } = ctx;
  let at: Plot = position(ship);
  let pc = 0;
  for (const step of programmeTape(p).slice(r.progress.index)) {
    if (step.kind !== 'gate' && step.kind !== 'fly') continue;
    pc += step.kind === 'gate' ? STARGATE_EXIT_SCATTER_MAX_PC : Math.hypot(step.port.x - at.x, step.port.y - at.y);
    at = step.port;
  }
  const full = { ...ship, cargo: {}, item_cargo: [], vehicle_containers: holdCapacity(ship) };
  const { stats } = await effectiveDrive(c, full, position(ship), now, config.TIME_SCALE, []);
  // Home can be dry. A full flight cannot erase a supply reachable
  // once the consignment has been unloaded at the berth.
  const home = await fuelGuard(c, { ...ship, cargo: {} }, now, {
    at: p.home, travelDays: pc / stats.ordinarySpeed,
  });
  return pc * stats.burnPerPc + Math.max(...home.byLoadU);
}

/** What the hold may spend at this step. The consignment, its proceeds and the
 * tolls to come were signed for another use. */
function freeHold(ctx: FlightContext, p: Passage, r: FlightRecord): ResourceBundle {
  const hold: ResourceBundle = { ...ctx.ship.cargo };
  const step = programmeTape(p)[r.progress.index]!.kind;
  const take = (resource: ResourceId, tons: number) => {
    hold[resource] = Math.max(0, (hold[resource] ?? 0) - tons);
  };
  const done = (kind: Manoeuvre['kind']) =>
    programmeTape(p).slice(0, r.progress.index).some((s) => s.kind === kind);
  if (done('load') && !done('sell')) take(p.out.resource, p.out.tons);
  if (done('buy') && !done('unload')) take(p.back.resource, r.progress.bought ?? 0);
  if (done('sell') && !done('receipts')) take('fuel_cells', r.progress.cells ?? 0);
  const { remaining } = tollManifest(p, r.progress, ctx.ship.cargo ?? {});
  if (step !== 'gate' && p.gate?.resource) take(p.gate.resource as ResourceId, remaining * p.gate.tollCap);
  return hold;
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
    denied(notices.approachReviewedGateEntryTransit);
  const { unit, due } = terms;
  const { spare } = tollManifest(p, r.progress, ship.cargo ?? {});
  const short = !!unit && due > 0 && spare + 1e-9 < due;
  const transit = await gateOnClient(c, player, ship.id, p.gate.id, {
    nowMs: now,
    tickMs: config.TICK_MS,
    ...(short && {
      spendable: freeHold(ctx, p, r),
      tender: await unattendedTender(c, {
        get: unit as ResourceId, gotT: Math.max(due, p.gate.tollCap), reserveT: await tripReserve(ctx, p, r), limits: p.fuelLimits,
        lacking: manifest.toll(amount(due), unit),
      }),
    }),
  });
  return {
    text:
      'Crossed gate · ' +
      (transit.paid ? slip(transit.paid.received) : 'free') +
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
    denied(notices.operationRequiresApprovedBerth);
  if (r.phase === 'receipts') {
    if (proceeds > 0)
      await cargoOnClient(c, player, ship.id, { direction: 'unload', resource: 'fuel_cells', tons: proceeds }, { nowMs: now });
    return { text: 'Returned ' + amount(proceeds) + ' T of unspent cells', changes: { cells: 0 } };
  }
  if (r.phase === 'refill') {
    const fuel = tankPercent(ctx);
    if (fuel === null) denied(notices.tankLevelNotAvailable);
    if (fuel >= p.refillBelow) return { text: 'Fuel above refill threshold · ' + fuel.toFixed(1) + '%' };
    const keep = 'fuel_' + evalShipFuel(ship, now).type === p.out.resource ? p.out.floor : 0;
    const units =
      keep > 0
        ? Math.max(0, ((await readStock(c, world.id, now, true))[p.out.resource] ?? 0) - keep)
        : undefined;
    if (units === 0) denied(notices.fuelStockSignedFloor);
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
      sell ? notices.noOrderBuySignedConsignment : notices.cannotSourceFullReturnConsignment,
    );
  const minimum = sell ? p.out.minimum * p.out.tons : p.back.tons;
  if (sell && offer.getT < minimum)
    denied(manifest.floor(amount(offer.getT / p.out.tons)));
  if (!sell) {
    if (offer.giveT > p.back.maximum * p.back.tons)
      denied(manifest.ceiling(amount(offer.giveT / p.back.tons)));
  }
  // The proceeds pay first. Fuel completes them, never another cargo.
  const short = !sell && offer.giveT > proceeds;
  const expected = { give: offer.give, get: offer.get, minimumT: minimum };
  const order = { shipId: ship.id, giveT: offer.giveT, expected };
  const money = await swapOnClient(
    c,
    player,
    offer.action === 'fixed'
      ? { ...order, action: 'fixed', marketId: offer.marketId, slotIndex: offer.slotIndex }
      : { ...order, action: 'route', bodyId: world.id, give: offer.give, get: offer.get },
    now,
    short ? await unattendedTender(c, {
      get: offer.get, gotT: offer.getT, reserveT: await tripReserve(ctx, p, r), limits: p.fuelLimits,
      lacking: manifest.proceeds(amount(proceeds), amount(offer.giveT)),
    }) : {},
    short ? { ...freeHold(ctx, p, r), fuel_cells: proceeds } : undefined,
  );
  const spent = money.gaveT - (money.replacedT ?? 0);
  return {
    text:
      (sell ? 'Sold ' : 'Spent ') +
      slip({
        ...(spent > 0 && { [offer.give]: spent }),
        ...(money.paidFuel && { [money.paidFuel.resource]: money.paidFuel.tons }),
      }) +
      ' · received ' +
      amount(money.gotT) +
      ' T ' +
      money.gotResource,
    changes: sell ? { cells: money.gotT } : { cells: proceeds - spent, bought: money.gotT },
  };
}
