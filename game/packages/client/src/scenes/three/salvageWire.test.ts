/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { salvageWire } from './salvageWire';

const A = new T.Vector3(-3, 1, 0),
  B = new T.Vector3(4, 2, 1);
type Wire = ReturnType<typeof salvageWire>;
const inst = (w: Wire, name: string) => w.root.getObjectByName(name) as T.InstancedMesh;
const meshes = (w: Wire): T.Mesh[] => {
  const out: T.Mesh[] = [];
  w.root.traverse((o) => {
    if (o instanceof T.Mesh) out.push(o);
  });
  return out;
};
const snapshot = (w: Wire): number[] => {
  w.root.updateMatrixWorld(true);
  return [
    ...inst(w, 'cable').geometry.getAttribute('position').array,
    ...['jaws', 'spreaders', 'lamps'].flatMap((n) => Array.from(inst(w, n).instanceMatrix.array)),
    ...(inst(w, 'lamps').instanceColor?.array ?? []),
    ...meshes(w).flatMap((o) => o.matrixWorld.elements),
  ];
};
const headGap = (w: Wire, target: T.Vector3): number => {
  w.root.updateMatrixWorld(true);
  return inst(w, 'head').getWorldPosition(new T.Vector3()).distanceTo(target);
};
const jawRadius = (w: Wire): number => {
  const m = new T.Matrix4();
  inst(w, 'jaws').getMatrixAt(0, m);
  const tip = new T.Vector3(0.31, -0.09, 0).applyMatrix4(m);
  return Math.hypot(tip.y, tip.z);
};
const light = (w: Wire): number =>
  Array.from(inst(w, 'lamps').instanceColor?.array ?? []).reduce((a, b) => a + b, 0);

describe('salvageWire', () => {
  it('stays within 17 draws and keeps its meshes and buffers', () => {
    const w = salvageWire(7),
      ids = () => meshes(w).flatMap((o) => [o, o.geometry, o.geometry.getAttribute('position').array]);
    const before = ids();
    for (let i = 0; i <= 20; i++) w.tick(i * 0.3, A, B, i / 20, false);
    const after = ids();
    expect(meshes(w).length).toBeLessThanOrEqual(17);
    expect(after.length).toBe(before.length);
    expect(after.every((x, i) => x === before[i])).toBe(true);
  });

  it('depends only on absolute inputs, and ignores time when still', () => {
    const w = salvageWire(7);
    w.tick(5, A, B, 0.9, false);
    const moving = snapshot(w);
    w.tick(99, B, A, 0.2, false);
    w.tick(5, A, B, 0.9, false);
    expect(snapshot(w)).toEqual(moving);
    w.tick(1, A, B, 0.9, true);
    const still = snapshot(w);
    w.tick(8, A, B, 0.9, true);
    expect(snapshot(w)).toEqual(still);
    expect(still).not.toEqual(moving);
  });

  it('carries the head across, closes the jaws and lights the lamps', () => {
    const w = salvageWire(3);
    w.tick(2, A, B, 0, true);
    expect(headGap(w, A)).toBeLessThan(1.1);
    w.tick(2, A, B, 0.5, true);
    const openRadius = jawRadius(w),
      dim = light(w);
    w.tick(2, A, B, 1, true);
    expect(headGap(w, B)).toBeCloseTo(0.88, 4);
    expect(openRadius).toBeGreaterThan(0.2);
    expect(jawRadius(w)).toBeCloseTo(0.06, 4);
    expect(light(w)).toBeGreaterThan(dim * 5);
  });

  it('stays finite for zero-length, vertical and invalid input', () => {
    const w = salvageWire(1);
    for (const to of [A, new T.Vector3(-3, 9, 0), new T.Vector3(-3, -9, 0), new T.Vector3(NaN, 0, 0)]) {
      for (const p of [-1, 0, 0.5, 1, NaN]) {
        w.tick(4, A, to, p, false);
        expect(snapshot(w).every((n) => Number.isFinite(n))).toBe(true);
      }
    }
  });
});
