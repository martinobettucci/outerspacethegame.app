/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** An independent walk through the catalogues, including the grades and reverse paths. */
import { describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, ALL_TECH_KEYS, BASIC_RESOURCES, BUILDINGS, CHASSIS_COST, CLIMATE_CRYSTAL, CONVERSIONS,
  GEAR, GENERATOR_CELLS, GENERIC_MINE, RECIPES, TRACE_MINING_T_PER_DAY,
  conversionOf, disassemblyRefund, recipesForBuilding, recycleForecast, recycleReturns, recycleTake,
  type BuildingKey, type ResourceId,
} from '@atg/shared';
import type { ManualOfferView, PlanetBuilding, PlanetDetail } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { technologyLabels } from '../i18n/technologyLabels';
import { hull } from '../testkit/fixtures';
import { goodSources, SOURCE_GROUPS } from './goodSources';
import { building, reading, unlocked, world } from './world.fixture';

const deposit = (resource: ResourceId, remainingT = 100) =>
  ({ resource, remainingT, initialT: 100, ratePerDay: 0, dryAt: null });
const deposits = [...BASIC_RESOURCES, CLIMATE_CRYSTAL.temperate].map((id) => deposit(id));
const learned = unlocked(...ALL_TECH_KEYS);
const site = (key: BuildingKey, recipe: string, level = 1) => building(key, { recipe, level });
const gear = (itemKey: string, count = 1) => ({ items: [{ itemKey, count }], privateFree: 1, fabricating: [] });
const here = hull({ dockedBodyId: 'w', status: 'docked' });
const fresh = reading(world({ planet: { deposits }, stock: 0 }));
const works = (Object.keys(BUILDINGS) as BuildingKey[]).map((key) =>
  building(key, { level: 3, recipe: key === 'mine' ? 'extract:ore' : key === 'crystal_extractor'
    ? 'extract:crystal_temperate' : (recipesForBuilding(key)[0]?.id ?? null) }));
const rich = reading(world({ buildings: works, tech: learned, planet: { deposits } }));
const find = (good: ResourceId, id: string, value = rich) => goodSources(good, value, 'en').find((s) => s.id === id);
const sources = (good: ResourceId, buildings: PlanetBuilding[], planet: Record<string, unknown> = {}) =>
  goodSources(good, reading(world({ buildings, tech: learned, planet: { deposits, ...planet } })), 'en');

describe('every good on a new world and on a working one', () => {
  it.each(ALL_RESOURCE_IDS)('%s follows every recipe and every converter in both languages', (good) => {
    for (const value of [fresh, rich]) {
      const tiles = goodSources(good, value, 'en');
      const ids = tiles.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(goodSources(good, value, 'fr').map((s) => s.id)).toEqual(ids);
      const groups = tiles.map((s) => SOURCE_GROUPS.indexOf(s.group));
      expect(groups).toEqual([...groups].sort((a, b) => a - b));
      for (const recipe of Object.values(RECIPES)) {
        if (!recipe.outputs[good]) continue;
        for (const key of recipe.buildings) {
          expect(tiles.find((s) => s.id === 'building:' + key), recipe.id + ' at ' + key)
            .toMatchObject({ group: value === rich ? 'produce' : 'locked' });
        }
      }
      // A new conversion without a catalogue item, or an enhanced item without a tile, fails here.
      for (const def of Object.values(CONVERSIONS)) {
        if (def.output[good]) expect(ids).toContain('gear:' + def.itemKey);
      }
      for (const item of Object.keys(GEAR)) {
        const c = conversionOf(item);
        if (!c) continue;
        const gives = !!c.output[good] || (c.mode === 'continuous' && !!c.reversible && !!c.input[good]);
        const found = tiles.find((s) => s.id === 'gear:' + item);
        if (gives) expect(found, item).toMatchObject({ group: value === rich ? 'ship' : 'locked' });
        else expect(found, item).toBeUndefined();
      }
      for (const tile of tiles) {
        expect(tile.amount === null || tile.amount > 0).toBe(true);
        if (tile.group === 'locked') expect([2, 3]).toContain(tile.lock?.split(/\s+/).length);
        else expect(tile.lock).toBeUndefined();
      }
    }
  });

  it('uses the particular recipe running at each site, including every crystal yield', () => {
    for (const recipe of Object.values(RECIPES)) for (const key of recipe.buildings) {
      for (const [id, perBatch] of Object.entries(recipe.outputs)) {
        const result = sources(id as ResourceId, [site(key, recipe.id, 2)]).find((s) => s.id === 'building:' + key);
        expect(result).toMatchObject({ amount: perBatch * BUILDINGS[key].batchesPerDayByLevel![1]!, per: 'day',
          place: { at: 'panel', buildingId: 'b-' + key, mark: 'pace' } });
      }
    }
  });

  it('does not turn a tank, repair or foreign seam into a source', () => {
    for (const good of ['fuel_hot', 'fuel_cold', 'fuel_gas', 'crystal_cold', 'crystal_hot', 'crystal_nox'] as const) {
      expect(goodSources(good, fresh, 'en')).toEqual([]);
      expect(goodSources(good, rich, 'en')).toEqual([]);
    }
  });
});

describe('produce and build', () => {
  it('prefers the site already set to the good, then a refit, then the card', () => {
    const heavy = site('smelter', 'steel_h', 2);
    const light = { ...site('smelter', 'steel_l'), id: 'ready' };
    const smelters = (sites: PlanetBuilding[]) => sources('steel_l', sites).filter((s) => s.id === 'building:smelter');
    expect(smelters([heavy, light])).toMatchObject([{ group: 'produce', place: { buildingId: 'ready', mark: 'pace' } }]);
    expect(smelters([heavy])).toMatchObject([{ amount: BUILDINGS.smelter.batchesPerDayByLevel![1],
      place: { buildingId: heavy.id, mark: 'recipe' } }]);
    expect(smelters([])).toMatchObject([{ group: 'build', place: { at: 'card', building: 'smelter' } }]);
    // Stock shortage changes neither full pace nor the card.
    const short = reading(world({ tech: unlocked('smelter'), stock: 0 }));
    expect(find('steel_l', 'building:smelter', short)?.group).toBe('build');
    expect(find('steel_l', 'building:smelter', reading(world({ buildings: [light], stock: 0 })))?.group).toBe('produce');
  });

  it('keeps abandoned sites, ruins, works and occupied sites out of production', () => {
    for (const changes of [{ condition: { abandoned: true, hp: 100 } }, { condition: { hp: 0 } },
      { works: { kind: 'level' } }, { condition: { repairDueAt: 'tomorrow' } }, { status: 'demolishing' },
      { status: 'constructing' }, { status: 'retooling' }, { status: 'occupied' }, { status: 'unpowered' }]) {
      const stopped = { ...site('smelter', 'steel_l'), ...changes } as PlanetBuilding;
      expect(sources('steel_l', [stopped]).filter((s) => s.group === 'produce' || s.group === 'ship')).toEqual([]);
    }
  });

  it('reads the seam, the remaining mass, ordinary traces and the one permanent mine', () => {
    const mine = site('mine', 'extract:ore', 2);
    expect(sources('ore', [mine], { deposits: [deposit('ore', 0.75)] })).toMatchObject([
      { group: 'produce', amount: 0.75, place: { mark: 'pace' } },
    ]);
    expect(sources('ore', [mine], { deposits: [deposit('ore', 0)] })).toEqual([]);
    expect(sources('ore', [], { deposits: [] })).toEqual([]);
    expect(sources('ore', [mine], { deposits: [] })).toMatchObject([{ amount: TRACE_MINING_T_PER_DAY }]);
    expect(sources('ore', [site('mine', 'extract:carbon')])).toMatchObject([{ place: { mark: 'recipe' } }]);
    expect(sources('ore', [], { civil: { artificial: true } })).toEqual([]);
    const ordinary = { ...mine, level: GENERIC_MINE.level };
    const generic = { ...ordinary, id: 'all', recipe: GENERIC_MINE.recipe, workforce: 0, workforceOptimal: 0 };
    for (const lang of ['en', 'fr'] as const) {
      const where = reading(world({ buildings: [generic], tech: learned, planet: { deposits } }));
      for (const good of BASIC_RESOURCES) expect(goodSources(good, where, lang).find(s => s.id === 'generic'))
        .toMatchObject({ name: lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine',
          amount: TRACE_MINING_T_PER_DAY, per: 'day', place: { buildingId: 'all', mark: 'pace' } });
    }
    for (const good of BASIC_RESOURCES) {
      const possible = sources(good, [ordinary]).filter((s) => s.id === 'generic');
      expect(possible).toMatchObject([{ amount: TRACE_MINING_T_PER_DAY, place: { mark: 'generic' } }]);
      const running = sources(good, [ordinary, generic]).filter((s) => s.id === 'generic');
      expect(running).toMatchObject([{ amount: TRACE_MINING_T_PER_DAY, place: { buildingId: 'all', mark: 'pace' } }]);
    }
    expect(sources('crystal_temperate', [generic]).some((s) => s.id === 'generic')).toBe(false);
  });

  it('never sends another extractor to a taken seam', () => {
    const held = { ...site('mine', 'extract:ore'), status: 'constructing' as const };
    expect(sources('ore', [held, site('mine', 'extract:gold')])).toEqual([]);
    for (const climate of Object.keys(CLIMATE_CRYSTAL) as PlanetDetail['climate'][]) {
      const good = CLIMATE_CRYSTAL[climate];
      expect(sources(good, [], { climate, deposits: [deposit(good)] })[0]?.place)
        .toEqual({ at: 'card', building: 'crystal_extractor' });
      expect(sources(good, [], { climate, deposits: [deposit(good, 0)] })).toEqual([]);
    }
  });

  it('names the extractor before the refinery even on a full world, and keeps both cell makers distinct', () => {
    const value = reading(world({ planet: { deposits, tiles: 0 }, tech: learned }));
    for (const lang of ['en', 'fr'] as const) {
      const tiles = goodSources('fuel_cells', value, lang);
      const refinery = tiles.find((s) => s.id === 'building:refinery')!;
      expect(refinery.name).toBe(titleTerm(lang, 'crystal_extractor') + ' → ' + titleTerm(lang, 'refinery'));
      expect(refinery.group).toBe('locked');
      expect(tiles.some((s) => s.id === 'building:fuelcell_plant')).toBe(true);
    }
    const empty = reading(world({ tech: learned, planet: { deposits } }));
    expect(find('fuel_cells', 'building:refinery', empty)?.place).toEqual({ at: 'card', building: 'crystal_extractor' });
    expect(find('fuel_cells', 'building:refinery', rich)?.name).toBe(titleTerm('en', 'refinery'));
    expect(sources('fuel_cells', [], { deposits: [] }).some((s) => s.name.includes('→'))).toBe(false);
  });

  it('finds the generators without granting wind to a sealed habitat', () => {
    const wind = building('wind_turbine', { level: 2 });
    const power = { sites: [{ buildingId: wind.id, key: wind.key, level: wind.level }] };
    expect(sources('fuel_cells', [wind], { power })).toContainEqual(expect.objectContaining({
      amount: GENERATOR_CELLS[1], place: { at: 'panel', mark: 'power', buildingId: wind.id },
    }));
    expect(sources('fuel_cells', [], { civil: { artificial: true } }).map((s) => s.id))
      .not.toContain('building:wind_turbine');
  });

  it('shares the pace of farm lines and reaches the right action for each food', () => {
    const lines = [{ recipe: 'food_1', on: true }, { recipe: 'food_2', on: true }] as PlanetBuilding['lines'];
    const farm = building('farm', { level: 3, lines });
    const pace = BUILDINGS.farm.batchesPerDayByLevel![2]!;
    expect(sources('food_2', [farm])[0]).toMatchObject({ amount: pace / 2, place: { mark: 'line:food_2' } });
    expect(sources('food_3', [farm])[0]).toMatchObject({ amount: pace / 3, place: { mark: 'line-add' } });
    expect(sources('food_3', [{ ...farm, level: 2 }])[0]).toMatchObject({ place: { mark: 'line-change' } });
    const waiting = building('farm', { level: 1, lines: [{ recipe: 'food_1', on: true, readyAt: 'tomorrow' }] as never });
    expect(sources('food_2', [waiting]).some((s) => s.group === 'produce')).toBe(false);
  });
});

describe('the nearest step for one accessory', () => {
  const part = 'arc_furnace', id = 'gear:' + part;
  const store = gear(part), parked = { ...here, status: 'warehoused', id: 'to-fit' };
  const working = { ...here, accessories: [part], id: 'ready' };
  const shop = site('smelter', 'steel_l');
  const ready = world({ buildings: [shop], tech: learned, stock: 0 });

  it('uses the fitted copy here before the one in stock or the one the workshop could make', () => {
    const value = reading(ready, { ships: [parked, working, { ...working, id: 'also' }], gear: store });
    expect(goodSources('steel_l', value, 'en').filter((s) => s.id === id)).toMatchObject([
      { group: 'ship', place: { at: 'ship', shipId: 'ready', mark: 'convert:arc_furnace' } },
    ]);
    const away = { ...working, dockedBodyId: 'elsewhere' };
    const aboard = reading(world(), { ships: [away, parked], gear: store });
    expect(find('steel_l', id, aboard)?.place).toEqual({ at: 'ship', shipId: 'to-fit', mark: 'fit', item: part });
    expect(find('steel_l', id, reading(ready, { ships: [away] }))?.place)
      .toEqual({ at: 'panel', buildingId: shop.id, mark: 'make:' + part });
    expect(find('steel_l', id, reading(ready, { gear: { ...store, items: [], privateFree: 0 } }))?.group).not.toBe('ship');
    for (const changes of [{ installingItem: 'shield' }, { retrievesAt: 'soon' }, { custody: 'packing' as const }]) {
      const unavailable = reading(ready, { ships: [{ ...parked, ...changes }], gear: store });
      expect(find('steel_l', id, unavailable)?.place.at).not.toBe('ship');
    }
  });

  it('sends an unlearned part to its own file and a learned grade to its low host', () => {
    const tech = unlocked('smelter');
    const waiting = reading(world({ buildings: [shop], tech }));
    expect(find('steel_l', id, waiting)).toMatchObject({ group: 'locked', place: { at: 'tech', node: 'gear_arc_furnace' } });
    for (const lang of ['en', 'fr'] as const) {
      const tile = goodSources('steel_l', reading(ready), lang).find((s) => s.id === id + '_enhanced')!;
      expect(tile).toMatchObject({ group: 'locked', place: { at: 'panel', buildingId: shop.id, mark: 'level' } });
      expect(tile.lock).toContain(lang === 'fr' ? 'N3' : 'L3');
    }
    const limited = reading(world({ buildings: [shop], tech: { ...learned, maxLevel: { smelter: 1 } } }));
    expect(find('steel_l', id + '_enhanced', limited)?.place)
      .toEqual({ at: 'panel', buildingId: shop.id, mark: 'make:arc_furnace_enhanced' });
  });

  it('uses the chart words for absent DNA, the government, a prerequisite, a plan and a short store', () => {
    for (const lang of ['en', 'fr'] as const) {
      const states = technologyLabels[lang].states;
      const lock = (tech: Partial<PlanetDetail['tech']>) =>
        goodSources('steel_l', reading(world({ tech, stock: 0 })), lang).find((s) => s.id === 'building:smelter')!;
      expect(lock({ available: [] }).lock).toBe(states['dna-absent'].short);
      expect(lock({ maskAllowed: [] }).lock).toContain(states['governance-blocked'].short);
      expect(lock({}).lock).toBe(states['prereq-blocked'].title);
      expect(lock(unlocked('mine')).lock).toBe(states['resource-blocked'].title);
      expect(lock({ ...unlocked('mine'), available: [], plans: { smelter: 1 } }).lock).toBe(states.readable.short);
    }
  });

  it('shows the limit in the fabrication panel if this world can only reach the intervening level', () => {
    const limited = reading(world({ buildings: [shop], tech: { ...learned, maxLevel: { smelter: 2 } } }));
    expect(find('steel_l', id + '_enhanced', limited)?.place)
      .toEqual({ at: 'panel', buildingId: shop.id, mark: 'make:arc_furnace_enhanced' });
  });

  it('uses the return direction of a reversible system, even for an enhanced copy', () => {
    const item = 'electrolyzer_l2_enhanced';
    const value = reading(world(), { ships: [{ ...here, accessories: [item] }] });
    expect(find('water', 'gear:' + item, value)?.place).toMatchObject({ mark: 'convert:' + item, reverse: true });
    expect(find('water', 'gear:electrolyzer', value)).toBeUndefined();
  });

  it('finds the Nox winch over a live poison seam, never a tank at a star', () => {
    const planet = world({ planet: { deposits: [deposit('crystal_nox')], climate: 'poison' } });
    const ship = hull({ status: 'hovering', hoverBodyId: 'w', accessories: ['harvest_rig'], harvestRig: true,
      noxSource: { id: 'w', name: planet.name } });
    const value = reading(planet, { ships: [ship] });
    expect(find('crystal_nox', 'gear:harvest_rig', value)?.place).toEqual({ at: 'ship', shipId: ship.id, mark: 'nox' });
    expect(find('fuel_cold', 'gear:harvest_rig', value)).toBeUndefined();
  });

  it('does not send an already equipped crew back to make another winch at the dock', () => {
    const planet = world({ tech: learned, buildings: [building('workshop', { level: 3 })],
      planet: { deposits: [deposit('crystal_nox')], climate: 'poison' } });
    const ship = { ...here, accessories: ['harvest_rig'], harvestRig: true, noxSource: null };
    expect(find('crystal_nox', 'gear:harvest_rig', reading(planet, { ships: [ship] }))).toBeUndefined();
    expect(find('crystal_nox', 'gear:harvest_rig', reading(planet))?.place)
      .toEqual({ at: 'panel', buildingId: 'b-workshop', mark: 'make:harvest_rig' });
  });

  it('counts an idle collector in this cell, and does not offer a second collector for an empty field', () => {
    const ship = hull({ status: 'idle', junkCollector: true, accessories: ['junk_collector'] });
    const planet = world({ planet: { x: ship.x, y: ship.y }, buildings: [shop], tech: learned });
    const field = { id: 'field', x: ship.x, y: ship.y, amountT: 3 };
    const value = reading(planet, { ships: [ship], junkFields: [field] });
    expect(find('junk', 'gear:junk_collector', value)).toMatchObject({ group: 'recover', amount: 3,
      place: { at: 'ship', shipId: ship.id, mark: 'scoop' } });
    expect(find('junk', 'gear:junk_collector', { ...value, junkFields: [] })).toBeUndefined();
    const away = { ...ship, x: ship.x + 5 };
    expect(find('junk', 'gear:junk_collector', { ...value, ships: [away] })?.place.at).not.toBe('ship');
  });

  it('limits debris recovery to the scoop, the visible field and the space in the hold', () => {
    const ship = hull({ hoverBodyId: 'w', status: 'hovering', junkCollector: true, containers: 50,
      accessories: ['junk_collector', 'ore_hopper'], cargo: { ore: 13 } });
    const field = { id: 'field', x: ship.x, y: ship.y, amountT: 80 };
    const value = reading(world(), { ships: [ship], junkFields: [field] });
    const row = goodSources('junk', value, 'en');
    expect(row).toMatchObject([{ group: 'recover', amount: 37, place: { at: 'ship', shipId: ship.id, mark: 'scoop' } }]);
    expect(goodSources('junk', { ...value, junkFields: [] }, 'en').some((s) => s.place.at === 'ship' && s.place.mark === 'scoop')).toBe(false);
    expect(goodSources('ore', value, 'en').some((s) => s.id.includes('hopper'))).toBe(false);
  });
});

describe('what comes back to the store', () => {
  it('unloads only the selected cargo at a local dock, never a tank or a ship passing over it', () => {
    const ship = { ...here, cargo: { fuel_hot: 2.5 } };
    const value = reading(world(), { ships: [ship, { ...ship, id: 'away', dockedBodyId: 'x' },
      { ...ship, id: 'stored', status: 'warehoused' }, { ...ship, id: 'empty', cargo: {} },
      { ...ship, id: 'hover', dockedBodyId: null, hoverBodyId: 'w', status: 'hovering' }] });
    expect(goodSources('fuel_hot', value, 'en')).toMatchObject([
      { group: 'recover', amount: 2.5, place: { at: 'ship', shipId: here.id, mark: 'unload', good: 'fuel_hot' } },
    ]);
    expect(goodSources('fuel_cold', value, 'en')).toEqual([]);
  });

  it('returns the bill of one dismantled item and never the cost of a demolished building', () => {
    const warehouse = building('warehouse', { visibility: 'private', demolition: { paid: { ore: 8 }, returns: { ore: 4 } } });
    const stock = ['arc_furnace', 'cargo_l1', 'plan_smelter', 'colonizer'];
    const value = reading(world({ buildings: [warehouse] }), { gear: { fabricating: [],
      items: [...stock, 'smelting_run'].map((itemKey) => ({ itemKey, count: itemKey === 'smelting_run' ? 0 : 2 })) } });
    const back = goodSources('steel_l', value, 'en').filter((s) => s.group === 'recover');
    expect(back).toHaveLength(2);
    for (const item of stock.slice(0, 2)) {
      expect(back.find((s) => s.id === 'disassemble:' + item)).toMatchObject({
        amount: disassemblyRefund(GEAR[item]!).steel_l,
        place: { at: 'panel', buildingId: warehouse.id, mark: 'disassemble:' + item, item },
      });
    }
    expect(goodSources('ore', value, 'en')).toEqual([]);
  });

  it('shows a converter once when the same part in store would also return steel', () => {
    const store = building('warehouse', { visibility: 'private' }), item = 'arc_furnace';
    const value = reading(world({ buildings: [store], tech: learned }), {
      ships: [{ ...here, accessories: [item] }], gear: gear(item),
    });
    expect(goodSources('steel_l', value, 'en').filter((s) => s.id.endsWith(':' + item)))
      .toMatchObject([{ id: 'gear:' + item, group: 'ship' }]);
  });

  it('quotes the same material as the workshop review, including wear over several days', () => {
    const forged = { actives: 40, seniors: 8, children: 0 };
    const capacity = 4, population = 500;
    const value = reading(world({ buildings: [building('workshop')], planet: {
      population, peoples: { counts: { forged }, forged: { awakeShare: 1, maintained: 1 }, workshop: { capacity } },
    } }));
    const plan = recycleForecast({ count: 10, forged, population, capacity, awake: 1, maintained: 1 });
    expect(plan.days).toBeGreaterThan(1);
    expect(plan.returns).not.toEqual(recycleReturns(recycleTake(10, forged, population)));
    for (const lang of ['en', 'fr'] as const) {
      for (const good of Object.keys(plan.returns) as ResourceId[]) {
        expect(goodSources(good, value, lang).find((s) => s.id === 'recycle')?.amount).toBe(plan.returns[good]);
      }
    }
  });

  it('keeps the last resident, takes the worn first, and needs a working workshop', () => {
    const forged = { actives: 4, seniors: 2, children: 0 };
    const shop = building('workshop');
    const value = (population: number, capacity: number) => reading(world({ buildings: [shop],
      planet: { population, peoples: { counts: { forged }, forged: { awakeShare: 0, maintained: 1 }, workshop: { capacity } } } }));
    const take = recycleTake(6, forged, 6);
    for (const good of Object.keys(CHASSIS_COST) as ResourceId[]) {
      const back = find(good, 'recycle', value(6, 2));
      if (good === 'fuel_cells') expect(back).toBeUndefined();
      else expect(back).toMatchObject({ amount: recycleReturns(take)[good], place: { mark: 'recycle', buildingId: shop.id } });
      expect(find(good, 'recycle', value(6, 0))).toBeUndefined();
      expect(find(good, 'recycle', value(1, 2))).toBeUndefined();
    }
  });
});

describe('the buying side of trade', () => {
  const bid = { id: 'm', status: 'open', bodyId: 'w', giveResource: 'steel_l', giveTons: 7,
    getResource: 'ore', getTons: 4, buyerName: 'Jo' } as ManualOfferView;
  const trade = (value: ReturnType<typeof reading>, good: ResourceId = 'steel_l') =>
    goodSources(good, value, 'en').filter((s) => s.group === 'trade');
  it('only takes the visitor’s side of an open offer on this world', () => {
    const value = reading(world(), { offers: [bid, { ...bid, id: 'y', status: 'closed' }, { ...bid, id: 'z', bodyId: 'away' }],
      pods: { prices: { ore: 3 }, eligibility: { eligible: true } } });
    expect(trade(value)).toMatchObject([{ id: 'offer:m', amount: bid.giveTons, place: { at: 'inspector', mark: 'offer:m' } }]);
    expect(trade(value, 'ore')).toEqual([]);
  });
  it('opens the actual buying slot, never the paid side of an occupied slot, an auction or a deposit', () => {
    const at = (...slots: unknown[]) => reading(world({ buildings: [
      building('market', { level: slots.length, marketSlots: slots as PlanetBuilding['marketSlots'] }),
    ] }));
    const fixed = { give: 'steel_l', get: 'ore', rate: 1, dailyLimitT: 0 };
    const pool = { mode: 'amm', pool: { x: 'ore', y: 'water', rx: 4, ry: 5 } };
    expect(trade(at(null))).toMatchObject([{ place: { at: 'panel', mark: 'market', good: 'steel_l' } }]);
    expect(trade(at(fixed), 'ore')).toEqual([]);
    expect(trade(at(pool, fixed))).toMatchObject([{ place: { at: 'panel', mark: 'market', slot: 1 } }]);
    expect(trade(at(pool, fixed), 'fuel_cells')).toEqual([]);
    expect(trade(at(pool))).toEqual([]);
  });
  it('asks for the good at the exchange and on the merchants’ form', () => {
    const merchants = reading(world({ tech: { governingArchetypes: ['mercantile'] } }));
    const mixed = reading(world({ tech: { governingArchetypes: ['mercantile', 'militarist'] } }));
    expect(trade(merchants).map((s) => s.place)).toEqual(expect.arrayContaining([
      { at: 'inspector', mark: 'hospitality', want: 'steel_l' }, { at: 'bourse', mark: 'bourse', bodyId: 'w', get: 'steel_l' },
    ]));
    expect(trade(mixed).map((s) => s.id)).toEqual(['bourse']);
  });
});
