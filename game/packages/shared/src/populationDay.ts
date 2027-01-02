/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
// The census used by the daily event, the age graph and the supply projection.
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { chassisCapacity, chassisWearDay, serviceChassis, workshopDay, type WorkshopDay } from './chassis.js';
import { isInColonyGrace } from './colonization.js';
import { efficiency, industryEfficiency } from './formulas.js';
import { localBalance } from './meals.js';
import { workDone, type PacedWork } from './pacedWorks.js';
import {
  CLINIC_REDUCTION, CLOCK_DAYS, clockDeaths, effectiveIllness, GROWTH_EFF_FLOOR, GROWTH_EFF_NEUTRAL,
  growthModulator, hasFullMedicineSupply, hasResidents, illnessDeathsPerDay, illnessDeltaV2, jobsOptimal,
  lifeModulator, NATALITY_BY_RESIDENTIAL, normalizeDemographicCounters, overcapDeathsPerDay, UNEMP_GRACE_DAYS,
  UNEMP_TOLERANCE, unemploymentDeathsPerDay, unemploymentRate, type DemographicCounters, type Pyramid,
} from './popv2.js';
import { worldTable, type RatesInput, type RatesResult } from './production.js';
import {
  ageResidents, bury, buryClock, CLOCK_FAMILIES, clockPeoples, headcount, LIVING, residentTotals,
  settleResidents, type AgeMovements, type ClockFamily, type Residents,
} from './residents.js';
import type { ResourceId } from './resources.js';
import { siteRate, type ServiceRates } from './serviceCrew.js';
import { isBreathless, isStarving } from './supplyRules.js';

/** Only the inputs of a count. No owner, order or database access. */
export interface CensusInput {
  population: number;
  pyramid: Pyramid;
  residents: Residents;
  hands: number;
  workforce: number;
  rates: RatesResult;
  stocks: RatesInput['stocks'];
  shift: { attending: number; assigned: number } | null;
  buildings: { key: BuildingKey; level: 1 | 2 | 3; status: string; recipe: string | null; workforce: number }[];
  serviceRates: ServiceRates;
  works?: { works: (PacedWork & { workers?: number })[] };
  workCrews?: readonly { workforce: number; work: PacedWork['state'] }[];
  chassisOrder: number;
  chassisRecycle: number;
  demoCounters?: unknown;
  clockDeadlines: Partial<Record<ClockFamily, string>>;
  illness: number;
  unempOverDays: number;
  colonizedAtMs: number | null;
}

/** Deaths by age class. The people of the dead is not kept (SCHEMA §120). */
export function countDeaths(counters: DemographicCounters, lost: Pyramid): void {
  counters.deaths.children += lost.children;
  counters.deaths.actives += lost.actives;
  counters.deaths.seniors += lost.seniors;
}

/** Reservations count while a site waits. A suspended site keeps no crew. */
export function censusCrews(works: CensusInput['works']) {
  return (works?.works ?? []).flatMap(w => workDone(w) || w.state === 'suspended' ? []
    : [{ id: 'work:' + w.id, workforce: w.workers ?? 0, work: w.state }]);
}

export interface PopulationIndicators {
  employedActives: number;
  /** Present in buildings only. A pupil still counts as employed. */
  onShift: number;
  onWorks: number;
  waitingOnWorks: number;
  employmentRate: number;
  unemploymentRate: number;
  consumingIdleShare: number;
  meanEfficiency: number;
  residentialLevel: number;
  clinicLevel: number;
  /** What the crew of the clinics leaves of their care. */
  clinicRate: number;
  clinicReduction: number;
  effectiveIllness: number;
  /** How well the local harvest covers each ration. The meals are counted by
   * people, null for a people that has nobody here. */
  localRhos: { human: number | null; vess: number | null; water: number; oxygen: number | null };
  efficiencyModulator: number;
  lifeModulator: number;
  growthModulator: number;
  /** Same modulator for the Vess, whose meals have their own balance. */
  vessGrowthModulator: number;
  birthsPerDay: number;
  /** Births of each living people. The Forged are built, not born. */
  births: { human: number; vess: number };
}

const satisfaction = (served: number, need: number): number =>
  need > 1e-9 ? served / need : 1;

/**
 * Les imports nourrissent la population mais pas sa croissance : le débit
 * net est rendu local en rajoutant uniquement les consommations de vie
 * effectivement servies, exactement comme le tick `pop_daily`.
 */
export function populationIndicators(
  snap: CensusInput,
): PopulationIndicators {
  let employedActives = 0;
  let weightedEfficiency = 0, onShift = 0;
  // A pupil leaves a vacant post but keeps the job. Standby still
  // removes hands, just as on a world without a school.
  const posted = snap.shift?.attending && snap.shift.assigned
    ? Math.min(1, snap.workforce / snap.shift.assigned) : snap.hands;
  for (const building of snap.buildings) {
    if (building.status !== 'active') continue;
    const optimal = jobsOptimal(
      building.key,
      building.level,
      snap.population,
      building.recipe,
    );
    if (optimal <= 0) continue;
    const staff = building.workforce * snap.hands;
    employedActives += building.workforce * posted;
    onShift += staff;
    const curve = BUILDINGS[building.key]?.batchesPerDayByLevel && building.recipe ? industryEfficiency : efficiency;
    weightedEfficiency += curve(staff / optimal) * staff;
  }
  const meanEfficiency =
    onShift > 0
      ? weightedEfficiency / onShift
      : GROWTH_EFF_NEUTRAL;

  // Reservations survive shortages. Only a running crew works for the
  // census, and neither kind changes the mean efficiency of buildings.
  let onWorks = 0, waitingOnWorks = 0;
  for (const { work, workforce } of snap.workCrews ?? censusCrews(snap.works)) {
    onWorks += workforce;
    if (work === 'running') employedActives += workforce;
    if (work === 'waiting') waitingOnWorks += workforce;
  }

  const rateOf = snap.rates.stockRates as Partial<Record<ResourceId, number>>;
  const gross = (family: readonly ResourceId[], consumed: number): number =>
    family.reduce((sum, resource) => sum + (rateOf[resource] ?? 0), 0) +
    consumed;
  // What the land gives, whoever eats it: a ration from a reserve counts for nobody.
  const { needs: meals, arrivals } = worldTable(snap.rates);
  const fed = localBalance(arrivals, meals);
  const waterRho = satisfaction(
    gross(
      ['water'],
      snap.rates.popConsumption.water +
        snap.rates.popConsumption.coolant +
        snap.rates.hoverSurvivalConsumption.water,
    ),
    snap.rates.popNeeds.water,
  );
  const oxygenRho =
    snap.rates.popNeeds.oxygen > 1e-9
      ? satisfaction(
          gross(['oxygen'], snap.rates.popConsumption.oxygen),
          snap.rates.popNeeds.oxygen,
        )
      : null;
  const shared = [waterRho, ...(oxygenRho === null ? [] : [oxygenRho])];
  const rhos = [fed.human, ...shared];

  const residentialLevel = Math.max(
    0,
    ...snap.buildings
      .filter(
        (building) =>
          building.key === 'residential' && building.status === 'active',
      )
      .map((building) => building.level),
  );
  const clinicLevel = Math.max(
    0,
    ...snap.buildings
      .filter(
        (building) =>
          building.key === 'clinic' && building.status === 'active',
      )
      .map((building) => building.level),
  );
  const mEfficiency =
    GROWTH_EFF_FLOOR + (1 - GROWTH_EFF_FLOOR) * meanEfficiency;
  const { human, vess } = snap.residents;
  const vessRhos = [fed.vess, ...shared];
  // One figure for the page: the humans', or the Vess's on a world without humans.
  const shown = meals.human > 1e-9 || !(meals.vess > 1e-9) ? rhos : vessRhos;
  const mLife = lifeModulator(shown);
  const mGrowth = growthModulator(meanEfficiency, shown);
  // @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1. Births and care
  // follow the crews of the residential districts and of the clinics.
  const natality = (NATALITY_BY_RESIDENTIAL[residentialLevel] ?? 0) * siteRate(snap.serviceRates, 'residential');
  const clinicRate = siteRate(snap.serviceRates, 'clinic');
  const births = {
    human: natality * human.actives * growthModulator(meanEfficiency, rhos),
    vess: natality * vess.actives * growthModulator(meanEfficiency, vessRhos),
  };
  const actives = snap.workforce;

  return {
    employedActives, onShift, onWorks, waitingOnWorks,
    employmentRate:
      actives > 0 ? Math.min(1, employedActives / actives) : 0,
    unemploymentRate: unemploymentRate(employedActives, actives),
    consumingIdleShare:
      snap.population > 0
        ? (snap.pyramid.children + snap.pyramid.seniors) / snap.population
        : 0,
    meanEfficiency,
    residentialLevel,
    clinicLevel,
    clinicRate,
    clinicReduction: (CLINIC_REDUCTION[clinicLevel] ?? 0) * clinicRate,
    effectiveIllness: effectiveIllness(snap.illness, clinicLevel, clinicRate),
    localRhos: { human: meals.human > 1e-9 ? fed.human : null, vess: meals.vess > 1e-9 ? fed.vess : null,
      water: waterRho, oxygen: oxygenRho },
    efficiencyModulator: mEfficiency,
    lifeModulator: mLife,
    growthModulator: mGrowth,
    vessGrowthModulator: growthModulator(meanEfficiency, vessRhos),
    birthsPerDay: births.human + births.vess,
    births,
  };
}

/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191. The chassis taken apart. */
export const recycledCount = (shop: Pick<WorkshopDay, 'recycled'>) =>
  (shop.recycled?.worn ?? 0) + (shop.recycled?.inService ?? 0);
/** The workshop changed the census: it built, overhauled or took apart. */
export const workshopWorked = (shop: WorkshopDay) => shop.overhauled + shop.built + recycledCount(shop) > 0;

/** One census, before writing the bill, rolls and counters. No mutation of the input. */
export function dailyCount(snap: CensusInput, nowMs: number, timeScale: number, illnessDecay: number, cap: number) {
  const medicineSupplied = hasFullMedicineSupply(
    snap.rates.popConsumption.medicine,
    snap.rates.popNeeds.medicine,
  );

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
