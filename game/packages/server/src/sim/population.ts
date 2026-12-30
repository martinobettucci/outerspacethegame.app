/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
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
  afterSchool, hasLivingResidents, schoolPlan, type SchoolReading, type SchoolUse, CLINIC_REDUCTION, siteRate, workDone,
  BUILDINGS, CLOCK_DAYS,
  effectiveIllness,
  efficiency, industryEfficiency,
  FOOD_RESOURCES,
  mealOutlook,
  GROWTH_EFF_FLOOR,
  GROWTH_EFF_NEUTRAL,
  growthModulator,
  jobsOptimal,
  lifeModulator,
  localBalance,
  NATALITY_BY_RESIDENTIAL,
  stockRunway,
  unemploymentRate,
  worldTable,
} from '@atg/shared';
import type { ClockFamily, ResourceId } from '@atg/shared';
import type { ProductionSnapshot } from './rebase.js';
import { computeRates } from './production.js';
import { dayMs, worksStore } from '../services/works.js';
import { isBreathless, isStarving } from './survival.js';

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
  snap: ProductionSnapshot,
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
  for (const w of snap.works?.works ?? []) {
    if (workDone(w) || w.state === 'suspended') continue;
    const workers = w.workers ?? 0;
    onWorks += workers;
    if (w.state === 'running') employedActives += workers;
    if (w.state === 'waiting') waitingOnWorks += workers;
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

/** Game days from now at which the food fails: the ration, then the store. A
 * sealed world eats nothing. */
export function foodDates(snap: ProductionSnapshot,
  reading = schoolReading(snap, snap.works?.school?.asOfMs ?? snap.popAsOfMs ?? 0)): { ration: number | null; store: number | null } {
  if (snap.sealedMs != null) return { ration: null, store: null };
  const { needs, arrivals, guests } = worldTable(snap.rates);
  const { days, emptyDays } = mealOutlook(afterSchool(snap.stocks, schoolUse(snap, reading)), needs, arrivals, guests);
  return { ration: Number.isFinite(days) ? days : null, store: Number.isFinite(emptyDays) ? emptyDays : null };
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
  school = schoolReading(snap, nowMs),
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

  const living = hasLivingResidents(snap.residents);
  const dates = living ? foodDates(snap, school) : null;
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
    /** Game days until it runs out, when the count of real meals says so. */
    walked?: number | null,
  ): SurvivalForecast => {
    const amountT = amountOf(resources);
    const ratePerDay = rateOf(resources);
    const activeDeadline =
      family === 'oxygen' || !living ? undefined : snap.clockDeadlines[family];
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
    if (dry || (runway !== null && (living || hasSupplyDate(realMs(runway))))) {
      // A walked date already counts an empty store: arrivals can feed for a while.
      const dryMs = dry || (walked === undefined && amountT <= 1e-9) ? nowMs : realMs(runway!);
      const deathMs = instantDeath
        ? dryMs
        : dryMs + (CLOCK_DAYS[family as ClockFamily] * GAME_DAY_MS) / scale;
      // Nobody who lives on this reserve, or everyone still served once it is
      // empty: the store runs out and no one is lost. Forged without water stand
      // by.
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

  /** The ration dates the food alarm. While arrivals still serve it, the day
   * the store runs out stands without a death. */
  const foodForecast = (): SurvivalForecast | null => {
    if (!dates) return null;
    const ration = forecast('food', FOOD_RESOURCES, false, dates.ration);
    if (ration.state !== 'stable' || !dates.store) return ration;
    return { ...ration, state: 'projected', dryAt: new Date(realMs(dates.store)).toISOString() };
  };

  // A stopped chassis takes no coolant, so the water balance can be flat
  // precisely when the warning is most urgent. Test the cause, then arrivals.
  const waterForecast = (): SurvivalForecast | null => {
    if (living) return forecast('water', ['water'], false);
    if (snap.sealedMs != null || !(snap.rates.popNeeds.coolant > 0)) return null;
    const line = forecast('water', ['water'], false);
    if (snap.rates.forgedLacks.includes('water'))
      return { ...line, state: 'projected', dryAt: new Date(nowMs).toISOString(), deathAt: null };
    if (line.dryAt && !computeRates({ ...snap.rateInput, stocks: { ...snap.stocks, water: 0 } }).forgedLacks.includes('water'))
      return { ...line, state: 'stable', dryAt: null };
    return line;
  };

  return {
    water: waterForecast(),
    food: foodForecast(),
    oxygen:
      living && snap.rates.popNeeds.oxygen > 1e-9
        ? forecast('oxygen', ['oxygen'], true)
        : null,
  };
}

/** A fraction of a working chassis can take longer to drain a store than
 * the calendar can show. A distant reserve must not hide a nearer warning. */
export const hasSupplyDate = (atMs: number) => Number.isFinite(new Date(atMs).getTime());
