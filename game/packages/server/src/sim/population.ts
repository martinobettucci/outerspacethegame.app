/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
import {
  censusCrews, CLOCK_DAYS, FOOD_RESOURCES, GAME_DAY_SECONDS, hasLivingResidents, populationLimit, residentTotals,
  schoolPlan, supplyEnd, supplyOutlook, type ClockFamily, type People, type ResourceId, type SchoolReading,
  type SchoolUse, type ShiftInput, type SupplyCalendar, type SupplyEnd, type SupplyOutlook,
} from '@atg/shared';
import { config } from '../config.js';
import type { ProductionSnapshot } from './rebase.js';
import { dayMs, worksStore } from '../services/works.js';

export { populationIndicators, type PopulationIndicators } from '@atg/shared';

export type SurvivalFamily = ClockFamily | 'oxygen';
export interface SurvivalForecast {
  family: SurvivalFamily;
  amountT: number;
  ratePerDay: number;
  dryAt: string | null;
  deathAt: string | null;
  state: 'stable' | 'projected' | 'countdown';
  instantDeath: boolean;
  cause?: SupplyDate;
  hungry?: readonly People[];
}

/** One reading shared by the desk, the stock dates and the departure
 * preview. Forecasts charge only funded classes. Death clocks do not read it. */
export function schoolReading(snap: ProductionSnapshot, nowMs: number): SchoolReading {
  const asOfMs = snap.sealedMs ?? nowMs;
  const nextCountMs = (snap.popAsOfMs ?? asOfMs) + dayMs();
  const target = snap.trades?.target;
  if (!target || snap.sealedMs != null || !hasLivingResidents(snap.residents)) return { asOfMs, nextCountMs };
  const housed = snap.buildings.some(b => b.key === 'residential' && b.status === 'active');
  if (!housed && !snap.works.school) return { asOfMs, nextCountMs };
  return { asOfMs, nextCountMs, plan: schoolPlan(snap.trades, target, snap.residents,
    worksStore(snap.works, snap.stocks), nextCountMs - asOfMs, { housed, shift: snap.shift }) };
}

export function schoolUse(snap: ProductionSnapshot, reading: SchoolReading): SchoolUse | undefined {
  if (!reading.plan) return;
  const cellsPerDay = snap.rates.flows.find(f => f.source.kind === 'training' && f.resource === 'fuel_cells')?.tPerDay ?? 0;
  return { charged: reading.plan.charged, kept: snap.works.kept, cellsPerDay };
}

export interface SupplyDate { resource: ResourceId; at: string }

const dayLength = (scale: number) => GAME_DAY_SECONDS * 1000 / Math.max(scale, 1e-9);
export function causeDate(end: SupplyEnd | undefined, nowMs: number, scale: number) {
  const cause = end?.cause;
  return cause && { resource: cause.resource, at: new Date(nowMs + cause.days * dayLength(scale)).toISOString() };
}

/** A launch reads these same unrounded shifts and dates. No second
 * demographic model or future trade orders go into the review. */
export function supplyCalendar(snap: ProductionSnapshot, nowMs: number, timeScale: number,
  illnessDecay = 1): SupplyCalendar | undefined {
  if (!snap.shift || snap.sealedMs != null || snap.awaitingFounders || !snap.population) return;
  const { illness, unempOverDays, colonizedAtMs, clockDeadlines, chassisOrder, chassisRecycle } = snap;
  const posted = new Set([...snap.shift.posts.map(p => p.buildingId), ...snap.shift.services.map(p => p.id)]);
  return {
    asOfMs: nowMs, nextCountMs: (snap.popAsOfMs ?? nowMs) + dayLength(timeScale),
    timeScale, illnessDecay, cap: populationLimit(snap.size, snap.quality, snap.artificial),
    illness, unempOverDays, colonizedAtMs, clockDeadlines, chassisOrder, chassisRecycle,
    credit: snap.workforceRemainder ?? 0,
    otherPosts: snap.buildings.filter(b => b.workforce && !posted.has(b.id))
      .map(({ id, key, level, status, recipe, workforce }) => ({ id, key, level, status, recipe, workforce })),
    workCrews: censusCrews(snap.works),
  };
}

/** Pure rate readings without a roster have fixed crews and no daily clock. */
function fixedShift(snap: ProductionSnapshot): ShiftInput {
  const { industries, storageCapT, ...world } = snap.rateInput;
  const residents = world.residents ?? snap.residents;
  return { world: { ...world, stocks: snap.stocks, residents, breathesOxygen: snap.rates.popNeeds.oxygen > 0 },
    posts: industries, services: [], repairs: [], assigned: 0, attending: 0,
    storageBaseT: storageCapT, depotBonusT: 0, actives: residentTotals(residents).actives };
}

export function worldOutlook(snap: ProductionSnapshot, school: SchoolReading,
  calendar = supplyCalendar(snap, school.asOfMs, config.TIME_SCALE)): SupplyOutlook {
  if (snap.sealedMs != null || snap.awaitingFounders) return { empty: {}, short: {} };
  return supplyOutlook({ shift: snap.shift ?? fixedShift(snap), calendar, training: schoolUse(snap, school) });
}

export function foodDates(snap: ProductionSnapshot,
  reading = schoolReading(snap, snap.works?.school?.asOfMs ?? snap.popAsOfMs ?? 0)) {
  const { short, empty } = worldOutlook(snap, reading);
  return { ration: short.food?.days ?? null, store: empty.food?.days ?? null };
}

/** Fold the game-day projection into real dates once. The existing clock,
 * if any, always wins over a fresh projection. */
export function survivalForecasts(snap: ProductionSnapshot, nowMs: number, timeScale = 1,
  school = schoolReading(snap, nowMs),
  outlook = worldOutlook(snap, school, supplyCalendar(snap, nowMs, timeScale)),
): Record<SurvivalFamily, SurvivalForecast | null> {
  const day = dayLength(timeScale);
  const living = hasLivingResidents(snap.residents);
  const needs = snap.rates.popNeeds;
  function forecast(family: SurvivalFamily): SurvivalForecast {
    const goods = family === 'food' ? FOOD_RESOURCES : [family];
    const amountT = goods.reduce((n, good) => n + (snap.stocks[good] ?? 0), 0);
    const ratePerDay = goods.reduce((n, good) => n + (snap.rates.stockRates[good] ?? 0), 0);
    const instantDeath = family === 'oxygen';
    const line = { family, amountT, ratePerDay, instantDeath };
    const delay = instantDeath ? 0 : CLOCK_DAYS[family] * day;
    const active = !instantDeath && living && snap.sealedMs == null && snap.clockDeadlines[family];
    const end = supplyEnd(outlook, family);
    const cause = causeDate(end, nowMs, timeScale);
    if (active) return { ...line, state: 'countdown', deathAt: active,
      dryAt: new Date(Date.parse(active) - delay).toISOString(), ...(cause && end?.days === 0 && { cause }) };
    if (!end) return { ...line, state: 'stable', dryAt: null, deathAt: null };
    const when = nowMs + end.days * day;
    return { ...line, state: 'projected', dryAt: new Date(when).toISOString(),
      deathAt: living && outlook.short[family] ? new Date(when + delay).toISOString() : null,
      ...(cause && { cause }), ...(end.hungry?.length && { hungry: end.hungry }) };
  }
  return {
    water: living || (snap.sealedMs == null && needs.coolant > 0) ? forecast('water') : null,
    food: living ? forecast('food') : null,
    oxygen: living && needs.oxygen > 1e-9 ? forecast('oxygen') : null,
  };
}
