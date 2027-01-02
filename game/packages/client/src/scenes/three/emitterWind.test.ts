/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { aftermath } from './aftermath';
import { localBreeze } from './sky/openAir';
import { stacks } from './stacks';
import { createSteamRupture, createVapourSample, describeRupture, sampleVapour } from './steamRupture';
import { windPennants } from './windPennants';

it('turns the same gust into the service face even when the island has been moved and scaled', () => {
  const scene = new T.Scene(), island = new T.Group(), vent = new T.Group();
  scene.add(island);
  island.add(vent);
  island.position.set(45, 50, 0);
  island.scale.setScalar(.02);
  island.updateMatrixWorld(true);
  const local = localBreeze(vent);
  expect(local()).toBeUndefined();
  scene.userData.openAir = {
    light: 1, wind: new T.Vector3(1, 0, 0), frame: island.matrixWorld.clone().invert(), seconds: 0,
  };
  expect(local()!.x).toBeCloseTo(1);
  vent.rotation.y = Math.PI / 2;
  expect(local()!.z).toBeCloseTo(1);
  expect(local()!.x).toBeCloseTo(0);
  vent.position.x = 3;
  expect(local()!.z).toBeLessThan(.8);
  scene.userData.openAir.seconds = 5;
  expect(local()!.z).toBeCloseTo(1);
});

it('keeps the jet, takes the drifting tail downwind and lowers it, without moving the leak', () => {
  const layout = describeRupture(56);
  const at = (x: number) => sampleVapour(layout, layout.jetPuffCount, 1, .9, createVapourSample(), new T.Vector3(x, 0, 0));
  const calm = at(0), east = at(1), west = at(-1);
  expect(east.x).toBeGreaterThan(calm.x);
  expect(calm.x).toBeGreaterThan(west.x);
  expect(east.z).toEqual(west.z);
  expect(east.y).toBeLessThan(calm.y);
  expect(east.radius).toEqual(calm.radius);
  expect(at(0)).toEqual(calm);
});

it('changes the direction of a still plume without animating or relighting the incident', () => {
  const steam = createSteamRupture(6), fire = aftermath(6, .7, .8);
  const read = (x: number) => {
    const wind = new T.Vector3(x, 0, 0);
    steam.update(7, .63, true, wind);
    fire.tick(7, .63, true, wind);
    const smoke = fire.root.getObjectByName('smoke') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
    expect(smoke.material.uniforms.uWind!.value).toEqual(wind);
    expect(smoke.material.uniforms.uHot!.value).toBe(.63);
    const puff = steam.root.children.find(child => child instanceof T.Mesh &&
      child.geometry.hasAttribute('aPlacement')) as T.Mesh;
    return Array.from(puff.geometry.getAttribute('aPlacement').array);
  };
  const east = read(1);
  expect(read(-1)).not.toEqual(east);
  expect(read(1)).toEqual(east);
  steam.dispose();
  disposeTree(fire.root);
});

it('passes the front across the cloth and through every flue in plot coordinates', () => {
  const { root } = windPennants(3, 5);
  const smoke = stacks([{ x: 0, y: 1, z: 2, hot: true, load: 1 }], 1).root;
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
  const cloth = root.children[1] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  cloth.material.onBeforeCompile(shader as never, undefined as never);
  const m = (smoke.getObjectByName('stacks') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>).material;
  for (const program of [shader, m]) expect(program.vertexShader).toContain('windPulse(');
  expect(m.fragmentShader).not.toContain('normalize(uWind)');
  expect(m.vertexShader).toContain('uFrame');
  disposeTree(root);
  disposeTree(smoke);
});
