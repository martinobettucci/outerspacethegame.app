/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 */
import { describe, expect, it } from 'vitest';
import { ALL_BUILDING_KEYS, BUILDING_HP_BY_LEVEL, BUILDINGS } from './buildings.js';
import { spaceportDocks } from './docks.js';
import { EFFICIENCY_MU, efficiency } from './formulas.js';
import { GEAR } from './items.js';
import { telescopeRangePc } from './radar.js';
import { crewNeeded } from './serviceCrew.js';
import { depotStorageT } from './structures.js';
import { BUILDING_LEVELS, levelChanges, levelLines, type LevelContext } from './levels.js';

const world: LevelContext = { population: 2_000, tiles: 6, otherDistrictLevels: 0 };
const row = (key: Parameters<typeof levelChanges>[0], from: 1 | 2, id: string, context = world) =>
  levelChanges(key, from, context).rows.find((line) => line.id === id);

describe('levelChanges', () => {
  it('reads both level changes of every building and lists only what changes', () => {
    expect(ALL_BUILDING_KEYS).toHaveLength(32);
    for (const key of ALL_BUILDING_KEYS) {
      for (const from of [1, 2] as const) {
        const reading = levelChanges(key, from, world);
        expect(reading.rows.length, `${key} ${from}`).toBeGreaterThan(0);
        for (const line of reading.rows) expect(line.from, `${key} ${from} ${line.id}`).not.toEqual(line.to);
        expect(row(key, from, 'armour')).toEqual({
          id: 'armour',
          from: { kind: 'count', n: BUILDING_HP_BY_LEVEL[from - 1] },
          to: { kind: 'count', n: BUILDING_HP_BY_LEVEL[from] },
        });
        expect(new Set(reading.rows.map((line) => line.id)).size).toBe(reading.rows.length);
      }
    }
  });

  it('gives an industry its batches from the catalogue and says that it needs more staff', () => {
    for (const key of ALL_BUILDING_KEYS.filter((k) => BUILDINGS[k].batchesPerDayByLevel)) {
      for (const from of [1, 2] as const) {
        const batches = BUILDINGS[key].batchesPerDayByLevel!;
        expect(row(key, from, 'batches')?.to).toEqual({ kind: 'count', n: batches[from] });
        expect(row(key, from, 'crew')?.to).toEqual({ kind: 'count', n: crewNeeded(key, (from + 1) as 2 | 3, 2_000) });
        expect(levelChanges(key, from, world).needsStaff).toBe(true);
      }
    }
  });

  it('shows what the chosen recipe takes and gives in a day at the recommended staff', () => {
    const made = row('smelter', 1, 'made', { ...world, recipe: 'steel_l' });
    const used = row('smelter', 1, 'used', { ...world, recipe: 'steel_l' });
    expect(efficiency(EFFICIENCY_MU)).toBe(1);
    expect(made?.to).toEqual({ kind: 'flows', flows: { steel_l: 20 } });
    expect(used?.to).toEqual({ kind: 'flows', flows: { ore: 40, carbon: 20 } });
    expect(row('mine', 2, 'made', { ...world, recipe: 'extract:ore' })?.to)
      .toEqual({ kind: 'flows', flows: { ore: 40 } });
  });

  /** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.142/14.150 */
  it('says that a farm gains a place for a food, and shares its day between those at work', () => {
    expect(row('farm', 1, 'foods')).toEqual({ id: 'foods', from: { kind: 'count', n: 1 }, to: { kind: 'count', n: 2 } });
    expect(row('farm', 2, 'foods')?.to).toEqual({ kind: 'count', n: 3 });
    expect(row('smelter', 1, 'foods')).toBeUndefined();
    const farm = (on: boolean): LevelContext => ({ ...world, recipe: 'food_1',
      lines: [{ recipe: 'food_1', on: true }, { recipe: 'food_3', on }] });
    expect(row('farm', 2, 'made', farm(true))?.to).toEqual({ kind: 'flows', flows: { food_1: 20, food_3: 20 } });
    expect(row('farm', 2, 'used', farm(true))?.to).toEqual({ kind: 'flows', flows: { carbon: 40, water: 40, phosphor: 20, silicon: 20 } });
    // A stopped food gives its share to the other.
    expect(row('farm', 2, 'made', farm(false))?.to).toEqual({ kind: 'flows', flows: { food_1: 40 } });
  });

  it('gives a service the recommended crew and the reading of its own rule', () => {
    expect(row('telescope', 1, 'crew')?.to).toEqual({ kind: 'count', n: crewNeeded('telescope', 2, 2_000) });
    expect(row('telescope', 1, 'range')).toEqual({
      id: 'range',
      from: { kind: 'pc', n: telescopeRangePc(1) },
      to: { kind: 'pc', n: telescopeRangePc(2) },
    });
    expect(row('depot', 2, 'storage')?.to).toEqual({ kind: 'tonnes', t: 600 });
    expect(row('spaceport', 1, 'docks')?.to).toEqual({ kind: 'docks', ...spaceportDocks(2) });
    expect(row('warehouse', 1, 'places')?.to).toEqual({ kind: 'rooms', s: 12, m: 8, l: 4, items: 100 });
    expect(row('clinic', 1, 'epidemic')?.to).toEqual({ kind: 'percent', p: 20 });
    expect(row('research_center', 2, 'discount')?.to).toEqual({ kind: 'percent', p: 30 });
    expect(row('military_district', 1, 'garrison')?.to).toEqual({ kind: 'count', n: 24 });
    expect(row('casino', 1, 'houseFee')?.from).toEqual({ kind: 'percent', p: 5 });
    expect(row('stargate_yard', 1, 'lines')?.to).toEqual({ kind: 'count', n: 2 });
  });

  it('names the accessories that the new level of a maker allows', () => {
    for (const key of ['workshop', 'lab'] as const) {
      for (const from of [1, 2] as const) {
        const items = Object.values(GEAR)
          .filter((def) => !def.design && def.fabricator === key && (def.fabricatorMinLevel ?? 1) === from + 1)
          .map((def) => def.key);
        const gain = levelChanges(key, from, world).gains.find((g) => g.id === 'makes');
        expect(gain?.id === 'makes' ? gain.items : []).toEqual(items);
      }
    }
  });

  /** @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 */
  it('gives the quota of the probe pad at the present level and at the next one', () => {
    for (const [from, now, next] of [[1, 5, 10], [2, 10, 15]] as const)
      expect(row('probe_pad', from, 'probeStarts')).toEqual({
        id: 'probeStarts', from: { kind: 'count', n: now }, to: { kind: 'count', n: next },
      });
    expect(levelLines('probe_pad', world).find((line) => line.id === 'probeStarts')?.values[0]).toEqual({ kind: 'count', n: 5 });
  });

  it('names the abilities that only one level opens', () => {
    const gains = (key: Parameters<typeof levelChanges>[0], from: 1 | 2) =>
      levelChanges(key, from, world).gains.map((g) => g.id);
    expect(gains('mine', 2)).toContain('machiningLine');
    expect(gains('mine', 1)).not.toContain('machiningLine');
    expect(gains('market', 1)).toEqual(expect.arrayContaining(['pools', 'auctions']));
    expect(gains('shipyard', 1)).toContain('bulkM');
    expect(gains('shipyard', 2)).toContain('hullL');
    expect(gains('probe_pad', 1)).toContain('probeSight');
    expect(gains('probe_pad', 2)).toContain('probeTanker');
    expect(gains('telescope', 2)).toContain('scanReports');
    expect(gains('diplomatic_district', 2)).toContain('sanctuary');
    expect(gains('telescope', 1)).toContain('readingDeeper');
    expect(gains('telescope', 1)).toContain('weather');
    expect(gains('telescope', 2)).not.toContain('weather');
  });
});

describe('levelLines', () => {
  it('keeps the ordinary mine table out of the one-level separator', () => {
    expect(levelLines('mine', { ...world, recipe: 'generic_mine' })).toEqual([]);
    expect(levelLines('mine', { ...world, recipe: 'extract:ore' }).some(row => row.id === 'crew')).toBe(true);
  });
  const line = (key: Parameters<typeof levelLines>[0], id: string, context?: LevelContext) =>
    levelLines(key, context).find((each) => each.id === id)?.values;
  const producing: LevelContext = { ...world, recipe: 'steel_l' };

  it('agrees with both level reviews for every building, with or without a recipe', () => {
    expect(BUILDING_LEVELS).toEqual([1, 2, 3]);
    for (const key of ALL_BUILDING_KEYS) {
      for (const context of [world, producing]) {
        const table = levelLines(key, context);
        expect(new Set(table.map((each) => each.id)).size).toBe(table.length);
        for (const from of [1, 2] as const) {
          const reading = levelChanges(key, from, context).rows;
          for (const each of table) {
            const [before, after] = [each.values[from - 1], each.values[from]];
            const change = reading.find((row) => row.id === each.id);
            if (JSON.stringify(before) === JSON.stringify(after)) expect(change, `${key} ${each.id}`).toBeUndefined();
            else expect([change?.from, change?.to], `${key} ${each.id}`).toEqual([before ?? { kind: 'count', n: 0 }, after]);
          }
          for (const row of reading) expect(table.map((each) => each.id)).toContain(row.id);
        }
      }
    }
  });

  it('takes its figures from the rules at the three levels', () => {
    for (const key of ALL_BUILDING_KEYS)
      expect(line(key, 'armour', world)).toEqual(BUILDING_HP_BY_LEVEL.map((n) => ({ kind: 'count', n })));
    for (const key of ALL_BUILDING_KEYS.filter((k) => BUILDINGS[k].batchesPerDayByLevel))
      expect(line(key, 'batches', world)).toEqual(BUILDINGS[key].batchesPerDayByLevel!.map((n) => ({ kind: 'count', n })));
    expect(line('telescope', 'range', world)).toEqual(BUILDING_LEVELS.map((n) => ({ kind: 'pc', n: telescopeRangePc(n) })));
    expect(line('depot', 'storage', world)).toEqual(BUILDING_LEVELS.map((n) => ({ kind: 'tonnes', t: depotStorageT(n) })));
    expect(line('spaceport', 'docks', world)).toEqual(BUILDING_LEVELS.map((n) => ({ kind: 'docks', ...spaceportDocks(n) })));
    expect(line('telescope', 'crew', world)).toEqual(
      BUILDING_LEVELS.map((n) => ({ kind: 'count', n: crewNeeded('telescope', n, world.population) })));
  });

  it('writes the goods made a day instead of the batches', () => {
    expect(line('smelter', 'batches', producing)).toBeUndefined();
    expect(line('smelter', 'made', producing)?.[0]).toEqual({ kind: 'flows', flows: { steel_l: 10 } });
  });

  it('leaves out the crew and the garrison where no world is read', () => {
    expect(line('military_district', 'crew')).toBeUndefined();
    expect(line('military_district', 'garrison')).toBeUndefined();
    expect(line('mine', 'crew')).toBeUndefined();
    expect(line('mine', 'batches')).toHaveLength(3);
  });
});
