/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { weatherTower } from './weatherTower';

type Fx = T.Mesh<T.BufferGeometry, T.ShaderMaterial> | T.Points<T.BufferGeometry, T.ShaderMaterial>;

const drawables = (root: T.Object3D): Fx[] => {
  const found: Fx[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points) found.push(o as Fx);
  });
  return found;
};

const read = (o: Fx, name: string): unknown => o.material.uniforms[name]?.value;
const levels = (root: T.Object3D): number[] => drawables(root).map((o) => Number(read(o, 'uLevel')));

const state = (root: T.Object3D): string =>
  JSON.stringify([
    root.visible,
    drawables(root).map((o) => [
      o.name,
      o.rotation.y,
      Object.entries(o.material.uniforms).map(([key, u]) => [key, u.value]),
      Object.entries(o.geometry.attributes).map(([key, a]) => [key, Array.from(a.array)]),
    ]),
  ]);

const at = (seed: number, seconds: number, progress: number, still = false): string => {
  const fx = weatherTower(seed);
  fx.tick(seconds, progress, still);
  return state(fx.root);
};

describe('weatherTower', () => {
  it('is reproducible per seed and varies between seeds', () => {
    expect(at(7, 12, 0.5)).toBe(at(7, 12, 0.5));
    expect(at(7, 12, 0.5)).not.toBe(at(8, 12, 0.5));
  });

  it('depends only on the current tick arguments, not on history', () => {
    const fx = weatherTower(7);
    fx.tick(500, 0.2, false);
    fx.tick(3, 1, true);
    fx.tick(12, 0.5, false);
    expect(state(fx.root)).toBe(at(7, 12, 0.5));
  });

  it('wraps time over the 320 second loop, including negative time', () => {
    expect(at(7, 325, 0.5)).toBe(at(7, 5, 0.5));
    expect(at(7, -315, 0.5)).toBe(at(7, 5, 0.5));
  });

  it('is active from 0, fades smoothly, and is off from 1', () => {
    const { root, tick } = weatherTower(7);
    tick(4, 0, false);
    expect(root.visible).toBe(true);
    expect(Math.max(...levels(root))).toBeGreaterThan(0);
    tick(4, 0.7, false);
    expect(Math.min(...levels(root))).toBeCloseTo(1);
    tick(4, 0.999, false);
    expect(Math.max(...levels(root))).toBeLessThan(0.01);
    for (const progress of [1, 1.5, Number.NaN]) {
      tick(4, progress, false);
      expect(root.visible).toBe(false);
      expect(levels(root).every((v) => v === 0)).toBe(true);
    }
    tick(4, 0.5, false);
    expect(root.visible).toBe(true);
  });

  it('holds one complete, legible pose under reduced motion', () => {
    expect(at(7, 3, 0.3, true)).toBe(at(7, 900, 0.3, true));
    const { root, tick } = weatherTower(7);
    tick(3, 0.3, true);
    expect(Math.min(...levels(root))).toBeCloseTo(1);
    expect(drawables(root).every((o) => read(o, 'uGrow') === 1)).toBe(true);
  });

  it('stays within seven draw calls', () => {
    const fx = drawables(weatherTower(7).root);
    expect(fx.length).toBeLessThanOrEqual(7);
    for (const o of fx) {
      expect(Array.isArray(o.material)).toBe(false);
      expect(o.material.forceSinglePass).toBe(true);
    }
  });

  it('does not replace or re-upload resources while ticking', () => {
    const { root, tick } = weatherTower(7);
    const refs = (): unknown[] =>
      drawables(root).flatMap((o) => [
        o,
        o.geometry,
        o.material,
        ...Object.values(o.material.uniforms),
        ...Object.values(o.geometry.attributes),
      ]);
    const versions = (): number[] =>
      drawables(root).flatMap((o) => [
        o.material.version,
        ...Object.values(o.geometry.attributes).map((a) =>
          a instanceof T.BufferAttribute ? a.version : -1,
        ),
      ]);
    const before = refs();
    const versionsBefore = versions();
    for (let i = 0; i < 600; i++) tick(i / 60, i / 600, i % 2 === 0);
    const after = refs();
    expect(after.length).toBe(before.length);
    expect(after.every((ref, i) => ref === before[i])).toBe(true);
    expect(versions()).toEqual(versionsBefore);
  });

  it('never redeclares names injected by ShaderMaterial and uses no textures', () => {
    const builtIn =
      /\b(?:uniform|attribute|varying|in|out)\s+\w+\s+[^;()]*\b(?:position|normal|uv|modelMatrix|modelViewMatrix|projectionMatrix|viewMatrix|normalMatrix|cameraPosition|isOrthographic)\b/;
    for (const o of drawables(weatherTower(7).root)) {
      for (const source of [o.material.vertexShader, o.material.fragmentShader]) {
        expect(source).not.toMatch(builtIn);
        expect(source).not.toMatch(/sampler|texture/);
      }
    }
  });

  it('has finite geometry and takes point scale from the active viewport', () => {
    const fx = drawables(weatherTower(7).root);
    for (const o of fx) {
      for (const a of Object.values(o.geometry.attributes)) {
        expect(Array.from(a.array).every(Number.isFinite)).toBe(true);
      }
    }
    const mist = fx.find((o) => o.name === 'mist-spiral');
    if (!mist) throw new Error('mist-spiral missing');
    const hook = mist.onBeforeRender as unknown as (r: {
      getCurrentViewport(v: T.Vector4): T.Vector4;
    }) => void;
    hook({ getCurrentViewport: (v) => v.set(0, 0, 1280, 720) });
    expect(read(mist, 'uPixels')).toBe(720);
  });
});
