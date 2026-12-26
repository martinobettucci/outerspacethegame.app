/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';

import { rationCassette } from './rationCassette';
import type { RationCassette } from './rationCassette';

const SEEDS = [0, 1, 7, 4242, 987654321];
const LATCH_RELEASED = 0.32;
const LID_OPEN = 1.8;
const PACK_TOTAL = 12;

function part(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`Missing part: ${name}`);
  return found;
}

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function packMeshes(root: Object3D): InstancedMesh[] {
  return ['ration-packs-silver', 'ration-packs-olive'].map((name) => {
    const mesh = part(root, name);
    if (!(mesh instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
    return mesh;
  });
}

function geometryOf(mesh: Mesh): BufferGeometry {
  return mesh.geometry;
}

function materialsOf(mesh: Mesh): Material[] {
  const material: Material | Material[] = mesh.material;
  return Array.isArray(material) ? material : [material];
}

function lampIntensity(root: Object3D): number {
  const lamp = part(root, 'ration-lamp');
  if (!(lamp instanceof Mesh) || !(lamp.material instanceof MeshStandardMaterial)) {
    throw new Error('The lamp should use a standard material');
  }
  return lamp.material.emissiveIntensity;
}

function lidAngle(root: Object3D): number {
  return -part(root, 'ration-lid').rotation.x;
}

function latchAngle(root: Object3D): number {
  return part(root, 'ration-latches').rotation.x;
}

function shownPacks(root: Object3D): number {
  return packMeshes(root).reduce((total, mesh) => total + mesh.count, 0);
}

/** Visits every drawn vertex in world space, instances included. */
function eachVertex(root: Object3D, visit: (vertex: Vector3) => void): void {
  root.updateWorldMatrix(true, true);
  const vertex = new Vector3();
  const instance = new Matrix4();
  const world = new Matrix4();
  for (const mesh of meshesOf(root)) {
    const position = geometryOf(mesh).getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, instance);
        world.multiply(instance);
      }
      for (let i = 0; i < position.count; i += 1) {
        vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(world);
        visit(vertex);
      }
    }
  }
}

function boundsOf(root: Object3D): Box3 {
  const box = new Box3();
  eachVertex(root, (vertex) => box.expandByPoint(vertex));
  return box;
}

/** Conservative box around each ration currently shown. */
function packBoxes(root: Object3D): Box3[] {
  const boxes: Box3[] = [];
  const matrix = new Matrix4();
  for (const mesh of packMeshes(root)) {
    const geometry = geometryOf(mesh);
    const local = geometry.boundingBox;
    if (!local) throw new Error('Missing ration bounds');
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, matrix);
      boxes.push(local.clone().applyMatrix4(matrix));
    }
  }
  return boxes;
}

function run(
  cassette: RationCassette,
  seconds: number,
  fill: number,
  activity: number,
  framesPerSecond = 60,
): void {
  const frames = Math.round(seconds * framesPerSecond);
  for (let frame = 0; frame < frames; frame += 1) {
    cassette.tick(1 / framesPerSecond, fill, activity, false);
  }
}

/** Every number that defines the visible pose. */
function poseOf(root: Object3D): number[] {
  const sleeves = part(root, 'ration-strut-sleeves');
  const rods = part(root, 'ration-strut-rods');
  const pose = [
    lidAngle(root),
    latchAngle(root),
    sleeves.rotation.x,
    rods.rotation.x,
    rods.position.y,
    rods.position.z,
    lampIntensity(root),
  ];
  for (const mesh of packMeshes(root)) {
    pose.push(mesh.count, ...Array.from(mesh.instanceMatrix.array));
  }
  return pose;
}

function sameNumbers(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

describe('rationCassette envelope', () => {
  it('stands on the ground within the closed footprint for every seed', () => {
    for (const seed of SEEDS) {
      const cassette = rationCassette(seed);
      cassette.tick(0, 1, 0, false);
      const box = boundsOf(cassette.group);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeLessThan(0.79);
      expect(box.max.x).toBeLessThanOrEqual(0.51);
      expect(box.min.x).toBeGreaterThanOrEqual(-0.51);
      expect(box.max.z).toBeLessThanOrEqual(0.4);
      expect(box.min.z).toBeGreaterThanOrEqual(-0.4);
      // It should also make use of the space it was given.
      expect(box.max.x - box.min.x).toBeGreaterThan(0.9);
      expect(box.max.y).toBeGreaterThan(0.7);
      cassette.dispose();
    }
  });

  it('stays under the open height, and only overhangs to the rear', () => {
    const cassette = rationCassette(3);
    for (let step = 0; step <= 20; step += 1) {
      cassette.tick(0, 1, step / 20, true);
      const box = boundsOf(cassette.group);
      expect(box.max.y).toBeLessThan(1.38);
      expect(box.min.y).toBeGreaterThan(-1e-5);
      expect(box.max.z).toBeLessThanOrEqual(0.4);
      expect(Math.max(box.max.x, -box.min.x)).toBeLessThanOrEqual(0.51);
    }
    const open = boundsOf(cassette.group);
    expect(open.max.y).toBeGreaterThan(1.1);
    expect(open.min.z).toBeLessThan(-0.4);
    cassette.dispose();
  });

  it('never drives the lid through the case', () => {
    const cassette = rationCassette(3);
    const lid = part(cassette.group, 'ration-lid');
    for (let step = 0; step <= 40; step += 1) {
      cassette.tick(0, 1, step / 40, true);
      let intrusions = 0;
      eachVertex(lid, (vertex) => {
        const insideCase =
          Math.abs(vertex.x) < 0.439 &&
          Math.abs(vertex.z) < 0.319 &&
          vertex.y > 0.106 &&
          vertex.y < 0.529;
        if (insideCase) intrusions += 1;
      });
      expect(intrusions).toBe(0);
    }
    cassette.dispose();
  });
});

describe('rationCassette mechanism', () => {
  it('releases the latches, then lifts the lid slowly to its stop', () => {
    const cassette = rationCassette(11);
    const { group } = cassette;
    cassette.tick(0, 1, 0, false);
    expect(lidAngle(group)).toBeCloseTo(0, 10);
    expect(latchAngle(group)).toBeCloseTo(0, 10);

    // 0.10 s
    run(cassette, 0.1, 1, 1);
    expect(latchAngle(group)).toBeGreaterThan(0);
    expect(latchAngle(group)).toBeLessThan(LATCH_RELEASED);
    expect(lidAngle(group)).toBeCloseTo(0, 10);

    // 0.25 s
    run(cassette, 0.15, 1, 1);
    expect(latchAngle(group)).toBeGreaterThan(0.25);
    expect(lidAngle(group)).toBeCloseTo(0, 10);

    // 1 s
    run(cassette, 0.75, 1, 1);
    expect(latchAngle(group)).toBeCloseTo(LATCH_RELEASED, 6);
    expect(lidAngle(group)).toBeGreaterThan(0.9);
    expect(lidAngle(group)).toBeLessThan(1.4);

    // 8 s
    run(cassette, 7, 1, 1);
    expect(lidAngle(group)).toBeCloseTo(LID_OPEN, 6);
    cassette.dispose();
  });

  it('moves one way while opening, without overshoot or jumps', () => {
    const cassette = rationCassette(11);
    let previous = 0;
    for (let frame = 0; frame < 480; frame += 1) {
      cassette.tick(1 / 60, 1, 1, false);
      const angle = lidAngle(cassette.group);
      expect(angle).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(angle - previous).toBeLessThan(0.05);
      expect(angle).toBeLessThanOrEqual(LID_OPEN + 1e-9);
      previous = angle;
    }
    cassette.dispose();
  });

  it('shuts the lid before the latches grip again', () => {
    const cassette = rationCassette(11);
    const { group } = cassette;
    cassette.tick(0, 1, 1, true);
    let sawLidMoving = false;
    let sawLatchMoving = false;
    for (let frame = 0; frame < 480; frame += 1) {
      cassette.tick(1 / 60, 1, 0, false);
      if (lidAngle(group) > 1e-6) {
        sawLidMoving = true;
        expect(latchAngle(group)).toBeCloseTo(LATCH_RELEASED, 6);
      } else if (latchAngle(group) > 1e-6 && latchAngle(group) < LATCH_RELEASED - 1e-6) {
        sawLatchMoving = true;
      }
    }
    expect(sawLidMoving).toBe(true);
    expect(sawLatchMoving).toBe(true);
    expect(lidAngle(group)).toBeCloseTo(0, 10);
    expect(latchAngle(group)).toBeCloseTo(0, 10);
    cassette.dispose();
  });

  it('survives a change of mind halfway without leaving its range', () => {
    const cassette = rationCassette(11);
    for (let frame = 0; frame < 900; frame += 1) {
      cassette.tick(1 / 60, 1, Math.floor(frame / 40) % 2, false);
      expect(lidAngle(cassette.group)).toBeGreaterThanOrEqual(0);
      expect(lidAngle(cassette.group)).toBeLessThanOrEqual(LID_OPEN + 1e-9);
      expect(latchAngle(cassette.group)).toBeGreaterThanOrEqual(0);
      expect(latchAngle(cassette.group)).toBeLessThanOrEqual(LATCH_RELEASED + 1e-9);
    }
    cassette.dispose();
  });

  it('keeps the strut rods engaged in their sleeves and pinned to the lid', () => {
    const cassette = rationCassette(11);
    const { group } = cassette;
    const lid = part(group, 'ration-lid');
    const sleeves = part(group, 'ration-strut-sleeves');
    const rods = part(group, 'ration-strut-rods');
    const pin = new Vector3();
    for (let step = 0; step <= 20; step += 1) {
      cassette.tick(0, 1, step / 20, true);
      const length = sleeves.position.distanceTo(rods.position);
      // Rod 0.36 long, sleeve 0.30 long: neither pokes out nor pulls apart.
      expect(length).toBeGreaterThan(0.36);
      expect(length).toBeLessThan(0.36 + 0.3 - 0.02);
      group.updateWorldMatrix(true, true);
      pin.set(0, 0.05, 0.16).applyMatrix4(lid.matrixWorld);
      expect(pin.distanceTo(rods.position)).toBeLessThan(1e-6);
      // The rod's far end must point back at the case anchor.
      pin.set(0, -length, 0).applyMatrix4(rods.matrixWorld);
      expect(pin.distanceTo(sleeves.position)).toBeLessThan(1e-6);
    }
    cassette.dispose();
  });

  it('reaches the same pose whatever the frame rate', () => {
    // Every rate divides the duration into whole frames, and the stock stops
    // between two rations (3 + 7.5), away from any rounding boundary.
    const duration = 1.5;
    const settle = (advance: (cassette: RationCassette) => void): number[] => {
      const cassette = rationCassette(5);
      cassette.tick(0, 0.25, 0, false);
      advance(cassette);
      const pose = poseOf(cassette.group);
      cassette.dispose();
      return pose;
    };
    const reference = settle((cassette) => cassette.tick(duration, 1, 0.8, false));
    for (const framesPerSecond of [4, 24, 60, 144, 240, 1000]) {
      const pose = settle((cassette) => run(cassette, duration, 1, 0.8, framesPerSecond));
      expect(pose).toHaveLength(reference.length);
      pose.forEach((value, index) => expect(value).toBeCloseTo(reference[index] ?? Number.NaN, 4));
    }
  });
});

describe('rationCassette contents', () => {
  it('shows whole rations in proportion to the stock', () => {
    const expected: [number, number][] = [
      [0, 0],
      [0.001, 1],
      [0.25, 3],
      [0.5, 6],
      [0.75, 9],
      [1, PACK_TOTAL],
    ];
    const cassette = rationCassette(2);
    for (const [fill, count] of expected) {
      cassette.tick(0, fill, 0, true);
      expect(shownPacks(cassette.group)).toBe(count);
    }
    for (const mesh of packMeshes(cassette.group)) expect(mesh.count).toBe(PACK_TOTAL / 2);
    cassette.dispose();
  });

  it('shows the initial stock at once, then moves rations one at a time', () => {
    const cassette = rationCassette(2);
    const { group } = cassette;
    cassette.tick(1 / 60, 1, 0, false);
    expect(shownPacks(group)).toBe(PACK_TOTAL);

    let previous = PACK_TOTAL;
    for (let frame = 0; frame < 240; frame += 1) {
      cassette.tick(1 / 60, 0, 0, false);
      const shown = shownPacks(group);
      expect(shown).toBeLessThanOrEqual(previous);
      expect(previous - shown).toBeLessThanOrEqual(1);
      previous = shown;
    }
    expect(previous).toBe(0);

    // Half a second at five rations per second: the third is on its way in.
    cassette.tick(0.5, 1, 0, false);
    expect(shownPacks(group)).toBe(3);
    cassette.tick(10, 1, 0, false);
    expect(shownPacks(group)).toBe(PACK_TOTAL);
    cassette.dispose();
  });

  it('never scales the food, even while it moves', () => {
    const cassette = rationCassette(2);
    const matrix = new Matrix4();
    const scale = new Vector3();
    cassette.tick(0, 0, 0, false);
    for (let frame = 0; frame < 60; frame += 1) {
      cassette.tick(0.05, 1, 0, false);
      for (const mesh of packMeshes(cassette.group)) {
        expect(mesh.scale.toArray()).toEqual([1, 1, 1]);
        for (let i = 0; i < mesh.instanceMatrix.count; i += 1) {
          mesh.getMatrixAt(i, matrix);
          scale.setFromMatrixScale(matrix);
          expect(scale.x).toBeCloseTo(1, 5);
          expect(scale.y).toBeCloseTo(1, 5);
          expect(scale.z).toBeCloseTo(1, 5);
        }
      }
    }
    cassette.dispose();
  });

  it('keeps rations inside the liner, clear of the lid and of each other', () => {
    for (const seed of SEEDS) {
      const cassette = rationCassette(seed);
      cassette.tick(0, 0, 0, false);
      for (let frame = 0; frame < 60; frame += 1) {
        cassette.tick(0.05, 1, 0, false);
        for (const box of packBoxes(cassette.group)) {
          expect(Math.max(box.max.x, -box.min.x)).toBeLessThan(0.372);
          expect(Math.max(box.max.z, -box.min.z)).toBeLessThan(0.252);
          expect(box.min.y).toBeGreaterThan(0.17);
          expect(box.max.y).toBeLessThan(0.635);
        }
      }
      const boxes = packBoxes(cassette.group);
      expect(boxes).toHaveLength(PACK_TOTAL);
      boxes.forEach((box, index) => {
        for (const other of boxes.slice(index + 1)) expect(box.intersectsBox(other)).toBe(false);
      });
      cassette.dispose();
    }
  });

  it('keeps culling bounds valid for rations stowed after an empty start', () => {
    const cassette = rationCassette(2);
    cassette.tick(0, 0, 0, false);
    const spheres = packMeshes(cassette.group).map((mesh) => mesh.boundingSphere?.clone());
    cassette.tick(1.1, 1, 0, false);
    packMeshes(cassette.group).forEach((mesh, index) => {
      const sphere = spheres[index];
      if (!sphere) throw new Error('Missing culling sphere');
      const position = geometryOf(mesh).getAttribute('position');
      const matrix = new Matrix4();
      const vertex = new Vector3();
      let farthest = 0;
      for (let i = 0; i < mesh.count; i += 1) {
        mesh.getMatrixAt(i, matrix);
        for (let v = 0; v < position.count; v += 1) {
          vertex.set(position.getX(v), position.getY(v), position.getZ(v)).applyMatrix4(matrix);
          farthest = Math.max(farthest, vertex.distanceTo(sphere.center));
        }
      }
      expect(mesh.count).toBeGreaterThan(0);
      expect(farthest).toBeLessThanOrEqual(sphere.radius + 1e-5);
    });
    cassette.dispose();
  });
});

describe('rationCassette lamp', () => {
  it('is lit when stocked, dim when empty, and only breathes gently', () => {
    const cassette = rationCassette(2);
    cassette.tick(0, 0, 0, true);
    const dim = lampIntensity(cassette.group);
    cassette.tick(0, 1, 0, true);
    const lit = lampIntensity(cassette.group);
    expect(dim).toBeLessThan(0.1);
    expect(lit).toBeGreaterThan(dim * 10);

    let previous = lit;
    for (let frame = 0; frame < 600; frame += 1) {
      cassette.tick(1 / 60, 1, 0, false);
      const intensity = lampIntensity(cassette.group);
      expect(Math.abs(intensity - lit)).toBeLessThanOrEqual(lit * 0.1 + 1e-9);
      expect(Math.abs(intensity - previous)).toBeLessThan(0.02);
      previous = intensity;
    }
    cassette.dispose();
  });
});

describe('rationCassette reduced motion', () => {
  it('shows the requested state at once and holds it still', () => {
    const cassette = rationCassette(9);
    cassette.tick(1 / 60, 0.5, 1, true);
    expect(lidAngle(cassette.group)).toBeCloseTo(LID_OPEN, 10);
    expect(shownPacks(cassette.group)).toBe(6);
    const pose = poseOf(cassette.group);
    for (const seconds of [0, 0.001, 0.016, 0.4, 5]) {
      cassette.tick(seconds, 0.5, 1, true);
      expect(poseOf(cassette.group)).toEqual(pose);
    }
    cassette.dispose();
  });

  it('interrupts a movement, and hands back without a jump', () => {
    const cassette = rationCassette(9);
    run(cassette, 0.8, 1, 1);
    expect(lidAngle(cassette.group)).toBeGreaterThan(0.1);
    cassette.tick(1 / 60, 1, 0, true);
    expect(lidAngle(cassette.group)).toBeCloseTo(0, 10);
    const pose = poseOf(cassette.group);
    cassette.tick(0, 1, 0, false);
    expect(poseOf(cassette.group)).toEqual(pose);
    run(cassette, 0.5, 1, 0);
    expect(lidAngle(cassette.group)).toBeCloseTo(0, 10);
    cassette.dispose();
  });
});

describe('rationCassette input safety', () => {
  it('clamps out-of-range inputs', () => {
    const cassette = rationCassette(1);
    cassette.tick(0, 40, 40, true);
    expect(shownPacks(cassette.group)).toBe(PACK_TOTAL);
    expect(lidAngle(cassette.group)).toBeCloseTo(LID_OPEN, 10);
    cassette.tick(0, -3, -3, true);
    expect(shownPacks(cassette.group)).toBe(0);
    expect(lidAngle(cassette.group)).toBeCloseTo(0, 10);
    cassette.dispose();
  });

  it('holds the last valid state when given non-finite inputs', () => {
    const cassette = rationCassette(1);
    cassette.tick(0, 0.5, 1, true);
    const pose = poseOf(cassette.group);
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      cassette.tick(bad, bad, bad, false);
      cassette.tick(bad, bad, bad, true);
      expect(poseOf(cassette.group)).toEqual(pose);
    }
    cassette.dispose();
  });

  it('treats a negative or invalid duration as no elapsed time', () => {
    const cassette = rationCassette(1);
    run(cassette, 0.6, 1, 1);
    const pose = poseOf(cassette.group);
    for (const seconds of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY]) {
      cassette.tick(seconds, 1, 1, false);
    }
    poseOf(cassette.group).forEach((value, index) =>
      expect(value).toBeCloseTo(pose[index] ?? Number.NaN, 9),
    );
    cassette.dispose();
  });

  it('waits for a valid stock before treating it as the initial one', () => {
    const cassette = rationCassette(1);
    cassette.tick(1 / 60, Number.NaN, 0, false);
    expect(shownPacks(cassette.group)).toBe(0);
    cassette.tick(1 / 60, 1, 0, false);
    expect(shownPacks(cassette.group)).toBe(PACK_TOTAL);
    cassette.dispose();
  });

  it('stays finite after very long steps and for unusual seeds', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -12.7, 1e300]) {
      const cassette = rationCassette(seed);
      cassette.tick(1e9, 1, 1, false);
      cassette.tick(Number.MAX_VALUE, 0.3, 0.4, false);
      expect(poseOf(cassette.group).every((value) => Number.isFinite(value))).toBe(true);
      const box = boundsOf(cassette.group);
      const corners = [...box.min.toArray(), ...box.max.toArray()];
      expect(corners.every((value) => Number.isFinite(value))).toBe(true);
      cassette.dispose();
    }
  });
});

describe('rationCassette resources', () => {
  it('stays within the draw and triangle budgets', () => {
    const cassette = rationCassette(1);
    cassette.tick(0, 1, 1, true);
    let draws = 0;
    let triangles = 0;
    for (const mesh of meshesOf(cassette.group)) {
      const geometry = geometryOf(mesh);
      draws += materialsOf(mesh).length;
      const corners = geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
      triangles += (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }
    expect(draws).toBeLessThanOrEqual(18);
    expect(triangles).toBeLessThan(60_000);
    cassette.dispose();
  });

  it('uses opaque, untextured physical materials only', () => {
    const cassette = rationCassette(1);
    for (const mesh of meshesOf(cassette.group)) {
      for (const material of materialsOf(mesh)) {
        if (!(material instanceof MeshStandardMaterial)) throw new Error('Expected PBR');
        expect(material.transparent).toBe(false);
        expect(material.map).toBeNull();
        expect(material.normalMap).toBeNull();
        expect(material.emissiveMap).toBeNull();
        expect(material.envMap).toBeNull();
      }
    }
    cassette.dispose();
  });

  it('builds finite geometry with unit normals and outward winding', () => {
    const cassette = rationCassette(1);
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const facing = new Vector3();
    const normal = new Vector3();
    for (const mesh of meshesOf(cassette.group)) {
      const geometry = geometryOf(mesh);
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (!index) throw new Error(`${mesh.name} should be indexed`);

      let invalid = 0;
      for (let i = 0; i < position.count; i += 1) {
        a.set(position.getX(i), position.getY(i), position.getZ(i));
        normal.set(normals.getX(i), normals.getY(i), normals.getZ(i));
        const isUnit = Math.abs(normal.length() - 1) <= 1e-3;
        if (!Number.isFinite(a.lengthSq()) || !isUnit) invalid += 1;
      }
      expect(invalid, `${mesh.name}: invalid vertices`).toBe(0);

      let flipped = 0;
      for (let i = 0; i < index.count; i += 3) {
        const ia = index.getX(i);
        const ib = index.getX(i + 1);
        const ic = index.getX(i + 2);
        a.set(position.getX(ia), position.getY(ia), position.getZ(ia));
        b.set(position.getX(ib), position.getY(ib), position.getZ(ib)).sub(a);
        c.set(position.getX(ic), position.getY(ic), position.getZ(ic)).sub(a);
        facing.crossVectors(b, c);
        // Slivers have no reliable direction in single precision.
        if (facing.length() < 1e-8) continue;
        normal.set(
          normals.getX(ia) + normals.getX(ib) + normals.getX(ic),
          normals.getY(ia) + normals.getY(ib) + normals.getY(ic),
          normals.getZ(ia) + normals.getZ(ib) + normals.getZ(ic),
        );
        if (facing.dot(normal) <= 0) flipped += 1;
      }
      expect(flipped, `${mesh.name}: flipped triangles`).toBe(0);
    }
    cassette.dispose();
  });

  it('reuses every object and buffer from one frame to the next', () => {
    const cassette = rationCassette(1);
    const inventory = (): unknown[] =>
      meshesOf(cassette.group).flatMap((mesh): unknown[] => {
        const geometry = geometryOf(mesh);
        const buffers = Object.values(geometry.attributes).map((attribute) => attribute.array);
        const instances: unknown[] =
          mesh instanceof InstancedMesh ? [mesh.instanceMatrix.array, mesh.instanceColor] : [];
        return [mesh, geometry, ...materialsOf(mesh), ...buffers, ...instances];
      });
    const before = inventory();
    for (let frame = 0; frame < 600; frame += 1) {
      cassette.tick(1 / 60, (frame % 90) / 90, (frame % 200) / 200, frame % 150 === 0);
    }
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, index) => Object.is(item, before[index]))).toBe(true);
    cassette.dispose();
  });

  it('uploads nothing once at rest', () => {
    const cassette = rationCassette(1);
    cassette.tick(0, 0.5, 1, true);
    const versions = (): number[] =>
      packMeshes(cassette.group).map((mesh) => mesh.instanceMatrix.version);
    const settled = versions();
    run(cassette, 2, 0.5, 1);
    expect(versions()).toEqual(settled);
    cassette.dispose();
  });

  it('is deterministic per seed and varies between seeds', () => {
    const first = rationCassette(77);
    const second = rationCassette(77);
    const other = rationCassette(78);
    const buffers = (cassette: RationCassette): ArrayLike<number>[] =>
      meshesOf(cassette.group).flatMap((mesh): ArrayLike<number>[] => [
        ...Object.values(geometryOf(mesh).attributes).map((attribute) => attribute.array),
        ...(mesh instanceof InstancedMesh ? [mesh.instanceMatrix.array] : []),
      ]);
    const reference = buffers(first);
    const twin = buffers(second);
    const variant = buffers(other);
    expect(twin).toHaveLength(reference.length);
    expect(variant).toHaveLength(reference.length);
    expect(reference.every((buffer, i) => sameNumbers(buffer, twin[i] ?? []))).toBe(true);
    expect(reference.every((buffer, i) => sameNumbers(buffer, variant[i] ?? []))).toBe(false);
    for (const cassette of [first, second, other]) cassette.dispose();
  });

  it('leaves the transform of its root to the host', () => {
    const cassette = rationCassette(1);
    cassette.group.position.set(4, 5, 6);
    cassette.group.rotation.y = 0.7;
    cassette.group.scale.setScalar(2);
    run(cassette, 1, 1, 1);
    expect(cassette.group.position.toArray()).toEqual([4, 5, 6]);
    expect(cassette.group.rotation.y).toBe(0.7);
    expect(cassette.group.scale.toArray()).toEqual([2, 2, 2]);
    cassette.dispose();
  });
});

describe('rationCassette disposal', () => {
  it('frees each owned resource exactly once and spares the host ones', () => {
    const cassette = rationCassette(1);
    const neighbour = rationCassette(1);
    const scene = new Group();
    scene.add(cassette.group, neighbour.group);

    /** Counts the 'dispose' events of every distinct resource under a root. */
    const watch = (root: Object3D): Map<string, number> => {
      const releases = new Map<string, number>();
      const register = (uuid: string): (() => void) => {
        releases.set(uuid, 0);
        return () => {
          releases.set(uuid, (releases.get(uuid) ?? 0) + 1);
        };
      };
      for (const mesh of meshesOf(root)) {
        const geometry = geometryOf(mesh);
        if (!releases.has(geometry.uuid)) {
          geometry.addEventListener('dispose', register(geometry.uuid));
        }
        for (const material of materialsOf(mesh)) {
          if (!releases.has(material.uuid)) {
            material.addEventListener('dispose', register(material.uuid));
          }
        }
        if (mesh instanceof InstancedMesh) {
          mesh.addEventListener('dispose', register(mesh.uuid));
        }
      }
      return releases;
    };
    const owned = watch(cassette.group);
    const foreign = watch(neighbour.group);

    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    guest.name = 'guest';
    cassette.group.add(guest);
    const guestReleases = watch(guest);

    cassette.dispose();
    cassette.dispose();

    // 13 geometries, 7 materials and 2 instance pools.
    expect(owned.size).toBe(22);
    expect([...owned.values()].every((count) => count === 1)).toBe(true);
    expect([...foreign.values()].every((count) => count === 0)).toBe(true);
    expect([...guestReleases.values()]).toEqual([0, 0]);
    expect(cassette.group.parent).toBeNull();
    expect(neighbour.group.parent).toBe(scene);
    expect(guest.parent).toBe(cassette.group);

    neighbour.dispose();
    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const cassette = rationCassette(1);
    cassette.tick(0, 0.5, 0, true);
    const pose = poseOf(cassette.group);
    cassette.dispose();
    expect(() => cassette.tick(1, 1, 1, false)).not.toThrow();
    expect(() => cassette.tick(1, 1, 1, true)).not.toThrow();
    expect(poseOf(cassette.group)).toEqual(pose);
  });

  it('can be disposed without ever being attached or ticked', () => {
    const cassette = rationCassette(1);
    expect(() => cassette.dispose()).not.toThrow();
    expect(cassette.group.parent).toBeNull();
  });
});
