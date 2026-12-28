/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { expect, it } from 'vitest';
import { machineMotion } from './architecture/motionPlan';
import { Group, Mesh, MeshBasicMaterial, type BufferAttribute, type Object3D } from 'three';
import {
  BUILDINGS, FOODS, GENERIC_MINE, computeRates, jobsOptimal, type IndustryState, type ResourceBundle,
} from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { localIndustry } from '../../audio/locations';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { buildStructure, surveyed } from './colonyModels';
import { cropsOf } from './crops';
import { partsOf } from './jointSkin';
import { machine, placed, separatorTurn } from './productionCases';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { createFarm } from './machinery/extractionStation';
import { dockMachine, machineDrive } from './worksite/mount';
import { readWorksite } from './worksite/site';

function order(key: 'farm' | 'mine', recipe: string, patch: Partial<IndustryState> = {}, stock: ResourceBundle = {}) {
  const post: IndustryState = {
    key, recipe, level: 3, runPct: 100, buildingId: 'site', workforce: key === 'farm' ? 45 : 30,
    baseBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel![2]!,
    lines: key === 'farm' ? FOODS.map(food => ({ recipe: food, on: true })) : null, ...patch,
  };
  const rate = computeRates({
    industries: [post], population: 350, planetMultiplier: 1, storageCapT: 800, deposits: { ore: 500, oxygen: 500, gold: 0 },
    stocks: { carbon: 70, water: 80, phosphor: 45, sulfur: 45, silicon: 45, food_1: 18, oxygen: 12, ...stock },
  }).industries[0]!;
  return {
    ...specimen(key, 'temperate', recipe, 3, 1).building, id: post.buildingId,
    workforce: post.workforce, workforceOptimal: jobsOptimal(key, 3, 350), runPct: post.runPct,
    effBatchesPerDay: rate.effBatchesPerDay, workforceU: rate.workforceU, limiting: rate.limiting,
    lines: rate.lines?.map((row, i) => ({ on: true, readyAt: null, startedAt: null, ...post.lines![i], ...row })),
  } satisfies PlanetBuilding;
}

function exposure(model: Object3D, food = '') {
  let total = 0, count = 0;
  model.traverse(o => {
    if (!(o instanceof Mesh) || o.name !== 'lamps' || !(o.material instanceof MeshBasicMaterial)) return;
    const colours = o.geometry.getAttribute('color');
    for (const p of partsOf(o)) if (p.name.startsWith(food)) {
      for (let k = p.first; k < p.first+p.count; k++)
        total += o.material.color.r * (colours.getX(k) + colours.getY(k) + colours.getZ(k));
      count++;
    }
  });
  expect(count).toBeGreaterThan(0);
  return total;
}

function positions(model: Object3D, food = '') {
  const corners: number[] = [];
  for (const p of partsOf(model)) if (p.mobile && p.name.startsWith(food)) {
    const xyz = p.geometry.getAttribute('position').array;
    for (let i = 3*p.first; i < 3*(p.first+p.count); i++) corners.push(xyz[i]!);
  }
  expect(corners.length).toBeGreaterThan(0);
  return Float32Array.from(corners);
}

async function pair(building: PlanetBuilding, scale: number) {
  const clocks = new BuildingDrives('site');
  clocks.reconcile([building], 1);
  const motor = clocks.get(building.id)!;
  const rear = placed(building), light = siteLamps(rear), signal = utilitySignals(rear, building, true);
  const actor = await machine(building, 15), front = dockMachine(actor), step = machineDrive(actor, new Group());
  let time = 0;
  function show(b: PlanetBuilding, dt: number, reduced = false) {
    const world = { id: 'W', buildings: [b], tiles: 1, population: 350, climate: 'temperate' } as PlanetDetail;
    const site = readWorksite(world, b, scale, clocks);
    time += dt;
    const frame = motor.sample(time, site.load, reduced, b);
    signal(time, undefined, reduced, frame.activity, frame);
    light(0, frame.activity);
    step(time, frame.activity, reduced, b, undefined, motor.sample(time, site.load, reduced, b));
    const { sources } = localIndustry(world, [{ x: 1, y: 1, top: 0 }], 2, 2, b.id, 1000, scale, () => frame);
    for (const model of [rear, front]) {
      expect(exposure(model) > 0).toBe(frame.activity > 0);
      for (const { recipe } of b.lines ?? []) {
        const part = frame.lines![recipe]!;
        expect(exposure(model, recipe) > 0).toBe(part.activity > 0);
        expect(sources.find(v => v.id === b.id + '.' + recipe)!.power).toBeCloseTo(.88 * part.activity);
      }
    }
    return sources.filter(v => v.power > 0).map(v => v.id);
  }
  return { rear, front, motor, show, close: () => { disposeTree(rear); actor.dispose(); } };
}

it.each([1, 3600])('uses the food actually delivered to each bearing on both pads at speed %i', async scale => {
  const all = order('farm', 'food_1'), dry = order('farm', 'food_1', {}, { phosphor: 0 });
  const held = order('farm', 'food_1', {
    lines: [{ recipe: 'food_1', on: true }, { recipe: 'food_2', on: false },
      { recipe: 'food_3', on: true, readyAt: '2027-01-01' }],
  });
  const { rear, front, motor, show, close } = await pair(all, scale);
  const positionsOf = (label: string) => [positions(rear, label), positions(front, label)];
  try {
    show(all, 0);
    expect(show(all, 1)).toHaveLength(3);
    const before = positionsOf('food_1');
    show(dry, 0);
    expect(show(dry, .4)).toHaveLength(3);
    expect(show(dry, .5)).toEqual(['site.food_2', 'site.food_3']);
    const braked = positionsOf('food_1'), turning = positionsOf('food_2');
    show(dry, 1.5);
    for (const i of [0, 1]) {
      expect(before[i]).not.toEqual(braked[i]);
      expect(braked[i]).toEqual(positionsOf('food_1')[i]);
      expect(turning[i]).not.toEqual(positionsOf('food_2')[i]);
    }
    const photo = positionsOf('');
    show(held, 0, true);
    expect(show(held, 1, true)).toEqual(['site.food_1']);
    expect(positionsOf('')).toEqual(photo);
    motor.still = true;
    show(all, 0);
    expect(show(all, 1)).toHaveLength(3);
    expect(positionsOf('')).toEqual(photo);
    motor.still = false;
    show(all, .5);
    show(all, .5);
    expect(positionsOf('')).not.toEqual(photo);
    const empty = order('farm', 'food_1', {}, { water: 0 });
    show(empty, 0);
    expect(show(empty, 1)).toEqual([]);
  } finally { close(); }
});

it.each([1, 3600])('parks and restarts the arm, drum, lamps and sound with the actual team at ×%i', async scale => {
  const mine = (workforce: number) => order('mine', GENERIC_MINE.recipe, { workforce });
  const working = mine(175), idle = mine(0), part = mine(125);
  const { rear, front, motor, show, close } = await pair(working, scale);
  const pose = () => [rear.getObjectByName('pivot')!.rotation.y, separatorTurn(front)];
  try {
    show(working, 0);
    expect(show(working, 1)).toHaveLength(2);
    expect(motor.activity).toBe(1);
    expect(idle.limiting).toBe('no_team');
    show(idle, 0);
    expect(show(idle, 1)).toEqual([]);
    const braked = pose();
    expect(show(idle, 1, true)).toEqual([]);
    expect(show(idle, 1)).toEqual([]);
    expect(pose()).toEqual(braked);
    show(part, 0);
    expect(show(part, 1)).toHaveLength(2);
    expect(motor.activity).toBeCloseTo(Math.sqrt(part.effBatchesPerDay / GENERIC_MINE.totalPerDay), 9);
    expect(motor.activity).toBeLessThan(1);
    for (const [i, angle] of pose().entries()) expect(angle).not.toBe(braked[i]);
  } finally { close(); }
});

it.each(['extract:ore', 'extract:oxygen', GENERIC_MINE.recipe])('coasts and parks both %s models on a full store', async recipe => {
  const generic = recipe === GENERIC_MINE.recipe;
  const b = order('mine', recipe), full = order('mine', recipe, {}, { ore: 800 });
  const { rear, front, show, close } = await pair(b, 1);
  const pose = () => generic ? [rear.getObjectByName('pivot')!.rotation.y, separatorTurn(front)]
    : [positions(rear), positions(front)];
  try {
    show(b, 0);
    expect(show(b, 1)).toHaveLength(generic ? 2 : 1);
    show(full, 0);
    const loaded = pose();
    expect(show(full, .4)).toHaveLength(generic ? 2 : 1);
    expect(show(full, .6)).toEqual([]);
    const braked = pose();
    expect(loaded).not.toEqual(braked);
    show(full, 1);
    expect(pose()).toEqual(braked);
    show(b, 0);
    expect(show(b, 1)).toHaveLength(generic ? 2 : 1);
    expect(pose()).not.toEqual(braked);
  } finally { close(); }
});

it('fits the specified food when a single line has no list', () => {
  const plot = buildStructure('farm', 1, 'hot', 'active', 'food_2');
  const actor = createFarm(0, undefined, 1, 'hot', 'food_2');
  try {
    for (const model of [plot, actor.group]) {
      expect(partsOf(model).some(p => p.name.startsWith('food_2/'))).toBe(true);
      expect(partsOf(model).some(p => p.name.startsWith('food_1/'))).toBe(false);
    }
    expect(surveyed('farm', 1, 'food_1')).not.toBe(surveyed('farm', 1, 'food_2'));
  } finally { disposeTree(plot); actor.dispose(); }
});

it('keeps stopped food off in a stand-alone study too', async () => {
  const dry = order('farm', 'food_1', {}, { sulfur: 0 });
  const plot = placed(dry), actor = await machine(dry), run = utilitySignals(plot, dry, true);
  try {
    for (const t of [0, 1]) { run(t); actor.tick(t, 1, false); }
    const rest = [positions(plot, 'food_2'), positions(actor.group, 'food_2')];
    run(2);
    actor.tick(2, 1, false);
    for (const [i, model] of [plot, actor.group].entries()) {
      expect(positions(model, 'food_2')).toEqual(rest[i]);
      expect(exposure(model, 'food_1')).toBeGreaterThan(0);
      expect(exposure(model, 'food_2')).toBe(0);
    }
    actor.serve?.(cropsOf(order('farm', 'food_1'))!);
    actor.tick(3, 1, false);
    actor.tick(4, 1, false);
    expect(exposure(actor.group, 'food_2')).toBeGreaterThan(0);
  } finally { disposeTree(plot); actor.dispose(); }
});

it('retains both line changes when two readings precede the next lamp upload', () => {
  const plot = placed(order('farm', 'food_1'));
  try {
    const lights = plot.getObjectByName('lamps') as Mesh;
    const colour = lights.geometry.getAttribute('color') as BufferAttribute;
    const run = machineMotion(plot)!;
    const shaft = (activity: number) => ({ seconds: 1, activity, phase: 0, pressure: activity, engaged: activity });
    function update(first: number, second: number) {
      run({ ...shaft(1), lines: { food_1: shaft(first), food_2: shaft(second), food_3: shaft(1) } }, 0, true);
    }
    update(1,1);
    colour.clearUpdateRanges();
    const before = colour.version;
    update(0,1);
    update(0,0);
    expect(colour.version).toBe(before+2);
    expect(colour.updateRanges.length).toBeLessThanOrEqual(1);
    for (const p of partsOf(lights)) if (/^food_[12]\//.test(p.name)) {
      // No specified range uploads the complete colour buffer.
      const [range] = colour.updateRanges;
      if (range) {
        expect(range.start).toBeLessThanOrEqual(p.first*3);
        expect(range.start+range.count).toBeGreaterThanOrEqual((p.first+p.count)*3);
      }
    }
  } finally { disposeTree(plot); }
});
