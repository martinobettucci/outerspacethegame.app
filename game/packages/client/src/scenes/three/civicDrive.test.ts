/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { HABITAT } from '@atg/shared';
import { expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { civicAt } from './architecture/civicWork';
import { assembly, civicCases, civicPlant, civicWorld, date } from './civicCases';
import { siteActivity } from './siteActivity';
import { readWorksite } from './worksite/site';
import { instant } from './yardCases';

function read(b: PlanetBuilding, w = civicWorld(b)) {
  const { load, civic } = siteActivity(b, w);
  const inside = readWorksite(w, b, 1);
  expect(inside.load).toBe(load);
  expect(inside.civic?.stop).toBe(civic?.stop);
  expect(civic?.load).toBe(load);
  return civic!;
}

it.each(civicCases)('shares one bearing and cuts without coasting · $key L$level', ({ key, level }) => {
  const b = civicPlant(key, level), w = civicWorld(b), drives = new BuildingDrives(w.id);
  const live = read(b, w);
  expect(live.load).toBe(1);
  const off = read({ ...b, workforce: 0 }, key === 'artificial_land' ?
    { ...w, land: { ...w.land!, powered: false } } : w);
  expect(off).toMatchObject({ load: 0, stop: key === 'artificial_land' ? 'power' : 'crew' });
  drives.reconcile([b, { ...b, id: 'next', tileIndex: 1 }], 2);
  const motor = drives.get(b.id)!;
  expect(motor.phase).not.toBe(drives.get('next')!.phase);
  const sample = (t: number, s = live, hold = false) => motor.sample(t, s.load, hold, b, undefined, undefined, s);
  sample(0);
  expect(sample(.7).seconds).toBeCloseTo(.7);
  expect(sample(.7).seconds).toBeCloseTo(.7);
  expect(sample(.9, off)).toMatchObject({ seconds: .7, activity: 0, pressure: 0 });
  expect(sample(1.3, off).seconds).toBeCloseTo(.7);
  expect(sample(2, live, true)).toMatchObject({ seconds: .7, activity: 1 });
  expect(sample(2.4, off, true)).toMatchObject({ seconds: .7, activity: 0 });
  expect(sample(99).seconds).toBeCloseTo(.7);
  expect(sample(99.1).seconds).toBeCloseTo(.8);
  const health = { hp: 40, maxHp: 100 } as NonNullable<PlanetBuilding['condition']>;
  expect(read({ ...b, condition: health }).load).toBeCloseTo(.4);
  for (const patch of [{ hp: 0 }, { repairDueAt: instant + 100 }, { abandoned: true }])
    expect(read({ ...b, condition: { ...health, ...patch } }).load).toBe(0);
  expect(read(b, { ...w, hibernation: { mode: 'sealed', sealedMs: instant } } as PlanetDetail).load).toBe(0);
  if (key === 'artificial_land') return;
  for (const staff of [{ workforceU: 0 }, { limiting: 'no_team' }, { workforce: 0 }])
    expect(read({ ...b, ...staff }).stop).toBe('crew');
  expect(read(b, { ...w, population: 0 }).load).toBe(0);
  expect(read(b, { ...w, shift: { assigned: 12, actives: 24, attending: 12 } } as PlanetDetail).load).toBe(0);
  const service = { rate: .65, effective: .5, standby: 0, present: 2, needed: 10, lacks: [] };
  expect(read({ ...b, workforceU: .3, service, condition: health }).load).toBeCloseTo(.2);
  expect(read({ ...b, service: { ...service, present: 0, standby: 20, lacks: ['water'] } }))
    .toMatchObject({ load: 0, stop: 'goods', good: 'water' });
  expect(read({ ...b, service: { ...service, effective: 0 } }).load).toBe(0);
  expect(read({ ...b, workforceU: .5 }, { ...w, planetEfficiency: .8 }).load).toBeCloseTo(.4);
  for (const status of ['occupied', 'unpowered', 'retooling'] as const)
    expect(read({ ...b, status }).load).toBe(0);
  const works = { ...b, status: 'constructing' as const, upgradeTo: 3, works: assembly(b) };
  expect(readWorksite(w, works, 1)).toMatchObject({ load: 0, works: 1 });
});

it('takes the paid climate interval from this natural world and host alone', () => {
  const b = civicPlant('terraformer'), w = civicWorld(b), cycle = w.civil.cycle!;
  for (const civil of [{ artificial: true }, { completedAt: date(-1) }, { cycle: null },
    { cycle: { ...cycle, buildingId: 'other' } }, { cycle: { ...cycle, dueAt: date(-1) } }])
    expect(read(b, { ...w, civil: { ...w.civil, ...civil } })).toMatchObject({ load: 0, stop: 'cycle' });
  const live = read(b, w);
  expect(live).toMatchObject({ piece: 'field', load: 1, progress: .5, next: instant + 60000 });
  expect(civicAt(live, instant + 59999).load).toBe(1);
  expect(civicAt(live, instant + 60000)).toMatchObject({ load: 0, stop: 'cycle', piece: undefined });
  expect(read({ ...b, workforce: 0 }, w).piece).toBeUndefined();
});

it('distinguishes a funded project, an empty seat and a timed hull', () => {
  const b = civicPlant('artificial_planet_yard'), w = civicWorld(b);
  w.orders = [];
  const hull = w.orbital!.hull;
  expect(read(b, w).load).toBe(0);
  hull.assembling = false;
  expect(read(b, w)).toMatchObject({ load: 1, piece: 'truss' });
  expect(civicAt(read(b, w), instant + 350000)).toMatchObject({ load: 0, piece: undefined });
  hull.startedAt = null;
  expect(read(b, w).load).toBe(0);
  w.orbital = null;
  for (const patch of [{ store: 'ship' as const }, { hostId: 'other' }]) {
    const order = assembly(b);
    w.orders = [{ ...order, subject: { ...order.subject!, ...patch } }];
    expect(read(b, w).stop).toBe('hull');
  }
});

it('stays on the real frame, each fitted module and the final lift until the next reading', () => {
  const b = civicPlant('artificial_planet_yard'), w = civicWorld(b);
  for (let n = 0; n < HABITAT.price.cores; n++) {
    const order = assembly(b, n);
    w.orders = [order];
    const work = read(b, w);
    const goal = instant + order.limitMs! - order.doneMs;
    expect(work).toMatchObject({ load: 1, cores: n, piece: n >= 7 ? 'lift' : n ? 'fitting' : 'truss' });
    expect(civicAt(work, goal - 1).load).toBe(1);
    expect(civicAt(work, goal)).toMatchObject({ load: 0, stop: 'core', cores: n });
    expect(civicAt(work, goal + 9e6).progress).toBe(order.limitMs! / order.totalMs);
    order.state = 'waiting';
    order.doneMs = order.limitMs!;
    order.subject!.parts!.waiting = true;
    expect(read(b,w)).toMatchObject({ stop: 'core', cores: n, load: 0 });
  }
  const order = assembly(b);
  w.orders = [order];
  expect(civicAt(read(b,w), instant + 16667).piece).toBe('lift');
  order.stop = { at: date(120), goods: ['steel_h'] };
  const working = read(b, w);
  expect(working.next).toBe(instant + 120);
  expect(civicAt(working, instant + 119).load).toBe(1);
  expect(civicAt(working, instant + 120)).toMatchObject({ load: 0, piece: 'fitting', stop: 'goods', good: 'steel_h' });
  order.state = 'waiting';
  order.waitingFor = ['fuel_cells'];
  expect(read(b,w)).toMatchObject({ load: 0, stop: 'goods', good: 'fuel_cells' });
  for (const state of ['suspended', 'held'] as const) {
    order.state = state;
    expect(read(b,w)).toMatchObject({ load: 0, stop: state, piece: 'fitting' });
  }
  order.doneMs = 0;
  order.subject!.parts!.fitted = 0;
  expect(read(b,w).piece).toBeUndefined();
  order.doneMs = order.limitMs = order.totalMs;
  order.subject!.parts!.fitted = HABITAT.price.cores;
  expect(read(b,w).piece).toBeUndefined();
});

it('runs the automatic plots until the cut, including through an upgrade', () => {
  const b = civicPlant('artificial_land', 2), w = civicWorld(b);
  w.population = 0;
  w.land!.outAt = date(7);
  const live = read(b,w);
  expect(live.load).toBe(1);
  expect(civicAt(live, instant + 7)).toMatchObject({ load: 0, stop: 'power' });
  expect(readWorksite(w, { ...b, status: 'constructing', upgradeTo: 3 }, 1).load).toBe(1);
  expect(readWorksite(w, { ...b, status: 'constructing' }, 1).load).toBe(0);
  expect(readWorksite(w, { ...b, status: 'demolishing', level: 1 }, 1).load).toBe(0);
  const motor = new BuildingDrive(0);
  expect(motor.sample(0, 1, false, b, undefined, undefined, civicAt(live, instant + 7)).activity).toBe(0);
});
