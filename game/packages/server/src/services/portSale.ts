/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** The movement and its payment share the caller's transaction. No route
 * supplies a price to settlePayment without matching today's tariff. */
import { settleStore } from './shipWorks.js';
import type pg from 'pg';
import {
  isPortSupply, occupiesDock, portLineDue, portOrderMatches, PORT_MAX_DAYS, PORT_SERVICES,
  validExchangeQuantity, validPortCharge, type PortBoard, type PortOrder, type PortService, type ResourceBundle,
} from '@atg/shared';
import { requireWorldService } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { visitorRule, type VisitorPrivileges } from './diplomacyAccess.js';
import { requireClearLines, requirePortMovement } from './diplomacyPorts.js';
import { postStock, recordExchange, unavailable, writeHold, type Row } from './exchangeBase.js';
import { settlePayment, type Payment } from './fuelPayment.js';
import { combine, items } from './portAccounting.js';
import { openReceipt } from './portLedger.js';
import { costsAtPort, tariffs } from './portPrices.js';
import { worksAtPort } from './portStock.js';
import { CommandError } from './planets.js';
import { followWorks } from './works.js';

export function changedPort(e: unknown): e is CommandError & { current: Pick<PortBoard, 'prices' | 'rates' | 'ally'> } {
  return e instanceof CommandError && e.refusal === notices.portChanged && 'current' in e;
}

/** Internal callers pass the order through the same command that guards the
 * movement. A flight programme without a signature can never spend here. */
export async function collectVisit(
  c: pg.PoolClient, ship: Row, bodyId: string, visitor: VisitorPrivileges, service: 'landing' | 'parking',
  now: number, order?: PortOrder, allowedHours?: number,
) {
  if (visitor.owner || !visitor.ownerId) {
    if (order) unavailable(notices.portOwn);
    return;
  }
  const lines: PortService[] = [service];
  if (service === 'landing' && occupiesDock(ship.hull_category, ship.hull_size)) lines.push('berth');
  if (!order) {
    if (await costsAtPort(c, bodyId, visitor.ally, lines)) unavailable(notices.portReview);
    return;
  }
  if (order.bodyId !== bodyId || lines.length !== order.lines.length ||
      lines.some((key, i) => order.lines[i]?.service !== key)) unavailable(notices.portReview);
  for (const { service: key, quantity } of order.lines) {
    if (key === 'landing' && quantity !== 1) unavailable(notices.portReview);
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > PORT_MAX_DAYS ||
        (key === 'berth' && allowedHours != null && quantity > Math.ceil(allowedHours / 24))) {
      unavailable(notices.portStay);
    }
  }
  await settleBill(c, ship, order, now);
  const berth = order.lines.find(l => l.service === 'berth');
  return berth && portLineDue(berth) > 0 ? berth.quantity : undefined;
}

export async function settleBill(c: pg.PoolClient, ship: Row, order: PortOrder, now: number) {
  const { bodyId, lines } = order;
  const player = ship.owner_id;
  if (!lines.length || new Set(lines.map(l => l.service)).size !== lines.length ||
      lines.some(l => !PORT_SERVICES.includes(l.service) || !validExchangeQuantity(l.quantity))) {
    unavailable(notices.portReview);
  }
  const rule = await visitorRule(c, bodyId, player);
  if (rule.owner) unavailable(notices.portOwn);
  if (rule.excluded || !rule.ownerId) unavailable(notices.portClosed);
  await requireWorldService(c, bodyId, 'hostSupply', true);
  const { prices, rates } = await tariffs(c, bodyId, rule.ally);
  if (order.hostId !== rule.ownerId || order.ally !== rule.ally ||
      lines.some(l => !portOrderMatches(l, prices[l.service], rates[prices[l.service].resource]))) {
    const publicRates = Object.fromEntries(Object.values(prices).map(p => [p.resource, rates[p.resource]]));
    throw Object.assign(new CommandError('not_available', notices.portChanged),
      { current: { prices, rates: publicRates, ally: rule.ally } });
  }
  if ((await c.query('SELECT FROM port_receipts WHERE player_id=$1 AND ref=$2 LIMIT 1',
      [player, order.ref])).rowCount) unavailable(notices.portDuplicate);

  const payer = order.payerId === ship.id ? ship : (await c.query(
    `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND hull_category<>'probe' AND
     ((status='docked' AND docked_body_id=$3) OR (status='hovering' AND hover_body_id=$3)) FOR UPDATE`,
    [order.payerId, player, bodyId])).rows[0];
  if (!payer) unavailable(notices.portPayer);
  await settleStore(c, payer, now);
  await requirePortMovement(c, payer, now);
  await requireClearLines(c, payer === ship ? [ship] : [ship, payer]);
  await followWorks(c, bodyId, now);
  const stockOrder = isPortSupply(lines[0]!.service) || lines[0]!.service === 'repair';
  const delivery = stockOrder ? await worksAtPort(c, ship, order, rule, now) : undefined;
  let delta: ResourceBundle = {}, gave = 0, got = 0;
  for (const line of lines) {
    const { service, price, quantity } = line;
    const dueT = portLineDue(line);
    if (!validPortCharge(line)) unavailable(notices.chooseDifferentAmount);
    if (service === line.fuel?.resource) unavailable(notices.fuelBuysItself);
    const paid: Payment = dueT ? await settlePayment(c, {
      ship: payer, bodyId, resource: price.resource, dueT, nowMs: now, buying: service,
      tender: { fuel: line.fuel }, fuelShort: notices.portFuelShort,
      channel: 'port_' + service, rates: rates[price.resource],
    }) : { received: {}, receivedT: 0, replacedT: 0 };
    gave += paid.receivedT;
    if (isPortSupply(service)) got += quantity;
    const change = await openReceipt(c, order, player, order.freightId ?? ship.id, line, paid, now,
      service === 'repair' ? delivery?.workId : undefined);
    delta = combine(delta, change);
  }
  if (gave || got) await recordExchange(c, player, rule.ownerId, gave, got, now);
  if (gave) await writeHold(c, payer, now);
  if (items(delta).length) await postStock(c, bodyId, delta, now);
  await delivery?.deliver();
}
