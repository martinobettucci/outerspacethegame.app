/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { dereliction } from './dereliction';

type Part = T.Mesh<T.BufferGeometry, T.Material>;
const parts = (root: T.Group): Part[] => root.children.filter((c): c is Part => c instanceof T.Mesh);
const data = (root: T.Group): number[] =>
  parts(root).flatMap((m) => Array.from(m.geometry.getAttribute('position').array));
const shown = (root: T.Group): number => parts(root).filter((m) => m.visible).length;
const uniform = (root: T.Group, name: string): unknown =>
  parts(root)
    .map((m) => m.material)
    .find((m): m is T.ShaderMaterial => m instanceof T.ShaderMaterial)?.uniforms[name]?.value;

it('uses at most three draws and stays on the permitted strip', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { root } = dereliction(seed, 1),
      p = data(root);
    let ok = p.length > 0 && parts(root).length <= 3;
    for (let i = 0; i < p.length; i += 3) {
      const y = p[i + 1] ?? NaN,
        d = Math.max(Math.abs(p[i] ?? NaN), Math.abs(p[i + 2] ?? NaN));
      ok = ok && d >= 0.34 && d <= 0.452 && y >= 0 && y < 0.25;
    }
    expect(ok).toBe(true);
  }
});

it('is deterministic per seed and grows with severity', () => {
  expect(data(dereliction(7, 0.8).root)).toEqual(data(dereliction(7, 0.8).root));
  expect(data(dereliction(7, 0.8).root)).not.toEqual(data(dereliction(8, 0.8).root));
  expect(data(dereliction(7, 1).root).length).toBeGreaterThan(data(dereliction(7, 0.2).root).length);
});

it('freezes when still, resumes on the clock and survives a reload', () => {
  const a = dereliction(3, 1),
    b = dereliction(3, 1);
  a.tick(10, 0.2, false);
  a.tick(50, 0.4, true);
  expect([uniform(a.root, 'uTime'), uniform(a.root, 'uRepair')]).toEqual([10, 0.4]);
  a.tick(51.5, 0.4, false);
  b.tick(51.5, 0.4, true);
  expect(uniform(b.root, 'uTime')).toBe(uniform(a.root, 'uTime'));
  b.tick(120 * 1000 + 51.5, 0.4, false);
  expect(uniform(b.root, 'uTime')).toBeCloseTo(51.5, 6);
});

it('draws nothing at repair 1, even when still, or at severity 0', () => {
  const a = dereliction(5, 1),
    clean = dereliction(5, 0);
  a.tick(1, 0.99, false);
  expect(shown(a.root)).toBe(3);
  a.tick(1, 1, true);
  expect(shown(a.root)).toBe(0);
  clean.tick(1, 0, false);
  expect(shown(clean.root)).toBe(0);
});

it('tolerates bad input and keeps every resource reachable by traverse', () => {
  const a = dereliction(Number.NaN, 9);
  a.tick(Number.NaN, Number.NaN, false);
  expect(data(a.root).every(Number.isFinite)).toBe(true);
  expect(uniform(a.root, 'uTime')).toBe(0);
  const spies = parts(a.root).flatMap((m) => [
    vi.spyOn(m.geometry, 'dispose'),
    vi.spyOn(m.material, 'dispose'),
  ]);
  a.root.traverse((o) => {
    if (o instanceof T.Mesh) {
      const m = o as Part;
      m.geometry.dispose();
      m.material.dispose();
    }
  });
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
});
