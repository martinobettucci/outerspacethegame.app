/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { liftRings } from './liftRings';

const meshes = (root: T.Object3D): T.Mesh[] => {
  const found: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh) found.push(o);
  });
  return found;
};
const level = (root: T.Object3D, name: string): number => {
  for (const { material } of meshes(root)) {
    const value: unknown =
      material instanceof T.ShaderMaterial ? material.uniforms[name]?.value : undefined;
    if (typeof value === 'number') return value;
  }
  throw new Error(`missing uniform ${name}`);
};
const names = ['uTurn', 'uFlow', 'uCore', 'uDrive', 'uReach', 'uHeat'];
const state = (root: T.Object3D): number[] => names.map((n) => level(root, n));

describe('liftRings', () => {
  it('has finite geometry inside the altitude envelope and draw budget', () => {
    const { root } = liftRings(7);
    expect(meshes(root).length).toBeLessThanOrEqual(8);
    for (const { geometry } of meshes(root)) {
      for (const key of ['position', 'normal', 'color', 'seat']) {
        const { array } = geometry.getAttribute(key);
        expect(array.length).toBeGreaterThan(0);
        expect(Array.from(array).every(Number.isFinite)).toBe(true);
      }
    }
    const box = new T.Box3().setFromObject(root);
    expect(box.max.y).toBeLessThanOrEqual(-0.11);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.88);
    expect(box.min.y).toBeLessThanOrEqual(-0.83);
  });
  it('seats three plumes evenly at radius .21', () => {
    const plume = liftRings(1).root.getObjectByName('lift-plume');
    if (!(plume instanceof T.Mesh)) throw new Error('missing plume');
    const seat = plume.geometry.getAttribute('seat'),
      angles = new Set<number>();
    for (let i = 0; i < seat.count; i++) {
      expect(Math.hypot(seat.getX(i), seat.getY(i))).toBeCloseTo(0.21, 5);
      angles.add((Math.round((Math.atan2(seat.getY(i), seat.getX(i)) * 180) / Math.PI) + 360) % 360);
    }
    expect([...angles].sort((a, b) => a - b)).toEqual([0, 120, 240]);
  });
  it('is dark at zero, flameless while charging, and rises monotonically', () => {
    const { root, tick } = liftRings(3);
    const lit = (): boolean[] =>
      ['lift-skin', 'lift-plume'].map((n) => root.getObjectByName(n)?.visible ?? true);
    tick(5, 0, 0, false);
    expect([level(root, 'uCore'), level(root, 'uDrive'), ...lit()]).toEqual([0, 0, false, false]);
    tick(5, 1, 0, false);
    expect(level(root, 'uCore')).toBeCloseTo(1);
    expect([level(root, 'uDrive'), ...lit()]).toEqual([0, true, true]);
    let core = 0,
      drive = 0;
    for (let i = 1; i <= 20; i++) {
      tick(5, i / 20, i / 20, false);
      expect(level(root, 'uCore')).toBeGreaterThan(core);
      expect(level(root, 'uDrive')).toBeGreaterThan(drive);
      core = level(root, 'uCore');
      drive = level(root, 'uDrive');
    }
    expect(core).toBeCloseTo(1.15);
    expect(drive).toBeCloseTo(1);
  });
  it('clamps hostile input to finite energy', () => {
    const { root, tick } = liftRings(3);
    for (const v of [NaN, Infinity, -Infinity, -4, 9]) {
      tick(v, v, v, false);
      expect(state(root).every(Number.isFinite)).toBe(true);
      expect(level(root, 'uCore')).toBeLessThanOrEqual(1.15 + 1e-9);
    }
  });
  it('depends only on seed and local time, and freezes when still', () => {
    const a = liftRings(11),
      b = liftRings(11),
      c = liftRings(12);
    for (let s = 0; s < 40; s += 0.37) a.tick(s, 0.2, 0.9, false);
    for (const x of [a, b, c]) x.tick(41.5, 0.6, 0.7, false);
    expect(state(a.root)).toEqual(state(b.root));
    expect(level(a.root, 'uTurn')).not.toBe(level(c.root, 'uTurn'));
    a.tick(2, 0.6, 0.7, true);
    b.tick(900, 0.6, 0.7, true);
    expect(state(a.root)).toEqual(state(b.root));
  });
  it('releases every resource through traverse', () => {
    const { root } = liftRings(5),
      live = new Set<object>();
    for (const { geometry, material } of meshes(root))
      for (const r of [geometry, material].flat()) {
        live.add(r);
        r.addEventListener('dispose', () => {
          live.delete(r);
        });
      }
    for (const { geometry, material } of meshes(root))
      for (const r of [geometry, material].flat()) r.dispose();
    expect(live.size).toBe(0);
  });
});
