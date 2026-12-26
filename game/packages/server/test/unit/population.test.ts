/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/** Indicateurs/projections de la page stats — purs, sans base. */
import { residentsOf } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import {
  populationIndicators,
  survivalForecasts,
} from '../../src/sim/population.js';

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

describe('survivalForecasts', () => {
  it('Vess already on the emergency diet: dates the end of it, never « stable »', () => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const vess = (snap: ProductionSnapshot) => survivalForecasts(snap, now).cultured!;
    const whole = vess(table({ food_1: 4, silicon: 1 }, { food_1: -1, silicon: -0.1 }, 1, 0.8, 0));
    expect(whole.state).toBe('projected');
    expect(new Date(whole.dryAt!).getTime()).toBe(now);
    expect(new Date(whole.deathAt!).getTime()).toBe(now + 14 * day);
    // Half of the meals are harvested: the silicon lasts for the other half.
    const half = vess(table({ food_1: 100, silicon: 0.1 }, { food_1: -0.5, silicon: -0.05 }, 0.5, 0.8, 0));
    expect(new Date(half.deathAt!).getTime()).toBe(now + 12 * day);
    // Arrivals cover the emergency diet: it lasts.
    expect(vess(table({}, {}, 1, 0.8, 0))).toMatchObject({ state: 'stable', dryAt: null, deathAt: null });
  });

  it('Vess: the death date follows the emergency diet, not the last cultured meal', () => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const base = snapshot();
    const forecast = (silicon: number) => survivalForecasts(snapshot({
      stocks: { food_1: 1000, food_3: 8, silicon },
      rates: { ...base.rates, stockRates: { food_3: -0.8 }, vessEmergency: 0,
        popNeeds: { ...base.rates.popNeeds, cultured: 0.8 }, popConsumption: { ...base.rates.popConsumption, cultured: 0.8 } },
    }), now).cultured!;
    // 1000 rations: ten days of meals, then 0.1 T of silicon a day, then ten days of hunger.
    expect(new Date(forecast(0).deathAt!).getTime()).toBe(now + 20 * day);
    expect(new Date(forecast(2).deathAt!).getTime()).toBe(now + 40 * day);
    expect(new Date(forecast(2).dryAt!).getTime()).toBe(now + 10 * day);
    expect(survivalForecasts(base, now).cultured).toBeNull();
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
