/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { rescuePulse } from './rescuePulse';

function setup(seed: number) {
  const pulse = rescuePulse(seed);
  const mesh = pulse.root.children[0];
  if (!(mesh instanceof T.Mesh)) throw new Error('mesh missing');
  const geometry: unknown = mesh.geometry;
  const material: unknown = mesh.material;
  if (!(geometry instanceof T.BufferGeometry)) throw new Error('geometry missing');
  if (!(material instanceof T.ShaderMaterial)) throw new Error('material missing');
  const sweep: unknown = material.uniforms['uSweep']?.value;
  if (!(sweep instanceof T.Vector4)) throw new Error('uSweep missing');
  return { ...pulse, geometry, material, sweep };
}

describe('rescuePulse', () => {
  it('is one additive, depth-tested quad with the specified extents', () => {
    const { root, geometry, material } = setup(1);
    expect(root.children).toHaveLength(1);
    expect(material.blending).toBe(T.AdditiveBlending);
    expect(material.depthTest).toBe(true);
    expect(material.depthWrite).toBe(false);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox?.min.x).toBeCloseTo(-1);
    expect(geometry.boundingBox?.max.x).toBeCloseTo(1);
    expect(geometry.boundingBox?.min.y).toBeCloseTo(-0.24);
    expect(geometry.boundingBox?.max.y).toBeCloseTo(0.24);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const a = setup(7);
    const b = setup(7);
    const c = setup(8);
    for (const p of [a, b, c]) p.tick(3.2, false);
    expect(a.sweep.toArray()).toEqual(b.sweep.toArray());
    expect(a.sweep.toArray()).not.toEqual(c.sweep.toArray());
  });

  it('keeps sweeps on the quad and moves them in opposite directions', () => {
    const { tick, sweep } = setup(3);
    let forward = 0;
    let backward = 0;
    tick(0, false);
    let last = sweep.clone();
    for (let i = 1; i <= 400; i++) {
      tick(i * 0.05, false);
      expect(Math.max(Math.abs(sweep.x), Math.abs(sweep.z))).toBeLessThanOrEqual(1);
      expect(Math.min(sweep.y, sweep.w)).toBeGreaterThanOrEqual(0);
      if (sweep.x > last.x) forward++;
      if (sweep.z < last.z) backward++;
      last = sweep.clone();
    }
    expect(forward).toBeGreaterThan(390);
    expect(backward).toBeGreaterThan(390);
  });

  it('holds one static pose when still or given a non-finite time', () => {
    const { tick, sweep } = setup(5);
    for (const [t, still] of [
      [2, true],
      [90, true],
      [Number.NaN, false],
    ] as const) {
      tick(1, false);
      tick(t, still);
      expect(sweep.toArray()).toEqual([0, 0, 0, 0]);
    }
  });
});
