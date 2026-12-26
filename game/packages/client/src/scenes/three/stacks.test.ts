/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { stacks } from './stacks';

type Plume = T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
const site = (x: number, load: number, hot: boolean) => ({ x, y: 0.5, z: -x / 2, load, hot });
const plume = (root: T.Group): Plume => root.children[0] as Plume;
const clock = (root: T.Group): number => Number(plume(root).material.uniforms['uTime']?.value);
const rows = (root: T.Group) => {
  const { geometry } = plume(root);
  const a = geometry.getAttribute('aSite'),
    b = geometry.getAttribute('aPuff');
  return Array.from({ length: geometry.instanceCount }, (_, i) => ({
    x: a.getX(i),
    load: a.getW(i),
    phase: b.getX(i),
    cycles: b.getY(i),
    id: b.getZ(i),
    kind: b.getW(i),
  }));
};

describe('stacks', () => {
  it('emits nothing for idle or invalid vents', () => {
    const idle = stacks([site(0, 0, true), site(1, -1, false), site(2, NaN, true)], 1);
    expect(idle.root.children).toHaveLength(0);
    expect(() => idle.tick(1, false)).not.toThrow();
    const mixed = stacks([site(0, 0, true), site(1, 0.5, false)], 1);
    expect(rows(mixed.root).every((r) => r.x === 1)).toBe(true);
  });

  it('draws 36 vents with a single depth-tested mesh', () => {
    const { root } = stacks(
      Array.from({ length: 36 }, (_, i) => site(i / 6, 1, i % 2 === 0)),
      7,
    );
    expect(root.children).toHaveLength(1);
    expect(plume(root).material.depthTest).toBe(true);
    expect(plume(root).material.depthWrite).toBe(false);
    expect(rows(root)).toHaveLength(18 * (1 + 16 + 4) + 18 * 18);
  });

  it('keeps embers and glow exclusive to hot vents and clamps load', () => {
    const cold = rows(stacks([site(0, 5, false)], 3).root);
    expect(new Set(cold.map((r) => r.kind))).toEqual(new Set([0]));
    expect(cold.every((r) => r.load === 1)).toBe(true);
    const hot = rows(stacks([site(0, 1, true)], 3).root);
    expect(new Set(hot.map((r) => r.kind))).toEqual(new Set([1, 2, 3]));
  });

  it('is deterministic by seed and independent of neighbouring vents', () => {
    const a = site(1, 0.6, true),
      b = site(2, 0.9, false);
    const alone = rows(stacks([a], 11).root);
    expect(rows(stacks([a], 11).root)).toEqual(alone);
    expect(rows(stacks([a], 12).root)).not.toEqual(alone);
    expect(rows(stacks([b, a], 11).root).filter((r) => r.x === 1)).toEqual(alone);
  });

  it('uses whole cycles and valid phases so the clock wraps seamlessly', () => {
    for (const r of rows(stacks([site(0, 1, true), site(1, 0.2, false)], 5).root)) {
      expect(Number.isInteger(r.cycles)).toBe(true);
      expect(r.cycles).toBeGreaterThan(0);
      expect(r.phase).toBeGreaterThanOrEqual(0);
      expect(r.phase).toBeLessThan(1);
    }
  });

  it('freezes when still and is otherwise a pure function of seconds', () => {
    const { root, tick } = stacks([site(0, 1, true)], 5);
    tick(12.5, false);
    const held = clock(root);
    expect(held).toBeCloseTo(12.5 / 3600, 12);
    tick(40, true);
    tick(NaN, false);
    expect(clock(root)).toBe(held);
    tick(3640, false);
    expect(clock(root)).toBeCloseTo(40 / 3600, 12);
    tick(-1, false);
    expect(clock(root)).toBeCloseTo(3599 / 3600, 12);
  });

  it('bounds every plume and is disposable by traversal', () => {
    const { root } = stacks([site(-3, 1, true), site(3, 1, false)], 5);
    const sphere = plume(root).geometry.boundingSphere;
    expect(sphere?.containsPoint(new T.Vector3(3.33, 0.96, -1.5))).toBe(true);
    let disposed = 0;
    plume(root).geometry.addEventListener('dispose', () => {
      disposed++;
    });
    plume(root).material.addEventListener('dispose', () => {
      disposed++;
    });
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    expect(disposed).toBe(2);
  });
});
