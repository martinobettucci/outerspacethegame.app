/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { expect, it } from 'vitest';
import { BufferAttribute, Group, Mesh } from 'three';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { waterSweeps } from './architecture/waterDrive';
import { partsOf } from './jointSkin';
import { createWaterStation } from './machinery/waterStation';
import { dockMachine } from './worksite/mount';
import { BUILDINGS, worldSky } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import { buildStructure } from './colonyModels';
import { disposeTree } from './atelier';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { inhabitedLots, siteActivity } from './siteActivity';
import { workYards } from './workYards';
import { colonyGrid } from './planetRelief';

import { cost, measure, placements, transfers, writes } from './plantCost';

it('keeps forty working sites within the tighter phone allowance, including shadows', () => {
  const root = new Group();
  const buildings = Array.from({ length: 40 }, (_, tileIndex) => {
    const level = 1 + tileIndex % 3;
    return { ...specimen('waterworks', 'temperate', 'water', level, 1).building,
      tileIndex, id: 'flow-' + tileIndex, effBatchesPerDay: BUILDINGS.waterworks.batchesPerDayByLevel![level - 1]! };
  });
  const world = { id: 'water', buildings, population: 12000, planetEfficiency: 1, popCap: 15000 };
  const grid = colonyGrid(buildings.length);
  const drives = new BuildingDrives(world.id);
  drives.reconcile(buildings, buildings.length);
  let mechanisms = 0, surfaces = 0;
  const sky = worldSky({ id: world.id, seed: world.id, artificial: false, climate: 'temperate' }, 12000, 1);
  const yard = workYards(inhabitedLots(world, grid.sites), 101);
  root.add(yard.root);
  const steps = buildings.map(b => {
    const load = siteActivity(b, world).load;
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe);
    const motor = drives.get(b.id)!;
    for (const id of waterSweeps(model)!.keys()) {
      // Flow, fill and cloth deform the original surface. Count the
      // operator as a mechanism and each vane as a separate hinge.
      if (/^(flow|sight|sail)-/.test(id)) surfaces++;
      else mechanisms++;
    }
    const plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x, 0, plot.z);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model);
    root.add(model);
    return (at: number, still: boolean, staffed: boolean) => {
      const reading = motor.sample(at, staffed ? load : 0, still);
      lights(.36, reading.activity);
      signal(at, sky, still, reading.activity, reading);
    };
  });
  const update = (still: boolean, staffed: boolean) => (at: number) => {
    yard.tick(at, still);
    for (const step of steps) step(at, still, staffed);
  };
  const run = update(false, true);
  const working = measure(run, 0, root);
  const matrices = placements(root, () => run(12.75));
  const changes = transfers(root, () => run(12.8));
  const measured = cost(root), last = writes(root);
  expect(last).toBeGreaterThan(0);
  const held = measure(update(true, true), 13, root);
  expect(writes(root)).toBe(last);
  update(false, false)(26);
  update(false, false)(27);
  const parked = writes(root);
  expect(parked).toBeGreaterThan(last);
  const stopped = measure(update(false, false), 28, root);
  expect(writes(root)).toBe(parked);
  const dark = cost(root);
  expect(dark.colour).toBe(measured.colour - buildings.length * 2);
  console.info('40 water plants, all visible', { mechanisms, surfaces, matrices, changes, ...measured, dark },
    'CPU ms', { working, held, stopped });
  // Remove the shared rack from both the total and the phone allowance.
  expect(matrices).toBeLessThanOrEqual(821 - 40 * 19);
  expect(matrices).toBe(0);
  expect(measured.colour).toBeLessThanOrEqual(290 - 3);
  expect(measured.shadow).toBeLessThanOrEqual(169 - 2);
  // The attribute index alone must save transfers without losing a face.
  expect(measured.faces).toBe(559472);
  expect(measured.depth).toBe(541120);
  expect(changes.bytes).toBeLessThan(1_803_000);
  expect(working.peakBytes).toBeLessThan(1_803_000);
  expect(working.peakRanges).toBeLessThanOrEqual(280);
  expect(held.peakBytes + stopped.peakBytes).toBe(0);
  expect(yard.root.children).toHaveLength(0);
  disposeTree(root);
}, 20000);

it('counts and releases the selected machine alone on repeat visits', () => {
  const motor = new BuildingDrive(.125);
  for (let visit = 0; visit < 6; visit++) {
    const actor = createWaterStation(1, undefined, 3, 'temperate', 'heavy_water');
    const berth = dockMachine(actor);
    let live = 0;
    berth.traverse(o => {
      if (!(o instanceof Mesh)) return;
      live++;
      o.geometry.addEventListener('dispose', () => live--);
    });
    try {
      expect(live).toBeGreaterThan(0);
      if (visit === 5) {
        const working = measure(at => actor.tick(at, 1, false, undefined, motor.sample(at, 1, false)), 0, berth);
        console.info('Selected L3 heavy-water machine', cost(berth), 'CPU ms', working);
      } else actor.tick(0, 0, false);
    } finally { actor.dispose(); }
    expect(live).toBe(0);
  }
});

it('sends only moving positions and turning normals in the active ranges', () => {
  const plot = buildStructure('waterworks', 3, 'hot', 'active', 'heavy_water');
  const actor = createWaterStation(1, undefined, 3, 'temperate', 'heavy_water');
  try {
    for (const model of [plot, actor.group.getObjectByName('water-cutaway')!]) {
      const sweeps = waterSweeps(model)!;
      const faults: string[] = [];
      for (const part of partsOf(model)) {
        const bearing = sweeps.get(part.name);
        for (const field of ['position', 'normal']) {
          const attr = part.geometry.getAttribute(field) as BufferAttribute;
          const touched = attr.updateRanges.some(range =>
            range.start < 3 * (part.first + part.count) && range.start + range.count > part.first * 3);
          const turns = bearing?.kind === 'turn' || bearing?.kind === 'walk' || part.name.startsWith('sail-');
          if (touched !== (part.mobile && (field === 'position' || turns)))
            faults.push(part.name + '/' + field);
        }
      }
      expect([...new Set(faults)]).toEqual([]);
    }
  } finally { actor.dispose(); disposeTree(plot); }
});
