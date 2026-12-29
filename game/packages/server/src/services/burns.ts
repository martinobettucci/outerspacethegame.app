/** @spec docs/BACKLOG.md#O5-45 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 */
/**
 * The order to burn a surplus. It opens a paid work of its smelter: the works
 * take the goods and the fuel as it burns, and the ordinary stop of a work ends
 * it. Nothing is taken at the order.
 */
import {
  burnPrice, burnRefusal, burnTotalMs, type BurnRefusal, type ResourceId, type StarFuel,
} from '@atg/shared';
import type pg from 'pg';
import { notices, worlds, type Notice } from '../messages/catalogue.js';
import { gameNow } from '../sim/devClock.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { lockGround } from './hullLocks.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError, loadOwnedPlanet } from './planets.js';
import { dayMs } from './works.js';
import { createWorkOrder } from './workOrders.js';

const REFUSALS: Record<BurnRefusal, () => Notice> = {
  resource: () => notices.burnOtherFuel,
  fuel: () => notices.burnOtherFuel,
  tonnes: () => notices.burnTooMuch,
  stock: () => notices.burnTooMuch,
};

export interface BurnOrder { buildingId: string; resource: ResourceId; fuel: StarFuel; tonnes: number }

export async function orderBurn(
  pool: pg.Pool, playerId: string, bodyId: string, { buildingId, resource, fuel, tonnes }: BurnOrder,
  opts: { nowMs?: number } = {},
): Promise<{ orderId: string }> {
  return orderTransaction(pool, async (client) => {
    await lockGround(client, { ports: [bodyId] });
    await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = opts.nowMs ?? gameNow();
    // The works under way take their share before the store is read.
    const snap = await recomputePlanetRates(client, bodyId, nowMs);
    if (!snap) throw new CommandError('not_found', notices.planetNotFound);
    const { rows: [smelter] } = await client.query(
      'SELECT id, key, level, status FROM buildings WHERE id=$1 AND body_id=$2 FOR UPDATE', [buildingId, bodyId]);
    if (!smelter || smelter.key !== 'smelter' || smelter.status !== 'active')
      throw new CommandError('not_available', notices.burnSmelterAtWork);
    if (snap.works.works.some((w) => w.kind === 'burn' && w.order?.hostId === smelter.id))
      throw new CommandError('not_available', notices.burnSmelterBusy);
    const refusal = burnRefusal({
      resource, fuel, tonnes, stock: snap.stocks, kept: snap.works.kept,
    });
    if (refusal) throw new CommandError(refusal === 'stock' ? 'insufficient_resources' : 'not_available', REFUSALS[refusal]());
    const { orderId } = await createWorkOrder(client, {
      bodyId, hostId: smelter.id, kind: 'burn', nowMs, cost: burnPrice(resource, fuel, tonnes),
      // The crew on duty sets the real length when the world is computed.
      totalMs: burnTotalMs(tonnes, smelter.level, 1, dayMs())!,
      payload: { name: resource, fuel, tonnes },
    });
    return { orderId };
  }, worlds.pending);
}
