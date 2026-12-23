/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { weather } from './weather';

const climates = ['hot', 'poison', 'cold'] as const;

function inspect(root: T.Group) {
  const meshes: T.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof T.Mesh) meshes.push(node);
  });
  const mesh = meshes[0];
  if (!mesh) throw new Error('missing mesh');
  const { geometry, material } = mesh;
  if (!(geometry instanceof T.InstancedBufferGeometry)) {
    throw new Error('expected instanced geometry');
  }
  if (!(material instanceof T.ShaderMaterial)) {
    throw new Error('expected shader material');
  }
  const values = (name: string): number[] => Array.from(geometry.getAttribute(name).array);
  const uniform = (name: string): unknown => material.uniforms[name]?.value;
  return { meshes, mesh, geometry, material, values, uniform };
}

describe.each(climates)('weather: %s', (climate) => {
  it('stays inside the draw call and particle budgets at any size', () => {
    for (const size of [0, 1, 12, 500]) {
      const { meshes, geometry, values } = inspect(weather(size, size, 7, climate).root);
      expect(meshes.length).toBeLessThanOrEqual(2);
      expect(geometry.instanceCount).toBeGreaterThan(0);
      expect(geometry.instanceCount).toBeLessThanOrEqual(1000);
      for (const name of ['aGroup', 'aSelf', 'aSpan']) {
        const data = values(name);
        expect(data).toHaveLength(geometry.instanceCount * 4);
        expect(data.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('is deterministic per seed and varies between seeds', () => {
    const layout = (seed: number) => inspect(weather(10, 8, seed, climate).root).values('aSelf');
    expect(layout(42)).toEqual(layout(42));
    expect(layout(42)).not.toEqual(layout(43));
  });

  it('freezes while still and resumes without a jump', () => {
    const effect = weather(10, 8, 1, climate);
    const { uniform } = inspect(effect.root);
    effect.tick(0.125, false);
    expect(uniform('uTime')).toBe(0.125);
    effect.tick(50, true);
    effect.tick(90, true);
    expect(uniform('uTime')).toBe(0.125);
    effect.tick(90.125, false);
    expect(uniform('uTime')).toBe(0.25);
  });

  it('absorbs stalls, rewinds and invalid times', () => {
    const effect = weather(10, 8, 1, climate);
    const { uniform } = inspect(effect.root);
    effect.tick(1000, false);
    expect(uniform('uTime')).toBe(0.25);
    effect.tick(10, false);
    effect.tick(Number.NaN, false);
    expect(uniform('uTime')).toBe(0.25);
    effect.tick(10.125, false);
    expect(uniform('uTime')).toBe(0.375);
  });

  it('wraps its clock on whole particle cycles', () => {
    const effect = weather(10, 8, 1, climate);
    const { uniform, values } = inspect(effect.root);
    for (let i = 1; i <= 2500; i++) effect.tick(i * 0.25, false);
    expect(uniform('uTime')).toBe(25);
    const cycles = values('aGroup').filter((_, i) => i % 4 === 1);
    expect(cycles.every((n) => Number.isInteger(n) && n > 0)).toBe(true);
  });

  it('finishes every fade before its cycle ends', () => {
    const { values } = inspect(weather(10, 8, 3, climate).root);
    const lags = values('aSpan').filter((_, i) => i % 4 === 3);
    expect(Math.min(...lags)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...lags)).toBeLessThanOrEqual(0.15 + 1e-6);
  });

  it('depth tests without writing depth and paints veils first', () => {
    const { material, values } = inspect(weather(10, 8, 3, climate).root);
    expect(material.depthTest).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.transparent).toBe(true);
    const kinds = values('aGroup').filter((_, i) => i % 4 === 3);
    expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
  });

  it('uses GLSL1 syntax', () => {
    const { material } = inspect(weather(10, 8, 3, climate).root);
    expect(material.glslVersion).toBeNull();
    expect(material.vertexShader).toContain('attribute vec4 aGroup');
    expect(material.fragmentShader).toContain('gl_FragColor');
    expect(material.vertexShader + material.fragmentShader).not.toMatch(
      /#version|\btexture\s*\(|^\s*(in|out)\s/m,
    );
  });

  it('bounds the colony plus three units and ignores picking', () => {
    const { geometry, mesh } = inspect(weather(10, 8, 3, climate).root);
    expect(geometry.boundingBox?.min.toArray()).toEqual([-8, 0, -7]);
    expect(geometry.boundingBox?.max.x).toBe(8);
    expect(geometry.boundingBox?.max.z).toBe(7);
    const ray = new T.Raycaster(new T.Vector3(0, 0, 5), new T.Vector3(0, 0, -1));
    expect(ray.intersectObject(mesh)).toHaveLength(0);
  });

  it('reads the active viewport for its minimum pixel size', () => {
    const { mesh, geometry, material, uniform } = inspect(weather(10, 8, 3, climate).root);
    const getCurrentViewport = vi.fn((target: T.Vector4) => target.set(0, 0, 1600, 900));
    const renderer = {
      getCurrentViewport,
      getPixelRatio: () => 2,
    } as unknown as T.WebGLRenderer;
    mesh.onBeforeRender(
      renderer,
      new T.Scene(),
      new T.OrthographicCamera(),
      geometry,
      material,
      new T.Group(),
    );
    expect(getCurrentViewport).toHaveBeenCalledOnce();
    expect(uniform('uPixel')).toEqual(new T.Vector2(900, 2));
  });
});
