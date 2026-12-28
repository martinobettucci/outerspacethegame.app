/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { expect, it, vi } from 'vitest';
import { BufferAttribute, Group, InstancedMesh, Mesh, Sprite } from 'three';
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

// One colour pass, one sun shadow, all lots in frame. Count the real
// instanced population, never the capacity of an allocation.
function cost(root: Group) {
  let colour = 0, shadow = 0, faces = 0, depth = 0;
  root.traverseVisible(o => {
    if (o instanceof Sprite) { colour++; faces += 2; }
    if (!(o instanceof Mesh) || !o.material.visible) return;
    const g = o.geometry;
    const n = (g.index?.count ?? g.getAttribute('position').count) / 3 *
      (o instanceof InstancedMesh ? o.count : 1);
    colour++;
    faces += n;
    if (o.castShadow) { shadow++; depth += n; }
  });
  return { colour, shadow, faces, depth };
}

function measure(step: (at: number) => void, offset = 0) {
  const timings: number[] = [];
  for (let frame = 0; frame < 440; frame++) {
    const at = offset + frame / 35, start = performance.now();
    step(at);
    if (frame >= 80) timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  return { p50: timings[180], p95: timings[342] };
}

function writes(root: Group) {
  let total = 0;
  root.traverse(o => {
    if (o instanceof Mesh) for (const attr of Object.values(o.geometry.attributes))
      if (attr instanceof BufferAttribute) total += attr.version;
  });
  return total;
}

/** Count a single step outside the timed interval. A rack contains fixed
 * supports too. Count writes, not the size of its instance matrix buffer. */
function placements(root: Group, step: () => void) {
  root.updateMatrixWorld(true);
  const checks: (() => boolean)[] = [];
  root.traverse(o => {
    const matrix = o.matrixWorld.clone();
    checks.push(() => !o.matrixWorld.equals(matrix));
  });
  const instances = vi.spyOn(InstancedMesh.prototype, 'setMatrixAt');
  try {
    step();
    root.updateMatrixWorld(true);
    return checks.filter(changed => changed()).length + instances.mock.calls.length;
  } finally { instances.mockRestore(); }
}

function transfers(root: Group) {
  let bytes = 0, ranges = 0;
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    for (const attr of Object.values(o.geometry.attributes)) {
      if (!(attr instanceof BufferAttribute)) continue;
      for (const range of attr.updateRanges) {
        bytes += range.count * attr.array.BYTES_PER_ELEMENT;
        ranges++;
      }
    }
  });
  return { bytes, ranges };
}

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
  const working = measure(run);
  const matrices = placements(root, () => run(12.75));
  const measured = cost(root), last = writes(root), changes = transfers(root);
  expect(last).toBeGreaterThan(0);
  const held = measure(update(true, true), 13);
  expect(writes(root)).toBe(last);
  update(false, false)(26);
  update(false, false)(27);
  const parked = writes(root);
  expect(parked).toBeGreaterThan(last);
  const stopped = measure(update(false, false), 28);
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
        const working = measure(at => actor.tick(at, 1, false, undefined, motor.sample(at, 1, false)));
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
