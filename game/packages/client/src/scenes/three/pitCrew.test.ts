/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { pitCrew } from './pitCrew';

type Rig = ReturnType<typeof pitCrew>;
const batch = (rig: Rig, name: string): T.InstancedMesh => {
  const found = rig.root.getObjectByName(name);
  if (!(found instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return found;
};
const snapshot = (rig: Rig): number[] =>
  ['solid', 'bulbs', 'spill'].flatMap((name) => {
    const mesh = batch(rig, name);
    return [...Array.from(mesh.instanceMatrix.array), ...Array.from(mesh.instanceColor?.array ?? [])];
  });
const body = (rig: Rig, drone: number): T.Vector3 => {
  const m = new T.Matrix4();
  batch(rig, 'solid').getMatrixAt(drone * 17, m);
  return new T.Vector3().setFromMatrixPosition(m);
};
const heat = (rig: Rig): number => {
  const colors = batch(rig, 'bulbs').instanceColor;
  if (!colors) throw new Error('missing colours');
  return Math.max(colors.getX(2), colors.getX(5));
};
const setScale = (rig: Rig, ppu: number): void => {
  const mesh = batch(rig, 'bulbs');
  const renderer = {
    getRenderTarget: () => null,
    getDrawingBufferSize: (v: T.Vector2) => v.set(1000, 1000),
  } as unknown as T.WebGLRenderer;
  const half = 500 / ppu,
    camera = new T.OrthographicCamera(-half, half, half, -half);
  mesh.onBeforeRender(
    renderer,
    new T.Scene(),
    camera,
    mesh.geometry,
    mesh.material as T.Material,
    new T.Group(),
  );
};

describe('pitCrew', () => {
  it.each([50, 105, 420])('keeps every box finite and in bounds at %i px/unit', (ppu) => {
    const m = new T.Matrix4(),
      v = new T.Vector3();
    let side = 0,
      low = Infinity,
      high = -Infinity,
      finite = true;
    for (const seed of [0, 7, -31.4]) {
      const rig = pitCrew(seed);
      setScale(rig, ppu);
      const meshes = ['solid', 'bulbs', 'spill'].map((name) => batch(rig, name));
      for (const p of [0, 0.03, 0.06, 0.3, 0.7, 0.95, 1])
        for (let i = 0; i < 100; i++) {
          rig.tick(i * 0.73, p, false);
          for (const mesh of meshes) {
            mesh.geometry.computeBoundingBox();
            const box = mesh.geometry.boundingBox;
            if (!box) throw new Error('missing box');
            for (let k = 0; k < mesh.count; k++) {
              mesh.getMatrixAt(k, m);
              for (let c = 0; c < 8; c++) {
                v.set(
                  c & 1 ? box.max.x : box.min.x,
                  c & 2 ? box.max.y : box.min.y,
                  c & 4 ? box.max.z : box.min.z,
                ).applyMatrix4(m);
                finite = finite && Number.isFinite(v.x + v.y + v.z);
                side = Math.max(side, Math.abs(v.x), Math.abs(v.z));
                low = Math.min(low, v.y);
                high = Math.max(high, v.y);
              }
            }
          }
        }
    }
    expect(finite).toBe(true);
    expect(side).toBeLessThanOrEqual(0.495);
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThanOrEqual(1.05);
  });

  it('moves without jumps, stays separated and reaches the opposite side', () => {
    const rig = pitCrew(12);
    rig.tick(0, 0.5, false);
    const start = body(rig, 0),
      seen = [start];
    let last = start,
      step = 0,
      gap = Infinity;
    for (let i = 1; i <= 75 * 60; i++) {
      rig.tick(i / 60, 0.5, false);
      const now = body(rig, 0),
        other = body(rig, 1);
      step = Math.max(step, now.distanceTo(last));
      gap = Math.min(gap, Math.hypot(now.x - other.x, now.z - other.z));
      if (i % 30 === 0) seen.push(now);
      last = now;
    }
    const spread = Math.max(...seen.flatMap((a) => seen.map((b) => Math.hypot(a.x - b.x, a.z - b.z))));
    expect(step).toBeLessThan(0.012);
    expect(gap).toBeGreaterThan(0.8);
    expect(spread).toBeGreaterThan(0.8);
  });

  it('is identical after reload, regardless of tick history', () => {
    const a = pitCrew(42),
      b = pitCrew(42),
      c = pitCrew(43);
    for (const t of [900, 2, 51]) a.tick(t, 0.8, false);
    for (const rig of [a, b, c]) rig.tick(123.4, 0.45, false);
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(snapshot(a)).not.toEqual(snapshot(c));
  });

  it('flashes only during restoration and parks at both ends', () => {
    const rig = pitCrew(5);
    let peak = 0;
    for (let t = 0; t < 40; t += 0.05) {
      rig.tick(t, 0.5, false);
      peak = Math.max(peak, heat(rig));
    }
    expect(peak).toBeGreaterThan(4);
    for (const p of [0, 1]) {
      rig.tick(0, p, false);
      const parked = snapshot(rig);
      for (let t = 0; t < 80; t += 3.7) {
        rig.tick(t, p, false);
        expect(heat(rig)).toBeLessThan(0.1);
        snapshot(rig).forEach((value, i) => expect(value).toBeCloseTo(parked[i] ?? NaN, 5));
      }
    }
  });

  it('ignores time when still and tolerates invalid input', () => {
    const rig = pitCrew(9);
    rig.tick(3, 0.5, true);
    const frozen = snapshot(rig);
    rig.tick(999, 0.5, true);
    expect(snapshot(rig)).toEqual(frozen);
    rig.tick(NaN, Infinity, false);
    expect(snapshot(rig).every(Number.isFinite)).toBe(true);
  });

  it('uses three draw batches and releases instance buffers with geometry', () => {
    const rig = pitCrew(1);
    let released = 0;
    expect(rig.root.children).toHaveLength(3);
    rig.root.traverse((o) => {
      if (!(o instanceof T.InstancedMesh)) return;
      o.addEventListener('dispose', () => {
        released++;
      });
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
    expect(released).toBe(3);
  });
});
