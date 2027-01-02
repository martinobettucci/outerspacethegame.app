/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { boulevards } from './boulevards';
import type { Lane, Point, RoadMap } from './streetTypes';

const CELLS: Point[] = [
  { x: 0, z: 0 },
  { x: 1, z: 0 },
  { x: 1, z: 1 },
  { x: 4, z: -2 },
];

function roadsFor(cells: Point[]): RoadMap {
  const lanes = new Map<string, Lane>();
  const loops = cells.map(({ x, z }) => [
    { x: x - 0.5, z: z - 0.5 },
    { x: x + 0.5, z: z - 0.5 },
    { x: x + 0.5, z: z + 0.5 },
    { x: x - 0.5, z: z + 0.5 },
  ]);
  for (const loop of loops)
    loop.forEach((from, i) => {
      const to = loop[(i + 1) % loop.length] ?? from;
      const id = `${from.x + to.x},${from.z + to.z}`;
      if (!lanes.has(id)) lanes.set(id, { from, to });
    });
  return { lanes: [...lanes.values()], loops };
}

function inspect(root: T.Group) {
  const solids: T.Mesh[] = [],
    instanced: T.InstancedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) instanced.push(o);
    else if (o instanceof T.Mesh) solids.push(o);
  });
  const lens = instanced[0];
  if (!lens?.instanceColor) throw new Error('missing instanced lights');
  return { solids, instanced, lens, color: lens.instanceColor };
}

const isStud = (c: T.InstancedBufferAttribute, i: number): boolean => c.getZ(i) > c.getX(i);
const studs = (c: T.InstancedBufferAttribute): number[] =>
  Array.from({ length: c.count }, (_, i) => i)
    .filter((i) => isStud(c, i))
    .map((i) => c.getZ(i));

describe('boulevards', () => {
  it('uses at most six indexed draw calls and correctly sized instance buffers', () => {
    const { solids, instanced, color } = inspect(boulevards(roadsFor(CELLS), 7).root);
    expect(solids.length + instanced.length).toBeLessThanOrEqual(6);
    for (const mesh of [...solids, ...instanced]) expect(mesh.geometry.index).not.toBeNull();
    for (const mesh of instanced) {
      expect(mesh.instanceMatrix.count).toBe(mesh.count);
      expect(color.count).toBe(mesh.count);
    }
  });

  it('paves all runs and junctions in one indexed batch without touching the lights', () => {
    const { solids, instanced } = inspect(boulevards(roadsFor(CELLS), 7).root);
    const pavement = solids.filter((mesh) => mesh.userData.skin === 'road-asphalt');
    expect(pavement).toHaveLength(1);
    const g = pavement[0]!.geometry;
    const uv = g.getAttribute('uv'), p = g.getAttribute('position'), normal = g.getAttribute('normal');
    expect(uv.count).toBe(p.count);
    let mismatch = 0;
    for (let i = 0; i < p.count; i++) {
      if (!normal.getY(i)) continue;
      const du = uv.getX(i) - p.getX(i) * 15.75;
      const dv = uv.getY(i) + p.getZ(i) * 15.75;
      mismatch = Math.max(mismatch, Math.abs(du), Math.abs(dv));
    }
    expect(mismatch).toBeLessThan(0.00001);
    expect(instanced[0]!.instanceMatrix).toBe(instanced[1]!.instanceMatrix);
    expect(instanced[0]!.instanceColor).toBe(instanced[1]!.instanceColor);
  });

  it('keeps static geometry flush, inside the road footprint and clear of buildings', () => {
    const roads = roadsFor(CELLS),
      e = 0.0551;
    let stray = 0,
      blocked = 0,
      top = -Infinity;
    for (const mesh of inspect(boulevards(roads, 7).root).solids) {
      const p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i);
        top = Math.max(top, p.getY(i));
        if (
          !roads.lanes.some(
            ({ from: a, to: b }) =>
              x >= Math.min(a.x, b.x) - e &&
              x <= Math.max(a.x, b.x) + e &&
              z >= Math.min(a.z, b.z) - e &&
              z <= Math.max(a.z, b.z) + e,
          )
        )
          stray++;
        if (CELLS.some((c) => Math.abs(x - c.x) < 0.435 && Math.abs(z - c.z) < 0.435)) blocked++;
      }
    }
    expect(stray).toBe(0);
    expect(blocked).toBe(0);
    expect(top).toBeLessThan(0.026);
  });

  it('has no degenerate or inward-facing triangles', () => {
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3(),
      n = new T.Vector3();
    let bad = 0;
    for (const { geometry } of inspect(boulevards(roadsFor(CELLS), 7).root).solids) {
      const p = geometry.getAttribute('position'),
        normal = geometry.getAttribute('normal'),
        index = geometry.index;
      if (!index) throw new Error('missing index');
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(p, index.getX(i));
        b.fromBufferAttribute(p, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(p, index.getX(i + 2)).sub(a);
        n.fromBufferAttribute(normal, index.getX(i));
        if (!(b.cross(c).dot(n) > 0)) bad++;
      }
    }
    expect(bad).toBe(0);
  });

  it('places loop studs on the right of travel', () => {
    const { lens, color } = inspect(boulevards(roadsFor([{ x: 0, z: 0 }]), 1).root);
    const m = new T.Matrix4(),
      v = new T.Vector3();
    let count = 0;
    for (let i = 0; i < color.count; i++) {
      if (!isStud(color, i)) continue;
      lens.getMatrixAt(i, m);
      v.setFromMatrixPosition(m);
      expect(Math.max(Math.abs(v.x), Math.abs(v.z))).toBeCloseTo(0.4485, 4); // the fixture loop's right is inboard
      count++;
    }
    expect(count).toBe(24);
  });

  it('is stateless, bounded and reuses its buffers', () => {
    const { root, tick } = boulevards(roadsFor(CELLS), 3),
      { color, lens } = inspect(root),
      store = color.array;
    tick(5, 0.5);
    const before = Array.from(color.array);
    tick(9999, 1);
    expect(Array.from(color.array).every((v) => v >= 0 && v <= 1)).toBe(true);
    tick(5, 0.5);
    expect(Array.from(color.array)).toEqual(before);
    expect(color.array).toBe(store);
    expect(lens.instanceColor).toBe(color);
    tick(NaN, NaN);
    expect(Array.from(color.array).every(Number.isFinite)).toBe(true);
  });

  it('brightens with activity, rests at zero and wraps seamlessly', () => {
    const { root, tick } = boulevards(roadsFor([{ x: 0, z: 0 }]), 3),
      { color } = inspect(root);
    const total = (activity: number): number => {
      tick(1, activity);
      return studs(color).reduce((sum, v) => sum + v, 0);
    };
    const idle = total(0),
      half = total(0.5),
      full = total(1);
    expect(half).toBeGreaterThan(idle);
    expect(full).toBeGreaterThan(half);
    const first = studs(color);
    tick(1 + 4 / 0.6, 1); // one lap of a four-unit loop at .6 units/s
    studs(color).forEach((v, i) => expect(v).toBeCloseTo(first[i] ?? NaN, 4));
    tick(0, 0);
    const resting = studs(color);
    tick(3.7, 0);
    expect(studs(color)).toEqual(resting);
  });

  it('accepts an empty world', () => {
    const { root, tick } = boulevards({ lanes: [], loops: [] }, 0);
    expect(root.children).toHaveLength(0);
    expect(() => tick(1, 1)).not.toThrow();
  });
});
