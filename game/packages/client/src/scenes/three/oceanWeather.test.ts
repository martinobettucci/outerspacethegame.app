/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { expect, it } from 'vitest';
import * as T from 'three';
import { geology, type Climate } from './planetRelief';
import { skyLook } from './sky/skyLook';
import { ocean } from './ocean';
import { kelvinWash } from './kelvinWash';
import { disposeTree } from './atelier';

const rig = { sun: 5.3, rim: 1.84, fill: 1.16, probe: .76 };
const weather = (climate: Climate, speed: number, heading = 0) => skyLook({
  sun: { x: 0, y: .8, z: -.6, height: .8 }, wind: { heading, speed },
  parts: [{ weather: climate === 'cold' ? 'blizzard' : climate === 'hot' ? 'sandstorm' : climate === 'poison' ? 'acid_rain' : 'rain', strength: .8 }],
  ground: { wet: .55, snow: .7, ice: .81 },
}, geology[climate], rig);
const camera = new T.OrthographicCamera(), sun = new T.DirectionalLight();

it.each(['cold', 'temperate', 'hot', 'poison'] as const)('limits ice and rain to the appropriate shore in %s', climate => {
  const full = ocean(climate), light = ocean(climate, true);
  try {
    expect(full.sea.geometry.index!.count).toBeGreaterThan(light.sea.geometry.index!.count);
    expect(light.sea.geometry.index!.count).toBeGreaterThan(3000);
    for (const water of [full, light]) {
      water.weather(weather(climate, .84, 1));
      water.update(42, camera, sun);
      const u = water.sea.material.uniforms;
      expect(u.ice!.value).toBe(climate === 'cold' ? .81 : 0);
      expect(u.rain!.value > 0).toBe(climate === 'temperate' || climate === 'poison');
      expect(u.swell!.value.x).toBeCloseTo(Math.cos(1));
      expect(water.sea.material.vertexShader).toContain('seaRise');
    }
  } finally { disposeTree(full.sea); disposeTree(light.sea); }
});

it('heaves along the served heading and keeps the launches and their wash together in port', () => {
  const sea = ocean('temperate');
  const wash = kelvinWash(130, [{ x: 0, z: 0, heading: 0, span: 6 }]);
  const hulls = wash.root.getObjectByName('kelvin-wash-hull') as T.InstancedMesh;
  const foam = wash.root.getObjectByName('kelvin-wash-water') as T.Mesh;
  const sample = (speed: number, t: number, still = false) => {
    sea.weather(weather('temperate', speed));
    sea.update(still ? 0 : t, camera, sun);
    wash.tick(t, 1, still, sea.surface);
    return Array.from({ length: hulls.count }, (_, i) => {
      const m = new T.Matrix4();
      hulls.getMatrixAt(i, m);
      const p = new T.Vector3().setFromMatrixPosition(m);
      expect(p.y).toBeCloseTo(sea.surface.height(p.x, p.z), 5);
      return p;
    });
  };
  try {
    const mild = sample(.08, 11);
    expect(mild.length).toBeGreaterThan(0);
    expect(foam.visible).toBe(true);
    const before = sea.surface.swell.z;
    const a = sample(.75, 12), b = sample(.75, 27);
    expect(sea.surface.swell.z).toBeGreaterThan(before * 4);
    expect(a.length).toBe(3);
    expect(a.map(p => p.z)).toEqual(b.map(p => p.z));
    expect(a.every(p => p.z < -5 && p.z >= -5.88)).toBe(true);
    expect(new Set(a.map(p => p.z)).size).toBe(a.length);
    expect(a.map(p => p.y)).not.toEqual(b.map(p => p.y));
    expect(foam.visible).toBe(false);
    expect(sample(.7, 42, true)).toEqual(sample(.7, 50, true));
    sample(.2, 55);
    expect(foam.visible).toBe(true);
  } finally { wash.dispose(); disposeTree(sea.sea); }
});

it('meets the same wave beside the enlarged house, through a clock wrap', () => {
  const offset = { x: 1.98, z: -2 };
  const full = ocean('cold'), yard = ocean('cold', true, offset);
  try {
    for (const sea of [full, yard]) sea.weather(weather('cold', .85, -.48));
    full.update(14, camera, sun);
    yard.update(214, camera, sun);
    expect(yard.surface.height(-.48, 0)).toBeCloseTo(full.surface.height(1.5, -2), 7);
    expect(yard.sea.material.uniforms.waveOrigin!.value.toArray()).toEqual([1.98, -2]);
  } finally { disposeTree(full.sea); disposeTree(yard.sea); }
});

it('leaves room to pass while three launches draw alongside, in either tide', () => {
  const sea = ocean('temperate');
  const wash = kelvinWash(130, [{ x: 0, z: 0, heading: 0, span: 6 }]);
  const hulls = wash.root.getObjectByName('kelvin-wash-hull') as T.InstancedMesh;
  const m = new T.Matrix4(), p = new T.Vector3();
  let closest = Infinity, pairs = 0;
  try {
    for (let n = 0; n <= 80; n++) {
      sea.weather(weather('temperate', .38 + .002 * n));
      for (const t of [3, 10, 20, 29]) {
        sea.update(t, camera, sun);
        wash.tick(t, 1, false, sea.surface);
        const here: T.Vector3[] = [];
        for (let i = 0; i < hulls.count; i++) {
          hulls.getMatrixAt(i, m);
          p.setFromMatrixPosition(m);
          expect(Math.abs(p.x)).toBeLessThan(.45);
          for (const q of here) {
            closest = Math.min(closest, Math.max(Math.abs(q.x - p.x) / .094, Math.abs(q.z - p.z) / .25));
            pairs++;
          }
          here.push(p.clone());
        }
      }
    }
    expect(pairs).toBeGreaterThan(300);
    expect(closest).toBeGreaterThanOrEqual(1);
  } finally { wash.dispose(); disposeTree(sea.sea); }
});
