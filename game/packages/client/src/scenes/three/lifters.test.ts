/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
// lifters.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { lifters } from './lifters';

const NAMES = ['hulls', 'nacelles', 'crates', 'jets', 'lamps'] as const;

function mesh(root: T.Group, name: string): T.InstancedMesh {
  const found = root.getObjectByName(name);
  if (!(found instanceof T.InstancedMesh)) throw new Error(`missing ${name}`);
  return found;
}

function snapshot(root: T.Group): number[] {
  return NAMES.flatMap((name) => {
    const m = mesh(root, name);
    return [
      ...Array.from(m.instanceMatrix.array),
      ...(m.instanceColor ? Array.from(m.instanceColor.array) : []),
    ];
  });
}

interface Drone {
  position: T.Vector3;
  tilt: number;
  fade: number;
}

function drones(root: T.Group): (Drone | null)[] {
  const hulls = mesh(root, 'hulls');
  const fades = hulls.geometry.getAttribute('aFade');
  return Array.from({ length: hulls.count }, (_, i) => {
    const fade = fades.getX(i);
    if (!hulls.visible || fade === 0) return null;
    const m = new T.Matrix4();
    hulls.getMatrixAt(i, m);
    const position = new T.Vector3().setFromMatrixPosition(m);
    const up = new T.Vector3().setFromMatrixColumn(m, 1).normalize();
    return { position, tilt: Math.acos(Math.min(1, up.y)), fade };
  });
}

function bounds(m: T.InstancedMesh): T.Box3 {
  m.geometry.computeBoundingBox();
  const source = m.geometry.boundingBox;
  if (!source) throw new Error('no bounds');
  const total = new T.Box3();
  const matrix = new T.Matrix4();
  for (let i = 0; i < m.count; i++) {
    m.getMatrixAt(i, matrix);
    if (matrix.determinant() !== 0) total.union(source.clone().applyMatrix4(matrix));
  }
  return total;
}

function takeoffs(load: number, duration: number): number {
  const { root, tick } = lifters(5, load);
  const previous: number[] = [Infinity, Infinity];
  let count = 0;
  for (let t = 0; t < duration; t += 0.1) {
    tick(t, false);
    drones(root).forEach((d, i) => {
      const y = d ? d.position.y : Infinity;
      if ((previous[i] ?? Infinity) < 0.2 && y >= 0.2 && y < 1) count++;
      previous[i] = y;
    });
  }
  return count;
}

describe('lifters', () => {
  it('stays within six draw calls', () => {
    const { root } = lifters(1, 1);
    let draws = 0;
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      draws++;
      expect(Array.isArray(o.material)).toBe(false);
      expect(o.castShadow).toBe(false);
      if (o.material instanceof T.Material) expect(o.material.side).toBe(T.FrontSide);
    });
    expect(draws).toBeLessThanOrEqual(6);
  });

  it('has no flights at zero load', () => {
    const { root, tick } = lifters(2, 0);
    for (let t = 0; t < 120; t += 1) {
      tick(t, false);
      expect(drones(root).every((d) => d === null)).toBe(true);
    }
  });

  it('is deterministic per seed', () => {
    const a = lifters(9, 0.8);
    const b = lifters(9, 0.8);
    const c = lifters(10, 0.8);
    for (const item of [a, b, c]) item.tick(23.4, false);
    expect(snapshot(a.root)).toEqual(snapshot(b.root));
    expect(snapshot(a.root)).not.toEqual(snapshot(c.root));
  });

  it('freezes when still and resumes without a jump', () => {
    const paused = lifters(3, 1);
    const reference = lifters(3, 1);
    paused.tick(10, false);
    reference.tick(10, false);
    const frozen = snapshot(paused.root);
    paused.tick(30, true);
    paused.tick(50, true);
    expect(snapshot(paused.root)).toEqual(frozen);
    paused.tick(50.25, false);
    reference.tick(10.25, false);
    const expected = snapshot(reference.root);
    snapshot(paused.root).forEach((v, i) => expect(v).toBeCloseTo(expected[i] ?? NaN, 5));
  });

  it.each([1, 42, 777])('flies safely and continuously (seed %i)', (seed) => {
    const { root, tick } = lifters(seed, 1);
    let previous: (Drone | null)[] = [];
    let steepest = 0;
    let highest = 0;
    for (let frame = 0; frame < 4500; frame++) {
      tick(frame / 30, false);
      const current = drones(root);
      const [a, b] = current;
      if (a && b) expect(a.position.distanceTo(b.position)).toBeGreaterThan(0.15);
      current.forEach((d, i) => {
        const p = previous[i] ?? null;
        if (d) {
          steepest = Math.max(steepest, d.tilt);
          highest = Math.max(highest, d.position.y);
          if (d.position.y < 0.3) {
            const side = i === 0 ? 1 : -1;
            expect(Math.abs(d.position.x - side * 0.15)).toBeLessThan(0.006);
            expect(Math.abs(d.position.z - side * 0.16)).toBeLessThan(0.006);
          }
        }
        if (frame === 0) return;
        if (d && p) {
          expect(d.position.distanceTo(p.position)).toBeLessThan(0.015);
          expect(Math.abs(d.tilt - p.tilt)).toBeLessThan(0.05);
          expect(Math.abs(d.fade - p.fade)).toBeLessThan(0.06);
        } else {
          expect((d ?? p)?.fade ?? 0).toBeLessThan(0.05);
        }
      });
      previous = current;
    }
    expect(steepest).toBeGreaterThan(0.1);
    expect(steepest).toBeLessThan(0.5);
    expect(highest).toBeGreaterThan(1.2);
  });

  it('keeps every instance inside the footprint and below 1.4', () => {
    const { root, tick } = lifters(12, 1);
    for (let t = 0; t < 110; t += 0.25) {
      tick(t, false);
      for (const name of NAMES) {
        const box = bounds(mesh(root, name));
        if (box.isEmpty()) continue;
        expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(-0.3001);
        expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(0.3001);
        expect(box.max.y).toBeLessThanOrEqual(1.4);
      }
    }
  });

  it('raises flight density with load', () => {
    const quiet = takeoffs(0.25, 450);
    const busy = takeoffs(1, 450);
    expect(quiet).toBeGreaterThan(0);
    expect(busy).toBeGreaterThan(quiet * 2);
  });
});
