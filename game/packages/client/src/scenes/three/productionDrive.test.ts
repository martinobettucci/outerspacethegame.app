/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { describe, expect, it } from 'vitest';
import { BASIC_RESOURCES, GENERIC_MINE, type FoodId } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { localIndustry } from '../../audio/locations';
import { hearing } from '../../audio/listeningDesk';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { siteActivity } from './siteActivity';
import { houseSignature, readWorksite, siteSignature } from './worksite/site';
import { monitorMix } from './worksite/microphone';
import { WorkLens } from './worksite/workLens';

const condition = { revision: 1, hp: 4, maxHp: 8, incidentAt: null, abandoned: false, repairDueAt: null, repairOre: 2 };
const crop = (recipe: FoodId, rate: number) => ({
  recipe, effBatchesPerDay: rate, on: true, startedAt: null, readyAt: null, limiting: 'ok',
});
const farm = { ...specimen('farm', 'hot', 'food_1', 3, 1).building, effBatchesPerDay: 40,
  lines: [crop('food_1', 10), crop('food_2', 30), crop('food_3', 0)] };
const pit = { ...specimen('mine', 'hot', 'extract:ore', 3, 1).building, effBatchesPerDay: 40 };
const well = { ...pit, recipe: 'extract:oxygen' };
const separator = { ...pit, recipe: GENERIC_MINE.recipe, workforce: 175, workforceOptimal: 250, workforceU: .7, effBatchesPerDay: GENERIC_MINE.totalPerDay };
const world = { id: 'W', buildings: [farm], tiles: 1, population: 1200, climate: 'hot' } as PlanetDetail;

describe.each([pit, well, separator, farm])('Production at $recipe', site => {
  const reading = (patch: Partial<PlanetBuilding> = {}, p: Partial<PlanetDetail> = {}) => {
    const b = { ...site, ...patch }, planet = { ...world, ...p };
    const load = readWorksite(planet, b, 3600).load;
    if (b.status === 'active') expect(siteActivity(b, planet).load).toBe(load);
    return load;
  };
  it('uses the actual rate, excludes other jobs and never slows with damage alone', () => {
    expect(reading()).toBe(1);
    // The output of a damaged site is whole until it is destroyed: what moves shows that output.
    expect(reading({ condition })).toBe(1);
    expect(reading({ condition, effBatchesPerDay: site.effBatchesPerDay / 4 })).toBe(.5);
    for (const patch of [{ runPct: 0 }, { limiting: 'paused' }, { limiting: 'storage_full' },
      { effBatchesPerDay: 0 }, { effBatchesPerDay: null }, { effBatchesPerDay: NaN },
      { condition: { ...condition, hp: 0 } }, { condition: { ...condition, repairDueAt: 0 } },
      { condition: { ...condition, abandoned: true } }])
      expect(reading(patch, { machining: [{ status: 'running', hostId: site.id }] } as PlanetDetail)).toBe(0);
    for (const status of ['retooling', 'constructing', 'demolishing'] as const)
      expect(reading({ status, completesAt: new Date(5000).toISOString() })).toBe(0);
    expect(reading({}, { population: 0 })).toBe(0);
    expect(reading({}, { hibernation: { mode: 'sealed', sealedMs: 200 } } as PlanetDetail)).toBe(0);
    // Both an empty roster and a reserved post without hands carry the settled reason.
    for (const workforce of [0, site.workforce]) {
      const readingAtRest = { workforce, workforceU: 0, limiting: 'no_team', effBatchesPerDay: 0 };
      expect(reading(readingAtRest)).toBe(0);
      expect(reading({ ...readingAtRest, effBatchesPerDay: site.effBatchesPerDay })).toBe(0);
    }
    if (site === pit || site === well) expect(reading({ limiting: 'deposit_dry' })).toBe(0);
  });
  it('fits a new machine only for a new plan', () => {
    const a = readWorksite(world, site, 1);
    const b = { ...a, load: 0, building: { ...site, runPct: 0,
      lines: site.lines?.map(l => ({ ...l, on: false })) } };
    expect(siteSignature(a)).toEqual(siteSignature(b));
    expect(houseSignature(a, 0)).toEqual(houseSignature(b, 0));
    if (site !== separator) expect(siteSignature(a)).not.toEqual(siteSignature({ ...a, building: { ...site, level: 2 } }));
  });
});

it('stays off when every food is refitting or stopped, regardless of an older total', () => {
  const lines = [{ ...crop('food_1', 20), on: false },
    { ...crop('food_2', 20), readyAt: '2027-01-01' }, crop('food_3', 0)];
  expect(siteActivity({ ...farm, lines }, world).load).toBe(0);
  expect(siteActivity({ ...farm, limiting: 'input:silicon' }, world).load).toBe(1);
});

it.each([1, 3600])('holds the braked food and its own voice beside a live line at ×%i', scale => {
  const clocks = new BuildingDrives(world.id);
  clocks.reconcile([farm], 1);
  const lens = new WorkLens(.65, .56);
  lens.select('machine');
  lens.resize(900, 600);
  const motor = clocks.get(farm.id)!;
  const step = (b: PlanetBuilding, time: number, hold = false) => {
    const planet = { ...world, buildings: [b] }, site = readWorksite(planet, b, scale, clocks);
    const frame = motor.sample(time, site.load, hold, b);
    const map = localIndustry(planet, [{ x: 1, y: 1, top: 0 }], 2, 2, b.id, 1000, scale, () => frame);
    const inspection = monitorMix(site, lens, 1000, frame).points;
    const beds = inspection.filter(p => p.clip === 'farm');
    expect(map.sources.map(s => [s.id, s.power, s.rate])).toEqual(beds.map(s => [s.id, s.power, s.rate]));
    const audible = hearing(inspection, 4, new Set(), true).voices.filter(v => v.clip === 'farm').map(v => v.id).sort();
    for (const line of b.lines!) {
      const runs = frame.lines![line.recipe]!.activity > 0;
      expect(inspection.some(p => p.id.startsWith(b.id + '.' + line.recipe + '.'))).toBe(runs);
    }
    return { audible, frame, powers: beds.map(s => s.power) };
  };
  step(farm, 0);
  const full = step(farm, 1);
  const food = full.frame.lines!;
  expect(food.food_1!.activity).toBe(.5);
  expect(food.food_2!.activity).toBeCloseTo(Math.sqrt(.75));
  expect(food.food_3!.seconds).toBe(0);
  expect(full.powers.reduce((x, n) => x + n*n, 0)).toBeCloseTo(.88 ** 2);
  expect(full.audible).toEqual([farm.id + '.food_1', farm.id + '.food_2']);
  const before = food.food_1!.seconds;
  // Same total. The listener must still see both fades.
  const next = { ...farm, lines: [{ ...crop('food_1', 0), on: false }, crop('food_2', 30), crop('food_3', 10)] };
  step(next, 1);
  expect(motor.changing).toBe(true);
  expect(step(next, 1.4).powers[0]).toBeCloseTo(.22);
  const switched = step(next, 2);
  expect(switched.audible).toEqual([farm.id + '.food_2', farm.id + '.food_3']);
  expect(food.food_1!.seconds).toBeCloseTo(before + .2);
  const braked = food.food_1!.seconds, running = food.food_2!.seconds;
  step(next, 3);
  expect(food.food_1!.seconds).toBe(braked);
  expect(food.food_2!.seconds).toBeGreaterThan(running);
  const held = food.food_2!.seconds;
  // The missing shift stops every food in the same reading, even while held.
  const empty = { ...next, workforce: 0, workforceU: 0, limiting: 'no_team', effBatchesPerDay: 0,
    lines: next.lines.map(line => ({ ...line, effBatchesPerDay: 0, limiting: 'no_team' })) };
  step(empty, 3, true);
  expect(step(empty, 4, true).audible).toEqual([]);
  expect(step(farm, 4, true).audible).toEqual([]);
  expect(step(farm, 5, true).audible).toEqual(full.audible);
  expect(food.food_2!.seconds).toBe(held);
  expect(food.food_1!.seconds).toBe(braked);
  clocks.suspend();
  step(farm, 900);
  expect(food.food_2!.seconds).toBe(held);
});

it('staggered lots retain their phase and do not advance twice across cameras', () => {
  for (const b of [pit, farm]) {
    const grid = Array.from({ length: 9 }, (_, tileIndex) => ({ ...b, id: 'm' + tileIndex, tileIndex }));
    const clocks = new BuildingDrives('colony');
    clocks.reconcile(grid, 9);
    const centre = clocks.get('m4')!;
    for (const n of grid) if (n.tileIndex !== 4)
      expect(clocks.get(n.id)!.phase).not.toBe(centre.phase);
    centre.sample(0, 1, false, b);
    centre.sample(1, 1, false, b);
    const time = centre.lines?.food_2?.seconds ?? centre.seconds;
    centre.sample(1, 1, false, b);
    expect(centre.lines?.food_2?.seconds ?? centre.seconds).toBe(time);
    for (const mineral of BASIC_RESOURCES) {
      clocks.reconcile(grid.map(p => ({ ...p, level: 2, recipe: b.key === 'mine' ? 'extract:' + mineral : b.recipe })), 9);
      expect(clocks.get('m4')).toBe(centre);
    }
  }
});

it('does not light a smelter for a paid order when no hands work its recipe', () => {
  const building = { ...specimen('smelter', 'hot', 'steel_l', 1, 1).building,
    limiting: 'no_team', workforceU: 0, effBatchesPerDay: 0 };
  const planet = { ...world, buildings: [building], machining: [{ status: 'running', hostId: building.id }] } as PlanetDetail;
  expect(siteActivity(building, planet)).toEqual({ use: 'industry', load: 0 });
  expect(readWorksite(planet, building, 1).load).toBe(0);
  expect(siteActivity({ ...building, limiting: 'understaffed', workforceU: .01, effBatchesPerDay: .1 }, planet).load)
    .toBeGreaterThan(0);
});

/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 */
it('keeps the building busy for an accessory, and its paused or starved line at its own pace', () => {
  const lab = { ...specimen('lab', 'hot', 'med_1', 1, 1).building, recipe: 'med_1' };
  const read = (patch: Partial<PlanetBuilding>, busy = true) => {
    const b = { ...lab, ...patch } as PlanetBuilding;
    return readWorksite({ ...world, buildings: [b], machining: busy ? [{ status: 'running', hostId: b.id }] : [] } as unknown as PlanetDetail, b, 1);
  };
  expect(read({ runPct: 0, effBatchesPerDay: 0 })).toMatchObject({ load: 1, line: 0 });
  expect(read({ runPct: 100, effBatchesPerDay: 0, limiting: 'input:water' })).toMatchObject({ load: 1, line: 0 });
  const free = read({ runPct: 100, effBatchesPerDay: .5 }, false);
  expect(free.line).toBeUndefined();
  expect(free.load).toBeGreaterThan(0);
  expect(read({ runPct: 100, effBatchesPerDay: .5 }).line).toBe(free.load);
});
