/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow } from '../sim/devClock.js';
import { isPortSupply, type PortOrder } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { lockStationedShip } from './diplomacyPorts.js';
import { unavailable } from './exchangeBase.js';
import { manualService } from './flightCustody.js';
import { lockGround } from './hullLocks.js';
import { signedReceipts } from './portLedger.js';
import { settleBill } from './portSale.js';
import { landOnClient, warehouseOnClient } from './ships.js';
import { moveVehicleFreight } from './vehicleFreight.js';

/** The three movement commands collect inside their existing admission
 * checks. A standalone delivery follows the same lock order and bill. */
export function orderPortServices(pool: pg.Pool, player: string, shipId: string, order: PortOrder, at?: number) {
  return manualService(pool, shipId, async c => {
    const first = order.lines[0]?.service;
    if (order.freightId) {
      if (first !== 'parking') unavailable(notices.portReview);
      const time = at ?? gameNow();
      await moveVehicleFreight(c, player, shipId, { bodyId: order.bodyId, kind: 'ship',
        vehicleId: order.freightId, direction: 'unload' }, time, order);
      return signedReceipts(c, player, order.ref, time);
    }
    await lockGround(c, { hulls: [shipId, order.payerId], owner: player, port: true });
    let ship = await lockStationedShip(c, player, shipId);
    if ((ship.docked_body_id ?? ship.hover_body_id) !== order.bodyId) unavailable(notices.portClosed);
    const now = at ?? gameNow();
    // The clock may have finished the previous order before the worker.
    // Materialise that end before testing whether the workshop is busy.
    if (first === 'repair') {
      await recomputePlanetRates(c, order.bodyId, now);
      ship = await lockStationedShip(c, player, shipId);
    }
    if (first === 'landing') {
      await landOnClient(c, player, shipId, { nowMs: now, timeScale: config.TIME_SCALE, sale: order });
    } else if (first === 'parking') {
      await warehouseOnClient(c, player, shipId, { nowMs: now, sale: order });
    } else {
      if (first !== 'repair' && !order.lines.every(line => isPortSupply(line.service))) unavailable(notices.portReview);
      await settleBill(c, ship, order, now);
      await recomputePlanetRates(c, order.bodyId, now);
    }
    return signedReceipts(c, player, order.ref, now);
  });
}
