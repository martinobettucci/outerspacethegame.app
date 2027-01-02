/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 */
import { expect, it } from 'vitest';
import * as T from 'three';
import { windPennants } from './windPennants';

it('stands at the four corners outside the plots, in two draws, and never takes a click', () => {
  const { root } = windPennants(4, 3), meshes = root.children as T.InstancedMesh[];
  expect(meshes).toHaveLength(2);
  const at = new T.Matrix4(), p = new T.Vector3();
  for (const mesh of meshes) {
    expect(mesh.count).toBe(4);
    for (let i = 0; i < 4; i++) {
      mesh.getMatrixAt(i, at);
      p.setFromMatrixPosition(at);
      expect(Math.abs(p.x)).toBeGreaterThan(2);
      expect(Math.abs(p.z)).toBeGreaterThan(1.5);
    }
  }
  root.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(2.09, 5, 1.59), new T.Vector3(0, -1, 0));
  expect(ray.intersectObject(root, true)).toEqual([]);
});

it('takes the wind of the sky over it and holds its pose under reduced motion', () => {
  const { root, tick } = windPennants(4, 3), cloth = root.children[1] as T.InstancedMesh;
  const shader = { uniforms: {} as Record<string, T.IUniform>, vertexShader: '#include <begin_vertex>', fragmentShader: '' };
  (cloth.material as T.Material).onBeforeCompile(shader as never, undefined as never);
  const scene = new T.Scene();
  scene.userData.openAir = { wind: new T.Vector3(0.9, 0, -0.4), light: 1 };
  cloth.onBeforeRender(undefined as never, scene, undefined as never, undefined as never, undefined as never, undefined as never);
  expect(shader.uniforms.blow!.value).toEqual(new T.Vector3(0.9, 0, -0.4));
  tick(12, false);
  expect(shader.uniforms.clock!.value).toBe(12);
  tick(0, true);
  expect(shader.uniforms.clock!.value).toBe(12);
});
