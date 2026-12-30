/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { expect, it } from 'vitest';
import type { MachiningOrder } from '@atg/shared';
import type { WorkReading } from '../../api';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { yardAt, yardKeys, yardOrders } from './architecture/yardOrders';
import { siteActivity } from './siteActivity';
import { readWorksite, siteSignature } from './worksite/site';
import { articles, instant, loaded, productionOrders, ticket, yardCases, yardPlant, yardWorld } from './yardCases';

it.each(yardCases)('$key $recipe L$level takes every accepted order and no default product', ({ key, recipe, level }) => {
  const b = yardPlant(key, level, recipe);
  const idle = yardOrders(b, yardWorld(b, []));
  expect(idle).toMatchObject({ load: 0, stop: 'order' });
  expect(idle.fit.part ?? idle.fit.article).toBeUndefined();
  for (const o of [...productionOrders(b), ...articles(b)]) {
    const world = yardWorld(b, [o]), plot = siteActivity(b, world), site = readWorksite(world, b, 1);
    expect(plot.load, o.subject!.name).toBe(1);
    expect(plot.yard).toEqual(site.yard);
    const { fit } = plot.yard!, s = o.subject!;
    if (o.kind === 'ship') {
      expect(fit.part).toEqual({ kind: 'hull', category: s.category, size: s.size });
      expect(fit.engine).toBe(recipe!.slice(7));
    } else if (o.kind === 'unit') expect(fit.part).toEqual({ kind: 'unit', key: s.name, level: s.level });
    else if (o.kind === 'gate') expect(fit.part?.kind).toBe('sector');
    else if (key === 'weapon_foundry') expect(fit.part).toEqual({ kind: 'weapon', key: s.name });
    else expect(fit.article).toBe(s.name);
    for (const fields of [{ store: 'ship' as const }, { store: 'hold' as const }, { hostId: 'other' }, { hostId: undefined }]) {
      const wrong = { ...o, subject: { ...s, ...fields } };
      expect(yardOrders(b, yardWorld(b, [wrong]))).toEqual(idle);
    }
  }
});

it('reads engine tooling separately from the hull name and refuses repairs or fittings belonging elsewhere', () => {
  const b = yardPlant('shipyard', 2);
  const unrelated = (['port', 'install', 'remove', 'repair', 'retool'] as const).map(kind => ticket(b, kind, 'combat_l'));
  unrelated.push(ticket(b, 'ship', 'cargo_s'), ticket(b, 'ship', 'cargo_s', {category:'combat', size:'l'}));
  const world = { ...yardWorld(b, unrelated), natalEngine: 'gas' as const };
  expect(yardOrders(b, world)).toMatchObject({ fit: { engine: 'gas' }, load: 0, stop: 'order' });
  const held = { ...b, status: 'retooling' as const, recipe: 'engine_hot' };
  expect(readWorksite(world, held, 1)).toMatchObject({ load: 0, yard: { fit: { engine: 'hot' } } });
});

it('rejects the legacy laser, oversized grades, an enhanced article before its level and malformed subjects', () => {
  for (const key of yardKeys) {
    const b = yardPlant(key, 1);
    const bad = ['beam_laser', 'weapon_l4', 'salvo_router_enhanced', 'trim_vanes_enhanced', 'constructor'];
    const orders = [...bad.map(name => ticket(b, 'item', name)), ticket(b, 'unit', 'cannon', {level: 3}),
      ticket(b, 'unit', 'tank_ground', {level: 1.5}), ticket(b, 'ship', 'Jack', {category: 'civil', size:'z'})];
    expect(yardOrders(b, yardWorld(b, orders)).load).toBe(0);
  }
  const b = yardPlant('military_district');
  expect(yardOrders(b, yardWorld(b, [ticket(b, 'unit', 'turret_heavy', {level: 3})])).load).toBe(0);
});

it.each(yardKeys)('%s takes crew, rates and supply from this host at either clock speed', key => {
  const b = yardPlant(key), world = yardWorld(b);
  const service = { present: 2, needed: 8, rate: .35, effective: .6, articleRate: .4, standby: 0, lacks: [] };
  const damage = { revision: 1, hp: 3, maxHp: 12, abandoned: false, repairDueAt: null, repairOre: 4, incidentAt: 0 };
  const plant = { ...b, service, condition: damage };
  expect(yardOrders(plant, world).load).toBeCloseTo(.15);
  for (const scale of [1, 3600]) {
    expect(readWorksite(world, plant, scale).load).toBeCloseTo(.15);
    for (const retired of [1, 2]) expect(readWorksite(world, { ...plant, workforce: b.workforce - retired }, scale).load).toBeGreaterThan(0);
  }
  for (const patch of [{ workforce: 0 }, { workforceU: 0 }, { limiting: 'no_team' }, { service: { ...service, present: 0 } }])
    expect(yardOrders({ ...plant, ...patch }, world).stop).toBe('crew');
  for (const lack of ['fuel_cells', 'water'] as const) {
    const off = { ...plant, service: { ...service, standby: b.workforce, lacks: [lack] } };
    expect(yardOrders(off, world)).toMatchObject({ load: 0, stop: 'goods', good: lack });
  }
  for (const patch of [{ hp: 0 }, { repairDueAt: 3 }, { abandoned: true }])
    expect(siteActivity({ ...plant, condition: { ...damage, ...patch } }, world).load).toBe(0);
  for (const patch of [{ runPct: 0 }, { works: world.orders![0] }, { limiting: 'paused' }, { limiting: 'storage_full' }])
    expect(siteActivity({ ...plant, ...patch }, world).load).toBe(0);
  for (const status of ['occupied', 'retooling', 'constructing', 'demolishing', 'unpowered'] as const)
    expect(readWorksite(world, { ...plant, status }, 1).load).toBe(0);
  expect(siteActivity(plant, { ...world, population: 0 }).load).toBe(0);
  expect(siteActivity(plant, { ...world, hibernation: { mode: 'sealed' } as never }).load).toBe(0);
  expect(siteActivity(plant, { ...world, shift: { assigned: 16, actives: 16, attending: 16 } as never }).load).toBe(0);
});

it('distinguishes a queued, interrupted, starved or complete job and keeps the right article on the gauge', () => {
  const b = yardPlant('weapon_foundry'), live = ticket(b, 'item', 'weapon_l3');
  const next = { ...ticket(b, 'item', 'salvo_router'), state: 'waiting' as const, doneMs: 0 };
  const queued = yardOrders(b, yardWorld(b, [next]));
  expect(queued.stop).toBe('queued');
  expect(queued.fit.part).toBeUndefined();
  expect(yardOrders(b, yardWorld(b, [next, live])).fit.part).toEqual({ kind: 'weapon', key: 'weapon_l3' });
  for (const state of ['suspended', 'held'] as const)
    expect(yardOrders(b, yardWorld(b, [{ ...live, state }]))).toMatchObject({ load: 0, stop: state });
  expect(yardOrders(b, yardWorld(b, [{ ...live, doneMs: live.totalMs }])).stop).toBe('delivery');
  const dry: WorkReading = { ...live, state: 'waiting', waitingFor: ['steel_h'] };
  expect(yardOrders(b, yardWorld(b, [next, dry]))).toMatchObject({ load: 0, stop: 'goods', good: 'steel_h',
    fit: { part: { key: 'weapon_l3' } } });
  const rig: MachiningOrder = { id: live.id, hostId: b.id, kind: 'item', targetId: null, factoryId: null,
    name: live.subject!.name, status: 'running', position: 0, stepsDone: 3, stepsTotal: 7, nextCost: {} };
  const legacy = { ...yardWorld(b, []), machining: [rig] };
  expect(yardOrders(b, legacy).load).toBe(1);
  expect(yardOrders(b, { ...legacy, orders: [dry] }).stop).toBe('goods');
  expect(yardOrders(b, { ...legacy, machining: [{ ...rig, factoryId: b.id, hostId: 'other' }] }).load).toBe(0);
  for (const status of ['queued', 'no_line', 'suspended', 'starved'] as const)
    expect(yardOrders(b, { ...legacy, machining: [{ ...rig, status }] }).load).toBe(0);
  expect(yardOrders(b, yardWorld(b, [{ ...live, subject: { ...live.subject!, missingLine: true } }])).stop).toBe('line');
});

it('stops at the announced instant, including a paid gate share that must wait for its partner', () => {
  const b = yardPlant('stargate_yard'), order = ticket(b, 'gate', 'gate', {shared: true});
  const running = yardOrders(b, yardWorld(b, [{ ...order, stop: { at: new Date(instant + 500).toISOString(), goods: ['steel_h'] } }]));
  expect(yardAt(running, instant + 499).load).toBe(1);
  expect(yardAt(running, instant + 500)).toMatchObject({ load: 0, stop: 'goods', good: 'steel_h' });
  const paid = { ...order, doneMs: order.totalMs };
  expect(yardOrders(b, yardWorld(b, [paid])).stop).toBe('partner');
  expect(yardAt(yardOrders(b, yardWorld(b, [order])), instant + 90000).stop).toBe('partner');
  expect(yardOrders(b, yardWorld(b, [paid, { ...order, id: 'B' }])).load).toBe(1);
});

it('keeps the motor and camera, and independently locks either fixture without coasting or banking time', () => {
  const b = yardPlant('shipyard'), [ship, item] = loaded(b) as [WorkReading, WorkReading];
  const world = yardWorld(b, [ship, item]), motors = new BuildingDrives(world.id);
  motors.reconcile([b], world.tiles);
  const motor = motors.get(b.id)!;
  expect(motor).toBeInstanceOf(BuildingDrive);
  const step = (t: number, orders: WorkReading[], reduced = false) => {
    const site = readWorksite({ ...world, orders }, b, 1, motors);
    expect(siteSignature(site)).toEqual(siteSignature(readWorksite(world, b, 1)));
    return motor.sample(t, site.load, reduced, b, undefined, site.yard);
  };
  step(0, [ship, item]);
  step(1, [ship, item]);
  expect(step(1, [ship, item]).yard).toMatchObject({ main: 1, bench: 1 });
  const dry: WorkReading = { ...ship, state: 'waiting', waitingFor: ['steel_l'] };
  step(2, [dry, item]);
  expect(step(3, [dry, item]).yard).toMatchObject({ main: 1, bench: 3, mainOn: 0, benchOn: 1 });
  expect(step(4, [ship]).yard).toMatchObject({ main: 1, bench: 3, mainOn: 1, benchOn: 0 });
  step(5, [ship], true);
  expect(step(6, [], true)).toMatchObject({ activity: 0, engaged: 0, yard: { main: 1, bench: 3 } });
  step(7, [ship, item]);
  step(1200, [ship, item]);
  expect(step(1201, [ship, item]).yard).toMatchObject({ main: 2, bench: 4 });
  motors.reconcile([{ ...b, level: 2 }], 1);
  expect(motors.get(b.id)).toBe(motor);
});
