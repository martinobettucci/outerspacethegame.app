/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { boulevards } from './boulevards';
import { streetShelter } from './streetShelter';
import { roadMap } from './trafficRoutes';
import { weathering } from './sky/weathering';

const sites = Array.from({ length: 16 }, (_, id) => ({
  id, x: id % 4, z: Math.floor(id / 4), load: 1, use: 'residential' as const,
}));
const lanes = roadMap(sites);
const wet = { heading: 1.7, gale: .91, shelter: 1 };

it('keeps walkers and cloth on the outside kerb and out of traffic, in one draw', () => {
  const block = streetShelter(lanes, sites, false);
  const phone = streetShelter(lanes, sites, true);
  expect(phone.root.count).toBeLessThan(block.root.count);
  expect(phone.root.count).toBeGreaterThan(0);
  expect(block.root).toBeInstanceOf(T.InstancedMesh);
  const matrix = new T.Matrix4(), pos = new T.Vector3();
  for (let i = 0; i < block.root.count; i++) {
    block.root.getMatrixAt(i, matrix);
    pos.set(0, 0, .5).applyMatrix4(matrix);
    expect(sites.some(s => Math.hypot(s.x - pos.x, s.z - pos.z) < .1)).toBe(false);
  }
  expect(streetShelter(roadMap([]), [], false).root.count).toBe(0);
  disposeTree(block.root);
  disposeTree(phone.root);
});

it('tucks both walkers under the striped edge and leaves the stays pinned when motion stops', () => {
  const { root, tick } = streetShelter(lanes, sites, false);
  weathering().dress(root);
  const shader = { ...T.ShaderLib.standard, uniforms: {} } as T.WebGLProgramParametersWithUniforms;
  root.material.onBeforeCompile(shader, {} as T.WebGLRenderer);
  expect(shader.vertexShader).toContain('windPulse(');
  expect(shader.vertexShader).toContain('vSkyAt');
  expect(shader.vertexShader).toContain('kerbShelter');
  const read = () => shader.uniforms['kerbTime']!.value.toArray();
  const version = root.instanceMatrix.version;
  tick(0, true, false, wet);
  expect(shader.uniforms['kerbShelter']!.value).toBe(1);
  const paused = read();
  tick(17, true, false, { ...wet, shelter: .4 });
  expect(read()).toEqual(paused);
  expect(shader.uniforms['kerbShelter']!.value).toBe(.4);
  tick(28, false, true, wet);
  expect(read()).not.toEqual(paused);
  expect(shader.uniforms['kerbOccupied']!.value).toBe(1);
  tick(28, false, false, wet);
  expect(shader.uniforms['kerbOccupied']!.value).toBe(0);
  expect(root.instanceMatrix.version).toBe(version);
  disposeTree(root);
});

it('raises warm kerb lights in fog without starting a stopped circuit or changing the blue pulses', () => {
  const road = boulevards(lanes, 7);
  const lens = road.root.children.find(o => o instanceof T.InstancedMesh) as T.InstancedMesh;
  const levels = (load: number, fog: number) => {
    road.tick(3, load, fog);
    return [...lens.instanceColor!.array];
  };
  expect(levels(0, 1)).toEqual(levels(0, 0));
  const day = levels(.72, 0), fog = levels(.72, 1);
  expect(fog.some((v, i) => v > day[i]!)).toBe(true);
  for (let i = 0; i < day.length; i += 3)
    if (day[i]! < day[i + 2]!) expect(fog[i]).toBe(day[i]);
  disposeTree(road.root);
});
