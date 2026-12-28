/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { expect, it } from 'vitest';
import * as T from 'three';
import { partsOf } from '../jointSkin';
import { createFarm } from '../machinery/extractionStation';
import { dockMachine } from '../worksite/mount';
import { buildStructure } from '../colonyModels';
import { coastline } from '../landscape';
import { colonyGrid, geology } from '../planetRelief';
import { disposeTree } from '../atelier';
import { skyLook } from './skyLook';
import { weathering } from './weathering';

function compile(m: T.Material, source = T.ShaderLib.standard) {
  const script = { ...source, uniforms: {} as Record<string, T.IUniform> };
  m.onBeforeCompile(script as never, {} as T.WebGLRenderer);
  return script;
}
const picture = skyLook({
  sun: { x: 0, y: .8, z: -.6, height: .8 }, parts: [{ weather: 'rain', strength: .8 }],
  wind: { heading: 1.2, speed: .7 }, ground: { wet: .8, snow: .42, sand: .56, ice: .6 },
}, geology.temperate, { sun: 4, fill: 2, rim: 1, probe: 1 });

it('marks real hollows before dressing, shares the plot frame and updates deposits in place', () => {
  const site = coastline(colonyGrid(9), 'temperate', 177);
  const soil = site.scenery.getObjectByName('Continental shelf') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const frame = new T.Matrix4().makeScale(.5, .5, .5);
  const finish = weathering(undefined, frame);
  try {
    const dips = soil.geometry.getAttribute('basin');
    expect(dips).toBeDefined();
    const p = soil.geometry.getAttribute('position');
    const width = Math.sqrt(p.count);
    let pockets = 0;
    for (let i = width; i < p.count - width; i++) {
      if (p.getY(i) < -.5 || dips.getX(i) < .6) continue;
      expect((p.getY(i - 1) + p.getY(i + 1) + p.getY(i - width) + p.getY(i + width)) / 4).toBeGreaterThan(p.getY(i));
      pockets++;
    }
    expect(pockets).toBeGreaterThan(10);
    finish.dress(site.scenery);
    const script = compile(soil.material);
    const crown = site.scenery.getObjectByName('crowns') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    const leaves = compile(crown.material);
    expect(script.vertexShader).toContain('basin');
    expect(leaves.vertexShader).toContain('windPulse');
    expect(leaves.uniforms.skyWet).toBe(script.uniforms.skyWet);
    finish.apply(picture, 4);
    expect(script.uniforms.skyFrame!.value).toBe(frame);
    expect(script.uniforms.skySand!.value).toBe(.56);
    expect(script.uniforms.skySnow!.value).toBe(.42);
    expect(script.uniforms.skyWet!.value).toBe(.8);
    expect(script.uniforms.skyRain!.value).toBeCloseTo(picture.fall);
    finish.apply({ ...picture, sand: 0, wet: 0, snow: 0, fall: 0, rain: 0 }, 4);
    for (const k of ['skyWet', 'skySnow', 'skySand', 'skyRain']) expect(script.uniforms[k]!.value).toBe(0);
  } finally { site.sway?.dispose(); disposeTree(site.scenery); }
});

it('bends only actual rooted crop vertices, with no writes to the moving solids', () => {
  const model = buildStructure('farm', 3, 'temperate', 'active', 'food_1', undefined, [
    { food: 'food_1', works: true }, { food: 'food_2', works: true }, { food: 'food_3', works: true },
  ]);
  const finish = weathering();
  const solids = partsOf(model);
  const before = new Map(solids.map(p => [p.geometry, p.geometry.getAttribute('position').array.slice()]));
  try {
    finish.dress(model);
    finish.apply(picture, 17);
    const moved = new Set<string>();
    for (const solid of solids) {
      const weights = solid.geometry.getAttribute('cropFlex');
      if (!weights) continue;
      for (let i = solid.first; i < solid.first + solid.count; i++) {
        const push = weights.getX(i);
        if (!push) continue;
        expect(solid.name).toMatch(/^food_[12]\/crop\//);
        moved.add(solid.name.split('/')[0]!);
        expect(push).toBeLessThan(.02);
      }
    }
    expect([...moved].sort()).toEqual(['food_1', 'food_2']);
    model.traverse(o => {
      if (!(o instanceof T.Mesh) || !o.geometry.hasAttribute('cropFlex')) return;
      const lit = compile(o.material), depth = compile(o.customDepthMaterial!, T.ShaderLib.depth);
      expect(lit.uniforms.skyWind).toBe(depth.uniforms.skyWind);
      expect(lit.vertexShader).toContain('cropFlex');
      expect(depth.vertexShader).toContain('cropFlex');
    });
    for (const [g, initial] of before) expect(g.getAttribute('position').array).toEqual(initial);
  } finally { disposeTree(model); }
});

it('keeps the registered plants of the open inspection on their bearings through a drive cycle', () => {
  const actuator = createFarm(152, [{ food: 'food_1', works: true }, { food: 'food_2', works: true }], 2);
  const dock = dockMachine(actuator), finish = weathering();
  try {
    actuator.tick(0, .8, false);
    finish.dress(dock);
    const blades = partsOf(dock).filter(p => /^food_[12]\/crop\//.test(p.name) && p.rest);
    const rooted = blades.map(p => p.geometry.getAttribute('cropFlex')).filter(Boolean);
    expect(rooted.length).toBeGreaterThan(0);
    const before = new Map(rooted.map(attribute => [attribute, attribute.array.slice()]));
    for (const t of [.1, 1, 3.5]) {
      actuator.tick(t, .8, false);
      finish.apply(picture, t);
    }
    finish.dress(dock);
    expect(blades.map(p => p.geometry.getAttribute('cropFlex')).filter(Boolean)).toEqual(rooted);
    for (const [attribute, rest] of before) {
      expect(attribute.array).toEqual(rest);
      expect(rest.some(x => x > 0)).toBe(true);
      expect(rest.some(x => x === 0)).toBe(true);
    }
  } finally { actuator.dispose(); }
});
