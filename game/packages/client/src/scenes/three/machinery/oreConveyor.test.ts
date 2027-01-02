/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createOreConveyor, type OreConveyor } from './oreConveyor';

const MOVING = ['ore-chain', 'ore-sprockets', 'ore-rollers', 'ore-chunks', 'ore-dust'] as const;

function meshes(ore: OreConveyor): Mesh[] {
  const found: Mesh[] = [];
  ore.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}
function moving(ore: OreConveyor, name: (typeof MOVING)[number]): InstancedMesh {
  const mesh = ore.group.getObjectByName(name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`missing instanced mesh ${name}`);
  return mesh;
}
function surface(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial))
    throw new Error(`${mesh.name} is not a standard material`);
  return mesh.material;
}
function beacon(ore: OreConveyor): number {
  const mesh = ore.group.getObjectByName('ore-beacon');
  if (!(mesh instanceof Mesh)) throw new Error('missing beacon');
  return surface(mesh).emissiveIntensity;
}
/** Position, uniform scale and rotation about +Y of one instance. */
function instance(mesh: InstancedMesh, index: number): { at: Vector3; scale: number; spin: number } {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  const up = new Vector3().setFromMatrixColumn(matrix, 2);
  return {
    at: new Vector3().setFromMatrixPosition(matrix),
    scale: up.length(),
    spin: Math.atan2(up.x, up.z),
  };
}
function run(ore: OreConveyor, from: number, to: number, activity: number, hz = 60): void {
  const frames = Math.round((to - from) * hz);
  for (let i = 0; i <= frames; i++) ore.tick(from + i / hz, activity, false);
}
const snapshot = (ore: OreConveyor): number[] =>
  MOVING.flatMap((name) => Array.from(moving(ore, name).instanceMatrix.array));
const versions = (ore: OreConveyor): number[] =>
  MOVING.map((name) => moving(ore, name).instanceMatrix.version);

/** Exact bounds, transforming every vertex of every instance. */
function bounds(ore: OreConveyor): Box3 {
  const result = new Box3(),
    point = new Vector3();
  for (const mesh of meshes(ore)) {
    const position = mesh.geometry.getAttribute('position');
    for (let k = 0; k < (mesh instanceof InstancedMesh ? mesh.count : 1); k++) {
      const matrix = new Matrix4();
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(k, matrix);
      for (let i = 0; i < position.count; i++)
        result.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  }
  return result;
}

describe('createOreConveyor: form and budget', () => {
  it('fills the patch without ever leaving it', () => {
    const ore = createOreConveyor(7);
    for (const [from, to] of [
      [0, 0],
      [0, 2.3],
      [2.3, 5.4],
      [5.4, 9.1],
    ] as const) {
      run(ore, from, to, 1);
      const { min, max } = bounds(ore);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(max.z).toBeGreaterThan(0.95);
      expect(Math.min(max.x - min.x, max.y - min.y)).toBeGreaterThan(0.85);
    }
  });

  it('stays within triangles and draw calls, including one shadow pass', () => {
    const all = meshes(createOreConveyor(7));
    expect(all.length).toBeLessThan(11);
    expect(all.length + all.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    const triangles = all.reduce(
      (sum, mesh) =>
        sum +
        ((mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3) *
          (mesh instanceof InstancedMesh ? mesh.count : 1),
      0,
    );
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(20000);
  });

  it('uses finite geometry, untextured PBR surfaces and restrained dust', () => {
    const ore = createOreConveyor(7);
    for (const mesh of meshes(ore)) {
      expect(surface(mesh).map).toBeNull();
      expect(surface(mesh).transparent).toBe(mesh.name === 'ore-dust');
      for (const name of ['position', 'normal', 'color']) {
        expect(Array.from(mesh.geometry.getAttribute(name).array).every((n) => Number.isFinite(n))).toBe(
          true,
        );
      }
    }
    expect(surface(moving(ore, 'ore-dust')).opacity).toBeLessThan(0.4);
  });

  it('is deterministic per seed and tolerates invalid seeds', () => {
    const chunks = (seed: number): number[] =>
      Array.from(moving(createOreConveyor(seed), 'ore-chunks').instanceMatrix.array);
    expect(chunks(42)).toEqual(chunks(42));
    expect(chunks(42)).not.toEqual(chunks(43));
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -3.5])
      expect(chunks(seed).every((n) => Number.isFinite(n))).toBe(true);
  });
});

describe('createOreConveyor: motion', () => {
  it('carries a chunk up, drops it on the rollers, consumes it and returns it to the boot', () => {
    const ore = createOreConveyor(7);
    const chunkAfter = (from: number, to: number) => {
      run(ore, from, to, 1);
      return instance(moving(ore, 'ore-chunks'), 0);
    };
    const climbing = chunkAfter(0, 3);
    expect(climbing.scale).toBeGreaterThan(0.01);
    const cresting = chunkAfter(3, 5);
    expect(cresting.at.x).toBeGreaterThan(climbing.at.x);
    expect(cresting.at.z).toBeGreaterThan(climbing.at.z + 0.1);
    const gripped = chunkAfter(5, 6);
    expect(gripped.at.z).toBeLessThan(cresting.at.z - 0.1);
    expect(gripped.at.x).toBeGreaterThan(0.17);
    expect(gripped.at.x).toBeLessThan(0.28);
    expect(gripped.scale).toBeGreaterThan(0);
    expect(chunkAfter(6, 8).scale).toBe(0);
    const returned = chunkAfter(8, 13);
    expect(returned.scale).toBeCloseTo(climbing.scale, 5);
    expect(returned.at.x).toBeLessThan(-0.2);
  });

  it('counter-rotates the rollers so that both surfaces pull into the nip', () => {
    const ore = createOreConveyor(7),
      rollers = moving(ore, 'ore-rollers');
    run(ore, 0, 2, 1);
    const left = instance(rollers, 0),
      right = instance(rollers, 1);
    run(ore, 2, 2.1, 1);
    const leftTurn = Math.sin(instance(rollers, 0).spin - left.spin);
    expect(left.at.x).toBeLessThan(right.at.x);
    expect(leftTurn).toBeGreaterThan(0.05);
    expect(Math.sin(instance(rollers, 1).spin - right.spin)).toBeCloseTo(-leftTurn, 5);
  });

  it('reaches the same mechanical pose on slow and fast displays', () => {
    const slow = createOreConveyor(7),
      fast = createOreConveyor(7);
    run(slow, 0, 3, 0.8, 10);
    run(fast, 0, 3, 0.8, 144);
    for (const name of ['ore-chain', 'ore-sprockets', 'ore-rollers'] as const) {
      const expected = moving(fast, name).instanceMatrix.array;
      const drift = Array.from(moving(slow, name).instanceMatrix.array, (n, i) =>
        Math.abs(n - (expected[i] ?? Number.NaN)),
      );
      expect(Math.max(...drift)).toBeLessThan(1e-4);
    }
  });

  it('emits small puffs while crushing and none once stopped', () => {
    const ore = createOreConveyor(7),
      dust = moving(ore, 'ore-dust');
    let largest = 0;
    for (let i = 0; i <= 480; i++) {
      ore.tick(i / 60, 1, false);
      for (let k = 0; k < dust.count; k++) largest = Math.max(largest, instance(dust, k).scale);
    }
    expect(largest).toBeGreaterThan(0.005);
    expect(largest).toBeLessThanOrEqual(0.0201);
    run(ore, 8, 11, 0);
    expect(dust.visible).toBe(false);
  });

  it('parks at activity 0, stops uploading buffers and lights the beacon only then', () => {
    const ore = createOreConveyor(7);
    run(ore, 0, 6, 1);
    expect(beacon(ore)).toBeLessThan(0.1);
    run(ore, 6, 9, 0);
    const pose = snapshot(ore),
      uploads = versions(ore),
      levels: number[] = [];
    for (let i = 1; i <= 180; i++) {
      ore.tick(9 + i / 60, 0, false);
      levels.push(beacon(ore));
    }
    expect(snapshot(ore)).toEqual(pose);
    expect(versions(ore)).toEqual(uploads);
    expect(Math.min(...levels)).toBeGreaterThan(0.1);
    expect(Math.max(...levels)).toBeLessThan(2);
  });
});

describe('createOreConveyor: safety and ownership', () => {
  it('holds one still pose under reduced motion while keeping the status readable', () => {
    const ore = createOreConveyor(7);
    run(ore, 0, 6, 1);
    ore.tick(6.02, 1, true);
    const pose = snapshot(ore),
      uploads = versions(ore);
    for (let i = 0; i < 60; i++) ore.tick(7 + i, 1, true);
    expect(beacon(ore)).toBeLessThan(0.1);
    ore.tick(80, 0, true);
    const steady = beacon(ore);
    ore.tick(80.7, 0, true);
    expect(steady).toBeGreaterThan(0.5);
    expect(beacon(ore)).toBe(steady);
    expect(snapshot(ore)).toEqual(pose);
    expect(versions(ore)).toEqual(uploads);
    expect(moving(ore, 'ore-dust').visible).toBe(false);
  });

  it('ignores invalid input and bounds clock jumps', () => {
    const ore = createOreConveyor(7);
    run(ore, 0, 2, 1);
    const before = snapshot(ore),
      start = instance(moving(ore, 'ore-chain'), 3).at;
    for (const seconds of [Number.NaN, Number.POSITIVE_INFINITY, 1]) ore.tick(seconds, 1, false); // 1 rewinds the clock
    expect(snapshot(ore)).toEqual(before);
    ore.tick(1e6, 50, false);
    expect(instance(moving(ore, 'ore-chain'), 3).at.distanceTo(start)).toBeLessThan(0.036);
    for (const activity of [Number.NaN, Number.POSITIVE_INFINITY, -4]) run(ore, 1e6, 1e6 + 1, activity);
    expect(snapshot(ore).every((n) => Number.isFinite(n))).toBe(true);
    expect(beacon(ore)).toBeGreaterThan(0.1);
  });

  it('disposes everything it owns once, and nothing else', () => {
    const ore = createOreConveyor(7);
    const buffers = MOVING.map((name) => moving(ore, name).instanceMatrix.array);
    run(ore, 0, 1, 1);
    expect(MOVING.every((name, i) => moving(ore, name).instanceMatrix.array === buffers[i])).toBe(true);
    const owned = new Set<{ dispose(): unknown }>(MOVING.map((name) => moving(ore, name)));
    for (const mesh of meshes(ore)) owned.add(mesh.geometry).add(surface(mesh));
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const guestSpies = [vi.spyOn(guest.geometry, 'dispose'), vi.spyOn(guest.material, 'dispose')];
    const host = new Group().add(ore.group);
    ore.group.add(guest);
    ore.dispose();
    ore.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of guestSpies) expect(spy).not.toHaveBeenCalled();
    expect(host.children).toHaveLength(0);
    const pose = snapshot(ore);
    ore.tick(5, 1, false);
    expect(snapshot(ore)).toEqual(pose);
  });
});
