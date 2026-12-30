/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { BUILDINGS, SERVICE_FLOOR, worldSky } from '@atg/shared';
import { Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { siteVoices } from '../../audio/locations';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { machineMotion } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { partsOf } from './jointSkin';
import { writes } from './plantCost';
import { machine, placed } from './productionCases';
import { raisedLab, tradeVisits } from '../../../studies/yard/tradeTargets';
import { tradeMechanisms } from '../../tradeSites';
import { sectionReading } from './sectionReading';
import { siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { tradeCases, tradePlant } from './tradeCases';
import { dockMachine, machineDrive } from './worksite/mount';
import { serviceYard } from './worksite/serviceYard';
import { readWorksite, siteSignature } from './worksite/site';

const care = { present: 6, needed: 15, rate: .64, effective: .71, standby: 0, lacks: [] };
const condition = { revision: 1, hp: 6, maxHp: 12, abandoned: false, repairDueAt: null, repairOre: 4, incidentAt: 0 };
function world(b: PlanetBuilding, patch: object = {}) {
  return { id: 'W', population: 900, planetEfficiency: 1, popCap: 1000, tiles: 1, climate: 'temperate', buildings: [b],
    serverNowMs: 1000, machining: [{ status: 'running', kind: 'item', hostId: b.id }], ...patch } as unknown as PlanetDetail;
}

it.each(tradeCases)('reads both views of $key $recipe level $level from delivery or attended service', ({ key, level, recipe }) => {
  const b = { ...tradePlant(key, recipe, level), service: key === 'lab' ? null : care };
  function load(patch: Partial<PlanetBuilding> = {}, change: object = {}) {
    const site = { ...b, ...patch }, planet = world(site, change);
    const street = siteActivity(site, planet);
    for (const scale of [1, 3600]) expect(readWorksite(planet, site, scale).load).toBe(street.load);
    return street.load;
  }
  expect(siteActivity(b, world(b)).use).toBe(key === 'lab' ? 'industry' : 'service');
  const rate = key === 'lab' ? 1 : care.effective;
  expect(load()).toBe(rate);
  expect(load({ condition })).toBe(rate);
  expect(load({ workforce: 0 })).toBe(0);
  expect(load({ workforceU: 0 })).toBe(0);
  expect(load({ limiting: 'no_team' })).toBe(0);
  expect(load({ status: 'unpowered' })).toBe(0);
  expect(load({ status: 'retooling' })).toBe(0);
  expect(load({ status: 'constructing' })).toBe(0);
  expect(load({ status: 'demolishing' })).toBe(0);
  expect(load({ condition: { ...condition, hp: 0 } })).toBe(0);
  expect(load({ condition: { ...condition, abandoned: true } })).toBe(0);
  expect(load({ condition: { ...condition, repairDueAt: 2 } })).toBe(0);
  expect(load({}, { population: 0 })).toBe(0);
  expect(load({}, { hibernation: { mode: 'sealed', sealedMs: 1 } })).toBe(0);
  for (const off of [{ actives: 0, attending: 0 }, { actives: 50, attending: 20 }])
    expect(load({}, { shift: { ...off, assigned: 20 } })).toBe(0);
  if (key === 'lab') {
    const full = BUILDINGS.lab.batchesPerDayByLevel![level - 1]!;
    expect(load({ recipe: null })).toBe(0);
    expect(load({ runPct: 0 })).toBe(0);
    expect(load({ limiting: 'storage_full' })).toBe(0);
    for (const item of ['water', recipe === 'med_1' ? 'lithium' : recipe === 'med_2' ? 'sulfur' : 'phosphor']) {
      expect(load({ limiting: 'input:' + item, effBatchesPerDay: full / 4 })).toBe(.5);
      expect(load({ limiting: 'input:' + item, effBatchesPerDay: 0 })).toBe(0);
    }
  } else {
    expect(load({ service: { ...care, effective: undefined } })).toBe(care.rate);
    expect(load({ service: { ...care, effective: 1.2 } })).toBe(1);
    expect(load({ service: { ...care, present: 0, effective: SERVICE_FLOOR } })).toBe(0);
    expect(load({ service: { ...care, standby: b.workforce } })).toBe(0);
    expect(load({ service: { ...care, standby: b.workforce / 2 } }, { shift: { actives: 10, assigned: 20, attending: 0 } })).toBe(0);
    expect(load({ workforce: 1, workforceU: .05, limiting: 'understaffed' }, { stock: {} })).toBe(rate);
  }
});

function lamps(model: Object3D) {
  const levels: number[] = [];
  model.traverse(o => {
    if (o instanceof Mesh && o.material instanceof MeshBasicMaterial && o.name === 'lamps')
      levels.push(o.material.color.r);
  });
  return levels;
}

it.each(tradeCases.filter(f => f.level === 3))('keeps one shaft, exact brake, lights and hold on $key $recipe', async ({ key, level, recipe }) => {
  const b = tradePlant(key, recipe, level), planet = world(b), drives = new BuildingDrives(planet.id);
  drives.reconcile([b], 1);
  const motor = drives.get(b.id)!, site = readWorksite(planet, b, 3600, drives);
  expect(site.drives?.get(b.id)).toBe(motor);
  const plot = placed(b), actor = await machine(b), berth = dockMachine(actor), yard = serviceYard('temperate');
  const run = machineMotion(plot)!, power = machineDrive(actor, yard), rear = siteLamps(plot), floor = siteLamps(yard, true);
  const count = () => writes(plot) + writes(berth);
  function step(at: number, duty: number, held = false) {
    const frame = motor.sample(at, duty, held, b), distance = frame.seconds;
    run(frame, 0, held);
    rear(1, frame.activity);
    floor(1, frame.activity);
    power(at, duty, held, b, undefined, motor.sample(at, duty, held, b));
    expect(frame.seconds).toBe(distance);
    const values = [...lamps(plot), ...lamps(berth), ...lamps(yard)];
    expect(values.length).toBeGreaterThanOrEqual(3);
    expect(values.every(value => frame.activity > 0 ? value > 0 : value === 0)).toBe(true);
    const centre = { x: 0, y: 0, selected: true };
    const source = siteVoices(b, true, duty, false, centre, centre, 0, site.scale, motor).sources[0]!;
    expect(source.power).toBe(.88 * frame.activity);
  }
  try {
    step(0, 0); step(1, 1); step(1.46, 1);
    expect(motor.activity).toBe(1);
    const live = count(), first = motor.seconds;
    step(2, 1);
    expect(count()).toBeGreaterThan(live);
    expect(motor.seconds).toBeGreaterThan(first);
    step(2.2, 1, true);
    const photo = count(), pose = motor.seconds;
    step(3, 0, true); step(3.81, 0, true);
    expect(motor.activity).toBe(0);
    step(4, 1, true); step(4.5, 1, true);
    expect(count()).toBe(photo);
    expect(motor.seconds).toBe(pose);
    expect(motor.activity).toBe(1);
    step(5, 1); step(5.5, 0); step(6.29, 0);
    expect(motor.activity).toBeGreaterThan(0);
    step(6.3, 0);
    expect(motor.activity).toBeCloseTo(0, 12);
    step(6.31, 0);
    const parked = count(), at = motor.seconds;
    step(7.5, 0); step(8.5, 0);
    expect([count(), motor.seconds, motor.activity]).toEqual([parked, at, 0]);
    expect(siteSignature(site)).toBe(siteSignature({ ...site, building: { ...b, workforce: 0 }, load: 0 }));
    expect(siteSignature(site)).not.toBe(siteSignature({ ...site, building: { ...b, level: 2 } }));
  } finally { actor.dispose(); disposeTree(plot); disposeTree(yard); }
});

it('shows only locally confirmed terms at the same counters on both pads', async () => {
  const b = tradePlant('market', null, 3), motor = new BuildingDrive(0);
  const actor = await machine(b), base = actor.group.children[0]!, plot = placed(b);
  const fixed = { give: 'water', get: 'lithium', rate: 1, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [], rateUpdatedAtMs: 0 };
  const pair = { ...fixed, mode: 'amm' as const, pool: { x: 'ore', y: 'water', rx: 100, ry: 5, seededAtMs: 0 } };
  function marks(slots: PlanetBuilding['marketSlots']) {
    const frame = motor.sample(1, 1, false, { key: 'market', marketSlots: slots });
    return [plot, base].map((model, idx) => {
      machineMotion(model)!(frame, 0, false);
      return ['A', 'B', 'C'].map((letter, i) => {
        const part = partsOf(model).find(p => p.name === (idx ? 'counter' + letter + '/selector' : 'terms-' + i))!;
        const delta = part.geometry.getAttribute('position').getX(part.first) - part.rest![0]!;
        return Math.round(delta / (idx ? .044 : .029));
      });
    });
  }
  try {
    for (const row of [[fixed, pair, null], [null, fixed, pair], [pair, null, fixed], []]) {
      const expected = [0, 1, 2].map(i => row[i] === fixed ? -1 : row[i] === pair ? 1 : 0);
      expect(marks(row)).toEqual([expected, expected]);
    }
  } finally { actor.dispose(); disposeTree(plot); }
});
it.each([...tradeVisits, raisedLab])('checks the film readings of $key level $level on a sparse shift', async visit => {
  const { key, level, recipe } = visit;
  const sky = worldSky({ id: 'W', seed: 'trade:starter:demo:213', artificial: false, climate: 'temperate' }, 1000, 1);
  for (const active of [true, false]) {
    const b = { ...tradePlant(key, recipe, level), workforce: active ? 18 : 0,
      service: key === 'lab' ? null : { ...care, effective: .23 } };
    const row = await sectionReading(world(b), b, active ? 1 : 3600, sky);
    expect(row).toMatchObject({
      mechanism: tradeMechanisms[key], equipped: true, match: { copy: false }, faults: [],
      working: active, mapWorking: active, held: true, mapHeld: true,
      voiced: active, machineLights: active, mapLights: active,
      load: active ? (key === 'lab' ? 1 : .23) : 0, inspection: row.load, shaft: row.load,
    });
  }
}, 30_000);
