/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { gameNow } from '../sim/devClock.js';
import { afterSchool, type SchoolReading, type TradeTargets, type Trades, tradeTargets, tradeSeats } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * The peoples of a world and the orders for its workshop and trades.
 * The view reads the same rates as the simulation.
 */
import { AGE_KEYS, apportionPeoples, chassisCapacity, CHASSIS_ORDER_MAX, emptyResidents, hasLivingResidents, recycleLimit,
  residentsOf, residentTotals, stockRunway, wearChassis, workshopCrew, workshopDay, type ChassisHold, type Meals, type People, type Plates, type Pyramid, type ResidentNeeds, type Residents,
  type WorkshopCrew } from '@atg/shared';
import type pg from 'pg';
import { worldMode } from '../custody/worldAccess.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { computeRates } from '../sim/production.js';
import { hasSupplyDate, schoolReading, schoolUse, type SurvivalFamily, type SurvivalForecast } from '../sim/population.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { CommandError, loadOwnedPlanet } from './planets.js';

/** Supplies whose end a resident feels. */
export type ColonySupply = SurvivalFamily | 'cells' | 'parts';
export interface ColonyPeoples {
  trades: Trades;
  school: SchoolReading;
  /** Whole people by age class. Their sums are the figures of the pyramid. */
  counts: Record<People, Pyramid>;
  /** Whole people of each people who can board now. */
  boardable: Record<People, Pyramid>;
  /** Whole crews and exact share awake among those in service. */
  forged: { awake: number; standby: number; awakeShare: number; maintained: number;
    /** On a world of Forged alone, all their supplies are dated together. */
    shortages?: { supply: 'water' | 'cells' | 'parts'; at: string; now: boolean }[] };
  /** What each people eats: real meals a day, and the tonnes of each food. */
  table: { served: Meals; eaten: Plates };
  /** Tonnes per day. */
  needs: ResidentNeeds;
  next: { supply: ColonySupply; at: string; now: boolean } | null;
  /** `overhauls` is the work of the day that the worn chassis take, in the unit of `capacity`. */
  workshop: { capacity: number; order: number; overhauls: number; hold: ChassisHold | null; crew: WorkshopCrew;
    /** The recycling order, who it takes today and the whole posts of the world (DAT §14.191). */
    recycle: { order: number; today: { worn: number; inService: number }; posts: number } };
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
  const { actives: inService, seniors: worn } = wearChassis(residents, rates.forgedAwake, rates.maintained).forged;
  return { capacity, ...workshopDay({ worn, order: snap.chassisOrder, stock: snap.stocks, capacity,
    room: popCap - snap.population,
    recycle: { order: snap.chassisRecycle, inService, population: snap.population } }) };
}

/** The whole posts of a world: its buildings and the crews of its works. */
const posts = (snap: ProductionSnapshot) => (snap.shift?.assigned ?? 0)
  + snap.works.works.reduce((sum, work) => sum + (work.workers ?? 0), 0);

export function colonyPeoples(snap: ProductionSnapshot, survival: Record<SurvivalFamily, SurvivalForecast | null>,
  popCap: number, nowMs: number, school = schoolReading(snap, nowMs)): ColonyPeoples {
  const { rates, residents } = snap;
  const needs = rates.popNeeds;
  const counts = wholeCensus(residents);

  const living = hasLivingResidents(residents);
  const shortages: { supply: ColonySupply; atMs: number }[] = [];
  for (const family of ['water', 'food', 'oxygen'] as const) {
    const at = survival[family]?.dryAt;
    const needed = living ? needs[family] : family === 'water' ? needs.coolant : 0;
    if (at && needed > 1e-12) shortages.push({ supply: family, atMs: Date.parse(at) });
  }
  if (snap.sealedMs == null) {
    const use = schoolUse(snap, school);
    const cells = afterSchool(snap.stocks, use).fuel_cells ?? 0;
    const rate = (rates.stockRates.fuel_cells ?? 0) + (use?.cellsPerDay ?? 0);
    if (needs.cells > 1e-12) {
      // A lack of coolant alone also lowers the awake share.
      const missing = living ? rates.forgedAwake < 1 - 1e-6 : rates.forgedLacks.includes('fuel_cells');
      if (missing) shortages.push({ supply: 'cells', atMs: nowMs });
      else if (rate < -1e-9 && (living || computeRates({ ...snap.rateInput,
        stocks: { ...snap.stocks, fuel_cells: 0 } }).forgedLacks.includes('fuel_cells')))
        shortages.push({ supply: 'cells', atMs: nowMs + gameDaysToRealMs(Math.max(0, cells) / -rate, config.TIME_SCALE) });
    }
    const parts = partsDate(snap);
    if (parts !== null) shortages.push({ supply: 'parts', atMs: nowMs + gameDaysToRealMs(parts, config.TIME_SCALE) });
  }
  const dated = living ? shortages : shortages.filter(s => hasSupplyDate(s.atMs));
  dated.sort((a, b) => a.atMs - b.atMs);
  const first = dated[0];
  const date = (atMs: number) => ({ at: new Date(atMs).toISOString(), now: atMs <= nowMs });

  const shop = workshopToday(snap, popCap);

  const standby = Math.min(counts.forged.actives, Math.round(counts.forged.actives * (1 - rates.forgedAwake)));
  const floors = (p: Pyramid): Pyramid => ({ children: Math.floor(p.children + 1e-9), actives: Math.floor(p.actives + 1e-9), seniors: Math.floor(p.seniors + 1e-9) });
  return {
    trades: snap.trades, school,
    counts,
    boardable: { human: floors(residents.human), forged: floors(residents.forged), vess: floors(residents.vess) },
    forged: { awake: counts.forged.actives - standby, standby, awakeShare: rates.forgedAwake, maintained: rates.maintained,
      ...(!living && { shortages: dated.flatMap(({ supply, atMs }) =>
        supply === 'water' || supply === 'cells' || supply === 'parts' ? [{ supply, ...date(atMs) }] : []) }) },
    table: { served: rates.popConsumption.meals, eaten: rates.eaten },
    needs,
    next: first ? { supply: first.supply, ...date(first.atMs) } : null,
    workshop: { capacity: shop.capacity, order: snap.chassisOrder, overhauls: shop.overhauled, hold: shop.hold,
      crew: workshopCrew(workshopsOf(snap), snap.population, snap.hands),
      recycle: { order: snap.chassisRecycle, posts: posts(snap),
        today: { worn: shop.recycled?.worn ?? 0, inService: shop.recycled?.inService ?? 0 } } },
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

async function order(pool: pg.Pool, playerId: string, bodyId: string, nowMs: number,
  write: (client: pg.PoolClient) => Promise<unknown>): Promise<void> {
  return orderTransaction(pool, async (client) => {
    await loadOwnedPlanet(client, playerId, bodyId);
    await write(client);
    await recomputePlanetRates(client, bodyId, nowMs);
  }, worlds.pending);
}

const workshopHere = async (client: pg.PoolClient, bodyId: string) => !!(await client.query(
  `SELECT 1 FROM buildings WHERE body_id = $1 AND key = 'workshop' AND status = 'active' LIMIT 1`, [bodyId])).rowCount;

/** Chassis still to build. Zero cancels the rest: nothing was paid in advance. */
export function orderChassis(pool: pg.Pool, playerId: string, bodyId: string, count: number, nowMs = gameNow()) {
  return order(pool, playerId, bodyId, nowMs, async (client) => {
    if (!Number.isInteger(count) || count < 0 || count > CHASSIS_ORDER_MAX)
      throw new CommandError('workforce_invalid', notices.chassisCount(CHASSIS_ORDER_MAX));
    if (count > 0 && !await workshopHere(client, bodyId))
      throw new CommandError('not_available', notices.chassisWorkshop);
    await client.query('UPDATE bodies SET chassis_order = $2 WHERE id = $1', [bodyId, count]);
  });
}

/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191
 * Forged to take apart, at most those who can leave now. Zero stops the rest:
 * what is done stays done. */
export function orderRecycle(pool: pg.Pool, playerId: string, bodyId: string, count: number, nowMs = gameNow()) {
  return order(pool, playerId, bodyId, nowMs, async (client) => {
    if (!Number.isInteger(count) || count < 0 || count > CHASSIS_ORDER_MAX)
      throw new CommandError('workforce_invalid', notices.chassisCount(CHASSIS_ORDER_MAX));
    let taken = 0;
    if (count > 0) {
      if (!await workshopHere(client, bodyId))
        throw new CommandError('not_available', notices.chassisRecycleWorkshop);
      const { rows: [body] } = await client.query(
        'SELECT population, pop_children, pop_seniors, peoples FROM bodies WHERE id = $1 FOR UPDATE', [bodyId]);
      const { forged } = residentsOf({ children: Number(body.pop_children), seniors: Number(body.pop_seniors),
        actives: body.population - body.pop_children - body.pop_seniors }, body.peoples);
      taken = Math.min(count, recycleLimit(forged, Number(body.population)));
      if (taken <= 0) throw new CommandError('not_available', notices.chassisNoneToRecycle);
    }
    await client.query('UPDATE bodies SET chassis_recycle = $2 WHERE id = $1', [bodyId, taken]);
  });
}

export function orderTrades(pool:pg.Pool,playerId:string,bodyId:string,target:TradeTargets,nowMs=gameNow()) {
  return order(pool,playerId,bodyId,nowMs,async client=>{
    if(!tradeTargets(target)) throw new CommandError('workforce_invalid',notices.tradeShares);
    if(await worldMode(client,bodyId)!=='active')
      throw new CommandError('not_available',notices.resolveAllCustodyReceiptsPlanet);
    // order() rebases under this same lock before returning. It applies the
    // target to Forged alone and computes their new rates in this transaction.
    await client.query(`UPDATE bodies SET trades=jsonb_set(trades,'{target}',$2::jsonb) WHERE id=$1`,[bodyId,target]);
  });
}
