/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Each world has one counter. Neither the origin of a price nor the
 * balances backing an offer cross the public side of the counter. */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import {
  DOCK_DWELL_HOURS_DEFAULT, EXCHANGE_MAX_T, isExchangeResource, isPortSupply,
  PORT_MARGIN, PORT_MATERIALS, PORT_SERVICES, portPriceFor, REPAIR_STEEL_H_T_PER_HP,
  repairHpPerDay, REPAIR_STEEL_T_PER_HP, validExchangeQuantity, type FuelRates, type PortBoard,
  type PortPrice, type PortService, type PortSetting, type ResourceBundle,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { visitorRule } from './diplomacyAccess.js';
import { activePorts } from './diplomacyPorts.js';
import { exchangeTransaction, missing, ownWorld, unavailable, type Reader, type Row } from './exchangeBase.js';
import { proposedRates, worldFuelRates } from './fuelRates.js';
import { lockGround } from './hullLocks.js';
import { portReading } from './portLedger.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { serviceRateOf } from './serviceRates.js';
import { visibleBodies } from './world.js';

type Management = NonNullable<PortBoard['management']>;

function proposal(service: PortService, fair: FuelRates, margin: number): PortPrice {
  const resource = service === 'fuel_cold' ? 'fuel_hot' : 'fuel_cold';
  const cost = (rate: number, tons: number) => Number((rate * tons * (1 + margin)).toPrecision(8));
  if (service === 'repair') return { resource,
    unitT: cost(fair.steel_l[resource], REPAIR_STEEL_T_PER_HP),
    heavyT: cost(fair.steel_h[resource], REPAIR_STEEL_H_T_PER_HP) };
  return { resource, unitT: isPortSupply(service) ? cost(fair[service][resource], 1) : 0 };
}

/** The balance rounds replay earlier margins here. Live orders always use the shared rule. */
export function postedPrices(fair: FuelRates, settings: Row[], ally: boolean, margin = PORT_MARGIN) {
  const prices = {} as PortBoard['prices'];
  const proposed = {} as Management['proposed'];
  const rules = {} as Management['settings'];
  for (const service of PORT_SERVICES) {
    const row = settings.find(r => r.service === service);
    const normal = proposed[service] = proposal(service, fair, margin);
    const price = row?.mode === 'fixed' ? { resource: row.resource, unitT: Number(row.unit_t) }
      : row?.mode === 'gift' ? { resource: normal.resource, unitT: 0 } : normal;
    const choice = row?.ally ?? 'same';
    rules[service] = { mode: row?.mode ?? 'default', ally: choice };
    prices[service] = portPriceFor(price, choice, ally ? 'ally' : 'visitor');
  }
  return { prices, proposed, settings: rules };
}

export async function tariffs(c: Reader, id: string, ally: boolean) {
  const fair = await proposedRates(c);
  const { rows } = await c.query('SELECT * FROM port_prices WHERE body_id=$1', [id]);
  return { ...postedPrices(fair, rows, ally), rates: await worldFuelRates(c, id, fair) };
}

export async function portReserves(c: Reader, body: string): Promise<ResourceBundle> {
  const { rows } = await c.query('SELECT resource,tons FROM port_reserves WHERE body_id=$1', [body]);
  return Object.fromEntries(rows.map(row => [row.resource, Number(row.tons)]));
}

// Post the rate of the job without publishing the port's stock or floor.
export async function dockWorkshop(c: Reader, id: string) {
  const { rows: [site] } = await c.query(`SELECT id,level FROM buildings
    WHERE body_id=$1 AND key='workshop' AND status='active' ORDER BY level DESC,id LIMIT 1`, [id]);
  if (!site) return null;
  const rate = repairHpPerDay(1, site.level) * await serviceRateOf(c, id, 'workshop');
  return rate > 0 ? { id: String(site.id), rate } : null;
}

export function portBoard(pool: pg.Pool, actor: string, id: string, now = gameNow()): Promise<PortBoard> {
  return exchangeTransaction(pool, async c => {
    const { rows: [world] } = await c.query(
      `SELECT b.id,b.owner_id,b.name, EXISTS (
         SELECT FROM ships s WHERE s.owner_id=$2 AND
          ((s.docked_body_id=b.id AND s.status IN ('docked','warehoused')) OR
           (s.hover_body_id=b.id AND s.status='hovering'))) AS present
       FROM bodies b WHERE b.id=$1 AND body_type='planet'`, [id, actor]);
    if (!world?.owner_id || (world.owner_id !== actor && !world.present &&
        !(await visibleBodies(c, actor, { bodyId: id })).some(b => b.id === world.id && b.ownerId))) {
      missing(notices.noPortSight);
    }
    const rule = await visitorRule(c, id, actor);
    const terms = await tariffs(c, id, rule.ally);
    const ports = await activePorts(c, id);
    const board: PortBoard = { bodyId: world.id, hostId: world.owner_id, name: world.name,
      ally: rule.ally, excluded: rule.excluded, parking: rule.parking, canRepair: !!rule.canRepair,
      dwellHours: ports.length ? Math.max(...ports.map(p => p.dwellHours)) : DOCK_DWELL_HOURS_DEFAULT,
      prices: terms.prices };
    if (rule.owner) {
      board.management = { proposed: terms.proposed, settings: terms.settings,
        reserves: await portReserves(c, id), reading: await portReading(c, id, actor, now) };
    } else if (world.present) {
      if (rule.canRepair) {
        board.repairRate = (await dockWorkshop(c, id))?.rate;
        board.canRepair = !!board.repairRate;
      }
      board.rates = Object.fromEntries(Object.values(board.prices).map(p => [p.resource, terms.rates[p.resource]]));
    }
    return board;
  }, true);
}

export async function setPortTerms(pool: pg.Pool, actor: string, body: string, input: PortSetting) {
  await exchangeTransaction(pool, async c => {
    await lockGround(c, { worlds: [body] });
    await ownWorld(c, body, actor);
    if ('reserve' in input) {
      if (!PORT_MATERIALS.includes(input.reserve) || !Number.isFinite(input.tons) ||
          input.tons < 0 || input.tons > EXCHANGE_MAX_T) unavailable(notices.invalidAmount);
      const steel = (input.reserve === 'steel_l' || input.reserve === 'steel_h') && (await c.query(
        "SELECT FROM works WHERE body_id=$1 AND kind='port' AND closed_at IS NULL LIMIT 1", [body])).rowCount;
      const at = gameNow();
      if (steel) await recomputePlanetRates(c, body, at);
      await c.query(
        `INSERT INTO port_reserves(body_id,resource,tons) VALUES($1,$2,$3)
         ON CONFLICT(body_id,resource) DO UPDATE SET tons=EXCLUDED.tons`, [body, input.reserve, input.tons]);
      if (steel) {
        await c.query(`UPDATE works SET payload=jsonb_set(payload, '{floor}', $2)
          WHERE body_id=$1 AND kind='port' AND closed_at IS NULL`, [body, await portReserves(c, body)]);
        await recomputePlanetRates(c, body, at);
      }
      return;
    }
    const { service, mode, ally } = input;
    if (!PORT_SERVICES.includes(service) || !['same','half','free'].includes(ally) ||
        !['fixed','default','gift'].includes(mode)) unavailable(notices.invalidAmount);
    if (input.mode === 'fixed' && (!isExchangeResource(input.resource) ||
        input.resource === service || !validExchangeQuantity(input.unitT))) {
      unavailable(notices.choosePaymentResourcePositivePrice);
    }
    await c.query(
      `INSERT INTO port_prices(body_id,service,mode,ally,resource,unit_t) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT(body_id,service) DO UPDATE SET mode=EXCLUDED.mode,ally=EXCLUDED.ally,
         resource=EXCLUDED.resource,unit_t=EXCLUDED.unit_t`,
      [body, service, mode, ally, input.mode === 'fixed' ? input.resource : null,
        input.mode === 'fixed' ? input.unitT : null]);
  });
  return portBoard(pool, actor, body);
}

/** A direct, unsigned command may use a free movement only. */
export async function costsAtPort(c: Reader, id: string, ally: boolean, services: PortService[]) {
  const { rows } = await c.query(
    "SELECT ally FROM port_prices WHERE body_id=$1 AND mode='fixed' AND service=ANY($2::text[])", [id, services]);
  return rows.some(row => !ally || row.ally !== 'free');
}
