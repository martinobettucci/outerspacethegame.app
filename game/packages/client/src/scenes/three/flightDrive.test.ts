/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { specimen } from '../../../studies/yard/specimen';
import { BUILDING_LEVELS, probeBuildCost } from '@atg/shared';
import { assignBerths, berthGuests, standingPorts } from '../berthPlan';
import { BuildingDrive, hasDrive } from './architecture/buildingDrive';
import { siteActivity } from './siteActivity';
import { readWorksite } from './worksite/site';

const keys = ['spaceport', 'probe_pad', 'telescope', 'obs_station'] as const;
const site = (key: typeof keys[number]) => specimen(key, 'temperate', null, 3, 1).building;
function colony(b: PlanetBuilding) {
  return { tiles: 4, population: 3000, popCap: 4000, planetEfficiency: 1, buildings: [b],
    probes: { built: 0, capacity: 15, maxLevel: 3, nextAt: null },
    stock: { ore: { amount: 100 }, silicon: { amount: 100 }, fuel: { amount: 0 } },
  } as unknown as PlanetDetail;
}

it.each(keys)('uses the crew on this %s in both views, even with pooled service or a paid order', key => {
  const b = site(key), world = colony(b);
  expect.soft(hasDrive(key)).toBe(true);
  for (const delta of [
    { workforce: 0 }, { workforceU: 0 }, { runPct: 0 }, { limiting: 'no_team' },
    { service: { present: 0, needed: 20, rate: .25, effective: .25 } },
    { condition: { hp: 0 } }, { condition: { abandoned: true } }, { condition: { repairDueAt: 5 } },
  ]) {
    const post = { ...b, ...delta } as PlanetBuilding;
    const paid = { ...world, machining: [{ hostId: b.id, status: 'running' }] } as PlanetDetail;
    expect.soft(siteActivity(post, paid).load, JSON.stringify(delta)).toBe(0);
    expect.soft(readWorksite(paid, post, 3600).load).toBe(0);
  }
});

it('stops a probe fixture at the allowance and at the first missing material', () => {
  const b = site('probe_pad'), world = colony(b);
  expect(siteActivity(b, world).load).toBe(1);
  world.probes!.built = world.probes!.capacity;
  expect.soft(siteActivity(b, world).load).toBe(0);
  world.probes!.built = 0;
  for (const key of ['ore', 'silicon'] as const) {
    world.stock[key]!.amount = 0;
    expect.soft(readWorksite(world, b, 1).load).toBe(0);
    world.stock[key]!.amount = 100;
  }
});

it.each(keys)('keeps the service rate, integrity and the actual hands separate at %s', key => {
  const b = site(key), world = colony(b);
  b.service = { rate: .65, effective: .71, needed: 100, present: 60, standby: 0, lacks: [] };
  b.condition = { revision: 1, incidentAt: null, hp: 100, maxHp: 200, abandoned: false, repairDueAt: null, repairOre: 2 };
  for (const scale of [1, 3600]) {
    expect(readWorksite(world, b, scale).load).toBeCloseTo(.355);
    expect(siteActivity(b, world).load).toBeCloseTo(.355);
    for (const status of ['unpowered', 'constructing', 'occupied', 'demolishing', 'retooling'] as const) {
      const reading = readWorksite(world, { ...b, status, completesAt: '2027-01-01' }, scale);
      expect(reading.load).toBe(0);
    }
    const unattended = { ...world, shift: { assigned: 100, actives: 100, attending: 100 } } as PlanetDetail;
    expect(readWorksite(unattended, b, scale).flight?.stop).toBe('crew');
    const sealed = { ...world, hibernation: { mode: 'sealed', sealedMs: 42 } } as PlanetDetail;
    expect(readWorksite(sealed, b, scale).load).toBe(0);
    expect(readWorksite({ ...world, population: 0 }, b, scale).load).toBe(0);
    for (const lack of ['fuel_cells', 'water'] as const) {
      const team = { ...b.service, standby: b.workforce, lacks: [lack] };
      const asleep = readWorksite(world, { ...b, service: team }, scale);
      expect(asleep.load).toBe(0);
      expect(asleep.flight?.stop).toBe(lack === 'water' ? 'water' : 'cells');
    }
  }
});

it('fits and locks independent probe benches at the discounted hundredth, without a fuel minimum', () => {
  const b = site('probe_pad'), w = colony(b), motor = new BuildingDrive(.125);
  const read = () => readWorksite(w, b, 3600).flight!;
  w.probes.materialDiscount = .073;
  for (const level of BUILDING_LEVELS) {
    const cost = probeBuildCost(level, w.probes.materialDiscount);
    w.stock.ore!.amount = cost.ore!;
    w.stock.silicon!.amount = cost.silicon!;
    expect(read().grade).toBe(level);
    for (const id of ['ore', 'silicon'] as const) {
      w.stock[id]!.amount = cost[id]! - .01;
      expect(read().grade).toBe(level - 1);
      expect(read().load).toBe(level === 1 ? 0 : 1);
      if (level === 1) expect(read().stop).toBe(id);
      w.stock[id]!.amount = cost[id]!;
    }
  }
  const sample = (at: number) => motor.sample(at, read().load, false, b, read()).flight!;
  sample(0);
  expect(sample(1).coupling).toBe(1);
  w.probes.maxLevel = 2;
  expect(sample(2)).toMatchObject({ coupling: 1, optics: 2 });
  w.probes.maxLevel = 1;
  expect(sample(3)).toMatchObject({ coupling: 1, optics: 2 });
  w.probes.maxLevel = 0;
  expect(read().load).toBe(0);
  expect(sample(4)).toMatchObject({ coupling: 1, optics: 2 });
});

it('drives only occupied places of this port, including covered visitors and a smaller guest in a larger place', () => {
  const b = site('spaceport'), w = colony(b), motor = new BuildingDrive(0);
  const ports = standingPorts([b, { ...b, id: 'z' }]);
  const guests = berthGuests(['a', 'b', 'c'].map(id => ({ id, hullSize: 's' as const })),
    { visitors: 1, occupied: { s: 3, m: 0, l: 1 } } as PlanetDetail['docks']);
  const plan = assignBerths(ports, guests, assignBerths(ports.slice(0, 1), guests));
  expect(plan.berths[2]).toMatchObject({ size: 'm', guest: { id: 'c', size: 's' } });
  expect(plan.berths[4]!.guest?.visitor).toBe(true);
  const full = siteActivity(b, w, plan).flight!, vacant = siteActivity(b, w, assignBerths(ports, [])).flight!;
  // Reservations and a hull outside the dock do not populate a berth.
  const closed = { ...b, id: 'z', reservedForSelf: 1 };
  plan.overflow.push({ id: 'out', size: 'l', visitor: false });
  expect(siteActivity(closed, w, plan).flight?.occupied).toBe(0);
  const sample = (time: number, flight = full, load = 1, still = false) => motor.sample(time, load, still, b, flight);
  sample(0);
  sample(1);
  expect(sample(1).flight?.berths).toEqual([1, 1, 1, 0, 1, 0]);
  expect(sample(2, vacant).seconds).toBe(2);
  expect(sample(3, vacant).flight?.berths).toEqual([1, 1, 1, 0, 1, 0]);
  sample(4);
  expect(sample(5).flight?.berths).toEqual([2, 2, 2, 0, 2, 0]);
  expect(sample(6, full, 0)).toMatchObject({ seconds: 5, activity: 0, engaged: 0 });
  sample(7);
  expect(sample(8, full, 1, true)).toMatchObject({ seconds: 5, activity: 1 });
  expect(sample(9, full, 0, true)).toMatchObject({ seconds: 5, activity: 0 });
  sample(10);
  expect(sample(11).seconds).toBe(6);
  expect(sample(100).flight?.berths).toEqual([3, 3, 3, 0, 3, 0]);
});

it.each(keys)('shows only a running article of this %s on its console, never as the service motor', key => {
  const b = site(key), w = colony(b);
  const own = { id: 'one', kind: 'item', status: 'running', hostId: b.id, stepsDone: 37, stepsTotal: 100 } as const;
  const order = (delta: object) => {
    w.machining = [{ ...own, ...delta }] as PlanetDetail['machining'];
    return siteActivity(b, w).flight!;
  };
  expect(order({}).article).toBe(.37);
  expect(readWorksite(w,b,3600).flight).toEqual(siteActivity(b,w).flight);
  for (const change of [{ factoryId: b.id, hostId: 'away' }, { kind: 'ship' }, { stepsTotal: 0 },
    ...['suspended','starved','no_line','queued'].map(status => ({ status }))])
    expect(order(change).article).toBeUndefined();
  b.workforce = 0;
  expect(order({}).load).toBe(0);
  expect(order({}).article).toBeUndefined();
});
