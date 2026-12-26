/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { keel, type Keel } from './keel';

const meshes = (k: Keel): T.Mesh[] => {
  const out: T.Mesh[] = [];
  k.group.traverse((o) => {
    if (o instanceof T.Mesh) out.push(o);
  });
  return out;
};
const state = (k: Keel): number[] => {
  const m = (k.group.getObjectByName('grid') as T.Mesh).material as T.ShaderMaterial;
  return [
    k.group.getObjectByName('crawl')?.rotation.y ?? NaN,
    ...['uPhase', 'uBeam', 'uHeat'].map((n) => m.uniforms[n]?.value as number),
  ];
};

describe('keel', () => {
  it('stays inside the ventral envelope and the draw budget', () => {
    const k = keel(7),
      v = new T.Vector3();
    k.tick(12, 1, false);
    k.group.updateMatrixWorld(true);
    expect(meshes(k).length).toBeLessThanOrEqual(20);
    let r0 = Infinity,
      r1 = 0,
      y0 = Infinity,
      y1 = -Infinity;
    for (const m of meshes(k)) {
      const p = m.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        const r = Math.hypot(v.x, v.z);
        r0 = Math.min(r0, r);
        r1 = Math.max(r1, r);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
    }
    expect(r0).toBeGreaterThanOrEqual(1);
    expect(r1).toBeLessThanOrEqual(2.74);
    expect(y0).toBeGreaterThanOrEqual(-1.60001);
    expect(y1).toBeLessThanOrEqual(-0.34999);
  });
  it('is deterministic by seed and restores the same pose after reload', () => {
    const a = keel(3),
      b = keel(3),
      c = keel(4);
    for (let t = 0; t <= 40; t += 0.5) a.tick(t, 0.6, false);
    b.tick(40, 0.6, false);
    c.tick(40, 0.6, false);
    state(a).forEach((x, i) => expect(x).toBeCloseTo(state(b)[i] ?? NaN, 9));
    expect(state(c)[0]).not.toBe(state(b)[0]);
  });
  it('holds on a repeated time and freezes motion when still', () => {
    const k = keel(1);
    k.tick(5, 0.4, false);
    const held = state(k);
    k.tick(5, 1, false);
    expect(state(k)).toEqual(held);
    k.tick(9, 0.4, true);
    expect(state(k).slice(0, 2)).toEqual(held.slice(0, 2));
  });
  it('eases light faster than heat, independent of frame rate, and clamps drive', () => {
    const a = keel(1),
      b = keel(1);
    a.tick(0, 0, false);
    b.tick(0, 0, false);
    expect(a.group.getObjectByName('plume')?.visible).toBe(false);
    a.tick(1, 5, false);
    for (let i = 1; i <= 64; i++) b.tick(i / 64, 5, false);
    const [, , beam = NaN, heat = NaN] = state(a);
    expect(beam).toBeGreaterThan(heat);
    expect(beam).toBeLessThan(1);
    expect(state(b)[2]).toBeCloseTo(beam, 9);
    a.tick(200, 5, false);
    expect(state(a)[3]).toBeCloseTo(1, 9);
  });
});
