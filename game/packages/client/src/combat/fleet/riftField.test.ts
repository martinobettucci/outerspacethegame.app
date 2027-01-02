/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Raycaster,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  createRiftField,
  RIFT_CEILING,
  RIFT_CLEARANCE,
  RIFT_ORBIT_PERIOD,
  type RiftField,
} from './riftField';

const SEEDS = [1, 7, 2024, -3.5];
const QUARTER = RIFT_ORBIT_PERIOD / 4;
const TIMES = [0, 5, QUARTER, 2 * QUARTER, 3 * QUARTER, RIFT_ORBIT_PERIOD, 1000.5, 86_400];

interface Pose {
  position: Vector3;
  rotation: Quaternion;
  radius: number;
}

const meshesOf = (field: RiftField): InstancedMesh[] =>
  field.group.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh);

function layerOf(field: RiftField, name: string): InstancedMesh {
  const mesh = meshesOf(field).find((candidate) => candidate.name === `rift-${name}`);
  if (!mesh) throw new Error(`Missing layer ${name}`);
  return mesh;
}

function materialOf(mesh: InstancedMesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not PBR`);
  return mesh.material;
}

function posesOf(mesh: InstancedMesh): Pose[] {
  const matrix = new Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    const [position, rotation, scale] = [new Vector3(), new Quaternion(), new Vector3()];
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(position, rotation, scale);
    return { position, rotation, radius: Math.max(scale.x, scale.y, scale.z) };
  });
}

function posesAt(field: RiftField, name: string, seconds: number): Pose[] {
  field.tick(seconds, false);
  return posesOf(layerOf(field, name));
}

function item<T>(items: readonly T[], index: number): T {
  const value = items[index];
  if (value === undefined) throw new RangeError(`No item ${index}`);
  return value;
}

const snapshot = (field: RiftField): number[] =>
  meshesOf(field).flatMap((mesh) => Array.from(mesh.instanceMatrix.array));
const uploads = (field: RiftField): number[] => meshesOf(field).map((mesh) => mesh.instanceMatrix.version);
const giantsOf = (field: RiftField): Pose[] => [
  ...posesOf(layerOf(field, 'quarry')),
  ...posesOf(layerOf(field, 'boulder')),
];

describe('rift field resources', () => {
  it.each(SEEDS)('stays within nine draw calls and 20k triangles for seed %s', (seed) => {
    const field = createRiftField(seed);
    const meshes = meshesOf(field);
    // Every descendant is an instanced mesh: no light, sprite, line or point cloud slips into the scene.
    const descendants: Object3D[] = [];
    field.group.traverse((child) => {
      if (child !== field.group) descendants.push(child);
    });
    expect(descendants).toHaveLength(meshes.length);
    expect(meshes.length).toBeLessThanOrEqual(9);
    const triangles = meshes.reduce(
      (sum, mesh) => sum + (mesh.geometry.getAttribute('position').count / 3) * mesh.count,
      0,
    );
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
    field.dispose();
  });

  it('uses opaque, texture-free, non-emissive PBR materials', () => {
    const field = createRiftField(3);
    for (const material of meshesOf(field).map(materialOf)) {
      expect(material.transparent).toBe(false);
      expect(material.map).toBeNull();
      expect(material.emissive.getHex()).toBe(0);
    }
    expect(materialOf(layerOf(field, 'inclusion')).metalness).toBeGreaterThan(
      materialOf(layerOf(field, 'quarry')).metalness,
    );
    field.dispose();
  });

  it.each(SEEDS)('builds closed outward-facing solids inside the unit sphere for seed %s', (seed) => {
    const field = createRiftField(seed);
    for (const { geometry, name } of meshesOf(field)) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
      let volume = 0;
      let furthest = 0;
      let worstNormal = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1);
        c.fromBufferAttribute(position, i + 2);
        furthest = Math.max(furthest, a.length(), b.length(), c.length());
        volume += a.dot(b.cross(c)) / 6;
        worstNormal = Math.max(worstNormal, Math.abs(a.fromBufferAttribute(normal, i).length() - 1));
      }
      expect(volume, name).toBeGreaterThan(0);
      expect(furthest, name).toBeLessThanOrEqual(1.00001);
      expect(worstNormal, name).toBeLessThan(0.001);
    }
    field.dispose();
  });

  it('exposes ore seams on quarried rocks only', () => {
    const field = createRiftField(11);
    const oreVertices = (name: string): number => {
      const color = layerOf(field, name).geometry.getAttribute('color');
      return Array.from({ length: color.count }, (_, i) => color.getX(i) / color.getZ(i)).filter(
        (warmth) => warmth > 2,
      ).length;
    };
    expect(oreVertices('quarry')).toBeGreaterThan(0);
    expect(oreVertices('boulder')).toBe(0);
    field.dispose();
  });

  it('never intercepts pointer picks', () => {
    const field = createRiftField(5);
    const target = item(posesOf(layerOf(field, 'quarry')), 0).position;
    const ray = new Raycaster(target.clone().add(new Vector3(0, 10, 0)), new Vector3(0, -1, 0));
    expect(ray.intersectObject(field.group, true)).toEqual([]);
    field.dispose();
  });
});

describe('rift field seeding', () => {
  it('repeats a seed exactly and separates neighbouring or fractional seeds', () => {
    const layout = (seed: number) => snapshot(createRiftField(seed));
    expect(layout(42)).toEqual(layout(42));
    expect(layout(42)).not.toEqual(layout(43));
    expect(layout(0.25)).not.toEqual(layout(0.5));
  });

  it.each([Number.NaN, Infinity, -Infinity, -0])('treats seed %s as zero', (seed) => {
    expect(snapshot(createRiftField(seed))).toEqual(snapshot(createRiftField(0)));
  });

  it.each([Number.MAX_VALUE, Number.MIN_VALUE, -1e15])('stays finite for extreme seed %s', (seed) => {
    expect(snapshot(createRiftField(seed)).every(Number.isFinite)).toBe(true);
  });
});

describe('rift field composition', () => {
  it.each(SEEDS)('keeps the board volume clear at every time for seed %s', (seed) => {
    const field = createRiftField(seed);
    const { halfWidth, halfDepth, floor } = RIFT_CLEARANCE;
    for (const seconds of TIMES) {
      field.tick(seconds, false);
      const intruders = meshesOf(field).flatMap((mesh) =>
        posesOf(mesh)
          .filter(({ position, radius }) => {
            const beside =
              Math.abs(position.x) - radius >= halfWidth || Math.abs(position.z) - radius >= halfDepth;
            return position.y + radius > (beside ? RIFT_CEILING : floor);
          })
          .map(({ position }) => ({ layer: mesh.name, seconds, position })),
      );
      expect(intruders).toEqual([]);
    }
    field.dispose();
  });

  it.each(SEEDS)('puts separate large rocks at all four corners for seed %s', (seed) => {
    const field = createRiftField(seed);
    for (const seconds of TIMES) {
      field.tick(seconds, false);
      const giants = giantsOf(field);
      const corners = new Set(
        giants.map(({ position }) => `${Math.sign(position.x)},${Math.sign(position.z)}`),
      );
      expect(corners.size).toBe(4);
      giants.forEach((giant, i) =>
        giants.slice(i + 1).forEach((other) => {
          expect(giant.position.distanceTo(other.position)).toBeGreaterThan(giant.radius + other.radius);
        }),
      );
    }
    field.dispose();
  });
});

describe('rift field motion', () => {
  it('drifts every shard along a closed two-to-one ellipse', () => {
    const field = createRiftField(9);
    const samples = [0, 1, 2, 3, 4].map((quarter) => posesAt(field, 'shard', quarter * QUARTER));
    item(samples, 0).forEach(({ position: start }, i) => {
      const at = (quarter: number) => item(item(samples, quarter), i).position;
      const centre = start.clone().add(at(2)).multiplyScalar(0.5);
      expect(at(1).add(at(3)).multiplyScalar(0.5).distanceTo(centre)).toBeLessThan(1e-4);
      expect(at(4).distanceTo(start)).toBeLessThan(1e-4);
      const semiAxis = (point: Vector3) => Math.hypot((point.x - centre.x) / 2, point.z - centre.z);
      expect(semiAxis(start)).toBeGreaterThan(0.19);
      expect(semiAxis(at(2))).toBeCloseTo(semiAxis(start), 3);
    });
    for (const [i, { position }] of posesAt(field, 'shard', QUARTER).entries()) {
      expect(position.distanceTo(item(item(samples, 0), i).position)).toBeGreaterThan(0.2);
    }
    field.dispose();
  });

  it('tumbles fragments at a constant rate without deforming them', () => {
    const field = createRiftField(9);
    const [start, middle, end] = [
      posesAt(field, 'chunk', 0),
      posesAt(field, 'chunk', 4),
      posesAt(field, 'chunk', 8),
    ];
    start.forEach((pose, i) => {
      const first = pose.rotation.angleTo(item(middle, i).rotation);
      expect(first).toBeGreaterThan(0.1);
      expect(item(middle, i).rotation.angleTo(item(end, i).rotation)).toBeCloseTo(first, 3);
      expect(item(end, i).radius).toBeCloseTo(pose.radius, 5);
    });
    field.dispose();
  });

  it('keeps inclusions embedded in their host rock', () => {
    const field = createRiftField(21);
    const hosts = giantsOf(field);
    const mounts = posesOf(layerOf(field, 'inclusion')).map(({ position }) => {
      const host = hosts.findIndex((giant) => giant.position.distanceTo(position) <= giant.radius);
      return { host, distance: item(hosts, host).position.distanceTo(position) };
    });
    for (const seconds of TIMES) {
      const inclusions = posesAt(field, 'inclusion', seconds);
      const giants = giantsOf(field);
      mounts.forEach(({ host, distance }, i) => {
        expect(item(giants, host).position.distanceTo(item(inclusions, i).position)).toBeCloseTo(
          distance,
          4,
        );
      });
    }
    field.dispose();
  });

  it('reaches the same pose at any frame rate and moves gently between frames', () => {
    const [fast, slow] = [createRiftField(4), createRiftField(4)];
    let previous = meshesOf(fast).flatMap(posesOf);
    for (let frame = 1; frame <= 144; frame += 1) {
      fast.tick(frame / 144, false);
      const current = meshesOf(fast).flatMap(posesOf);
      const largest = current.reduce(
        (most, pose, i) => Math.max(most, pose.position.distanceTo(item(previous, i).position)),
        0,
      );
      expect(largest).toBeLessThan(0.005);
      previous = current;
    }
    slow.tick(30, false);
    slow.tick(1, false);
    expect(snapshot(slow)).toEqual(snapshot(fast));
    fast.dispose();
    slow.dispose();
  });

  it('holds its pose on non-finite times and bounds the others', () => {
    const field = createRiftField(6);
    const origin = snapshot(field);
    field.tick(12, false);
    const [held, versions] = [snapshot(field), uploads(field)];
    for (const seconds of [Number.NaN, Infinity, -Infinity]) field.tick(seconds, false);
    expect(snapshot(field)).toEqual(held);
    expect(uploads(field)).toEqual(versions);
    field.tick(-50, false);
    expect(snapshot(field)).toEqual(origin);
    field.tick(Number.MAX_VALUE, false);
    expect(snapshot(field).every(Number.isFinite)).toBe(true);
    field.dispose();
  });

  it('shows one still pose under reduced motion, then resumes on time', () => {
    const [field, reference] = [createRiftField(8), createRiftField(8)];
    const still = snapshot(field);
    field.tick(33, false);
    expect(snapshot(field)).not.toEqual(still);
    field.tick(34, true);
    expect(snapshot(field)).toEqual(still);
    const versions = uploads(field);
    for (const seconds of [35, 500, Number.NaN, -1]) field.tick(seconds, true);
    expect(snapshot(field)).toEqual(still);
    expect(uploads(field)).toEqual(versions);
    field.tick(40, false);
    reference.tick(40, false);
    expect(snapshot(field)).toEqual(snapshot(reference));
    field.dispose();
    reference.dispose();
  });

  it('reuses its meshes and buffers across ticks', () => {
    const field = createRiftField(2);
    const resources = () =>
      meshesOf(field).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.instanceMatrix,
        mesh.instanceMatrix.array,
        mesh.instanceColor,
      ]);
    const before = resources();
    for (const seconds of TIMES) field.tick(seconds, false);
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
    field.dispose();
  });
});

describe('rift field disposal', () => {
  it('releases each owned resource once and nothing else', () => {
    const field = createRiftField(13);
    const [parent, foreign] = [new Group(), new Object3D()];
    parent.add(field.group);
    field.group.add(foreign);
    const meshes = meshesOf(field);
    const releases = [
      ...meshes.map((mesh) => vi.spyOn(mesh, 'dispose')),
      ...[...new Set(meshes.map((mesh) => mesh.geometry))].map((geometry) =>
        vi.spyOn(geometry, 'dispose'),
      ),
      ...[...new Set(meshes.map(materialOf))].map((material) => vi.spyOn(material, 'dispose')),
    ];
    field.dispose();
    field.dispose();
    for (const release of releases) expect(release).toHaveBeenCalledTimes(1);
    expect(field.group.children).toEqual([foreign]);
    expect(field.group.parent).toBe(parent);
  });

  it('ignores ticks after disposal and leaves other fields alive', () => {
    const [gone, alive] = [createRiftField(1), createRiftField(1)];
    const [mesh] = meshesOf(gone);
    if (!mesh) throw new Error('Expected a mesh');
    gone.dispose();
    const { version } = mesh.instanceMatrix;
    expect(() => gone.tick(10, false)).not.toThrow();
    expect(mesh.instanceMatrix.version).toBe(version);
    const before = snapshot(alive);
    alive.tick(10, false);
    expect(snapshot(alive)).not.toEqual(before);
    alive.dispose();
  });
});
