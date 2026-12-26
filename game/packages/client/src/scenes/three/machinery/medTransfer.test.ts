/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MED_TRANSFER_CYCLE as C, createMedTransfer, type MedTransfer } from './medTransfer';

type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

const live: MedTransfer[] = [];
const make = (seed = 0): MedTransfer => {
  const bay = createMedTransfer(seed);
  live.push(bay);
  return bay;
};
afterEach(() => {
  for (const bay of live.splice(0)) bay.dispose();
});

const find = <T extends Object3D>(bay: MedTransfer, name: string): T => {
  const node = bay.group.getObjectByName(name);
  if (!node) throw new Error(`missing part: ${name}`);
  return node as T;
};
const meshes = (root: Object3D): Part[] => {
  const found: Part[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) found.push(node as Part);
  });
  return found;
};
const copies = (mesh: Mesh): number => (mesh instanceof InstancedMesh ? mesh.count : 1);

/** Exact vertex bounds; Box3.setFromObject would reuse cached instance bounds. */
function bounds(root: Object3D): Box3 {
  const box = new Box3().makeEmpty();
  const matrix = new Matrix4();
  const point = new Vector3();
  root.updateWorldMatrix(true, true);
  for (const mesh of meshes(root)) {
    const position = mesh.geometry.getAttribute('position');
    for (let copy = 0; copy < copies(mesh); copy++) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, matrix);
      else matrix.identity();
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i++)
        box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  }
  return box;
}

const craft = (bay: MedTransfer): Object3D => find(bay, 'ambulance');
const glow = (bay: MedTransfer, name: string): number => find<Part>(bay, name).material.emissiveIntensity;
/** 1 when the clamps grip, about .5 when fully open. */
const grip = (bay: MedTransfer): number => {
  const matrix = new Matrix4();
  find<InstancedMesh>(bay, 'clamps').getMatrixAt(0, matrix);
  return new Vector3(0, 0, 1).transformDirection(matrix).z;
};
const snapshot = (bay: MedTransfer): number[] => {
  bay.group.updateMatrixWorld(true);
  return meshes(bay.group).flatMap((mesh) => [
    ...mesh.matrixWorld.elements,
    mesh.material.emissiveIntensity,
    ...(mesh instanceof InstancedMesh ? Array.from(mesh.instanceMatrix.array) : []),
  ]);
};

describe('budget and dimensions', () => {
  it('stays within draw, triangle and material budgets using opaque solids', () => {
    const parts = meshes(make().group);
    const triangles = parts.reduce(
      (sum, mesh) => sum + ((mesh.geometry.getIndex()?.count ?? 0) / 3) * copies(mesh),
      0,
    );
    expect(parts.length).toBeLessThanOrEqual(10);
    expect(triangles).toBeGreaterThan(5000);
    expect(triangles).toBeLessThanOrEqual(20000);
    const materials = new Set(parts.map((mesh) => mesh.material));
    expect(materials.size).toBeLessThanOrEqual(4);
    for (const material of materials) {
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect(material.transparent).toBe(false);
    }
  });

  it('has finite positions, unit normals and valid indices', () => {
    for (const { geometry, name } of meshes(make(7).group)) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const vector = new Vector3();
      let bad = 0;
      for (let i = 0; i < position.count; i++) {
        if (!Number.isFinite(vector.fromBufferAttribute(position, i).lengthSq())) bad++;
        if (!(Math.abs(vector.fromBufferAttribute(normal, i).length() - 1) < 1e-3)) bad++;
      }
      for (const i of geometry.getIndex()?.array ?? []) if (i >= position.count) bad++;
      expect(bad, name).toBe(0);
    }
  });

  it('fills the patch at rest and never leaves it in flight', () => {
    const bay = make();
    const rest = bounds(bay.group).getSize(new Vector3());
    expect(Math.min(rest.x, rest.y)).toBeGreaterThan(0.84);
    expect(rest.z).toBeGreaterThan(0.9);
    const swept = new Box3().makeEmpty();
    for (const activity of [0.5, 1]) {
      for (let t = 0; t < C.period; t += 0.5) {
        bay.tick(t, activity, false);
        swept.union(bounds(bay.group));
      }
    }
    expect(Math.min(swept.min.x, swept.min.y)).toBeGreaterThanOrEqual(-0.5);
    expect(Math.max(swept.max.x, swept.max.y)).toBeLessThanOrEqual(0.5);
    expect(swept.min.z).toBeGreaterThanOrEqual(-1e-6);
    expect(swept.max.z).toBeLessThanOrEqual(1.05);
  });
});

describe('docking cycle', () => {
  it('heats and releases before lifting, then turns, sinks and clamps', () => {
    const bay = make();
    const docked = craft(bay).position.clone();
    bay.tick(C.heat, 1, false);
    expect(glow(bay, 'thrusters')).toBeCloseTo(0, 6);
    expect(grip(bay)).toBeCloseTo(1, 6);
    bay.tick(4.25, 1, false);
    expect(glow(bay, 'thrusters')).toBeGreaterThan(1.5);
    expect(grip(bay)).toBeLessThan(0.6);
    expect(find(bay, 'umbilical').rotation.z).toBeGreaterThan(1.4);
    expect(craft(bay).position.z).toBeCloseTo(docked.z, 6);
    bay.tick(8.5, 1, false);
    expect(craft(bay).position.z).toBeGreaterThan(docked.z + 0.2);
    expect(craft(bay).rotation.x).toBeGreaterThan(0.05);
    bay.tick(10.1, 1, false);
    expect(craft(bay).rotation.z).toBeCloseTo(-0.34, 3);
    bay.tick(11.9, 1, false);
    expect(craft(bay).rotation.x).toBeLessThan(-0.05);
    bay.tick(13.4, 1, false);
    expect(craft(bay).rotation.z).toBeCloseTo(0, 6);
    expect(craft(bay).position.z).toBeGreaterThan(docked.z + 0.2);
    bay.tick(C.period - 0.01, 1, false);
    expect(craft(bay).position.distanceTo(docked)).toBeLessThan(1e-4);
    expect(grip(bay)).toBeCloseTo(1, 6);
    expect(glow(bay, 'thrusters')).toBeCloseTo(0, 6);
  });

  it('absorbs the landing with one dip and a smaller rebound', () => {
    const bay = make();
    const rest = craft(bay).position.z;
    const heights = (from: number, to: number): number[] => {
      const values: number[] = [];
      for (let t = from; t <= to; t += 0.01) {
        bay.tick(t, 1, false);
        values.push(craft(bay).position.z - rest);
      }
      return values;
    };
    const dip = -Math.min(...heights(C.touchdown, 16.9));
    const rebound = Math.max(...heights(16.9, 17.6));
    expect(dip).toBeGreaterThan(0.002);
    expect(rebound).toBeGreaterThan(0);
    expect(rebound).toBeLessThan(dip);
  });

  it('moves without jumps and never pushes a foot through the pad', () => {
    const bay = make();
    const gear = find<InstancedMesh>(bay, 'landing-gear');
    const deck = bounds(gear).min.z;
    const before = craft(bay).position.clone();
    let step = 0;
    let lowest = Infinity;
    for (let frame = 0; frame <= C.period * 60; frame++) {
      bay.tick(frame / 60, 1, false);
      step = Math.max(step, craft(bay).position.distanceTo(before));
      before.copy(craft(bay).position);
      if (frame % 6 === 0) lowest = Math.min(lowest, bounds(gear).min.z);
    }
    expect(step).toBeLessThan(0.006);
    expect(lowest).toBeGreaterThan(deck - 0.001);
  });

  it('hovers in place at low activity and pulses below three flashes per second', () => {
    const bay = make();
    const docked = craft(bay).position.clone();
    bay.tick(10, 0.35, false);
    expect(craft(bay).position.z).toBeGreaterThan(docked.z + 0.05);
    expect(craft(bay).position.x).toBeCloseTo(docked.x, 9);
    expect(craft(bay).position.y).toBeCloseTo(docked.y, 9);
    const levels = Array.from(
      { length: C.period * 50 },
      (_, i) => (bay.tick(i / 50, 1, false), glow(bay, 'beacon')),
    );
    const peaks = levels.filter(
      (v, i) => v > (levels[i - 1] ?? Infinity) && v >= (levels[i + 1] ?? Infinity),
    ).length;
    expect(peaks).toBeGreaterThan(5);
    expect(peaks / C.period).toBeLessThan(3);
  });
});

describe('inputs and lifetime', () => {
  it('gives the same pose at any frame rate and wraps cleanly', () => {
    const [fast, slow] = [make(3), make(3)];
    for (let i = 0; i <= 240 * 9; i++) fast.tick(i / 240, 0.8, false);
    slow.tick(9, 0.8, false);
    expect(snapshot(fast)).toEqual(snapshot(slow));
    slow.tick(9 - C.period, 0.8, false);
    snapshot(slow).forEach((value, i) => expect(value).toBeCloseTo(snapshot(fast)[i] ?? NaN, 5));
  });

  it('parks at zero activity and freezes under reduced motion', () => {
    const bay = make();
    const parked = snapshot(bay);
    bay.tick(9, 1, false);
    bay.tick(9, 0, false);
    expect(snapshot(bay)).toEqual(parked);
    bay.tick(9, 1, true);
    const calm = snapshot(bay);
    const uploads = find<InstancedMesh>(bay, 'clamps').instanceMatrix.version;
    expect(glow(bay, 'beacon')).toBeGreaterThan(0.5);
    for (let t = 0; t < 40; t += 0.7) bay.tick(t, 1, true);
    expect(snapshot(bay)).toEqual(calm);
    expect(find<InstancedMesh>(bay, 'clamps').instanceMatrix.version).toBe(uploads);
  });

  it('survives invalid inputs and varies safely with the seed', () => {
    const bay = make(NaN);
    bay.tick(9, 5, false);
    const flying = snapshot(bay);
    bay.tick(NaN, 1, false);
    expect(snapshot(bay)).toEqual(flying);
    for (const bad of [NaN, -3, Infinity]) bay.tick(bad, bad, false);
    expect(snapshot(bay).every(Number.isFinite)).toBe(true);
    const paint = (seed: number): number[] =>
      Array.from(find<Part>(make(seed), 'hull').geometry.getAttribute('color').array);
    expect(paint(4)).toEqual(paint(4));
    expect(paint(4)).not.toEqual(paint(5));
  });

  it('reuses its resources, then frees only its own exactly once', () => {
    const bay = make();
    const host = new Group().add(bay.group);
    const guest = new Mesh(new BufferGeometry(), new MeshStandardMaterial());
    bay.group.add(guest);
    const own = meshes(bay.group).filter((mesh) => mesh !== guest);
    const inventory = () =>
      own.flatMap((mesh) => [
        mesh.geometry.uuid,
        mesh.material.uuid,
        mesh.geometry.getAttribute('position').array,
      ]);
    const initial = inventory();
    for (let i = 0; i < 300; i++) bay.tick(i / 10, 1, false);
    inventory().forEach((item, i) => expect(item).toBe(initial[i]));

    const freed = vi.fn();
    const guestFreed = vi.fn();
    const owned = new Set(own.flatMap((mesh) => [mesh.geometry, mesh.material]));
    for (const item of owned) (item as BufferGeometry).addEventListener('dispose', freed);
    const map = find<Part>(bay, 'hull').material.roughnessMap;
    map?.addEventListener('dispose', freed);
    const instanced = own
      .filter((mesh) => mesh instanceof InstancedMesh)
      .map((mesh) => vi.spyOn(mesh as unknown as InstancedMesh, 'dispose'));
    guest.geometry.addEventListener('dispose', guestFreed);
    guest.material.addEventListener('dispose', guestFreed);

    bay.dispose();
    bay.dispose();
    expect(map).toBeTruthy();
    expect(freed).toHaveBeenCalledTimes(owned.size + 1);
    expect(instanced).toHaveLength(2);
    for (const spy of instanced) expect(spy).toHaveBeenCalledTimes(1);
    expect(guestFreed).not.toHaveBeenCalled();
    expect(bay.group.children).toEqual([guest]);
    expect(host.children).toContain(bay.group);
    expect(() => bay.tick(12, 1, false)).not.toThrow();
  });
});
