/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { describe, expect, it } from 'vitest';
import { specimen } from '../../../studies/yard/specimen';
import { BuildingDrives, hasDrive } from './architecture/buildingDrive';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { localIndustry, siteVoices } from '../../audio/locations';
import { hearing, ListeningDesk } from '../../audio/listeningDesk';
import { WorkLens } from './worksite/workLens';
import { monitorMix, sitePickup } from './worksite/microphone';
import { handlingPose } from './architecture/handling';
import { readWorksite, mechanismFor } from './worksite/site';
import { siteActivity } from './siteActivity';

function site(key: 'residential' | 'warehouse' | 'depot', tileIndex = 0) {
  return { ...specimen(key, 'temperate', null, 2, 1).building, key, tileIndex, id: key + tileIndex };
}

const stock = (ore = 20, water = 12, oxygen = 7): PlanetDetail['stock'] =>
  ({ ore: { amount: ore, ratePerDay: 30 }, water: { amount: water, ratePerDay: 0 },
    oxygen: { amount: oxygen, ratePerDay: -2 } });
const article = (count: number, privateFree = 50 - count) =>
  ({ items: [{ itemKey: 'rig', count }], privateFree, capacity: 50, fabricating: [] });

function setup() {
  const b: PlanetBuilding[] = [site('residential'), site('depot', 1), site('warehouse', 2), site('depot', 3)];
  const drives = new BuildingDrives('colony');
  const w = { id: 'colony', population: 50, popCap: 200, buildings: b, tiles: 4, planetEfficiency: 1,
    serverNowMs: 1, stock: stock(), storagePooledT: 1, storageUsedT: 40, storageCapT: 100 };
  drives.observe(w);
  drives.articles(article(3));
  const motor = (i: number) => drives.get(b[i]!.id)!;
  const sample = (i: number, at: number, hold = false, demand = 1) =>
    motor(i).sample(at, demand, hold, b[i]);
  return { drives, w, b, sample, motor };
}

describe('home and stores on the common bearings', () => {
  it('uses the occupancy of the world even without a service team, then its actual integrity once', () => {
    const home = { ...site('residential'), workforce: 0, workforceU: 0 };
    const w = { population: 75, popCap: 300, planetEfficiency: 0, buildings: [home] };
    expect(siteActivity(home, w)).toEqual({ load: .5, use: 'residential' });
    const condition = { revision: 1, hp: 12, maxHp: 24, abandoned: false, repairDueAt: null, repairOre: 2, incidentAt: null };
    expect(siteActivity({ ...home, condition }, w).load).toBe(.25);
    expect(siteActivity(home, { ...w, population: 0 }).load).toBe(0);
    expect(hasDrive(home.key)).toBe(true);
    expect(mechanismFor(home)).not.toBe('civicLift');
    expect(mechanismFor(site('warehouse'))).not.toBe('groundHandler');
  });

  it('keeps neighbouring phases, and never handles an opening balance, forecast, pool swap or reservation', () => {
    const { drives, w, motor, sample } = setup();
    expect(motor(1).phase).not.toBe(motor(3).phase);
    expect(motor(1).store?.levels).toMatchObject({ solid: .2, liquid: .12, gas: .07 });
    expect(motor(2).store?.levels.items).toBe(.06);
    drives.observe({ ...w, serverNowMs: 5, stock: stock(21), storagePooledT: 0 });
    drives.observe({ ...w, serverNowMs: 4, stock: stock(30) });
    drives.articles(article(3, 43));
    drives.articles(article(2, 43));
    for (const i of [1, 2, 3]) {
      sample(i, 0);
      expect(sample(i, 1).activity).toBe(0);
    }
    expect(motor(1).store?.levels.solid).toBe(.21);
  });

  it('shows one finite signed stroke for a confirmed change, independent of the two readers', () => {
    const { drives, w, sample, motor } = setup();
    drives.observe({ ...w, serverNowMs: 2, stock: stock(23), storageUsedT: 43 });
    drives.articles(article(2));
    for (const i of [1, 2, 3]) { sample(i, 0); sample(i, .5); }
    expect(motor(1).store?.call).toEqual({ kind: 'solid', sign: 1 });
    expect(motor(2).store?.call).toEqual({ kind: 'items', sign: -1 });
    expect(motor(3).activity).toBe(0);
    const first = sample(1, 1).seconds;
    expect(sample(1, 1).seconds).toBe(first);
    drives.observe({ ...w, serverNowMs: 3, stock: stock(23), storageUsedT: 43 });
    for (const i of [1, 2]) {
      expect(motor(i).activity).toBe(1);
      for (let t = 2; t < 16; t++) sample(i, t);
      expect(motor(i).activity).toBe(0);
      expect(motor(i).store?.call).toBeUndefined();
    }
  });

  it('keeps stock and independent circuits under a hold while the sound brakes', () => {
    const { drives, w, sample, motor } = setup();
    drives.observe({ ...w, serverNowMs: 2, stock: stock(20, 10), storageUsedT: 38 });
    sample(1, 0);
    expect(sample(1, 1, true).activity).toBe(1);
    expect(motor(1).store?.call).toEqual({ kind: 'liquid', sign: -1 });
    for (let t = 2; t < 17; t++) sample(1, t, true);
    expect(motor(1).seconds).toBe(0);
    expect(motor(1).activity).toBe(0);
    drives.observe({ ...w, serverNowMs: 3, stock: stock(20, 10, 11), storageUsedT: 42 });
    sample(1, 17);
    expect(sample(1, 18).store?.call).toEqual({ kind: 'gas', sign: 1 });
    drives.observe({ ...w, serverNowMs: 4, stock: stock(65, 20, 14), storageUsedT: 100 });
    sample(1, 18);
    expect(sample(1, 18.4).activity).toBeCloseTo(.5);
    expect(sample(1, 19).activity).toBe(0);
  });
});

const sealed = { mode: 'sealed' as const, orderedMs: 1, dueMs: 2, sealedMs: 2,
  calendar: { total: 0, nextMs: null, groups: [] } };
const half = { hp: 10, maxHp: 20, repairDueAt: null, abandoned: false, revision: 1, repairOre: 7, incidentAt: null };

describe('authority of the two owner readings', () => {
  it('retains the last good level but takes a new baseline after a gap, also for the other feed', () => {
    const { drives, motor, sample, w } = setup();
    drives.articles(null);
    expect(motor(2).store?.levels.items).toBe(.06);
    drives.articles(article(4));
    drives.gap();
    drives.observe({ ...w, serverNowMs: 3, stock: stock(42), storageUsedT: 62 });
    drives.articles(article(7));
    for (const i of [1, 2, 3]) {
      sample(i, 0);
      expect(sample(i, 1).activity).toBe(0);
    }
    expect(motor(2).store?.levels.items).toBe(.14);
    drives.observe({ ...w, serverNowMs: 4, stock: stock(NaN) });
    expect(motor(1).store?.levels.solid).toBe(.42);
    drives.articles(article(8));
    sample(2, 1);
    expect(sample(2, 2).activity).toBe(1);
  });

  it('rejects a stale roster before it can delete a motor, and ignores another world', () => {
    const { drives, w, motor } = setup();
    const before = motor(1);
    drives.observe({ ...w, serverNowMs: 3, stock: stock(14), storageUsedT: 34 });
    drives.observe({ ...w, serverNowMs: 2, buildings: [] });
    drives.observe({ ...w, id: 'foreign', serverNowMs: 4, buildings: [] });
    expect(motor(1)).toBe(before);
    expect(motor(1).store?.levels.solid).toBe(.14);
  });

  it.each(['paused', 'stopped', 'storage_full', 'zero posts'])('passes over a %s team before choosing a handler', reason => {
    const { w, drives, b, sample, motor } = setup();
    if (reason === 'zero posts') b[1]!.workforceU = 0;
    else b[1]!.limiting = reason;
    drives.observe({ ...w, serverNowMs: 2, stock: stock(21), storageUsedT: 41 });
    for (const i of [1, 3]) { sample(i, 0); sample(i, 1); }
    expect(motor(1).store!.call).toBeUndefined();
    expect(motor(3).store!.call).toEqual({ kind: 'solid', sign: 1 });
  });

  it('uses the present share of posted workers even when the kind has another team', () => {
    const { w, b } = setup();
    const site = b[2]!;
    const crew = (assigned: number, actives: number, attending: number, standby: number) =>
      siteActivity({ ...site, service: { rate: .8, present: 65, needed: 100, standby, lacks: [] } }, {
        ...w, shift: { assigned, actives, attending } as NonNullable<PlanetDetail['shift']>,
      }).load;
    expect(crew(40, 100, 40, 0)).toBe(0);
    expect(crew(40, 40, 8, 0)).toBeCloseTo(.8);
    expect(crew(40, 20, 0, 5)).toBeCloseTo(.25);
    expect(crew(40, 20, 4, 5)).toBeCloseTo(.25);
    expect(crew(40, 0, 0, 0)).toBe(0);
  });

  it('requires two article readings in the same open shift and visibility', () => {
    const { w, drives, sample, b } = setup();
    const staff = b[2]!.workforce;
    b[2]!.workforce = 0;
    drives.observe({ ...w, serverNowMs: 2 });
    b[2]!.workforce = staff;
    drives.observe({ ...w, serverNowMs: 3 });
    drives.articles(article(6));
    sample(2, 0);
    expect(sample(2, 1).activity).toBe(0);
    drives.observe({ ...w, serverNowMs: 4, buildings: b.map(x => ({ ...x, visibility: 'public' as const })) });
    drives.articles(article(4));
    sample(2, 1);
    expect(sample(2, 2).activity).toBe(0);
    drives.articles(article(7));
    sample(2, 2);
    expect(sample(2, 3).activity).toBe(1);
  });

  it('only treats a matching completed article as corroboration on reserved ground', () => {
    const { drives, sample } = setup();
    const pending = { id: 'ticket', itemKey: 'rig' };
    drives.articles({ ...article(3, 46), fabricating: [pending] });
    sample(2, 0);
    expect(sample(2, 1).activity).toBe(0);
    drives.articles({ ...article(3, 46), fabricating: [{ ...pending, waitingForStorage: true }] });
    drives.articles(article(4, 46));
    sample(2, 1);
    expect(sample(2, 2).store?.call).toEqual({ kind: 'items', sign: 1 });
    drives.articles(article(5, 0));
    sample(2, 2);
    expect(sample(2, 3).activity).toBe(0);
    drives.articles({ ...article(7, 86), capacity: 100 });
    sample(2, 3);
    expect(sample(2, 4).activity).toBe(0);
  });

  it('clears waiting calls on full, empty and sealed stops without replay at reopening', () => {
    const { w, drives, sample, motor } = setup();
    for (const i of [1, 2]) sample(i, 0);
    drives.observe({ ...w, serverNowMs: 2, stock: stock(21), storageUsedT: 41 });
    drives.articles(article(4));
    for (const i of [1, 2]) { sample(i, 0); expect(sample(i, .5).activity).toBe(1); }
    drives.observe({ ...w, serverNowMs: 3, stock: stock(22), storageUsedT: 42 });
    drives.articles(article(5));
    drives.observe({ ...w, serverNowMs: 4, hibernation: sealed });
    for (const i of [1, 2]) {
      sample(i, .5, false, 0);
      expect(sample(i, .9, false, 0).activity).toBeCloseTo(.5);
      expect(sample(i, 1.4, false, 0).activity).toBe(0);
      expect(motor(i).store?.busy).toBe(false);
    }
    drives.observe({ ...w, serverNowMs: 5, stock: stock(0,0,0), storageUsedT: 1 });
    drives.articles(article(0));
    drives.observe({ ...w, serverNowMs: 6, stock: stock(99,0,0), storageUsedT: 100 });
    drives.articles(article(50));
    for (const i of [1, 2]) {
      sample(i, 2);
      expect(sample(i, 3).activity).toBe(0);
    }
    expect(motor(2).store?.levels.items).toBe(1);
    expect(motor(1).store?.levels.solid).toBe(.99);
  });
});

describe('one brake, photograph and loop', () => {
  it.each([1, 3600])('hands a single loop to the close view and gives it back at ×%i', scale => {
    const { w, drives, b, sample, motor } = setup();
    const world = { ...w, serverNowMs: 2, stock: stock(23), storageUsedT: 43, climate: 'temperate' } as PlanetDetail;
    const pins = b.map(() => ({ x: 1, y: 1, top: 0 }));
    const lens = new WorkLens(.92, .9);
    lens.resize(336, 182);
    lens.select('machine');
    drives.observe(world);
    drives.articles(article(4));
    for (const i of [0, 1, 2, 3]) {
      const reading = readWorksite(world, b[i]!, scale, drives);
      const { id, key } = b[i]!;
      const desk = new ListeningDesk(() => {});
      const map = {}, token = {};
      const mic = sitePickup(desk, token);
      try {
        sample(i, 0, false, reading.load);
        const live = sample(i, 1, false, reading.load).seconds;
        const check = (at: number, active: boolean) => {
          const field = localIndustry(world, pins, 2, 2, id, at, scale, k => drives.get(k));
          const source = field.sources.find(s => s.id === id)!;
          const close = monitorMix(reading, lens, at, motor(i));
          expect(source).toMatchObject({ clip: key, power: .88 * motor(i).activity });
          expect(close.points).toHaveLength(1);
          expect(close.points[0]).toMatchObject({ id, clip: key, power: source.power, rate: source.rate });
          const near = (zoom: number) => hearing([source], zoom, new Set(), false).voices[0]?.gain ?? 0;
          expect(hearing(close.points, close.zoom, new Set(), true).voices.map(v => v.id)).toEqual(active ? [id] : []);
          if (active) expect(near(4)).toBeGreaterThan(near(.5));
          else expect(near(4)).toBe(0);
          desk.field(map, field.sources, 4);
          mic.place(reading, lens, at, motor(i));
          expect(desk.hears(token)).toBe(true);
          expect(desk.hears(map)).toBe(false);
        };
        check(1000, i < 3);
        sample(i, 2, true, reading.load);
        expect(motor(i).seconds).toBe(live);
        check(2000, i < 3);
        sample(i, 2, true, 0);
        sample(i, 3, true, 0);
        expect(motor(i).seconds).toBe(live);
        check(3000, false);
        mic.release();
        expect(desk.hears(token)).toBe(false);
        expect(desk.hears(map)).toBe(true);
      } finally { desk.dispose(); }
    }
  });

  it.each(['residential', 'depot', 'warehouse'] as const)('uses the same stop gates for %s on both views', key => {
    const { w } = setup(), b = site(key);
    const load = (change: Partial<PlanetBuilding>, world: Partial<PlanetDetail> = {}) => {
      const reading = { ...w, ...world } as PlanetDetail;
      return readWorksite(reading, { ...b, ...change }, 3600).load;
    };
    expect(load({ condition: half })).toBe(key === 'residential' ? .25 : .5);
    expect(load({ condition: { ...half, hp: 0 } })).toBe(0);
    expect(load({ condition: { ...half, repairDueAt: 123 } })).toBe(0);
    expect(load({ condition: { ...half, abandoned: true } })).toBe(0);
    expect(load({ status: 'retooling' })).toBe(0);
    expect(load({ status: 'constructing', completesAt: '2027-01-03T11:00:00Z' })).toBe(0);
    expect(load({ status: 'demolishing' })).toBe(0);
    expect(load({}, { hibernation: sealed })).toBe(0);
    expect(load({}, { population: 0 })).toBe(0);
    if (key === 'residential') return;
    expect(load({ workforce: 0 })).toBe(0);
    expect(load({ runPct: 0 })).toBe(0);
    expect(load({ service: { rate: .8, present: 68, needed: 50, standby: b.workforce, lacks: ['water'] } })).toBe(0);
    expect(load({ service: { rate: .1, present: 0, needed: 50, standby: 0, lacks: [] } })).toBe(0);
  });

  it('holds a common pose when a second camera arrives during a hold, with live lamps and voices', () => {
    const { w, drives, sample, b, motor } = setup();
    const at = { x: .2, y: .1, selected: true };
    const voice = (i: number) => siteVoices(b[i]!, true, 1, false, at, at, 1, 3600, motor(i)).sources[0]!;
    expect(voice(1).power).toBe(0);
    drives.observe({ ...w, serverNowMs: 2, stock: stock(28), storageUsedT: 48 });
    drives.articles(article(2));
    for (const i of [0, 1, 2]) {
      sample(i, 0, false, .5);
      const frame = sample(i, 1, false, .5), pose = handlingPose(frame);
      expect(voice(i)).toMatchObject({ clip: b[i]!.key, power: .44 });
      for (let t = 2; t < 14; t++) {
        const second = sample(i, t, true, .5);
        expect(handlingPose(second)).toEqual(pose);
        expect(voice(i).power).toBe(.44);
      }
      for (let t = 14; t < 25; t++) sample(i, t, true, .5);
      expect(handlingPose(motor(i))).toEqual(pose);
      expect(voice(i).power).toBe(i ? 0 : .44);
      sample(i, 25, false, 0);
      expect(sample(i, 26, false, 0).activity).toBe(0);
      expect(voice(i).power).toBe(0);
    }
  });
});

describe('the end of a stroke belongs to the same bearing', () => {
  function run(hz: number, paired: boolean, waiting: boolean, slow = false) {
    const { drives, w, sample, motor } = setup();
    drives.observe({ ...w, serverNowMs: 2, stock: stock(21), storageUsedT: 41 });
    let demand = 1;
    const pass = (at: number) => {
      sample(1, at, false, demand);
      if (paired) sample(1, at, false, demand);
    };
    const snapshots = [];
    let t = 0;
    for (const end of [6, 10, 10.6, 11.6, 14]) {
      for (let i = 0; t + i / hz < end; i++) pass(t + i / hz);
      t = end;
      if (waiting && end === 6) {
        drives.observe({ ...w, serverNowMs: 3, stock: stock(21, 14), storageUsedT: 43 });
        drives.observe({ ...w, serverNowMs: 4, stock: stock(21, 14, 6), storageUsedT: 42 });
      }
      if (slow && end === 10) demand = .4;
      pass(t);
      const m = motor(1);
      snapshots.push({ speed: m.activity, position: m.store?.elapsed, call: m.store?.call?.kind, distance: m.seconds });
    }
    return snapshots;
  }

  it.each([false, true])('brakes at the actual end across rates and camera counts, changing load %s', slow => {
    const expected = run(120, true, false, slow);
    for (const hz of [1, 7, 24, 35, 60]) for (const paired of [false, true]) {
      const current = run(hz, paired, false, slow);
      expect(current[2]!.speed).toBeCloseTo(expected[2]!.speed, 9);
      expect(current[4]!.distance).toBeCloseTo(expected[4]!.distance, 9);
      expect(current[4]!.speed).toBe(0);
    }
    if (!slow) expect(expected[4]!.distance).toBeCloseTo(10.4, 9);
  });

  it('passes the remainder of a frame to the last waiting order, even while the load changes', () => {
    for (const slow of [false, true]) {
      const expected = run(120, true, true, slow);
      for (const hz of [1, 7, 24, 35, 60]) {
        const current = run(hz, false, true, slow);
        expect(current[2]!.call).toBe('gas');
        expect(current[2]!.position).toBeCloseTo(expected[2]!.position!, 9);
        expect(current[4]!.distance).toBeCloseTo(expected[4]!.distance, 9);
      }
    }
  });

  it('starts on receipt, with no hidden time charged to a new load or an interrupted stroke', () => {
    const { drives, w, sample, motor } = setup();
    sample(1, 1);
    drives.observe({ ...w, serverNowMs: 2, stock: stock(21), storageUsedT: 41 });
    sample(1, 3);
    const drum = motor(1).store!;
    expect(drum.elapsed).toBe(0);
    sample(1, 4);
    const before = drum.elapsed;
    drives.suspend();
    sample(1, 5);
    sample(1, 500);
    expect(drum.elapsed).toBe(before);
    for (let t = 501; t <= 510; t++) sample(1, t);
    expect(drum.call).toBeUndefined();
    drives.observe({ ...w, serverNowMs: 3, stock: stock(21, 10), storageUsedT: 39 });
    sample(1, 510.2);
    expect(drum.elapsed).toBe(0);
    expect(drum.call?.kind).toBe('liquid');
  });
});
