/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 (a building site keeps its own machines) */
/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// workYards.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import type { Site } from './streetTypes';
import { workYards } from './workYards';

const site = (id: number, use: Site['use'], load = 1, x = 0, z = 0): Site => ({ id, x, z, use, load });
const meshes = (root: T.Group): T.InstancedMesh[] => {
  const out: T.InstancedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) out.push(o);
  });
  return out;
};
const snap = (root: T.Group): number[] =>
  meshes(root).flatMap((mesh) => Array.from(mesh.instanceMatrix.array));
const gap = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((most, v, i) => Math.max(most, Math.abs(v - (b[i] ?? NaN))), 0);
const at = (e: ArrayLike<number>, i: number): number => e[i] ?? NaN;

describe('workYards', () => {
  it('omits inactive and non-industrial sites', () => {
    const { root, tick } = workYards(
      [site(1, 'residential'), site(2, 'service'), site(3, 'works'), site(4, 'industry', 0)],
      7,
    );
    tick(1, false);
    expect(meshes(root)).toHaveLength(0);
  });

  it('stays within six draws, shadow pass included, at 24 sites', () => {
    const { root } = workYards(
      Array.from({ length: 24 }, (_, i) =>
        site(i, 'industry', 1, i % 6, Math.floor(i / 6)),
      ),
      7,
    );
    const all = meshes(root);
    expect(all.length + all.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(6);
    for (const mesh of all) expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
  });

  it('keeps finite transforms inside the street line', () => {
    const m = new T.Matrix4();
    for (let id = 0; id < 6; id++) {
      const { root, tick } = workYards([site(id, 'industry', 1, 3, -2)], 11);
      let reach = 0,
        finite = true;
      for (let t = 0; t < 90; t += 0.25) {
        tick(t, false);
        for (const mesh of meshes(root))
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m);
            const e = m.elements;
            finite = finite && e.every(Number.isFinite) && Math.abs(m.determinant()) > 0;
            const hx = (Math.abs(at(e, 0)) + Math.abs(at(e, 4)) + Math.abs(at(e, 8))) / 2;
            const hz = (Math.abs(at(e, 2)) + Math.abs(at(e, 6)) + Math.abs(at(e, 10))) / 2;
            reach = Math.max(reach, Math.abs(at(e, 12) - 3) + hx, Math.abs(at(e, 14) + 2) + hz);
          }
      }
      expect(finite).toBe(true);
      expect(reach).toBeLessThanOrEqual(0.4451);
    }
  });

  it('moves without teleporting across the full choreography', () => {
    const { root, tick } = workYards([site(1, 'industry'), site(2, 'industry', 1, 1)], 3);
    const start = snap(root);
    let previous = start,
      jump = 0,
      travel = 0;
    for (let f = 1; f <= 90 * 60; f++) {
      tick(f / 60, false);
      const now = snap(root);
      jump = Math.max(jump, gap(previous, now));
      travel = Math.max(travel, gap(start, now));
      previous = now;
    }
    expect(travel).toBeGreaterThan(0.1);
    expect(jump).toBeLessThan(0.02);
  });

  it('freezes while still and resumes from the same pose', () => {
    const { root, tick } = workYards([site(1, 'industry'), site(2, 'industry', 0.6, 1)], 3);
    tick(10, false);
    const held = snap(root);
    tick(500, true);
    expect(snap(root)).toEqual(held);
    tick(500.001, false);
    expect(gap(held, snap(root))).toBeLessThan(0.001);
    tick(504, false);
    expect(gap(held, snap(root))).toBeGreaterThan(0.001);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const run = (seed: number): number[] => {
      const { root, tick } = workYards([site(1, 'industry'), site(2, 'industry', 1, 1)], seed);
      tick(12.5, false);
      return snap(root);
    };
    expect(run(5)).toEqual(run(5));
    expect(gap(run(5), run(6))).toBeGreaterThan(0.001);
  });
});
