/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DIPLOMACY.md §4 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.163 */
import type pg from 'pg';
import { isExchangeResource, validExchangeQuantity, programmeSpare, type FuelSignature, type LineToll, type LineWorld } from '@atg/shared';
import { requireWorldService, worldMode } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { observe } from '../observatory/journal.js';
import type { Held, LineCourse } from '../sim/lineCourse.js';
import type { ShipRow } from '../sim/shipDrain.js';
import { recordTradeTransfer } from './combatRules.js';
import { moveStock, tryExchange } from './exchangeBase.js';
import { settlePayment, unattendedTender } from './fuelPayment.js';
import { programmeReserve } from './flightCargo.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';

export function postLineToll(pool: pg.Pool, player: string, id: string, price: { resource: string; tons: number } | null) {
  if (price && (!isExchangeResource(price.resource) || !validExchangeQuantity(price.tons)))
    throw new CommandError('not_available', notices.invalidCargo);
  return orderTransaction(pool, async c => {
    const { rowCount } = await c.query(`SELECT id FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet'
      AND config->>'annihilated' IS NULL FOR UPDATE`, [id, player]);
    if (!rowCount) throw new CommandError('not_found', notices.planetNotYours);
    await requireWorldService(c, id, 'credits', true);
    await c.query('UPDATE bodies SET line_toll=$2 WHERE id=$1', [id, price]);
    return { ok: true };
  });
}

export interface StopPlanet {
  id: string;
  name: string;
  x: number;
  y: number;
  owner_id: string | null;
  line_toll: LineToll | null;
}

export function portOf(world: StopPlanet, visitor: string, free: boolean): LineWorld {
  const { id, name, x, y } = world;
  return { id, name, x, y, ...(!free && world.owner_id && world.owner_id !== visitor &&
    world.line_toll && { toll: world.line_toll }) };
}

/** A paid right survives a change of ruler or price. A former ruler cannot
 * collect an unpaid debt. A free passage never becomes a bill mid-stop. */
export function currentToll(held: Held, world?: StopPlanet): LineToll | undefined {
  return held.paid || !held.creditor || world?.owner_id !== held.creditor ? undefined : world.line_toll ?? undefined;
}

export function lineFuelFloor(order: LineCourse, now: number, hover: number) {
  const held = order.held!;
  return hover * Math.max(0, held.until - now) / order.dayMs +
    Math.max(held.onwardFuel + order.reserve, held.returnFuel);
}

/** Settle the price and the right to leave in the same transaction. On an
 * automatic refusal, even a late stock or protection refusal, restore every
 * debit. The caller saves the stop right before releasing the hull. */
export async function collectLineToll(
  c: pg.PoolClient, ship: ShipRow, order: LineCourse, world: StopPlanet, now: number,
  manual?: { price: LineToll; fuel?: FuelSignature },
) {
  const held = order.held!;
  const price = currentToll(held, world);
  if (!price || !world.owner_id || (manual && (price.resource !== manual.price.resource || price.tons !== manual.price.tons)))
    throw new CommandError('not_available', notices.lineStale);
  const owner = world.owner_id;
  const pay = async () => {
    if (await worldMode(c, world.id) !== 'active') throw new CommandError('not_available', notices.lineStale);
    const signed = manual ? undefined : (await c.query(
      'SELECT signature,progress FROM ship_programmes WHERE ship_id=$1 AND player_id=$2 AND blocked IS NULL',
      [ship.id, ship.owner_id])).rows[0];
    const tender = manual ? { fuel: manual.fuel } : await unattendedTender(c, {
      get: price.resource, gotT: price.tons,
      // A circuit protects its whole tape, home included. Any other ship
      // protects its return from here. Both keep what this course needs.
      reserveT: signed && await programmeReserve(c, ship, now, signed.signature, signed.progress, order),
      floorU: lineFuelFloor(order, now, Math.max(0, -Number(ship.fuel_rate_u_per_day))),
      // Nobody reviewed this price: a host cannot take the whole ceiling for a trifle.
      limits: signed?.signature.fuelLimits ?? {}, unseen: true,
    });
    const payer = { ...ship, cargo: { ...ship.cargo } };
    const paid = await settlePayment(c, {
      spendable: signed ? programmeSpare(signed.signature, signed.progress, payer.cargo) : undefined,
      ship: payer, bodyId: world.id, resource: price.resource, dueT: price.tons, nowMs: now, tender, channel: 'line',
    });
    await recordTradeTransfer(c, ship.owner_id, owner, paid.receivedT, now);
    await c.query('UPDATE ships SET cargo=$2 WHERE id=$1', [ship.id, payer.cargo]);
    await moveStock(c, world.id, paid.received, now);
    await observe(c, 'toll', null, now, { world: world.id, ship: ship.id, trader: ship.owner_id, owner,
      resource: price.resource, amount: price.tons, stop: held.ticket });
  };
  if (manual) await pay();
  else if (!(await tryExchange(c, pay)).ok) return;
  held.paid = true;
  held.world.toll = price;
}
