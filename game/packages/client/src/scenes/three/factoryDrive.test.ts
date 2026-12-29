/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { BUILDINGS } from '@atg/shared';
import type { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { BuildingDrives } from './architecture/buildingDrive';
import { machineMotion } from './architecture/motionPlan';
import { shopStop, workshopJob } from './architecture/workshopJob';
import type { Factory } from './colonyModels';
import { factoryPlant, factoryRecipes } from './factoryCases';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';
import { siteActivity } from './siteActivity';
import { readWorksite } from './worksite/site';

const condition = { revision: 1, hp: 6, maxHp: 12, abandoned: false, repairDueAt: null, repairOre: 4, incidentAt: 0 };
const order = (kind: string, patch = {}) => ({ id: 'o', status: 'running', hostId: 'training-workshop', kind, ...patch });
const colony = (b: PlanetBuilding, patch: object = {}) => ({
  id: 'W', population: 900, planetEfficiency: 1, popCap: 1000, tiles: 1, climate: 'temperate', serverNowMs: 1000, buildings: [b],
  machining: b.key === 'workshop' ? [order('ship')] : [], ...patch,
}) as unknown as PlanetDetail;
const makers = (Object.keys(factoryRecipes) as Factory[]).filter(k => k !== 'workshop');

describe.each(makers)('the drive of the %s', key => {
  const full = BUILDINGS[key].batchesPerDayByLevel![1]!;
  const plant = { ...factoryPlant(key, factoryRecipes[key][0]!, 2), effBatchesPerDay: full };
  const load = (patch: Partial<PlanetBuilding> = {}, world: object = {}) => {
    const b = { ...plant, ...patch }, seen = readWorksite(colony(b, world), b, 1).load;
    expect(siteActivity(b, colony(b, world)).load).toBe(seen);
    return seen;
  };
  it('turns at the rate that is really delivered, whole under damage', () => {
    expect(load()).toBe(1);
    expect(load({ effBatchesPerDay: full / 4 })).toBe(.5);
    expect(load({ condition })).toBe(1);
    expect(load({ condition: { ...condition, hp: 0 } })).toBe(0);
  });
  it.each([
    ['no crew', { limiting: 'no_team', workforce: 0, workforceU: 0, effBatchesPerDay: 0 }, {}],
    ['no input', { limiting: 'input:ore', effBatchesPerDay: 0 }, {}], ['a full store', { limiting: 'storage_full' }, {}],
    ['a pause', { runPct: 0 }, {}], ['a repair', { condition: { ...condition, repairDueAt: 0 } }, {}],
    ['a ruin', { condition: { ...condition, abandoned: true } }, {}],
    ['works', { status: 'constructing', completesAt: null }, {}], ['a new recipe', { status: 'retooling' }, {}],
    ['an empty world', {}, { population: 0 }], ['a sealed world', {}, { hibernation: { mode: 'sealed', sealedMs: 1 } }],
  ] as [string, Partial<PlanetBuilding>, object][])('stands still with %s', (_, patch, world) => {
    expect(load(patch, world)).toBe(0);
  });
  if (key === 'crystal_extractor') it('stands still over a dry deposit', () => expect(load({ limiting: 'deposit_dry' })).toBe(0));
});

describe('the fixture of the workshop', () => {
  const shop = factoryPlant('workshop', null, 3), id = shop.id;
  const forged = (patch = {}) => ({ peoples: { workshop: { capacity: 4, order: 0, overhauls: 0, hold: null, ...patch } } }) as object;
  it('holds the part of the first running order, then the standing work on the Forged', () => {
    const jobs = (patch: object) => workshopJob(id, colony(shop, patch));
    for (const [kind, job] of [['ship', 'hull'], ['item', 'item'], ['vehicle', 'vehicle']] as const) {
      expect(jobs({ machining: [order(kind, { status: 'done' }), order(kind, { hostId: 'other' }), order(kind)] })).toBe(kind === 'ship' ? 'hull' : job);
      expect(jobs({ machining: [order(kind, { hostId: 'other', factoryId: id })] })).toBe(job);
    }
    expect(jobs({ machining: [], ...forged({ order: 3 }) })).toBe('frame');
    expect(jobs({ machining: [], ...forged({ overhauls: 1, hold: 'steel_l' }) })).toBe('frame');
    expect(jobs({ machining: [order('item')], ...forged({ order: 3 }) })).toBe('item');
    // Forged taken apart are work on the fixture too.
    const recycle = (worn: number, inService: number) => forged({ recycle: { order: 4, today: { worn, inService }, posts: 0 } });
    expect(jobs({ machining: [], ...recycle(2, 0) })).toBe('frame');
    expect(jobs({ machining: [], ...recycle(0, 1) })).toBe('frame');
    expect(jobs({ machining: [], ...recycle(0, 0) })).toBe(null);
  });
  it('is empty, still and dark without an order, and says what it waits for', () => {
    const states: [object, string][] = [[{ machining: [] }, 'order'], [{ machining: [order('ship', { status: 'done' })] }, 'order'],
      [{ machining: [], ...forged({ order: 2, hold: 'steel_l' }) }, 'steel_l'], [{ machining: [], ...forged({ order: 2, hold: 'room' }) }, 'room'],
      [{ machining: [], ...forged({ capacity: 0, order: 2, hold: 'workshop' }) }, 'workshop']];
    for (const [patch, stop] of states) {
      const world = colony(shop, patch), site = readWorksite(world, shop, 1);
      expect(site.load).toBe(0);
      expect(shopStop(id, world)).toBe(stop);
      expect(site.idle).toBe(stop);
    }
    const busy = readWorksite(colony(shop), shop, 1);
    expect([busy.load, busy.idle]).toEqual([1, null]);
    expect(readWorksite(colony({ ...shop, workforce: 0, workforceU: 0 }), { ...shop, workforce: 0, workforceU: 0 }, 1).load).toBe(0);
    expect(readWorksite(colony({ ...shop, runPct: 0 }), { ...shop, runPct: 0 }, 1).load).toBe(0);
  });
  it('shows one part at a time, the same on the map and in the machinery', async () => {
    const plot = placed(shop), actor = await machine(shop), base = actor.group.children[0] as Group;
    const drives = new BuildingDrives('W'), shown = (model: typeof plot, prefix: string) => partsOf(model).filter(p => {
      if (!p.mobile || !p.name.startsWith(prefix)) return false;
      const xyz = p.geometry.getAttribute('position').array.subarray(3 * p.first, 3 * (p.first + p.count));
      return Math.max(...xyz.filter((_, i) => i % 3 === 0)) - Math.min(...xyz.filter((_, i) => i % 3 === 0)) > 1e-4;
    }).map(p => p.name.slice(prefix.length));
    try {
      drives.reconcile([shop], 1);
      let now = 0;
      for (const [machining, job] of [[[order('ship')], 'hull'], [[order('item')], 'item'], [[order('vehicle')], 'vehicle'], [[], null]] as const) {
        drives.observe(colony(shop, { machining, serverNowMs: 2000 + now * 1000 }) as never);
        const motor = drives.get(id)!;
        for (let i = 0; i < 4; i++) motor.sample(now += .5, Number(!!job), false, shop);
        for (const model of [plot, base]) machineMotion(model)!(motor, 0, false);
        expect(motor.job).toBe(job);
        expect(new Set(shown(plot, 'order-'))).toEqual(new Set(job ? [job] : []));
        expect(new Set(shown(base, 'piece/'))).toEqual(new Set(job ? [job] : []));
      }
    } finally { actor.dispose(); }
  });
});
