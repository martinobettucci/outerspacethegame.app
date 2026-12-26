/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createTrainingRing, type TrainingRing } from './trainingRing';

const meshesOf = (ring: TrainingRing): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  ring.group.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
};
const named = (ring: TrainingRing, name: string): THREE.Mesh => {
  const object = ring.group.getObjectByName(name);
  if (!(object instanceof THREE.Mesh)) throw new Error(`missing mesh ${name}`);
  return object;
};
const pooled = (ring: TrainingRing, name: string): THREE.InstancedMesh => {
  const object = named(ring, name);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return object;
};
const matrixAt = (mesh: THREE.InstancedMesh, i: number): THREE.Matrix4 => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return matrix;
};
const POOLS = ['bank-yokes', 'bank-capsules', 'servo-gears', 'visit-lamps'];

/** Exact world bounds, instances included (Box3 would reuse cached instance bounds). */
function boundsOf(ring: TrainingRing): THREE.Box3 {
  const box = new THREE.Box3(),
    v = new THREE.Vector3();
  ring.group.updateMatrixWorld(true);
  for (const mesh of meshesOf(ring)) {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < (mesh instanceof THREE.InstancedMesh ? mesh.count : 1); i++) {
      const world = mesh.matrixWorld.clone();
      if (mesh instanceof THREE.InstancedMesh) world.multiply(matrixAt(mesh, i));
      for (let k = 0; k < position.count; k++)
        box.expandByPoint(v.fromBufferAttribute(position, k).applyMatrix4(world));
    }
  }
  return box;
}

const gimbal = (ring: TrainingRing) => ({
  canopy: named(ring, 'safety-canopy').rotation.x,
  outer: named(ring, 'gimbal-outer').rotation.x,
  middle: named(ring, 'gimbal-middle').rotation.z,
  pod: named(ring, 'capsule').rotation.x,
});
const station = (ring: TrainingRing, i: number) => {
  const yoke = matrixAt(pooled(ring, 'bank-yokes'), i);
  const tilt = yoke
    .clone()
    .invert()
    .multiply(matrixAt(pooled(ring, 'bank-capsules'), i)).elements;
  return { yaw: Math.atan2(yoke.elements[1]!, yoke.elements[0]!), pitch: Math.atan2(tilt[6]!, tilt[5]!) };
};
const isHome = (ring: TrainingRing, i: number): boolean => {
  const { yaw, pitch } = station(ring, i);
  return Math.abs(yaw) < 1e-3 && Math.abs(pitch) < 1e-3;
};
const pose = (ring: TrainingRing): number[] => [
  ...Object.values(gimbal(ring)).map((v) => v + 0),
  ...POOLS.slice(0, 3).flatMap((name) =>
    Array.from(pooled(ring, name).instanceMatrix.array, (v) => v + 0),
  ),
];
const lampLight = (ring: TrainingRing): number =>
  Array.from(pooled(ring, 'visit-lamps').instanceColor?.array ?? []).reduce((a, b) => a + b, 0);

describe('training ring model', () => {
  it('stays within the draw-call and triangle budgets', () => {
    const meshes = meshesOf(createTrainingRing(7));
    let triangles = 0;
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups).toHaveLength(0);
      triangles +=
        ((mesh.geometry.getIndex()?.count ?? 0) / 3) *
        (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
    }
    expect(meshes.length).toBeLessThan(11);
    expect(triangles).toBeGreaterThan(12_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('builds sound geometry: valid indices, unit normals, outward winding', () => {
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3(),
      n = new THREE.Vector3(),
      sum = new THREE.Vector3();
    for (const { geometry, name } of meshesOf(createTrainingRing(3))) {
      const position = geometry.getAttribute('position'),
        normal = geometry.getAttribute('normal');
      const index = Array.from(geometry.getIndex()?.array ?? []);
      let badNormals = 0,
        flipped = 0;
      for (let k = 0; k < normal.count; k++)
        if (!(Math.abs(n.fromBufferAttribute(normal, k).length() - 1) < 1e-3)) badNormals++;
      for (let k = 0; k < index.length; k += 3) {
        const [i, j, l] = [index[k]!, index[k + 1]!, index[k + 2]!];
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, j).sub(a);
        c.fromBufferAttribute(position, l).sub(a);
        sum
          .fromBufferAttribute(normal, i)
          .add(n.fromBufferAttribute(normal, j))
          .add(n.fromBufferAttribute(normal, l));
        if (!(b.cross(c).dot(sum) > 0)) flipped++;
      }
      expect(index.length, name).toBeGreaterThan(0);
      expect(
        index.reduce((x, y) => Math.max(x, y), 0),
        name,
      ).toBeLessThan(position.count);
      expect({ name, badNormals, flipped }).toEqual({ name, badNormals: 0, flipped: 0 });
    }
  });

  it('fills the patch at rest and never leaves it while moving', () => {
    for (const seed of [1, 42]) {
      const ring = createTrainingRing(seed);
      const size = boundsOf(ring).getSize(new THREE.Vector3());
      expect(size.x).toBeGreaterThan(0.94);
      expect(size.y).toBeGreaterThan(0.94);
      expect(size.z).toBeGreaterThan(0.9);
      const swept = new THREE.Box3();
      for (let t = 0; t < 36; t += 1.7) {
        ring.tick(t, 1, false);
        swept.union(boundsOf(ring));
      }
      expect(Math.min(swept.min.x, swept.min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(swept.max.x, swept.max.y)).toBeLessThanOrEqual(0.5);
      expect(swept.min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(swept.max.z).toBeLessThanOrEqual(1.05);
    }
  });

  it('keeps nested gimbal parts clear of each other at any angle', () => {
    const ring = createTrainingRing(5);
    // Radii from the pivot, ignoring the bearing zone around the shared axis.
    const radii = (name: string, axis: 'x' | 'z', bearing: number): number[] => {
      const position = named(ring, name).geometry.getAttribute('position'),
        v = new THREE.Vector3(),
        out: number[] = [];
      for (let k = 0; k < position.count; k++) {
        v.fromBufferAttribute(position, k);
        if (Math.sqrt(v.lengthSq() - v[axis] ** 2) > bearing) out.push(v.length());
      }
      return out.sort((p, q) => p - q);
    };
    for (const [inner, outer, axis, bearing] of [
      ['capsule', 'gimbal-middle', 'x', 0.04],
      ['gimbal-middle', 'gimbal-outer', 'z', 0.03],
      ['gimbal-outer', 'safety-canopy', 'x', 0.13],
    ] as const) {
      expect(radii(inner, axis, bearing).at(-1)!, inner).toBeLessThan(radii(outer, axis, bearing)[0]!);
    }
  });
});

describe('training ring motion', () => {
  it('shuts the canopy, runs the three axes, then returns to service', () => {
    const ring = createTrainingRing(11);
    ring.tick(1.5, 1, false);
    expect(gimbal(ring).canopy).toBeCloseTo(0.48, 5);
    expect(gimbal(ring).outer).toBeCloseTo(0, 9);
    ring.tick(6.5, 1, false);
    expect(gimbal(ring).outer).toBeGreaterThan(0.8);
    expect(gimbal(ring).middle).toBeCloseTo(0, 9);
    ring.tick(17.5, 1, false);
    expect(gimbal(ring).canopy).toBeCloseTo(0.96, 9);
    expect(gimbal(ring).outer).toBeLessThan(-0.4);
    expect(Math.abs(gimbal(ring).middle)).toBeGreaterThan(1.1);
    expect(gimbal(ring).pod).toBeGreaterThan(0.4);
    ring.tick(30, 1, false);
    for (const angle of Object.values(gimbal(ring))) expect(angle).toBeCloseTo(0, 9);
  });

  it('never moves a ring under an open canopy, and keeps servo speeds plausible', () => {
    const ring = createTrainingRing(12),
      dt = 1 / 240;
    let unsafe = 0,
      fastest = 0,
      last = Object.values(gimbal(ring));
    for (let t = 0; t <= 33; t += dt) {
      ring.tick(t, 1, false);
      const now = gimbal(ring),
        values = Object.values(now);
      if (Math.abs(now.outer) + Math.abs(now.middle) + Math.abs(now.pod) > 1e-6 && now.canopy < 0.959)
        unsafe++;
      values.forEach((v, i) => {
        fastest = Math.max(fastest, Math.abs(v - last[i]!) / dt);
      });
      last = values;
    }
    expect(unsafe).toBe(0);
    expect(fastest).toBeGreaterThan(0.3);
    expect(fastest).toBeLessThan(1.5);
  });

  it('staggers dual-axis stations and always leaves one in service', () => {
    const ring = createTrainingRing(21);
    const onsets = new Map<number, number>(),
      wasHome = [false, false, false, false],
      reach = wasHome.map(() => ({ yaw: 0, pitch: 0 }));
    for (let t = 0; t < 36; t += 0.1) {
      ring.tick(t, 1, false);
      const home = wasHome.map((_, i) => isHome(ring, i));
      expect(home.some(Boolean), `t=${t}`).toBe(true);
      home.forEach((still, i) => {
        const { yaw, pitch } = station(ring, i),
          peak = reach[i]!;
        peak.yaw = Math.max(peak.yaw, Math.abs(yaw));
        peak.pitch = Math.max(peak.pitch, Math.abs(pitch));
        if (wasHome[i] && !still && !onsets.has(i)) onsets.set(i, t % 18);
        wasHome[i] = still;
      });
    }
    const starts = [...onsets.values()].sort((p, q) => p - q);
    expect(starts).toHaveLength(4);
    starts.forEach((start, i) => expect((starts[i + 1] ?? starts[0]! + 18) - start).toBeGreaterThan(3));
    for (const { yaw, pitch } of reach) {
      expect(yaw).toBeGreaterThan(0.9);
      expect(pitch).toBeGreaterThan(0.5);
    }
  });

  it('counter-rotates meshed servo gears with the outer ring', () => {
    const ring = createTrainingRing(4);
    ring.tick(8, 1, false);
    const angle = (i: number): number => {
      const e = matrixAt(pooled(ring, 'servo-gears'), i).elements;
      return Math.atan2(e[2]!, e[1]!);
    };
    expect(angle(0)).toBeCloseTo(gimbal(ring).outer, 5);
    expect(angle(1)).toBeCloseTo(Math.PI / 12 - gimbal(ring).outer, 5);
  });

  it('depends on inputs only: seeks, seeds and activity scale predictably', () => {
    const played = createTrainingRing(9),
      sought = createTrainingRing(9),
      other = createTrainingRing(10);
    for (let t = 0; t < 17; t += 0.37) played.tick(t, 1, false);
    for (const ring of [played, sought, other]) ring.tick(17.25, 1, false);
    expect(pose(played)).toEqual(pose(sought));
    expect(pose(other)).not.toEqual(pose(sought));
    const full = Math.abs(gimbal(sought).middle);
    sought.tick(17.25, 0.5, false);
    expect(Math.abs(gimbal(sought).middle)).toBeCloseTo(full / 2, 9);
  });
});

describe('training ring safety and ownership', () => {
  it('parks at zero activity and holds still under reduced motion, without uploads', () => {
    const ring = createTrainingRing(2),
      home = pose(ring),
      dim = lampLight(ring);
    ring.tick(8, 1, false);
    expect(pose(ring)).not.toEqual(home);
    ring.tick(9, 0, false);
    expect(pose(ring)).toEqual(home);
    ring.tick(10, 1, true);
    expect(pose(ring)).toEqual(home);
    expect(lampLight(ring)).toBeGreaterThan(dim);
    const colors = Array.from(pooled(ring, 'visit-lamps').instanceColor!.array);
    const versions = () =>
      POOLS.map((name) => [
        pooled(ring, name).instanceMatrix.version,
        pooled(ring, name).instanceColor?.version,
      ]);
    const before = versions();
    for (let t = 11; t < 40; t += 0.5) ring.tick(t, 1, true);
    expect(versions()).toEqual(before);
    expect(Array.from(pooled(ring, 'visit-lamps').instanceColor!.array)).toEqual(colors);
  });

  it('survives invalid inputs', () => {
    for (const seed of [NaN, Infinity, -5, 1e12, 0.5])
      expect(pose(createTrainingRing(seed)).every(Number.isFinite)).toBe(true);
    const ring = createTrainingRing(6),
      home = pose(ring);
    ring.tick(8, 1, false);
    const moving = pose(ring);
    for (const seconds of [NaN, Infinity, -Infinity]) {
      ring.tick(seconds, 1, false);
      expect(pose(ring)).toEqual(moving);
    }
    ring.tick(8, 25, false);
    expect(pose(ring)).toEqual(moving);
    for (const seconds of [-1234.5, 1e300]) {
      ring.tick(seconds, 1, false);
      expect(pose(ring).every(Number.isFinite)).toBe(true);
    }
    for (const activity of [NaN, -3, Infinity]) {
      ring.tick(8, activity, false);
      expect(pose(ring)).toEqual(home);
    }
  });

  it('reuses its resources and frees each exactly once, leaving foreign ones alone', () => {
    const scene = new THREE.Scene(),
      ring = createTrainingRing(8),
      neighbour = createTrainingRing(8);
    const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const resources = new Set<{ dispose(): void }>();
    for (const mesh of meshesOf(ring)) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      for (const item of [
        mesh.geometry,
        material,
        material.map,
        material.roughnessMap,
        material.metalnessMap,
      ])
        if (item) resources.add(item);
      if (mesh instanceof THREE.InstancedMesh) resources.add(mesh);
    }
    const buffers = POOLS.map((name) => pooled(ring, name).instanceMatrix.array);
    for (let t = 0; t < 20; t += 0.5) ring.tick(t, 1, false);
    POOLS.forEach((name, i) => expect(pooled(ring, name).instanceMatrix.array).toBe(buffers[i]));
    const spies = [...resources].map((item) => vi.spyOn(item, 'dispose'));
    const foreign = [guest.geometry, guest.material, named(neighbour, 'capsule').geometry].map((item) =>
      vi.spyOn(item, 'dispose'),
    );
    scene.add(ring.group, neighbour.group);
    ring.group.add(guest);
    ring.dispose();
    ring.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of foreign) expect(spy).not.toHaveBeenCalled();
    expect(scene.children).toEqual([neighbour.group]);
    const frozen = pose(ring);
    ring.tick(8, 1, false);
    expect(pose(ring)).toEqual(frozen);
  });
});
