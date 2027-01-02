/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Triangle,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { createSunRack, type SunRack } from './sunRack';

const DEGREE = Math.PI / 180;
const DOCK = 0.36;

function meshes(rack: SunRack): Mesh[] {
  const found: Mesh[] = [];
  rack.group.traverse((node) => {
    if (node instanceof Mesh) found.push(node);
  });
  return found;
}
const pools = (rack: SunRack): InstancedMesh[] =>
  meshes(rack).filter((m): m is InstancedMesh => m instanceof InstancedMesh);

function named<T>(items: readonly T[], match: (item: T) => boolean): T {
  const item = items.find(match);
  if (!item) throw new Error('missing scene node');
  return item;
}
const mesh = (rack: SunRack, name: string): Mesh => named(meshes(rack), (m) => m.name === name);
const pool = (rack: SunRack, name: string): InstancedMesh => named(pools(rack), (m) => m.name === name);

/** Bounds of every rendered vertex, instances included, in the coordinates of the rack's parent. */
function bounds(rack: SunRack): Box3 {
  const box = new Box3(),
    point = new Vector3(),
    matrix = new Matrix4();
  rack.group.updateMatrixWorld(true);
  for (const target of meshes(rack)) {
    const position = target.geometry.getAttribute('position');
    for (let i = 0; i < (target instanceof InstancedMesh ? target.count : 1); i += 1) {
      matrix.identity();
      if (target instanceof InstancedMesh) target.getMatrixAt(i, matrix);
      matrix.premultiply(target.matrixWorld);
      for (let v = 0; v < position.count; v += 1)
        box.expandByPoint(point.fromBufferAttribute(position, v).applyMatrix4(matrix));
    }
  }
  return box;
}

/** Joint state read back from the scene graph, in degrees and local units. */
function pose(rack: SunRack) {
  const matrix = new Matrix4(),
    axis = new Vector3();
  pool(rack, 'wing-frames').getMatrixAt(0, matrix);
  const fold = Math.acos(Math.min(1, axis.setFromMatrixColumn(matrix, 0).x)) / DEGREE;
  pool(rack, 'petal-frames').getMatrixAt(0, matrix);
  axis.setFromMatrixColumn(matrix, 1);
  const trough = rack.group.getObjectByName('trough'),
    cleaner = rack.group.getObjectByName('cleaner');
  return {
    fold,
    lift: Math.atan2(axis.z, axis.y) / DEGREE,
    tilt: (trough?.rotation.x ?? NaN) / DEGREE,
    cleaner: cleaner?.position.x ?? NaN,
  };
}

const snapshot = (rack: SunRack): number[] => [
  ...pools(rack).flatMap((m) => Array.from(m.instanceMatrix.array)),
  pose(rack).tilt,
  pose(rack).cleaner,
];

describe('sun rack: envelope and appearance budget', () => {
  it('fills its patch without ever leaving it', () => {
    const rack = createSunRack(7);
    for (const [seconds, activity] of [
      [0, 0],
      [0, 0.2],
      [0, 0.35],
      [0, 0.5],
      [22.5, 1],
      [67.5, 1],
      [14, 1],
      [7, 0.85],
    ] as const) {
      rack.tick(seconds, activity, false);
      const { min, max } = bounds(rack);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y, max.z - min.z)).toBeGreaterThan(0.8);
    }
  });

  it('stays under eleven draw calls and twenty thousand triangles, on plain PBR surfaces', () => {
    const drawn = meshes(createSunRack(7));
    let triangles = 0;
    for (const m of drawn) {
      triangles += ((m.geometry.getIndex()?.count ?? 0) / 3) * (m instanceof InstancedMesh ? m.count : 1);
      const { material } = m;
      if (!(material instanceof MeshStandardMaterial)) throw new Error('expected a single PBR material');
      expect(material.emissive.getHex()).toBe(0);
      expect(material.transparent).toBe(false);
      expect(material.map ?? material.normalMap ?? material.emissiveMap).toBeNull();
    }
    expect(drawn.length).toBeLessThan(11);
    expect(triangles).toBeLessThanOrEqual(20_000);
    expect(triangles).toBeGreaterThan(8_000);
  });

  it.each(['static-paint', 'wing-frames'])('keeps hazard amber to a thin accent on %s', (name) => {
    const { geometry } = mesh(createSunRack(7), name);
    const position = geometry.getAttribute('position'),
      color = geometry.getAttribute('color');
    const order = Array.from(geometry.getIndex()?.array ?? []),
      face = new Triangle();
    let amber = 0,
      total = 0;
    for (let i = 0; i < order.length; i += 3) {
      face.a.fromBufferAttribute(position, order[i] ?? 0);
      face.b.fromBufferAttribute(position, order[i + 1] ?? 0);
      face.c.fromBufferAttribute(position, order[i + 2] ?? 0);
      total += face.getArea();
      if (color.getX(order[i] ?? 0) > 2 * color.getY(order[i] ?? 0)) amber += face.getArea();
    }
    expect(amber).toBeGreaterThan(0);
    expect(amber / total).toBeLessThan(0.05);
  });

  it('builds finite attributes, unit normals and valid indices', () => {
    for (const { geometry, name } of meshes(createSunRack(7))) {
      const normal = geometry.getAttribute('normal'),
        count = geometry.getAttribute('position').count,
        n = new Vector3();
      for (const key of ['position', 'normal', 'uv', 'color']) {
        expect(geometry.getAttribute(key).count, `${name}.${key}`).toBe(count);
        expect(
          Array.from(geometry.getAttribute(key).array).every((value) => Number.isFinite(value)),
          `${name}.${key}`,
        ).toBe(true);
      }
      let worst = 0;
      for (let i = 0; i < count; i += 1)
        worst = Math.max(worst, Math.abs(n.fromBufferAttribute(normal, i).length() - 1));
      expect(worst, name).toBeLessThan(1e-3);
      expect(
        Array.from(geometry.getIndex()?.array ?? [count]).every((i) => i < count),
        name,
      ).toBe(true);
    }
  });
});

describe('sun rack: motion', () => {
  it('rises, unfolds, opens and only then releases the cleaner', () => {
    const rack = createSunRack(3);
    const expected = [
      // seconds, activity, tilt, fold, lift, cleaner
      [14, 0, 0, 84, 58, DOCK],
      [0, 0.35, 32, 42, 51.997, DOCK],
      [90, 0.65, 32, 0, 0, DOCK],
      [0, 1, 32, 0, 0, DOCK],
      [22.5, 1, 37, 0, 0, null],
      [67.5, 1, 27, 0, 0, null],
      [7, 1, null, 0, 0, 0],
      [14, 1, null, 0, 0, -DOCK],
      [28, 1, null, 0, 0, DOCK],
    ] as const;
    for (const [seconds, activity, tilt, fold, lift, cleaner] of expected) {
      rack.tick(seconds, activity, false);
      const actual = pose(rack);
      expect(actual.fold).toBeCloseTo(fold, 2);
      expect(actual.lift).toBeCloseTo(lift, 2);
      if (tilt !== null) expect(actual.tilt).toBeCloseTo(tilt, 4);
      if (cleaner !== null) expect(actual.cleaner).toBeCloseTo(cleaner, 6);
    }
  });

  it('keeps all six wings synchronized with the trough', () => {
    const rack = createSunRack(3),
      wings = pool(rack, 'wing-frames'),
      matrix = new Matrix4(),
      axis = new Vector3();
    rack.tick(11, 0.4, false);
    const { fold, tilt } = pose(rack);
    for (let i = 0; i < wings.count; i += 1) {
      wings.getMatrixAt(i, matrix);
      expect(Math.abs(axis.setFromMatrixColumn(matrix, 0).x)).toBeCloseTo(Math.cos(fold * DEGREE), 5);
      expect(axis.z).toBeGreaterThan(0);
      expect(Math.abs(axis.setFromMatrixColumn(matrix, 1).z)).toBeCloseTo(Math.sin(tilt * DEGREE), 5);
    }
  });

  it('never drives the cleaner over closed petals, and clears dock, struts and mirror', () => {
    const rack = createSunRack(3);
    for (let step = 0; step < 84; step += 1) {
      rack.tick(3 + (step % 4) * 6, Math.floor(step / 4) / 20, false);
      const { cleaner, fold, lift } = pose(rack);
      if (Math.abs(cleaner - DOCK) > 1e-9) expect(fold + Math.abs(lift)).toBeLessThan(1e-3);
    }
    const position = mesh(rack, 'cleaner-body').geometry.getAttribute('position');
    let reach = Infinity,
      strutGap = Infinity,
      mirrorGap = Infinity;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i),
        z = position.getZ(i);
      reach = Math.min(reach, DOCK + position.getX(i));
      if (z < 0.18) strutGap = Math.min(strutGap, Math.abs(y));
      mirrorGap = Math.min(mirrorGap, z - 0.036 - y ** 2 / 0.44);
    }
    expect(reach).toBeGreaterThan(0.28);
    expect(strutGap).toBeGreaterThan(0.008);
    expect(mirrorGap).toBeGreaterThan(0.002);
  });

  it('is independent of frame rate and continuous at high refresh', () => {
    const smooth = createSunRack(3),
      direct = createSunRack(3);
    for (let i = 1, previous = DOCK; i <= 2400; i += 1) {
      smooth.tick(i / 240, 1, false);
      const x = smooth.group.getObjectByName('cleaner')?.position.x ?? NaN;
      expect(Math.abs(x - previous)).toBeLessThan(4e-4);
      previous = x;
    }
    direct.tick(10, 1, false);
    expect(snapshot(smooth)).toEqual(snapshot(direct));
  });

  it('holds one stable pose and uploads nothing under reduced motion', () => {
    const rack = createSunRack(3);
    rack.tick(14, 1, false);
    rack.tick(14, 1, true);
    const still = snapshot(rack),
      versions = pools(rack).map((m) => m.instanceMatrix.version);
    for (const seconds of [0, 7, 22.5, 1e6]) rack.tick(seconds, 1, true);
    expect(snapshot(rack)).toEqual(still);
    expect(pools(rack).map((m) => m.instanceMatrix.version)).toEqual(versions);
    expect(pose(rack).cleaner).toBeCloseTo(DOCK, 9);
    expect(pose(rack).tilt).toBeCloseTo(32, 4);
  });
});

describe('sun rack: safety and ownership', () => {
  it('parks on invalid activity, holds time on invalid seconds and clamps', () => {
    const rack = createSunRack(Number.NaN),
      parked = snapshot(createSunRack(0));
    for (const activity of [Number.NaN, Infinity, -Infinity, -4]) {
      rack.tick(14, activity, false);
      expect(snapshot(rack)).toEqual(parked);
    }
    rack.tick(9, 1, false);
    const held = snapshot(rack);
    for (const seconds of [Number.NaN, Infinity, -Infinity]) rack.tick(seconds, 12, false);
    expect(snapshot(rack)).toEqual(held);
    rack.tick(-1e12, 1, false);
    expect(snapshot(rack).every((value) => Number.isFinite(value))).toBe(true);
  });

  it('reproduces a seed and varies wear between seeds, never the layout', () => {
    const data = (seed: number, key: string) =>
      Array.from(mesh(createSunRack(seed), 'static-paint').geometry.getAttribute(key).array);
    expect(data(5, 'color')).toEqual(data(5, 'color'));
    expect(data(5, 'color')).not.toEqual(data(6, 'color'));
    expect(data(5, 'position')).toEqual(data(6, 'position'));
  });

  it('reuses its buffers, then disposes each owned resource exactly once', () => {
    const rack = createSunRack(5),
      other = createSunRack(5),
      host = new Group();
    const foreign = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const geometries = new Set(meshes(rack).map((m) => m.geometry)),
      materials = new Set(meshes(rack).flatMap((m) => m.material));
    const buffers = pools(rack).map((m) => m.instanceMatrix.array);
    let released = 0,
      trespass = 0;
    for (const geometry of geometries)
      geometry.addEventListener('dispose', () => {
        released += 1;
      });
    for (const material of materials)
      material.addEventListener('dispose', () => {
        released += 1;
      });
    for (const m of [foreign, ...meshes(other)])
      m.geometry.addEventListener('dispose', () => {
        trespass += 1;
      });
    foreign.material.addEventListener('dispose', () => {
      trespass += 1;
    });
    host.add(rack.group);
    rack.group.add(foreign);
    for (let i = 0; i < 100; i += 1) rack.tick(i / 10, i / 99, false);
    pools(rack).forEach((m, i) => expect(m.instanceMatrix.array).toBe(buffers[i]));
    const last = snapshot(rack);
    rack.dispose();
    rack.dispose();
    rack.tick(50, 0, false);
    expect(released).toBe(geometries.size + materials.size);
    expect(trespass).toBe(0);
    expect(snapshot(rack)).toEqual(last);
    expect([rack.group.parent, foreign.parent]).toEqual([host, rack.group]);
  });
});
