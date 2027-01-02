/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REFUGE_TUNNEL_LAYOUT, refugeTunnel, type RefugeTunnel } from './refugeTunnel';

const { evacuees: PEOPLE, walkEnd, thresholdX, queueHeadX, queueTailX } = REFUGE_TUNNEL_LAYOUT;
const TURN = walkEnd / PEOPLE;
/** Plane of the facade: whoever is beyond it is clear of leaves and shutter. */
const FACADE_X = -0.604;

const live: RefugeTunnel[] = [];

function create(seed = 7): RefugeTunnel {
  const refuge = refugeTunnel(seed);
  live.push(refuge);
  return refuge;
}

afterEach(() => {
  for (const refuge of live.splice(0)) refuge.dispose();
});

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('expected a value');
  return value;
}

function part(refuge: RefugeTunnel, name: string): THREE.Object3D {
  return must(refuge.group.getObjectByName(`refuge-tunnel:${name}`));
}

function instances(refuge: RefugeTunnel, name: string): THREE.InstancedMesh {
  const mesh = part(refuge, name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function crowd(refuge: RefugeTunnel): THREE.SkinnedMesh {
  const mesh = part(refuge, 'evacuees');
  if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error('evacuees are not skinned');
  return mesh;
}

function meshes(refuge: RefugeTunnel): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  refuge.group.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
}

function bone(refuge: RefugeTunnel, person: number, name: string): THREE.Object3D {
  return must(refuge.group.getObjectByName(`evacuee-${person}:${name}`));
}

function rootXs(refuge: RefugeTunnel): number[] {
  return Array.from({ length: PEOPLE }, (_, i) => bone(refuge, i, 'root').position.x);
}

function instanceOffset(mesh: THREE.InstancedMesh, index: number): THREE.Vector3 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
}

/** True skinned bounds of each person, luggage included. */
function peopleBounds(refuge: RefugeTunnel): THREE.Box3[] {
  refuge.group.updateMatrixWorld(true);
  const mesh = crowd(refuge);
  const bonesEach = mesh.skeleton.bones.length / PEOPLE;
  const skin = mesh.geometry.getAttribute('skinIndex');
  const boxes = Array.from({ length: PEOPLE }, () => new THREE.Box3());
  const point = new THREE.Vector3();
  for (let i = 0; i < skin.count; i += 1) {
    mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
    must(boxes[Math.floor(skin.getX(i) / bonesEach)]).expandByPoint(point);
  }
  return boxes;
}

/** Exact bounds of everything but the evacuees. */
function bunkerBounds(refuge: RefugeTunnel): THREE.Box3 {
  refuge.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  for (const mesh of meshes(refuge)) {
    if (mesh instanceof THREE.SkinnedMesh) continue;
    const position = mesh.geometry.getAttribute('position');
    const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(instance, matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else {
        matrix.copy(mesh.matrixWorld);
      }
      for (let i = 0; i < position.count; i += 1) {
        point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
        box.expandByPoint(point);
      }
    }
  }
  return box;
}

/** Every number that defines the current picture. */
function snapshot(refuge: RefugeTunnel): number[] {
  refuge.group.updateMatrixWorld(true);
  const values: number[] = [];
  for (const mesh of meshes(refuge)) {
    values.push(...mesh.matrixWorld.elements);
    if (mesh instanceof THREE.InstancedMesh) values.push(...Array.from(mesh.instanceMatrix.array));
  }
  for (const item of crowd(refuge).skeleton.bones) values.push(...item.matrixWorld.elements);
  return values;
}

function largestDifference(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - must(b[i]))), 0);
}

/** First progress at which someone reaches x, by fine scan. */
function progressAt(refuge: RefugeTunnel, person: number, x: number): number {
  const steps = 6000;
  for (let i = 0; i <= steps; i += 1) {
    refuge.tick(0, i / steps, false);
    if (bone(refuge, person, 'root').position.x >= x) return i / steps;
  }
  throw new Error(`evacuee ${person} never reaches ${x}`);
}

describe('refugeTunnel model', () => {
  it('fills the specified footprint and height, open or shut', () => {
    const refuge = create();
    for (const progress of [0, 0.5, 0.93, 0.97, 1]) {
      refuge.tick(3.7, progress, false);
      const box = bunkerBounds(refuge);
      expect(box.min.x).toBeCloseTo(-0.65, 5);
      expect(box.max.x).toBeCloseTo(0.65, 5);
      expect(box.min.z).toBeCloseTo(-0.58, 5);
      expect(box.max.z).toBeCloseTo(0.58, 5);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(0.69, 5);
    }
  });

  it('stays within 22 draws, a shadow pass included', () => {
    const all = meshes(create());
    const shadowDraws = all.filter((mesh) => mesh.castShadow).length;
    expect(all.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
    expect(all.length + shadowDraws).toBeLessThanOrEqual(22);
  });

  it('uses untextured PBR meshes only: no light, sprite, line or point', () => {
    const refuge = create();
    refuge.group.traverse((object) => {
      expect(object).not.toBeInstanceOf(THREE.Light);
      expect(object).not.toBeInstanceOf(THREE.Sprite);
      expect(object).not.toBeInstanceOf(THREE.Points);
      expect(object).not.toBeInstanceOf(THREE.Line);
    });
    for (const mesh of meshes(refuge)) {
      const material = mesh.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error('not PBR');
      expect(material.map).toBeNull();
      expect(material.emissiveMap).toBeNull();
      expect(material.transparent).toBe(false);
    }
  });

  it('has finite unit normals and in-range indices', () => {
    for (const mesh of meshes(create())) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      const index = must(mesh.geometry.getIndex());
      expect(normal.count).toBe(position.count);
      let worst = 0;
      for (let i = 0; i < normal.count; i += 1) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        worst = Math.max(worst, Number.isFinite(length) ? Math.abs(length - 1) : Infinity);
        expect(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))).toBe(true);
      }
      expect(worst).toBeLessThan(1e-3);
      let highest = 0;
      for (let i = 0; i < index.count; i += 1) highest = Math.max(highest, index.getX(i));
      expect(highest).toBeLessThan(position.count);
    }
  });

  it('is deterministic per seed and varies between seeds', () => {
    const colors = (refuge: RefugeTunnel): number[] =>
      Array.from(crowd(refuge).geometry.getAttribute('color').array);
    const a = create(42);
    const b = create(42);
    const c = create(43);
    for (const refuge of [a, b, c]) refuge.tick(5, 0.37, false);
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(colors(a)).toEqual(colors(b));
    expect(colors(a)).not.toEqual(colors(c));
  });
});

describe('evacuees', () => {
  it('start as six people about 0.18 tall, standing on the ground', () => {
    const refuge = create();
    refuge.tick(0, 0, true);
    const xs = rootXs(refuge);
    expect(xs).toHaveLength(6);
    expect(must(xs[0])).toBeCloseTo(queueHeadX, 6);
    expect(must(xs[5])).toBeCloseTo(queueTailX, 6);
    for (const box of peopleBounds(refuge)) {
      expect(box.min.y).toBeGreaterThan(-1e-4);
      expect(box.min.y).toBeLessThan(0.002);
      expect(box.max.y).toBeGreaterThan(0.165);
      expect(box.max.y).toBeLessThan(0.1815);
    }
  });

  it('enter one per turn, in order', () => {
    const refuge = create();
    for (let admitted = 0; admitted <= PEOPLE; admitted += 1) {
      refuge.tick(1, admitted * TURN, false);
      const inside = rootXs(refuge).map((x) => x >= thresholdX - 1e-6);
      expect(inside).toEqual(Array.from({ length: PEOPLE }, (_, i) => i < admitted));
    }
  });

  it('move forward continuously and never run into each other', () => {
    const refuge = create();
    const steps = 3000;
    refuge.tick(0, 0, false);
    let previous = rootXs(refuge);
    for (let step = 1; step <= steps; step += 1) {
      refuge.tick(step / 60, step / steps, false);
      const current = rootXs(refuge);
      for (let i = 0; i < PEOPLE; i += 1) {
        const x = must(current[i]);
        const advance = x - must(previous[i]);
        expect(advance).toBeGreaterThanOrEqual(-1e-9);
        expect(advance).toBeLessThan(0.01);
        if (i > 0) {
          const gap = must(current[i - 1]) - x;
          expect(gap).toBeGreaterThan(x < -0.7 ? 0.1799 : 0.0799);
        }
      }
      previous = current;
    }
  });

  it('slow down in the doorway', () => {
    const refuge = create();
    for (const person of [0, 3, 5]) {
      const approach =
        0.15 / (progressAt(refuge, person, -0.75) - progressAt(refuge, person, -0.9));
      const doorway =
        0.07 / (progressAt(refuge, person, -0.61) - progressAt(refuge, person, -0.68));
      expect(approach).toBeGreaterThan(doorway * 2);
    }
  });

  it('keep the supporting foot planted while walking', () => {
    const refuge = create();
    const person = PEOPLE - 1;
    const outer = bone(refuge, person, 'outerFoot');
    const inner = bone(refuge, person, 'innerFoot');
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const read = (progress: number): void => {
      refuge.tick(0, progress, false);
      refuge.group.updateMatrixWorld(true);
      a.setFromMatrixPosition(outer.matrixWorld);
      b.setFromMatrixPosition(inner.matrixWorld);
    };
    read(0);
    const startX = bone(refuge, person, 'root').position.x;
    let slip = 0;
    let highest = 0;
    let ax = a.x;
    let bx = b.x;
    const groundY = a.y;
    for (let step = 1; step <= 600; step += 1) {
      read((step / 600) * TURN);
      slip += Math.min(Math.abs(a.x - ax), Math.abs(b.x - bx));
      highest = Math.max(highest, a.y - groundY, b.y - groundY);
      ax = a.x;
      bx = b.x;
    }
    expect(bone(refuge, person, 'root').position.x - startX).toBeCloseTo(0.18, 5);
    expect(slip).toBeLessThan(0.012);
    expect(highest).toBeGreaterThan(0.008);
    // At rest again: feet together, both on the ground.
    expect(a.x).toBeCloseTo(b.x, 4);
    expect(a.y).toBeCloseTo(b.y, 4);
  });

  it('never sink into the ground nor touch the frame of the doorway', () => {
    const refuge = create(11);
    for (let step = 0; step <= 60; step += 1) {
      refuge.tick(step * 0.31, step / 60, false);
      for (const box of peopleBounds(refuge)) {
        expect(box.min.y).toBeGreaterThan(-0.0015);
        expect(box.max.y).toBeLessThan(0.19);
        if (box.max.x > -0.65) {
          expect(box.min.z).toBeGreaterThan(-0.158);
          expect(box.max.z).toBeLessThan(0.158);
        }
      }
    }
  });

  it('look around while waiting, without leaving their place', () => {
    const refuge = create();
    refuge.tick(0, 0, false);
    const place = rootXs(refuge);
    const yaws = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      refuge.tick(i * 0.7, 0, false);
      yaws.add(bone(refuge, 2, 'head').rotation.y.toFixed(3));
      expect(rootXs(refuge)).toEqual(place);
    }
    expect(yaws.size).toBeGreaterThan(5);
  });
});

describe('entrance', () => {
  it('stays wide open until everyone is inside', () => {
    const refuge = create();
    const leaves = instances(refuge, 'leaves');
    const shutter = instances(refuge, 'shutter');
    for (let step = 0; step <= 400; step += 1) {
      const progress = step / 400;
      refuge.tick(step / 30, progress, false);
      const everyoneIn = rootXs(refuge).every((x) => x >= thresholdX - 1e-6);
      const opening = instanceOffset(leaves, 1).z - 0.0815;
      const headroom = instanceOffset(shutter, 0).y;
      if (!everyoneIn) {
        expect(opening).toBeGreaterThan(0.155);
        expect(headroom).toBeGreaterThan(0.249);
      }
    }
  });

  it('is fully shut at 1, with everyone clear behind it', () => {
    const refuge = create();
    refuge.tick(12, 1, false);
    const leaves = instances(refuge, 'leaves');
    expect(instanceOffset(leaves, 0).z).toBeCloseTo(-0.0815, 5);
    expect(instanceOffset(leaves, 1).z).toBeCloseTo(0.0815, 5);

    // Shutter sections overlap from the sill to above the 0.25 lintel.
    const shutter = instances(refuge, 'shutter');
    const height = must(shutter.geometry.boundingBox).max.y;
    let covered = 0.004;
    for (let i = 0; i < shutter.count; i += 1) {
      const y = instanceOffset(shutter, i).y;
      expect(y).toBeLessThanOrEqual(covered);
      covered = y + height;
    }
    expect(covered).toBeGreaterThan(0.25);

    expect(must(rootXs(refuge)[5])).toBeCloseTo(thresholdX, 6);
    for (const box of peopleBounds(refuge)) {
      expect(box.min.x).toBeGreaterThan(FACADE_X);
      expect(box.max.x).toBeLessThan(-0.065);
      expect(box.max.y).toBeLessThan(0.24);
      expect(box.min.z).toBeGreaterThan(-0.155);
      expect(box.max.z).toBeLessThan(0.155);
    }
  });

  it('lowers the lift rods together with the top shutter section', () => {
    const refuge = create();
    const shutter = instances(refuge, 'shutter');
    const rods = part(refuge, 'lift-rods');
    refuge.tick(0, 0, false);
    const rodsOpen = rods.position.y;
    const topOpen = instanceOffset(shutter, shutter.count - 1).y;
    for (const progress of [0.96, 0.98, 1]) {
      refuge.tick(0, progress, false);
      const topMoved = instanceOffset(shutter, shutter.count - 1).y - topOpen;
      expect(topMoved).toBeLessThan(0);
      expect(rods.position.y - rodsOpen).toBeCloseTo(topMoved, 5);
    }
  });

  it('opens again when progress goes back', () => {
    const refuge = create();
    refuge.tick(2, 0.4, false);
    const before = snapshot(refuge);
    refuge.tick(9, 1, false);
    refuge.tick(2, 0.4, false);
    expect(snapshot(refuge)).toEqual(before);
  });
});

describe('time and reduced motion', () => {
  it('gives the same picture whatever the frame rate', () => {
    const slow = create();
    const fast = create();
    for (let i = 0; i <= 4; i += 1) slow.tick(i, i * 0.15, false);
    for (let i = 0; i <= 960; i += 1) fast.tick(i / 240, (i / 960) * 0.6, false);
    expect(largestDifference(snapshot(slow), snapshot(fast))).toBeLessThan(1e-9);
  });

  it('turns the fans and loops without a jump', () => {
    const refuge = create();
    refuge.tick(1, 0.3, false);
    const start = snapshot(refuge);
    const rotor = Array.from(instances(refuge, 'rotors').instanceMatrix.array);
    refuge.tick(1.1, 0.3, false);
    expect(Array.from(instances(refuge, 'rotors').instanceMatrix.array)).not.toEqual(rotor);
    refuge.tick(241, 0.3, false);
    expect(largestDifference(snapshot(refuge), start)).toBeLessThan(1e-6);

    refuge.tick(239.9999, 0.3, false);
    const beforeWrap = snapshot(refuge);
    refuge.tick(240.0001, 0.3, false);
    expect(largestDifference(snapshot(refuge), beforeWrap)).toBeLessThan(0.01);
  });

  it('is completely still when motion is reduced', () => {
    const refuge = create();
    refuge.tick(0, 0.4, true);
    const still = snapshot(refuge);
    const rotors = instances(refuge, 'rotors').instanceMatrix.version;
    for (const seconds of [0.016, 1, 77.7, 5000]) {
      refuge.tick(seconds, 0.4, true);
      expect(snapshot(refuge)).toEqual(still);
    }
    expect(instances(refuge, 'rotors').instanceMatrix.version).toBe(rotors);
  });

  it('shows whole admissions, feet on the ground, when motion is reduced', () => {
    const refuge = create();
    refuge.tick(0, 2 * TURN + 0.01, true);
    const early = snapshot(refuge);
    refuge.tick(0, 3 * TURN - 0.01, true);
    expect(snapshot(refuge)).toEqual(early);
    expect(rootXs(refuge).filter((x) => x >= thresholdX - 1e-6)).toHaveLength(2);
    for (let person = 0; person < PEOPLE; person += 1) {
      const outer = new THREE.Vector3();
      const inner = new THREE.Vector3();
      outer.setFromMatrixPosition(bone(refuge, person, 'outerFoot').matrixWorld);
      inner.setFromMatrixPosition(bone(refuge, person, 'innerFoot').matrixWorld);
      expect(outer.y).toBeCloseTo(inner.y, 6);
      expect(outer.x).toBeCloseTo(inner.x, 6);
    }

    refuge.tick(0, 3 * TURN, true);
    expect(rootXs(refuge).filter((x) => x >= thresholdX - 1e-6)).toHaveLength(3);
  });

  it('shuts only at the end when motion is reduced', () => {
    const refuge = create();
    const shutter = instances(refuge, 'shutter');
    refuge.tick(0, 0.97, true);
    expect(instanceOffset(shutter, 0).y).toBeGreaterThan(0.249);
    refuge.tick(0, 1, true);
    expect(instanceOffset(shutter, 0).y).toBeLessThan(0.004);
    expect(rootXs(refuge).every((x) => x >= thresholdX - 1e-6)).toBe(true);
  });
});

describe('robustness', () => {
  it('clamps progress and holds the last valid values', () => {
    const refuge = create();
    refuge.tick(4, 0, false);
    const empty = snapshot(refuge);
    refuge.tick(4, -3, false);
    expect(snapshot(refuge)).toEqual(empty);

    refuge.tick(4, 1, false);
    const full = snapshot(refuge);
    refuge.tick(4, 25, false);
    expect(snapshot(refuge)).toEqual(full);

    refuge.tick(4, 0.35, false);
    const held = snapshot(refuge);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      refuge.tick(4, bad, false);
      expect(snapshot(refuge)).toEqual(held);
      refuge.tick(bad, 0.35, false);
      expect(snapshot(refuge)).toEqual(held);
    }
  });

  it('stays finite for extreme times and any seed', () => {
    for (const seed of [0, -1, 1.5, 2 ** 53, 1e300, Number.NaN, Infinity, -Infinity]) {
      const refuge = create(seed);
      for (const seconds of [-1e9, -0.5, 1e12, Number.MAX_VALUE]) {
        refuge.tick(seconds, 0.55, false);
        expect(snapshot(refuge).every(Number.isFinite)).toBe(true);
      }
    }
  });
});

describe('resources', () => {
  it('reuses every object and buffer from frame to frame', () => {
    const refuge = create();
    const inventory = (): unknown[] => {
      const items: unknown[] = [];
      refuge.group.traverse((object) => items.push(object));
      for (const mesh of meshes(refuge)) {
        items.push(mesh.geometry, mesh.material);
        for (const attribute of Object.values(mesh.geometry.attributes)) items.push(attribute);
        if (mesh instanceof THREE.InstancedMesh) items.push(mesh.instanceMatrix.array);
      }
      return items;
    };
    const before = inventory();
    for (let i = 0; i <= 500; i += 1) refuge.tick(i / 144, i / 500, i % 7 === 0);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, i) => item === before[i])).toBe(true);
  });

  it('uploads the entrance only while it moves', () => {
    const refuge = create();
    const leaves = instances(refuge, 'leaves').instanceMatrix;
    const shutter = instances(refuge, 'shutter').instanceMatrix;
    refuge.tick(0, 0.1, false);
    const versions = [leaves.version, shutter.version];
    for (let i = 0; i < 50; i += 1) refuge.tick(i / 60, 0.1 + i / 100, false);
    expect([leaves.version, shutter.version]).toEqual(versions);
    refuge.tick(1, 0.98, false);
    expect(leaves.version).toBeGreaterThan(must(versions[0]));
    expect(shutter.version).toBeGreaterThan(must(versions[1]));
  });

  it('has culling bounds that cover the whole route', () => {
    const refuge = create();
    const bounds = must(crowd(refuge).boundingBox).clone().expandByScalar(0.002);
    const sphere = must(crowd(refuge).boundingSphere);
    for (let step = 0; step <= 20; step += 1) {
      refuge.tick(step, step / 20, false);
      for (const box of peopleBounds(refuge)) {
        expect(bounds.containsBox(box)).toBe(true);
        expect(sphere.containsPoint(box.min)).toBe(true);
        expect(sphere.containsPoint(box.max)).toBe(true);
      }
    }
  });

  it('frees each owned resource once and nothing else', () => {
    const refuge = refugeTunnel(3);
    const parent = new THREE.Group();
    const foreign = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const foreignFreed = vi.fn();
    foreign.geometry.addEventListener('dispose', foreignFreed);
    foreign.material.addEventListener('dispose', foreignFreed);

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    for (const mesh of meshes(refuge)) {
      geometries.add(mesh.geometry);
      for (const material of [mesh.material].flat()) materials.add(material);
    }
    const freed = vi.fn();
    for (const geometry of geometries) geometry.addEventListener('dispose', freed);
    for (const material of materials) material.addEventListener('dispose', freed);
    const skeleton = vi.spyOn(crowd(refuge).skeleton, 'dispose');

    parent.add(refuge.group);
    refuge.group.add(foreign);
    refuge.dispose();
    refuge.dispose();

    expect(freed).toHaveBeenCalledTimes(geometries.size + materials.size);
    expect(skeleton).toHaveBeenCalledTimes(1);
    expect(foreignFreed).not.toHaveBeenCalled();
    expect(refuge.group.children).toEqual([foreign]);
    expect(refuge.group.parent).toBe(parent);
    expect(() => refuge.tick(1, 0.5, false)).not.toThrow();

    foreign.geometry.dispose();
    foreign.material.dispose();
  });

  it('keeps instances of the module independent', () => {
    const a = refugeTunnel(1);
    const b = create(1);
    const freed = vi.fn();
    for (const mesh of meshes(b)) mesh.geometry.addEventListener('dispose', freed);
    a.dispose();
    expect(freed).not.toHaveBeenCalled();
    b.tick(1, 0.5, false);
    expect(snapshot(b).every(Number.isFinite)).toBe(true);
  });
});
