/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createYardTrolley } from './yardTrolley';
import type { YardStage, YardTrolley, YardTrolleyStatus } from './yardTrolley';

type YardMesh = Mesh<BufferGeometry, MeshStandardMaterial>;
type Step = readonly [
  time: number,
  stage: YardStage,
  carried: boolean,
  bridge: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
];

function part(yard: YardTrolley, name: string): Object3D {
  const found = yard.group.getObjectByName(name);
  if (!found) throw new Error(`missing part ${name}`);
  return found;
}
function pool(yard: YardTrolley, name: string): InstancedMesh {
  const found = part(yard, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
}
function meshes(root: Object3D): YardMesh[] {
  const found: YardMesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) found.push(object as YardMesh);
  });
  return found;
}
const status = (yard: YardTrolley): YardTrolleyStatus =>
  yard.group.userData['yardTrolley'] as YardTrolleyStatus;

/** Exact vertex bounds, including every instance. */
function bounds(root: Object3D): Box3 {
  root.updateWorldMatrix(true, true);
  const box = new Box3();
  const point = new Vector3();
  const world = new Matrix4();
  for (const mesh of meshes(root)) {
    const position = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.identity();
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, world);
      world.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1)
        box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(world));
    }
  }
  return box;
}
/** Everything visible that can move, as plain numbers. */
function snapshot(yard: YardTrolley): number[] {
  yard.group.updateMatrixWorld(true);
  return meshes(yard.group).flatMap((mesh) => [
    ...mesh.matrixWorld.elements,
    mesh.material.emissiveIntensity,
    ...(mesh instanceof InstancedMesh ? Array.from(mesh.instanceMatrix.array) : []),
  ]);
}
const largestGap = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.POSITIVE_INFINITY))), 0);

describe('createYardTrolley', () => {
  it('fills its patch and never leaves it during a full cycle', () => {
    const yard = createYardTrolley(7);
    for (let time = 0; time <= 80; time += 4) {
      yard.tick(time, 1, false);
      const { min, max } = bounds(yard.group);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y, max.z)).toBeGreaterThan(0.9);
    }
  });

  it('respects the draw call, triangle and material budget', () => {
    const all = meshes(createYardTrolley(7).group);
    const triangles = all.reduce(
      (sum, mesh) =>
        sum +
        ((mesh.geometry.getIndex()?.count ?? Number.NaN) / 3) *
          (mesh instanceof InstancedMesh ? mesh.count : 1),
      0,
    );
    expect(all.length).toBeLessThanOrEqual(10);
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(20000);
    const materials = [...new Set(all.map((mesh) => mesh.material))];
    expect(materials).toHaveLength(3);
    expect(materials.every((m) => m instanceof MeshStandardMaterial && !m.map && !m.transparent)).toBe(
      true,
    );
    expect(materials.filter((m) => m.emissive.getHex() !== 0)).toHaveLength(1);
  });

  it('picks, slews, seats and releases the section, then brings it back', () => {
    const quarter = Math.PI / 2;
    const steps: readonly Step[] = [
      [0, 'parked', false, 0, -0.25, -0.04, 0.062, 0],
      [11.5, 'tensioning', false, -0.25, -0.25, -0.04, 0.062, 0],
      [14.25, 'hoisting', true, -0.25, -0.25, -0.04, 0.211, 0],
      [20, 'transfer', true, 0, 0, 0, 0.36, quarter * 0.2752075],
      [25.2, 'transfer', true, 0.25, 0.25, 0.04, 0.36, quarter],
      [31, 'releasing', false, 0.25, 0.25, 0.04, 0.088, quarter],
      [34, 'clearing', false, 0.25, 0.25, 0.04, 0.088, quarter],
      [40, 'parked', false, 0, 0.25, 0.04, 0.088, quarter],
      [60, 'transfer', true, 0, 0, 0, 0.36, quarter * 0.7247925],
      [79.5, 'parked', false, 0, -0.25, -0.04, 0.062, 0],
    ];
    const yard = createYardTrolley(7);
    const section = part(yard, 'yard-section');
    for (const [time, stage, carried, bridge, x, y, z, yaw] of steps) {
      yard.tick(time, 1, false);
      expect(status(yard)).toMatchObject({ stage, carried });
      const actual = [
        part(yard, 'yard-bridge').position.x,
        ...section.position.toArray(),
        section.rotation.z,
      ];
      expect(largestGap(actual, [bridge, x, y, z, yaw]), `pose at ${time} s`).toBeLessThan(1e-5);
      expect(bounds(section).min.z).toBeCloseTo(z, 5);
    }
  });

  it('keeps sling length whether taut, slack or free', () => {
    const yard = createYardTrolley(7);
    const matrix = new Matrix4();
    const scale = new Vector3();
    for (const time of [0, 10.5, 14, 20, 32, 34]) {
      yard.tick(time, 1, false);
      let total = 0;
      for (let i = 4; i < 20; i += 1) {
        pool(yard, 'yard-rods').getMatrixAt(i, matrix);
        total += scale.setFromMatrixScale(matrix).z;
      }
      expect(Math.abs(total / 4 - 0.07)).toBeLessThan(0.0025);
    }
  });

  it('moves without jumps at 60 Hz, including across the loop', () => {
    const yard = createYardTrolley(7);
    const tracks = ['yard-section', 'yard-bridge', 'yard-spreader'].map((name) => {
      const { position } = part(yard, name);
      return { position, last: position.clone() };
    });
    let largest = 0;
    for (let frame = 1; frame <= 82 * 60; frame += 1) {
      yard.tick(frame / 60, 1, false);
      for (const { position, last } of tracks) {
        largest = Math.max(largest, last.distanceTo(position));
        last.copy(position);
      }
    }
    expect(largest).toBeGreaterThan(0.001);
    expect(largest).toBeLessThan(0.004);
  });

  it.each([1, 0.4])('reaches the same pose at any frame rate (activity %s)', (activity) => {
    const [fast, slow, single] = [
      createYardTrolley(3),
      createYardTrolley(3),
      createYardTrolley(3),
    ] as const;
    for (let frame = 1; frame <= 22 * 144; frame += 1) fast.tick(frame / 144, activity, false);
    for (let frame = 1; frame <= 22 * 4; frame += 1) slow.tick(frame / 4, activity, false);
    single.tick(22, activity, false);
    for (const yard of [fast, slow])
      expect(largestGap(snapshot(yard), snapshot(single))).toBeLessThan(1e-5);
  });

  it('parks at zero activity without abandoning a suspended load', () => {
    const yard = createYardTrolley(7);
    const initial = snapshot(yard);
    yard.tick(500, 0, false);
    expect(snapshot(yard)).toEqual(initial);
    yard.tick(520, 1, false);
    yard.tick(521, 0, false);
    expect(status(yard).carried).toBe(true);
    yard.tick(700, 0, false);
    expect(status(yard)).toEqual({ stage: 'parked', tension: 0, carried: false });
    expect(part(yard, 'yard-section').position.x).toBeCloseTo(0.25, 6);
    const parked = snapshot(yard);
    yard.tick(900, 0, false);
    expect(snapshot(yard)).toEqual(parked);
  });

  it('holds one still pose and a steady lamp under reduced motion', () => {
    const yard = createYardTrolley(7);
    yard.tick(9, 1, true);
    const still = snapshot(yard);
    const uploads = pool(yard, 'yard-rods').instanceMatrix.version;
    for (const time of [9.1, 20, 47, 300]) yard.tick(time, 0.6, true);
    expect(snapshot(yard)).toEqual(still);
    expect(pool(yard, 'yard-rods').instanceMatrix.version).toBe(uploads);
    expect(status(yard)).toMatchObject({ stage: 'lowering', tension: 1 });
    yard.tick(301, 0, true);
    expect(status(yard).stage).toBe('parked');
  });

  it('survives invalid input and creates no resources while running', () => {
    const yard = createYardTrolley(Number.NaN);
    const resources = (): unknown[] => [
      ...meshes(yard.group).map((mesh) => mesh.geometry),
      pool(yard, 'yard-rods').instanceMatrix.array,
    ];
    const before = resources();
    yard.tick(Number.NaN, 1, false);
    expect(status(yard).stage).toBe('parked');
    for (const activity of [9, 0.5, Number.NaN, -4, Number.POSITIVE_INFINITY]) {
      for (const time of [5, 20, Number.POSITIVE_INFINITY, -1e9, 1e300, -1e308, 1e308, 12]) {
        yard.tick(time, activity, false);
        expect(snapshot(yard).every(Number.isFinite)).toBe(true);
      }
    }
    expect(resources().every((resource, i) => resource === before[i])).toBe(true);
  });

  it('derives its wear from the seed alone', () => {
    const tints = (seed: number): number[] =>
      meshes(createYardTrolley(seed).group).flatMap((mesh) =>
        Array.from(mesh.geometry.getAttribute('color').array),
      );
    expect(tints(11)).toEqual(tints(11));
    expect(tints(12)).not.toEqual(tints(11));
  });

  it('disposes each owned resource once and nothing else', () => {
    const scene = new Scene();
    const foreign = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const yard = createYardTrolley(7);
    scene.add(foreign, yard.group);
    const [owned, untouched] = [vi.fn(), vi.fn()];
    const resources = new Set(meshes(yard.group).flatMap((mesh) => [mesh.geometry, mesh.material]));
    for (const resource of resources) (resource as BufferGeometry).addEventListener('dispose', owned);
    for (const name of ['yard-rods', 'yard-rollers']) pool(yard, name).addEventListener('dispose', owned);
    for (const resource of [foreign.geometry, foreign.material])
      (resource as BufferGeometry).addEventListener('dispose', untouched);
    yard.dispose();
    yard.dispose();
    expect(owned).toHaveBeenCalledTimes(resources.size + 2);
    expect(untouched).not.toHaveBeenCalled();
    expect(scene.children).toEqual([foreign, yard.group]);
    expect(yard.group.children).toHaveLength(0);
    expect(() => yard.tick(30, 1, false)).not.toThrow();
    expect(status(yard).stage).toBe('parked');
  });
});
