/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { describe, expect, it } from 'vitest';

import { oreHopper, type OreHopper } from './oreHopper';

// The physical contract, restated here on purpose: a change in the prop must be noticed.
const FLOOR_Y = 0.3;
const RIM_Y = 0.86;
const FRONT_Z = 0.26;
const SIDE_SLOPE = 0.25 / 0.56;
const BACK_SLOPE = 0.4 / 0.56;
const GATE = { bottom: 0.286, back: 0.284, front: 0.304, travel: 0.125 };
const BOOT = { back: 0.339, front: 0.471, halfX: 0.146, floor: 0.02, top: 0.15 };
const EPSILON = 1e-5;

function find(hopper: OreHopper, name: string): Object3D {
  const object = hopper.group.getObjectByName(name);
  if (!object) throw new Error(`missing part: ${name}`);
  return object;
}

function findMesh(hopper: OreHopper, name: string): Mesh {
  const object = find(hopper, name);
  if (!(object instanceof Mesh)) throw new Error(`not a mesh: ${name}`);
  return object;
}

function findLumps(hopper: OreHopper, name: string): InstancedMesh {
  const object = find(hopper, name);
  if (!(object instanceof InstancedMesh)) throw new Error(`not instanced: ${name}`);
  return object;
}

function meshes(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

interface Ball {
  x: number;
  y: number;
  z: number;
  r: number;
}

/** Bounding spheres of the visible lumps, in vessel coordinates. */
function balls(mesh: InstancedMesh): Ball[] {
  if (!mesh.visible) return [];
  const matrix = new Matrix4();
  const centre = new Vector3();
  const result: Ball[] = [];
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getMatrixAt(i, matrix);
    centre.setFromMatrixPosition(matrix);
    const r = matrix.getMaxScaleOnAxis();
    if (r > 1e-6) result.push({ x: centre.x, y: centre.y, z: centre.z, r });
  }
  return result;
}

/** Exact bounds of everything drawn, vertex by vertex and instance by instance. */
function drawnBounds(hopper: OreHopper): Box3 {
  hopper.group.updateMatrixWorld(true);
  const bounds = new Box3();
  const world = new Matrix4();
  const instance = new Matrix4();
  const point = new Vector3();
  for (const mesh of meshes(hopper.group)) {
    if (!mesh.visible) continue;
    const position = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, instance);
        world.multiply(instance);
      }
      for (let i = 0; i < position.count; i += 1) {
        bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(world));
      }
    }
  }
  return bounds;
}

function expectInsideEnvelope(hopper: OreHopper): void {
  const { min, max } = drawnBounds(hopper);
  expect(min.x).toBeGreaterThanOrEqual(-0.5);
  expect(max.x).toBeLessThanOrEqual(0.5);
  expect(min.y).toBeGreaterThanOrEqual(-EPSILON);
  expect(max.y).toBeLessThanOrEqual(0.96);
  expect(min.z).toBeGreaterThanOrEqual(-0.49);
  expect(max.z).toBeLessThanOrEqual(0.49);
}

function run(
  hopper: OreHopper,
  duration: number,
  fill: number,
  activity: number,
  step = 1 / 60,
): void {
  const frames = Math.round(duration / step);
  for (let i = 0; i < frames; i += 1) hopper.tick(step, fill, activity, false);
}

/** Every moving quantity of the prop, copied. */
function pose(hopper: OreHopper): number[] {
  const values: number[] = [
    ...find(hopper, 'vessel').position.toArray(),
    find(hopper, 'chute-gate').position.y,
    find(hopper, 'level-pointer').position.y,
  ];
  const bed = findMesh(hopper, 'ore-bed');
  values.push(bed.visible ? 1 : 0);
  if (bed.visible) values.push(...Array.from(bed.geometry.getAttribute('position').array));
  for (const name of ['ore-chunks', 'ore-stream']) {
    const lumps = findLumps(hopper, name);
    values.push(lumps.visible ? lumps.count : 0);
    if (lumps.visible) {
      values.push(...Array.from(lumps.instanceMatrix.array).slice(0, lumps.count * 16));
    }
  }
  return values;
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((gap, value, i) => Math.max(gap, Math.abs(value - (b[i] ?? Infinity))), 0);
}

function bedHeight(hopper: OreHopper): number {
  const position = findMesh(hopper, 'ore-bed').geometry.getAttribute('position');
  let sum = 0;
  for (let i = 0; i < position.count; i += 1) sum += position.getY(i);
  return sum / position.count;
}

describe('oreHopper structure', () => {
  it('stands on the ground and stays inside its envelope', () => {
    const hopper = oreHopper(7);
    for (const fill of [0, 0.5, 1]) {
      hopper.tick(0, fill, 1, true);
      expectInsideEnvelope(hopper);
    }
    const { min, max } = drawnBounds(hopper);
    expect(min.y).toBeCloseTo(0, 5);
    expect(max.y).toBeGreaterThan(0.9);
  });

  it('stays inside its envelope while it shakes and pours', () => {
    const hopper = oreHopper(11);
    for (let i = 0; i < 12; i += 1) {
      run(hopper, 0.25, 1, 1);
      expectInsideEnvelope(hopper);
    }
  });

  it('fits the draw and triangle budgets with everything visible', () => {
    const hopper = oreHopper(3);
    run(hopper, 2, 1, 1);
    let triangles = 0;
    let draws = 0;
    for (const mesh of meshes(hopper.group)) {
      expect(mesh.visible).toBe(true);
      draws += materialsOf(mesh).length;
      const { index } = mesh.geometry;
      const vertices = index ? index.count : mesh.geometry.getAttribute('position').count;
      triangles += (vertices / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }
    expect(draws).toBeLessThanOrEqual(16);
    expect(triangles).toBeLessThan(90_000);
  });

  it('uses opaque, untextured PBR materials and finite attributes', () => {
    const hopper = oreHopper(5);
    hopper.tick(0, 0.7, 0, false);
    for (const mesh of meshes(hopper.group)) {
      for (const material of materialsOf(mesh)) {
        expect(material.type).toBe('MeshStandardMaterial');
        expect(material.transparent).toBe(false);
        expect(material).toHaveProperty('map', null);
      }
      for (const name of ['position', 'normal']) {
        const attribute = mesh.geometry.getAttribute(name);
        expect(attribute.count).toBeGreaterThan(0);
        expect(Array.from(attribute.array).every((value) => Number.isFinite(value))).toBe(true);
      }
    }
  });

  it('keeps rock and seams inside the unit sphere used for clearances', () => {
    for (const seed of [0, 1, 42, 9999]) {
      const hopper = oreHopper(seed);
      for (const name of ['ore-chunks', 'ore-chunks-seams']) {
        const position = findLumps(hopper, name).geometry.getAttribute('position');
        const point = new Vector3();
        let reach = 0;
        for (let i = 0; i < position.count; i += 1) {
          reach = Math.max(reach, point.fromBufferAttribute(position, i).length());
        }
        expect(reach).toBeGreaterThan(0.5);
        expect(reach).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is deterministic for a seed and varied between seeds', () => {
    const [a, b, c] = [oreHopper(21), oreHopper(21), oreHopper(22)];
    for (const hopper of [a, b, c]) run(hopper, 1.5, 0.8, 0.9);
    expect(pose(a)).toEqual(pose(b));
    expect(pose(a)).not.toEqual(pose(c));
    const colors = (hopper: OreHopper): number[] =>
      Array.from(findMesh(hopper, 'vessel-paint').geometry.getAttribute('color').array);
    expect(colors(a)).toEqual(colors(b));
    expect(colors(a)).not.toEqual(colors(c));
  });

  it('accepts any seed', () => {
    for (const seed of [Number.NaN, Infinity, -1, 1.5, 2 ** 40]) {
      const hopper = oreHopper(seed);
      hopper.tick(0.016, 0.5, 0.5, false);
      expect(pose(hopper).every((value) => Number.isFinite(value))).toBe(true);
    }
  });
});

describe('oreHopper pile', () => {
  it('shows no ore at all when empty', () => {
    const hopper = oreHopper(1);
    hopper.tick(0.016, 0, 1, false);
    for (const name of ['ore-bed', 'ore-chunks', 'ore-chunks-seams', 'ore-stream']) {
      expect(find(hopper, name).visible).toBe(false);
    }
    expect(findLumps(hopper, 'ore-chunks').count).toBe(0);
  });

  it('rises steadily with fill, in level, lumps and gauge', () => {
    const hopper = oreHopper(2);
    let level = 0;
    let lumps = 0;
    let gauge = 0;
    for (const fill of [0.02, 0.1, 0.25, 0.5, 0.75, 1]) {
      hopper.tick(0, fill, 0, true);
      const count = findLumps(hopper, 'ore-chunks').count;
      const pointer = find(hopper, 'level-pointer').position.y;
      expect(bedHeight(hopper)).toBeGreaterThan(level);
      expect(count).toBeGreaterThan(lumps);
      expect(pointer).toBeGreaterThan(gauge);
      level = bedHeight(hopper);
      lumps = count;
      gauge = pointer;
    }
  });

  it('never lets ore cross a wall, the floor or the rim', () => {
    for (const seed of [4, 77]) {
      const hopper = oreHopper(seed);
      for (const activity of [0, 1]) {
        for (let step = 1; step <= 40; step += 1) {
          hopper.tick(0, step / 40, activity, true);
          let worst = Infinity;
          for (const { x, y, z, r } of balls(findLumps(hopper, 'ore-chunks'))) {
            const halfX = 0.14 + (y - FLOOR_Y) * SIDE_SLOPE;
            const back = -(y - FLOOR_Y) * BACK_SLOPE;
            worst = Math.min(
              worst,
              y - r - FLOOR_Y,
              RIM_Y - y - r,
              FRONT_Z - z - r,
              (halfX - Math.abs(x)) / Math.hypot(1, SIDE_SLOPE) - r,
              (z - back) / Math.hypot(1, BACK_SLOPE) - r,
            );
          }
          const bed = findMesh(hopper, 'ore-bed').geometry.getAttribute('position');
          for (let i = 0; i < bed.count; i += 1) {
            const height = bed.getY(i) - FLOOR_Y;
            worst = Math.min(
              worst,
              height,
              RIM_Y - bed.getY(i),
              0.14 + height * SIDE_SLOPE - Math.abs(bed.getX(i)),
              bed.getZ(i) + height * BACK_SLOPE,
              FRONT_Z - bed.getZ(i),
            );
          }
          expect(worst).toBeGreaterThanOrEqual(-EPSILON);
        }
      }
    }
  });

  it('never folds the bed over, at any level, idle or drawn down', () => {
    const surfaceTriangles = 18 * 18 * 2;
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (const seed of [8, 80, 800]) {
      const hopper = oreHopper(seed);
      const { geometry } = findMesh(hopper, 'ore-bed');
      const position = geometry.getAttribute('position');
      const { index } = geometry;
      if (!index) throw new Error('the bed must be indexed');
      for (const fill of [0.02, 0.1, 0.2, 0.4, 0.7, 1]) {
        for (const activity of [0, 1]) {
          hopper.tick(0, fill, activity, true);
          let lowest = Infinity;
          for (let t = 0; t < surfaceTriangles; t += 1) {
            a.fromBufferAttribute(position, index.getX(t * 3));
            b.fromBufferAttribute(position, index.getX(t * 3 + 1)).sub(a);
            c.fromBufferAttribute(position, index.getX(t * 3 + 2)).sub(a);
            lowest = Math.min(lowest, b.cross(c).y);
          }
          expect(lowest).toBeGreaterThan(0);
        }
      }
    }
  });

  it('adopts the first fill at once, then eases towards later ones', () => {
    const hopper = oreHopper(6);
    hopper.tick(0, 0.9, 0, false);
    const full = bedHeight(hopper);
    hopper.tick(0.1, 0.2, 0, false);
    const early = bedHeight(hopper);
    run(hopper, 6, 0.2, 0);
    const late = bedHeight(hopper);
    expect(early).toBeLessThan(full);
    expect(early).toBeGreaterThan(late);

    const reference = oreHopper(6);
    reference.tick(0, 0.2, 0, false);
    expect(late).toBeCloseTo(bedHeight(reference), 6);
  });
});

describe('oreHopper dispensing sequence', () => {
  it('opens, pours, then shuts and comes to rest', () => {
    const hopper = oreHopper(13);
    const gate = find(hopper, 'chute-gate');
    const vessel = find(hopper, 'vessel');
    const stream = findLumps(hopper, 'ore-stream');

    hopper.tick(0, 0.8, 0, false);
    expect(gate.position.y).toBe(0);

    // Opening, 0 to 0.6 s: the gate rises, nothing pours yet.
    let previous = 0;
    for (let i = 0; i < 6; i += 1) {
      run(hopper, 0.1, 0.8, 1);
      expect(gate.position.y).toBeGreaterThan(previous);
      previous = gate.position.y;
      expect(balls(stream)).toHaveLength(0);
    }

    // Pouring, 2 s: gate fully up, chute covered, vessel trembling slightly.
    run(hopper, 1.4, 0.8, 1);
    expect(gate.position.y).toBeCloseTo(GATE.travel, 6);
    expect(balls(stream).length).toBeGreaterThan(10);
    let swing = 0;
    for (let i = 0; i < 30; i += 1) {
      hopper.tick(1 / 60, 0.8, 1, false);
      swing = Math.max(swing, vessel.position.length());
    }
    expect(swing).toBeGreaterThan(0.0005);
    expect(swing).toBeLessThan(0.003);

    // Closing: no new ore, then a dead rest.
    run(hopper, 1.4, 0.8, 0);
    expect(gate.position.y).toBe(0);
    expect(stream.visible).toBe(false);
    run(hopper, 2, 0.8, 0);
    expect(vessel.position.length()).toBe(0);
  });

  it('keeps the gate shut without ore or without activity', () => {
    const hopper = oreHopper(14);
    run(hopper, 2, 0, 1);
    expect(find(hopper, 'chute-gate').position.y).toBe(0);
    expect(find(hopper, 'vessel').position.length()).toBe(0);
    run(hopper, 2, 1, 0);
    expect(find(hopper, 'chute-gate').position.y).toBe(0);
    expect(findLumps(hopper, 'ore-stream').visible).toBe(false);
  });

  it('pours more ore at higher activity', () => {
    const [slow, fast] = [oreHopper(15), oreHopper(15)];
    run(slow, 2.5, 1, 0.05);
    run(fast, 2.5, 1, 1);
    const few = balls(findLumps(slow, 'ore-stream')).length;
    expect(few).toBeGreaterThan(0);
    expect(few).toBeLessThan(balls(findLumps(fast, 'ore-stream')).length);
  });

  it('never pushes a lump through the gate, the chute or the boot', () => {
    // The first lump leaves at about 0.8 s: stop right behind it, then later.
    for (const stopAt of [0.82, 0.86, 0.95, 1.1, 1.37, 2]) {
      const hopper = oreHopper(16);
      const stream = findLumps(hopper, 'ore-stream');
      const gate = find(hopper, 'chute-gate');
      let worst = Infinity;
      let seen = 0;
      for (let frame = 0; frame < 480; frame += 1) {
        hopper.tick(1 / 120, 1, frame / 120 < stopAt ? 1 : 0, false);
        const bottom = GATE.bottom + gate.position.y;
        for (const { x, y, z, r } of balls(stream)) {
          seen += 1;
          const dz = Math.max(GATE.back - z, 0, z - GATE.front);
          const dy = Math.max(bottom - y, 0);
          worst = Math.min(worst, Math.hypot(dy, dz) - r, 0.1 - Math.abs(x) - r);
          if (y - r < BOOT.top) {
            worst = Math.min(
              worst,
              z - r - BOOT.back,
              BOOT.front - z - r,
              BOOT.halfX - Math.abs(x) - r,
              y - r - BOOT.floor,
            );
          }
        }
      }
      expect(seen).toBeGreaterThan(0);
      expect(worst).toBeGreaterThanOrEqual(-EPSILON);
      expect(gate.position.y).toBe(0);
      expect(stream.visible).toBe(false);
    }
  });

  it('keeps falling lumps apart', () => {
    const hopper = oreHopper(17);
    run(hopper, 2, 1, 1);
    for (let frame = 0; frame < 60; frame += 1) {
      hopper.tick(1 / 60, 1, 1, false);
      const lumps = balls(findLumps(hopper, 'ore-stream'));
      let closest = Infinity;
      lumps.forEach((a, i) => {
        for (const b of lumps.slice(i + 1)) {
          closest = Math.min(
            closest,
            Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - a.r - b.r,
          );
        }
      });
      expect(closest).toBeGreaterThan(-EPSILON);
    }
  });

  it('lands on the same pose whatever the frame rate', () => {
    const duration = 1.5;
    const poses = [1.5, 0.5, 1 / 10, 1 / 60, 1 / 240].map((step) => {
      const hopper = oreHopper(18);
      hopper.tick(0, 0.9, 0, false);
      run(hopper, duration, 0.4, 0.8, step);
      return pose(hopper);
    });
    const reference = poses[0] ?? [];
    for (const other of poses) expect(largestGap(reference, other)).toBeLessThan(EPSILON);
  });
});

describe('oreHopper reduced motion', () => {
  it('holds one pose per state, whatever the time or the history', () => {
    const hopper = oreHopper(19);
    run(hopper, 2, 0.9, 1);
    hopper.tick(0.016, 0.6, 1, true);
    const still = pose(hopper);
    for (const seconds of [0, 0.004, 0.5, 30]) {
      hopper.tick(seconds, 0.6, 1, true);
      expect(pose(hopper)).toEqual(still);
    }
    const fresh = oreHopper(19);
    fresh.tick(0, 0.6, 1, true);
    expect(pose(fresh)).toEqual(still);
    expect(find(hopper, 'vessel').position.length()).toBe(0);
    expect(findLumps(hopper, 'ore-stream').visible).toBe(false);
  });

  it('still tells dispensing from idle through the gate', () => {
    const hopper = oreHopper(20);
    hopper.tick(0, 0.6, 1, true);
    expect(find(hopper, 'chute-gate').position.y).toBeCloseTo(GATE.travel, 6);
    hopper.tick(0, 0.6, 0, true);
    expect(find(hopper, 'chute-gate').position.y).toBe(0);
  });

  it('resumes motion without a leftover lump', () => {
    const hopper = oreHopper(23);
    run(hopper, 2, 1, 1);
    hopper.tick(0.016, 1, 0, true);
    hopper.tick(0.016, 1, 0, false);
    expect(findLumps(hopper, 'ore-stream').visible).toBe(false);
    run(hopper, 2.5, 1, 1);
    expect(findLumps(hopper, 'ore-stream').visible).toBe(true);
  });
});

describe('oreHopper inputs', () => {
  it('survives invalid numbers', () => {
    const hopper = oreHopper(24);
    const odd = [Number.NaN, Infinity, -Infinity, -4, 9, 1e300];
    for (const seconds of odd) {
      for (const fill of odd) {
        for (const activity of odd) hopper.tick(seconds, fill, activity, false);
      }
    }
    expect(pose(hopper).every((value) => Number.isFinite(value))).toBe(true);
    expectInsideEnvelope(hopper);
  });

  it('clamps fill and treats non-finite fill as empty', () => {
    const poseFor = (fill: number): number[] => {
      const hopper = oreHopper(25);
      hopper.tick(0, fill, 0, false);
      return pose(hopper);
    };
    expect(poseFor(7)).toEqual(poseFor(1));
    expect(poseFor(-7)).toEqual(poseFor(0));
    expect(poseFor(Number.NaN)).toEqual(poseFor(0));
  });

  it('does not move for a zero, negative or invalid duration', () => {
    const hopper = oreHopper(26);
    run(hopper, 1.3, 0.7, 1);
    const before = pose(hopper);
    for (const seconds of [0, -1, Number.NaN, Infinity]) {
      hopper.tick(seconds, 0.7, 1, false);
      expect(pose(hopper)).toEqual(before);
    }
  });
});

describe('oreHopper resources', () => {
  it('creates everything once and reuses it', () => {
    const hopper = oreHopper(27);
    const inventory = (): unknown[] =>
      meshes(hopper.group).flatMap((mesh): unknown[] => [
        mesh,
        mesh.geometry,
        ...materialsOf(mesh),
        mesh.geometry.getAttribute('position').array,
        ...(mesh instanceof InstancedMesh ? [mesh.instanceMatrix, mesh.instanceMatrix.array] : []),
      ]);
    const before = inventory();
    for (let i = 0; i < 300; i += 1) {
      hopper.tick(1 / 60, (i % 100) / 100, (i % 40) / 40, i % 90 === 0);
    }
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, i) => item === before[i])).toBe(true);
  });

  it('uploads no ore buffer while the pile is at rest', () => {
    const hopper = oreHopper(28);
    run(hopper, 1, 0.5, 0);
    const matrices = findLumps(hopper, 'ore-chunks').instanceMatrix;
    const stream = findLumps(hopper, 'ore-stream').instanceMatrix;
    const bed = findMesh(hopper, 'ore-bed').geometry.getAttribute('position');
    const versions = (): unknown[] => [
      matrices.version,
      stream.version,
      'version' in bed ? bed.version : null,
    ];
    const before = versions();
    run(hopper, 2, 0.5, 0);
    expect(versions()).toEqual(before);
  });

  it('disposes each owned resource exactly once and nothing else', () => {
    const hopper = oreHopper(29);
    run(hopper, 2, 1, 1);
    const counts = new Map<unknown, number>();
    const watch = (target: {
      addEventListener(type: 'dispose', listener: () => void): void;
    }): void => {
      if (counts.has(target)) return;
      counts.set(target, 0);
      target.addEventListener('dispose', () => {
        counts.set(target, (counts.get(target) ?? 0) + 1);
      });
    };
    for (const mesh of meshes(hopper.group)) {
      watch(mesh.geometry);
      for (const material of materialsOf(mesh)) watch(material);
      if (mesh instanceof InstancedMesh) watch(mesh);
    }

    const parent = new Group();
    const guest = new Mesh();
    let guestDisposals = 0;
    guest.geometry.addEventListener('dispose', () => {
      guestDisposals += 1;
    });
    parent.add(hopper.group);
    hopper.group.add(guest);

    hopper.dispose();
    hopper.dispose();
    expect(counts.size).toBeGreaterThan(10);
    expect([...counts.values()].every((count) => count === 1)).toBe(true);
    expect(guestDisposals).toBe(0);
    expect(hopper.group.children).toHaveLength(1);
    expect(hopper.group.children[0]).toBe(guest);
    expect(hopper.group.parent).toBe(parent);
    expect(() => hopper.tick(0.016, 1, 1, false)).not.toThrow();
  });
});
