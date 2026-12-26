/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/** Indicateurs/projections de la page stats — purs, sans base. */
import { emptyResidents, residentNeeds, residentsOf, siliconFloor } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import {
  populationIndicators,
  reserveDates,
  survivalForecasts,
} from '../../src/sim/population.js';
import { computeRates, type IndustryState, type RatesInput } from '../../src/sim/production.js';

function snapshot(
  overrides: Partial<ProductionSnapshot> = {},
): ProductionSnapshot {
  return {
    bodyId: 'body',
    ownerId: 'owner',
    size: 's',
    quality: 'F',
    climate: 'hot',
    population: 1_000,
    pyramid: { children: 180, actives: 550, seniors: 270 },
    residents: residentsOf({ children: 180, actives: 550, seniors: 270 }, null),
    workforce: 550,
    hands: 1,
    rateInput: { planetMultiplier: 1, population: 1_000, storageCapT: 100_000, stocks: overrides.stocks ?? { food_1: 20, water: 30, oxygen: 100 },
      deposits: {}, industries: [] },
    clockDeadlines: {},
    demoCounters: {},
    unempOverDays: 0,
    colonizedAtMs: null,
    illness: 0.3,
    popAsOfMs: null,
    storageCapT: 800,
    stocks: { food_1: 20, water: 30, oxygen: 100 },
    pooled: {},
    pooledT: 0,
    deposits: {},
    depositInitial: {},
    industries: [],
    buildings: [
      {
        id: 'clinic',
        key: 'clinic',
        level: 1,
        status: 'active',
        workforce: 21,
        runPct: 100,
        recipe: null,
      },
    ],
    serviceRates: {},
    serviceCrews: {},
    hoverShips: [],
    repairShips: [],
    rates: {
      stockRates: { food_1: -2, water: -3, oxygen: -1 },
      depositRates: {},
      industries: [],
      popConsumption: { food: 2, water: 3, medicine: 0, oxygen: 1, cultured: 0, cells: 0, coolant: 0 },
      popNeeds: { food: 2, water: 3, medicine: 0, oxygen: 1, cultured: 0, cells: 0, coolant: 0 },
      forgedAwake: 1,
      vessEmergency: 0,
      culturedByOthers: 0,
      hoverConsumption: {},
      hoverSurvivalConsumption: { food: 0, water: 0 },
      repairSteelConsumption: 0,
      storageU: 0.2,
    },
    ...overrides,
  };
}

describe('populationIndicators', () => {
  it('expose emploi universel, clinique et facteurs de natalité cohérents', () => {
    const indicators = populationIndicators(snapshot());
    expect(indicators.employedActives).toBe(21);
    expect(indicators.unemploymentRate).toBeCloseTo(1 - 21 / 550, 9);
    expect(indicators.meanEfficiency).toBeCloseTo(1, 9); // u=0,7
    expect(indicators.clinicLevel).toBe(1);
    expect(indicators.effectiveIllness).toBeCloseTo(0.2, 9);
    expect(indicators.localRhos).toEqual({ food: 0, cultured: null, water: 0, oxygen: 0 });
  });

  it('slows the births and the care with the crews behind them, and never the deaths', () => {
    const full = populationIndicators(snapshot());
    const short = populationIndicators(snapshot({ serviceRates: { residential: 0.5, clinic: 0.5 } }));
    expect(short.birthsPerDay).toBeCloseTo(full.birthsPerDay / 2, 9);
    expect(short.effectiveIllness).toBeCloseTo(0.25, 9);
    expect(populationIndicators(snapshot({ serviceRates: { clinic: 0 } })).effectiveIllness).toBeCloseTo(0.3, 9);
  });
});

/** 1000 humans eat 2 T a day, 1000 Vess 0.8 T of cultured meals or, on the
 * emergency diet, 1 T of ordinary food and 0.1 T of silicon. */
function table(stocks: Record<string, number>, stockRates: Record<string, number>, vessEmergency = 0,
  cultured = 0.8, human = 2) {
  const { rates } = snapshot();
  return snapshot({ stocks: { water: 1000, oxygen: 1000, ...stocks }, rates: { ...rates, stockRates, vessEmergency,
    popNeeds: { ...rates.popNeeds, food: human, cultured: 0.8 },
    popConsumption: { ...rates.popConsumption, food: human, cultured } } });
}

describe('food balance of a mixed world', () => {
  const rhos = (snap: ProductionSnapshot) => {
    const { food, cultured } = populationIndicators(snap).localRhos;
    const round = (x: number) => Math.round(x * 1e9) / 1e9;
    return { food: round(food), cultured: cultured === null ? null : round(cultured) };
  };
  it('does not charge the humans for the meals of the Vess taken from the reserves', () => {
    expect(rhos(table({ food_3: 8 }, { food_1: 0, food_3: -0.8 }))).toMatchObject({ food: 1, cultured: 0 });
    expect(rhos(table({ food_1: 8, silicon: 1 }, { food_1: -1, silicon: -0.1 }, 1))).toMatchObject({ food: 1, cultured: 0 });
  });
  it('gives the cultured harvest to the Vess up to their need, and the rest to the humans', () => {
    const r = rhos(table({}, { food_1: -0.4, food_3: 0.4 }));
    expect(r.cultured).toBeCloseTo(1.5, 9);
    expect(r.food).toBeCloseTo(1, 9);
    // The humans empty the cultured reserve while the farm feeds the Vess.
    const snap = table({ food_3: 50 }, { food_3: -2 });
    snap.rates.culturedByOthers = 2;
    expect(rhos(snap)).toMatchObject({ food: 0, cultured: 1 });
  });
  it('never counts a partial emergency ration as a cultured harvest', () => {
    expect(rhos(table({}, {}, 0.5, 0.4, 0)).cultured).toBe(0);
  });
  it('keeps the figures of a world of one people', () => {
    const { rates } = snapshot();
    const snap = snapshot({ rates: { ...rates, stockRates: { food_1: -0.5, food_3: 0.2, water: -3, oxygen: -1 } } });
    expect(rhos(snap).food).toBeCloseTo((-0.5 + 0.2 + 2) / 2, 12);
    expect(rhos(snap).cultured).toBeNull();
  });
});

/** A world served by the real rates: 1000 adults of each people named. */
function world(peoples: readonly ('human' | 'forged' | 'vess')[], stocks: RatesInput['stocks'],
  industries: IndustryState[] = []) {
  const residents = emptyResidents();
  for (const people of peoples) residents[people].actives = 1_000;
  const rateInput: RatesInput = { planetMultiplier: 1, population: 1_000 * peoples.length, residents,
    storageCapT: 100_000, stocks: { water: 1_000, ...stocks }, deposits: {}, industries };
  return snapshot({ residents, rateInput, stocks: rateInput.stocks, rates: computeRates(rateInput) });
}

describe('one walk through the reserves, phase by phase', () => {
  const now = Date.UTC(2026, 6, 20), day = 86_400_000;
  const needs = () => world(['human', 'vess'], {}).rates.popNeeds;

  it('the meals end sooner once the humans eat them too', () => {
    const { food, cultured } = needs();
    // Two days of ordinary food, then both peoples eat the meals.
    const meals = survivalForecasts(world(['human', 'vess'],
      { food_1: food * 2, food_3: cultured * 2 + (food + cultured) * 2 }), now).cultured!;
    expect(Date.parse(meals.dryAt!)).toBeCloseTo(now + 4 * day, -2);
    expect(Date.parse(meals.deathAt!)).toBeCloseTo(now + 14 * day, -2);
  });

  it('the food alarm counts the ordinary food that the Vess take after their meals', () => {
    const { food, cultured } = needs();
    const emergency = cultured / 0.8; // tonnes of ordinary food a day for 1000 Vess
    // Two days of meals, then two days of ordinary food for both peoples.
    const forecast = survivalForecasts(world(['human', 'vess'],
      { food_1: food * 4 + emergency * 2, food_3: cultured * 2, silicon: 100 }), now).food!;
    expect(Date.parse(forecast.dryAt!)).toBeCloseTo(now + 4 * day, -2);
    expect(Date.parse(forecast.deathAt!) - Date.parse(forecast.dryAt!)).toBeCloseTo(10 * day, -2);
  });

  it('the parts of the Forged end sooner once the Vess take silicon', () => {
    const base = world(['forged', 'vess'], { food_3: 1, fuel_cells: 100, silicon: 100 });
    const parts = base.rates.popConsumption.parts, floor = siliconFloor(base.residents);
    const emergency = base.rates.popNeeds.cultured / 0.8 * 0.1; // silicon a day for 1000 Vess
    const dates = reserveDates(world(['forged', 'vess'], { food_1: 1_000, fuel_cells: 100,
      food_3: base.rates.popNeeds.cultured * 2, silicon: floor + parts * 2 + (parts + emergency) * 3 }));
    expect(parts).toBeGreaterThan(0);
    expect(dates.meals).toBeCloseTo(2, 6);
    expect(dates.parts).toBeCloseTo(5, 6);
    expect(residentNeeds(base.residents, false, 0).parts).toBeGreaterThan(0);
  });

  it('a world that keeps up has no date, and a sealed one is not walked', () => {
    const calm = world(['human', 'vess'], { food_1: 10, food_3: 10 });
    expect(reserveDates({ ...calm, sealedMs: now })).toEqual({ meals: null, vess: null, food: null, parts: null });
    expect(reserveDates(world(['human'], {}))).toMatchObject({ food: 0, meals: null, vess: null, parts: null });
  });
});

describe('survivalForecasts', () => {
  const farm = (recipe: string, batches: number): IndustryState => {
    const state = { buildingId: recipe, key: 'farm', level: 1 as const, recipe, baseBatchesPerDay: 1, workforce: 100, runPct: 100 };
    const output = world([], { carbon: 1e3, silicon: 1e3, phosphor: 1e3, sulfur: 1e3 }, [state])
      .rates.stockRates[recipe as 'food_3']!;
    return { ...state, baseBatchesPerDay: batches / output };
  };

  it('Vess already on the emergency diet: dates the end of it, never « stable »', () => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const vess = (snap: ProductionSnapshot) => survivalForecasts(snap, now).cultured!;
    const whole = vess(world(['vess'], { food_1: 4, silicon: 1 }));
    expect(whole.state).toBe('projected');
    expect(new Date(whole.dryAt!).getTime()).toBe(now);
    expect(new Date(whole.deathAt!).getTime()).toBe(now + 14 * day);
    // Half of the meals are harvested until the silicon falls to the reserve
    // kept for the emergency diet: the farm then stops, and the diet goes on.
    const half = vess(world(['vess'], { food_1: 100, carbon: 1e3, sulfur: 1e3, silicon: 1 + 0.45 * 2 }, [farm('food_3', 0.4)]));
    expect(Date.parse(half.deathAt!)).toBeCloseTo(now + 22 * day, -2);
    // Arrivals cover the emergency diet: it lasts.
    const quarry: IndustryState = { buildingId: 'quarry', key: 'ore_mine', level: 1, recipe: 'extract:silicon',
      baseBatchesPerDay: 1, workforce: 100, runPct: 100 };
    const fed = vess(world(['vess'], { carbon: 1e3, phosphor: 1e3, sulfur: 1e3 }, [farm('food_1', 2), quarry]));
    expect(fed).toMatchObject({ state: 'stable', dryAt: null, deathAt: null });
  });

  it('Vess: the death date follows the emergency diet, not the last cultured meal', () => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const forecast = (silicon: number) =>
      survivalForecasts(world(['vess'], { food_1: 1000, food_3: 8, silicon }), now).cultured!;
    // 1000 rations: ten days of meals, then 0.1 T of silicon a day, then ten days of hunger.
    expect(Date.parse(forecast(0).deathAt!)).toBeCloseTo(now + 20 * day, -2);
    expect(Date.parse(forecast(2).deathAt!)).toBeCloseTo(now + 40 * day, -2);
    expect(Date.parse(forecast(2).dryAt!)).toBeCloseTo(now + 10 * day, -2);
    expect(survivalForecasts(snapshot(), now).cultured).toBeNull();
  });


  it('the alarm of the meals says one thing: stable, or the day the store runs out', () => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    // Silicon is extracted and the ingredients of the farms are in store.
    const quarry: IndustryState = { buildingId: 'quarry', key: 'ore_mine', level: 1, recipe: 'extract:silicon',
      baseBatchesPerDay: 1, workforce: 100, runPct: 100 };
    const stores = { carbon: 1e3, phosphor: 1e3, sulfur: 1e3 };
    const need = world(['vess'], {}).rates.popNeeds.cultured;
    const read = (stocks: Record<string, number>, farms: IndustryState[]) =>
      survivalForecasts(world(['vess'], { ...stores, ...stocks }, [...farms, quarry]), now).cultured!;

    // No meals in store and none grown: the emergency diet covers the Vess.
    const none = read({}, [farm('food_1', 2)]);
    expect(none).toMatchObject({ amountT: 0, ratePerDay: 0, state: 'stable', dryAt: null, deathAt: null });

    // No meals in store, a farm that gives a little more than the Vess eat.
    const little = read({ silicon: 100 }, [farm('food_3', need * 1.01)]);
    expect(little.ratePerDay).toBeGreaterThan(0);
    expect(little.ratePerDay).toBeLessThan(need * 0.02);
    expect(little).toMatchObject({ amountT: 0, state: 'stable', dryAt: null, deathAt: null });

    // Two days of meals, then the emergency diet: a date for the store, none for the death.
    const eaten = read({ food_3: need * 2 }, [farm('food_1', 2)]);
    expect(eaten.ratePerDay).toBeLessThan(0);
    expect(eaten).toMatchObject({ state: 'projected', deathAt: null });
    expect(Date.parse(eaten.dryAt!)).toBeCloseTo(now + 2 * day, -2);

    // A crumb of meals: it runs out at once, and the alarm does not call it stable.
    const crumb = read({ food_3: 1e-8 }, [farm('food_1', 2)]);
    expect(crumb).toMatchObject({ state: 'projected', deathAt: null });
    expect(Date.parse(crumb.dryAt!)).toBeCloseTo(now, -3);

    // Without the emergency diet, the empty store dates the death as well.
    const hungry = survivalForecasts(world(['vess'], {}), now).cultured!;
    expect(hungry).toMatchObject({ amountT: 0, ratePerDay: 0, state: 'projected', dryAt: new Date(now).toISOString() });
    expect(hungry.deathAt).not.toBeNull();
  });

  it('oxygène : alarme projetée dès maintenant, mort exactement à sec', () => {
    const now = Date.UTC(2026, 6, 20);
    const oxygen = survivalForecasts(snapshot(), now).oxygen!;
    expect(oxygen.state).toBe('projected');
    expect(oxygen.instantDeath).toBe(true);
    expect(new Date(oxygen.dryAt!).getTime()).toBe(now + 100 * 86_400_000);
    expect(oxygen.deathAt).toBe(oxygen.dryAt);
  });

  it('horloge eau active : conserve la deadline fixe et retrouve la date sèche', () => {
    const now = Date.UTC(2026, 6, 20);
    const deadline = new Date(now + 2 * 86_400_000).toISOString();
    const water = survivalForecasts(
      snapshot({ clockDeadlines: { water: deadline } }),
      now,
    ).water!;
    expect(water.state).toBe('countdown');
    expect(water.deathAt).toBe(deadline);
    expect(new Date(water.dryAt!).getTime()).toBe(now - 86_400_000);
  });

  it('réserve vide et ration non servie : jamais « stable », même à débit nul', () => {
    const now = Date.UTC(2026, 6, 20);
    const base = snapshot();
    const water = survivalForecasts(snapshot({
      stocks: { ...base.stocks, water: 0 },
      rates: {
        ...base.rates,
        stockRates: { ...base.rates.stockRates, water: 0 },
        popNeeds: { ...base.rates.popNeeds, water: 1 },
        popConsumption: { ...base.rates.popConsumption, water: 0 },
      },
    }), now).water!;
    expect(water.state).toBe('projected');
    expect(new Date(water.dryAt!).getTime()).toBe(now);
    expect(new Date(water.deathAt!).getTime()).toBe(now + 3 * 86_400_000);
  });

  it('horloge de jeu unifiée : les échéances RÉELLES se compressent par timeScale (DG §1)', () => {
    const now = Date.UTC(2026, 6, 20);
    // 100 u d'oxygène à −1/jour ⇒ 100 jours-JEU à sec. À échelle 3600,
    // l'échéance RÉELLE = 100 jours réels / 3600 (compte à rebours client
    // aligné sur la simulation accélérée).
    const oxy = survivalForecasts(snapshot(), now, 3600).oxygen!;
    expect(new Date(oxy.dryAt!).getTime()).toBeCloseTo(
      now + (100 * 86_400_000) / 3600,
      3,
    );
    // Échelle 1 : comportement historique inchangé.
    const oxy1 = survivalForecasts(snapshot(), now, 1).oxygen!;
    expect(new Date(oxy1.dryAt!).getTime()).toBe(now + 100 * 86_400_000);
  });
});
