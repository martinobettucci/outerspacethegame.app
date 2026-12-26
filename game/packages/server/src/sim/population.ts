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
  unemploymentRate,
} from '@atg/shared';
import type { ClockFamily, ResourceId } from '@atg/shared';
import type { ProductionSnapshot } from './rebase.js';
import { isStarving } from './survival.js';

export interface PopulationIndicators {
  employedActives: number;
  employmentRate: number;
  unemploymentRate: number;
  consumingIdleShare: number;
  meanEfficiency: number;
  residentialLevel: number;
  clinicLevel: number;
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
  const natality = NATALITY_BY_RESIDENTIAL[residentialLevel] ?? 0;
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
    clinicReduction: CLINIC_REDUCTION[clinicLevel] ?? 0,
    effectiveIllness: effectiveIllness(snap.illness, clinicLevel),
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

  const forecast = (
    family: SurvivalFamily,
    resources: readonly ResourceId[],
    instantDeath: boolean,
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
    const dry = family !== 'oxygen' && isStarving(snap, family);
    const runway = stockRunway(amountT, ratePerDay);
    if (runway !== null || dry) {
      const dryMs =
        dry || amountT <= 1e-9
          ? nowMs
          : nowMs + (runway! * GAME_DAY_MS) / scale;
      const deathMs = instantDeath
        ? dryMs
        : dryMs + (CLOCK_DAYS[family as ClockFamily] * GAME_DAY_MS) / scale;
      return {
        family,
        amountT,
        ratePerDay,
        dryAt: new Date(dryMs).toISOString(),
        deathAt: new Date(deathMs).toISOString(),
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
   * then ordinary food as long as the silicon lasts. */
  const vessForecast = (): SurvivalForecast => {
    const meals = forecast('cultured', ['food_3'], false);
    const share = snap.rates.vessEmergency;
    if (meals.state === 'countdown' || (meals.dryAt === null && !(share > 1e-9))) return meals;
    const need = snap.rates.popNeeds.cultured;
    const mealDays = meals.dryAt === null ? 0 : ((new Date(meals.dryAt).getTime() - nowMs) * scale) / GAME_DAY_MS;
    // Between now and then the other two reserves keep moving at their own rate.
    const cover = ([sources, key]: readonly [readonly ResourceId[], 'food' | 'silicon']) => {
      const drawn = emergencyDraw(key, need) * share;
      const others = rateOf(sources) + drawn;
      const left = Math.max(0, amountOf(sources) + others * mealDays);
      // Meals that last keep the emergency diet at its present share.
      const net = others - (meals.dryAt === null ? drawn : emergencyDraw(key, need));
      return net >= -1e-9 && (left > 1e-9 || others > 1e-9) ? Infinity : left / Math.max(1e-9, -net);
    };
    const days = Math.min(cover([['food_1', 'food_2'], 'food']), cover([['silicon'], 'silicon']));
    if (days === Infinity) return meals.dryAt === null ? meals : { ...meals, deathAt: null, state: 'stable' };
    const dryAt = meals.dryAt ?? new Date(nowMs).toISOString();
    const endMs = new Date(dryAt).getTime() + (days * GAME_DAY_MS) / scale;
    return { ...meals, state: 'projected', dryAt,
      deathAt: new Date(endMs + (CLOCK_DAYS.cultured * GAME_DAY_MS) / scale).toISOString() };
  };

  return {
    water: forecast('water', ['water'], false),
    food: forecast('food', FOOD_RESOURCES, false),
    cultured: snap.rates.popNeeds.cultured > 1e-9 ? vessForecast() : null,
    oxygen:
      snap.rates.popNeeds.oxygen > 1e-9
        ? forecast('oxygen', ['oxygen'], true)
        : null,
  };
}
