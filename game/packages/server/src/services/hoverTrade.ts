/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices } from '../messages/catalogue.js';
import { worldMode } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §3 | docs/GAME_BOOK.md §7 | docs/DESIGN_GUIDE.md §3.5, §11.2 */
import {
  acceptsAutoTrade, HULLS, REPRICE_MIN_INTERVAL_MS, autoTradeDestination,
  containersUsedTotal, effectiveTankU, exchangeForOutput, isExchangeResource,
  podPrices, survivalCapacityT,survivalCapacityMult,rationRatio, validateAutoTradeRules,
  type AutoTradeRule, type ExchangePath, type HullCategory, type HullSize, type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { whenReaches } from '../sim/lazy.js';
import { evalShipFuel, evalShipSurvival, survivalOverdue, setTankBalance,rebaseShipSurvival } from '../sim/shipDrain.js';
import { canUseTrade } from './diplomacyAccess.js';
import {
  censusTotals, exchangeTransaction, forbidden, holdCapacity, missing, tryExchange, unavailable, type Row,
} from './exchangeBase.js';
import { assertShipUnlisted } from './exchangeInventory.js';
import { deliverSwap, lockedPaths } from './exchangeSwap.js';

export function setAutoTrade(
  pool: pg.Pool, player: string, shipId: string, rules: AutoTradeRule[],
): Promise<void> {
  return exchangeTransaction(pool, async (c) => {
    const invalid = validateAutoTradeRules(rules);
    if (invalid) unavailable(invalid);
    if (rules.some((r) => !isExchangeResource(r.resource))) unavailable(notices.chooseKnownResource);
    const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
    if (!ship) missing(notices.unknownShip);
    if (ship.owner_id !== player) forbidden(notices.doNotCommandShip);
    await assertShipUnlisted(c, ship.id);
    if (rules.length && (await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1',[ship.id])).rowCount)
      unavailable(notices.stopFlightProgrammeArmingAnother);
    await c.query('UPDATE ships SET auto_trade=$2 WHERE id=$1', [ship.id, JSON.stringify(rules)]);
    await scheduleAutoTradeCheck(c, { ...ship, auto_trade: rules }, Date.now());
  });
}

function destination(ship: Row, resource: ResourceId, nowMs: number, crew = 0) {
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`];
  const fuel = evalShipFuel(ship, nowMs);
  const target = autoTradeDestination(resource, fuel.type);
  if (target === 'tank') {
    return { target, amount: fuel.units, cap: effectiveTankU(hull?.tankU ?? 0, ship.upgrades),
      ratePerDay: Number(ship.fuel_rate_u_per_day ?? 0) };
  }
  if(target!=='cargo'){
    const sv=evalShipSurvival(ship,nowMs);
    const key=target==='survival_food'?'food':target==='survival_water'?'water':'oxygen';
    const ratio=rationRatio(key);
    return {target,amount:sv[key]??0,
      cap:survivalCapacityT(hull?.survivalCrewDays??0,crew)*survivalCapacityMult(ship.accessories??[])*ratio,
      ratePerDay:sv.ratePerDay*ratio};
  }
  return { target, amount: Number(ship.cargo?.[resource] ?? 0), cap: Infinity, ratePerDay: 0 };
}

/** A departing payment can free a box, and an existing partial tonne can take more. */
function quoteForHold(
  ship: Row, path: ExchangePath, resource: ResourceId, buyT: number, multiplier: number,
) {
  let quote = exchangeForOutput(path, resource, buyT, multiplier);
  if (!quote) return null;
  const cargo = { ...ship.cargo, [resource]: 0 };
  const tender = Number(cargo[quote.give] ?? 0);
  cargo[quote.give] = Math.max(0, tender - quote.gaveT);
  const occupied = containersUsedTotal(cargo, ship.item_cargo, ship.vehicle_containers);
  const room = holdCapacity(ship) - occupied - Number(ship.cargo?.[resource] ?? 0);
  if (room < quote.gotT) quote = exchangeForOutput(path, resource, room, multiplier);
  return quote;
}

/** First eligible market pair in tile and slot order. All writes are in the worker transaction. */
export async function runAutoTrade(c: pg.PoolClient, ship: Row, nowMs: number): Promise<number> {
  if (!ship.owner_id || ship.status !== 'hovering' || !ship.hover_body_id) return 0;
  const rules: AutoTradeRule[] = ship.auto_trade ?? [];
  if (!rules.length || (await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1',[ship.id])).rowCount) return 0;
  const { rows: [world] } = await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [ship.hover_body_id]);
  if (!world?.owner_id || await worldMode(c,world.id)!=='active' || world.owner_id === ship.owner_id || survivalOverdue(ship,nowMs)|| !await canUseTrade(c, world.id, ship.owner_id)) return 0;
  const prices = podPrices(await censusTotals(c));
  const { rows: [staff] } = await c.query(
    "SELECT count(*)::int AS crew FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", [ship.id],
  );
  let purchases = 0;
  for (const rule of rules) {
    if (!isExchangeResource(rule.resource)) continue;
    const { amount, cap, target } = destination(ship, rule.resource, nowMs, staff.crew);
    if (amount >= rule.belowT) continue;
    const buyT = Math.min(rule.buyT, cap - amount);
    if (!(buyT > 1e-9)) continue;
    const { paths, dailyMultiplier } = await lockedPaths(c, world, ship.owner_id, nowMs);
    for (const path of paths) {
      const leg = target === 'cargo'
        ? quoteForHold(ship, path, rule.resource, buyT, dailyMultiplier)
        : exchangeForOutput(path, rule.resource, buyT, dailyMultiplier);
      if (!leg || Number(ship.cargo?.[leg.give] ?? 0) < leg.gaveT) continue;
      if (!acceptsAutoTrade(prices, leg)) continue;
      const attempt = await tryExchange(c, async () => {
        await deliverSwap(c, world, { ...ship }, [leg], nowMs, target === 'cargo' ? 'cargo' : 'stores', true);
        if (target === 'tank') {
          await setTankBalance(c,ship,nowMs,amount+leg.gotT);
        }else if(target!=='cargo'){
          const sv = evalShipSurvival(ship, nowMs);
          await rebaseShipSurvival(c, ship, nowMs, {
            setOxygenT:target==='survival_oxygen'?(sv.oxygen??0)+leg.gotT:undefined,
            setFoodT: target === 'survival_food' ? sv.food + leg.gotT : sv.food,
            setWaterT: target === 'survival_water' ? sv.water + leg.gotT : sv.water,
          });
        }
      });
      if (!attempt.ok) continue;
      const { rows: [fresh] } = await c.query('SELECT * FROM ships WHERE id=$1', [ship.id]);
      Object.assign(ship, fresh);
      purchases++;
      break;
    }
  }
  return purchases;
}

/** After a miss, wait for the next census or at least the reprice period. Never spin on an empty hold. */
export async function scheduleAutoTradeCheck(
  client: pg.PoolClient, ship: Row, nowMs: number, afterAttempt = false,
): Promise<void> {
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL
       AND kind='auto_trade_check' AND payload->>'shipId'=$1`, [ship.id],
  );
  if (ship.status !== 'hovering' || !ship.hover_body_id) return;
  const rules: AutoTradeRule[] = ship.auto_trade ?? [];
  if (!rules.length || (await client.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1',[ship.id])).rowCount) return;
  const { rows: [world] } = await client.query('SELECT owner_id FROM bodies WHERE id=$1', [ship.hover_body_id]);
  if (!world?.owner_id || world.owner_id === ship.owner_id) return;
  let earliest = Infinity;
  for (const rule of rules) {
    const { amount, ratePerDay } = destination(ship, rule.resource, nowMs);
    if (amount < rule.belowT) {
      if (!afterAttempt) { earliest = nowMs; break; }
      const { rows: [census] } = await client.query(
        "SELECT min(due_at) AS due FROM events WHERE kind='census_run' AND processed_at IS NULL",
      );
      const next = census?.due ? new Date(census.due).getTime() : nowMs;
      earliest = Math.min(earliest, Math.max(next, nowMs + REPRICE_MIN_INTERVAL_MS));
    } else if (ratePerDay < 0 && rule.belowT > 0) {
      const at = whenReaches({ amount, ratePerDay, asOfMs: nowMs }, rule.belowT, config.TIME_SCALE);
      if (at !== null) earliest = Math.min(earliest, at);
    }
  }
  if (Number.isFinite(earliest)) {
    await enqueue(client, 'auto_trade_check', new Date(Math.ceil(Math.max(earliest, nowMs)) + 2), { shipId: ship.id });
  }
}

export async function armAutoTradeOnHover(client: pg.PoolClient, shipId: string, nowMs: number): Promise<void> {
  const { rows: [ship] } = await client.query('SELECT * FROM ships WHERE id=$1', [shipId]);
  if (ship) await scheduleAutoTradeCheck(client, ship, nowMs);
}
