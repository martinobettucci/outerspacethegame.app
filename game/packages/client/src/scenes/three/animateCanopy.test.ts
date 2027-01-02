/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// animateCanopy.test.ts
import * as T from 'three';
import { expect, it } from 'vitest';
import { animateCanopy } from './animateCanopy';

it('binds shared wind to lit and shadow shaders, freezes, repeats and restores', () => {
  type Shader = Parameters<T.Material['onBeforeCompile']>[0];
  const compile = (material: T.Material | undefined, vertexShader: string): Shader => {
    const shader = { uniforms: {}, vertexShader, fragmentShader: '' } as unknown as Shader;
    material?.onBeforeCompile(shader, {} as T.WebGLRenderer);
    return shader;
  };
  const make = () =>
    new T.InstancedMesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ alphaTest: 0.4 }), 1);
  const a = make(),
    b = make(),
    original = a.material;
  const first = animateCanopy(a, undefined, 7, 1),
    second = animateCanopy(b, undefined, 7, 1);
  const lit = compile(a.material, T.ShaderLib.standard.vertexShader);
  const depth = compile(a.customDepthMaterial, T.ShaderLib.depth.vertexShader);
  const twin = compile(b.material, T.ShaderLib.standard.vertexShader);
  const phase = (shader: Shader): number[] => (shader.uniforms['cwPhase']?.value as T.Vector3).toArray();
  expect(lit.uniforms['cwPhase']).toBe(depth.uniforms['cwPhase']);
  for (const s of [lit, depth]) expect(s.vertexShader).toContain('transformed += cwP - position;');
  expect(a.customDepthMaterial?.alphaTest).toBe(0.4);
  expect(a.material.customProgramCacheKey()).toBe(b.material.customProgramCacheKey());
  first.tick(3, false);
  second.tick(3, false);
  const held = phase(lit);
  expect(held).toEqual(phase(twin));
  first.tick(90, true);
  expect(phase(lit)).toEqual(held);
  first.tick(100, false);
  expect(phase(lit)).toEqual(held);
  first.dispose();
  second.dispose();
  expect(a.material).toBe(original);
  expect(a.customDepthMaterial).toBeUndefined();
});
