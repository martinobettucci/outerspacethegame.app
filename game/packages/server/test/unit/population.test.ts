/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O1-100 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 */
import { config } from '../../src/config.js';
import { colonyPeoples } from '../../src/services/mixedColony.js';
import { resourceLedger } from '../../src/services/resourceLedger.js';
import { survivingShifts } from '../../src/sim/staffing.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { ageForecast, readAgeForecast, populationDay } from '../../src/sim/ageForecast.js';
import { forgedPace, assignableAdults, BUILDINGS, type BuildingKey, settleShift, populationLimit, residentTotals, stableSplit, starterResidents } from '@atg/shared';
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.pop; docs/POP_V2_PLAN.md §BA–§BD; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2. */
/** Indicateurs/projections de la page stats — purs, sans base. */
import { CLOCK_DAYS, CLOCK_FAMILIES, type ClockFamily, emptyResidents, FOOD_VALUE, residentNeeds, residentsOf } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import {
  foodDates,
  populationIndicators,
  survivalForecasts,
} from '../../src/sim/population.js';
import { isBreathless, isStarving } from '../../src/sim/survival.js';
import { computeRates, type IndustryState, type RatesInput } from '../../src/sim/production.js';

function snapshot(
  overrides: Partial<ProductionSnapshot> = {},
): ProductionSnapshot {
  return {
    bodyId: 'body',
    ownerId: 'owner',
    // No attendance, waiting orders or service settlement in the reference
    // reading. The boundary cases below supply the actual posts and rates.
    artificial: false, trades: {}, chassisOrder: 0, chassisRecycle: 0, holders: {}, shift: null, idle: [],
    works: { works: [], kept: {}, base: {}, nextMs: null },
    formerPort: { rate: 1, openQuays: undefined }, formerSight: 0, serviceSettles: null,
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
        recipe: null, lines: null,
      },
    ],
    serviceRates: {},
    serviceCrews: {},
    standby: { share: 0, lacks: [] },
    hoverShips: [],
    repairShips: [],
    rates: {
      stockRates: { food_1: -2, water: -3, oxygen: -1 },
      depositRates: {},
      industries: [],
      popConsumption: { meals: { human: 1.5, vess: 0 }, food: 1.5, water: 3, medicine: 0, oxygen: 1, cells: 0, coolant: 0, parts: 0 },
      popNeeds: { meals: { human: 1.5, vess: 0 }, food: 1.5, water: 3, medicine: 0, oxygen: 1, cells: 0, coolant: 0, parts: 0 },
      flows: [],
      eaten: { human: { food_1: 2 }, vess: {} },
      forgedAwake: 1,
      forgedLacks: [],
      hoverConsumption: {},
      hoverSurvivalConsumption: { food: 0, water: 0, oxygen: 0 },
      hoverFed: [], maintained: 1,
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
    expect(indicators.localRhos).toEqual({ human: 0, vess: null, water: 0, oxygen: 0 });
  });

  it('slows the births and the care with the crews behind them, and never the deaths', () => {
    const full = populationIndicators(snapshot());
    const short = populationIndicators(snapshot({ serviceRates: { residential: 0.5, clinic: 0.5 } }));
    expect(short.birthsPerDay).toBeCloseTo(full.birthsPerDay / 2, 9);
    expect(short.effectiveIllness).toBeCloseTo(0.25, 9);
    expect(populationIndicators(snapshot({ serviceRates: { clinic: 0 } })).effectiveIllness).toBeCloseTo(0.3, 9);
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

const ingredients = { carbon: 1e3, silicon: 1e3, phosphor: 1e3, sulfur: 1e3 };
/** A farm that gives so many tonnes of one food a day. */
function farm(recipe: 'food_1' | 'food_2' | 'food_3', tPerDay: number): IndustryState {
  const state = { buildingId: recipe, key: 'farm', level: 1 as const, recipe, baseBatchesPerDay: 1, workforce: 100, runPct: 100 };
  const output = world([], ingredients, [state]).rates.stockRates[recipe]!;
  return { ...state, baseBatchesPerDay: tPerDay / output };
}

describe('the next shortage of parts', () => {
  const now = Date.UTC(2026, 11, 27);
  const read = (silicon: number, industries: IndustryState[] = []) => {
    const snap = world(['forged'], { silicon, fuel_cells: 100, carbon: 100 }, industries);
    return colonyPeoples({ ...snap, chassisOrder: 0 }, { food: null, water: null, oxygen: null }, 2000, now);
  };

  it('dates the first missed parts in game days, including an empty store', () => {
    const need = read(0).needs.parts;
    const future = read(2 * need);
    expect(future).not.toHaveProperty('silicon');
    expect(future.next).toEqual({ supply: 'parts', at: new Date(now + 2 * 86_400_000 / config.TIME_SCALE).toISOString(), now: false });
    expect(read(0).next).toEqual({ supply: 'parts', at: new Date(now).toISOString(), now: true });
  });

  it('does not announce a parts shortage if the mine covers them after the store empties', () => {
    const mine: IndustryState = { buildingId: 'mine', key: 'mine', level: 1, recipe: 'extract:silicon',
      // A working trace mine covers parts. Its last hand leaving must restore the warning.
      baseBatchesPerDay: 1, workforce: 1, runPct: 100 };
    const uses = [mine, farm('food_3', 10)];
    expect(read(1, [{ ...mine, workforce: 0 }, uses[1]!]).next?.supply).toBe('parts');
    expect(read(1, uses).next?.supply).not.toBe('parts');
    expect(read(0, uses).forged.maintained).toBeCloseTo(1, 10);
  });
});

describe('food balance of a mixed world', () => {
  const need = world(['human', 'vess'], {}).rates.popNeeds.meals;
  const rhos = (stocks: RatesInput['stocks'], farms: IndustryState[] = [], peoples: Parameters<typeof world>[0] = ['human', 'vess']) => {
    const { human, vess } = populationIndicators(world(peoples, { ...ingredients, ...stocks }, farms)).localRhos;
    const round = (x: number | null) => (x === null ? null : Math.round(x * 1e6) / 1e6);
    return { human: round(human), vess: round(vess) };
  };
  it('counts what the land gives, and nothing of the reserves', () => {
    expect(rhos({ food_1: 100, food_2: 100, food_3: 100 })).toEqual({ human: 0, vess: 0 });
    expect(rhos({ food_1: 100 }, [farm('food_3', need.vess)])).toEqual({ human: 0, vess: 1 });
  });
  it('shares the staple harvest by what each people lacks, at its value', () => {
    const half = rhos({}, [farm('food_1', (need.human + need.vess) / FOOD_VALUE.food_1.human / 2)]);
    expect(half).toEqual({ human: 0.5, vess: 0.5 });
  });
  it('gives the rest of a fine harvest to the other people at half its value', () => {
    expect(rhos({}, [farm('food_3', need.vess + need.human)])).toEqual({ human: 0.5, vess: 1 });
  });
  it('counts the days that a surplus holds, the same for both', () => {
    const { human, vess } = rhos({}, [farm('food_2', need.human * 2), farm('food_3', need.vess * 2)]);
    expect(human).toBeCloseTo(2, 5);
    expect(vess).toBe(human);
  });
  it('names one people alone', () => {
    expect(rhos({}, [farm('food_2', need.human / 2)], ['human'])).toEqual({ human: 0.5, vess: null });
    expect(rhos({}, [farm('food_1', need.vess / FOOD_VALUE.food_1.vess)], ['vess'])).toEqual({ human: null, vess: 1 });
  });
});

describe('one walk through the reserves, phase by phase', () => {
  const now = Date.UTC(2026, 6, 20), day = 86_400_000;
  const need = world(['human', 'vess'], {}).rates.popNeeds.meals;

  it('counts the days of real meals of the whole reserve, whatever the food', () => {
    // Two days of fine food for each, then three days of staple rations for both.
    const staple = (need.human + need.vess) / FOOD_VALUE.food_1.human;
    const food = survivalForecasts(world(['human', 'vess'],
      { food_1: staple * 3, food_2: need.human * 2, food_3: need.vess * 2 }), now).food!;
    expect(Date.parse(food.dryAt!)).toBeCloseTo(now + 5 * day, -2);
    expect(Date.parse(food.deathAt!)).toBeCloseTo(now + 15 * day, -2);
  });

  it('counts the fine food of the other people at its value', () => {
    // Four days of cultured meals for the Vess: the humans share them from the first day.
    const eaten = need.vess + need.human / FOOD_VALUE.food_3.human;
    const food = survivalForecasts(world(['human', 'vess'], { food_3: eaten * 4 }), now).food!;
    expect(Date.parse(food.dryAt!)).toBeCloseTo(now + 4 * day, -2);
  });

  it('no silicon is needed, and the spare parts of the Forged keep all of it', () => {
    const snap = world(['forged', 'vess'], { food_1: 10, fuel_cells: 100, silicon: 1 });
    expect(snap.rates.stockRates.silicon).toBeCloseTo(-residentNeeds(snap.residents, false, 0).parts, 9);
    expect(foodDates(snap).ration).toBeCloseTo((10 * FOOD_VALUE.food_1.vess) / need.vess, 6);
    expect(foodDates(world(['vess'], { food_1: 100 })).ration).toBeNull();
  });

  it('a world that keeps up has no date, and a sealed one is not walked', () => {
    const calm = world(['human', 'vess'], { food_1: 10, food_3: 10 });
    expect(foodDates({ ...calm, sealedMs: now })).toEqual({ ration: null, store: null });
    expect(foodDates(world(['human'], {}))).toEqual({ ration: 0, store: 0 });
    expect(foodDates(world(['forged'], {}))).toMatchObject({ ration: null });
  });
});

describe('survivalForecasts', () => {
  const now = Date.UTC(2026, 6, 20), day = 86_400_000;

  it('the Vess live on staple rations: dated by the rations alone, never by silicon', () => {
    const { vess: need } = world(['vess'], {}).rates.popNeeds.meals;
    for (const silicon of [0, 100]) {
      const food = survivalForecasts(world(['vess'], { food_1: (need * 4) / FOOD_VALUE.food_1.vess, silicon }), now).food!;
      expect(food.state).toBe('projected');
      expect(Date.parse(food.dryAt!)).toBeCloseTo(now + 4 * day, -2);
      expect(Date.parse(food.deathAt!)).toBeCloseTo(now + 14 * day, -2);
    }
  });

  it('the alarm of the food says one thing: stable, or the day the ration is short', () => {
    const { vess: need } = world(['vess'], {}).rates.popNeeds.meals;
    const read = (stocks: Record<string, number>, farms: IndustryState[]) =>
      survivalForecasts(world(['vess'], { ...ingredients, ...stocks }, farms), now).food!;
    const staple = need / FOOD_VALUE.food_1.vess;

    // Nothing in store, a harvest that covers the ration.
    expect(read({}, [farm('food_1', staple)])).toMatchObject({ amountT: 0, state: 'stable', dryAt: null, deathAt: null });
    // Two days of fine meals, then the harvest: nobody lacks anything, but the store has a date.
    const eaten = read({ food_3: need * 2 }, [farm('food_1', staple * 0.5)]);
    // The staple harvest gathers while the fine meals last: two days of half rations, then two more days.
    expect(eaten).toMatchObject({ state: 'projected' });
    expect(Date.parse(eaten.dryAt!)).toBeCloseTo(now + 4 * day, -2);
    // Nothing at all: the empty store dates the death as well.
    const hungry = survivalForecasts(world(['vess'], {}), now).food!;
    expect(hungry).toMatchObject({ amountT: 0, state: 'projected', dryAt: new Date(now).toISOString() });
    expect(Date.parse(hungry.deathAt!)).toBe(now + 10 * day);
  });

  /** Build the arrival, ration and stock from one real rate input. */
  function supplied(family: 'food' | 'water' | 'oxygen', amount: number, arrival = 0) {
    const residents = emptyResidents();
    residents.human.actives = 1000;
    const good = family === 'food' ? 'food_2' : family;
    const key = family === 'water' ? 'waterworks' : family === 'food' ? 'farm' : 'mine';
    const rateInput: RatesInput = {
      planetMultiplier: 1, population: 1000, residents, breathesOxygen: true, storageCapT: 100_000,
      stocks: { ...ingredients, hydrogen: 1000, water: 1000, food_2: 1000, oxygen: 1000, [good]: amount },
      deposits: { oxygen: 1000 },
      industries: arrival > 0 ? [{ key, buildingId: key, recipe: family === 'oxygen' ? 'extract:oxygen' : good,
        level: 1, workforce: 35, baseBatchesPerDay: arrival, runPct: 100 }] : [],
    };
    return snapshot({ residents, rateInput, stocks: rateInput.stocks, rates: computeRates(rateInput) });
  }
  const air = () => supplied('oxygen', 10 * supplied('oxygen', 0).rates.popNeeds.oxygen);

  it('oxygène : alarme projetée dès maintenant, mort exactement à sec', () => {
    const now = Date.UTC(2026, 6, 20);
    const oxygen = survivalForecasts(air(), now).oxygen!;
    expect(oxygen.state).toBe('projected');
    expect(oxygen.instantDeath).toBe(true);
    expect(new Date(oxygen.dryAt!).getTime()).toBe(now + 10 * 86_400_000);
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

  // Water, ordinary food and oxygen, one test per limit of an alarm: what it
  // says never contradicts its dates, nor the ration that the residents get.
  describe.each(['water', 'food', 'oxygen'] as const)('the %s alarm at its limits', (family) => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const lossDays = family === 'oxygen' ? 0 : CLOCK_DAYS[family];
    const need = supplied(family, 0).rates.popNeeds[family];
    const read = (amount: number, surplus: number, share = 1) =>
      survivalForecasts(supplied(family, amount, need * share + surplus), now)[family]!;

    it('is stable without a date when the arrivals feed an empty store', () => {
      for (const surplus of [0, 0.01]) {
        expect(read(0, surplus)).toMatchObject({ state: 'stable', dryAt: null, deathAt: null });
      }
    });

    it('is never stable when the store is empty and the ration short', () => {
      for (const served of [0, 0.75]) {
        const alarm = read(0, 0, served);
        expect(alarm).toMatchObject({ state: 'projected', dryAt: new Date(now).toISOString() });
        expect(Date.parse(alarm.deathAt!)).toBe(now + lossDays * day);
      }
    });

    it('is stable without a date while the store does not fall', () => {
      for (const rate of [0, 1, -1e-10]) {
        expect(read(8, rate)).toMatchObject({ state: 'stable', dryAt: null, deathAt: null });
      }
    });
  });

  it.each(['water', 'oxygen', 'food'] as const)('the %s alarm dates a falling store, a crumb included', (family) => {
    const now = Date.UTC(2026, 6, 20), day = 86_400_000;
    const need = supplied(family, 0).rates.popNeeds[family];
    const lossDays = family === 'oxygen' ? 0 : CLOCK_DAYS[family];
    for (const [amount, days] of [[4 * need, 4], [1e-8, 0]] as const) {
      const alarm = survivalForecasts(supplied(family, amount), now)[family]!;
      expect(alarm.state).toBe('projected');
      expect(Date.parse(alarm.dryAt!)).toBeCloseTo(now + days * day, -2);
      expect(Date.parse(alarm.deathAt!) - Date.parse(alarm.dryAt!)).toBe(lossDays * day);
    }
  });

  it('a world with no air in store and none made is not called stable', () => {
    const now = Date.UTC(2026, 6, 20);
    const residents = emptyResidents();
    residents.human.actives = 1_000;
    // The figures of the simulation itself: nothing flows, nothing is served.
    const rateInput: RatesInput = { planetMultiplier: 1, population: 1_000, residents, breathesOxygen: true,
      storageCapT: 100_000, stocks: { water: 1_000, food_1: 1_000 }, deposits: {}, industries: [] };
    const snap = snapshot({ residents, rateInput, stocks: rateInput.stocks, rates: computeRates(rateInput) });
    expect(snap.rates.stockRates.oxygen ?? 0).toBe(0);
    expect(snap.rates.popConsumption.oxygen).toBeLessThan(snap.rates.popNeeds.oxygen);
    expect(survivalForecasts(snap, now).oxygen).toMatchObject({ amountT: 0, ratePerDay: 0, state: 'projected',
      dryAt: new Date(now).toISOString(), deathAt: new Date(now).toISOString() });
  });

  it('a food store that runs out while every resident stays fed is dated, with no death', () => {
    const now = Date.UTC(2026, 6, 20);
    const need = world(['human'], {}).rates.popNeeds.food;
    // The farm covers the residents; the crew of a hull in orbit takes from the store.
    const port = world(['human'], { food_1: 4, carbon: 1e3, silicon: 1e3, phosphor: 1e3, sulfur: 1e3 },
      [farm('food_1', (need / FOOD_VALUE.food_1.human) * 1.1)]);
    const rateInput = { ...port.rateInput, hoverCrews: [{ watch: { human: 1_000, forged: 0, vess: 0 }, air: false }] };
    const snap = { ...port, rateInput, rates: computeRates(rateInput) };
    expect(snap.rates.stockRates.food_1).toBeLessThan(0);
    const alarm = survivalForecasts(snap, now).food!;
    expect(alarm).toMatchObject({ state: 'projected', deathAt: null });
    expect(Date.parse(alarm.dryAt!)).toBeCloseTo(now + (4 / -snap.rates.stockRates.food_1!) * 86_400_000, -2);
    // A crumb runs out at once: not « stable » either.
    const crumbStocks = { ...snap.stocks, food_1: 1e-8 };
    const crumb = survivalForecasts({ ...snap, stocks: crumbStocks }, now).food!;
    expect(crumb).toMatchObject({ state: 'projected', deathAt: null });
    expect(Date.parse(crumb.dryAt!)).toBeCloseTo(now, -3);
  });

  it('horloge de jeu unifiée : les échéances RÉELLES se compressent par timeScale (DG §1)', () => {
    const now = Date.UTC(2026, 6, 20);
    const oxy = survivalForecasts(air(), now, 3600).oxygen!;
    expect(new Date(oxy.dryAt!).getTime()).toBeCloseTo(
      now + (10 * 86_400_000) / 3600,
      3,
    );
    // Échelle 1 : comportement historique inchangé.
    const oxy1 = survivalForecasts(air(), now, 1).oxygen!;
    expect(new Date(oxy1.dryAt!).getTime()).toBe(now + 10 * 86_400_000);
  });
});

/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
describe('the alarms against what the simulation does', () => {
  const now = Date.UTC(2026, 6, 20), day = 86_400_000, step = 0.01;

  /** Runs a world as the server does: stocks move at the computed rates and a
   * death clock starts when `isStarving` says so. */
  function run(peoples: Parameters<typeof world>[0], stocks: RatesInput['stocks'], until: number,
    industries: IndustryState[] = []) {
    const first = world(peoples, stocks, industries);
    const held: RatesInput['stocks'] = { ...first.stocks };
    const clocks: Partial<Record<ClockFamily, number>> = {};
    let snap = first;
    for (let tick = 0; tick <= Math.round(until / step); tick++) {
      const rates = computeRates({ ...first.rateInput, stocks: held });
      snap = { ...first, rates, stocks: { ...held }, rateInput: { ...first.rateInput, stocks: { ...held } } };
      for (const family of CLOCK_FAMILIES) {
        if (clocks[family] === undefined && isStarving(snap, family)) clocks[family] = tick * step + CLOCK_DAYS[family];
      }
      for (const [resource, rate] of Object.entries(rates.stockRates) as [keyof typeof held, number][]) {
        held[resource] = Math.max(0, (held[resource] ?? 0) + rate * step);
      }
    }
    snap.clockDeadlines = Object.fromEntries(Object.entries(clocks)
      .map(([family, at]) => [family, new Date(now + (at - until) * day).toISOString()]));
    return { snap, clocks };
  }

  /** Read on several days, every alarm gives the loss day of the clock, or none. */
  function compare(peoples: Parameters<typeof world>[0], stocks: RatesInput['stocks'], industries: IndustryState[] = []) {
    const { clocks } = run(peoples, stocks, 30, industries);
    for (const read of [0, 1, 3, 6]) {
      const forecasts = survivalForecasts(run(peoples, stocks, read, industries).snap, now);
      for (const family of CLOCK_FAMILIES) {
        const deathAt = forecasts[family]?.deathAt;
        // A date past the end of the run is one the run cannot judge.
        const at = deathAt ? (Date.parse(deathAt) - now) / day + read : null;
        const said = at !== null && at <= 30 ? at : null;
        if (clocks[family] === undefined) expect(said, `${family} read on day ${read}`).toBeNull();
        else expect(said, `${family} read on day ${read}`).toBeCloseTo(clocks[family]!, 1);
      }
    }
    return clocks;
  }

  it('Forged alone lose nobody to the water: a stock-out date, no loss date', () => {
    const stocks = { water: 1, fuel_cells: 1_000 };
    expect(compare(['forged'], stocks)).toEqual({});
    const water = survivalForecasts(run(['forged'], stocks, 0).snap, now).water!;
    expect(water.state).toBe('projected');
    expect((Date.parse(water.dryAt!) - now) / day).toBeCloseTo(3.33, 1);
  });

  it('Vess without food: the loss comes from their meals alone, and does not move', () => {
    expect(compare(['vess'], {}).food).toBeCloseTo(10, 6);
    // Four days of staple rations, one thousand Vess.
    expect(compare(['vess'], { food_1: 3.2 / FOOD_VALUE.food_1.vess }).food).toBeCloseTo(14, 1);
  });

  it('humans keep their loss dates', () => {
    const clocks = compare(['human'], { water: 2, food_1: 4 });
    expect(Object.keys(clocks).sort()).toEqual(['food', 'water']);
  });

  /** Waterworks of so many tonnes a day, or a plant that drinks so many. */
  const works = (recipe: 'water' | 'heavy_water', tPerDay: number): IndustryState => ({ buildingId: recipe,
    key: 'waterworks', level: 1, recipe, baseBatchesPerDay: tPerDay, workforce: 100, runPct: 100 });
  /** The same building, scaled so that it really gives or takes these tonnes. */
  function sized(peoples: Parameters<typeof world>[0], recipe: 'water' | 'heavy_water', tPerDay: number): IndustryState {
    const one = world(peoples, { deuterium: 1e3, hydrogen: 1e3, oxygen: 1e3 }, [works(recipe, 1)])
      .rates.industries[0]!.effBatchesPerDay;
    return works(recipe, tPerDay / one);
  }

  /** The alarm of a world whose store falls, and the clocks of 30 days. */
  function thirst(peoples: Parameters<typeof world>[0], industries: IndustryState[]) {
    const stocks = { water: 1, fuel_cells: 1_000, deuterium: 1_000, hydrogen: 1_000, oxygen: 1_000,
      food_1: 1_000, food_3: 1_000 };
    const water = survivalForecasts(run(peoples, stocks, 0, industries).snap, now).water!;
    expect(water.ratePerDay).toBeLessThan(0);
    expect(water.state).toBe('projected');
    expect(water.dryAt).not.toBeNull();
    return { water, clocks: compare(peoples, stocks, industries) };
  }

  it('cooling alone empties the store of a mixed world: a stock-out date, no loss date', () => {
    const all = ['human', 'forged', 'vess'] as const;
    const { popNeeds: need } = world(all, {}).rates;
    const { water, clocks } = thirst(all, [sized(all, 'water', need.water + need.coolant / 2)]);
    expect(clocks).toEqual({});
    expect(water.deathAt).toBeNull();
  });

  it('an industry that takes all the arrivals of an empty store keeps the loss date', () => {
    const two = ['human', 'forged'] as const;
    const { popNeeds: need } = world(two, {}).rates;
    const { water, clocks } = thirst(two,
      [sized(two, 'water', need.water * 2), sized(two, 'heavy_water', need.water * 3)]);
    expect(clocks.water).toBeDefined();
    expect(water.deathAt).not.toBeNull();
  });

  it('an industry that leaves the drinking water of the residents dates no loss, the cooling apart', () => {
    const two = ['human', 'forged'] as const;
    const { popNeeds: need } = world(two, {}).rates;
    const { water, clocks } = thirst(two,
      [sized(two, 'water', need.water * 2 + need.coolant / 2), sized(two, 'heavy_water', need.water)]);
    expect(clocks).toEqual({});
    expect(water.deathAt).toBeNull();
  });

  it('industry and cooling with nobody who drinks: a stock-out date, no loss date', () => {
    const { water, clocks } = thirst(['forged'], [sized(['forged'], 'heavy_water', 0.5)]);
    expect(clocks).toEqual({});
    expect(water.deathAt).toBeNull();
  });
});

/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
describe('the air alarm against what the simulation does', () => {
  const now = Date.UTC(2026, 6, 20), day = 86_400_000, step = 0.01, until = 30;

  /** 1000 humans on a world without air, 1000 more in orbit, one day of rations
   * in the store and an extractor that gives so many rations a day. */
  function run(arrivals: number, read: number) {
    const residents = emptyResidents();
    residents.human.actives = 1_000;
    const need = residentNeeds(residents, true, 0).oxygen;
    const extractor = (baseBatchesPerDay: number): IndustryState => ({ buildingId: 'air', key: 'mine', level: 1,
      recipe: 'extract:oxygen', baseBatchesPerDay, workforce: 35, runPct: 100 });
    const rateInput: RatesInput = { planetMultiplier: 1, population: 1_000, residents, breathesOxygen: true,
      storageCapT: 100_000, stocks: { water: 1_000, food_1: 1_000, oxygen: need * 3 }, deposits: { oxygen: 1e6 },
      industries: arrivals > 0 ? [extractor(1)] : [],
      hoverCrews: [{ watch: { human: 1_000, forged: 0, vess: 0 }, air: true }] };
    if (arrivals > 0) rateInput.industries = [extractor((need * arrivals) / computeRates(rateInput).industries[0]!.effBatchesPerDay)];
    const held = { ...rateInput.stocks };
    let lost: number | null = null;
    let snap!: ProductionSnapshot;
    for (let tick = 0; tick <= Math.round(until / step); tick++) {
      const rates = computeRates({ ...rateInput, stocks: held });
      // The edge is exact in the server: a crumb left by the steps is nothing.
      for (const resource of Object.keys(held) as (keyof typeof held)[]) if (held[resource]! < 1e-6) held[resource] = 0;
      const at = { ...snapshot({ residents }), rates, stocks: { ...held }, rateInput: { ...rateInput, stocks: { ...held } } };
      if (tick === Math.round(read / step)) snap = at;
      if (lost === null && isBreathless({ stocks: held, rates: computeRates({ ...rateInput, stocks: held }) })) lost = tick * step;
      for (const [resource, rate] of Object.entries(rates.stockRates) as [keyof typeof held, number][]) {
        held[resource] = Math.max(0, (held[resource] ?? 0) + rate * step);
      }
    }
    const air = survivalForecasts(snap, now).oxygen!;
    const days = (date: string | null) => (date === null ? null : (Date.parse(date) - now) / day + read);
    return { lost, air, dry: days(air.dryAt), death: days(air.deathAt) };
  }

  it('crews in orbit alone empty the store: a stock-out date, no loss date', () => {
    for (const read of [0, 1]) {
      const { lost, air, dry, death } = run(1.5, read);
      expect(lost).toBeNull();
      expect(air.state).toBe('projected');
      expect(dry).toBeCloseTo(6, 1);
      expect(death).toBeNull();
    }
    // Once empty, the residents still breathe what arrives.
    expect(run(1.5, 10).air).toMatchObject({ state: 'stable', dryAt: null, deathAt: null });
  });

  it('arrivals short of the ration of the residents: the loss date stays', () => {
    for (const arrivals of [0, 0.5]) {
      for (const read of [0, 0.5]) {
        const { lost, dry, death } = run(arrivals, read);
        expect(lost).not.toBeNull();
        expect(dry).toBeCloseTo(lost!, 1);
        expect(death).toBeCloseTo(lost!, 1);
      }
    }
  });
});

describe('population by age', () => {
  const now = Date.UTC(2026, 11, 27);
  function mixed(housing: boolean) {
    const residents = {
      human: { children: 40, actives: 120, seniors: 60 },
      vess: { children: 40, actives: 100, seniors: 30 },
      forged: { children: 0, actives: 100, seniors: 0 },
    };
    const stocks = { water: 500, food_1: 500, silicon: 500, fuel_cells: 500, steel_l: 500 };
    return snapshot({ residents, population: 490, pyramid: residentTotals(residents), workforce: 320,
      illness: 0, colonizedAtMs: now, chassisOrder: 1, stocks, artificial: false,
      rates: computeRates({ population: 490, residents, stocks, storageCapT: 10000, planetMultiplier: 1,
        deposits: {}, industries: [] }),
      buildings: (housing ? ['residential', 'workshop'] as const : ['workshop'] as const).map(key =>
        ({ id: key, key, level: 1, status: 'active', workforce: key === 'workshop' ? 28 : 10, runPct: 100, recipe: null, lines: null })),
    });
  }

  it('uses the daily wear itself for the last Forged in service, even beside thousands awaiting repair', () => {
    const snap = mixed(true);
    snap.residents.forged = { children: 0, actives: 0.001, seniors: 31.7 };
    snap.pyramid = residentTotals(snap.residents);
    snap.population = 421.701;
    snap.workforce = snap.pyramid.actives;
    snap.rates = computeRates({ ...snap.rateInput, population: snap.population, residents: snap.residents, stocks: snap.stocks });
    const noShop = { ...snap, buildings: snap.buildings.filter(b => b.key !== 'workshop') };
    const { movements } = ageForecast(noShop, now, 1, 1);
    expect(forgedPace(snap.residents.forged, movements.forged).daysLeft).toBe(100);
  });

  it.each([1, 3600])('keeps wear separate from births and new builds at ×%i', scale => {
    const snap = mixed(true);
    snap.residents.forged = { children: 0, actives: 22.3, seniors: 31.7 };
    snap.pyramid = residentTotals(snap.residents);
    snap.population = 444;
    snap.workforce = snap.pyramid.actives;
    snap.rates = computeRates({ ...snap.rateInput, population: snap.population, residents: snap.residents, stocks: snap.stocks });
    const noShop = { ...snap, buildings: snap.buildings.filter(b => b.key !== 'workshop') };
    const { points, movements } = ageForecast(noShop, now, scale, 1);
    expect(movements.human.born + movements.vess.born).toBeGreaterThan(0);
    expect(movements.forged.worn).toBeCloseTo(0.223, 10);
    expect(movements.forged).toMatchObject({ built: 0, overhauled: 0 });
    expect(points.map(p => p.forgedTotal)).toEqual([54, 54, 54, 54, 54]);
    for (const [i, p] of points.entries()) {
      if (i) expect(p.residents.forged.actives).toBeLessThan(points[i - 1]!.residents.forged.actives);
    }
    const repaired = ageForecast({ ...snap, chassisOrder: 0 }, now, scale, 1);
    expect(repaired.movements.forged.overhauled).toBeGreaterThan(movements.forged.worn);
    expect(repaired.points.map(p => p.forgedTotal)).toEqual([54, 54, 54, 54, 54]);
    expect(repaired.points[1]!.residents.forged.actives).toBeGreaterThan(22.3);
    const ordered = ageForecast(snap, now, scale, 1);
    expect(ordered.points.map(p => p.forgedTotal)).toEqual([54, 55, 55, 55, 55]);
  });

  it('keeps chassis in the queue while every hand is away and pays only upon return', () => {
    const workshop = mixed(false);
    const off = populationDay({ ...workshop, hands: 0 }, now + 86_400_000, 1, 1);
    expect(off.shop).toMatchObject({ overhauled: 0, built: 0 });
    expect(Object.values(off.shop.bill).every(n => n === 0)).toBe(true);
    expect(workshop.chassisOrder).toBe(1);
    const back = populationDay(workshop, now + 86_400_000, 1, 1);
    expect(back.shop.built).toBe(1);
    expect(back.shop.bill.steel_l).toBeGreaterThan(0);
  });

  /** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
  describe('a recycling order', () => {
    const recycling = (order: number) => {
      const snap = mixed(true);
      snap.chassisOrder = 0;
      snap.chassisRecycle = order;
      return snap;
    };

    it('takes the worn ones of the day first, then those in service, and leaves the snapshot alone', () => {
      const snap = recycling(6);
      const before = structuredClone(snap);
      const { shop, census } = populationDay(snap, now + 86_400_000, 1, 1);
      const taken = shop.recycled!;
      const sum = taken.worn + taken.inService;
      expect(taken.worn).toBeCloseTo(1, 3);
      expect(sum).toBeGreaterThan(3);
      expect(sum).toBeLessThanOrEqual(4);
      expect(taken.left).toBeCloseTo(6 - sum, 3);
      // No overhaul can take back the worn one that was to leave.
      expect(shop.overhauled).toBe(0);
      expect(census.residents.forged.actives + census.residents.forged.seniors).toBeCloseTo(100 - sum, 2);
      expect(taken.returns.steel_l).toBeGreaterThan(0);
      expect(taken.returns).not.toHaveProperty('fuel_cells');
      expect(snap).toEqual(before);
    });

    it('reads the running order in the forecast of the population', () => {
      const answer = ageForecast(recycling(6), now, 1, 1);
      expect(answer.points.map(p => p.forgedTotal)).toEqual([100, 94, 94, 94, 94]);
      const still = ageForecast(recycling(0), now, 1, 1);
      expect(still.points.map(p => p.forgedTotal)).toEqual([100, 100, 100, 100, 100]);
      expect(answer.points[1]!.population).toBeLessThan(still.points[1]!.population - 5);
    });

    it('serves a new forecast as soon as the order changes', () => {
      const read = (order: number) => {
        const snap = recycling(order);
        snap.popAsOfMs = now;
        return readAgeForecast(snap, now, 1, 1, populationIndicators(snap));
      };
      expect(read(0).points[1]!.forgedTotal).toBe(100);
      expect(read(6).points[1]!.forgedTotal).toBe(94);
    });

    it('tells the workshop panel who leaves today and how many posts there are', () => {
      const snap = recycling(6);
      const { workshop } = colonyPeoples(snap, { food: null, water: null, oxygen: null }, 2000, now);
      expect(workshop.recycle.order).toBe(6);
      expect(workshop.recycle.posts).toBe(0);
      expect(workshop.recycle.today.worn + workshop.recycle.today.inService).toBeGreaterThan(3);
    });

    it('counts what comes back in the ledger of the store, apart from what is taken', () => {
      const snap = recycling(6);
      const ledger = resourceLedger(snap, 2000, 0);
      const back = colonyPeoples(snap, { food: null, water: null, oxygen: null }, 2000, now).workshop.recycle.today;
      expect(ledger.steel_l?.returned).toBeCloseTo((back.inService * 0.5 + back.worn * 0.25) * 0.12, 9);
      expect(ledger.silicon?.returned).toBeCloseTo((back.inService * 0.5 + back.worn * 0.25) * 0.04, 9);
      expect(ledger.fuel_cells?.returned).toBeUndefined();
      expect(resourceLedger(recycling(0), 2000, 0).steel_l?.returned).toBeUndefined();
    });
  });

  it('reports the gross movements, keeps the workshop order finite and leaves the snapshot alone', () => {
    const snap = mixed(true);
    snap.residents.human.children += 20;
    snap.pyramid.children += 20;
    snap.population += 20;
    const before = structuredClone(snap);
    const forecast = ageForecast(snap, now, 1, 1);
    expect(forecast.movements.human).toMatchObject({ toActives: 3, toSeniors: 2, seniorDeaths: 2 });
    expect(forecast.movements.human.born).toBeCloseTo(populationIndicators(snap).births.human * 121 / 120, 10);
    expect(forecast.movements.vess).toMatchObject({ toActives: 1, toSeniors: 1, seniorDeaths: 1 });
    expect(forecast.movements.forged).toEqual({ built: 1, worn: 1, overhauled: 1 });
    expect(forecast.points.map(p => p.day)).toEqual([0, 30, 60, 90, 120]);
    expect(forecast.points[1]!.residents.forged.actives).toBeCloseTo(101, 2);
    expect(snap).toEqual(before);
  });

  it('shows no births without housing, continues ageing and respects standby', () => {
    const snap = mixed(false);
    snap.rates.forgedAwake = 0;
    snap.chassisOrder = 0;
    const { movements, points } = ageForecast(snap, now, 3600, 1);
    expect(movements.human.born).toBe(0);
    expect(movements.vess.born).toBe(0);
    expect(movements.forged.worn).toBe(0);
    expect(points[4]!.population).toBeLessThan(snap.population);
    expect(points[4]!.residents.human.children).toBeLessThan(1);
  });

  it('projects a full large A world with all three peoples', () => {
    const snap = mixed(true);
    snap.size = 'l';
    snap.quality = 'A';
    snap.population = populationLimit('l', 'A', false);
    snap.pyramid = stableSplit(snap.population);
    snap.residents = starterResidents(snap.pyramid, (lo, hi) => (lo + hi) / 2);
    snap.workforce = snap.pyramid.actives;
    snap.rates = computeRates({ ...snap.rateInput, population: snap.population, residents: snap.residents, stocks: snap.stocks });
    const answer = ageForecast(snap, now, 1, 1);
    expect(answer.points[0]!.population).toBe(240000);
    expect(answer.points.every(p => p.population > 0 && Number.isFinite(p.population))).toBe(true);
  });
});

it('reuses unchanged readings only and keeps a paused world still', () => {
  const now = Date.UTC(2026, 11, 27);
  const snap = world(['human'], { food_1: 20 });
  snap.popAsOfMs = now;
  snap.chassisOrder = 0;
  snap.pyramid = residentTotals(snap.residents);
  snap.workforce = snap.pyramid.actives;
  const read = () => readAgeForecast(snap, now, 1, 1, populationIndicators(snap));
  const live = read();
  expect(read()).toBe(live);
  expect(live.movements.human.toSeniors).toBeGreaterThan(0);
  expect(live.points.every(p => p.residents.vess.actives === 0)).toBe(true);
  const paused = readAgeForecast({ ...snap, sealedMs: now }, now, 1, 1, populationIndicators(snap));
  expect(paused.movements.human.toSeniors).toBe(0);
  expect(paused.points.every(p => p.population === snap.population)).toBe(true);
  expect(read()).toEqual(live);
});

it('carries extinction through later dates and does not add other losses to deaths of age', () => {
  const snap = world(['human'], { food_1: 20 });
  snap.residents = residentsOf({ children: 0, actives: 0, seniors: 1 }, {});
  snap.population = 1;
  snap.pyramid = residentTotals(snap.residents);
  snap.workforce = 0;
  snap.chassisOrder = 0;
  const { movements, points } = ageForecast(snap, 0, 3600, 1);
  expect(movements.human.seniorDeaths).toBeCloseTo(1 / 30, 10);
  expect(points.map(p => p.population)).toEqual([1, 0, 0, 0, 0]);
  expect(points[4]!.residents).toEqual(emptyResidents());
});

describe('Reserves with no team (O5.38)', () => {
  it('keeps the jobs of pupils without counting a working shift', () => {
    const base = snapshot();
    const shift = {
      world: { population: base.population, residents: base.residents, stocks: base.stocks,
        deposits: {}, planetMultiplier: 1 }, posts: [], repairs: [], storageBaseT: 800, depotBonusT: 0,
      services: [{ key: 'clinic' as const, level: 1 as const, workforce: 21 }],
      actives: base.pyramid.actives, attending: 21, assigned: 21,
    };
    const { hands, rates, rateInput } = settleShift(shift);
    const snap = snapshot({ hands, rates, rateInput, shift });
    expect(populationIndicators(snap)).toMatchObject({ employedActives: 21, onShift: 0 });
  });

  it.each([1, 3600])('dates both shortages before the stores empty at ×%i', (speed) => {
    const at = Date.UTC(2026, 11, 28);
    const plant: IndustryState = { buildingId: 'water', key: 'waterworks', recipe: 'water',
      level: 3, workforce: 0, baseBatchesPerDay: 40, runPct: 100 };
    const field: IndustryState = { ...plant, key: 'farm', buildingId: 'farm', recipe: 'food_2' };
    const supplies = { ...ingredients, water: 10, food_2: 10, hydrogen: 100, oxygen: 100 };
    const stopped = world(['human'], supplies, [plant, field]);
    const without = world(['human'], supplies);
    const alarms = (snap: ProductionSnapshot) => survivalForecasts(snap, at, speed);
    for (const kind of CLOCK_FAMILIES) {
      const reading = alarms(stopped)[kind]!;
      expect(reading).toEqual(alarms(without)[kind]);
      expect(reading.state).toBe('projected');
      expect(Date.parse(reading.dryAt!)).toBeGreaterThan(at);
      expect(Date.parse(reading.deathAt!) - Date.parse(reading.dryAt!)).toBeCloseTo(86_400_000 * CLOCK_DAYS[kind] / speed, 0);
    }
    const staffed = world(['human'], supplies, [{ ...plant, workforce: 175 }, { ...field, workforce: 175, runPct: 35 }]);
    // A staffed pump is safe only while it can draw hydrogen.
    expect(alarms(staffed).water).toMatchObject({ state: 'projected', cause: { resource: 'hydrogen' } });
    const supplied = world(['human'], { ...supplies, hydrogen: 3000, oxygen: 1500 }, staffed.rateInput.industries);
    for (const kind of CLOCK_FAMILIES) expect(alarms(supplied)[kind]!.state).toBe('stable');
  });
});

/** @verifies docs/BACKLOG.md#O5-38 | docs/BALANCE_LOG.md Round 83 */
describe.each([1, 3600])('Round 83 at ×%i', speed => {
  const at = Date.UTC(2026, 11, 28);
  const day = gameDaysToRealMs(1, speed);
  const supplies = { water: 10, food_2: 10, med_2: 10, hydrogen: 100, oxygen: 100, carbon: 100, sulfur: 100 };
  // One team per site, no school, imports, service bonus or construction.
  function colony(actives: number, water: number, food: number, seniors = 0) {
    const pyramid = { children: 0, actives, seniors }, population = actives + seniors;
    const residents = residentsOf(pyramid, null);
    const posts: (IndustryState & { key: BuildingKey })[] = [{
      buildingId: 'a', key: 'waterworks', recipe: 'water', level: 3, runPct: 100, workforce: water,
      baseBatchesPerDay: BUILDINGS.waterworks.batchesPerDayByLevel![2]!,
    }, {
      buildingId: 'b', key: 'farm', recipe: 'food_2', level: 3, runPct: 35, workforce: food,
      baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![2]!,
    }];
    const shift = { world: { residents, population, stocks: supplies, planetMultiplier: 1, deposits: {} },
      posts, services: [], repairs: [], storageBaseT: 10_000, depotBonusT: 0, actives,
      assigned: water + food, attending: 0 };
    const { rates, rateInput, workforce, hands } = settleShift(shift);
    return snapshot({ residents, population, pyramid, rates, rateInput, shift, workforce, hands, stocks: supplies,
      industries: posts, illness: 0, chassisOrder: 0, storageCapT: shift.storageBaseT,
      buildings: posts.map(b => ({ ...b, id: b.buildingId, status: 'active', lines: null })) });
  }
  const days = (iso: string | null) => (Date.parse(iso!) - at) / day;
  const alarms = (s: ProductionSnapshot) => survivalForecasts(s, at, speed);
  const crews = (s: ProductionSnapshot, adults: number) => survivingShifts(
    s.buildings, s.pyramid.actives, adults, 0)!.retained;

  it('gives a returning owner a dated warning and a way to restore both supplies', () => {
    const stopped = colony(1000, 0, 0);
    expect(stopped.rates.stockRates).toMatchObject({ food_2: -1, water: -1 });
    const { food, water } = alarms(stopped);
    // Retirements reduce demand after the first day.
    expect(days(water!.dryAt)).toBeCloseTo(11.00527, 4);
    expect(food!.dryAt).toEqual(water!.dryAt);
    expect(days(water!.deathAt) - days(water!.dryAt)).toBeCloseTo(CLOCK_DAYS.water, 4);
    expect(days(food!.deathAt) - days(food!.dryAt)).toBeCloseTo(CLOCK_DAYS.food, 4);
    const back = colony(1000, 1, 1);
    expect(back.rates.stockRates.food_2).toBeCloseTo(.938373, 5);
    expect(back.rates.stockRates.water).toBeCloseTo(2.599836, 5);
    // The first retirement leaves one whole post, at the pump. The farm
    // worked for one day, so the warning recedes but does not disappear.
    expect(crews(back, populationDay(back, at + day, speed, 1).census.pyramid.actives))
      .toEqual([{ id: 'a', workforce: 1 }, { id: 'b', workforce: 0 }]);
    expect(alarms(back).water?.state).toBe('stable');
    expect(days(alarms(back).food!.dryAt)).toBeGreaterThan(days(food!.dryAt));
    const staffed = colony(1000, 10, 10);
    staffed.shift!.world.stocks = staffed.stocks = { ...supplies, hydrogen: 1000, oxygen: 500, carbon: 500, sulfur: 500 };
    expect(alarms(staffed)).toMatchObject({ water: { state: 'stable' }, food: { state: 'stable' } });
  });

  it('charges a single adult lost in an assault and breaks equal shares by site id', () => {
    const before = colony(100, 1, 1);
    const retained = crews(before, 99);
    expect(retained).toEqual([{ id: 'a', workforce: 1 }, { id: 'b', workforce: 0 }]);
    const after = colony(99, retained[0]!.workforce, retained[1]!.workforce);
    expect(after.rates.industries[1]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    expect(alarms(after).food?.dryAt).toBeNull(); // beyond the warning horizon
    after.shift!.world.stocks = after.stocks = { ...supplies, food_2: .0495 };
    expect(days(alarms(after).food!.dryAt)).toBeCloseTo(.5, 4);
    // Reverse the site order. A running farm can now empty the water tank.
    const other = colony(99, 0, 1);
    expect(other.rates.stockRates.water).toBeCloseTo(-2.0373734, 6);
    // With only one post the farm closes on the first retirement.
    expect(alarms(other).water!.dryAt).toBeNull();
    other.shift!.world.stocks = other.stocks = { ...supplies, water: 1 };
    expect(days(alarms(other).water!.dryAt)).toBeCloseTo(1 / 2.0373734, 4);
    expect(alarms(colony(99, 1, 1))).toMatchObject({ water: { state: 'stable' }, food: { state: 'stable' } });
  });

  it('needs a settler to fill the last whole post after retirement on a small world', () => {
    const before = colony(1, 1, 0, 9);
    expect(before.rates.industries[0]!.effBatchesPerDay).toBeCloseTo(5.53821, 5);
    const { census } = populationDay(before, at + day, speed, .1);
    const { actives, seniors } = census.pyramid;
    expect(census.pyramid).toEqual({ children: 0, actives: .983, seniors: 8.717 });
    expect(crews(before, actives).every(b => b.workforce === 0)).toBe(true);
    expect(assignableAdults(actives, actives, 0)).toBe(0);
    expect(colony(actives, 0, 0, seniors).rates.stockRates.water).toBeCloseTo(-.0062132, 7);
    expect(assignableAdults(actives + 1, actives + 1, 0)).toBe(1);
    expect(colony(actives + 1, 1, 0, seniors).rates.stockRates.water).toBeCloseTo(5.5309965, 6);
  });
});
