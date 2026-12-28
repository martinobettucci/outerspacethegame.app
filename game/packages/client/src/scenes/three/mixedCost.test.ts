/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { expect, it } from 'vitest';
import { Group } from 'three';
import { BASIC_RESOURCES, BUILDINGS, GENERIC_MINE, worldSky } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import { disposeTree } from './atelier';
import { BuildingDrives } from './architecture/buildingDrive';
import { buildStructure } from './colonyModels';
import { cropsOf } from './crops';
import { colonyGrid } from './planetRelief';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { inhabitedLots, siteActivity } from './siteActivity';
import { workYards } from './workYards';
import { portService } from './workingPorts';
import { cost, measure, placements, transfers, writes } from './plantCost';

function lots(stores: boolean) {
  const foods = ['food_1', 'food_2', 'food_3'] as const;
  return Array.from({ length: 40 }, (_, tileIndex) => {
    if (stores && tileIndex >= 19) {
      const row = tileIndex - 19, key = (['residential', 'depot', 'warehouse'] as const)[row % 3]!;
      const b = specimen(key, 'temperate', null, 1 + Math.floor(row / 3) % 3, 1).building;
      return { ...b, tileIndex, id: 'lot-' + tileIndex };
    }
    const i = Math.floor(tileIndex / 3), level = 1 + i % 3;
    const key = (['waterworks', 'farm', 'mine'] as const)[tileIndex % 3]!;
    const generic = key === 'mine' && i === BASIC_RESOURCES.length;
    const recipe = key === 'farm' ? foods[(i + Math.floor(i / 3)) % 3]! :
      key === 'waterworks' ? (i % 2 ? 'heavy_water' : 'water') :
        generic ? GENERIC_MINE.recipe : 'extract:' + BASIC_RESOURCES[i];
    const site = specimen(key, 'temperate', recipe, generic ? 3 : level, 1).building;
    const rate = generic ? GENERIC_MINE.totalPerDay : BUILDINGS[key].batchesPerDayByLevel![level - 1]!;
    const lines = key === 'farm' ? Array.from({ length: level }, (_, line) => ({
      recipe: foods[(foods.indexOf(recipe as typeof foods[number]) + line) % 3]!,
      on: true, readyAt: null, startedAt: null, limiting: 'ok', effBatchesPerDay: rate / level,
    })) : null;
    return { ...site, tileIndex, id: 'lot-' + tileIndex, lines, effBatchesPerDay: rate };
  });
}

// Include the same handling racks, stack instances, utilities and lights as the street.
// Keep the two readers on the site's single visible clock.
it.each([false, true])('counts and times forty mixed plots with the phone ceilings, including stores %s', stores => {
  const buildings = lots(stores), root = new Group();
  const world = { id: 'mixed', buildings, population: 12000, planetEfficiency: 1, popCap: stores ? 12000 : 15000 };
  const grid = colonyGrid(buildings.length), motors = new BuildingDrives(world.id);
  motors.reconcile(buildings, buildings.length);
  const sky = worldSky({ id: world.id, seed: world.id, artificial: false, climate: 'temperate' }, 12000, 1);
  const sites = inhabitedLots(world, grid.sites);
  const yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites, buildings);
  root.add(yards.root);
  const steps = buildings.map(b => {
    const load = siteActivity(b, world).load;
    expect(load).toBe(1);
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe, undefined, cropsOf(b));
    const plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x, 0, plot.z);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), motor = motors.get(b.id);
    root.add(model);
    // Stress all fourteen receivers simultaneously, as if each had an
    // independent confirmation. A real colony pools stock and uses fewer.
    let next = 0;
    return (at: number, still: boolean, staffed: boolean) => {
      if (motor?.store && staffed && !still && at >= next) {
        next += 6;
        motor.store.read({ solid: .25, liquid: .15, gas: .1, items: .55 }, true,
          { kind: b.key === 'depot' ? 'solid' : 'items', sign: 1 });
      }
      const rate = staffed ? load : 0;
      const frame = motor?.sample(at, rate, still, b);
      const power = frame?.activity ?? rate;
      lights(.36, power);
      signal(at, sky, still, power, frame);
    };
  });
  const update = (still: boolean, staffed: boolean) => (at: number) => {
    yards.tick(at, still);
    ports.tick(at, still);
    for (const step of steps) step(at, still, staffed);
  };
  try {
    const run = update(false, true), working = measure(run, 0, root);
    const matrices = placements(root, () => run(12.75));
    const changes = transfers(root, () => run(12.8));
    const measured = cost(root), last = writes(root);
    const held = measure(update(true, true), 13, root);
    const heldWrites = writes(root) - last;
    update(false, false)(26);
    update(false, false)(27);
    const parked = writes(root);
    const stopped = measure(update(false, false), 28, root);
    console.info(stores ? '40 including stores' : '40 mixed lots', { matrices, changes, ...measured, dark: cost(root) },
      'CPU ms', { working, held, stopped });
    expect(heldWrites).toBe(0);
    expect(writes(root)).toBe(parked);
    expect(parked).toBeGreaterThan(last);
    expect(measured.colour).toBeLessThanOrEqual(287);
    expect(measured.shadow).toBeLessThanOrEqual(167);
    expect(matrices).toBeLessThanOrEqual(61);
    // Keep both passes below the measured plots before the new drives.
    expect(measured.faces).toBeLessThanOrEqual(756740);
    expect(measured.depth).toBeLessThanOrEqual(724408);
    expect(changes.bytes).toBeLessThan(stores ? 2_500_000 : 4_300_000);
    expect(changes.ranges).toBeLessThanOrEqual(300);
    // Include the line in motion and the empty return. One sample on
    // a dwell cannot certify the other strokes or the whole convoy.
    expect(working.peakBytes).toBeLessThan(stores ? 2_700_000 : 4_400_000);
    expect(working.meanBytes).toBeLessThan(stores ? 2_450_000 : 4_300_000);
    expect(working.peakRanges).toBeLessThanOrEqual(300);
    expect(held.peakBytes + stopped.peakBytes).toBe(0);
    expect(yards.root.children).toHaveLength(0);
    expect(root.getObjectByName('stacks')).toBeUndefined();
    expect(buildings.every(b => motors.get(b.id))).toBe(true);
  } finally { disposeTree(root); }
}, 30000);
