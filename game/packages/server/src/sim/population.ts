/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/**
 * Indicateurs démographiques dérivés d'un snapshot de production.
 *
 * Cette couche est partagée par le tick autoritaire et le détail planète :
 * l'UI ne réimplémente donc ni l'emploi, ni les facteurs de natalité, ni
 * les projections de survie (CLAUDE.md §2/§10).
 */
import {
  CLINIC_REDUCTION,
  CLOCK_DAYS,
  culturedMeals,
  effectiveIllness,
  efficiency,
  FOOD_RESOURCES,
  GROWTH_EFF_FLOOR,
  GROWTH_EFF_NEUTRAL,
  growthModulator,
  jobsOptimal,
  lifeModulator,
  NATALITY_BY_RESIDENTIAL,
  PEOPLE_NEEDS,
  VESS_EMERGENCY,
  stockRunway,
  siliconFloor,
  unemploymentRate,
} from '@atg/shared';
import type { ClockFamily, ResourceId } from '@atg/shared';
import type { ProductionSnapshot } from './rebase.js';
import { computeRates } from './production.js';
import { isBreathless, isStarving } from './survival.js';

export interface PopulationIndicators {
  employedActives: number;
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
  localRhos: { food: number; cultured: number | null; water: number; oxygen: number | null };
  efficiencyModulator: number;
  lifeModulator: number;
  growthModulator: number;
  /** Same modulator for the Vess, whose meals have their own balance. */
  vessGrowthModulator: number;
  birthsPerDay: number;
  /** Births of each living people. The Forged are built, not born. */
  births: { human: number; vess: number };
}

/** One Vess ration of each diet, per day. */
const crewDiet = (key: 'food' | 'silicon' | 'cultured') =>
  key === 'cultured' ? PEOPLE_NEEDS.vess.cultured : VESS_EMERGENCY[key];
/** Tonnes a day of one emergency reserve that stand for these cultured meals. */
const emergencyDraw = (key: 'food' | 'silicon', culturedT: number): number =>
  (crewDiet(key) * culturedT) / crewDiet('cultured');

const satisfaction = (served: number, need: number): number =>
  need > 1e-9 ? served / need : 1;

/**
 * Les imports nourrissent la population mais pas sa croissance : le débit
 * net est rendu local en rajoutant uniquement les consommations de vie
 * effectivement servies, exactement comme le tick `pop_daily`.
 */
export function populationIndicators(
  snap: ProductionSnapshot,
): PopulationIndicators {
  let employedActives = 0;
  let weightedEfficiency = 0;
  for (const building of snap.buildings) {
    if (building.status !== 'active' || building.workforce <= 0) continue;
    const optimal = jobsOptimal(
      building.key,
      building.level,
      snap.population,
    );
    if (optimal <= 0) continue;
    const staff = building.workforce * snap.hands;
    employedActives += staff;
    weightedEfficiency += efficiency(staff / optimal) * staff;
  }
  const meanEfficiency =
    employedActives > 0
      ? weightedEfficiency / employedActives
      : GROWTH_EFF_NEUTRAL;

  const rateOf = snap.rates.stockRates as Partial<Record<ResourceId, number>>;
  const gross = (family: readonly ResourceId[], consumed: number): number =>
    family.reduce((sum, resource) => sum + (rateOf[resource] ?? 0), 0) +
    consumed;
  const { cultured } = snap.rates.popNeeds;
  const meals = culturedMeals(
    { cultured: snap.rates.popConsumption.cultured, emergency: snap.rates.vessEmergency }, cultured);
  // The cultured harvest feeds the Vess first, up to their need. Every other
  // harvest counts for the humans. A ration from a reserve counts against nobody.
  const culturedHarvest = Math.max(0, gross(['food_3'], meals + snap.rates.culturedByOthers));
  const foodHarvest = gross(
    FOOD_RESOURCES,
    snap.rates.popConsumption.food +
      snap.rates.hoverSurvivalConsumption.food +
      meals +
      emergencyDraw('food', snap.rates.vessEmergency * cultured),
  );
  const foodRho = satisfaction(
    Math.max(0, foodHarvest - Math.min(culturedHarvest, cultured)),
    snap.rates.popNeeds.food,
  );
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
  const culturedRho = cultured > 1e-9 ? culturedHarvest / cultured : null;
  const shared = [waterRho, ...(oxygenRho === null ? [] : [oxygenRho])];
  const rhos = [foodRho, ...shared];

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
  const vessRhos = [culturedRho ?? 1, ...shared];
  // One figure for the page: the humans', or the Vess's on a world without humans.
  const shown = human.actives + human.children + human.seniors > 0 || culturedRho === null ? rhos : vessRhos;
  const mLife = lifeModulator(shown);
  const mGrowth = growthModulator(meanEfficiency, shown);
  // @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1. Births and care
  // follow the crews of the residential districts and of the clinics.
  const natality = (NATALITY_BY_RESIDENTIAL[residentialLevel] ?? 0) * (snap.serviceRates.residential ?? 1);
  const clinicRate = snap.serviceRates.clinic ?? 1;
  const births = {
    human: natality * human.actives * growthModulator(meanEfficiency, rhos),
    vess: natality * vess.actives * growthModulator(meanEfficiency, vessRhos),
  };
  const actives = snap.workforce;

  return {
    employedActives,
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
    localRhos: { food: foodRho, cultured: culturedRho, water: waterRho, oxygen: oxygenRho },
    efficiencyModulator: mEfficiency,
    lifeModulator: mLife,
    growthModulator: mGrowth,
    vessGrowthModulator: growthModulator(meanEfficiency, vessRhos),
    birthsPerDay: births.human + births.vess,
    births,
  };
}

export type SurvivalFamily = ClockFamily | 'oxygen';
export interface SurvivalForecast {
  family: SurvivalFamily;
  amountT: number;
  ratePerDay: number;
  dryAt: string | null;
  deathAt: string | null;
  state: 'stable' | 'projected' | 'countdown';
  instantDeath: boolean;
}

/** Game days from now at which each supply of the table fails, or null. */
export interface ReserveDates {
  /** The store of cultured meals is empty. */
  meals: number | null;
  /** Neither diet of the Vess is served in full. */
  vess: number | null;
  /** The ordinary ration is no longer served. */
  food: number | null;
  /** The food store runs out, whether or not the ration stays served. */
  foodStore: number | null;
  /** The Forged no longer get all their spare parts. */
  parts: number | null;
}

/** The reserves whose end moves an eater to another one. The other stocks, such
 * as the inputs of the farms, keep today's figures, as for every other date. */
const TABLE_RESERVES: readonly ResourceId[] = [...FOOD_RESOURCES, 'silicon'];

/** Walks those reserves phase by phase. A phase ends when one of them empties:
 * its eaters then turn to what the server gives them next (humans to the meals,
 * the Vess to ordinary food and silicon), so the rates of the next phase come
 * from the same calculation as the world itself. A sealed world is not walked. */
export function reserveDates(snap: ProductionSnapshot): ReserveDates {
  const dates: ReserveDates = { meals: null, vess: null, food: null, foodStore: null, parts: null };
  if (snap.sealedMs != null) return dates;
  const floor = siliconFloor(snap.residents);
  const stocks: ProductionSnapshot['stocks'] = { ...snap.stocks };
  const short = (got: number, need: number) => need > 1e-9 && got < need - 1e-6;
  const noFood = () => FOOD_RESOURCES.every((resource) => !(stocks[resource]! > 1e-9));
  let rates = snap.rates, days = 0, emptied: number | null = null;
  const unfed = !(stocks.food_3! > 1e-9) && rates.vessEmergency > 1e-9;
  // Each phase empties a reserve, or takes silicon down to its floor.
  for (let phase = 0; phase < 16; phase++) {
    const { popNeeds: need, popConsumption: got } = rates;
    const bare = noFood();
    if (dates.vess === null && short(got.cultured, need.cultured)) dates.vess = days;
    // Without humans, only the emergency diet of the Vess eats ordinary food.
    if (dates.food === null && bare && (need.food > 1e-9 ? short(got.food, need.food) : short(got.cultured, need.cultured))) {
      dates.food = days;
    }
    if (dates.parts === null && need.parts > 1e-12 && rates.maintained < 1 - 1e-6) dates.parts = days;

    // The silicon stops once at the reserve kept from parts, then at zero.
    const edge = (resource: string, amount: number) => (resource === 'silicon' && amount > floor + 1e-9 ? floor : 0);
    const moving = TABLE_RESERVES.map((resource) => [resource, rates.stockRates[resource] ?? 0] as const);
    let step = Infinity;
    for (const [resource, rate] of moving) {
      const amount = stocks[resource] ?? 0;
      if (rate < -1e-9 && amount > 1e-9) step = Math.min(step, (amount - edge(resource, amount)) / -rate);
    }
    if (step === Infinity) break;
    days += step;
    for (const [resource, rate] of moving) {
      const amount = stocks[resource] ?? 0, stop = edge(resource, amount), next = amount + rate * step;
      stocks[resource] = rate < 0 && next < stop + 1e-9 ? Math.min(amount, stop) : Math.max(0, next);
      if (resource === 'food_3' && amount > 1e-9 && stocks.food_3 === 0) emptied ??= days;
    }
    if (!bare && noFood()) dates.foodStore ??= days;
    rates = computeRates({ ...snap.rateInput, stocks });
  }
  // Meals that never were in store run out when the Vess go short: already now
  // for those on the emergency diet.
  dates.meals = emptied ?? (dates.vess === null ? null : unfed ? 0 : dates.vess);
  return dates;
}

/** Projection inverse du gisement : stock + débit net → date de zéro. */
export function survivalForecasts(
  snap: ProductionSnapshot,
  nowMs: number,
  // Horloge de jeu unifiée (DG §1) : les échéances rendues sont en temps
  // RÉEL (durée-jeu ÷ timeScale) pour que le compte à rebours client suive
  // exactement la vitesse de simulation. Défaut 1 = temps réel (inchangé) ;
  // le serveur passe config.TIME_SCALE.
  timeScale = 1,
): Record<SurvivalFamily, SurvivalForecast | null> {
  const scale = Math.max(timeScale, 1e-9);
  const GAME_DAY_MS = 86_400_000;
  const amountOf = (family: readonly ResourceId[]): number =>
    family.reduce(
      (sum, resource) => sum + (snap.stocks[resource] ?? 0),
      0,
    );
  const rateOf = (family: readonly ResourceId[]): number =>
    family.reduce(
      (sum, resource) => sum + (snap.rates.stockRates[resource] ?? 0),
      0,
    );

  const dates = reserveDates(snap);
  // The residents drink and breathe before the cooling of the Forged and the
  // crews in orbit: the arrivals can still serve their ration once the store is empty.
  const residentsShortWhenDry = (good: 'water' | 'oxygen') =>
    computeRates({ ...snap.rateInput, stocks: { ...snap.stocks, [good]: 0 } }).popConsumption[good]
      < snap.rates.popNeeds[good] - 1e-9;
  const realMs = (days: number) => nowMs + (days * GAME_DAY_MS) / scale;

  const forecast = (
    family: SurvivalFamily,
    resources: readonly ResourceId[],
    instantDeath: boolean,
    /** Game days until it runs out, when the walk through the phases says so. */
    walked?: number | null,
  ): SurvivalForecast => {
    const amountT = amountOf(resources);
    const ratePerDay = rateOf(resources);
    const activeDeadline =
      family === 'oxygen' ? undefined : snap.clockDeadlines[family];
    if (activeDeadline) {
      const deathMs = new Date(activeDeadline).getTime();
      const dryMs =
        deathMs - (CLOCK_DAYS[family as ClockFamily] * GAME_DAY_MS) / scale;
      return {
        family,
        amountT,
        ratePerDay,
        dryAt: new Date(dryMs).toISOString(),
        deathAt: new Date(deathMs).toISOString(),
        state: 'countdown',
        instantDeath,
      };
    }
    const dry = family === 'oxygen' ? isBreathless(snap) : isStarving(snap, family);
    const runway = walked === undefined ? stockRunway(amountT, ratePerDay) : walked;
    if (runway !== null || dry) {
      // A walked date already counts an empty store: arrivals can feed for a while.
      const dryMs = dry || (walked === undefined && amountT <= 1e-9) ? nowMs : realMs(runway!);
      const deathMs = instantDeath
        ? dryMs
        : dryMs + (CLOCK_DAYS[family as ClockFamily] * GAME_DAY_MS) / scale;
      // Nobody who lives on this reserve, or everyone still served once it is
      // empty: the store runs out and no one is lost. Forged without water stand
      // by; Vess without humans die of their own meals.
      const mortal = snap.rates.popNeeds[family] > 1e-9
        && ((family !== 'water' && family !== 'oxygen') || dry || residentsShortWhenDry(family));
      return {
        family,
        amountT,
        ratePerDay,
        dryAt: new Date(dryMs).toISOString(),
        deathAt: mortal ? new Date(deathMs).toISOString() : null,
        state: 'projected',
        instantDeath,
      };
    }
    return {
      family,
      amountT,
      ratePerDay,
      dryAt: null,
      deathAt: null,
      state: 'stable',
      instantDeath,
    };
  };

  /** The Vess live until the last of their two diets fails: cultured meals,
   * then ordinary food as long as the silicon lasts. The date of the meals is
   * the day their store is empty. While the emergency diet lasts, that date
   * stands without a death: « stable » is only for a store with no date. */
  const vessForecast = (): SurvivalForecast => {
    const meals = forecast('cultured', ['food_3'], false, dates.meals);
    if (meals.state === 'countdown') return meals;
    if (dates.vess === null) return { ...meals, deathAt: null };
    return { ...meals, state: 'projected', dryAt: new Date(realMs(dates.meals!)).toISOString(),
      deathAt: new Date(realMs(dates.vess + CLOCK_DAYS.cultured)).toISOString() };
  };

  /** The ration dates the food alarm. While arrivals still serve it, the day
   * the store runs out stands without a death, as for the meals. */
  const foodForecast = (): SurvivalForecast => {
    const ration = forecast('food', FOOD_RESOURCES, false, dates.food);
    if (ration.state !== 'stable' || dates.foodStore === null) return ration;
    return { ...ration, state: 'projected', dryAt: new Date(realMs(dates.foodStore)).toISOString() };
  };

  return {
    water: forecast('water', ['water'], false),
    food: foodForecast(),
    cultured: snap.rates.popNeeds.cultured > 1e-9 ? vessForecast() : null,
    oxygen:
      snap.rates.popNeeds.oxygen > 1e-9
        ? forecast('oxygen', ['oxygen'], true)
        : null,
  };
}
