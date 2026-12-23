/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { lattice } from './lattice';

const meshes = (root: T.Object3D): T.InstancedMesh[] => {
  const out: T.InstancedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) out.push(o);
  });
  return out;
};
const pick = (root: T.Object3D, name: string): T.InstancedMesh => {
  const found = meshes(root).find((m) => m.name === name);
  if (!found) throw new Error(`missing mesh ${name}`);
  return found;
};
const snap = (root: T.Object3D): unknown[] =>
  meshes(root).map((m) => [
    m.name,
    m.count,
    m.parent?.visible,
    Array.from(m.instanceMatrix.array),
    Array.from(m.instanceColor?.array ?? []),
  ]);
const M = new T.Matrix4();
const shown = (m: T.InstancedMesh, i: number): boolean => {
  m.getMatrixAt(i, M);
  return M.determinant() !== 0;
};
const live = (m: T.InstancedMesh): number =>
  Array.from({ length: m.count }, (_, i) => shown(m, i)).filter(Boolean).length;
const at = (seed: number, seconds: number, progress: number, still = false): T.Group => {
  const l = lattice(seed);
  l.tick(seconds, progress, still);
  return l.root;
};

describe('lattice', () => {
  it('stays under nine draw calls', () => {
    let drawables = 0;
    lattice(1).root.traverse((o) => {
      if (o instanceof T.Mesh) drawables++;
    });
    expect(drawables).toBe(7);
  });

  it('is deterministic per seed', () => {
    expect(snap(at(7, 3.2, 0.4))).toEqual(snap(at(7, 3.2, 0.4)));
    expect(snap(at(7, 3.2, 0.4))).not.toEqual(snap(at(8, 3.2, 0.4)));
  });

  it('depends only on its inputs after pausing, scrubbing or reloading', () => {
    const l = lattice(7);
    for (const [s, p] of [
      [5, 0.4],
      [90, 1],
      [2, 0],
      [40, 0.97],
    ] as const)
      l.tick(s, p, false);
    for (const p of [0.4, 0.98, 1, 0]) {
      l.tick(12, p, false);
      expect(snap(l.root)).toEqual(snap(at(7, 12, p)));
    }
  });

  it('moves with seconds unless still', () => {
    expect(snap(at(3, 1, 0.04))).not.toEqual(snap(at(3, 2.3, 0.04)));
    expect(snap(at(3, 1, 0.04, true))).toEqual(snap(at(3, 2.3, 0.04, true)));
  });

  it('shows only the core, dock and cranes at .01', () => {
    const root = at(1, 0, 0.01);
    expect(live(pick(root, 'hull'))).toBe(10);
    expect(live(pick(root, 'frame'))).toBe(9);
    expect(live(pick(root, 'seam'))).toBe(0);
    expect(live(pick(root, 'crane'))).toBe(36);
    expect(live(pick(root, 'truss'))).toBe(360);
    expect(pick(root, 'crane').parent?.visible).toBe(true);
  });

  it('starts the nine segments in staggered arm order', () => {
    const l = lattice(1),
      seam = pick(l.root, 'seam'),
      first = new Map<number, number>();
    for (let n = 0; n <= 500; n++) {
      l.tick(0, n / 500, true);
      for (let k = 0; k < 9; k++) {
        const slot = (k % 3) * 12 + Math.floor(k / 3) * 4;
        if (!first.has(k) && shown(seam, slot)) first.set(k, n);
      }
    }
    const order = Array.from({ length: 9 }, (_, k) => first.get(k) ?? -1);
    expect(order.every((n, k) => n > (order[k - 1] ?? 0))).toBe(true);
  });

  it('cools each weld seam', () => {
    const l = lattice(1),
      seam = pick(l.root, 'seam');
    const red = (p: number): number => {
      l.tick(0, p, true);
      return seam.instanceColor?.getX(0) ?? -1;
    };
    const [hot, cooling, cold] = [red(0.035), red(0.1), red(1)];
    expect(hot).toBeGreaterThan(3);
    expect(cooling).toBeLessThan(hot);
    expect(cold).toBeLessThan(1e-6);
  });

  it('keeps the dock inside the arm envelope', () => {
    const l = lattice(2),
      v = new T.Vector3(),
      w = new T.Vector3(),
      up = new T.Vector3(0, 1, 0);
    let minX = 9,
      maxX = 0,
      maxY = 0,
      maxZ = 0;
    for (const p of [0.01, 0.04, 0.3, 0.55, 0.84, 0.9, 0.96, 0.98]) {
      l.tick(1.7, p, false);
      for (const m of ['truss', 'crane', 'brass'].map((n) => pick(l.root, n))) {
        const pos = m.geometry.getAttribute('position');
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, M);
          for (let j = 0; j < pos.count; j++) {
            v.fromBufferAttribute(pos, j).applyMatrix4(M);
            w.copy(v);
            for (let k = 0; k < 2; k++) if (v.applyAxisAngle(up, (Math.PI * 2) / 3).x > w.x) w.copy(v);
            minX = Math.min(minX, w.x);
            maxX = Math.max(maxX, w.x);
            maxY = Math.max(maxY, Math.abs(w.y));
            maxZ = Math.max(maxZ, Math.abs(w.z));
          }
        }
      }
    }
    expect(minX).toBeGreaterThan(0.179);
    expect(maxX).toBeLessThan(1.141);
    expect(maxY).toBeLessThan(0.091);
    expect(maxZ).toBeLessThan(0.116);
  });

  it('finishes complete, finite and idle with the dock hidden', () => {
    const l = lattice(4);
    l.tick(8, 1, false);
    const hull = pick(l.root, 'hull'),
      spark = pick(l.root, 'spark'),
      version = spark.instanceMatrix.version;
    expect(pick(l.root, 'truss').parent?.visible).toBe(false);
    expect(live(hull)).toBe(hull.count);
    expect(meshes(l.root).every((m) => Array.from(m.instanceMatrix.array).every(Number.isFinite))).toBe(
      true,
    );
    l.tick(9, 1, false);
    expect(spark.instanceMatrix.version).toBe(version);
  });

  it('reuses its buffers and exposes every resource to traverse', () => {
    const l = lattice(5),
      before = meshes(l.root).map((m) => m.instanceMatrix.array);
    for (let n = 0; n <= 50; n++) l.tick(n / 60, n / 50, false);
    meshes(l.root).forEach((m, i) => expect(m.instanceMatrix.array).toBe(before[i]));
    let freed = 0;
    meshes(l.root).forEach((m) => {
      const material = m.material as T.Material;
      m.geometry.addEventListener('dispose', () => {
        freed++;
      });
      material.addEventListener('dispose', () => {
        freed++;
      });
      m.geometry.dispose();
      material.dispose();
      m.dispose();
    });
    expect(freed).toBe(14);
  });
});
