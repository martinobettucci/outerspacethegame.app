/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { type TradeTargets, type Trades, tradeTargets, tradeSeats } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * The peoples of a world, as its owner reads them, and the two orders that
 * belong to them: chassis to build, and who receives silicon first. The reading
 * uses the rates of the simulation, so the screen computes nothing by itself.
 */
import { AGE_KEYS, apportionPeoples, chassisCapacity, CHASSIS_ORDER_MAX, emptyResidents, FINE_FOOD, isSiliconOrder, residentTotals, SILICON_ORDERS, stockRunway,
  wearChassis, workshopCrew, workshopDay, type ChassisHold, type Meals, type People, type Plates, type Pyramid, type ResidentNeeds, type Residents, type SiliconLane,
  type WorkshopCrew } from '@atg/shared';
import type pg from 'pg';
import { worldMode } from '../custody/worldAccess.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { computeRates } from '../sim/production.js';
import type { SurvivalFamily, SurvivalForecast } from '../sim/population.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { CommandError, loadOwnedPlanet } from './planets.js';

/** Supplies whose end a resident feels. */
export type ColonySupply = SurvivalFamily | 'cells' | 'parts';
export interface SiliconEstimate {
  order: SiliconLane[];
  /** Served share of the spare parts, 0 to 1, once only the arrivals are left. */
  parts: number;
  /** Cultured meals grown each day, in tonnes. */
  mealsPerDay: number;
  /** Fuel cells made each day, in tonnes. */
  cellsPerDay: number;
}
export interface ColonyPeoples {
  trades: Trades;
  /** Whole people by age class. Their sums are the figures of the pyramid. */
  counts: Record<People, Pyramid>;
  /** Whole people of each people who can board now. */
  boardable: Record<People, Pyramid>;
  /** Forged in service and on standby. Worn ones are `counts.forged.seniors`. */
  forged: { awake: number; standby: number; maintained: number };
  /** What each people eats: real meals a day, and the tonnes of each food. */
  table: { served: Meals; eaten: Plates };
  /** Tonnes per day. */
  needs: ResidentNeeds;
  next: { supply: ColonySupply; at: string; now: boolean } | null;
  /** `overhauls` is the work of the day that the worn chassis take, in the unit of `capacity`. */
  workshop: { capacity: number; order: number; overhauls: number; hold: ChassisHold | null; crew: WorkshopCrew };
  /** Null when nobody here depends on silicon. */
  silicon: { order: SiliconLane[]; stockT: number; short: boolean; estimates: SiliconEstimate[] } | null;
}

/** The census in whole people. Each age class keeps the figure of the pyramid. The
 * Forged are settled first, on their total: they are built one by one and do not
 * die of age, so a day of wear must not make one of them disappear from the screen. */
export function wholeCensus(residents: Residents): Residents {
  const totals = residentTotals(residents), left: Pyramid = { ...totals };
  for (const age of AGE_KEYS) left[age] = age==='children'?Math.round(totals[age]):tradeSeats(totals[age]);
  const worn = Math.min(left.seniors, Math.round(residents.forged.seniors));
  const forged = { children: 0, seniors: worn,
    actives: Math.min(left.actives, Math.round(residents.forged.actives + residents.forged.seniors) - worn) };
  for (const age of AGE_KEYS) left[age] -= forged[age];
  return { ...apportionPeoples({ ...residents, forged: emptyResidents().forged }, left), forged };
}

const workshopsOf = (snap: ProductionSnapshot) => snap.buildings.filter((b) => b.key === 'workshop' && b.status === 'active');

/** The work and the bill of the next daily count, at the figures of now. */
export function workshopToday(snap: ProductionSnapshot, popCap: number) {
  const { rates, residents } = snap;
  const capacity = chassisCapacity(workshopsOf(snap).map((b) => ({ level: b.level, workforce: b.workforce * snap.hands })),
    snap.population);
  // The day wears the chassis before the workshop opens (the daily tick).
  const worn = wearChassis(residents, rates.forgedAwake, rates.maintained).forged.seniors;
  return { capacity, ...workshopDay({ worn, order: snap.chassisOrder, stock: snap.stocks, capacity,
    room: popCap - snap.population }) };
}

export function colonyPeoples(snap: ProductionSnapshot, survival: Record<SurvivalFamily, SurvivalForecast | null>,
  popCap: number, nowMs: number): ColonyPeoples {
  const { rates, residents, rateInput } = snap;
  const needs = rates.popNeeds;
  const counts = wholeCensus(residents);
  const stock = snap.stocks.silicon ?? 0;

  const shortages: { supply: ColonySupply; atMs: number }[] = [];
  for (const family of ['water', 'food', 'oxygen'] as const) {
    const at = survival[family]?.dryAt;
    if (at && needs[family] > 1e-12) shortages.push({ supply: family, atMs: Date.parse(at) });
  }
  const runsOut = (supply: 'cells', left: number, rate: number, served: number) => {
    if (!(needs[supply] > 1e-12)) return;
    if (served < 1 - 1e-6) shortages.push({ supply, atMs: nowMs });
    else if (rate < -1e-9) shortages.push({ supply, atMs: nowMs + gameDaysToRealMs(Math.max(0, left) / -rate, config.TIME_SCALE) });
  };
  if (snap.sealedMs == null) {
    runsOut('cells', snap.stocks.fuel_cells ?? 0, rates.stockRates.fuel_cells ?? 0, rates.forgedAwake);
    const parts = partsDate(snap);
    if (parts !== null) shortages.push({ supply: 'parts', atMs: nowMs + gameDaysToRealMs(parts, config.TIME_SCALE) });
  }
  shortages.sort((a, b) => a.atMs - b.atMs);
  const first = shortages[0];

  const shop = workshopToday(snap, popCap);

  const standby = Math.min(counts.forged.actives, Math.round(counts.forged.actives * (1 - rates.forgedAwake)));
  const floors = (p: Pyramid): Pyramid => ({ children: Math.floor(p.children + 1e-9), actives: Math.floor(p.actives + 1e-9), seniors: Math.floor(p.seniors + 1e-9) });
  return {
    trades: snap.trades,
    counts,
    boardable: { human: floors(residents.human), forged: floors(residents.forged), vess: floors(residents.vess) },
    forged: { awake: counts.forged.actives - standby, standby, maintained: rates.maintained },
    table: { served: rates.popConsumption.meals, eaten: rates.eaten },
    needs,
    next: first ? { supply: first.supply, at: new Date(first.atMs).toISOString(), now: first.atMs <= nowMs } : null,
    workshop: { capacity: shop.capacity, order: snap.chassisOrder, overhauls: shop.overhauled, hold: shop.hold,
      crew: workshopCrew(workshopsOf(snap), snap.population, snap.hands) },
    silicon: needs.parts > 1e-12 ? {
      order: snap.siliconOrder, stockT: stock,
      short: stock <= 1e-6 && (rates.maintained < 1 - 1e-6 || rates.industries.some((i) => i.limiting === 'input:silicon'
        && rateInput.industries.some((o) => o.buildingId === i.buildingId && o.runPct > 0))),
      estimates: SILICON_ORDERS.map((order) => estimate(rateInput, order)),
    } : null,
  };
}

/** Days before the Forged miss some of their spare parts. Null when they do not:
 * the arrivals can still serve them once the store is empty. */
function partsDate(snap: ProductionSnapshot): number | null {
  const { rates, stocks, rateInput } = snap;
  if (!(rates.popNeeds.parts > 1e-12)) return null;
  const missed = (served: number) => served < 1 - 1e-6;
  if (missed(rates.maintained)) return 0;
  const days = stockRunway(stocks.silicon ?? 0, rates.stockRates.silicon ?? 0);
  return days !== null && missed(computeRates({ ...rateInput, stocks: { ...stocks, silicon: 0 } }).maintained) ? days : null;
}

/** What an order would give once the store of silicon is empty. The Forged keep their cells here: asleep, they
 * would ask for no parts and the estimate would promise them everything. */
function estimate(input: ProductionSnapshot['rateInput'], order: readonly SiliconLane[]): SiliconEstimate {
  const dry = computeRates({ ...input, siliconOrder: order,
    stocks: { ...input.stocks, silicon: 0, fuel_cells: Math.max(1, input.stocks.fuel_cells ?? 0) } });
  return {
    order: [...order], parts: dry.maintained,
    mealsPerDay: dry.flows.reduce((sum, f) => sum + (f.made && f.resource === FINE_FOOD.vess ? f.tPerDay : 0), 0),
    cellsPerDay: (dry.stockRates.fuel_cells ?? 0) + dry.popConsumption.cells
      + (dry.hoverConsumption.fuel_cells ?? 0),
  };
}

async function order(pool: pg.Pool, playerId: string, bodyId: string, nowMs: number,
  write: (client: pg.PoolClient) => Promise<unknown>): Promise<void> {
  return orderTransaction(pool, async (client) => {
    await loadOwnedPlanet(client, playerId, bodyId);
    await write(client);
    await recomputePlanetRates(client, bodyId, nowMs);
  }, worlds.pending);
}

/** Chassis still to build. Zero cancels the rest: nothing was paid in advance. */
export function orderChassis(pool: pg.Pool, playerId: string, bodyId: string, count: number, nowMs = Date.now()) {
  return order(pool, playerId, bodyId, nowMs, async (client) => {
    if (!Number.isInteger(count) || count < 0 || count > CHASSIS_ORDER_MAX)
      throw new CommandError('workforce_invalid', notices.chassisCount(CHASSIS_ORDER_MAX));
    if (count > 0 && !(await client.query(
      `SELECT 1 FROM buildings WHERE body_id = $1 AND key = 'workshop' AND status = 'active' LIMIT 1`, [bodyId])).rowCount)
      throw new CommandError('not_available', notices.chassisWorkshop);
    await client.query('UPDATE bodies SET chassis_order = $2 WHERE id = $1', [bodyId, count]);
  });
}

export function orderSilicon(pool: pg.Pool, playerId: string, bodyId: string, lanes: readonly string[], nowMs = Date.now()) {
  return order(pool, playerId, bodyId, nowMs, async (client) => {
    if (!isSiliconOrder(lanes)) throw new CommandError('workforce_invalid', notices.siliconUses);
    await client.query('UPDATE bodies SET silicon_order = $2 WHERE id = $1', [bodyId, lanes]);
  });
}

export function orderTrades(pool:pg.Pool,playerId:string,bodyId:string,target:TradeTargets,nowMs=Date.now()) {
  return order(pool,playerId,bodyId,nowMs,async client=>{
    if(!tradeTargets(target)) throw new CommandError('workforce_invalid',notices.tradeShares);
    if(await worldMode(client,bodyId)!=='active')
      throw new CommandError('not_available',notices.resolveAllCustodyReceiptsPlanet);
    await client.query(`UPDATE bodies SET trades=jsonb_set(trades,'{target}',$2::jsonb) WHERE id=$1`,[bodyId,target]);
  });
}
