/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createVacuumBench, VACUUM_BENCH, type VacuumBench } from './vacuumBench';

const CYCLE = VACUUM_BENCH.cycleSeconds;
const PICK = new Vector3(...VACUUM_BENCH.pick);
const LOAD = new Vector3(...VACUUM_BENCH.load);

function meshesOf(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}
function piece(bench: VacuumBench, name: string): Mesh {
  const mesh = meshesOf(bench.group).find((candidate) => candidate.name === `vacuum-bench/${name}`);
  if (!mesh) throw new Error(`missing piece: ${name}`);
  return mesh;
}
/** World matrix of every copy of a mesh; a plain mesh has one. */
function placements(mesh: Mesh): Matrix4[] {
  return Array.from({ length: mesh instanceof InstancedMesh ? mesh.count : 1 }, (_, i) => {
    const matrix = new Matrix4();
    if (mesh instanceof InstancedMesh) mesh.getMatrixAt(i, matrix);
    return matrix.premultiply(mesh.matrixWorld);
  });
}
function points(bench: VacuumBench, name: string): Vector3[] {
  bench.group.updateMatrixWorld(true);
  return placements(piece(bench, name)).map((matrix) => new Vector3().setFromMatrixPosition(matrix));
}
/** Every sample, then both jaws. */
const pose = (bench: VacuumBench): Vector3[] => [
  ...points(bench, 'samples'),
  ...points(bench, 'blades').slice(0, 2),
];
function tool(bench: VacuumBench): Vector3 {
  const [left, right] = points(bench, 'blades');
  if (!left || !right) throw new Error('missing jaws');
  return left
    .add(right)
    .multiplyScalar(0.5)
    .sub(new Vector3(0, 0, 0.014));
}
const nearestSample = (bench: VacuumBench, target: Vector3): number =>
  Math.min(...points(bench, 'samples').map((point) => point.distanceTo(target)));
const largestMove = (a: readonly Vector3[], b: readonly Vector3[]): number =>
  Math.max(...a.map((point, i) => point.distanceTo(b[i] ?? new Vector3(Infinity, 0, 0))));
function glow(bench: VacuumBench): number {
  const mesh = piece(bench, 'discharge');
  return mesh.visible ? (mesh.material as MeshBasicMaterial).opacity : 0;
}
/** Everything a frame can show: all world matrices and the discharge level. */
function snapshot(bench: VacuumBench): number[] {
  bench.group.updateMatrixWorld(true);
  return [
    glow(bench),
    ...meshesOf(bench.group)
      .flatMap(placements)
      .flatMap((matrix) => matrix.elements),
  ];
}
const gap = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Infinity))), 0);

describe('vacuum bench: form and budget', () => {
  it('stays inside its patch through a whole cycle while filling most of it', () => {
    const bench = createVacuumBench(7);
    const point = new Vector3();
    for (let t = 0; t < CYCLE; t += 1.75) {
      bench.tick(t, 1, false);
      bench.group.updateMatrixWorld(true);
      const { min, max } = meshesOf(bench.group).reduce((box, mesh) => {
        const position = mesh.geometry.getAttribute('position');
        for (const matrix of placements(mesh)) {
          for (let i = 0; i < position.count; i++)
            box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
        }
        return box;
      }, new Box3());
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(max.z).toBeGreaterThan(0.95);
      expect(Math.min(max.x - min.x, max.y - min.y)).toBeGreaterThan(0.85);
    }
  });

  it('respects draw-call and triangle limits with sound, untextured geometry', () => {
    const { group } = createVacuumBench(7);
    const meshes = meshesOf(group);
    let triangles = 0;
    for (const mesh of meshes) {
      const index = Array.from(mesh.geometry.getIndex()?.array ?? []);
      const vertices = mesh.geometry.getAttribute('position').count;
      triangles += (index.length / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
      expect(index.length).toBeGreaterThan(0);
      expect(index.every((vertex) => vertex < vertices)).toBe(true);
      for (const name of ['position', 'normal', 'color']) {
        expect(
          Array.from(mesh.geometry.getAttribute(name).array).every((value) => Number.isFinite(value)),
        ).toBe(true);
      }
      const material = mesh.material as Material & { map?: unknown; transmission?: number };
      expect([material.map ?? null, material.transmission ?? 0]).toEqual([null, 0]);
    }
    expect(meshes.length).toBeLessThanOrEqual(10);
    expect(meshes.length + meshes.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(20000);
    group.traverse((object) => expect(object instanceof Group || object instanceof Mesh).toBe(true));
  });

  it('is reproducible for a seed and varies between seeds', () => {
    const paint = (seed: number): number[] =>
      Array.from(piece(createVacuumBench(seed), 'shell').geometry.getAttribute('color').array);
    expect(gap(paint(3), paint(3))).toBe(0);
    expect(gap(paint(3), paint(4))).toBeGreaterThan(0);
  });
});

describe('vacuum bench: loading sequence', () => {
  it('picks, carries, seats, exposes and returns one sample', () => {
    const bench = createVacuumBench(11);
    const parked = pose(bench);
    bench.tick(3, 1, false);
    const simmer = glow(bench);
    bench.tick(5.5, 1, false);
    expect(tool(bench).distanceTo(PICK)).toBeLessThan(1e-5);
    expect(nearestSample(bench, PICK)).toBeLessThan(1e-5);
    for (const t of [6.2, 8, 9.6, 19.9, 21, 22.7]) {
      bench.tick(t, 1, false);
      expect(nearestSample(bench, tool(bench))).toBeLessThan(1e-5);
    }
    bench.tick(15, 1, false);
    expect(nearestSample(bench, LOAD)).toBeLessThan(1e-5);
    expect(nearestSample(bench, PICK)).toBeGreaterThan(0.05);
    expect(tool(bench).distanceTo(LOAD)).toBeGreaterThan(0.1);
    expect(glow(bench)).toBeGreaterThan(simmer * 2);
    bench.tick(CYCLE - 0.1, 1, false);
    expect(largestMove(parked, pose(bench))).toBeLessThan(1e-5);
  });

  it('moves without jumps, keeps the arm rigid and the carousel still while it is served', () => {
    const bench = createVacuumBench(5);
    const [upperArm, forearm, carousel] = [
      piece(bench, 'upper-arm'),
      piece(bench, 'forearm'),
      piece(bench, 'carousel'),
    ];
    const angles: number[] = [];
    let before = pose(bench);
    for (let frame = 0; frame <= (CYCLE + 5) * 60; frame++) {
      bench.tick(frame / 60, 1, false);
      const after = pose(bench);
      expect(largestMove(before, after)).toBeLessThan(0.01);
      before = after;
      if (frame % 30 !== 0) continue;
      const elbow = upperArm.worldToLocal(forearm.getWorldPosition(new Vector3()));
      expect(elbow.distanceTo(new Vector3(0.17, 0, 0))).toBeLessThan(1e-5);
      expect(forearm.worldToLocal(tool(bench)).distanceTo(new Vector3(0.15, 0, 0))).toBeLessThan(1e-5);
      if (frame >= 4 * 60 && frame <= 24.5 * 60) angles.push(carousel.rotation.z);
    }
    expect(Math.max(...angles) - Math.min(...angles)).toBeLessThan(1e-9);
  });

  it('shows the same instant at any frame rate', () => {
    const [fast, slow] = [createVacuumBench(9), createVacuumBench(9)];
    for (let frame = 0; frame <= 2400; frame++) fast.tick(frame / 120, 0.95, false);
    for (const t of [0, 7.3, 20]) slow.tick(t, 0.95, false);
    expect(gap(snapshot(fast), snapshot(slow))).toBeLessThan(1e-5);
  });
});

describe('vacuum bench: status inputs', () => {
  it('stays parked and dark at zero activity', () => {
    const bench = createVacuumBench(2);
    const parked = snapshot(bench);
    for (const t of [0, 8, 15, 400]) {
      bench.tick(t, 0, false);
      expect(gap(parked, snapshot(bench))).toBe(0);
    }
    expect(glow(bench)).toBe(0);
  });

  it('completes a transfer before parking when activity falls to zero', () => {
    const bench = createVacuumBench(2);
    const parked = pose(bench);
    bench.tick(8, 1, false);
    bench.tick(8.1, 0, false);
    expect(glow(bench)).toBe(0);
    expect(nearestSample(bench, tool(bench))).toBeLessThan(1e-5);
    bench.tick(12, 0, false);
    expect(nearestSample(bench, LOAD)).toBeLessThan(1e-5);
    bench.tick(CYCLE + 8, 0, false);
    expect(largestMove(parked, pose(bench))).toBeLessThan(1e-9);
  });

  it('works a share of cycles equal to activity', () => {
    const bench = createVacuumBench(21);
    let loaded = 0;
    for (let cycle = 0; cycle < 40; cycle++) {
      bench.tick(cycle * CYCLE + 12, 0.5, false);
      if (nearestSample(bench, LOAD) < 1e-3) loaded++;
    }
    expect(Math.abs(loaded - 20)).toBeLessThanOrEqual(2);
  });

  it('holds one still picture under reduced motion and leaves it without a jump', () => {
    const bench = createVacuumBench(13);
    bench.tick(3, 0.7, true);
    const still = snapshot(bench);
    expect(glow(bench)).toBeGreaterThan(0);
    for (const t of [8, 15, 21, 90]) {
      bench.tick(t, 0.7, true);
      expect(gap(still, snapshot(bench))).toBe(0);
    }
    const parked = pose(bench);
    bench.tick(90.1, 1, false);
    expect(largestMove(parked, pose(bench))).toBe(0);
  });

  it('survives invalid inputs', () => {
    const bench = createVacuumBench(1);
    bench.tick(8, 1, false);
    const held = snapshot(bench);
    for (const t of [NaN, Infinity, -Infinity]) {
      bench.tick(t, 1, false);
      expect(gap(held, snapshot(bench))).toBe(0);
    }
    bench.tick(8, NaN, false);
    expect(glow(bench)).toBe(0);
    for (const [t, activity] of [
      [-5, 1],
      [1e300, 9],
      [40, -3],
    ] as const) {
      bench.tick(t, activity, false);
      expect(snapshot(bench).every((value) => Number.isFinite(value))).toBe(true);
    }
    for (const seed of [NaN, Infinity, -1, 1.5, 2 ** 40])
      expect(() => createVacuumBench(seed)).not.toThrow();
  });
});

describe('vacuum bench: ownership', () => {
  it('reuses every resource across ticks', () => {
    const bench = createVacuumBench(4);
    const resources = (): unknown[] =>
      meshesOf(bench.group).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : null,
      ]);
    const before = resources();
    for (let t = 0; t < 60; t += 0.7) bench.tick(t, 1, false);
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
  });

  it('releases its own resources exactly once and nothing of the host', () => {
    const bench = createVacuumBench(4);
    const disposables = new Set<{ dispose(): unknown }>(
      meshesOf(bench.group).flatMap((mesh) => [
        mesh.geometry,
        mesh.material as Material,
        ...(mesh instanceof InstancedMesh ? [mesh] : []),
      ]),
    );
    const spies = [...disposables].map((resource) => vi.spyOn(resource, 'dispose'));
    const host = new Group().add(bench.group);
    const guest = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const guestSpies = [vi.spyOn(guest.geometry, 'dispose'), vi.spyOn(guest.material, 'dispose')];
    bench.group.add(guest);
    bench.dispose();
    bench.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of guestSpies) expect(spy).not.toHaveBeenCalled();
    expect(bench.group.children.length === 1 && bench.group.children[0] === guest).toBe(true);
    expect(bench.group.parent === host).toBe(true);
    expect(() => bench.tick(10, 1, false)).not.toThrow();
  });
});
