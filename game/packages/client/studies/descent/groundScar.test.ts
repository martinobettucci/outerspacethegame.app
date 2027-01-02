/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import {
  BoxGeometry,
  BufferAttribute,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Line,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  Raycaster,
  Sprite,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { groundScar } from './groundScar';
import type { GroundScar } from './groundScar';

const SEEDS = [0, 1, 7, 42, 1337, -5, 0.25, 2 ** 40];
const SOLIDS = [
  'scorch',
  'base',
  'ring',
  'barrel',
  'coals-core',
  'coals-spill',
  'plates',
  'shards',
];
const CLOSED_SOLIDS = SOLIDS;
const SETTLED = 0.4;
const COLD = 12;

const live: GroundScar[] = [];

function create(seed = 42): GroundScar {
  const scar = groundScar(seed);
  live.push(scar);
  return scar;
}

afterEach(() => {
  for (const scar of live.splice(0)) scar.dispose();
});

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function named(scar: GroundScar, name: string): Mesh {
  const object = scar.group.getObjectByName(name);
  if (!(object instanceof Mesh)) throw new Error(`missing mesh ${name}`);
  return object;
}

function instanced(scar: GroundScar, name: string): InstancedMesh {
  const mesh = named(scar, name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function standard(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) {
    throw new Error(`${mesh.name} is not a standard PBR material`);
  }
  return mesh.material;
}

function attribute(geometry: BufferGeometry, name: string): BufferAttribute {
  const found = geometry.getAttribute(name);
  if (!(found instanceof BufferAttribute)) throw new Error(`missing attribute ${name}`);
  return found;
}

function draws(mesh: Mesh): boolean {
  return mesh.visible && !(mesh instanceof InstancedMesh && mesh.count === 0);
}

function glowOf(scar: GroundScar, name: string): number {
  return standard(named(scar, name)).emissiveIntensity;
}

interface Extent {
  radius: number;
  low: number;
  high: number;
  finite: boolean;
}

/** Extent of the drawn vertices in the space of the group's parent. */
function extentOf(scar: GroundScar, meshes: readonly Mesh[] = meshesOf(scar.group)): Extent {
  scar.group.updateMatrixWorld(true);
  const extent: Extent = { radius: 0, low: Infinity, high: -Infinity, finite: true };
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const mesh of meshes) {
    if (!draws(mesh)) continue;
    const positions = attribute(mesh.geometry, 'position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else {
        matrix.copy(mesh.matrixWorld);
      }
      for (let i = 0; i < positions.count; i += 1) {
        point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
        if (!Number.isFinite(point.x + point.y + point.z)) extent.finite = false;
        extent.radius = Math.max(extent.radius, Math.hypot(point.x, point.z));
        extent.low = Math.min(extent.low, point.y);
        extent.high = Math.max(extent.high, point.y);
      }
    }
  }
  return extent;
}

/** Everything a renderer would observe that can change between ticks. */
function snapshot(scar: GroundScar): number[] {
  const values: number[] = [scar.group.visible ? 1 : 0];
  for (const mesh of meshesOf(scar.group)) {
    const material = standard(mesh);
    values.push(
      draws(mesh) ? 1 : 0,
      ...mesh.position.toArray(),
      mesh.quaternion.x,
      mesh.quaternion.y,
      mesh.quaternion.z,
      mesh.quaternion.w,
      material.emissiveIntensity,
      material.emissive.r,
      material.emissive.g,
      material.emissive.b,
      material.opacity,
    );
    if (mesh instanceof InstancedMesh) {
      values.push(mesh.count);
      values.push(...Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16));
      for (const candidate of Object.values(mesh.geometry.attributes)) {
        if (candidate instanceof InstancedBufferAttribute) {
          values.push(...Array.from(candidate.array).slice(0, mesh.count * candidate.itemSize));
        }
      }
    }
  }
  // Adding 0 folds -0 into 0, which toEqual would otherwise distinguish.
  return values.map((value) => value + 0);
}

function solidPose(scar: GroundScar): number[] {
  const values: number[] = [];
  for (const name of SOLIDS) {
    const mesh = named(scar, name);
    values.push(...mesh.position.toArray(), ...mesh.quaternion.toArray().map(Number));
    if (mesh instanceof InstancedMesh) values.push(...Array.from(mesh.instanceMatrix.array));
  }
  return values.map((value) => value + 0);
}

/** Total upload version of every buffer, to detect needless GPU transfers. */
function uploadVersions(scar: GroundScar): number {
  let total = 0;
  for (const mesh of meshesOf(scar.group)) {
    for (const name of Object.keys(mesh.geometry.attributes)) {
      total += attribute(mesh.geometry, name).version;
    }
    if (mesh instanceof InstancedMesh) total += mesh.instanceMatrix.version;
  }
  return total;
}

describe('groundScar visibility', () => {
  it('starts hidden and stays hidden before the damage', () => {
    const scar = create();
    expect(scar.group.visible).toBe(false);
    for (const age of [-0.0001, -1, -1e9, Number.NEGATIVE_INFINITY, Number.NaN]) {
      scar.tick(3, 5, false);
      expect(scar.group.visible).toBe(true);
      scar.tick(3, age, false);
      expect(scar.group.visible).toBe(false);
      scar.tick(3, 5, false);
      scar.tick(3, age, true);
      expect(scar.group.visible).toBe(false);
    }
  });

  it('appears exactly at age zero', () => {
    const scar = create();
    scar.tick(0, 0, false);
    expect(scar.group.visible).toBe(true);
    for (const name of SOLIDS) expect(draws(named(scar, name))).toBe(true);
  });
});

describe('groundScar physical sequence', () => {
  it('drops parts and clears low dust without any glow before 0.4 s', () => {
    const scar = create();
    for (const age of [0, 0.1, 0.2, 0.3, SETTLED]) {
      scar.tick(age, age, false);
      expect(draws(named(scar, 'embers'))).toBe(false);
      expect(glowOf(scar, 'coals-core')).toBe(0);
      expect(glowOf(scar, 'coals-spill')).toBe(0);
    }
    scar.tick(0.2, 0.2, false);
    const dust = named(scar, 'smoke');
    expect(draws(dust)).toBe(true);
    expect(extentOf(scar, [dust]).high).toBeLessThan(0.3);
  });

  it('lets the ring and barrel fall from above and then stop', () => {
    const scar = create();
    const ring = named(scar, 'ring');
    const barrel = named(scar, 'barrel');
    scar.tick(0, 0, false);
    const ringStart = ring.position.y;
    const barrelStart = barrel.position.y;
    expect(Math.abs(ring.quaternion.w)).toBeLessThan(0.999);
    scar.tick(0.2, 0.2, false);
    const ringMiddle = ring.position.y;
    scar.tick(SETTLED, SETTLED, false);
    expect(ringStart).toBeGreaterThan(ringMiddle);
    expect(ringMiddle).toBeGreaterThan(ring.position.y);
    expect(barrelStart).toBeGreaterThan(barrel.position.y);
    expect(ring.quaternion.w).toBeCloseTo(1, 10);
    expect(barrel.quaternion.w).toBeCloseTo(1, 10);
  });

  it('leaves the solids untouched from 0.4 s onward', () => {
    const scar = create();
    scar.tick(0, SETTLED, false);
    const rest = solidPose(scar);
    for (const age of [0.41, 1, 5, 11.9, COLD, 500, Number.POSITIVE_INFINITY]) {
      scar.tick(age, age, false);
      expect(solidPose(scar)).toEqual(rest);
    }
  });

  it('raises a smoke column with embers above the coals', () => {
    for (const seed of SEEDS) {
      const scar = create(seed);
      scar.tick(2, 2, false);
      expect(extentOf(scar, [named(scar, 'smoke')]).high).toBeGreaterThan(0.6);
      expect(instanced(scar, 'embers').count).toBeGreaterThan(0);
      expect(glowOf(scar, 'coals-core')).toBeGreaterThan(0.2);
    }
  });

  it('cools progressively to exactly zero', () => {
    const scar = create();
    for (const name of ['coals-core', 'coals-spill']) {
      const levels = [2, 6, 11, COLD].map((age) => {
        scar.tick(age, age, false);
        return glowOf(scar, name);
      });
      const [early = 0, middle = 0, late = 0, final = 1] = levels;
      expect(early).toBeGreaterThan(middle);
      expect(middle).toBeGreaterThan(late);
      expect(late).toBeGreaterThan(0);
      expect(final).toBe(0);
    }
  });

  it('cools each ember along the ramp as it ages', () => {
    const scar = create();
    const embers = instanced(scar, 'embers');
    const heat = attribute(embers.geometry, 'uv');
    scar.tick(2.5, 2.5, false);
    const levels = Array.from({ length: embers.count }, (_, i) => heat.getX(i));
    expect(levels.length).toBeGreaterThan(1);
    expect(new Set(levels).size).toBeGreaterThan(1);
    for (const level of levels) {
      expect(level).toBeGreaterThan(0);
      expect(level).toBeLessThan(1);
    }
  });

  it('remains a tall, wide, dark and unlit ruin once cold', () => {
    for (const seed of SEEDS) {
      const scar = create(seed);
      scar.tick(60, 60, false);
      expect(draws(named(scar, 'smoke'))).toBe(false);
      expect(draws(named(scar, 'embers'))).toBe(false);
      const extent = extentOf(scar);
      expect(extent.high).toBeGreaterThan(0.2);
      expect(extent.high).toBeLessThan(0.5);
      expect(extent.radius).toBeGreaterThan(0.4);
      for (const name of SOLIDS) {
        const mesh = named(scar, name);
        expect(draws(mesh)).toBe(true);
        const colors = Array.from(attribute(mesh.geometry, 'color').array);
        expect(colors.every((channel) => channel >= 0 && channel < 0.3)).toBe(true);
      }
    }
  });

  it('has no visible jump at its phase boundaries', () => {
    const scar = create();
    const ring = named(scar, 'ring');
    for (const boundary of [0.3, SETTLED, 8, COLD]) {
      scar.tick(1, boundary - 1e-5, false);
      const height = ring.position.y;
      const glow = glowOf(scar, 'coals-core');
      scar.tick(1, boundary + 1e-5, false);
      expect(Math.abs(ring.position.y - height)).toBeLessThan(1e-3);
      expect(Math.abs(glowOf(scar, 'coals-core') - glow)).toBeLessThan(1e-3);
    }
  });

  it('fades every puff in and out instead of popping', () => {
    const scar = create();
    const smoke = instanced(scar, 'smoke');
    const tint = attribute(smoke.geometry, 'color');
    let previous = 0;
    for (let age = 0; age <= COLD; age += 1 / 120) {
      scar.tick(age, age, false);
      let total = 0;
      for (let i = 0; i < smoke.count; i += 1) {
        expect(tint.getW(i)).toBeLessThanOrEqual(0.2);
        total += tint.getW(i);
      }
      expect(Math.abs(total - previous)).toBeLessThan(0.1);
      previous = total;
    }
  });
});

describe('groundScar playback', () => {
  const ages = [0, 0.05, 0.21, 0.33, 0.4, 0.8, 2.2, 4.7, 7.5, 9.9, 11.6, 12, 20];

  it('plays backward through exactly the same states', () => {
    const forward = create(9);
    const states = ages.map((age) => {
      forward.tick(age, age, false);
      return snapshot(forward);
    });
    const backward = create(9);
    const reversed = [...ages].reverse().map((age) => {
      backward.tick(age, age, false);
      return snapshot(backward);
    });
    expect(reversed.reverse()).toEqual(states);
  });

  it('reaches the same state at any frame rate', () => {
    const coarse = create(9);
    coarse.tick(3, 3, false);
    const fine = create(9);
    for (let frame = 0; frame < 720; frame += 1) fine.tick(frame / 240, frame / 240, false);
    fine.tick(3, 3, false);
    expect(snapshot(fine)).toEqual(snapshot(coarse));
  });

  it('is deterministic per seed and varies between seeds', () => {
    const first = create(11);
    const twin = create(11);
    const other = create(12);
    const fractional = create(11.5);
    for (const scar of [first, twin, other, fractional]) scar.tick(1.5, 1.5, false);
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(snapshot(other)).not.toEqual(snapshot(first));
    expect(snapshot(fractional)).not.toEqual(snapshot(first));
    const positions = (scar: GroundScar): number[] =>
      Array.from(attribute(named(scar, 'base').geometry, 'position').array);
    expect(positions(twin)).toEqual(positions(first));
    expect(positions(other)).not.toEqual(positions(first));
  });
});

describe('groundScar reduced motion', () => {
  it('shows one stable state for any age and clock', () => {
    const scar = create();
    scar.tick(0, 0, true);
    const stable = snapshot(scar);
    for (const [seconds, age] of [
      [1, 0.1],
      [2, 0.4],
      [3.7, 2],
      [9, 6],
      [40, 40],
    ] as const) {
      scar.tick(seconds, age, true);
      expect(snapshot(scar)).toEqual(stable);
    }
    expect(draws(named(scar, 'smoke'))).toBe(false);
    expect(draws(named(scar, 'embers'))).toBe(false);
    expect(glowOf(scar, 'coals-core')).toBe(0);
  });

  it('matches the cold ruin and can be toggled mid-sequence', () => {
    const scar = create();
    scar.tick(30, 30, false);
    const cold = snapshot(scar);
    scar.tick(2, 2, false);
    const smoking = snapshot(scar);
    scar.tick(2, 2, true);
    expect(snapshot(scar)).toEqual(cold);
    scar.tick(2, 2, false);
    expect(snapshot(scar)).toEqual(smoking);
  });
});

describe('groundScar geometry', () => {
  it('stays finite, above the board and inside the footprint', () => {
    for (const seed of SEEDS) {
      const scar = create(seed);
      for (const age of [0, 0.04, 0.12, 0.2, 0.28, 0.36, 0.4, 1, 2, 3.5, 6, 9, 11.5, 12]) {
        scar.tick(age, age, false);
        const extent = extentOf(scar);
        expect(extent.finite).toBe(true);
        expect(extent.radius).toBeLessThanOrEqual(0.5);
        expect(extent.low).toBeGreaterThanOrEqual(-1e-6);
        expect(extent.high).toBeLessThan(1.45);
      }
    }
  });

  it('builds closed, outward-facing solids with unit normals', () => {
    for (const seed of [1, 42, 1337]) {
      const scar = create(seed);
      for (const name of CLOSED_SOLIDS) {
        const geometry = named(scar, name).geometry;
        const positions = attribute(geometry, 'position');
        const normals = attribute(geometry, 'normal');
        const edges = new Map<string, number>();
        const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
        const cross = new Vector3();
        let volume = 0;
        let badNormals = 0;
        for (let i = 0; i < positions.count; i += 3) {
          corners.forEach((corner, k) => corner.fromBufferAttribute(positions, i + k));
          volume += corners[0].dot(cross.crossVectors(corners[1], corners[2]));
          const keys = corners.map((corner) => `${corner.x},${corner.y},${corner.z}`);
          for (let k = 0; k < 3; k += 1) {
            const from = keys[k] ?? '';
            const to = keys[(k + 1) % 3] ?? '';
            const forward = from < to;
            const key = forward ? `${from}|${to}` : `${to}|${from}`;
            edges.set(key, (edges.get(key) ?? 0) + (forward ? 1 : -1));
            cross.fromBufferAttribute(normals, i + k);
            if (Math.abs(cross.length() - 1) > 1e-3) badNormals += 1;
          }
        }
        expect(volume, `${name} volume`).toBeGreaterThan(0);
        expect(badNormals, `${name} normals`).toBe(0);
        const open = [...edges.values()].filter((balance) => balance !== 0);
        expect(open.length, `${name} open edges`).toBe(0);
      }
    }
  });

  it('punches a real hole through the armour plates', () => {
    const scar = create();
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const plate = new Mesh(named(scar, 'plates').geometry, material);
    const down = new Vector3(0, -1, 0);
    const hole = new Raycaster(new Vector3(0.012, 1, -0.005), down);
    const armour = new Raycaster(new Vector3(0.055, 1, 0.002), down);
    expect(hole.intersectObject(plate)).toHaveLength(0);
    expect(armour.intersectObject(plate).length).toBeGreaterThan(0);
    material.dispose();
  });

  it('uses volumes only: no sprites, points, lines or render hooks', () => {
    const scar = create();
    const untouched = new Mesh();
    scar.group.traverse((object) => {
      expect(object instanceof Sprite).toBe(false);
      expect(object instanceof Points).toBe(false);
      expect(object instanceof Line).toBe(false);
      expect(object.onBeforeRender).toBe(untouched.onBeforeRender);
    });
    for (const name of ['smoke', 'embers']) {
      const geometry = named(scar, name).geometry;
      geometry.computeBoundingBox();
      const size = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3();
      expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0.5);
    }
  });
});

describe('groundScar resources', () => {
  it('stays within twelve draws, including one shadow pass', () => {
    const scar = create();
    let peak = 0;
    for (let age = 0; age <= 13; age += 0.05) {
      scar.tick(age, age, false);
      const drawn = meshesOf(scar.group).filter(draws);
      expect(drawn.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
      const shadows = drawn.filter((mesh) => mesh.castShadow).length;
      peak = Math.max(peak, drawn.length + shadows);
    }
    expect(peak).toBeLessThanOrEqual(12);
    scar.tick(20, 20, false);
    expect(meshesOf(scar.group).filter(draws)).toHaveLength(8);
  });

  it('keeps every object, material and buffer for its whole life', () => {
    const scar = create();
    const collect = (): unknown[] =>
      meshesOf(scar.group).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...Object.keys(mesh.geometry.attributes).flatMap((name) => {
          const found = attribute(mesh.geometry, name);
          return [found, found.array];
        }),
        ...(mesh instanceof InstancedMesh ? [mesh.instanceMatrix, mesh.instanceMatrix.array] : []),
      ]);
    const before = collect();
    const materialVersions = meshesOf(scar.group).map((mesh) => standard(mesh).version);
    for (let frame = 0; frame < 900; frame += 1) scar.tick(frame / 60, frame / 60, false);
    const after = collect();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
    // A changed version would mean a shader recompilation.
    expect(meshesOf(scar.group).map((mesh) => standard(mesh).version)).toEqual(materialVersions);
  });

  it('uploads nothing once cold', () => {
    const scar = create();
    scar.tick(12, 12, false);
    const versions = uploadVersions(scar);
    for (let frame = 0; frame < 120; frame += 1) {
      scar.tick(12 + frame / 60, 12 + frame / 60, false);
    }
    expect(uploadVersions(scar)).toBe(versions);
  });

  it('does not re-upload settled fragments while smoking', () => {
    const scar = create();
    const plates = instanced(scar, 'plates');
    scar.tick(1, 1, false);
    const version = plates.instanceMatrix.version;
    for (let frame = 0; frame < 60; frame += 1) scar.tick(1, 1 + frame / 60, false);
    expect(plates.instanceMatrix.version).toBe(version);
  });

  it('keeps instances inside their culling volume', () => {
    const scar = create();
    const point = new Vector3();
    const matrix = new Matrix4();
    for (const age of [0, 0.1, 0.2, 0.4, 2, 5, 9]) {
      scar.tick(age, age, false);
      for (const name of ['plates', 'shards', 'smoke', 'embers']) {
        const mesh = instanced(scar, name);
        const bounds = mesh.boundingSphere;
        if (bounds === null) throw new Error(`${name} has no culling volume`);
        const positions = attribute(mesh.geometry, 'position');
        let outside = 0;
        for (let copy = 0; copy < mesh.count; copy += 1) {
          mesh.getMatrixAt(copy, matrix);
          for (let i = 0; i < positions.count; i += 1) {
            point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
            if (!bounds.containsPoint(point)) outside += 1;
          }
        }
        expect(outside, name).toBe(0);
      }
    }
  });
});

describe('groundScar safety', () => {
  it('accepts invalid seeds', () => {
    const reference = create(0);
    reference.tick(2, 2, false);
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0]) {
      const scar = create(seed);
      scar.tick(2, 2, false);
      expect(extentOf(scar).finite).toBe(true);
      expect(snapshot(scar)).toEqual(snapshot(reference));
    }
  });

  it('keeps glow finite and muted for any clock', () => {
    const scar = create();
    const clocks = [0, -7, 1e15, Number.MAX_VALUE, Number.NaN, Number.POSITIVE_INFINITY];
    for (const seconds of clocks) {
      for (const age of [0, 0.5, 0.9, 3, 8, 11.9]) {
        scar.tick(seconds, age, false);
        for (const name of ['coals-core', 'coals-spill', 'embers']) {
          const glow = glowOf(scar, name);
          expect(Number.isFinite(glow)).toBe(true);
          expect(glow).toBeGreaterThanOrEqual(0);
          expect(glow).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('never lets smoke or embers intercept picking', () => {
    const scar = create();
    scar.tick(2, 2, false);
    scar.group.updateMatrixWorld(true);
    const ray = new Raycaster();
    const down = new Vector3(0, -1, 0);
    const hits = new Set<string>();
    for (let x = -0.4; x <= 0.4; x += 0.1) {
      for (let z = -0.4; z <= 0.4; z += 0.1) {
        ray.set(new Vector3(x, 3, z), down);
        for (const hit of ray.intersectObject(scar.group, true)) hits.add(hit.object.name);
      }
    }
    expect(hits.has('scorch')).toBe(true);
    expect(hits.has('smoke')).toBe(false);
    expect(hits.has('embers')).toBe(false);
  });

  it('leaves the group transform to the caller', () => {
    const scar = create();
    scar.group.position.set(3, 1, -2);
    scar.group.rotation.y = 0.7;
    scar.group.scale.setScalar(2);
    for (const age of [-1, 0, 0.2, 3, 15]) scar.tick(age, age, false);
    expect(scar.group.position.toArray()).toEqual([3, 1, -2]);
    expect(scar.group.rotation.y).toBeCloseTo(0.7, 12);
    expect(scar.group.scale.toArray()).toEqual([2, 2, 2]);
  });
});

describe('groundScar disposal', () => {
  it('releases each owned resource exactly once', () => {
    const scar = create();
    scar.tick(2, 2, false);
    const resources = new Set<{ dispose(): unknown }>();
    for (const mesh of meshesOf(scar.group)) {
      const material = standard(mesh);
      resources.add(mesh.geometry);
      resources.add(material);
      if (material.emissiveMap !== null) resources.add(material.emissiveMap);
      if (mesh instanceof InstancedMesh) resources.add(mesh);
    }
    // 10 geometries, 6 materials, 1 ramp texture and 4 instance buffers.
    expect(resources.size).toBe(21);
    const spies = [...resources].map((resource) => vi.spyOn(resource, 'dispose'));
    scar.dispose();
    scar.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('spares foreign resources, the parent and sibling wrecks', () => {
    const scar = create(1);
    const sibling = create(1);
    const parent = new Group();
    parent.add(scar.group, sibling.group);
    const foreign = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    scar.group.add(foreign);
    const spies = [
      vi.spyOn(foreign.geometry, 'dispose'),
      vi.spyOn(foreign.material, 'dispose'),
      vi.spyOn(named(sibling, 'base').geometry, 'dispose'),
      vi.spyOn(standard(named(sibling, 'base')), 'dispose'),
    ];
    scar.dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(scar.group.parent).toBe(parent);
    expect(foreign.parent).toBe(scar.group);
    foreign.geometry.dispose();
    foreign.material.dispose();
  });

  it('stays hidden and inert afterwards', () => {
    const scar = create();
    scar.tick(2, 2, false);
    scar.dispose();
    const versions = uploadVersions(scar);
    expect(() => scar.tick(3, 3, false)).not.toThrow();
    expect(() => scar.tick(3, 3, true)).not.toThrow();
    expect(scar.group.visible).toBe(false);
    expect(uploadVersions(scar)).toBe(versions);
  });
});
