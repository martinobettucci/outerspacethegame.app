/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import {
  ageResidents, bury, buryClock, CHASSIS_COST, OVERHAUL_COST, WORKSHOP_CHASSIS_PER_DAY, chassisCapacity,
  CLOCK_DAYS, CLOCK_FAMILIES, siteRate, clockDeaths, clockPeoples,
  emptyResidents, FORECAST_DAYS, hasFullMedicineSupply, hasResidents, headcount, illnessDeathsPerDay,
  illnessDeltaV2, isInColonyGrace, LIVING, normalizeDemographicCounters, overcapDeathsPerDay,
  populationLimit, residentTotals, serviceChassis, settleResidents, UNEMP_GRACE_DAYS, UNEMP_TOLERANCE,
  unemploymentDeathsPerDay, unemploymentRate, chassisWearDay, workshopDay, type AgeForecast, type AgeMovements, type WorkshopDay,
} from '@atg/shared';
import { gameDaysToRealMs } from './lazy.js';
import { populationIndicators } from './population.js';
import type { ProductionSnapshot } from './rebase.js';
import { countDeaths } from './residents.js';
import { isBreathless, isStarving } from './survival.js';

/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191. The chassis taken apart. */
export const recycledCount = (shop: Pick<WorkshopDay, 'recycled'>) =>
  (shop.recycled?.worn ?? 0) + (shop.recycled?.inService ?? 0);
/** The workshop changed the census: it built, overhauled or took apart. */
export const workshopWorked = (shop: WorkshopDay) => shop.overhauled + shop.built + recycledCount(shop) > 0;

/** One census, before writing the bill, rolls and counters. No mutation of the input. */
export function populationDay(snap: ProductionSnapshot, nowMs: number, timeScale: number, illnessDecay: number) {
  const medicineSupplied = hasFullMedicineSupply(
    snap.rates.popConsumption.medicine,
    snap.rates.popNeeds.medicine,
  );
  const cap = populationLimit(snap.size, snap.quality, snap.artificial);

  // 1. Vieillissement (jamais modulé — §3.2-v2 a/d), chacun selon son peuple.
  const aged = ageResidents(snap.residents);
  const { residents: afterWear, worn } = chassisWearDay(aged.residents, snap.rates.forgedAwake, snap.rates.maintained);
  let residents = afterWear;
  const retired = residentTotals(residents).seniors - snap.pyramid.seniors + aged.deaths;
  const counters = normalizeDemographicCounters(snap.demoCounters);
  counters.deaths.seniors += aged.deaths;
  const living = () => LIVING.reduce((sum, people) => sum + headcount(residents[people]), 0);
  const mourn = (deaths: number, among = LIVING, distribute = bury) => {
    const { left, lost } = distribute(residents, deaths, among);
    residents = left;
    countDeaths(counters, lost);
  };

  // 2. Natalité : facteurs calculés dans l'unique projection partagée
  // par le tick et la page stats (imports exclus de la croissance).
  const indicators = populationIndicators(snap);
  const clinicLevel = indicators.clinicLevel;
  const staffSum = indicators.employedActives;
  // Le vieillissement a déjà modifié les actifs depuis le snapshot : on
  // applique son taux de natalité courant à cette cohorte post-flux.
  const born = { human: 0, vess: 0 };
  for (const people of ['human', 'vess'] as const) {
    const before = snap.residents[people].actives;
    if (before > 1e-9) born[people] = indicators.births[people] * (residents[people].actives / before);
    residents[people].children += born[people];
  }

  // 2b. Le chômage tue (chunk BB, DG §3.2-v2 g) : τ sur les ACTIFS,
  // tolérance 7 %, grâce de 3 jours CONSÉCUTIFS — inerte pendant la
  // grâce de colonie de 14 j (starter compris, colonized_at) ; puis
  // morts γ(τ−7 %)×P frappant toute la pyramide (le staff est décrémenté
  // en fin de journée avec TOUTES les morts — vagues et momentum).
  // A Forged on standby looks for no work and is not jobless.
  const tau = unemploymentRate(staffSum,
    snap.workforce + residentTotals(residents).actives - snap.pyramid.actives);
  const inColonyGrace =
    snap.colonizedAtMs !== null &&
    isInColonyGrace(snap.colonizedAtMs, nowMs, timeScale);
  let unempOverDays = snap.unempOverDays;
  if (!inColonyGrace && tau > UNEMP_TOLERANCE) {
    unempOverDays += 1;
    if (unempOverDays >= UNEMP_GRACE_DAYS) {
      mourn(unemploymentDeathsPerDay(tau, living()));
    }
  } else if (tau <= UNEMP_TOLERANCE) {
    unempOverDays = 0;
  }

  // 3. Maladie v2 (parabole de sur-cap, clinique) + morts.
  const popNow = headcount(residentTotals(residents));
  const over = popNow / cap - 1;
  const newIllness = Math.min(
    1,
    Math.max(
      0,
      snap.illness + illnessDeltaV2(over, snap.illness, !medicineSupplied, illnessDecay),
    ),
  );
  // Everyone takes room. Only the living fall ill and die of the crowd.
  const exposed = popNow > 0 ? living() / popNow : 0;
  mourn((illnessDeathsPerDay(newIllness, clinicLevel, popNow, indicators.clinicRate) + overcapDeathsPerDay(popNow, cap)) * exposed);

  // 4. Horloges de mort (eau/vivres) : le rebase pose ou lève
  //    l'échéance (survival.ts) ; ici, les morts linéaires du temps écoulé.
  //    Oxygène : mort INSTANTANÉE totale.
  for (const family of CLOCK_FAMILIES) {
    const deadline = snap.clockDeadlines[family];
    if (!deadline || !isStarving(snap, family)) continue;
    const among = clockPeoples(family, snap.rates.popNeeds, snap.rates.popConsumption);
    mourn(clockDeaths(among.reduce((sum, people) => sum + headcount(residents[people]), 0), nowMs,
      new Date(deadline).getTime(), CLOCK_DAYS[family], timeScale), among, buryClock);
  }
  if (isBreathless(snap)) mourn(living());

  // 5. The workshop uses today's stock for worn chassis first, then the order.
  //    On a world of Forged alone the daily count assigns trades to the new hands.
  const shop = workshopDay({
    worn: residents.forged.seniors, order: snap.chassisOrder, stock: snap.stocks,
    capacity: chassisCapacity(snap.buildings.filter((b) => b.key === 'workshop' && b.status === 'active')
      .map((b) => ({ level: b.level, workforce: b.workforce * snap.hands })), snap.population),
    room: cap - headcount(residentTotals(residents)),
    recycle: { order: snap.chassisRecycle, inService: residents.forged.actives,
      population: headcount(residentTotals(residents)) },
  });
  if (workshopWorked(shop)) residents = serviceChassis(residents, shop);

  const movements: AgeMovements = {
    human: { ...aged.flows.human, born: born.human },
    vess: { ...aged.flows.vess, born: born.vess },
    forged: { worn, built: shop.built, overhauled: shop.overhauled,
      ...(recycledCount(shop) > 0 && { recycled: recycledCount(shop) }) },
  };
  const last = residentTotals(residents);
  return { census: settleResidents(residents), extinct: !hasResidents(headcount(last)), last,
    counters, retired, shop, newIllness, unempOverDays, movements };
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
