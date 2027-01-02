/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import {
  CHASSIS_COST, OVERHAUL_COST, WORKSHOP_CHASSIS_PER_DAY, CLOCK_FAMILIES, dailyCount, emptyResidents,
  FORECAST_DAYS, headcount, isBreathless, isStarving, populationLimit, recycledCount, siteRate,
  type AgeForecast, type AgeMovements, type populationIndicators,
} from '@atg/shared';
import { gameDaysToRealMs } from './lazy.js';
import type { ProductionSnapshot } from './rebase.js';

export { recycledCount, workshopWorked } from '@atg/shared';

export function populationDay(snap: ProductionSnapshot, nowMs: number, timeScale: number, illnessDecay: number) {
  return dailyCount(snap, nowMs, timeScale, illnessDecay, populationLimit(snap.size, snap.quality, snap.artificial));
}

/** Today's supply coverage and crews continue. The parents, losses, remaining
 * order and deadlines belong to the simulation and advance with each count. */
export function ageForecast(snap: ProductionSnapshot, nowMs: number, timeScale: number, illnessDecay: number): AgeForecast {
  const dayMs = gameDaysToRealMs(1, timeScale);
  const start = snap.popAsOfMs ?? nowMs;
  const still = { born: 0, toActives: 0, toSeniors: 0, seniorDeaths: 0 };
  let movements: AgeMovements = { human: still, vess: still, forged: { built: 0, worn: 0, overhauled: 0 } };
  const points: AgeForecast['points'] = [];
  let world = snap;
  let running = snap.sealedMs == null && !snap.awaitingFounders && snap.population > 0;
  // Only builds add Forged. Rounding the nine census cells together can
  // otherwise move an inhabitant between peoples in the displayed graph.
  let forgedTotal = headcount(snap.residents.forged);
  let day = 0;
  for (const target of FORECAST_DAYS) {
    while (running && day < target) {
      day++;
      const result = populationDay(world, start + day * dayMs, timeScale, illnessDecay);
      if (day === 1) movements = result.movements;
      if (result.extinct) {
        world = { ...world, population: 0, residents: emptyResidents() };
        running = false;
        break;
      }
      forgedTotal += result.shop.built - recycledCount(result.shop);
      const { residents, pyramid } = result.census;
      world = { ...world, ...result.census, illness: result.newIllness, unempOverDays: result.unempOverDays,
        chassisOrder: Math.max(0, world.chassisOrder - result.shop.built),
        chassisRecycle: result.shop.recycled?.left ?? 0,
        workforce: pyramid.actives - residents.forged.actives * (1 - world.rates.forgedAwake) };
    }
    points.push({ day: target, population: world.population, residents: world.residents,
      forgedTotal: world.population > 0 ? Math.round(forgedTotal * 1000) / 1000 : 0 });
  }
  return { movements, points };
}

/** One answer per recently read world. The owner check precedes this lookup.
 * A moving stock matters only for shortage, or for what a workshop can pay. */
const recent = new Map<string, { key: string; answer: AgeForecast }>();
export function readAgeForecast(snap: ProductionSnapshot, nowMs: number, timeScale: number, illnessDecay: number,
  indicators: ReturnType<typeof populationIndicators>) {
  const { rates, stocks, buildings } = snap;
  const workshops = buildings.filter(b => b.key === 'workshop' && b.status === 'active' && b.workforce > 0);
  // Even the largest crew cannot use more than the maximum daily output of its level.
  const limit = workshops.reduce((n, b) => n + WORKSHOP_CHASSIS_PER_DAY[b.level - 1]!, 0);
  const materials = limit && Object.entries(CHASSIS_COST).map(([id, cost]) => {
    const good = id as keyof typeof CHASSIS_COST;
    const repair = good === 'fuel_cells' ? 0 : OVERHAUL_COST[good];
    return Math.min(stocks[good] ?? 0, limit * Math.max(cost, repair));
  });
  const key = JSON.stringify([snap.ownerId, snap.popAsOfMs ?? nowMs, timeScale, illnessDecay, snap.sealedMs,
    snap.awaitingFounders, snap.size, snap.quality, snap.artificial, snap.population, snap.pyramid, snap.residents,
    indicators.employedActives, snap.workforce, snap.hands, snap.unempOverDays, snap.illness, snap.colonizedAtMs, snap.clockDeadlines,
    snap.chassisOrder, snap.chassisRecycle, materials, rates.forgedAwake, rates.maintained, indicators.localRhos,
    rates.popNeeds, rates.popConsumption, isBreathless(snap), CLOCK_FAMILIES.map(f => isStarving(snap, f)),
    siteRate(snap.serviceRates, 'residential'), siteRate(snap.serviceRates, 'clinic'),
    buildings.map(b => [b.key, b.status, b.level, b.workforce])]);
  const hit = recent.get(snap.bodyId);
  if (hit?.key === key) return hit.answer;
  const answer = ageForecast(snap, nowMs, timeScale, illnessDecay);
  recent.delete(snap.bodyId);
  if (recent.size >= 128) recent.delete(recent.keys().next().value!);
  recent.set(snap.bodyId, { key, answer });
  return answer;
}
