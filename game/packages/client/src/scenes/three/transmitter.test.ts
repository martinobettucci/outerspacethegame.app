/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// transmitter.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { transmitter } from './transmitter';

const meshes = (root: T.Object3D): T.Mesh[] => {
  const out: T.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o instanceof T.Mesh) out.push(o);
  });
  return out;
};
const node = (root: T.Object3D, name: string): T.Object3D => {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`missing ${name}`);
  return found;
};
const snapshot = (root: T.Object3D): number[] => meshes(root).flatMap((m) => m.matrixWorld.toArray());
const facing = (root: T.Object3D, name: string): T.Vector3 =>
  node(root, name).getWorldDirection(new T.Vector3());
const turn = (a: T.Vector3, b: T.Vector3): number => {
  const d = Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z);
  return Math.atan2(Math.sin(d), Math.cos(d));
};

describe('transmitter', () => {
  it('stays within the draw and material budgets', () => {
    const list = meshes(transmitter(1).root);
    const materials = new Set(list.flatMap((m) => m.material));
    expect(list.length).toBeLessThanOrEqual(11);
    expect(materials.size).toBeLessThanOrEqual(7);
    expect([...materials].every((m) => !m.transparent)).toBe(true);
  });

  it('keeps every vertex finite and inside the envelope', () => {
    const v = new T.Vector3();
    for (const [seed, time] of [
      [0, 0],
      [7, 13.7],
      [99, 86400],
      [3, Number.NaN],
    ] as const) {
      const mast = transmitter(seed);
      mast.tick(time, false);
      let low = Infinity,
        high = -Infinity,
        radius = 0,
        finite = true;
      for (const m of meshes(mast.root)) {
        const p = m.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          finite = finite && Number.isFinite(v.x + v.y + v.z);
          low = Math.min(low, v.y);
          high = Math.max(high, v.y);
          radius = Math.max(radius, Math.hypot(v.x, v.z));
        }
      }
      expect(finite).toBe(true);
      expect(low).toBeCloseTo(0.38, 5);
      expect(high).toBeCloseTo(0.565, 5);
      expect(radius).toBeLessThanOrEqual(0.04);
    }
  });

  it('slews azimuth, bounds elevation and rolls about the boresight', () => {
    const { root, tick } = transmitter(5);
    tick(0, false);
    const start = facing(root, 'roll');
    tick(5, false);
    expect(turn(start, facing(root, 'roll'))).toBeCloseTo(0.8, 6);
    const elevations: number[] = [],
      rolls: number[] = [];
    for (let t = 0; t < 60; t++) {
      tick(t, false);
      const aim = facing(root, 'roll');
      expect(aim.distanceTo(facing(root, 'pitch'))).toBeLessThan(1e-9);
      elevations.push(Math.asin(aim.y));
      rolls.push(node(root, 'roll').rotation.z);
    }
    expect(Math.min(...elevations)).toBeGreaterThanOrEqual(0.35 - 1e-9);
    expect(Math.max(...elevations)).toBeLessThanOrEqual(0.75 + 1e-9);
    expect(Math.max(...elevations) - Math.min(...elevations)).toBeGreaterThan(0.35);
    expect(Math.max(...rolls) - Math.min(...rolls)).toBeGreaterThan(0.6);
  });

  it('precesses and spins rings at fixed inclination', () => {
    const { root, tick } = transmitter(8);
    for (const [name, tilt, precession, spin] of [
      ['ringA', 0.66, 0.7, 2.1],
      ['ringB', 0.42, -0.5, -1.6],
    ] as const) {
      tick(0, false);
      const before = facing(root, name),
        z = node(root, name).rotation.z;
      tick(10, false);
      const after = facing(root, name);
      expect(turn(before, after)).toBeCloseTo(precession, 6);
      expect(Math.abs(after.y)).toBeCloseTo(Math.cos(tilt), 6);
      expect(node(root, name).rotation.z - z).toBeCloseTo(spin, 6);
    }
  });

  it('is seed deterministic, frame-rate independent and holds while still', () => {
    const a = transmitter(42),
      b = transmitter(42),
      c = transmitter(43);
    for (let t = 0; t <= 12; t += 0.25) a.tick(t, false);
    b.tick(12, false);
    c.tick(12, false);
    const held = snapshot(a.root);
    expect(snapshot(b.root)).toEqual(held);
    expect(snapshot(c.root)).not.toEqual(held);
    a.tick(500, true);
    expect(snapshot(a.root)).toEqual(held);
    const reloaded = transmitter(42);
    reloaded.tick(12, true);
    expect(snapshot(reloaded.root)).toEqual(held);
    a.tick(12.5, false);
    b.tick(12.5, false);
    expect(snapshot(a.root)).toEqual(snapshot(b.root));
  });
});
