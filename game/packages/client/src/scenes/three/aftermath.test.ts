/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { aftermath } from './aftermath';

const meshes = (root: T.Group): T.Mesh[] => root.children.filter((o): o is T.Mesh => o instanceof T.Mesh);
const uniform = (root: T.Group, key: string): unknown => {
  const fire = meshes(root).find((o) => o.name === 'fire');
  return fire?.material instanceof T.ShaderMaterial ? fire.material.uniforms[key]?.value : undefined;
};
const shown = (root: T.Group): string[] =>
  meshes(root)
    .filter((o) => o.visible)
    .map((o) => o.name)
    .sort();

describe('aftermath', () => {
  it('builds finite, deterministic geometry within five draws', () => {
    for (const [seed, height, severity] of [
      [1, 0.3, 0],
      [7.5, 0.9, 0.5],
      [-42, 1.6, 1],
      [NaN, NaN, NaN],
    ] as const) {
      const a = meshes(aftermath(seed, height, severity).root),
        b = meshes(aftermath(seed, height, severity).root);
      expect(a).toHaveLength(5);
      a.forEach((mesh, i) => {
        for (const [key, attribute] of Object.entries(mesh.geometry.attributes)) {
          const values = Array.from(attribute.array);
          expect(values.every(Number.isFinite)).toBe(true);
          expect(values).toEqual(Array.from(b[i]?.geometry.getAttribute(key).array ?? []));
        }
      });
    }
  });

  it('repeats every 48 seconds and sanitises input', () => {
    const { root, tick } = aftermath(3, 1, 0.8);
    tick(5, 1, false);
    expect(uniform(root, 'uT')).toBeCloseTo(5);
    tick(5 + 48 * 100, 1, false);
    expect(uniform(root, 'uT')).toBeCloseTo(5);
    tick(NaN, NaN, false);
    expect(uniform(root, 'uT')).toBeCloseTo(5);
    expect(uniform(root, 'uHot')).toBe(0);
  });

  it('leaves only the scar and wreckage once cold', () => {
    const { root, tick } = aftermath(9, 1.2, 1);
    tick(2, 1, false);
    expect(shown(root)).toEqual(['fire', 'scar', 'smoke', 'sparks', 'wreck']);
    tick(30, 0, false);
    expect(shown(root)).toEqual(['scar', 'wreck']);
    expect(uniform(root, 'uHot')).toBe(0);
  });

  it('freezes for reduced motion, still cools, and resumes without a jump', () => {
    const { root, tick } = aftermath(4, 0.7, 0.6);
    tick(5, 1, false);
    tick(9, 0.5, true);
    expect(uniform(root, 'uT')).toBeCloseTo(5);
    expect(uniform(root, 'uHot')).toBe(0.5);
    tick(10, 0.5, false);
    expect(uniform(root, 'uT')).toBeCloseTo(6);
  });
});
