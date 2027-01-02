/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { crowns } from './crowns';

const lots = Array.from({ length: 70 }, (_, i) => ({
  x: -0.24 + (i % 10) * 0.053,
  z: -0.24 + Math.floor(i / 10) * 0.08,
  h: 0.023 + (((i * 37) % 70) / 70) * 0.247,
}));
const meshes = (root: T.Group): T.InstancedMesh[] =>
  root.children.filter((c): c is T.InstancedMesh => c instanceof T.InstancedMesh);
const snap = (root: T.Group): number[][] =>
  meshes(root).flatMap((m) => [
    Array.from(m.instanceMatrix.array),
    Array.from(m.instanceColor?.array ?? []),
  ]);

describe('crowns', () => {
  it('meets the draw-call and instance budgets', () => {
    const all = meshes(crowns(lots, 7).root);
    const total = all.reduce((n, m) => n + m.count, 0);
    expect(all).toHaveLength(6);
    expect(total).toBeGreaterThanOrEqual(800);
    expect(total).toBeLessThanOrEqual(1500);
  });

  it('keeps every vertex on its own roof while moving', () => {
    const { root, tick } = crowns(lots, 7),
      m = new T.Matrix4(),
      v = new T.Vector3();
    let reach = 0,
      low = Infinity,
      high = -Infinity;
    for (const t of [0, 4.7, 31]) {
      tick(t, 1, false);
      for (const mesh of meshes(root))
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          const p = mesh.geometry.getAttribute('position');
          for (let k = 0; k < p.count; k++) {
            v.set(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(m);
            let best = Infinity,
              roof = 0;
            for (const l of lots) {
              const d = Math.hypot(v.x - l.x, v.z - l.z);
              if (d < best) {
                best = d;
                roof = 0.08 + l.h;
              }
            }
            reach = Math.max(reach, best);
            low = Math.min(low, v.y - roof);
            high = Math.max(high, v.y - roof);
          }
        }
    }
    expect(reach).toBeLessThanOrEqual(0.009);
    expect(low).toBeGreaterThan(-1e-6);
    expect(high).toBeLessThan(0.032);
  });

  it('is seeded and reproduces a frame after pause or reload', () => {
    const a = crowns(lots, 7),
      b = crowns(lots, 7);
    for (const t of [3, 90, 12.5]) a.tick(t, 0.6, false);
    b.tick(12.5, 0.6, false);
    expect(snap(a.root)).toEqual(snap(b.root));
    expect(snap(crowns(lots, 8).root)).not.toEqual(snap(crowns(lots, 7).root));
  });

  it('animates normally, freezes when still, and tolerates bad input', () => {
    const { root, tick } = crowns(lots, 7);
    tick(1, 0.5, false);
    const moving = snap(root);
    tick(2, 0.5, false);
    expect(snap(root)).not.toEqual(moving);
    tick(1, 0.5, true);
    const frozen = snap(root);
    tick(500, 0.5, true);
    expect(snap(root)).toEqual(frozen);
    tick(NaN, NaN, false);
    expect(snap(root).flat().every(Number.isFinite)).toBe(true);
    expect(() => crowns([], 1).tick(1, 1, false)).not.toThrow();
  });

  it('releases instance buffers when geometry is disposed', () => {
    for (const mesh of meshes(crowns(lots, 7).root)) {
      const freed = vi.fn();
      mesh.addEventListener('dispose', freed);
      mesh.geometry.dispose();
      expect(freed).toHaveBeenCalledTimes(1);
    }
  });
});
