/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRetortBank, type RetortBank } from './retortBank';

interface Disposable {
  addEventListener(type: 'dispose', listener: () => void): void;
}

const meshesOf = ({ group }: RetortBank): Mesh[] =>
  group.children.filter((child): child is Mesh => child instanceof Mesh);

function part({ group }: RetortBank, name: string): Mesh {
  const found: Object3D | undefined = group.getObjectByName(`retort-${name}`);
  if (!(found instanceof Mesh)) throw new Error(`missing mesh ${name}`);
  return found;
}

function many(bank: RetortBank, name: string): InstancedMesh {
  const found = part(bank, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
}

function place(bank: RetortBank, name: string, index: number): Vector3 {
  const matrix = new Matrix4();
  many(bank, name).getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
}

/** Exact bounds of what is visible, vertex by vertex, ignoring the declared culling volumes. */
function visibleBounds(bank: RetortBank): Box3 {
  bank.group.updateMatrixWorld(true);
  const box = new Box3();
  const point = new Vector3();
  const instance = new Matrix4();
  for (const mesh of meshesOf(bank)) {
    if (!mesh.visible) continue;
    const places = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let c = 0; c < copies; c++) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(c, instance);
      else instance.identity();
      instance.premultiply(mesh.matrixWorld);
      for (let i = 0; i < places.count; i++)
        box.expandByPoint(point.fromBufferAttribute(places, i).applyMatrix4(instance));
    }
  }
  return box;
}

const poses = (bank: RetortBank): number[] =>
  ['movers', 'conrods']
    .flatMap((name) => Array.from(many(bank, name).instanceMatrix.array))
    .concat(part(bank, 'rotor').rotation.y);
const glow = (bank: RetortBank): number =>
  (part(bank, 'glasses').material as MeshStandardMaterial).emissiveIntensity;
const haze = (bank: RetortBank): number => (part(bank, 'shimmer').material as MeshBasicMaterial).opacity;

function expectSame(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toHaveLength(expected.length);
  expect(
    Math.max(...actual.map((value, i) => Math.abs(value - (expected[i] ?? Number.NaN)))),
  ).toBeLessThan(1e-6);
}

describe('appearance budget', () => {
  it('stays within ten draws, fourteen with one shadow pass, and 20 000 triangles at full capacity', () => {
    const meshes = meshesOf(createRetortBank(7));
    expect(meshes.length).toBeLessThanOrEqual(10);
    expect(meshes.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
    expect(meshes.length + meshes.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    const triangles = meshes.reduce((sum, mesh) => {
      const corners = mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute('position').count;
      return sum + (corners / 3) * (mesh instanceof InstancedMesh ? mesh.instanceMatrix.count : 1);
    }, 0);
    expect(triangles).toBeLessThanOrEqual(20_000);
    expect(triangles).toBeGreaterThan(12_000);
  });

  it('winds every triangle the way its normals face', () => {
    const [a, b, c, n, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const { geometry, name } of meshesOf(createRetortBank(7))) {
      const places = geometry.getAttribute('position'),
        normals = geometry.getAttribute('normal'),
        index = geometry.getIndex();
      const corner = (at: number): number => (index ? index.getX(at) : at);
      let flipped = 0;
      for (let t = 0; t < (index ?? places).count; t += 3) {
        const i = corner(t),
          j = corner(t + 1),
          k = corner(t + 2);
        a.fromBufferAttribute(places, i);
        b.fromBufferAttribute(places, j).sub(a);
        c.fromBufferAttribute(places, k).sub(a);
        n.fromBufferAttribute(normals, i)
          .add(m.fromBufferAttribute(normals, j))
          .add(m.fromBufferAttribute(normals, k));
        if (b.cross(c).dot(n) <= 0) flipped++;
      }
      expect(flipped, name).toBe(0);
    }
  });

  it('is reproducible for a seed, and varies wear but not structure between seeds', () => {
    const [first, again, other] = [createRetortBank(11), createRetortBank(11), createRetortBank(12)];
    const read = (bank: RetortBank, name: string): number[] =>
      Array.from(part(bank, 'shell').geometry.getAttribute(name).array);
    expect(read(again, 'color')).toEqual(read(first, 'color'));
    expect(read(other, 'color')).not.toEqual(read(first, 'color'));
    expect(read(other, 'position')).toEqual(read(first, 'position'));
  });
});

describe('process', () => {
  it('fills the patch and never leaves it, whatever the vents and linkage do', () => {
    const bank = createRetortBank(3);
    const size = visibleBounds(bank).getSize(new Vector3());
    expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0.9);
    for (let i = 0; i <= 24; i++) {
      bank.tick(i * 0.37, 1, false);
      const { min, max } = visibleBounds(bank);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
    }
  });

  it('drives two opposed crossheads through a rigid linkage', () => {
    const bank = createRetortBank(1);
    const rodPose = new Matrix4();
    for (const seconds of [0, 0.125, 0.25, 0.5, 0.8, 1.35]) {
      bank.tick(seconds, 1, false);
      bank.group.updateMatrixWorld(true);
      for (const row of [0, 1]) {
        const side = row === 0 ? 1 : -1;
        const pin = new Vector3(0.035 * side, -0.07 * side, 0).applyMatrix4(
          part(bank, 'rotor').matrixWorld,
        );
        many(bank, 'conrods').getMatrixAt(row, rodPose);
        expect(new Vector3(0.15, 0, 0).applyMatrix4(rodPose).distanceTo(pin)).toBeLessThan(1e-6);
        expect(place(bank, 'conrods', row).distanceTo(place(bank, 'movers', row))).toBeLessThan(1e-6);
      }
    }
    bank.tick(0, 1, false);
    const near = place(bank, 'movers', 0).x;
    bank.tick(0.5, 1, false);
    expect(near - place(bank, 'movers', 0).x).toBeCloseTo(0.07, 6);
  });

  it('lifts one relief vent at a time, in process order, with vapour above it', () => {
    const bank = createRetortBank(1);
    const closed = [0, 1, 2, 3].map((v) => place(bank, 'movers', 4 + v).z);
    for (const open of [0, 1, 2, 3, 0]) {
      bank.tick(open * 2 + 0.6, 1, false);
      closed.forEach((rest, v) =>
        expect(place(bank, 'movers', 4 + v).z - rest).toBeCloseTo(v === open ? 0.018 : 0, 6),
      );
      const vapour = many(bank, 'vapour');
      expect(vapour.visible).toBe(true);
      const cap = place(bank, 'movers', 4 + open);
      for (let i = 0; i < vapour.count; i++) {
        const puff = place(bank, 'vapour', i);
        expect(Math.hypot(puff.x - cap.x, puff.y - cap.y)).toBeLessThan(0.03);
        expect(puff.z).toBeGreaterThan(cap.z);
      }
      bank.tick(open * 2 + 1.99, 1, false);
      closed.forEach((rest, v) => expect(place(bank, 'movers', 4 + v).z).toBeCloseTo(rest, 6));
      expect(vapour.visible).toBe(false);
    }
  });

  it('shows heat only under load, and more of it at higher load', () => {
    const bank = createRetortBank(1);
    expect([part(bank, 'shimmer').visible, glow(bank)]).toEqual([false, 0]);
    bank.tick(1, 0.3, false);
    const [lowGlow, lowHaze] = [glow(bank), haze(bank)];
    bank.tick(1, 1, false);
    expect(part(bank, 'shimmer').visible).toBe(true);
    expect(glow(bank)).toBeGreaterThan(lowGlow);
    expect(haze(bank)).toBeGreaterThan(lowHaze);
  });

  it('reaches the same pose at any frame rate, and after seeking', () => {
    const run = (times: readonly number[]): number[] => {
      const bank = createRetortBank(5);
      for (const seconds of times) bank.tick(seconds, 0.7, false);
      return poses(bank);
    };
    const paced = (frames: number): number[] =>
      Array.from({ length: frames }, (_, i) => ((i + 1) / frames) * 3.3);
    for (const times of [paced(792), paced(7), [90, -4, 3.3]]) expectSame(run(times), run([3.3]));
  });

  it('coasts to park without a jump, then uploads nothing', () => {
    const bank = createRetortBank(5);
    bank.tick(5.3, 1, false);
    const running = place(bank, 'movers', 0).x;
    bank.tick(5.3 + 1 / 60, 0, false);
    expect(Math.abs(place(bank, 'movers', 0).x - running)).toBeLessThan(0.004);
    expect(place(bank, 'movers', 0).x).not.toBeCloseTo(running, 5);
    bank.tick(8, 0, false);
    expectSame(poses(bank), poses(createRetortBank(5)));
    const versions = (): number[] =>
      ['movers', 'conrods', 'vapour', 'shimmer'].map((name) => many(bank, name).instanceMatrix.version);
    const settled = versions();
    for (let i = 1; i < 20; i++) bank.tick(8 + i, 0, false);
    expect(versions()).toEqual(settled);
  });
});

describe('safety', () => {
  it('holds one still pose under reduced motion while activity stays legible', () => {
    const bank = createRetortBank(5);
    const parked = poses(bank);
    bank.tick(2.6, 1, false);
    const glows = [3, 3.4, 60].map((seconds) => {
      bank.tick(seconds, 0.8, true);
      expectSame(poses(bank), parked);
      expect([part(bank, 'shimmer').visible, part(bank, 'vapour').visible]).toEqual([false, false]);
      return glow(bank);
    });
    expect(new Set(glows).size).toBe(1);
    expect(glows[0]).toBeGreaterThan(0);
    bank.tick(60.01, 0.8, false);
    expect(Math.abs(place(bank, 'movers', 0).x - (parked[12] ?? Number.NaN))).toBeLessThan(0.001);
  });

  it('survives invalid inputs', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -3.7, 1e20]) {
      const bank = createRetortBank(seed);
      for (const seconds of [Number.NaN, Number.NEGATIVE_INFINITY, Number.MAX_VALUE, -12, 4]) {
        for (const activity of [Number.NaN, Number.POSITIVE_INFINITY, -2, 9])
          bank.tick(seconds, activity, false);
        expect(poses(bank).every((value) => Number.isFinite(value))).toBe(true);
        expect(glow(bank)).toBeLessThan(1.6);
      }
      expect(visibleBounds(bank).max.z).toBeLessThanOrEqual(1.05);
    }
  });

  it('never replaces a resource, and disposes each of its own exactly once', () => {
    const bank = createRetortBank(9);
    const owned = (): Set<Disposable> =>
      new Set<Disposable>(
        meshesOf(bank).flatMap((mesh): Disposable[] => {
          const material = mesh.material as MeshStandardMaterial;
          const list: Disposable[] = [mesh.geometry, material];
          if (material.roughnessMap) list.push(material.roughnessMap);
          if (material.emissiveMap) list.push(material.emissiveMap);
          if (mesh instanceof InstancedMesh) list.push(mesh);
          return list;
        }),
      );
    const before = owned();
    for (let i = 0; i < 30; i++) bank.tick(i * 0.3, (i % 5) / 4, i % 7 === 0);
    const after = [...owned()];
    expect(after.length).toBe(before.size);
    expect(after.every((resource) => before.has(resource))).toBe(true);

    const listeners = after.map((resource) => {
      const listener = vi.fn();
      resource.addEventListener('dispose', listener);
      return listener;
    });
    const guest = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const guestDisposed = vi.fn();
    guest.geometry.addEventListener('dispose', guestDisposed);
    guest.material.addEventListener('dispose', guestDisposed);
    bank.group.add(guest);
    bank.dispose();
    bank.dispose();
    expect(() => bank.tick(10, 1, false)).not.toThrow();
    for (const listener of listeners) expect(listener).toHaveBeenCalledTimes(1);
    expect(guestDisposed).not.toHaveBeenCalled();
    expect(bank.group.children.length).toBe(1);
    expect(bank.group.children[0]).toBe(guest);
  });
});
