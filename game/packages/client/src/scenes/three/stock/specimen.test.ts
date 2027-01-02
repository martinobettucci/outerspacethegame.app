/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { ALL_RESOURCE_IDS } from '@atg/shared';
import { projectedBounds } from '../catalogue';
import { specimen } from './specimen';
import { equipmentBounds } from '../worksite/mount';

function geometry(group: T.Group) {
  let faces = 0,
    draws = 0,
    relief = 0,
    finite = true;
  const mats = new Set<T.Material>(),
    shapes = new Set<T.BufferGeometry>();
  const instanced = new Set<T.InstancedMesh>();
  const attrs: number[] = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o instanceof T.InstancedMesh) instanced.add(o);
    const count = o instanceof T.InstancedMesh ? o.count : 1;
    const g = o.geometry as T.BufferGeometry;
    shapes.add(g);
    const pos = g.getAttribute('position');
    const material = Array.isArray(o.material) ? o.material : [o.material];
    draws += material.length;
    for (const m of material) mats.add(m);
    faces += ((g.index?.count ?? pos.count) * count) / 3;
    if (o.userData.machined) {
      relief++;
      finite &&= !!g.getAttribute('uv') && !!g.getAttribute('normal');
    }
    for (const a of ['position', 'normal', 'uv', 'uv1']) {
      const attr = g.attributes[a];
      if (!attr) continue;
      for (const x of attr.array)
        if (!Number.isFinite(x)) {
          finite = false;
          break;
        }
    }
    finite &&= o.matrixWorld.elements.every(Number.isFinite);
    attrs.push(count, pos.count, ...o.matrixWorld.elements);
  });
  return { faces, draws, relief, finite, attrs, mats, shapes, instanced };
}
describe('physical samples of the manifest', () => {
  it.each(ALL_RESOURCE_IDS)('mounts, holds a still and tears down %s only once', (key) => {
    const model = specimen(key);
    const room = new T.Group();
    room.add(model.group);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.set(6, 5.5, 8);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const crop = projectedBounds(model.group, camera);
    expect(crop.isEmpty()).toBe(false);
    expect(crop.getSize(new T.Vector3()).toArray().every(Number.isFinite)).toBe(true);
    const bounds = equipmentBounds(model.group);
    expect(bounds.isEmpty()).toBe(false);
    const width = bounds.getSize(new T.Vector3());
    expect(Math.max(...width.toArray())).toBeCloseTo(3.01, 3);
    expect(bounds.getCenter(new T.Vector3()).length()).toBeLessThan(0.002);
    model.tick(0, true);
    const first = geometry(model.group);
    expect(first.finite).toBe(true);
    expect(first.faces).toBeGreaterThan(250);
    expect(first.faces).toBeLessThan(400000);
    expect(first.draws).toBeLessThanOrEqual(26);
    expect(first.relief).toBeGreaterThan(0);
    model.tick(72, true);
    expect(geometry(model.group).attrs).toEqual(first.attrs);
    // Drop a few frames, then let the display lose and regain focus.
    for (const t of [72.1, 73, 73.2, 999, -1, 0, NaN]) model.tick(t, false);
    const last = geometry(model.group);
    expect(last.finite).toBe(true);
    expect([...last.shapes].every((g) => first.shapes.has(g))).toBe(true);
    expect([...last.mats].every((m) => first.mats.has(m))).toBe(true);
    const disposed = Array.from([...first.shapes, ...first.mats, ...first.instanced], (g) =>
      vi.spyOn(g, 'dispose'),
    );
    model.dispose();
    model.dispose();
    model.tick(20, false);
    expect(room.children).toEqual([]);
    for (const hook of disposed) expect(hook).toHaveBeenCalledTimes(1);
  });
  it('distinguishes all grades and all families by their physical build', () => {
    const seen = new Set<string>();
    for (const key of ALL_RESOURCE_IDS) {
      const model = specimen(key);
      const identity = geometry(model.group);
      const meshIdentity = JSON.stringify(identity.attrs);
      expect(seen.has(meshIdentity), key).toBe(false);
      seen.add(meshIdentity);
      model.dispose();
    }
  }, 30000);
});
