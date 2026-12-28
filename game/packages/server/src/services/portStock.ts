/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Reserve the supplies before taking payment. Only the exact ordered
 * quantities reach the ship, and only the crew actually aboard can eat. */
import type pg from 'pg';
import {
  REPAIR_STEEL_T_PER_HP, portRepairMs, breathesFromStock, isPortSupply, keptForPeople, residentNeeds, residentsOf, reserveGauge,
  type PortOrder, type ResourceBundle, type Supplies,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { evalShipFuel, evalShipHull, projectReserves, readCrew, rebaseShipSurvival, setTankBalance } from '../sim/shipDrain.js';
import type { VisitorPrivileges } from './diplomacyAccess.js';
import { activePorts, requirePortMovement, requireVesselAccess } from './diplomacyPorts.js';
import { insufficient, readStock, unavailable, type Row } from './exchangeBase.js';
import { items } from './portAccounting.js';
import { dayMs } from './works.js';
import { createWorkOrder } from './workOrders.js';
import { dockWorkshop, portReserves } from './portPrices.js';
import { requireOpenQuay } from './quay.js';

async function floorOf(c: pg.PoolClient, id: string) {
  const { rows: [b] } = await c.query(
    'SELECT population,pop_children,pop_seniors,peoples,climate FROM bodies WHERE id=$1', [id]);
  const children = Number(b!.pop_children ?? 0), seniors = Number(b!.pop_seniors ?? 0);
  const people = residentsOf({ children, seniors, actives: Math.max(0, b!.population - children - seniors) }, b!.peoples);
  const floor = keptForPeople(residentNeeds(people, breathesFromStock(b!.climate), 0));
  for (const [resource, tons] of items(await portReserves(c, id))) floor[resource] = Math.max(tons, floor[resource] ?? 0);
  return floor;
}

// The captain buys gross hull points. The quote fixes their duration, while
// the common queue decides which steel can be used above the port floor.
async function orderDockRepair(c: pg.PoolClient, bodyId: string, ship: Row, points: number,
  maxHp: number, floor: ResourceBundle, nowMs: number) {
  const shop = await dockWorkshop(c, bodyId);
  if (!shop) unavailable(notices.portRepairClosed);
  const { orderId } = await createWorkOrder(c, {
    bodyId, kind: 'port', hostId: shop.id, targetShipId: ship.id, nowMs,
    totalMs: portRepairMs(points, maxHp, shop.rate, dayMs()),
    payload: { site: 'workshop', points, floor }, cost: { steel_l: points * REPAIR_STEEL_T_PER_HP },
  });
  return orderId;
}

export async function worksAtPort(c: pg.PoolClient, ship: Row, order: PortOrder, rule: VisitorPrivileges, now: number) {
  const { bodyId, lines } = order;
  if (ship.docked_body_id !== bodyId || !['docked','warehoused'].includes(ship.status) ||
      ship.hull_category === 'probe' || ship.follow_ship_id || order.freightId) unavailable(notices.portClosed);
  await requirePortMovement(c, ship, now);
  if (ship.status === 'warehoused') await requireVesselAccess(c, ship.owner_id, ship);
  const floor = await floorOf(c, bodyId);
  const first = lines[0]!;
  if (first.service === 'repair') {
    const { hp, maxHp } = evalShipHull(ship, now);
    if (!rule.canRepair || ship.status !== 'docked' || lines.length !== 1 || hp <= 0 ||
        first.quantity > maxHp - hp + 1e-9) {
      unavailable(notices.portRepairClosed);
    }
    if ((await c.query(
        "SELECT FROM port_receipts WHERE ship_id=$1 AND service='repair' AND state='open'", [ship.id])).rowCount) {
      unavailable(notices.portRepairBusy);
    }
    const workId = await orderDockRepair(c, bodyId, ship, first.quantity, maxHp, floor, now);
    return { workId, deliver: async () => {} };
  }

  return supplyNow(c, ship, order, floor, now);
}

async function supplyNow(c: pg.PoolClient, ship: Row, order: PortOrder, floor: ResourceBundle, now: number) {
  const { bodyId, lines } = order;
  if (!(await activePorts(c, bodyId)).length) unavailable(notices.portClosed);
  const stock = await readStock(c, bodyId, now, true);
  if (ship.status === 'docked') await requireOpenQuay(c, ship, now);
  const reserves = projectReserves(ship, await readCrew(c, ship.id), now);
  const fill: Partial<Supplies> = {};
  let fuel = 0;
  for (const { service, quantity } of lines) {
    if (!isPortSupply(service)) unavailable(notices.portReview);
    const gauge = reserveGauge(reserves, service);
    if (!gauge || (service === 'oxygen' && reserves.survival.oxygen == null)) unavailable(notices.noCompatibleReservoirAboard);
    if (quantity > gauge.room + 1e-12 || gauge.amount + quantity === gauge.amount) {
      unavailable(notices.transferDoesNotFitReceiving);
    }
    if ((stock[service] ?? 0) - quantity < (floor[service] ?? 0)) insufficient(notices.portKeep);
    if (gauge.slot === 'fuel') fuel = quantity;
    else {
      fill[gauge.slot] = gauge.amount + quantity;
      // The three foods share their room. Check the next against the new shelf.
      reserves.survival = { ...reserves.survival, ...fill };
    }
  }
  return {
    workId: undefined,
    async deliver() {
      if (fuel) await setTankBalance(c, ship, now, evalShipFuel(ship, now).units + fuel);
      if (Object.keys(fill).length) await rebaseShipSurvival(c, ship, now, { set: fill });
    },
  };
}
