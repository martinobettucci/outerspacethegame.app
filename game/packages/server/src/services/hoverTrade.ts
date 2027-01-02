/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { gameNow } from '../sim/devClock.js';
import { refusalDetail, type RefusalDetail } from '@atg/shared';
import { notices, type Notice } from '../messages/catalogue.js';
import { lineFuelFloor } from './lineTolls.js';
import { worldMode } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §3 | docs/GAME_BOOK.md §7 | docs/DESIGN_GUIDE.md §3.5, §11.2 */
import {
  acceptsAutoTrade, HULLS, REPRICE_MIN_INTERVAL_MS, autoTradeDestination,
  containersUsedTotal, effectiveTankU, exchangeForOutput, isExchangeResource,
  podPrices, autoTradeDays, autoTradeLevel, ratedDays, supplyRoom, supplySlot, validateAutoTradeRules,
  type AutoTradeRule, type ExchangePath, type HullCategory, type HullSize, type ResourceId, type Watch,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { gameDaysToRealMs, whenReaches } from '../sim/lazy.js';
import { settleStore } from './shipWorks.js';
import { evalShipFuel, evalShipSurvival, readCrew, survivalOverdue, setTankBalance,rebaseShipSurvival } from '../sim/shipDrain.js';
import { canUseTrade } from './diplomacyAccess.js';
import {
  censusTotals, exchangeTransaction, forbidden, holdCapacity, missing, tryExchange, unavailable, type Row,
} from './exchangeBase.js';
import { assertShipUnlisted } from './exchangeInventory.js';
import { deliverSwap, lockedPaths } from './exchangeSwap.js';
import { unattendedTender } from './fuelPayment.js';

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
    await c.query('UPDATE ships SET auto_trade=$2,auto_trade_refusal=NULL WHERE id=$1', [ship.id, JSON.stringify(rules)]);
    await scheduleAutoTradeCheck(c, { ...ship, auto_trade: rules }, gameNow());
  });
}

/** Where a purchase goes: what the trigger of the order reads, and the tonnes
 * that still fit. A reserve that nobody aboard lives on takes nothing. */
function destination(ship: Row, resource: ResourceId, nowMs: number, crew: Watch) {
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`];
  const fuel = evalShipFuel(ship, nowMs);
  const target = autoTradeDestination(resource, fuel.type);
  if (target === 'tank') {
    return { target, amount: fuel.units, room: effectiveTankU(hull?.tankU ?? 0, ship.upgrades) - fuel.units,
      ratePerDay: Number(ship.fuel_rate_u_per_day ?? 0) };
  }
  if (target !== 'cargo') {
    const stores = evalShipSurvival(ship, nowMs), slot = supplySlot(resource, crew);
    const days = ratedDays({ hullCategory: ship.hull_category, hullSize: ship.hull_size, accessories: ship.accessories ?? [] });
    return { target, slot, amount: autoTradeLevel(target, stores, crew), held: slot ? stores[slot] ?? 0 : 0,
      room: slot && days ? supplyRoom(stores, crew, days, slot) : 0, ratePerDay: 0 };
  }
  return { target, amount: Number(ship.cargo?.[resource] ?? 0), room: Infinity, ratePerDay: 0 };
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

/** An exposed escort still draws on its carrier. Only at a line stop can
 * it trade at that carrier's port, under the same world and hull locks. */
async function tradingPort(c: pg.PoolClient, ship: Row): Promise<string | undefined> {
  if (ship.status !== 'hovering') return;
  if (ship.hover_body_id) return ship.hover_body_id;
  if (ship.follow_ship_id && ship.line_course?.held) {
    const { rows: [host] } = await c.query(
      "SELECT hover_body_id FROM ships WHERE id=$1 AND owner_id=$2 AND status='hovering'",
      [ship.follow_ship_id, ship.owner_id]);
    if (host?.hover_body_id === ship.line_course.held.world.id) return host.hover_body_id;
  }
}

/** First eligible market pair in tile and slot order: the pairs that the hold
 * can pay in the asked good, then the same pairs with fuel. All writes are in
 * the worker transaction. */
export async function runAutoTrade(c: pg.PoolClient, ship: Row, nowMs: number): Promise<number> {
  const port = await tradingPort(c, ship);
  if (!ship.owner_id || !port) return 0;
  const rules: AutoTradeRule[] = ship.auto_trade ?? [];
  if (!rules.length || (await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1',[ship.id])).rowCount) return 0;
  const { rows: [world] } = await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [port]);
  if (!world?.owner_id || await worldMode(c,world.id)!=='active' || world.owner_id === ship.owner_id || survivalOverdue(ship,nowMs)) return 0;
  await settleStore(c, ship, nowMs);
  const admitted = await canUseTrade(c, world.id, ship.owner_id);
  const refusals: Record<string, { at: string; detail: RefusalDetail }> = {};
  const prices = podPrices(await censusTotals(c));
  const crew = await readCrew(c, ship.id);
  let purchases = 0;
  for (const rule of rules) {
    if (!isExchangeResource(rule.resource)) continue;
    const into = destination(ship, rule.resource, nowMs, crew);
    const { amount, target } = into;
    if (amount >= rule.belowT) continue;
    const buyT = Math.min(rule.buyT, into.room);
    if (!(buyT > 1e-9)) continue;
    const at = new Date(nowMs).toISOString();
    if (!admitted) {
      refusals[rule.resource] = { at, detail: refusalDetail(notices.requestTradeAccessPortOwner) };
      continue;
    }
    const { paths, dailyMultiplier } = await lockedPaths(c, world, ship.owner_id, nowMs);
    let refusal: Notice = notices.noPairSells(rule.resource);
    const buy = async (path: ExchangePath, withFuel: boolean) => {
      const leg = target === 'cargo'
        ? quoteForHold(ship, path, rule.resource, buyT, dailyMultiplier)
        : exchangeForOutput(path, rule.resource, buyT, dailyMultiplier);
      if (!leg || (Number(ship.cargo?.[leg.give] ?? 0) < leg.gaveT) !== withFuel) return false;
      if (!withFuel && !acceptsAutoTrade(prices, leg)) {
        refusal = notices.fuelAboveLimit;
        return false;
      }
      const attempt = await tryExchange(c, async () => {
        const tender = withFuel ? await unattendedTender(c, {
          get: rule.resource, gotT: leg.gotT, limits: rule.fuelLimits,
          floorU: ship.line_course?.held
            ? lineFuelFloor(ship.line_course, nowMs, Math.max(0, -Number(ship.fuel_rate_u_per_day))) : undefined,
        }) : {};
        await deliverSwap(c, world, { ...ship }, [leg], nowMs, target === 'cargo' ? 'cargo' : 'stores', true, tender);
        if (target === 'tank') {
          await setTankBalance(c,ship,nowMs,amount+leg.gotT);
        }else if('slot' in into&&into.slot){
          await rebaseShipSurvival(c, ship, nowMs, { set: { [into.slot]: into.held + leg.gotT } });
        }
      });
      if (!attempt.ok) refusal = attempt.error.refusal;
      return attempt.ok;
    };
    let bought = false;
    for (const withFuel of [false, true]) {
      for (const path of paths) {
        if (!bought) bought = await buy(path, withFuel);
      }
    }
    if (!bought) {
      refusals[rule.resource] = { at, detail: refusalDetail(refusal) };
      continue;
    }
    const { rows: [fresh] } = await c.query('SELECT * FROM ships WHERE id=$1', [ship.id]);
    Object.assign(ship, fresh);
    purchases++;
  }
  // An order that buys nothing says why, to the owner of the ship only.
  await c.query('UPDATE ships SET auto_trade_refusal=$2 WHERE id=$1',
    [ship.id, Object.keys(refusals).length ? JSON.stringify(refusals) : null]);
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
  const port = await tradingPort(client, ship);
  if (!port) return;
  const rules: AutoTradeRule[] = ship.auto_trade ?? [];
  if (!rules.length || (await client.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1',[ship.id])).rowCount) return;
  const { rows: [world] } = await client.query('SELECT owner_id FROM bodies WHERE id=$1', [port]);
  if (!world?.owner_id || world.owner_id === ship.owner_id) return;
  const crew = await readCrew(client, ship.id);
  let earliest = Infinity;
  for (const rule of rules) {
    const { amount, ratePerDay, target } = destination(ship, rule.resource, nowMs, crew);
    if (amount < rule.belowT) {
      if (!afterAttempt) { earliest = nowMs; break; }
      const { rows: [census] } = await client.query(
        "SELECT min(due_at) AS due FROM events WHERE kind='census_run' AND processed_at IS NULL",
      );
      const next = census?.due ? new Date(census.due).getTime() : nowMs;
      earliest = Math.min(earliest, Math.max(next, nowMs + REPRICE_MIN_INTERVAL_MS));
    } else if (target !== 'tank' && target !== 'cargo') {
      if (!ship.survival_watch || !(rule.belowT > 0)) continue;
      const days = autoTradeDays(target, evalShipSurvival(ship, nowMs), ship.survival_watch, rule.belowT);
      if (days !== null) earliest = Math.min(earliest, nowMs + gameDaysToRealMs(days, config.TIME_SCALE));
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
