/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { collectorWings, SUN_DIRECTION } from './collectorWings';

const meshes = (root: T.Group) => root.children as T.InstancedMesh[];
const named = (root: T.Group, name: string) => root.getObjectByName(name) as T.InstancedMesh;
const pose = (root: T.Group) => Array.from(named(root, 'wing-metal').instanceMatrix.array);
const glow = (root: T.Group) => Array.from(named(root, 'beacons').instanceColor?.array ?? []);

describe('collectorWings', () => {
  it('stays inside the envelope in five draw calls', () => {
    const { root, tick } = collectorWings(7),
      parent = new T.Group().add(root);
    const m = new T.Matrix4(),
      v = new T.Vector3();
    let inner = Infinity,
      outer = 0,
      height = 0;
    for (let step = 0; step < 9; step++) {
      parent.rotation.y = step * 0.7;
      tick(step * 13, (step % 3) / 2, false);
      for (const mesh of meshes(root))
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          const p = mesh.geometry.getAttribute('position');
          for (let k = 0; k < p.count; k++) {
            v.fromBufferAttribute(p, k).applyMatrix4(m);
            const r = Math.hypot(v.x, v.z);
            inner = Math.min(inner, r);
            outer = Math.max(outer, r);
            height = Math.max(height, Math.abs(v.y));
          }
        }
    }
    expect(inner).toBeGreaterThanOrEqual(0.6);
    expect(outer).toBeLessThanOrEqual(1.24);
    expect(height).toBeLessThanOrEqual(0.23);
    expect(meshes(root)).toHaveLength(5);
  });

  it('is reproducible after a reload, varies by seed, and freezes when still', () => {
    const a = collectorWings(3),
      b = collectorWings(3),
      c = collectorWings(4);
    for (let t = 0; t < 40; t++) a.tick(t, t / 40, false);
    for (const wings of [a, b, c]) wings.tick(41.5, 1, false);
    expect(pose(a.root)).toEqual(pose(b.root));
    expect(glow(a.root)).toEqual(glow(b.root));
    expect(pose(a.root)).not.toEqual(pose(c.root));
    a.tick(5, 1, true);
    b.tick(99, 1, true);
    expect(pose(a.root)).toEqual(pose(b.root));
  });

  it('parks dark at zero and tracks the world sun at one while the parent yaws', () => {
    const { root, tick } = collectorWings(11),
      parent = new T.Group().add(root);
    const sun = new T.Vector3(...SUN_DIRECTION).normalize(),
      m = new T.Matrix4();
    tick(8, 0, false);
    const parked = pose(root);
    tick(80, 0, false);
    expect(pose(root)).toEqual(parked);
    expect(Math.max(...glow(root))).toBe(0);
    for (let yaw = 0; yaw < 6; yaw += 0.5) {
      parent.rotation.y = yaw;
      tick(yaw * 20, 1, false);
      for (let i = 0; i < 6; i++) {
        named(root, 'wing-cells').getMatrixAt(i, m);
        m.premultiply(root.matrixWorld);
        const facing = new T.Vector3(0, 1, 0).transformDirection(m).dot(sun);
        const best = Math.sqrt(1 - new T.Vector3(0, 0, 1).transformDirection(m).dot(sun) ** 2);
        expect(facing).toBeGreaterThan(best * 0.995);
      }
    }
    expect(Math.min(...glow(root))).toBeGreaterThan(0);
  });

  it('releases instance buffers through ordinary geometry disposal', () => {
    const { root } = collectorWings(1),
      freed = vi.fn();
    for (const mesh of meshes(root)) mesh.addEventListener('dispose', freed);
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    expect(freed).toHaveBeenCalledTimes(5);
  });
});
