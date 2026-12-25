/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
import { notices } from '../messages/catalogue.js';
import {
  insideServiceRange,
  reserveGauge,
  isExchangeResource,
  validExchangeQuantity,
  SERVICE_POSITIONS,
  type ResourceId,
} from '@atg/shared';
import { spentProbe,projectReserves, rebaseShipDrain, rebaseShipSurvival, setTankBalance } from '../sim/shipDrain.js';
import { requirePortMovement } from './diplomacyPorts.js';
import { assertOffSiege } from './combatRules.js';
import { exchangeTransaction, changeCargo } from './exchangeBase.js';
import { armAutoTradeOnHover } from './hoverTrade.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { crewOutlook, type Notice, type VitalKey } from '@atg/shared';
import type pg from 'pg';
import { evalShipSurvival, readCrew, survivalOverdue, type ShipRow } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { CommandError } from './planets.js';

/** Check under the ship lock, before any mutation or cancellation. */
export function requireLiveCrew(ship: ShipRow, nowMs: number) {
  if (survivalOverdue(ship, nowMs)) {
    throw new CommandError('not_available', notices.lifeSupportExpiredWaitDistress);
  }
}
export function requireLiveProbe(ship: ShipRow, nowMs: number) {
  if(spentProbe(ship,nowMs)) throw new CommandError('not_available',notices.probeExhaustedAllReserves);
}

/** What to load, named after the first reserve that would fail the crew. */
const CREW_LACKS: Record<VitalKey, Notice> = {
  food: notices.crewLacksFood, cultured: notices.crewLacksCultured, water: notices.crewLacksWater,
  oxygen: notices.crewLacksOxygen,
};

export async function requireFlightStores(c: pg.PoolClient, ship: ShipRow, nowMs: number) {
  requireLiveProbe(ship,nowMs);
  if (ship.hull_category === 'personal' || ship.hull_category === 'probe') return;
  requireLiveCrew(ship, nowMs);
  const { lossDays, lossKey } = crewOutlook(evalShipSurvival(ship, nowMs), await readCrew(c, ship.id));
  if (lossDays === 0 && lossKey) throw new CommandError('not_available', CREW_LACKS[lossKey]);
}

/** After a berth, stasis or service change, update the original host too. */
export async function refreshOrbit(client: pg.PoolClient, ship: ShipRow, nowMs: number) {
  if (!ship.hover_body_id || ship.follow_ship_id || ship.status!=='hovering') return false;
  const { rows } = await client.query('SELECT owner_id FROM bodies WHERE id=$1 FOR UPDATE', [
    ship.hover_body_id,
  ]);
  if (!ship.owner_id || rows[0]?.owner_id !== ship.owner_id) return false;
  await recomputePlanetRates(client, ship.hover_body_id, nowMs);
  return true;
}

/** The ship row is locked before checking the line, including an incoming
 * probe anchor. The market does not get to bypass locks on the receiver. */
export async function requireSupplyLine(c: pg.PoolClient, ship: ShipRow, nowMs: number) {
  await requirePortMovement(c, ship, nowMs);
  if (
    !SERVICE_POSITIONS.includes(ship.status) ||
    ship.harvesting_star_id ||
    ship.claiming_target_id ||
    ship.transfer_target_id ||
    ship.follow_ship_id ||
    (await c.query('SELECT 1 FROM ships WHERE transfer_target_id=$1 LIMIT 1', [ship.id])).rowCount
  )
    throw new CommandError('not_available', notices.stopShipReleaseLinesResupply);
  if (ship.hover_body_id) await assertOffSiege(c, ship.hover_body_id);
}

/** Deliver a paid, exact amount inside the caller's transaction. No
 * automatic substitutions. A stranded recipient restarts the idle drain. */
export async function fillReserve(
  c: pg.PoolClient,
  ship: ShipRow,
  resource: ResourceId,
  amount: number,
  nowMs: number,
) {
  await requireSupplyLine(c, ship, nowMs);
  const crew = await readCrew(c, ship.id);
  const gauge = reserveGauge(projectReserves(ship, crew, nowMs), resource);
  if (!gauge) throw new CommandError('not_available', notices.noCompatibleReservoirAboard);
  if (
    !validExchangeQuantity(amount) ||
    amount > gauge.room + 1e-12 ||
    gauge.amount + amount === gauge.amount
  )
    throw new CommandError('not_available', notices.transferDoesNotFitReceiving);
  const next = gauge.amount + amount;
  if (gauge.slot === 'fuel') {
    if (ship.status === 'stranded') {
      ship.status = ship.hover_body_id ? 'hovering' : 'idle';
      await c.query('UPDATE ships SET status=$2 WHERE id=$1', [ship.id, ship.status]);
      await rebaseShipDrain(c, ship, nowMs, 'tank', { setUnits: next });
    } else {
      await setTankBalance(c, ship, nowMs, next);
    }
  } else {
    await rebaseShipSurvival(c, ship, nowMs, { set: { [gauge.slot]: next } });
  }
  await refreshOrbit(c, ship, nowMs);
  if (ship.status === 'hovering' && ship.hover_body_id) await armAutoTradeOnHover(c, ship.id, nowMs);
  return { slot: gauge.slot, after: next, capacity: gauge.capacity };
}

/** Move freight aboard this ship or a stopped friendly recipient. Body
 * locks precede ordered hull locks. Recheck both locations after waiting. */
export async function transferStores(
  pool: pg.Pool,
  owner: string,
  fromId: string,
  input: { shipId: string; resource: string; tons: number },
  nowMs = Date.now(),
) {
  if (!isExchangeResource(input.resource) || !validExchangeQuantity(input.tons))
    throw new CommandError('not_available', notices.chooseCargoResourcePositiveAmountHere);
  const resource = input.resource;
  return exchangeTransaction(pool, async (c) => {
    const ids = [...new Set([fromId.toLowerCase(), input.shipId.toLowerCase()])].sort();
    const { rows: locations } = await c.query(
      `
      SELECT DISTINCT coalesce(docked_body_id,hover_body_id) AS berth FROM ships
       WHERE owner_id=$1 AND id=ANY($2::uuid[])`,
      [owner, ids],
    );
    const berths = locations.map((l) => l.berth).filter(Boolean);
    if (berths.length)
      await c.query('SELECT id FROM bodies WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [berths]);
    const { rows: ships } = await c.query(
      'SELECT * FROM ships WHERE owner_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR UPDATE',
      [owner, ids],
    );
    const source = ships.find((s) => s.id === fromId.toLowerCase());
    const receiver = ships.find((s) => s.id === input.shipId.toLowerCase());
    if (!source || !receiver) throw new CommandError('forbidden', notices.bothVesselsBelong);
    if (
      ships.some(
        (s) =>
          (s.docked_body_id || s.hover_body_id) && !berths.includes(s.docked_body_id ?? s.hover_body_id),
      )
    )
      throw new CommandError('not_available', notices.berthChangedRecheckTwoShips);
    if (source !== receiver) await requireSupplyLine(c, source, nowMs);
    if (!insideServiceRange(source, receiver))
      throw new CommandError('not_available', notices.moveShipsWithinOneParsec);
    changeCargo(source, resource, -input.tons);
    const delivered = await fillReserve(c, receiver, resource, input.tons, nowMs);
    await c.query('UPDATE ships SET cargo=$2 WHERE id=$1', [source.id, source.cargo]);
    return { ...delivered, remaining: source.cargo[resource] ?? 0 };
  });
}
