/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { reactorHoist } from './reactorHoist';

type Hoist = ReturnType<typeof reactorHoist>;
const meshes = (h: Hoist): T.Mesh[] => h.root.children.filter((c): c is T.Mesh => c instanceof T.Mesh);
const batch = (h: Hoist, name: string): T.InstancedMesh => {
  const found = h.root.getObjectByName(name);
  if (!(found instanceof T.InstancedMesh)) throw new Error(`missing batch ${name}`);
  return found;
};
const snapshot = (h: Hoist): number[] =>
  meshes(h).flatMap((mesh) =>
    mesh instanceof T.InstancedMesh
      ? [...Array.from(mesh.instanceMatrix.array), ...Array.from(mesh.instanceColor?.array ?? [])]
      : [...mesh.matrix.elements],
  );
const at = (seed: number, seconds: number, progress: number, still = false): Hoist => {
  const h = reactorHoist(seed);
  h.tick(seconds, progress, still);
  return h;
};

describe('reactorHoist', () => {
  it('stays within 16 single-material draws with three distinct nacelles', () => {
    const all = meshes(reactorHoist(1)),
      hulls = all.filter((m) => m.name.startsWith('nacelle-') && !(m instanceof T.InstancedMesh));
    expect(all.length).toBeLessThanOrEqual(16);
    expect(all.every((m) => !Array.isArray(m.material))).toBe(true);
    expect(new Set(hulls.map((m) => m.geometry.getAttribute('position').count)).size).toBe(3);
  });

  it('shows only during the last third and hides on completion or bad progress', () => {
    const h = reactorHoist(1);
    for (const [p, shown] of [
      [0, false],
      [0.66, false],
      [2 / 3, true],
      [0.999, true],
      [1, false],
      [NaN, false],
    ] as const) {
      h.tick(0, p, false);
      expect(h.root.visible).toBe(shown);
    }
  });

  it('keeps every vertex inside the arm envelope', () => {
    const h = reactorHoist(7),
      v = new T.Vector3(),
      m = new T.Matrix4();
    for (const p of [0.667, 0.72, 0.78, 0.84, 0.9, 0.96, 0.999]) {
      h.tick(p * 40, p, false);
      let y0 = Infinity,
        y1 = -Infinity,
        r0 = Infinity,
        r1 = -Infinity;
      for (const mesh of meshes(h)) {
        const vertices = mesh.geometry.getAttribute('position');
        for (let i = 0; i < (mesh instanceof T.InstancedMesh ? mesh.count : 1); i++) {
          if (mesh instanceof T.InstancedMesh) mesh.getMatrixAt(i, m);
          else m.copy(mesh.matrix);
          for (let j = 0; j < vertices.count; j++) {
            v.fromBufferAttribute(vertices, j).applyMatrix4(m);
            const r = Math.hypot(v.x, v.z);
            y0 = Math.min(y0, v.y);
            y1 = Math.max(y1, v.y);
            r0 = Math.min(r0, r);
            r1 = Math.max(r1, r);
          }
        }
      }
      expect(y0).toBeGreaterThanOrEqual(0.1);
      expect(y1).toBeLessThanOrEqual(0.48);
      expect(r0).toBeGreaterThanOrEqual(0.25);
      expect(r1).toBeLessThanOrEqual(1);
    }
  });

  it('keeps both ends of every hoist line on their eyes', () => {
    const h = reactorHoist(3),
      m = new T.Matrix4(),
      end = new T.Vector3(),
      eye = new T.Vector3();
    for (let n = 0; n < 60; n++) {
      h.tick(n * 0.37, 2 / 3 + n / 181, false);
      for (let i = 0; i < 12; i++)
        for (const [half, base] of [
          [-0.5, 0],
          [0.5, 12],
        ] as const) {
          batch(h, 'hoist-lines').getMatrixAt(i, m);
          end.set(0, half, 0).applyMatrix4(m);
          batch(h, 'line-eyes').getMatrixAt(base + i, m);
          expect(end.distanceTo(eye.setFromMatrixPosition(m))).toBeLessThan(1e-5);
        }
    }
  });

  it('is a pure function of its inputs, and still ignores time', () => {
    const seeked = at(5, 1, 0.95);
    seeked.tick(8, 0.8, false);
    expect(snapshot(seeked)).toEqual(snapshot(at(5, 8, 0.8)));
    expect(snapshot(at(5, 2, 0.8, true))).toEqual(snapshot(at(5, 99, 0.8, true)));
    expect(snapshot(at(5, 8, 0.8))).not.toEqual(snapshot(at(6, 8, 0.8)));
  });

  it('seats each nacelle on its own arm before completion', () => {
    const h = at(9, 12, 0.999),
      p = new T.Vector3();
    [0, 1, 2].forEach((k) => {
      p.setFromMatrixPosition(h.root.getObjectByName(`nacelle-${k}`)?.matrix ?? new T.Matrix4());
      const a = (k * Math.PI * 2) / 3;
      expect(p.distanceTo(new T.Vector3(0.8 * Math.cos(a), 0.165, 0.8 * Math.sin(a)))).toBeLessThan(1e-6);
    });
  });
});
