/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createSweepArray, type SweepArray } from './sweepArray';

const DEG = Math.PI / 180;

function meshes(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((child) => {
    if (child instanceof Mesh) found.push(child);
  });
  return found;
}

function part(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(`sweep-array:${name}`);
  if (!found) throw new Error(`Missing part: ${name}`);
  return found;
}

function matricesOf(root: Object3D, name: string): number[] {
  const mesh = part(root, name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return Array.from(mesh.instanceMatrix.array);
}

const petalLifts = (root: Object3D) =>
  ['petals-0', 'petals-1', 'petals-2'].flatMap((name) =>
    matricesOf(root, name).filter((_, i) => i % 16 === 14),
  );

/** World bounds from real vertices. Box3.setFromObject only approximates rotated instances. */
function bounds(root: Object3D, under: Object3D = root): Box3 {
  root.updateMatrixWorld(true);
  const box = new Box3();
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const mesh of meshes(under)) {
    const positions = mesh.geometry.getAttribute('position');
    const count = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let k = 0; k < count; k++) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(k, matrix);
      else matrix.identity();
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < positions.count; i++)
        box.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(matrix));
    }
  }
  return box;
}

/** Pose measured from the boresight in world space, so it also checks the frame hierarchy. */
function aim({ group }: SweepArray) {
  group.updateMatrixWorld(true);
  const sight = new Vector3(0, 0, 1).transformDirection(part(group, 'elevation').matrixWorld);
  return { azimuth: Math.atan2(sight.y, sight.x), elevation: Math.asin(sight.z) };
}

/** Everything a frame can change. Adding 0 folds -0 into 0. */
function state(root: Object3D): number[] {
  root.updateMatrixWorld(true);
  return meshes(root)
    .flatMap((mesh) => [
      ...mesh.matrixWorld.elements,
      ...(mesh instanceof InstancedMesh ? Array.from(mesh.instanceMatrix.array) : []),
      ...(mesh.material instanceof MeshStandardMaterial ? [mesh.material.emissiveIntensity] : []),
    ])
    .map((value) => value + 0);
}

describe('createSweepArray: model', () => {
  it('stays within the draw call, triangle and material budgets', () => {
    const drawn = meshes(createSweepArray(7).group);
    const triangles = drawn.reduce((sum, mesh) => {
      const size = (mesh.geometry.getIndex()?.count ?? Number.NaN) / 3;
      return sum + size * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }, 0);
    expect(drawn.length).toBeLessThan(11);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
    const materials = new Set(drawn.map((mesh) => mesh.material));
    expect(materials.size).toBe(2);
    for (const material of materials) {
      if (!(material instanceof MeshStandardMaterial)) throw new Error('Expected a PBR material');
      expect(material.transparent).toBe(false);
    }
  });

  it('has finite unit normals that agree with the triangle winding', () => {
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const mesh of meshes(createSweepArray(7).group)) {
      const positions = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error(`${mesh.name} is not indexed`);
      let faults = 0;
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(positions, index.getX(i));
        b.fromBufferAttribute(positions, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(positions, index.getX(i + 2)).sub(a);
        b.cross(c);
        for (let k = 0; k < 3; k++) {
          normal.fromBufferAttribute(normals, index.getX(i + k));
          if (!(Math.abs(normal.length() - 1) < 1e-4 && normal.dot(b) > 0)) faults++;
        }
      }
      expect(faults, mesh.name).toBe(0);
    }
  });

  it('fills the patch, never leaves it and never strikes the fixed equipment', () => {
    const sweep = createSweepArray(7);
    for (let step = 0; step <= 16; step++) {
      sweep.tick(step * 4.5, step === 0 ? 0 : 1, false);
      const box = bounds(sweep.group);
      expect(Math.min(box.min.x, box.min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(box.max.x, box.max.y)).toBeLessThanOrEqual(0.5);
      expect(box.min.z).toBeCloseTo(0, 6);
      expect(box.max.z).toBeLessThanOrEqual(1.05);
      expect(box.max.z).toBeGreaterThan(0.85);
      expect(Math.min(box.max.x - box.min.x, box.max.y - box.min.y)).toBeGreaterThan(0.85);
      expect(bounds(sweep.group, part(sweep.group, 'elevation')).min.z).toBeGreaterThan(0.25);
    }
  });

  it('is deterministic per seed and accepts any number as a seed', () => {
    const [first, twin, other] = [createSweepArray(7), createSweepArray(7), createSweepArray(8)];
    for (const sweep of [first, twin, other]) sweep.tick(40, 1, false);
    expect(state(twin.group)).toEqual(state(first.group));
    expect(aim(other).azimuth).not.toBeCloseTo(aim(first).azimuth, 6);
    for (const seed of [Number.NaN, Infinity, -3.7, 1e300])
      expect(() => createSweepArray(seed).dispose()).not.toThrow();
  });
});

describe('createSweepArray: motion', () => {
  it('slews between stations, then follows each one slowly, within the elevation stops', () => {
    const sweep = createSweepArray(11);
    const azimuthRate = (time: number) => {
      sweep.tick(time - 0.05, 1, false);
      const before = aim(sweep).azimuth;
      sweep.tick(time + 0.05, 1, false);
      return (aim(sweep).azimuth - before) / 0.1;
    };
    for (let dwell = 0; dwell < 6; dwell++) {
      expect(Math.abs(azimuthRate(dwell * 18 + 3.5))).toBeGreaterThan(0.04);
      expect(azimuthRate(dwell * 18 + 12)).toBeCloseTo(0.006, 4);
      expect(aim(sweep).elevation).toBeGreaterThan(36.9 * DEG);
      expect(aim(sweep).elevation).toBeLessThan(60.1 * DEG);
    }
  });

  it('deploys without a jump and keeps both pinions in mesh', () => {
    const sweep = createSweepArray(3);
    const { group } = sweep;
    const mesh = () =>
      [
        part(group, 'azimuth-pinion').rotation.z + 5 * part(group, 'azimuth').rotation.z,
        part(group, 'elevation-pinion').rotation.y + 5 * part(group, 'elevation').rotation.y,
      ] as const;
    sweep.tick(0, 0, false);
    const [azimuthPhase, elevationPhase] = mesh();
    let last = aim(sweep);
    expect(last.elevation).toBeCloseTo(80 * DEG, 6);
    for (let i = 1; i <= 60 * 40; i++) {
      sweep.tick(i / 60, 1, false);
      const next = aim(sweep);
      expect(Math.abs(next.azimuth - last.azimuth)).toBeLessThan(0.025);
      expect(Math.abs(next.elevation - last.elevation)).toBeLessThan(0.015);
      last = next;
    }
    expect(mesh()[0]).toBeCloseTo(azimuthPhase, 9);
    expect(mesh()[1]).toBeCloseTo(elevationPhase, 9);
  });

  it('follows the same curve at 30 Hz, at 120 Hz and after a stall', () => {
    const run = (rate: number) => {
      const sweep = createSweepArray(5);
      for (let i = 0; i <= 8 * rate; i++) sweep.tick(i / rate, i / rate > 4 ? 0 : 1, false);
      return sweep;
    };
    const [slow, fast] = [run(30), run(120)];
    expect(aim(slow).azimuth).toBeCloseTo(aim(fast).azimuth, 6);
    expect(aim(slow).elevation).toBeCloseTo(aim(fast).elevation, 6);
    const reference = matricesOf(fast.group, 'fans');
    matricesOf(slow.group, 'fans').forEach((value, i) =>
      expect(value).toBeCloseTo(reference[i] ?? Number.NaN, 4),
    );
    slow.tick(500, 1, false);
    const fresh = createSweepArray(5);
    fresh.tick(500, 1, false);
    expect(aim(slow).azimuth).toBeCloseTo(aim(fresh).azimuth, 6);
  });

  it('parks at activity 0, with petals level and fans stopped', () => {
    const sweep = createSweepArray(5);
    sweep.tick(0, 1, false);
    sweep.tick(1, 1, false);
    const lifts = petalLifts(sweep.group).map(Math.abs);
    expect(Math.max(...lifts)).toBeGreaterThan(0.001);
    expect(Math.max(...lifts)).toBeLessThan(0.0023);
    for (let i = 1; i <= 250; i++) sweep.tick(1 + i / 10, 0, false);
    expect(part(sweep.group, 'azimuth').rotation.z).toBeCloseTo(0, 9);
    expect(aim(sweep).elevation).toBeCloseTo(80 * DEG, 6);
    expect(petalLifts(sweep.group).every((lift) => Math.abs(lift) === 0)).toBe(true);
    const parked = state(sweep.group);
    sweep.tick(90, 0, false);
    expect(state(sweep.group)).toEqual(parked);
  });

  it('holds one stable pose under reduced motion and resumes without a jump', () => {
    const sweep = createSweepArray(5);
    for (let i = 0; i < 60; i++) sweep.tick(i / 10, 0.8, false);
    sweep.tick(6, 0.8, true);
    const held = state(sweep.group);
    const before = aim(sweep);
    sweep.tick(500, 0.8, true);
    expect(state(sweep.group)).toEqual(held);
    expect(petalLifts(sweep.group).every((lift) => Math.abs(lift) === 0)).toBe(true);
    sweep.tick(500 + 1 / 60, 0.8, false);
    expect(Math.abs(aim(sweep).azimuth - before.azimuth)).toBeLessThan(0.01);
    sweep.tick(501, 0, true);
    expect(aim(sweep).elevation).toBeCloseTo(80 * DEG, 6);
  });

  it('survives invalid inputs and never replaces its buffers', () => {
    const sweep = createSweepArray(5);
    const buffers = () =>
      meshes(sweep.group).map((mesh) =>
        mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : mesh.geometry,
      );
    const original = buffers();
    const odd = [Number.NaN, Infinity, -Infinity, -5, 1e308, -1e308, Number.MAX_VALUE, 12];
    for (const seconds of odd) {
      for (const activity of odd) {
        sweep.tick(seconds, activity, false);
        expect(state(sweep.group).every(Number.isFinite)).toBe(true);
      }
    }
    buffers().forEach((buffer, i) => expect(buffer === original[i]).toBe(true));
  });
});

describe('createSweepArray: disposal', () => {
  it('frees each owned resource once, detaches itself and leaves host objects alone', () => {
    const sweep = createSweepArray(5);
    const owned = new Set<{ dispose(): void }>();
    for (const mesh of meshes(sweep.group)) {
      owned.add(mesh.geometry);
      if (mesh instanceof InstancedMesh) owned.add(mesh);
      if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error('Expected a PBR material');
      owned.add(mesh.material);
      if (mesh.material.roughnessMap) owned.add(mesh.material.roughnessMap);
    }
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const guestSpies = [vi.spyOn(guest.geometry, 'dispose'), vi.spyOn(guest.material, 'dispose')];
    const host = new Group();
    const sibling = new Group();
    host.add(sweep.group, sibling);
    sweep.group.add(guest);
    sweep.tick(3, 1, false);
    const frozen = state(sweep.group);

    sweep.dispose();
    sweep.dispose();
    sweep.tick(9, 1, false);

    expect(spies).toHaveLength(17); // 10 geometries, 4 instanced meshes, 2 materials, 1 atlas.
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of guestSpies) expect(spy).not.toHaveBeenCalled();
    expect(host.children.length === 1 && host.children[0] === sibling).toBe(true);
    expect(state(sweep.group)).toEqual(frozen);
  });
});
