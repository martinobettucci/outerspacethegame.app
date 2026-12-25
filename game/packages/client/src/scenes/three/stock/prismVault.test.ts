/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Texture,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PRISM_VAULT_BOUNDS,
  PRISM_VAULT_DRAW_CALLS,
  PRISM_VAULT_LOOP_SECONDS,
  prismVault,
} from './prismVault';
import type { PrismVariant, PrismVault } from './prismVault';

const VARIANTS: readonly PrismVariant[] = ['hot', 'cold', 'temperate', 'nox'];
const EPSILON = 1e-5;
const live: PrismVault[] = [];

function create(seed = 7, variant: PrismVariant = 'temperate'): PrismVault {
  const vault = prismVault(seed, variant);
  live.push(vault);
  return vault;
}

afterEach(() => {
  for (const vault of live.splice(0)) vault.dispose();
});

function part(vault: PrismVault, name: string): Object3D {
  const found = vault.group.getObjectByName(`prism-vault/${name}`);
  if (found === undefined) throw new Error(`missing part: ${name}`);
  return found;
}

function meshPart(vault: PrismVault, name: string): Mesh {
  const found = part(vault, name);
  if (!(found instanceof Mesh)) throw new Error(`not a mesh: ${name}`);
  return found;
}

function instancedPart(vault: PrismVault, name: string): InstancedMesh {
  const found = part(vault, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`not instanced: ${name}`);
  return found;
}

function meshes(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function materialOf(mesh: Mesh): Material {
  const material: unknown = mesh.material;
  if (!(material instanceof Material)) throw new Error(`${mesh.name} uses several materials`);
  return material;
}

function attribute(geometry: BufferGeometry, name: string): BufferAttribute {
  const found: unknown = geometry.getAttribute(name);
  if (!(found instanceof BufferAttribute)) throw new Error(`missing attribute: ${name}`);
  return found;
}

function sameValues(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

function drawnVertices(mesh: Mesh): number {
  return Math.min(attribute(mesh.geometry, 'position').count, mesh.geometry.drawRange.count);
}

/** Exact bounds of what is drawn: draw ranges, visibility and instances included. */
function measure(vault: PrismVault): Box3 {
  vault.group.updateMatrixWorld(true);
  const box = new Box3();
  const point = new Vector3();
  const world = new Matrix4();
  for (const mesh of meshes(vault.group)) {
    if (!mesh.visible) continue;
    const position = attribute(mesh.geometry, 'position');
    const count = drawnVertices(mesh);
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, world);
        world.premultiply(mesh.matrixWorld);
      } else {
        world.copy(mesh.matrixWorld);
      }
      for (let i = 0; i < count; i += 1) {
        box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(world));
      }
    }
  }
  return box;
}

/** Everything tick() can change. Adding 0 turns -0 into +0. */
function snapshot(vault: PrismVault): number[] {
  vault.group.updateMatrixWorld(true);
  const values: number[] = [];
  vault.group.traverse((object) => {
    values.push(object.visible ? 1 : 0);
    for (const element of object.matrixWorld.elements) values.push(element + 0);
    if (object instanceof InstancedMesh) {
      for (const element of object.instanceMatrix.array) values.push(element + 0);
    }
    if (object instanceof Mesh) {
      values.push(drawnVertices(object));
      const material = materialOf(object);
      if (material instanceof MeshStandardMaterial) values.push(material.emissiveIntensity);
    }
  });
  return values;
}

function pose(vault: PrismVault, ...input: Parameters<PrismVault['tick']>): number[] {
  vault.tick(...input);
  return snapshot(vault);
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  return a.reduce((gap, value, i) => Math.max(gap, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

function jawRadius(vault: PrismVault): number {
  const matrix = new Matrix4();
  instancedPart(vault, 'jaw-pads').getMatrixAt(0, matrix);
  const position = new Vector3().setFromMatrixPosition(matrix);
  return Math.hypot(position.x, position.z);
}

function meanColor(mesh: Mesh): { r: number; g: number; b: number } {
  const color = attribute(mesh.geometry, 'color');
  const sum = { r: 0, g: 0, b: 0 };
  for (let i = 0; i < color.count; i += 1) {
    sum.r += color.getX(i);
    sum.g += color.getY(i);
    sum.b += color.getZ(i);
  }
  return { r: sum.r / color.count, g: sum.g / color.count, b: sum.b / color.count };
}

describe.each(VARIANTS)('prismVault: %s', (variant) => {
  it('exposes only the agreed interface on an untransformed group', () => {
    const vault = create(3, variant);
    expect(Object.keys(vault).sort()).toEqual(['dispose', 'group', 'tick']);
    expect(vault.group).toBeInstanceOf(Group);
    expect(vault.group.position.toArray()).toEqual([0, 0, 0]);
    expect(vault.group.scale.toArray()).toEqual([1, 1, 1]);
  });

  it('stays inside its envelope through the whole loop', () => {
    const vault = create(11, variant);
    const union = new Box3();
    for (let i = 0; i < 16; i += 1) {
      vault.tick((i / 16) * PRISM_VAULT_LOOP_SECONDS + 0.37, i % 2, 1, false);
      union.union(measure(vault));
    }
    for (const activity of [0, 0.35]) {
      vault.tick(5.1, 1, activity, false);
      union.union(measure(vault));
    }
    expect(union.min.x).toBeGreaterThanOrEqual(-PRISM_VAULT_BOUNDS.x);
    expect(union.max.x).toBeLessThanOrEqual(PRISM_VAULT_BOUNDS.x);
    expect(union.min.z).toBeGreaterThanOrEqual(-PRISM_VAULT_BOUNDS.z);
    expect(union.max.z).toBeLessThanOrEqual(PRISM_VAULT_BOUNDS.z);
    expect(union.min.y).toBeGreaterThanOrEqual(-EPSILON);
    expect(union.max.y).toBeLessThanOrEqual(PRISM_VAULT_BOUNDS.height);
  });

  it('respects the draw-call and triangle budgets', () => {
    const vault = create(5, variant);
    vault.tick(0, 1, 1, false);
    const drawn = meshes(vault.group).filter((mesh) => mesh.visible);
    expect(drawn).toHaveLength(PRISM_VAULT_DRAW_CALLS);
    expect(PRISM_VAULT_DRAW_CALLS).toBeLessThanOrEqual(18);
    expect(drawn.every((mesh) => mesh.geometry.groups.length === 0)).toBe(true);
    const triangles = drawn.reduce((sum, mesh) => {
      const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
      return sum + (drawnVertices(mesh) / 3) * copies;
    }, 0);
    expect(triangles).toBeGreaterThan(2_000);
    expect(triangles).toBeLessThan(60_000);
  });

  it('builds finite geometry with unit normals that agree with the winding', () => {
    const vault = create(23, variant);
    const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
    const normal = new Vector3();
    const face = new Vector3();
    const side = new Vector3();
    for (const mesh of meshes(vault.group)) {
      const position = attribute(mesh.geometry, 'position');
      const normals = attribute(mesh.geometry, 'normal');
      const colors = attribute(mesh.geometry, 'color');
      let broken = position.count % 3 === 0 && position.count > 0 ? 0 : 1;
      for (const value of position.array) if (!Number.isFinite(value)) broken += 1;
      for (const value of colors.array) if (!(value >= 0 && value <= 1)) broken += 1;
      for (let i = 0; i < position.count; i += 3) {
        corners.forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
        face.subVectors(corners[1], corners[0]).cross(side.subVectors(corners[2], corners[0]));
        for (let k = 0; k < 3; k += 1) {
          normal.fromBufferAttribute(normals, i + k);
          if (Math.abs(normal.length() - 1) > 1e-3 || face.dot(normal) <= 0) broken += 1;
        }
      }
      expect(broken, mesh.name).toBe(0);
    }
  });

  it('uses opaque texture-free PBR materials', () => {
    const vault = create(2, variant);
    for (const mesh of meshes(vault.group)) {
      const material = materialOf(mesh);
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect(material.transparent).toBe(false);
      expect(Object.values(material).some((value) => value instanceof Texture)).toBe(false);
      if (material instanceof MeshPhysicalMaterial) expect(material.transmission).toBe(0);
    }
    const crystal = materialOf(meshPart(vault, 'crystals')) as MeshPhysicalMaterial;
    const fracture = materialOf(meshPart(vault, 'breaks')) as MeshPhysicalMaterial;
    expect(fracture.roughness).toBeLessThan(crystal.roughness);
  });

  it('keeps the cluster out of the path of the extended probe', () => {
    const vault = create(31, variant);
    vault.tick(0, 1, 1, true);
    const pivot = part(vault, 'arch').position;
    const point = new Vector3();
    let clusterReach = 0;
    for (const name of ['crystals', 'breaks', 'inclusions']) {
      const position = attribute(meshPart(vault, name).geometry, 'position');
      for (let i = 0; i < position.count; i += 1) {
        clusterReach = Math.max(clusterReach, point.fromBufferAttribute(position, i).distanceTo(pivot));
      }
    }
    const probe = meshPart(vault, 'probe');
    const probePosition = attribute(probe.geometry, 'position');
    let probeReach = Number.POSITIVE_INFINITY;
    for (let i = 0; i < probePosition.count; i += 1) {
      point.fromBufferAttribute(probePosition, i).add(probe.position);
      probeReach = Math.min(probeReach, point.length());
    }
    // The loaded cradle sags by at most .012.
    expect(probeReach - clusterReach).toBeGreaterThan(0.012);
  });

  it('closes the jaws onto the rock without entering it', () => {
    const vault = create(13, variant);
    vault.tick(0, 1, 0, true);
    const position = attribute(meshPart(vault, 'rock').geometry, 'position');
    let rockRadius = 0;
    for (let i = 0; i < position.count; i += 1) {
      rockRadius = Math.max(rockRadius, Math.hypot(position.getX(i), position.getZ(i)));
    }
    const gap = jawRadius(vault) - rockRadius;
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(0.004);
  });
});

describe('seed and variants', () => {
  it('rebuilds identical geometry from the same seed', () => {
    const first = meshes(create(42, 'nox').group);
    const second = meshes(create(42, 'nox').group);
    expect(second).toHaveLength(first.length);
    first.forEach((mesh, i) => {
      const other = second[i];
      if (other === undefined) throw new Error('missing mesh');
      for (const name of ['position', 'normal', 'color']) {
        const same = sameValues(
          attribute(mesh.geometry, name).array,
          attribute(other.geometry, name).array,
        );
        expect(same, `${mesh.name} ${name}`).toBe(true);
      }
    });
  });

  it('changes the cluster with the seed', () => {
    const a = attribute(meshPart(create(1, 'hot'), 'crystals').geometry, 'position').array;
    const b = attribute(meshPart(create(2, 'hot'), 'crystals').geometry, 'position').array;
    expect(sameValues(a, b)).toBe(false);
  });

  it('gives each variant its own geometry and its own bar count', () => {
    const crystalCounts = new Set<number>();
    const paintCounts: number[] = [];
    for (const variant of VARIANTS) {
      const vault = create(9, variant);
      crystalCounts.add(attribute(meshPart(vault, 'crystals').geometry, 'position').count);
      paintCounts.push(attribute(meshPart(vault, 'paint').geometry, 'position').count);
    }
    expect(crystalCounts.size).toBe(VARIANTS.length);
    // hot, cold, temperate and nox carry 1, 2, 3 and 4 raised bars.
    const steps = paintCounts.slice(1).map((count, i) => count - (paintCounts[i] ?? 0));
    expect(steps.every((step) => step > 0 && step === steps[0])).toBe(true);
  });

  it('spreads the cold needles wider than the hot columns', () => {
    const span = (variant: PrismVariant): number => {
      const box = meshPart(create(9, variant), 'crystals').geometry.boundingBox;
      if (box === null) throw new Error('missing bounds');
      return box.max.x - box.min.x;
    };
    expect(span('cold')).toBeGreaterThan(span('hot'));
  });

  it('keeps each variant in its colour family', () => {
    const tint = (variant: PrismVariant) => meanColor(meshPart(create(9, variant), 'crystals'));
    const hot = tint('hot');
    const cold = tint('cold');
    const temperate = tint('temperate');
    const nox = tint('nox');
    expect(hot.r).toBeGreaterThan(hot.g);
    expect(hot.g).toBeGreaterThan(hot.b);
    expect(cold.b).toBeGreaterThan(cold.r);
    expect(temperate.g).toBeGreaterThan(Math.max(temperate.r, temperate.b));
    expect(nox.b).toBeGreaterThan(nox.r);
    expect(nox.r).toBeGreaterThan(nox.g);
  });
});

describe('fill', () => {
  it('hides the minerals and opens the jaws when empty', () => {
    const vault = create();
    vault.tick(0, 0, 0, false);
    for (const name of ['rock', 'crystals', 'breaks', 'inclusions']) {
      expect(part(vault, name).visible, name).toBe(false);
    }
    expect(jawRadius(vault)).toBeCloseTo(0.262, 5);
  });

  it('shows at least one crystal for the smallest stock', () => {
    const vault = create();
    vault.tick(0, 0.0001, 0, false);
    expect(part(vault, 'rock').visible).toBe(true);
    expect(drawnVertices(meshPart(vault, 'crystals'))).toBeGreaterThan(0);
  });

  it('loads monotonically, in whole triangles, up to the complete cluster', () => {
    const vault = create(17, 'cold');
    const crystals = meshPart(vault, 'crystals');
    let previous = 0;
    for (let i = 0; i <= 50; i += 1) {
      vault.tick(0, i / 50, 0.5, false);
      const count = drawnVertices(crystals);
      expect(count).toBeGreaterThanOrEqual(previous);
      expect(count % 3).toBe(0);
      previous = count;
    }
    expect(previous).toBe(attribute(crystals.geometry, 'position').count);
  });

  it('moves the jaws, the cradle and the needle', () => {
    const vault = create();
    const needle = part(vault, 'needle');
    const cradle = part(vault, 'cradle');
    vault.tick(0, 0, 0, false);
    expect(needle.rotation.z).toBeCloseTo(2.2, 6);
    vault.tick(0, 0.5, 0, false);
    expect(needle.rotation.z).toBeCloseTo(0, 6);
    expect(cradle.position.y).toBeCloseTo(-0.006, 6);
    vault.tick(0, 1, 0, false);
    expect(needle.rotation.z).toBeCloseTo(-2.2, 6);
    expect(cradle.position.y).toBeCloseTo(-0.012, 6);
    expect(jawRadius(vault)).toBeCloseTo(0.224, 5);
  });
});

describe('activity and time', () => {
  it('parks on the ground at zero activity, whatever the time', () => {
    const vault = create();
    const parked = pose(vault, 0, 0.6, 0, false);
    expect(measure(vault).min.y).toBeCloseTo(0, 5);
    expect(pose(vault, 7.7, 0.6, 0, false)).toEqual(parked);
  });

  it('lifts off, extends the probe and brightens the lamps with activity', () => {
    const vault = create();
    const lamps = materialOf(meshPart(vault, 'lamps')) as MeshStandardMaterial;
    vault.tick(0, 1, 0, true);
    const dim = lamps.emissiveIntensity;
    vault.tick(0, 1, 1, true);
    expect(part(vault, 'carriage').position.y).toBeCloseTo(0.046, 6);
    expect(part(vault, 'probe').position.y).toBeCloseTo(-0.018, 6);
    expect(lamps.emissiveIntensity).toBeGreaterThan(dim);
    expect(lamps.emissiveIntensity).toBeLessThanOrEqual(1);
  });

  it.each([
    [0, -0.1],
    [1, 0.04],
    [3, 0.18],
    [6, -0.1],
    [9, -0.38],
    [12, -0.1],
    [15, 0.18],
  ])('holds the gantry at the expected angle at %s s', (seconds, angle) => {
    const vault = create();
    vault.tick(seconds, 1, 1, false);
    expect(part(vault, 'arch').rotation.x).toBeCloseTo(angle, 6);
  });

  it('scales the sweep with activity', () => {
    const vault = create();
    vault.tick(3, 1, 0.5, false);
    expect(part(vault, 'arch').rotation.x).toBeCloseTo(0.04, 6);
  });

  it('runs the trolley and the vanes along the sequence', () => {
    const vault = create();
    const vane = new Matrix4();
    const heading = new Vector3();
    const poses = [0, 0.4, 0.8, 1.2].map((seconds) => {
      vault.tick(seconds, 1, 1, false);
      instancedPart(vault, 'rotors').getMatrixAt(0, vane);
      heading.setFromMatrixColumn(vane, 0);
      return {
        trolley: part(vault, 'trolley').rotation.z.toFixed(4),
        vane: Math.atan2(-heading.z, heading.x).toFixed(4),
      };
    });
    expect(new Set(poses.map((entry) => entry.trolley)).size).toBe(4);
    expect(new Set(poses.map((entry) => entry.vane)).size).toBe(4);
  });

  it('depends only on its arguments, not on the seek order', () => {
    const vault = create();
    const reference = pose(vault, 4.2, 0.7, 0.8, false);
    vault.tick(19, 0, 0.1, false);
    vault.tick(1.3, 1, 1, true);
    expect(pose(vault, 4.2, 0.7, 0.8, false)).toEqual(reference);
    expect(pose(vault, 4.2, 0.7, 0.8, false)).toEqual(reference);
    expect(pose(create(), 4.2, 0.7, 0.8, false)).toEqual(reference);
  });

  it('reaches the same pose at any frame rate', () => {
    const slow = create();
    const fast = create();
    for (let i = 0; i < 6; i += 1) slow.tick(i / 3, 0.5, 1, false);
    for (let i = 0; i < 288; i += 1) fast.tick(i / 144, 0.5, 1, false);
    expect(pose(fast, 2, 0.5, 1, false)).toEqual(pose(slow, 2, 0.5, 1, false));
  });

  it('closes its loop and accepts negative times', () => {
    const vault = create();
    const reference = pose(vault, 3.25, 1, 1, false);
    const later = pose(vault, 3.25 + PRISM_VAULT_LOOP_SECONDS * 1000, 1, 1, false);
    const earlier = pose(vault, 3.25 - PRISM_VAULT_LOOP_SECONDS, 1, 1, false);
    expect(largestGap(later, reference)).toBeLessThan(EPSILON);
    expect(largestGap(earlier, reference)).toBeLessThan(EPSILON);
  });

  it('moves smoothly, including across the loop seam', () => {
    const vault = create();
    const arch = part(vault, 'arch');
    const trolley = part(vault, 'trolley');
    vault.tick(0, 1, 1, false);
    let previous = [arch.rotation.x, trolley.rotation.z];
    let largest = 0;
    for (let i = 1; i <= 30 * (PRISM_VAULT_LOOP_SECONDS + 1); i += 1) {
      vault.tick(i / 30, 1, 1, false);
      const current = [arch.rotation.x, trolley.rotation.z];
      largest = Math.max(largest, largestGap(current, previous));
      previous = current;
    }
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.03);
  });

  it('does not jump when activity changes late in a long session', () => {
    const vault = create();
    const before = pose(vault, 1_000_003, 1, 0.5, false);
    const after = pose(vault, 1_000_003, 1, 0.501, false);
    expect(largestGap(before, after)).toBeLessThan(0.005);
  });
});

describe('reduced motion', () => {
  it('ignores time', () => {
    const vault = create();
    const reference = pose(vault, 0, 0.6, 0.9, true);
    for (const seconds of [0.5, 3, 11.9, -4, 1e9, Number.NaN]) {
      expect(pose(vault, seconds, 0.6, 0.9, true)).toEqual(reference);
    }
  });

  it('still shows fill and activity', () => {
    const vault = create();
    const reference = pose(vault, 0, 0.2, 0.2, true);
    expect(pose(vault, 0, 0.9, 0.2, true)).not.toEqual(reference);
    expect(pose(vault, 0, 0.2, 0.9, true)).not.toEqual(reference);
  });
});

describe('invalid inputs', () => {
  it('clamps fill and activity and reads NaN as zero', () => {
    const vault = create();
    const empty = pose(vault, 2, 0, 0, false);
    const full = pose(vault, 2, 1, 1, false);
    expect(pose(vault, 2, -5, Number.NEGATIVE_INFINITY, false)).toEqual(empty);
    expect(pose(vault, 2, Number.NaN, Number.NaN, false)).toEqual(empty);
    expect(pose(vault, 2, 8, Number.POSITIVE_INFINITY, false)).toEqual(full);
  });

  it('reads a non-finite time as zero and survives extreme finite ones', () => {
    const vault = create();
    const origin = pose(vault, 0, 1, 1, false);
    for (const seconds of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(pose(vault, seconds, 1, 1, false)).toEqual(origin);
    }
    for (const seconds of [Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE]) {
      expect(pose(vault, seconds, 1, 1, false).every((value) => Number.isFinite(value))).toBe(true);
    }
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -12, 3.7, 2 ** 40])('accepts seed %s', (seed) => {
    const vault = create(seed, 'cold');
    expect(pose(vault, 1, 1, 1, false).every((value) => Number.isFinite(value))).toBe(true);
  });

  it.each(['plasma', 'constructor'])('falls back to temperate for the unknown variant %s', (name) => {
    const fallback = create(4, name as PrismVariant);
    const expected = create(4, 'temperate');
    expect(pose(fallback, 1, 1, 1, false)).toEqual(pose(expected, 1, 1, 1, false));
  });
});

describe('resources', () => {
  it('creates nothing and rewrites no static buffer while ticking', () => {
    const vault = create(6, 'nox');
    const inventory = () =>
      meshes(vault.group).map((mesh) => ({
        mesh,
        geometry: mesh.geometry,
        material: materialOf(mesh),
        materialVersion: materialOf(mesh).version,
        arrays: ['position', 'normal', 'color'].map((name) => attribute(mesh.geometry, name).array),
        versions: ['position', 'normal', 'color'].map((name) => attribute(mesh.geometry, name).version),
        instances: mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : null,
      }));
    const before = inventory();
    for (let i = 0; i < 600; i += 1) vault.tick(i / 60, (i % 100) / 99, (i % 37) / 36, i % 50 === 0);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    after.forEach((entry, i) => {
      const initial = before[i];
      if (initial === undefined) throw new Error('missing entry');
      expect(entry.mesh === initial.mesh).toBe(true);
      expect(entry.geometry === initial.geometry).toBe(true);
      expect(entry.material === initial.material).toBe(true);
      expect(entry.materialVersion).toBe(initial.materialVersion);
      expect(entry.instances === initial.instances).toBe(true);
      expect(entry.versions).toEqual(initial.versions);
      expect(entry.arrays.every((array, k) => array === initial.arrays[k])).toBe(true);
    });
  });

  it('uploads instance matrices only when they change', () => {
    const vault = create();
    const jaws = instancedPart(vault, 'jaw-arms').instanceMatrix;
    const rotors = instancedPart(vault, 'rotors').instanceMatrix;
    vault.tick(1, 1, 1, false);
    const jawVersion = jaws.version;
    const rotorVersion = rotors.version;
    vault.tick(1, 1, 1, false);
    expect(rotors.version).toBe(rotorVersion);
    vault.tick(1.1, 1, 1, false);
    expect(jaws.version).toBe(jawVersion);
    expect(rotors.version).toBeGreaterThan(rotorVersion);
  });

  it('never shares a material between instanced and ordinary meshes', () => {
    const instanced = new Set<Material>();
    const ordinary = new Set<Material>();
    for (const mesh of meshes(create().group)) {
      (mesh instanceof InstancedMesh ? instanced : ordinary).add(materialOf(mesh));
    }
    expect([...ordinary].some((material) => instanced.has(material))).toBe(false);
  });

  it('caches instance bounds that cover the travel of the jaws', () => {
    const vault = create();
    const pads = instancedPart(vault, 'jaw-pads');
    const cached = new Box3();
    if (pads.boundingBox !== null) cached.copy(pads.boundingBox);
    expect(cached.isEmpty()).toBe(false);
    cached.expandByScalar(EPSILON);

    vault.tick(0, 1, 0, true);
    pads.computeBoundingBox();
    const closed = new Box3();
    if (pads.boundingBox !== null) closed.copy(pads.boundingBox);
    expect(closed.isEmpty()).toBe(false);
    expect(cached.containsBox(closed)).toBe(true);
  });
});

describe('dispose', () => {
  it('releases each owned resource exactly once', () => {
    const vault = create();
    const owned = meshes(vault.group);
    const releases = new Map<string, number>();
    const record = (id: string) => () => {
      releases.set(id, (releases.get(id) ?? 0) + 1);
    };
    const geometries = new Set(owned.map((mesh) => mesh.geometry));
    const materials = new Set(owned.map((mesh) => materialOf(mesh)));
    for (const geometry of geometries) geometry.addEventListener('dispose', record(geometry.uuid));
    for (const material of materials) material.addEventListener('dispose', record(material.uuid));
    const spies = ['rotors', 'jaw-arms', 'jaw-pads'].map((name) =>
      vi.spyOn(instancedPart(vault, name), 'dispose'),
    );

    vault.dispose();
    vault.dispose();

    expect(releases.size).toBe(geometries.size + materials.size);
    expect([...releases.values()].every((count) => count === 1)).toBe(true);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('detaches from the parent and leaves host objects alone', () => {
    const vault = create();
    const parent = new Group();
    const sibling = new Group();
    const geometry = new BoxGeometry();
    const material = new MeshBasicMaterial();
    const guest = new Mesh(geometry, material);
    const released = vi.fn();
    geometry.addEventListener('dispose', () => released());
    material.addEventListener('dispose', () => released());
    parent.add(sibling, vault.group);
    vault.group.add(guest);

    vault.dispose();

    expect(vault.group.parent).toBeNull();
    expect(parent.children.length).toBe(1);
    expect(parent.children[0] === sibling).toBe(true);
    expect(guest.parent === vault.group).toBe(true);
    expect(released).not.toHaveBeenCalled();
    geometry.dispose();
    material.dispose();
  });

  it('does not affect another vault', () => {
    const first = create(8, 'hot');
    const second = create(8, 'hot');
    const released = vi.fn();
    for (const mesh of meshes(second.group)) {
      mesh.geometry.addEventListener('dispose', () => released());
      materialOf(mesh).addEventListener('dispose', () => released());
    }
    const reference = pose(second, 2, 1, 1, false);
    first.dispose();
    expect(released).not.toHaveBeenCalled();
    expect(pose(second, 2, 1, 1, false)).toEqual(reference);
  });

  it('ignores ticks once disposed', () => {
    const vault = create();
    const last = pose(vault, 1, 0.5, 0.5, false);
    vault.dispose();
    expect(() => vault.tick(9, 1, 1, false)).not.toThrow();
    expect(snapshot(vault)).toEqual(last);
  });
});
