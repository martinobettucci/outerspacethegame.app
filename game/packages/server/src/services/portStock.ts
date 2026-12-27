/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Reserve the supplies before taking payment. Only the exact ordered
 * quantities reach the ship, and only the crew actually aboard can eat. */
import type pg from 'pg';
import {
  breathesFromStock, isPortSupply, keptForPeople, residentNeeds, residentsOf, reserveGauge,
  type PortOrder, type ResourceBundle, type Supplies,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { evalShipFuel, evalShipHull, projectReserves, readCrew, rebaseShipSurvival, setTankBalance } from '../sim/shipDrain.js';
import type { VisitorPrivileges } from './diplomacyAccess.js';
import { activePorts, requirePortMovement, requireVesselAccess } from './diplomacyPorts.js';
import { insufficient, readStock, unavailable, type Row } from './exchangeBase.js';
import { allocation, items } from './portAccounting.js';
import { portReserves } from './portPrices.js';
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

export async function worksAtPort(c: pg.PoolClient, ship: Row, order: PortOrder, rule: VisitorPrivileges, now: number) {
  const { bodyId, lines } = order;
  if (ship.docked_body_id !== bodyId || !['docked','warehoused'].includes(ship.status) ||
      ship.hull_category === 'probe' || ship.follow_ship_id || order.freightId) unavailable(notices.portClosed);
  await requirePortMovement(c, ship, now);
  if (ship.status === 'warehoused') await requireVesselAccess(c, ship.owner_id, ship);
  const stock = await readStock(c, bodyId, now, true);
  const floor = await floorOf(c, bodyId);
  const first = lines[0]!;
  if (first.service === 'repair') {
    const { hp, maxHp } = evalShipHull(ship, now);
    if (!rule.canRepair || ship.status !== 'docked' || lines.length !== 1 || hp <= 0 ||
        first.quantity > maxHp - hp + 1e-9 || !(await c.query(
          "SELECT FROM buildings WHERE body_id=$1 AND key='workshop' AND status='active' LIMIT 1", [bodyId])).rowCount) {
      unavailable(notices.portRepairClosed);
    }
    if ((await c.query(
        "SELECT FROM port_receipts WHERE ship_id=$1 AND service='repair' AND state='open'", [ship.id])).rowCount) {
      unavailable(notices.portRepairBusy);
    }
    const steel = allocation(first.quantity, stock, floor);
    if (!items(steel).length) insufficient(notices.portKeep);
    return { steel, deliver: async () => {} };
  }

  if (!(await activePorts(c, bodyId)).length) unavailable(notices.portClosed);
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
    steel: {} as ResourceBundle,
    async deliver() {
      if (fuel) await setTankBalance(c, ship, now, evalShipFuel(ship, now).units + fuel);
      if (Object.keys(fill).length) await rebaseShipSurvival(c, ship, now, { set: fill });
    },
  };
}
