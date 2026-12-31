/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O5-50 | docs/BACKLOG.md#O2-57 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @verifies docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
import * as shared from '@atg/shared';
import {
  ALL_UNIT_KEYS, AMMUNITION, BUILDINGS, CHARTER_CELLS, CHARTER_FOUNDERS, CHASSIS_COST, CLIMATE_CRYSTAL, GEAR,
  GENERIC_MINE, HABITAT, HULLS, OVERHAUL_COST, PLAN_DESIGNS, PROBE, RECIPES, STARGATE_COST, STARGATE_SPLIT_COST,
  TECH_NODES, UNITS, buildableSizes, planStockKey, unitBuildCost,
  type CostBundle, type ResourceId, type TechNodeKey,
} from '@atg/shared';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { hull as ship } from '../testkit/fixtures';
import { groupUses, stockUses, techPicture, type UsesReading } from './stockUses';
import { building, reading, unlocked, world, type Changes } from './world.fixture';

const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url));
const goods = (cost: CostBundle) => (Object.entries(cost) as [string, number][])
  .filter(([, amount]) => amount > 0)
  .map(([good]) => (good === 'crystal_any' ? CLIMATE_CRYSTAL.temperate : good) as ResourceId);
const ids = (good: ResourceId, value: UsesReading) => stockUses(good, value, 'en').map((use) => use.id);

/** Each price of each good must give the use of that name. */
function missing(rows: { id: string; cost: CostBundle; reading: () => UsesReading }[]) {
  const lost: string[] = [];
  for (const row of rows) {
    for (const good of goods(row.cost)) {
      if (!ids(good, row.reading()).includes(row.id)) lost.push(row.id + ' ← ' + good);
    }
  }
  return lost;
}
const at = (changes: Changes, more: Partial<UsesReading> = {}) => () => reading(world(changes), more);
const all = <T extends object>(record: T) => Object.keys(record) as (keyof T & string)[];

describe('every price of the shared catalogues has its use', () => {
  it.each(['en', 'fr'] as const)('names the conversion beside each good in its price (%s)', lang => {
    const view = at({ buildings: [building('mine', { level: GENERIC_MINE.level, recipe: 'extract:ore' })] })();
    for (const good of goods(GENERIC_MINE.cost)) {
      expect(stockUses(good, view, lang).find(u => u.id === 'generic')?.name)
        .toBe(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
    }
  });

  it('placing each building that stands on a plot or a berth', () => {
    const rows = all(BUILDINGS).map((key) => ({
      id: 'build:' + key, cost: BUILDINGS[key].placementCost,
      reading: at({ tech: unlocked(key), planet: key === 'artificial_land' ? { land: { plots: 0 } } : {} }),
    }));
    expect(missing(rows)).toEqual([]);
  });

  it('each level of each building', () => {
    const rows = all(BUILDINGS).flatMap((key) => ([1, 2] as const).map((level) => {
      const archetype = BUILDINGS[key].politicsFromLevel?.archetype;
      return {
        id: `level:${key}:${level + 1}`, cost: BUILDINGS[key].levelUpCost[level - 1]!,
        reading: at({ buildings: [building(key, { level })], tech: { governingArchetypes: archetype ? [archetype] : [] } }),
      };
    }));
    expect(missing(rows)).toEqual([]);
  });

  it('each article of each workshop, and each printed plan', () => {
    const rows = Object.values(GEAR).filter((def) => !def.design).map((def) => ({
      id: 'make:' + def.key,
      cost: def.key === 'colonizer' ? { steel_l: 9 } : def.fabricationCost,
      reading: at({ buildings: [building(def.fabricator, { level: 3 })],
        tech: { unlocked: [...Object.keys(TECH_NODES)] as TechNodeKey[] } }),
    }));
    expect(missing(rows)).toEqual([]);
    // The press orders one plate by design; its price does not change with the level it carries.
    const plans = Object.values(GEAR).filter((def) => def.design).map((def) => ({
      id: 'print:' + planStockKey(def.design!), cost: def.fabricationCost,
      reading: at({ buildings: [building('spaceport', { level: 3 })], tech: unlocked(...PLAN_DESIGNS) }),
    }));
    expect(plans.length).toBeGreaterThan(0);
    expect(missing(plans)).toEqual([]);
  });

  it('each accessory fitted on a stored hull', () => {
    const rows = Object.values(GEAR).filter((def) => !def.freightOnly && Object.keys(def.installCost).length).map((def) => {
      // Some accessories fit one kind of hull only: offer the three.
      const hulls = (['cargo', 'civil', 'combat'] as const).map((hullCategory) =>
        ship({ id: hullCategory, hullCategory, hullSize: 'l', status: 'warehoused', dockedBodyId: 'w' }));
      return { id: 'fit:' + def.key, cost: def.installCost,
        reading: at({}, { ships: hulls, gear: { items: [{ itemKey: def.key, count: 1 }], privateFree: 5, fabricating: [] } }) };
    });
    expect(missing(rows)).toEqual([]);
  });

  it('each ground unit at each of its levels', () => {
    for (const key of ALL_UNIT_KEYS) {
      const taken = new Set<ResourceId>();
      for (let level = 1; level <= UNITS[key].levels; level++) goods(unitBuildCost(key, level)).forEach((g) => taken.add(g));
      const value = at({ buildings: [building('military_district', { level: 3 })], tech: unlocked('unit_' + key) })();
      expect([...taken].filter((good) => !ids(good, value).includes('unit:' + key)), key).toEqual([]);
    }
  });

  it('each hull that a yard builds, and a probe', () => {
    const rows = (['cargo', 'civil', 'combat'] as const).flatMap((category) => buildableSizes(3).map((size) => ({
      id: `hull:${category}_${size}`, cost: HULLS[`${category}_${size}`].buildCost,
      reading: at({ buildings: [building('shipyard', { level: 3 })] }),
    })));
    expect(rows).toHaveLength(9);
    const pad = { planet: { probes: { built: 0, capacity: 2, maxLevel: 3, nextAt: null } } };
    rows.push({ id: 'probe', cost: PROBE.buildCost, reading: at(pad) },
      { id: 'probe', cost: PROBE.l2Surcost, reading: at(pad) }, { id: 'probe', cost: PROBE.l3Surcost, reading: at(pad) },
      { id: 'probe', cost: { fuel_cold: 1 }, reading: at(pad) });
    expect(missing(rows)).toEqual([]);
  });

  it('each technology, the works programmes among them', () => {
    const rows = all(TECH_NODES).filter((node) => !['terraformer', 'artificial_planet_yard'].includes(node)).map((node) => ({
      id: 'unlock:' + node, cost: TECH_NODES[node].unlockCost,
      reading: at({ tech: unlocked(...TECH_NODES[node].prerequisites) }),
    }));
    expect(missing(rows)).toEqual([]);
    for (const node of ['terraformer', 'artificial_planet_yard'] as const) {
      const project = { total: { steel: 10, cells: 10, crystal: 10, cores: 0 }, paid: { steel: 0, cells: 0, crystal: 0, cores: 0 } };
      const value = reading(world({ tech: unlocked(...TECH_NODES[node].prerequisites),
        planet: { civil: { artificial: false, projects: { [node]: project } } } }));
      for (const good of ['steel_h', 'fuel_cells', CLIMATE_CRYSTAL.temperate] as ResourceId[]) {
        expect(ids(good, value), node + ' ' + good).toContain('unlock:' + node);
      }
    }
  });

  it('each recipe that takes a good, running and by a change of recipe', () => {
    const lost: string[] = [];
    let seen = 0;
    for (const recipe of Object.values(RECIPES)) {
      for (const key of recipe.buildings) {
        if (!BUILDINGS[key].batchesPerDayByLevel) continue;
        const farm = key === 'farm';
        const stopped = farm ? { lines: [] } : { recipe: recipe.id };
        for (const good of goods(recipe.inputs)) {
          seen++;
          const running = farm
            ? { lines: [{ recipe: recipe.id as never, on: true, startedAt: null, readyAt: null, effBatchesPerDay: 1, limiting: null }] }
            : stopped;
          if (!ids(good, at({ buildings: [building(key, running)] })()).includes(`run:${key}:${recipe.id}`)) lost.push('run ' + recipe.id);
          const other = farm ? { lines: [] } : { recipe: null };
          if (!ids(good, at({ buildings: [building(key, other)] })()).includes(`retool:${key}:${recipe.id}`)) lost.push('retool ' + recipe.id);
        }
      }
    }
    expect(seen).toBeGreaterThan(10);
    expect(lost).toEqual([]);
  });

  it('the permanent mine, the gates, the habitat, the Forged, the garrison and the charter', () => {
    const yard = building('stargate_yard');
    const gates = { ownWorlds: [{ id: 'x', name: 'X' }], foreignWorlds: [{ id: 'y', name: 'Y' }],
      proposals: [{ id: 'p', toBodyId: 'w', fromBodyName: 'Z' }] };
    const project = { total: { ...HABITAT.price }, paid: { steel: 0, cells: 0, crystal: 0, cores: 0 }, assembling: false, readyAt: null };
    const forged = { counts: { human: { children: 0, actives: 1, seniors: 0 }, forged: { children: 0, actives: 1, seniors: 0 }, vess: { children: 0, actives: 0, seniors: 0 } },
      school: null, workshop: { capacity: 2, order: null, overhauls: [], hold: null } };
    const draft = { factions: [{ mintedAt: null, role: 'owner', seatId: 'w',
      roster: Array.from({ length: CHARTER_FOUNDERS }, () => ({ role: 'founder' })) }] } as never;
    const rows = [
      { id: 'generic', cost: GENERIC_MINE.cost, reading: at({ buildings: [building('mine', { level: GENERIC_MINE.level, recipe: 'extract:ore' })] }) },
      { id: 'gate:own', cost: STARGATE_COST, reading: at({ buildings: [yard] }, gates) },
      { id: 'gate:guest', cost: STARGATE_SPLIT_COST, reading: at({ buildings: [yard] }, gates) },
      { id: 'proposal:p', cost: STARGATE_SPLIT_COST, reading: at({ buildings: [yard] }, gates) },
      { id: 'habitat:hull', cost: { steel_h: 1, fuel_cells: 1, crystal_any: 1 },
        reading: at({ buildings: [building('artificial_planet_yard')], planet: { orbital: { hull: project } } }) },
      { id: 'habitat:stores', cost: { fuel_cells: 1, water: 1 },
        reading: at({ buildings: [building('artificial_planet_yard')], planet: { orbital: {
          hull: { ...project, readyAt: '2000-01-01T00:00:00Z' }, cabins: { supplies: { fuel_cells: 5, water: 5 }, issue: null } } } }) },
      { id: 'forged:new', cost: CHASSIS_COST, reading: at({ buildings: [building('workshop')], planet: { peoples: forged } }) },
      { id: 'forged:overhaul', cost: OVERHAUL_COST, reading: at({ buildings: [building('workshop')], planet: { peoples: forged } }) },
      { id: 'charter', cost: { fuel_cells: CHARTER_CELLS }, reading: at({}, { assembly: draft }) },
      ...all(AMMUNITION).map((key) => ({ id: 'ammunition:' + key,
        cost: { ore: 1, [AMMUNITION[key].mid]: 1, [AMMUNITION[key].full]: 1 },
        reading: at({ planet: { groundUnits: [{ id: 'u', key, level: 1, powered: true }] } }) })),
    ];
    expect(missing(rows)).toEqual([]);
  });

  it('knows each price list of the shared rules', () => {
    // A new list of prices fails here until it has a use, or a reason to have none.
    const covered = ['CHASSIS_COST', 'OVERHAUL_COST', 'STARGATE_COST', 'STARGATE_SPLIT_COST'];
    const notPaidFromAWorld = [
      // No order of the game takes these yet.
      'SHIELD_COST', 'JUNK_COLLECTOR_COST', 'CLAIM_RIG_COST', 'HARVEST_RIG_COST',
      // Limits and scales, not prices of an order.
      'AUTO_TRADE_MAX_COST_PER_T', 'BOURSE_PRICE_SCALE', 'AUCTION_SECOND_PRICE_BUMP', 'REPRICE_MIN_INTERVAL_MS',
      // The recruit price is read from the census when the window opens.
      'POD_PRICE_BASE_T', 'POD_PRICE_FLOOR_T', 'POD_PRICE_EXPONENT',
    ];
    const known = new Set([...covered, ...notPaidFromAWorld]);
    expect(Object.keys(shared).filter((name) => /^[A-Z0-9_]*(COST|PRICE)[A-Z0-9_]*$/.test(name) && !known.has(name))).toEqual([]);
  });
});

describe('only what this world can order now', () => {
  const placed = (changes: Changes) => ids('ore', at(changes)());

  it('leaves out what the DNA lacks, what misses a requirement and what the government forbids', () => {
    expect(placed({ tech: unlocked('mine') })).toContain('build:mine');
    expect(placed({ tech: { unlocked: [], available: [] } }).filter((id) => /^(build|unlock):/.test(id))).toEqual([]);
    const behind = all(TECH_NODES).find((node) => TECH_NODES[node].prerequisites.length && TECH_NODES[node].unlockCost.ore)!;
    expect(placed({})).not.toContain('unlock:' + behind);
    expect(placed({ tech: { ...unlocked('mine'), maskAllowed: [] } })).not.toContain('build:mine');
  });

  it('leaves out a building without a free plot, and everything of a stopped building', () => {
    expect(placed({ tech: unlocked('smelter'), planet: { tiles: 0 } })).not.toContain('build:smelter');
    const stopped = ids('ore', at({ buildings: [building('smelter', { status: 'constructing', recipe: 'steel_l' }),
      building('workshop', { status: 'retooling' })], tech: unlocked(...Object.keys(TECH_NODES)) })());
    expect(stopped.filter((id) => /^(run|retool|level|make):/.test(id))).toEqual([]);
  });

  it('shows no level that the DNA or the government refuses', () => {
    const market = [building('market')];
    expect(ids('ore', at({ buildings: market, tech: { maxLevel: { market: 1 } } })())).not.toContain('level:market:2');
    const rule = BUILDINGS.market.politicsFromLevel!;
    const good = goods(BUILDINGS.market.levelUpCost[0]!)[0]!;
    expect(ids(good, at({ buildings: market })())).not.toContain('level:market:2');
    expect(ids(good, at({ buildings: market, tech: { governingArchetypes: [rule.archetype] } })())).toContain('level:market:2');
  });

  it('keeps a use that the store cannot pay, with its amount marked', () => {
    const value = at({ tech: unlocked('smelter'), stock: 0 })();
    const use = stockUses('ore', value, 'en').find((u) => u.id === 'build:smelter')!;
    expect(use).toMatchObject({ amount: BUILDINGS.smelter.placementCost.ore, short: true });
    expect(stockUses('ore', at({ tech: unlocked('smelter') })(), 'en').find((u) => u.id === 'build:smelter')!.short).toBe(false);
  });

  it('counts a day of production at the full pace of the level, shared by the lines of a farm', () => {
    const smelter = at({ buildings: [building('smelter', { level: 2, recipe: 'steel_l' })] })();
    expect(stockUses('ore', smelter, 'en').find((u) => u.id === 'run:smelter:steel_l')).toMatchObject({
      per: 'day', amount: RECIPES.steel_l.inputs.ore! * BUILDINGS.smelter.batchesPerDayByLevel![1] });
  });

  it('multiplies farm line production amounts by inputShare and keeps default when absent', () => {
    const fitted = { recipe: 'food_1' as const, on: true, startedAt: null, readyAt: null, effBatchesPerDay: null, limiting: null };
    const farmWithShare = at({ buildings: [building('farm', { level: 1, lines: [{ ...fitted, inputShare: 0.8 }] })] })();
    const farmWithoutShare = at({ buildings: [building('farm', { level: 1, lines: [fitted] })] })();
    const input = RECIPES.food_1.inputs.phosphor!;
    const batches = BUILDINGS.farm.batchesPerDayByLevel![0]!;
    expect(stockUses('phosphor', farmWithShare, 'en').find((u) => u.id === 'run:farm:food_1')).toMatchObject({
      amount: input * batches * 0.8 });
    expect(stockUses('phosphor', farmWithoutShare, 'en').find((u) => u.id === 'run:farm:food_1')).toMatchObject({
      amount: input * batches });
  });

  it('puts the groups in one order, the largest first and the chosen amounts last', () => {
    const value = at({ buildings: [building('smelter', { recipe: 'steel_l' }), building('market', { marketSlots: [null] })],
      tech: unlocked('mine', 'smelter', 'depot', 'residential') })();
    const groups = groupUses(stockUses('ore', value, 'en'));
    expect(groups.map((g) => g.group)).toEqual(
      ['build', 'level', 'make', 'print', 'unlock', 'production', 'feed', 'sell'].filter((id) => groups.some((g) => g.group === id)));
    expect(groups.every((g) => g.uses.length > 0)).toBe(true);
    for (const { uses } of groups) {
      const amounts = uses.map((u) => u.amount ?? -1);
      expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
    }
  });

  it('gives an empty list where nothing takes the good', () => {
    expect(stockUses('uranium', at({ tech: { available: [], maskAllowed: [] } })(), 'en')).toEqual([]);
    expect(groupUses([])).toEqual([]);
  });

  it('names each use in both languages', () => {
    const value = at({ tech: unlocked('smelter'), buildings: [building('smelter', { recipe: 'steel_l' })] })();
    const en = stockUses('ore', value, 'en'), fr = stockUses('ore', value, 'fr');
    expect(fr.map((u) => u.id)).toEqual(en.map((u) => u.id));
    expect(en.find((u) => u.id === 'build:smelter')!.name).toBe('Smelter');
    expect(fr.find((u) => u.id === 'build:smelter')!.name).toBe('Fonderie');
    expect(fr.find((u) => u.id === 'level:smelter:2')!.name).toBe('Fonderie N2');
  });

  it('offers the supplies and the fuel of a craft of the captain that rests here', () => {
    const resting = ship({ status: 'docked', dockedBodyId: 'w' }) as ShipView;
    const value = at({}, { ships: [resting] })();
    expect(ids('water', value)).toContain('provision:' + resting.id);
    expect(stockUses('fuel_cold', value, 'en').find((u) => u.id === 'refuel:' + resting.id)!.amount).toBe(90);
    expect(ids('water', at({}, { ships: [ship({ status: 'transit' })] })()).filter((id) => id.startsWith('provision'))).toEqual([]);
  });

  it('lists the sales of a merchant and the recruit that the census prices', () => {
    const value = at({ buildings: [building('market', { level: 2, marketSlots: [null, null] })], tech: { governingArchetypes: ['mercantile'] } },
      { pods: { prices: { water: 12 }, eligibility: { eligible: true } },
        offers: [{ id: 'o', bodyId: 'w', status: 'open', getResource: 'water', getTons: 7 } as never] })();
    expect(ids('water', value)).toEqual(expect.arrayContaining(['market:offer', 'market:pool', 'offer:o', 'bourse', 'recruit']));
    expect(stockUses('water', value, 'en').find((u) => u.id === 'offer:o')!.amount).toBe(7);
    expect(ids('water', at({}, { pods: { prices: { water: 12 }, eligibility: { eligible: false } } })())).not.toContain('recruit');
  });

  it('every technology has a picture that exists', () => {
    const lost = (Object.keys(TECH_NODES) as TechNodeKey[])
      .filter((node) => !existsSync(PUBLIC + techPicture(node)));
    expect(lost).toEqual([]);
  });

  it('keeps the plans apart from the buildings they describe', () => {
    const paper = Object.values(GEAR).find((def) => def.design)!;
    const value = at({ buildings: [building('spaceport', { level: 3 })], tech: unlocked(...PLAN_DESIGNS) })();
    const plans = stockUses(goods(paper.fabricationCost)[0]!, value, 'en').filter((use) => use.id.startsWith('print:'));
    expect(plans.length).toBeGreaterThan(0);
    expect(new Set(plans.map((use) => use.group))).toEqual(new Set(['print']));
  });
});

it('offers cells for teaching only if a living resident needs a school', () => {
  const counts = shared.emptyResidents();
  counts.forged.actives = 100;
  const uses = () => ids('fuel_cells', at({ buildings: [building('residential')], planet: { peoples: { counts } } })());
  expect(uses()).not.toContain('training');
  counts.human.children = 1;
  expect(uses()).toContain('training');
});
