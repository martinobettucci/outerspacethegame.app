/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { locator } from './blackBox';

const get = (g: T.Group, name: string): T.Mesh => {
  const o = g.getObjectByName(name);
  if (!(o instanceof T.Mesh)) throw new Error(`missing ${name}`);
  return o;
};
const box = (m: T.Mesh): T.Box3 =>
  new T.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as T.BufferAttribute);
const reach = (m: T.Mesh): { r: number; y: number } => {
  const p = m.geometry.getAttribute('position'),
    v = new T.Vector3(),
    x = new T.Matrix4(),
    out = { r: 0, y: 0 };
  for (let i = 0; i < (m instanceof T.InstancedMesh ? m.count : 1); i++) {
    if (m instanceof T.InstancedMesh) m.getMatrixAt(i, x);
    for (let j = 0; j < p.count; j++) {
      v.set(p.getX(j), p.getY(j), p.getZ(j)).applyMatrix4(x);
      out.r = Math.max(out.r, Math.hypot(v.x, v.z));
      out.y = Math.max(out.y, Math.abs(v.y));
    }
  }
  return out;
};
const flash = (g: T.Group): number =>
  Number((get(g, 'glow').material as T.ShaderMaterial).uniforms.uF?.value);
const matrices = (g: T.Group): number[] =>
  Array.from((get(g, 'foil') as T.InstancedMesh).instanceMatrix.array);

describe('locator', () => {
  it.each([0, 1, 42, 9999])('respects dimensions, reach and draw budget (seed %i)', (seed) => {
    const { root, tick } = locator(seed),
      hull = box(get(root, 'hull')),
      mast = box(get(root, 'antenna'));
    expect(root.children.length).toBeLessThanOrEqual(8);
    expect(hull.min.x).toBeCloseTo(-0.22, 5);
    expect(hull.max.x).toBeCloseTo(0.22, 5);
    expect(mast.min.y).toBeCloseTo(0, 5);
    expect(mast.max.y).toBeCloseTo(0.62, 5);
    expect(reach(get(root, 'arcs')).r).toBeLessThanOrEqual(1.12 + 1e-5);
    for (const t of [-50, 0, 7.3, 61, 1e6]) {
      tick(t, false);
      for (const name of ['pins', 'foil']) {
        expect(reach(get(root, name)).r).toBeLessThan(1);
        expect(reach(get(root, name)).y).toBeLessThan(0.62);
      }
    }
  });
  it('flashes softly and at least 2 s apart', () => {
    const { root, tick } = locator(3),
      rises: number[] = [];
    tick(0, false);
    for (let i = 1, last = flash(root); i <= 3600; i++) {
      tick(i / 120, false);
      const f = flash(root);
      expect(Math.abs(f - last)).toBeLessThan(0.08);
      if (last < 0.5 && f >= 0.5) rises.push(i / 120);
      last = f;
    }
    expect(rises.length).toBeGreaterThan(5);
    rises.slice(1).forEach((t, i) => expect(t - (rises[i] ?? t)).toBeGreaterThan(2));
  });
  it('depends only on absolute time, and freezes when still', () => {
    const { root, tick } = locator(7);
    tick(50, false);
    const a = matrices(root);
    tick(3, false);
    tick(50, false);
    expect(matrices(root)).toEqual(a);
    tick(1, true);
    const s = matrices(root),
      f = flash(root);
    tick(999, true);
    expect(matrices(root)).toEqual(s);
    expect(flash(root)).toBe(f);
  });
});
