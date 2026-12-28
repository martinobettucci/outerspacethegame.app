/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { expect, it } from 'vitest';
import * as T from 'three';
import { coastGust, lightWeather } from './sky/wind';
import { coastline } from './landscape';
import { colonyGrid } from './planetRelief';
import { disposeTree } from './atelier';

it('carries a crest downwind and across a second view without a clock seam', () => {
  for (const a of [0, Math.PI / 2, 4.12]) {
    const crest = coastGust(0, 0, a, 0);
    expect(crest).toBeGreaterThan(.9);
    expect(coastGust(0, 0, a, 5)).toBeLessThan(.2);
    expect(coastGust(3 * Math.cos(a), 3 * Math.sin(a), a, 5)).toBeCloseTo(crest, 5);
    expect(coastGust(2, 1, a, 201)).toBeCloseTo(coastGust(2, 1, a, 1), 5);
  }
  expect(lightWeather(1440, 900, 12)).toBe(false);
  expect(lightWeather(844, 390, 8)).toBe(true);
  expect(lightWeather(1440, 900, 2)).toBe(true);
});

type Batch = T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
const bind = (m: T.Material, source = T.ShaderLib.standard) => {
  const script = { ...source, uniforms: {} as Record<string, T.IUniform> };
  m.onBeforeCompile(script as never, {} as T.WebGLRenderer);
  return script;
};

it.each([false, true])('bends the forest without a single instance write, light %s', light => {
  const land = coastline(colonyGrid(16), 'temperate', 488, {
    ground: { sample: () => .42, color: new T.Texture(), normal: new T.DataTexture() }, foliage: new T.Texture(),
  }, undefined, light);
  try {
    const at = (name: string) => land.scenery.getObjectByName(name) as Batch;
    const trunk = at('trunks'), tips = at('crowns'), shrubs = at('shrubs'), grass = at('grass');
    expect(trunk).toBeInstanceOf(T.InstancedMesh);
    expect(new Set(Array.from(trunk.geometry.attributes.position!.array).filter((_, i) => i % 3 === 1)).size).toBeGreaterThanOrEqual(5);
    expect(tips.instanceMatrix.array).toEqual(trunk.instanceMatrix.array);
    for (const layer of [shrubs, grass]) {
      expect(layer.count).toBeGreaterThan(32);
      expect(layer.count).toBeLessThanOrEqual(light ? 240 : 600);
      const root = new T.Vector3().fromArray(layer.instanceMatrix.array, 12);
      const planted = layer.instanceMatrix.array.slice(0, 16);
      land.clear([root]);
      expect(layer.instanceMatrix.array[0]).toBe(0);
      land.clear([]);
      expect(layer.instanceMatrix.array.slice(0, 16)).toEqual(planted);
    }
    const layers = [tips, trunk, shrubs, grass];
    const shaders = layers.map(m => bind(m.material));
    for (const [i, layer] of layers.entries()) {
      const depth = bind(layer.customDepthMaterial!, T.ShaderLib.depth);
      expect(depth.uniforms.cwWind).toBe(shaders[i]!.uniforms.cwWind);
      expect(depth.vertexShader).toContain('windPulse');
    }
    const before = layers.map(m => m.instanceMatrix.version);
    for (let i = 0; i < 120; i++) {
      land.sway!.blow(Math.PI / 2, i / 120);
      land.sway!.tick(i / 30, false);
    }
    expect(before).toEqual(layers.map(m => m.instanceMatrix.version));
    const bend = shaders.map(s => (s.uniforms.cwWind!.value as T.Vector3).z);
    expect(bend[0]).toBe(bend[1]);
    expect(bend[2]).toBeGreaterThan(bend[0]!);
    expect(bend[3]).toBeGreaterThan(bend[2]!);
    land.sway!.tick(0, true);
    for (const { uniforms } of shaders) {
      expect(uniforms.cwWind!.value.y).toBeCloseTo(1);
      expect(uniforms.cwWind!.value.z).toBeGreaterThan(0);
    }
  } finally { land.sway?.dispose(); disposeTree(land.scenery); }
});
