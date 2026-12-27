/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  BoxGeometry,
  Box3,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { describe, expect, it } from 'vitest';
import { createGlassOrchard, type GlassOrchard } from './glassOrchard';

const DOCK = -0.34;
const LOOP_SIZE = 11;

function meshes(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) found.push(node);
  });
  return found;
}

function part(orchard: GlassOrchard, name: string): Mesh {
  const node = orchard.group.getObjectByName(`glass-orchard-${name}`);
  if (!(node instanceof Mesh)) throw new Error(`Missing mesh ${name}`);
  return node;
}

function instances(orchard: GlassOrchard, name: string): InstancedMesh {
  const node = part(orchard, name);
  if (!(node instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return node;
}

function material(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not a PBR mesh`);
  return mesh.material;
}

function snapshot(orchard: GlassOrchard) {
  return {
    gantry: part(orchard, 'gantry').position.x,
    head: part(orchard, 'head').position.z,
    lamps: material(part(orchard, 'lamps')).emissiveIntensity,
    mist: part(orchard, 'mist').visible,
    trays: Array.from(instances(orchard, 'trays').instanceMatrix.array),
  };
}

function trayPositions(orchard: GlassOrchard): Vector3[] {
  const trays = instances(orchard, 'trays');
  const matrix = new Matrix4();
  return Array.from({ length: trays.count }, (_, i) => {
    trays.getMatrixAt(i, matrix);
    return new Vector3().setFromMatrixPosition(matrix);
  });
}

/** Exact bounds from every vertex of every instance, independent of cached bounding volumes. */
function bounds(orchard: GlassOrchard): Box3 {
  const box = new Box3();
  const point = new Vector3();
  const matrix = new Matrix4();
  orchard.group.updateMatrixWorld(true);
  for (const mesh of meshes(orchard.group)) {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < (mesh instanceof InstancedMesh ? mesh.count : 1); i++) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(i, matrix);
      else matrix.identity();
      matrix.premultiply(mesh.matrixWorld);
      for (let v = 0; v < position.count; v++)
        box.expandByPoint(point.fromBufferAttribute(position, v).applyMatrix4(matrix));
    }
  }
  return box;
}

function run(
  orchard: GlassOrchard,
  from: number,
  to: number,
  activity: number,
  step: number,
  visit?: () => void,
): void {
  const frames = Math.round((to - from) / step);
  for (let i = 1; i <= frames; i++) {
    orchard.tick(from + ((to - from) * i) / frames, activity, false);
    visit?.();
  }
}

describe('createGlassOrchard', () => {
  it('fills its patch without leaving it, throughout the irrigation cycle', () => {
    const orchard = createGlassOrchard(7);
    for (const seconds of [0, 3.5, 8.2, 43, 77]) {
      orchard.tick(seconds, 1, false);
      const { min, max } = bounds(orchard);
      expect(min.x).toBeGreaterThanOrEqual(-0.5);
      expect(min.y).toBeGreaterThanOrEqual(-0.5);
      expect(max.x).toBeLessThanOrEqual(0.5);
      expect(max.y).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeCloseTo(0, 6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(max.z).toBeGreaterThan(0.8);
      expect(max.x - min.x).toBeGreaterThan(0.9);
      expect(max.y - min.y).toBeGreaterThan(0.9);
    }
  });

  it('stays within the draw call, shadow and triangle budgets', () => {
    const all = meshes(createGlassOrchard(7).group);
    expect(all.length).toBeLessThanOrEqual(10);
    expect(all.length + all.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    const triangles = all.reduce((sum, mesh) => {
      const corners = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
      return sum + (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }, 0);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('has unit normals and outward winding on every surface', () => {
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const { geometry } of meshes(createGlassOrchard(3).group)) {
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      let badNormals = 0;
      let inverted = 0;
      for (let i = 0; i < normals.count; i++) {
        if (!(Math.abs(normal.fromBufferAttribute(normals, i).length() - 1) < 1e-3)) badNormals++;
      }
      const corners = geometry.index?.count ?? position.count;
      for (let i = 0; i < corners; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => geometry.index?.getX(i + k) ?? i + k) as [
          number,
          number,
          number,
        ];
        a.fromBufferAttribute(position, p);
        b.fromBufferAttribute(position, q).sub(a);
        c.fromBufferAttribute(position, r).sub(a);
        const facing = b.cross(c);
        if (facing.length() < 1e-9) continue; // Collapsed corner of a gable patch.
        normal.fromBufferAttribute(normals, p);
        normal.add(a.fromBufferAttribute(normals, q)).add(a.fromBufferAttribute(normals, r));
        if (facing.dot(normal) <= 0) inverted++;
      }
      expect({ badNormals, inverted }).toEqual({ badNormals: 0, inverted: 0 });
    }
  });

  it('is deterministic per seed and tolerates unusual seeds', () => {
    const pose = (seed: number) => {
      const orchard = createGlassOrchard(seed);
      orchard.tick(12, 1, false);
      return snapshot(orchard);
    };
    expect(pose(42)).toEqual(pose(42));
    expect(pose(42).trays).not.toEqual(pose(43).trays);
    for (const seed of [Number.NaN, Infinity, -5, 1.5])
      expect(pose(seed).trays.every(Number.isFinite)).toBe(true);
  });

  it('mists at a station, lets the mist clear, then travels to the next one', () => {
    const orchard = createGlassOrchard(1);
    const at = (seconds: number) => {
      orchard.tick(seconds, 1, false);
      return snapshot(orchard);
    };
    expect(at(0)).toMatchObject({ gantry: DOCK, mist: false });
    const misting = at(3.5);
    expect(misting.mist).toBe(true);
    expect(misting.gantry).toBeCloseTo(DOCK, 6);
    expect(misting.head).toBeGreaterThan(0.2);
    const travelling = at(8.2);
    expect(travelling.mist).toBe(false);
    expect(travelling.head).toBeCloseTo(0.5, 6);
    expect(travelling.gantry).toBeGreaterThan(DOCK + 0.02);
    expect(travelling.gantry).toBeLessThan(DOCK + 0.15);
    expect(at(10).gantry).toBeCloseTo(-0.17, 6);
    expect(at(19).head).toBeCloseTo(0.16, 6);
    expect(at(40).gantry).toBeCloseTo(0.34, 6);
    expect(at(80).gantry).toBeCloseTo(DOCK, 6);
  });

  it('circulates trays continuously and never lets two of them collide', () => {
    const orchard = createGlassOrchard(9);
    orchard.tick(0, 1, false);
    let before = trayPositions(orchard);
    let longestStep = 0;
    let collisions = 0;
    run(orchard, 0, 160, 1, 0.25, () => {
      const now = trayPositions(orchard);
      now.forEach((tray, i) => {
        longestStep = Math.max(longestStep, tray.distanceTo(before[i] ?? tray));
        for (let j = i + 1; j < (Math.floor(i / LOOP_SIZE) + 1) * LOOP_SIZE; j++) {
          const other = now[j];
          if (other && Math.abs(other.x - tray.x) < 0.1 && Math.abs(other.z - tray.z) < 0.046)
            collisions++;
        }
      });
      before = now;
    });
    expect(longestStep).toBeGreaterThan(0.002);
    expect(longestStep).toBeLessThan(0.00251);
    expect(collisions).toBe(0);
  });

  it('gives the same result at any frame rate', () => {
    const schedule = [
      [7, 1],
      [20, 0.4],
      [33, 0],
      [36, 1],
      [60, 1],
    ] as const;
    const play = (step: number) => {
      const orchard = createGlassOrchard(5);
      orchard.tick(0, 1, false);
      let from = 0;
      for (const [to, activity] of schedule) {
        run(orchard, from, to, activity, Math.min(step, to - from));
        from = to;
      }
      return snapshot(orchard);
    };
    const slow = play(1000);
    for (const fast of [play(1 / 30), play(1 / 144)]) {
      expect(fast.gantry).toBeCloseTo(slow.gantry, 4);
      expect(fast.head).toBeCloseTo(slow.head, 4);
      fast.trays.forEach((value, i) => expect(value).toBeCloseTo(slow.trays[i] ?? Number.NaN, 4));
    }
  });

  it('glides to the dock at zero activity, rests there and restarts without a dash', () => {
    const orchard = createGlassOrchard(2);
    orchard.tick(0, 1, false);
    let x = part(orchard, 'gantry').position.x;
    let fastest = 0;
    const watch = () => {
      const now = part(orchard, 'gantry').position.x;
      fastest = Math.max(fastest, Math.abs(now - x));
      x = now;
    };
    run(orchard, 0, 43, 1, 1 / 60, watch);
    run(orchard, 43, 48, 0, 1 / 60, watch);
    run(orchard, 48, 80, 1, 1 / 60, watch);
    run(orchard, 80, 120, 0, 1 / 60, watch);
    const parked = snapshot(orchard);
    expect(parked).toMatchObject({ gantry: DOCK, head: 0.16, mist: false });
    const uploads = instances(orchard, 'trays').instanceMatrix.version;
    orchard.tick(500, 0, false);
    expect(snapshot(orchard)).toEqual(parked);
    expect(instances(orchard, 'trays').instanceMatrix.version).toBe(uploads);
    run(orchard, 500, 530, 1, 1 / 60, watch);
    expect(x).toBeGreaterThan(DOCK);
    expect(fastest).toBeLessThan(0.006);
  });

  it('holds a stable pose under reduced motion and resumes from it', () => {
    const orchard = createGlassOrchard(4);
    orchard.tick(23.5, 1, false);
    const moving = snapshot(orchard);
    expect(moving.mist).toBe(true);
    orchard.tick(24, 1, true);
    const held = snapshot(orchard);
    expect(held).toMatchObject({
      gantry: moving.gantry,
      head: moving.head,
      mist: false,
      trays: moving.trays,
    });
    for (const seconds of [25, 60, 4000]) {
      orchard.tick(seconds, 1, true);
      expect(snapshot(orchard)).toEqual(held);
    }
    orchard.tick(4100, 0.5, true);
    expect(snapshot(orchard).lamps).toBeLessThan(held.lamps);
    orchard.tick(4200, 0, true);
    expect(snapshot(orchard)).toMatchObject({ gantry: DOCK, head: 0.16, mist: false });
    const other = createGlassOrchard(4);
    other.tick(10, 1, true);
    const first = snapshot(other);
    other.tick(999, 1, true);
    expect(snapshot(other)).toEqual(first);
    other.tick(999.1, 1, false);
    expect(Math.abs(snapshot(other).gantry - first.gantry)).toBeLessThan(0.001);
  });

  it('survives invalid inputs and holds its pose when the clock stalls or reverses', () => {
    const orchard = createGlassOrchard(6);
    orchard.tick(50, 1, false);
    const steady = snapshot(orchard);
    for (const seconds of [Number.NaN, Infinity, 50, 10]) {
      orchard.tick(seconds, 1, false);
      expect(snapshot(orchard)).toEqual(steady);
    }
    orchard.tick(11, 1, false);
    expect(snapshot(orchard).trays).not.toEqual(steady.trays);
    for (const [seconds, activity] of [
      [12, Number.NaN],
      [13, 9],
      [14, -3],
      [-1, 1],
      [1e300, 1],
      [1e300, -Infinity],
    ] as const) {
      orchard.tick(seconds, activity, false);
      const { gantry, head, lamps, trays } = snapshot(orchard);
      expect([gantry, head, lamps, ...trays].every(Number.isFinite)).toBe(true);
      expect(Math.abs(gantry)).toBeLessThanOrEqual(0.34 + 1e-9);
      expect(lamps).toBeLessThanOrEqual(1);
    }
  });

  it('reuses its resources, exposes a removable roof and disposes only what it owns, once', () => {
    const orchard = createGlassOrchard(8);
    const scene = new Group();
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const resources = () =>
      new Set(
        meshes(orchard.group).flatMap((mesh) => [
          mesh.geometry,
          material(mesh),
          ...(mesh instanceof InstancedMesh ? [mesh, mesh.instanceMatrix.array] : []),
        ]),
      );
    const initial = resources();
    run(orchard, 0, 20, 1, 0.1);
    expect(resources()).toEqual(initial);
    expect([...resources()].every((resource) => initial.has(resource))).toBe(true);
    expect(meshes(orchard.group.getObjectByName('glass-orchard-roof') ?? new Group())).toHaveLength(2);

    const released = new Map<object, number>();
    const listen = (target: { uuid: string }, subscribe: (done: () => void) => void) =>
      subscribe(() => released.set(target, (released.get(target) ?? 0) + 1));
    const expected = new Set<object>();
    for (const mesh of [...meshes(orchard.group), guest]) {
      const surface = material(mesh);
      if (!expected.has(mesh.geometry))
        listen(mesh.geometry, (done) => mesh.geometry.addEventListener('dispose', done));
      if (!expected.has(surface)) listen(surface, (done) => surface.addEventListener('dispose', done));
      if (mesh instanceof InstancedMesh) {
        listen(mesh, (done) => mesh.addEventListener('dispose', done));
        expected.add(mesh);
      }
      expected.add(mesh.geometry).add(surface);
    }
    expected.delete(guest.geometry);
    expected.delete(guest.material);
    orchard.group.add(guest);
    scene.add(orchard.group);
    orchard.dispose();
    orchard.dispose();
    expect(new Set(released.keys())).toEqual(expected);
    expect([...released.values()].every((count) => count === 1)).toBe(true);
    expect(released.has(guest.geometry) || released.has(guest.material)).toBe(false);
    expect(scene.children).toHaveLength(0);
    const last = snapshot(orchard);
    orchard.tick(500, 1, false);
    expect(snapshot(orchard)).toEqual(last);
  });
});

/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
describe('the foods of a farm in the large view', () => {
  const crop = (food: 'food_1' | 'food_2' | 'food_3', works = true) => ({ food, works });
  const beds = (orchard: GlassOrchard) =>
    meshes(orchard.group).filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh && /-trays/.test(mesh.name));
  const poses = (mesh: InstancedMesh) => Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16));
  const glow = (orchard: GlassOrchard, name: string) => material(part(orchard, name)).emissiveIntensity;

  it('gives each food its own plants and an equal part of the conveyors', () => {
    const shapes = (['food_1', 'food_2', 'food_3'] as const).map((food) => beds(createGlassOrchard(7, [crop(food)]))[0]!.geometry.getAttribute('position').count);
    expect(new Set(shapes).size).toBe(3);
    for (const [foods, counts] of [
      [[crop('food_3')], [44]],
      [[crop('food_1'), crop('food_3')], [22, 22]],
      [[crop('food_1'), crop('food_2'), crop('food_3')], [15, 15, 14]],
    ] as const) {
      const orchard = createGlassOrchard(7, foods);
      orchard.tick(3, 1, false);
      expect(beds(orchard).map((mesh) => mesh.count)).toEqual(counts);
      const { min, max } = bounds(orchard);
      expect(Math.max(-min.x, -min.y, max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeCloseTo(0, 6);
      const all = meshes(orchard.group);
      expect(all.length).toBeLessThanOrEqual(15);
      expect(all.reduce((sum, mesh) => sum + ((mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1), 0)).toBeLessThanOrEqual(20000);
      orchard.dispose();
    }
  });

  it('holds a stopped line still and dark while the others go on, then starts it again', () => {
    const orchard = createGlassOrchard(7, [crop('food_1'), crop('food_2')]);
    run(orchard, 0, 5, 1, 1 / 30);
    orchard.serve([crop('food_1'), crop('food_2', false)]);
    run(orchard, 5, 40, 1, 1 / 30);
    expect(glow(orchard, 'lamps-food_2')).toBeLessThan(0.1);
    expect(glow(orchard, 'lamps')).toBeGreaterThan(0.8);
    const [first, second] = beds(orchard).map(poses);
    run(orchard, 40, 42, 1, 1 / 30);
    expect(poses(beds(orchard)[0]!)).not.toEqual(first);
    expect(poses(beds(orchard)[1]!)).toEqual(second);
    orchard.serve([crop('food_1'), crop('food_2')]);
    run(orchard, 42, 60, 1, 1 / 30);
    expect(glow(orchard, 'lamps-food_2')).toBeGreaterThan(0.8);
    expect(poses(beds(orchard)[1]!)).not.toEqual(second);
  });

  it('gives the shared conveyor to the foods that work', () => {
    const orchard = createGlassOrchard(7, [crop('food_1'), crop('food_2'), crop('food_3')]);
    orchard.serve([crop('food_1'), crop('food_2', false), crop('food_3')]);
    orchard.tick(4, 1, false);
    expect(beds(orchard).map((mesh) => mesh.count)).toEqual([17, 11, 16]);
    // Nothing works: every food keeps its place, and all is still.
    orchard.serve([crop('food_1', false), crop('food_2', false), crop('food_3', false)]);
    orchard.tick(5, 0, true);
    expect(beds(orchard).map((mesh) => mesh.count)).toEqual([15, 15, 14]);
    expect(glow(orchard, 'lamps-shared')).toBeLessThan(0.1);
  });
});
