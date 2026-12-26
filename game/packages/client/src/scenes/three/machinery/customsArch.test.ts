/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCustomsArch, CUSTOMS_CUES as CUE } from './customsArch';
import type { CustomsArch } from './customsArch';

const POOLS = ['customs-wheels', 'customs-barrier', 'customs-shutters', 'customs-lamps'] as const;
const live: CustomsArch[] = [];
const create = (seed = 7): CustomsArch => {
  const arch = createCustomsArch(seed);
  live.push(arch);
  return arch;
};
afterEach(() => live.splice(0).forEach((arch) => arch.dispose()));

const meshesOf = (arch: CustomsArch): Mesh[] => {
  const found: Mesh[] = [];
  arch.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
};
const named = (arch: CustomsArch, name: string): Object3D => {
  const found = arch.group.getObjectByName(name);
  if (!found) throw new Error(`Missing ${name}`);
  return found;
};
const pool = (arch: CustomsArch, name: (typeof POOLS)[number]): InstancedMesh => {
  const found = named(arch, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
};
const instance = (mesh: InstancedMesh, index: number): Matrix4 => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
};
const vanX = (arch: CustomsArch): number => named(arch, 'customs-van').position.x;
const scanX = (arch: CustomsArch): number => named(arch, 'customs-scanner').position.x;
const armTip = (arch: CustomsArch): number =>
  new Vector3(0, 0.148, 0).applyMatrix4(instance(pool(arch, 'customs-barrier'), 1)).z;
const door = (arch: CustomsArch, index: 0 | 1): number =>
  new Vector3().setFromMatrixPosition(instance(pool(arch, 'customs-shutters'), index)).z;
const lamp = (arch: CustomsArch, index: number): Color => {
  const color = new Color();
  pool(arch, 'customs-lamps').getColorAt(index, color);
  return color;
};
const pose = (arch: CustomsArch): number[] => [
  vanX(arch),
  scanX(arch),
  named(arch, 'customs-van').rotation.y,
  ...POOLS.flatMap((name) => Array.from(pool(arch, name).instanceMatrix.array)),
  ...Array.from(pool(arch, 'customs-lamps').instanceColor?.array ?? []),
];
const bounds = (arch: CustomsArch): Box3 => {
  arch.group.updateMatrixWorld(true);
  const box = new Box3();
  const point = new Vector3();
  for (const mesh of meshesOf(arch)) {
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < (mesh instanceof InstancedMesh ? mesh.count : 1); i += 1) {
      const matrix = mesh.matrixWorld.clone();
      if (mesh instanceof InstancedMesh) matrix.multiply(instance(mesh, i));
      for (let v = 0; v < positions.count; v += 1)
        box.expandByPoint(point.fromBufferAttribute(positions, v).applyMatrix4(matrix));
    }
  }
  return box;
};

describe('customs arch resources', () => {
  it.each([0, 1, 7, 4242])('stays inside the render budget for seed %i', (seed) => {
    const meshes = meshesOf(create(seed));
    const triangles = meshes.reduce((sum, mesh) => {
      const vertices = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
      return sum + (vertices / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }, 0);
    expect(meshes.length).toBeLessThanOrEqual(10);
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('uses opaque untextured PBR surfaces and finite geometry', () => {
    for (const mesh of meshesOf(create())) {
      for (const material of [mesh.material].flat()) {
        expect(material.transparent).toBe(false);
        if (material instanceof MeshStandardMaterial) expect(material.map).toBeNull();
        else expect(mesh.name).toBe('customs-lamps');
      }
      for (const key of ['position', 'normal']) {
        expect(
          Array.from(mesh.geometry.getAttribute(key).array).every((value) => Number.isFinite(value)),
        ).toBe(true);
      }
    }
  });

  it('is deterministic per seed and varies between seeds', () => {
    const colors = (seed: number): number[] => {
      const shell = meshesOf(create(seed)).find((mesh) => mesh.name === 'customs-shell');
      return Array.from(shell?.geometry.getAttribute('color').array ?? []);
    };
    expect(colors(12).length).toBeGreaterThan(0);
    expect(colors(12)).toEqual(colors(12));
    expect(colors(12)).not.toEqual(colors(13));
    expect(colors(Number.NaN)).toEqual(colors(0));
  });

  it('fills the patch without ever leaving it', () => {
    const arch = create();
    for (let time = 0; time < CUE.cycle; time += 0.8) {
      arch.tick(time, 1, false);
      const { min, max } = bounds(arch);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y, max.z)).toBeGreaterThan(0.9);
    }
  });
});

describe('customs arch sequence', () => {
  it('stops, scans, signals, opens, clears, closes and receives the next van', () => {
    const arch = create();
    const at = (time: number): void => arch.tick(time, 1, false);
    at(0.3);
    const rear = scanX(arch);
    expect([vanX(arch), armTip(arch)]).toEqual([expect.closeTo(0), expect.closeTo(0.095)]);
    expect(lamp(arch, 0).r).toBeGreaterThan(0.8);
    at((CUE.scan + CUE.scanned) / 2);
    expect(scanX(arch) - rear).toBeGreaterThan(0.1);
    expect(lamp(arch, 6).b).toBeGreaterThan(0.8);
    at(CUE.green + 0.3);
    expect(lamp(arch, 2).g).toBeGreaterThan(0.8);
    expect(lamp(arch, 0).r).toBeLessThan(0.1);
    expect(armTip(arch)).toBeCloseTo(0.095);
    at(CUE.opened);
    expect(armTip(arch)).toBeGreaterThan(0.38);
    expect(vanX(arch)).toBeCloseTo(0);
    at(CUE.gone);
    expect(vanX(arch)).toBeCloseTo(0.36);
    at(CUE.closed);
    expect(armTip(arch)).toBeCloseTo(0.095);
    expect(lamp(arch, 0).r).toBeGreaterThan(0.8);
    at(CUE.approach);
    expect(vanX(arch)).toBeCloseTo(-0.36);
    at(CUE.stop);
    expect(vanX(arch)).toBeCloseTo(0);
  });

  it('never drives through a barrier or shutter, and swaps vans only behind closed doors', () => {
    const arch = create();
    let previous = 0;
    let swaps = 0;
    for (let i = 0; i <= 400; i += 1) {
      arch.tick(i * 0.05, 1, false);
      const x = vanX(arch);
      if (x > 0.037 && x < 0.293) expect(armTip(arch)).toBeGreaterThan(0.38);
      if (Math.abs(x + 0.234) < 0.1245) expect(door(arch, 0)).toBeGreaterThan(0.23);
      if (Math.abs(x - 0.234) < 0.1245) expect(door(arch, 1)).toBeGreaterThan(0.23);
      if (Math.abs(x - previous) > 0.02) {
        swaps += 1;
        expect(Math.max(door(arch, 0), door(arch, 1))).toBeCloseTo(0.007, 5);
      }
      previous = x;
    }
    expect(swaps).toBe(1);
  });

  it.each([5, 240])('reaches the 60 fps pose at %i fps', (rate) => {
    const run = (fps: number): number[] => {
      const arch = create();
      for (let i = 1; i <= 12 * fps; i += 1) arch.tick(i / fps, 0.6, false);
      return pose(arch);
    };
    const reference = run(60);
    const drift = run(rate).map((value, i) => Math.abs(value - (reference[i] ?? Number.NaN)));
    expect(Math.max(...drift)).toBeLessThan(1e-5);
  });
});

describe('customs arch status inputs', () => {
  it('parks at zero activity without uploading buffers', () => {
    const arch = create();
    const before = pose(arch);
    const { version } = pool(arch, 'customs-lamps').instanceMatrix;
    for (const time of [5, 500]) arch.tick(time, 0, false);
    expect(pose(arch)).toEqual(before);
    expect(pool(arch, 'customs-lamps').instanceMatrix.version).toBe(version);
  });

  it('finishes a run in progress, then parks at the stop line', () => {
    const arch = create();
    arch.tick(9, 1, false);
    const moving = vanX(arch);
    arch.tick(9.02, 0, false);
    expect(Math.abs(vanX(arch) - moving)).toBeLessThan(0.01);
    for (let time = 9.5; time < 40; time += 0.5) arch.tick(time, 0, false);
    expect([vanX(arch), armTip(arch)]).toEqual([0, expect.closeTo(0.095)]);
  });

  it('holds a still tableau under reduced motion and resumes from it', () => {
    const arch = create();
    arch.tick(9, 1, false);
    arch.tick(9.1, 1, true);
    const still = pose(arch);
    expect(vanX(arch)).toBe(0);
    for (const time of [10, 14.6, 1_000]) arch.tick(time, 1, true);
    expect(pose(arch)).toEqual(still);
    arch.tick(1_000, 1, false);
    expect(pose(arch)).toEqual(still);
  });

  it('survives invalid and extreme inputs', () => {
    const arch = create(Number.POSITIVE_INFINITY);
    const values = [Number.NaN, Infinity, -Infinity, -Number.MAX_VALUE, Number.MAX_VALUE, -3];
    for (const seconds of values)
      for (const activity of values) {
        arch.tick(seconds, activity, false);
        expect(pose(arch).every((value) => Number.isFinite(value))).toBe(true);
      }
  });
});

it('releases each owned resource once and leaves foreign objects alone', () => {
  const arch = create();
  const neighbour = create(8);
  const parent = new Group().add(arch.group, neighbour.group);
  const foreign = new Object3D();
  arch.group.add(foreign);
  const watch = (target: CustomsArch, listener: () => void): number => {
    const geometries = new Set(meshesOf(target).map((mesh) => mesh.geometry));
    const materials = new Set(meshesOf(target).flatMap((mesh) => mesh.material));
    geometries.forEach((geometry) => geometry.addEventListener('dispose', listener));
    materials.forEach((material) => material.addEventListener('dispose', listener));
    return geometries.size + materials.size;
  };
  const released = vi.fn();
  const untouched = vi.fn();
  const count = watch(arch, released);
  watch(neighbour, untouched);
  const pools = POOLS.map((name) => vi.spyOn(pool(arch, name), 'dispose'));

  arch.dispose();
  arch.dispose();
  expect(released).toHaveBeenCalledTimes(count);
  for (const spy of pools) expect(spy).toHaveBeenCalledTimes(1);
  expect(untouched).not.toHaveBeenCalled();
  expect(parent.children).toEqual([neighbour.group]);
  expect(arch.group.children).toEqual([foreign]);
  expect(() => arch.tick(3, 1, false)).not.toThrow();
});
