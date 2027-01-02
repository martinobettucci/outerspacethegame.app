/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
// nozzle.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { nozzle, type Burn } from './nozzle';

type Part = T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
const part = (g: T.Group, name: string) => g.getObjectByName(name) as Part;
const burnOf = (g: T.Group) => g.userData.burn as Burn;

describe('nozzle', () => {
  it.each([true, false])('applies origin and radius (detailed=%s)', (detailed) => {
    const g = nozzle([1, 2, 3], 4, 0x6688ff, 7, detailed);
    expect(g).toBeInstanceOf(T.Group);
    expect(g.position.toArray()).toEqual([1, 2, 3]);
    expect(g.scale.toArray()).toEqual([4, 4, 4]);
    expect(burnOf(g)).toBeTypeOf('function');
  });

  it('faces the emitter toward -X and keeps the jet volume behind the nozzle', () => {
    const g = nozzle([0, 0, 0], 1, 0x6688ff, 1, true);
    expect(part(g, 'emitter').geometry.getAttribute('normal').getX(0)).toBeCloseTo(-1);
    const box = part(g, 'jet').geometry;
    box.computeBoundingBox();
    expect(box.boundingBox!.max.x).toBeCloseTo(0);
    expect(box.boundingBox!.min.x).toBeLessThan(-1);
  });

  it('shows the jet only under thrust, whatever the heat or brake', () => {
    const g = nozzle([0, 0, 0], 1, 0x6688ff, 1, true);
    const jet = part(g, 'jet');
    expect(jet.visible).toBe(false);
    burnOf(g)(1, 1, 0, 1);
    expect(jet.visible).toBe(false);
    expect(part(g, 'emitter').visible).toBe(true);
    burnOf(g)(2, 0, 0.5, 0);
    expect(jet.visible).toBe(true);
    burnOf(g)(3, 1, 0, 0);
    expect(jet.visible).toBe(false);
  });

  it('hides the map symbol only when heat and thrust are both zero', () => {
    const g = nozzle([0, 0, 0], 1, 0x6688ff, 1, false);
    const lod = part(g, 'lod');
    expect(g.children).toHaveLength(1);
    burnOf(g)(0, 0, 0, 1);
    expect(lod.visible).toBe(false);
    burnOf(g)(0, 0.8, 0, 0);
    expect(lod.visible).toBe(true);
    burnOf(g)(0, 0, 0.8, 0);
    expect(lod.visible).toBe(true);
  });

  it('forwards controls while reusing the same uniform and materials', () => {
    const g = nozzle([0, 0, 0], 1, 0x6688ff, 1, true);
    const materials = g.children.map((c) => (c as Part).material);
    const state = materials[0]!.uniforms.uS!.value as T.Vector4;
    for (let i = 1; i <= 100; i++) burnOf(g)(i / 60, 0.25, 0.5, 0.75);
    expect(g.children.map((c) => (c as Part).material)).toEqual(materials);
    for (const m of materials) expect(m.uniforms.uS!.value).toBe(state);
    expect([state.y, state.z, state.w]).toEqual([0.25, 0.5, 0.75]);
  });
});
