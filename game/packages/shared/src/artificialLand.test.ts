/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/GAME_BOOK.md §§3, 9, 18 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/GAME_BOOK.md §§3, 9, 18 */
import { describe, expect, it } from 'vitest';
import {
  ARTIFICIAL_LAND, LAND_UPKEEP_CELLS, foreignPlot, isArtificialPlot, landLevelLimit, landPlots, landPower,
  landUpkeep, needsNaturalGround, plotGround, schemaGain,
} from './artificialLand.js';
import { ALL_BUILDING_KEYS, BUILDINGS, buildHours } from './buildings.js';
import { constructionPace } from './constructionPace.js';
import { GEAR, PLAN_DESIGNS, SCHEMA_LEVELS, planStockKey, schemaLevel } from './items.js';
import { computeRates, type RatesInput } from './production.js';
import { settleShift } from './shiftRule.js';
import { emptyResidents } from './residents.js';
import { ALL_TECH_KEYS, planetTechAvailability } from './techtree.js';
import { knownTerm } from './vocabulary/catalogue.js';

const world = (over: Partial<RatesInput> = {}): RatesInput => ({
  planetMultiplier: 1, population: 0, storageCapT: 1_000, stocks: {}, deposits: {}, industries: [], ...over,
});
const land = { buildingId: 'land', cells: 8, on: true };

describe('where artificial land stands', () => {
  it('stops at the level of the size', () => {
    const at = (size: 's' | 'm' | 'l') => landLevelLimit({ size, climate: 'temperate', artificial: false });
    expect([at('s'), at('m'), at('l')]).toEqual([1, 2, 3]);
  });
  it('has no place on a poison world or an artificial one', () => {
    for (const size of ['s', 'm', 'l'] as const) {
      expect(landLevelLimit({ size, climate: 'poison', artificial: false })).toBe(0);
      expect(landLevelLimit({ size, climate: 'cold', artificial: true })).toBe(0);
    }
  });
  it('is in the DNA of every world and moves no older draw', () => {
    for (let i = 0; i < 200; i++) {
      const dna = planetTechAvailability(`galaxy:wild:${i}`);
      expect(dna.available.has(ARTIFICIAL_LAND)).toBe(true);
      expect(dna.maxLevel.get(ARTIFICIAL_LAND)).toBe(3);
    }
    const buildings = ALL_TECH_KEYS.filter((key) => !key.startsWith('gear_'));
    expect(buildings.at(-1)).toBe(ARTIFICIAL_LAND);
  });
  it('takes no plot and no staff, and one is enough', () => {
    expect(BUILDINGS[ARTIFICIAL_LAND]).toMatchObject({ usesTile: false, maxInstances: 1, politics: null });
  });
});

describe('the plots it opens', () => {
  it('opens a plot when its works end and closes it when they begin to undo it', () => {
    expect(landPlots(null)).toBe(0);
    expect(landPlots({ level: 1, status: 'constructing' })).toBe(0);
    expect(landPlots({ level: 1, status: 'active' })).toBe(1);
    expect(landPlots({ level: 1, status: 'constructing', upgradeTo: 2 })).toBe(1);
    expect(landPlots({ level: 3, status: 'active' })).toBe(3);
    expect(landPlots({ level: 3, status: 'demolishing' })).toBe(2);
    expect(landPlots({ level: 1, status: 'demolishing' })).toBe(0);
  });
  it('counts after the natural plots', () => {
    expect([15, 16, 17, 18].map((i) => plotGround(i, 16, 2))).toEqual(['natural', 'artificial', 'artificial', null]);
    expect([plotGround(-1, 16, 2), plotGround(1.5, 16, 2), plotGround(0, 0, 1)]).toEqual([null, null, null]);
    expect([isArtificialPlot(15, 16), isArtificialPlot(16, 16), isArtificialPlot(null, 16)]).toEqual([false, true, false]);
  });
  it('refuses what needs natural ground', () => {
    expect(ALL_BUILDING_KEYS.filter(needsNaturalGround)).toEqual(['mine', 'crystal_extractor']);
    expect(ALL_BUILDING_KEYS.filter((key) => !foreignPlot(key)))
      .toEqual(['probe_pad', 'mine', 'crystal_extractor', ARTIFICIAL_LAND]);
  });
});

describe('its energy', () => {
  it('asks the same for each plot', () => {
    expect([0, 1, 2, 3].map(landUpkeep)).toEqual([0, 1, 2, 3].map((n) => n * LAND_UPKEEP_CELLS));
  });
  it('is debited from the store and written in the ledger', () => {
    const rates = computeRates(world({ stocks: { fuel_cells: 1 }, land }));
    expect(rates.stockRates.fuel_cells).toBe(-8);
    expect(rates.landPowered).toBe(true);
    expect(rates.flows).toEqual([
      { resource: 'fuel_cells', made: false, tPerDay: 8, source: { kind: 'building', id: 'land' } }]);
  });
  it('is all or nothing once the store is empty', () => {
    const rates = computeRates(world({ land }));
    expect(rates.landPowered).toBe(false);
    expect(rates.stockRates.fuel_cells ?? 0).toBe(0);
    expect(rates.flows).toEqual([
      { resource: 'fuel_cells', made: false, tPerDay: 0, source: { kind: 'building', id: 'land' } }]);
  });
  it('waits for one game hour of upkeep before it starts again', () => {
    const off = { ...land, on: false }, hour = 8 / 24;
    expect(landPower(off, hour - 1e-3)).toEqual({ on: false, restartT: hour });
    expect(landPower(off, hour)).toEqual({ on: true, restartT: hour });
    expect(computeRates(world({ stocks: { fuel_cells: hour / 2 }, land: off })).landPowered).toBe(false);
    expect(computeRates(world({ stocks: { fuel_cells: hour }, land: off })).landPowered).toBe(true);
  });
  it('serves the residents first', () => {
    const residents = { ...emptyResidents(), forged: { children: 0, actives: 10_000, seniors: 0 } };
    const alone = computeRates(world({ population: 10_000, residents, stocks: { water: 500, silicon: 500, fuel_cells: 5 } }));
    const both = computeRates(world({ population: 10_000, residents, land, stocks: { water: 500, silicon: 500, fuel_cells: 5 } }));
    expect(both.forgedAwake).toBe(alone.forgedAwake);
    expect(both.stockRates.fuel_cells).toBeCloseTo(alone.stockRates.fuel_cells! - 8);
  });
  it('reaches the rates of a world through its shift', () => {
    const { industries: _, storageCapT: __, ...rest } = world({ stocks: { fuel_cells: 2 }, land });
    const live = settleShift({ world: { ...rest, residents: emptyResidents() }, posts: [], services: [], repairs: [],
      storageBaseT: 800, depotBonusT: 0, actives: 0, assigned: 0, attending: 0 });
    expect(live.rates.landPowered).toBe(true);
    expect(live.rates.stockRates.fuel_cells).toBe(-8);
  });
  it('says nothing on a world without it', () => {
    expect(computeRates(world()).landPowered).toBeNull();
  });
});

describe('its works', () => {
  it('lasts several game days a plot, whatever the crew shortens', () => {
    expect([1, 2, 3].map((level) => buildHours(ARTIFICIAL_LAND, level))).toEqual([96, 144, 192]);
    expect([1, 2, 3].map((level) => buildHours('farm', level))).toEqual([6, 24, 72]);
    const plain = { industry: 1, engineer: 0, trade: 0, rank: 0 };
    expect(constructionPace(2, plain, 0, 86_400_000, ARTIFICIAL_LAND)).toMatchObject({ normalHours: 144, hours: 144 });
    expect(constructionPace(2, plain, 0)).toMatchObject({ normalHours: 24 });
  });
  it('costs more at each level and a study that the first store can hold', () => {
    const { unlockCost, placementCost, levelUpCost } = BUILDINGS[ARTIFICIAL_LAND];
    const tons = (bill: object) => Object.values(bill).reduce((sum: number, t) => sum + (t as number), 0);
    expect(tons(unlockCost)).toBeLessThanOrEqual(800);
    expect(tons(placementCost)).toBe(2 * tons(unlockCost));
    expect(tons(levelUpCost[0])).toBeGreaterThan(tons(placementCost));
    expect(tons(levelUpCost[1])).toBeGreaterThan(tons(levelUpCost[0]));
  });
});

describe('the level that a schema carries', () => {
  it('gives each design one key per level, and the old key is level 1', () => {
    expect(SCHEMA_LEVELS.map((level) => planStockKey('farm', level))).toEqual(['plan_farm', 'plan_farm_l2', 'plan_farm_l3']);
    expect(planStockKey('farm')).toBe('plan_farm');
    for (const design of PLAN_DESIGNS) for (const level of SCHEMA_LEVELS) {
      const def = GEAR[planStockKey(design, level)]!;
      expect(def).toMatchObject({ design, designLevel: level, fabricator: 'spaceport', freightOnly: true });
      expect(def.fabricationCost).toEqual(GEAR[planStockKey(design)]!.fabricationCost);
      expect(schemaLevel(def.key)).toBe(level);
    }
    expect([schemaLevel('engine_l2'), schemaLevel('nothing')]).toEqual([null, null]);
  });
  it('has a name that says its level in both languages', () => {
    expect(knownTerm('en', 'plan_farm_l3')).toBe('farm plan\u00a0L3');
    expect(knownTerm('fr', 'plan_farm_l3')).toBe('plan de ferme\u00a0N3');
    expect(knownTerm('fr', 'plan_farm')).toBe('plan de ferme\u00a0N1');
    expect(knownTerm('en', 'plan_kettle_l2')).toBeUndefined();
  });
  it('says what a reading brings', () => {
    const dna = { inDna: true, known: false, cap: null }, foreign = { inDna: false, known: false, cap: null };
    expect(schemaGain(dna, 1)).toBe('learn');
    expect(schemaGain({ ...dna, known: true }, 3)).toBeNull();
    expect(schemaGain(foreign, 2)).toBe('learn');
    expect(schemaGain({ inDna: false, known: true, cap: 1 }, 2)).toBe('raise');
    expect(schemaGain({ inDna: false, known: true, cap: 2 }, 2)).toBeNull();
    expect(schemaGain({ inDna: false, known: true, cap: 2 }, 1)).toBeNull();
  });
});
